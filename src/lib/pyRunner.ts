import type { LogEntry, RunResult, TestResult } from './runner';

/**
 * 浏览器内 Python 运行时（Pyodide）。
 *
 * - 首次运行从 CDN 下载 Pyodide（约 10 MB），之后复用同一个 Worker。
 * - 运行在独立的 Worker 中，超时会被 terminate，不会冻结页面。
 * - 通过 `runPython(code, tests, { ctx })` 运行代码与断言；`ctx` 会以 `__XHM_CTX__`
 *   全局变量注入（自动 JSON 解析），供毕业内核读取 BYOK 配置。
 */

const PYODIDE_VERSION = '0.28.3';
const CDN_BASES = [
  `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
  `https://fastly.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
];
const RUN_TIMEOUT_MS = 20000;
const LOAD_TIMEOUT_MS = 120000;

export type PyStatus = 'cold' | 'loading' | 'ready' | 'failed';

let status: PyStatus = 'cold';
const statusListeners = new Set<(s: PyStatus) => void>();

function setStatus(next: PyStatus) {
  if (status === next) return;
  status = next;
  statusListeners.forEach((fn) => fn(next));
}

export function getPyStatus(): PyStatus {
  return status;
}

export function subscribePyStatus(fn: (s: PyStatus) => void): () => void {
  statusListeners.add(fn);
  return () => {
    statusListeners.delete(fn);
  };
}

const HARNESS = `
import io, json, traceback, builtins

async def __xhm_run(user_code, tests_code, ctx_json):
    buf = io.StringIO()
    tests = []

    def _print(*args, sep=' ', end='\\n', **kwargs):
        buf.write(sep.join(str(a) for a in args) + end)

    def check(name, fn):
        try:
            fn()
            tests.append({'name': str(name), 'ok': True})
        except BaseException as exc:
            if isinstance(exc, AssertionError):
                msg = str(exc) or '断言失败'
            else:
                msg = type(exc).__name__ + ': ' + (str(exc) or '')
            tests.append({'name': str(name), 'ok': False, 'error': msg})

    def assert_true(cond, msg='断言失败'):
        if not cond:
            raise AssertionError(msg)

    def assert_equal(actual, expected, msg=''):
        same = (actual == expected) and (isinstance(actual, bool) == isinstance(expected, bool))
        if not same:
            prefix = (msg + '：') if msg else ''
            raise AssertionError(prefix + '期望 ' + repr(expected) + '，实际 ' + repr(actual))

    def assert_close(actual, expected, tol=1e-6, msg=''):
        if isinstance(actual, bool) or not isinstance(actual, (int, float)) or abs(actual - expected) > tol:
            prefix = (msg + '：') if msg else ''
            raise AssertionError(prefix + '期望 ' + repr(expected) + '（允许误差 ' + repr(tol) + '），实际 ' + repr(actual))

    def assert_in(item, container, msg=''):
        if item not in container:
            prefix = (msg + '：') if msg else ''
            raise AssertionError(prefix + '期望包含 ' + repr(item) + '，实际 ' + repr(container))

    ctx_value = json.loads(ctx_json) if ctx_json else None
    ns = {
        '__name__': '__main__',
        '__builtins__': builtins,
        'print': _print,
        'check': check,
        'assert_true': assert_true,
        'assert_equal': assert_equal,
        'assert_close': assert_close,
        'assert_in': assert_in,
        '__XHM_CTX__': ctx_value,
    }

    def _locate(exc, filename):
        tb = exc.__traceback__
        line = None
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == filename:
                line = tb.tb_lineno
            tb = tb.tb_next
        return line

    def _describe(exc, filename):
        if isinstance(exc, SyntaxError):
            where = ('第 ' + str(exc.lineno) + ' 行') if exc.lineno else ''
            return 'SyntaxError: ' + (exc.msg or '语法错误') + (('（' + where + '）') if where else '')
        line = _locate(exc, filename)
        text = type(exc).__name__ + ': ' + (str(exc) or '')
        if filename == '<你的代码>' and line:
            text += '（第 ' + str(line) + ' 行）'
        return text

    error = None
    try:
        exec(compile(user_code, '<你的代码>', 'exec'), ns)
    except BaseException as exc:
        error = _describe(exc, '<你的代码>')

    if error is None and tests_code and tests_code.strip():
        try:
            exec(compile(tests_code, '<测试>', 'exec'), ns)
        except BaseException as exc:
            error = '测试脚本出错：' + _describe(exc, '<测试>')

    logs = []
    for line in buf.getvalue().splitlines()[:600]:
        logs.append({'level': 'log', 'text': line[:4000]})

    return json.dumps({'logs': logs, 'tests': tests, 'error': error}, ensure_ascii=False)
`;

