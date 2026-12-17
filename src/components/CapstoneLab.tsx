import { useRef, useState, useSyncExternalStore } from 'react';
import capstonePy from '../examples/capstone.py?raw';
import capstoneJs from '../examples/capstone.js?raw';
import { runInSandbox, type RunResult } from '../lib/runner';
import { getPyStatus, runPython, subscribePyStatus } from '../lib/pyRunner';
import { byokReady, type ByokSettings } from '../lib/byok';
import { CodeEditor } from './CodeEditor';
import { Icon } from './Icon';

type Stack = 'python' | 'javascript';
type RunMode = 'offline' | 'live';

interface Props {
  byok: ByokSettings;
}

export function CapstoneLab({ byok }: Props) {
  const [stack, setStack] = useState<Stack>('python');
  const [pyCode, setPyCode] = useState(capstonePy);
  const [jsCode, setJsCode] = useState(capstoneJs);
  const [task, setTask] = useState('订单 A-1042 能退款吗？');
  const [autoApprove, setAutoApprove] = useState(true);
  const [result, setResult] = useState<RunResult | null>(null);
  const [runningMode, setRunningMode] = useState<RunMode | null>(null);
  const [ranLive, setRanLive] = useState(false);
  const runningRef = useRef(false);
  const pyStatus = useSyncExternalStore(subscribePyStatus, getPyStatus, getPyStatus);

  const liveAvailable = byok.enabled && byokReady(byok);
  const code = stack === 'python' ? pyCode : jsCode;
  const initialCode = stack === 'python' ? capstonePy : capstoneJs;
  const setCode = (next: string) => (stack === 'python' ? setPyCode(next) : setJsCode(next));

  const switchStack = (next: Stack) => {
    if (runningMode || next === stack) return;
    setStack(next);
    setResult(null);
  };

  const reset = () => {
    setCode(initialCode);
    setResult(null);
  };

  const run = async (mode: RunMode) => {
    if (runningRef.current) return;
    if (mode === 'live' && !liveAvailable) return;
    runningRef.current = true;
    setRunningMode(mode);
    setRanLive(mode === 'live');
    setResult(null);
    const ctx =
      mode === 'live'
        ? {
            baseUrl: byok.baseUrl.trim(),
            model: byok.model.trim(),
            apiKey: byok.apiKey.trim(),
            task: task.trim() || '订单 A-1042 能退款吗？',
            autoApprove,
          }
        : undefined;
    try {
      const res =
        stack === 'python'
          ? await runPython(code, {
              ctx,
              timeoutMs: mode === 'live' ? (pyStatus === 'ready' ? 45000 : 120000) : undefined,
            })
          : await runInSandbox(code, '', {
              ctx,
              allowNetwork: mode === 'live',
              timeoutMs: mode === 'live' ? 45000 : 8000,
              runtime: false,
            });
      setResult(res);
    } finally {
      runningRef.current = false;
      setRunningMode(null);
    }
  };

  const output = result && !result.error ? result.logs.map((l) => l.text).join('\n') : '';
  const changed = code !== initialCode;

  let statusText = '等待运行';
  let statusTone = '';
  if (runningMode) {
    statusText =
      stack === 'python' && pyStatus !== 'ready'
        ? '首次运行正在加载 Python 运行时（约 10 MB）…'
        : runningMode === 'live'
          ? '正在直连你的模型…'
          : '运行中…';
    statusTone = 'is-run';
  } else if (result?.error) {
    statusText = '运行出错';
    statusTone = 'is-fail';
  } else if (result) {
    statusText = `${ranLive ? 'BYOK 运行完成' : '离线自测完成'} · ${result.durationMs} ms`;
    statusTone = 'is-pass';
  }

  return (
    <div className="cap">
      <div className="cap-top">
        <div className="cap-tabs" role="tablist" aria-label="代码栈">
          <button
            type="button"
            role="tab"
            aria-selected={stack === 'python'}
            className={`cap-tab cap-tab--python ${stack === 'python' ? 'is-active' : ''}`}
            onClick={() => switchStack('python')}
          >
            Python <code>capstone.py</code>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={stack === 'javascript'}
            className={`cap-tab cap-tab--javascript ${stack === 'javascript' ? 'is-active' : ''}`}
            onClick={() => switchStack('javascript')}
          >
            JavaScript <code>capstone.js</code>
          </button>
        </div>
        <div className="cap-actions">
          {(changed || result) && (
            <button type="button" className="btn btn-ghost btn-sm cap-reset" onClick={reset} disabled={Boolean(runningMode)}>
              <Icon name="reset" size={13} />
              恢复初始代码
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline btn-sm cap-run-offline"
            onClick={() => run('offline')}
            disabled={Boolean(runningMode)}
          >
            <Icon name={runningMode === 'offline' ? 'loader' : 'play'} size={13} className={runningMode === 'offline' ? 'spin' : undefined} />
            离线自测
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm cap-run-live"
            onClick={() => run('live')}
            disabled={Boolean(runningMode) || !liveAvailable}
            data-tip={liveAvailable ? '用你的 Key 直连真实模型' : '先在上方填写并启用 BYOK'}
            aria-label="用我的 Key 运行真实模型"
          >
            <Icon name={runningMode === 'live' ? 'loader' : 'lock'} size={13} className={runningMode === 'live' ? 'spin' : undefined} />
            用我的 Key 运行
          </button>
        </div>
      </div>

      <div className="cap-workspace">
        <div className="cap-editor">
          <CodeEditor
            value={code}
            onChange={setCode}
            onRun={() => run('offline')}
            lang={stack}
            ariaLabel={`毕业内核 ${stack === 'python' ? 'Python' : 'JavaScript'} 代码，可在线编辑并运行`}
          />
        </div>

        <aside className="cap-side">
          <div className="cap-form">
            <label className="cap-field">
              <span>真实模型任务</span>
              <input
                type="text"
                value={task}
                onChange={(e) => setTask(e.target.value)}
                placeholder="订单 A-1042 能退款吗？"
                spellCheck={false}
                disabled={Boolean(runningMode)}
              />
            </label>
            <label className="cap-check">
              <input
                type="checkbox"
                checked={autoApprove}
                onChange={(e) => setAutoApprove(e.target.checked)}
                disabled={Boolean(runningMode)}
              />
              自动允许 create_refund 写入（模拟人工确认）
            </label>
            {!liveAvailable && (
              <p className="cap-live-hint">
                <Icon name="info" size={13} />
                在上方「模型接入（BYOK）」填写并启用 API Key 后，可以用真实模型运行当前内核。
              </p>
            )}
          </div>

          <div className="cap-console">
            <div className="cap-console-bar">
              <Icon name="terminal" size={13} />
              输出
              <span className={`cap-status ${statusTone}`}>{statusText}</span>
            </div>
            {result?.error ? (
              <pre className="is-err">{result.error}</pre>
            ) : (
              <pre>
                {result
                  ? output || '（没有输出）'
                  : '离线自测不需要 Key：会跑通「查订单 → 核政策 → 写入前确认 → 生成回答」。\n填好 BYOK 后点击「用我的 Key 运行」，同一个内核会直接调用你的模型。'}
              </pre>
            )}
          </div>

          {stack === 'python' && pyStatus === 'cold' && (
            <p className="cap-note">Python 首次运行会在浏览器内加载 Pyodide 运行时（来自 CDN），之后复用，不再重复下载。</p>
          )}
        </aside>
      </div>
    </div>
  );
}
