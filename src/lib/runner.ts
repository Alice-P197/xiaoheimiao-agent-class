import runtimeSource from '../runner/runtime.js?raw';

export interface TestResult {
  name: string;
  ok: boolean;
  error?: string;
}

export interface LogEntry {
  level: 'log' | 'info' | 'warn' | 'error';
  text: string;
}

export interface RunResult {
  ok: boolean;
  logs: LogEntry[];
  tests: TestResult[];
  error: string | null;
  durationMs: number;
  timedOut?: boolean;
}

const RUNNER_SCRIPT = `
(function () {
  var DEFAULT_TIMEOUT_MS = 5000;

  function fmt(v) {
    if (typeof v === 'string') return v;
    if (v instanceof Error) return v.stack || v.message;
    if (typeof v === 'function') return '[Function ' + (v.name || 'anonymous') + ']';
    try {
      var s = JSON.stringify(v, null, 2);
      if (s === undefined) return String(v);
      return s.length > 2400 ? s.slice(0, 2400) + '…' : s;
    } catch (e) {
      return String(v);
    }
  }

  window.addEventListener('message', async function (event) {
    var data = event.data || {};
    if (data.type !== 'run') return;
    var TIMEOUT_MS = Number(data.timeoutMs) > 0 ? Number(data.timeoutMs) : DEFAULT_TIMEOUT_MS;
    globalThis.__XHM_CTX__ = data.ctx === undefined ? null : data.ctx;

    var logs = [];
    var fakeConsole = {};
    ['log', 'info', 'warn', 'error'].forEach(function (level) {
      fakeConsole[level] = function () {
        var args = Array.prototype.slice.call(arguments);
        logs.push({ level: level, text: args.map(fmt).join(' ') });
      };
    });

    function safe(v) {
      try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    globalThis.assert = function (cond, message) {
      if (!cond) throw new Error(message || '断言失败');
    };
    globalThis.assertEqual = function (actual, expected, message) {
      if (!Object.is(actual, expected)) {
        throw new Error((message ? message + '：' : '') + '期望 ' + safe(expected) + '，实际 ' + safe(actual));
      }
    };

    var tests = [];
    globalThis.check = async function (name, fn) {
      try {
        await fn();
        tests.push({ name: name, ok: true });
      } catch (e) {
        tests.push({ name: name, ok: false, error: e && e.message ? e.message : String(e) });
      }
    };

    var error = null;
    try {
      var AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      var body = 'var __start = Date.now();\\n' + data.code + '\\n;\\n' + data.tests + '\\n;';
      var fn = new AsyncFunction('console', body);
      var started = Date.now();
      await Promise.race([
        fn(fakeConsole),
        new Promise(function (_, reject) {
          setTimeout(function () {
            reject(new Error('运行超时（' + Math.round(TIMEOUT_MS / 1000) + ' 秒）：可能存在死循环、未结束的 Promise，或模型接口响应过慢'));
          }, TIMEOUT_MS);
        })
      ]);
    } catch (e) {
      if (e && e.name === 'SyntaxError') {
        error = 'SyntaxError: ' + e.message;
      } else {
        error = e && e.message ? e.message : String(e);
      }
    }

    parent.postMessage({ type: 'result', logs: logs, tests: tests, error: error }, '*');
  });

  parent.postMessage({ type: 'ready' }, '*');
})();
`;

const IFDOC = (allowNetwork = false) =>
  '<!doctype html><html><head><meta charset="utf-8">' +
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\'; style-src \'unsafe-inline\'' +
  (allowNetwork ? "; connect-src *" : '') +
  '">' +
  '</head><body><script>' +
  runtimeSource +
  '\n' +
  RUNNER_SCRIPT +
  '<\/script></body></html>';

export interface SandboxOptions {
  /** 注入为 iframe 全局变量 __XHM_CTX__（会经过 postMessage 结构化克隆） */
  ctx?: unknown;
  /** 允许 iframe 内代码发起网络请求（仅毕业内核的 BYOK 运行使用）；默认禁止 */
  allowNetwork?: boolean;
  timeoutMs?: number;
  /** 是否加载 MockLLM / Agent 运行时（毕业内核不需要，可关闭以减小体积） */
  runtime?: boolean;
}

export function runInSandbox(code: string, tests: string, opts: SandboxOptions = {}): Promise<RunResult> {
  const timeoutMs = opts.timeoutMs ?? 5000;
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.setAttribute('title', '代码运行沙箱');
    iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;border:0;opacity:0;pointer-events:none;';

    const started = performance.now();
    let settled = false;
    let timer = 0;

    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    const finish = (result: RunResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    timer = window.setTimeout(() => {
      finish({
        ok: false,
        logs: [],
        tests: [],
        error: `运行超时（${Math.round(timeoutMs / 1000)} 秒）：可能存在死循环、未结束的 Promise，或模型接口响应过慢`,
        durationMs: Math.round(performance.now() - started),
        timedOut: true,
      });
    }, timeoutMs + 700);

    function onMessage(event: MessageEvent) {
      if (event.source !== iframe.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'ready') {
        iframe.contentWindow?.postMessage(
          { type: 'run', code, tests, ctx: opts.ctx, timeoutMs },
          '*'
        );
        return;
      }

      if (data.type === 'result') {
        const testList: TestResult[] = Array.isArray(data.tests) ? data.tests : [];
        const logs: LogEntry[] = Array.isArray(data.logs) ? data.logs : [];
        const error: string | null = data.error ?? null;
        finish({
          ok: !error && testList.length > 0 && testList.every((t) => t.ok),
          logs,
          tests: testList,
          error,
          durationMs: Math.max(0, Math.round(performance.now() - started)),
        });
      }
    }

    window.addEventListener('message', onMessage);
    document.body.appendChild(iframe);
    const doc = IFDOC(Boolean(opts.allowNetwork));
    iframe.srcdoc = opts.runtime === false ? doc.replace(runtimeSource + '\n', '') : doc;
  });
}