const WORKER_SOURCE = `
var CDN_BASES = ${JSON.stringify(CDN_BASES)};
var HARNESS = ${JSON.stringify(HARNESS)};
var pyodidePromise = null;

function loadRuntime() {
  if (!pyodidePromise) {
    pyodidePromise = (async function () {
      var lastError = null;
      for (var i = 0; i < CDN_BASES.length; i += 1) {
        var base = CDN_BASES[i];
        try {
          importScripts(base + 'pyodide.js');
          return await self.loadPyodide({ indexURL: base });
        } catch (err) {
          lastError = err;
        }
      }
      throw lastError || new Error('无法从 CDN 加载 Pyodide');
    })();
  }
  return pyodidePromise;
}

self.onmessage = async function (event) {
  var msg = event.data || {};
  if (msg.type === 'preload') {
    try {
      await loadRuntime();
      self.postMessage({ type: 'ready', id: msg.id });
    } catch (err) {
      self.postMessage({ type: 'failed', id: msg.id, error: String((err && err.message) || err) });
    }
    return;
  }
  if (msg.type !== 'run') return;
  var started = performance.now();
  try {
    var py = await loadRuntime();
    await py.runPythonAsync(HARNESS);
    py.globals.set('__xhm_user_code', String(msg.code || ''));
    py.globals.set('__xhm_tests_code', String(msg.tests || ''));
    py.globals.set('__xhm_ctx_json', msg.ctx ? String(msg.ctx) : '');
    var raw = await py.runPythonAsync('await __xhm_run(__xhm_user_code, __xhm_tests_code, __xhm_ctx_json)');
    var data = JSON.parse(raw);
    self.postMessage({
      type: 'result',
      id: msg.id,
      logs: data.logs || [],
      tests: data.tests || [],
      error: data.error === undefined ? null : data.error,
      durationMs: Math.round(performance.now() - started),
    });
  } catch (err) {
    self.postMessage({
      type: 'result',
      id: msg.id,
      logs: [],
      tests: [],
      error: 'Python 运行时错误：' + String((err && err.message) || err),
      durationMs: Math.round(performance.now() - started),
    });
  }
};
`;

interface PendingRun {
  resolve: (result: RunResult) => void;
  timer: number;
  started: number;
}

interface ReadyWaiter {
  resolve: () => void;
  reject: (err: Error) => void;
  timer: number;
}

let worker: Worker | null = null;
let blobUrl: string | null = null;
let seq = 0;
const pending = new Map<number, PendingRun>();
let readyWaiters: ReadyWaiter[] = [];

function teardownWorker() {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  if (blobUrl) {
    URL.revokeObjectURL(blobUrl);
    blobUrl = null;
  }
}

function failAll(message: string) {
  pending.forEach((p) => {
    window.clearTimeout(p.timer);
    p.resolve({
      ok: false,
      logs: [],
      tests: [],
      error: message,
      durationMs: Math.max(0, Math.round(performance.now() - p.started)),
    });
  });
  pending.clear();
  const waiters = readyWaiters;
  readyWaiters = [];
  waiters.forEach((w) => {
    window.clearTimeout(w.timer);
    w.reject(new Error(message));
  });
  teardownWorker();
  setStatus('failed');
}

function ensureWorker(): Worker {
  if (worker) return worker;
  const blob = new Blob([WORKER_SOURCE], { type: 'text/javascript' });
  blobUrl = URL.createObjectURL(blob);
  const w = new Worker(blobUrl);
  w.onmessage = (event: MessageEvent) => {
    const msg = event.data || {};
    if (msg.type === 'ready') {
      setStatus('ready');
      const waiters = readyWaiters;
      readyWaiters = [];
      waiters.forEach((r) => {
        window.clearTimeout(r.timer);
        r.resolve();
      });
      return;
    }
    if (msg.type === 'failed') {
      failAll(
        'Python 运行时加载失败：' +
          (msg.error || '无法访问 Pyodide CDN') +
          '。请检查网络后重试；JavaScript 代码不受影响。'
      );
      return;
    }
    if (msg.type === 'result') {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      window.clearTimeout(p.timer);
      if (status !== 'ready') setStatus('ready');
      const tests: TestResult[] = Array.isArray(msg.tests) ? msg.tests : [];
      const logs: LogEntry[] = Array.isArray(msg.logs) ? msg.logs : [];
      const error: string | null = msg.error === undefined ? null : msg.error;
      p.resolve({
        ok: !error && tests.every((t) => t.ok),
        logs,
        tests,
        error,
        durationMs: msg.durationMs ?? Math.max(0, Math.round(performance.now() - p.started)),
      });
    }
  };
  w.onerror = (event: ErrorEvent) => {
    failAll('Python 运行时出错：' + (event.message || 'Worker 加载失败'));
  };
  worker = w;
  setStatus('loading');
  return w;
}

export function preloadPython(): Promise<void> {
  if (status === 'ready') return Promise.resolve();
  const w = ensureWorker();
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      failAll('Python 运行时加载超时，请检查网络后重试。');
      reject(new Error('timeout'));
    }, LOAD_TIMEOUT_MS + 1000);
    readyWaiters.push({ resolve, reject, timer });
    w.postMessage({ type: 'preload' });
  });
}

export interface PyRunOptions {
  /** 会以 JSON 形式注入为 Python 全局变量 __XHM_CTX__（dict） */
  ctx?: unknown;
  timeoutMs?: number;
  /** 与用户代码同作用域的 Python 断言脚本，可用 check / assert_true / assert_equal / assert_close / assert_in */
  tests?: string;
}

export function runPython(code: string, testsOrOptions: string | PyRunOptions = '', maybeOptions: PyRunOptions = {}): Promise<RunResult> {
  const opts: PyRunOptions = typeof testsOrOptions === 'string' ? { ...maybeOptions, tests: testsOrOptions } : testsOrOptions;
  const started = performance.now();
  return new Promise<RunResult>((resolve) => {
    const w = ensureWorker();
    const id = ++seq;
    const wasReady = status === 'ready';
    const limit = opts.timeoutMs ?? (wasReady ? RUN_TIMEOUT_MS : LOAD_TIMEOUT_MS);
    const timer = window.setTimeout(() => {
      pending.delete(id);
      const error = wasReady
        ? `Python 运行超时（${Math.round(limit / 1000)} 秒）：可能存在死循环或耗时过长的循环`
        : 'Python 运行时加载超时，请检查网络后重试。';
      // 运行卡住时 Worker 可能仍在占用，直接销毁以便下次重新加载
      pending.forEach((p) => {
        window.clearTimeout(p.timer);
        p.resolve({
          ok: false,
          logs: [],
          tests: [],
          error,
          durationMs: Math.max(0, Math.round(performance.now() - p.started)),
          timedOut: true,
        });
      });
      pending.clear();
      teardownWorker();
      setStatus('cold');
      resolve({
        ok: false,
        logs: [],
        tests: [],
        error,
        durationMs: Math.max(0, Math.round(performance.now() - started)),
        timedOut: true,
      });
    }, limit + 900);
    pending.set(id, { resolve, timer, started });
    w.postMessage({
      type: 'run',
      id,
      code,
      tests: opts.tests ?? '',
      ctx: opts.ctx === undefined ? null : JSON.stringify(opts.ctx),
    });
  });
}
