import { useCallback, useMemo, useRef, useState } from 'react';
import type { LabMeta } from '../data/labs';
import { runInSandbox, type RunResult } from '../lib/runner';
import { CodeEditor } from './CodeEditor';
import { Icon } from './Icon';

interface Props {
  lab: LabMeta;
  initialCode: string;
  solved: boolean;
  onDraftChange: (code: string) => void;
  onSolved: () => void;
}

type Tab = 'checks' | 'console';
type Confirm = 'reset' | 'solution' | null;

export function Lab({ lab, initialCode, solved, onDraftChange, onSolved }: Props) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState<Tab>('checks');
  const [showHint, setShowHint] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [usingSolution, setUsingSolution] = useState(false);
  const runningRef = useRef(false);

  const handleChange = (next: string) => {
    setCode(next);
    setUsingSolution(false);
    onDraftChange(next);
  };

  const run = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    setConfirm(null);
    const res = await runInSandbox(code, lab.tests);
    runningRef.current = false;
    setRunning(false);
    setResult(res);
    setTab('checks');
    if (!res.error && res.tests.length > 0 && res.tests.every((t) => t.ok)) {
      onSolved();
    }
  }, [code, lab.tests, onSolved]);

  const applyReset = () => {
    setCode(lab.starter);
    onDraftChange(lab.starter);
    setUsingSolution(false);
    setResult(null);
    setConfirm(null);
    setTab('checks');
  };

  const applySolution = () => {
    setCode(lab.solution);
    onDraftChange(lab.solution);
    setUsingSolution(true);
    setResult(null);
    setConfirm(null);
    setTab('checks');
  };

  const passedCount = useMemo(() => (result ? result.tests.filter((t) => t.ok).length : 0), [result]);
  const totalCount = result ? result.tests.length : 0;
  const allPassed = Boolean(result && !result.error && totalCount > 0 && passedCount === totalCount);
  const outputTabId = `${lab.id}-panel`;

  return (
    <section className="lab" id={`lab-${lab.id}`} aria-labelledby={`lab-title-${lab.id}`}>
      <div className="lab-head">
        <div className="lab-kicker">
          <span className="lab-kicker-mark" aria-hidden="true" />
          <span>代码实验 {lab.order}</span>
          <span className="lab-kicker-sep" aria-hidden="true" />
          <span>{lab.difficulty}</span>
          <span className="lab-kicker-sep" aria-hidden="true" />
          <span>{lab.minutes} 分钟</span>
        </div>
        <div className="lab-title-row">
          <h3 id={`lab-title-${lab.id}`}>{lab.title}</h3>
          <span className={`lab-status ${solved ? 'is-solved' : ''}`}>
            <Icon name={solved ? 'check' : 'code'} size={14} />
            {solved ? '已通过' : '待完成'}
          </span>
        </div>
        <p className="lab-brief">{lab.brief}</p>
        <ul className="lab-goals" aria-label="实验目标">
          {lab.goals.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>
      </div>

      <div className="lab-toolbar">
        <button
          type="button"
          className="btn btn-run"
          onClick={run}
          disabled={running}
          data-tip="运行 (Ctrl+Enter)"
          aria-label="运行代码"
        >
          <Icon name={running ? 'loader' : 'play'} size={15} className={running ? 'spin' : undefined} />
          {running ? '运行中' : '运行'}
        </button>
        <div className="lab-tools">
          <button
            type="button"
            className={`tool-btn ${showGuide ? 'is-active' : ''}`}
            onClick={() => setShowGuide((v) => !v)}
            aria-expanded={showGuide}
            data-tip="题解精讲与面试延伸"
          >
            <Icon name="book" size={15} />
            <span>精讲</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${showHint ? 'is-active' : ''}`}
            onClick={() => setShowHint((v) => !v)}
            aria-expanded={showHint}
            data-tip="查看提示"
          >
            <Icon name="bulb" size={15} />
            <span>提示</span>
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => setConfirm('solution')}
            data-tip="查看参考答案"
          >
            <Icon name="eye" size={15} />
            <span>答案</span>
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => setConfirm('reset')}
            data-tip="恢复初始代码"
          >
            <Icon name="reset" size={15} />
            <span>重置</span>
          </button>
        </div>
      </div>

      {showHint && (
        <div className="lab-hint">
          <div className="lab-hint-title">
            <Icon name="bulb" size={14} />
            提示
          </div>
          <ol>
            {lab.hints.map((hint) => (
              <li key={hint}>{hint}</li>
            ))}
          </ol>
        </div>
      )}

      {showGuide && (
        <div className="lab-guide">
          <div className="lab-guide-title">
            <Icon name="book" size={14} />
            题解精讲
          </div>
          <div className="lab-guide-grid">
            <div className="lg-block lg-approach">
              <h4>解题思路</h4>
              <p>{lab.guide.approach}</p>
            </div>
            {lab.guide.steps.length > 0 && (
              <div className="lg-block">
                <h4>关键步骤</h4>
                <ol>
                  {lab.guide.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
            )}
            {lab.guide.pitfalls.length > 0 && (
              <div className="lg-block">
                <h4>常见坑</h4>
                <ul>
                  {lab.guide.pitfalls.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {lab.guide.interview && (
              <div className="lg-block lg-interview">
                <h4>面试延伸</h4>
                <p>{lab.guide.interview}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {confirm && (
        <div className="lab-confirm" role="alertdialog" aria-label="确认操作">
          <span>
            {confirm === 'reset'
              ? '将清空当前代码并恢复为初始版本。'
              : '将用参考答案替换当前代码。'}
          </span>
          <div className="lab-confirm-actions">
            <button
              type="button"
              className={`btn btn-sm ${confirm === 'reset' ? 'btn-danger' : 'btn-primary'}`}
              onClick={confirm === 'reset' ? applyReset : applySolution}
            >
              {confirm === 'reset' ? '确认重置' : '替换'}
            </button>
            <button type="button" className="btn btn-ghost-dark btn-sm" onClick={() => setConfirm(null)}>
              取消
            </button>
          </div>
        </div>
      )}

      <div className="lab-body">
        <div className="lab-pane lab-editor-pane">
          <div className="pane-bar">
            <span className="pane-label">
              <Icon name="code" size={14} />
              exercise.js
            </span>
            {usingSolution ? (
              <span className="pane-tag">参考答案</span>
            ) : (
              <span className="pane-tag pane-tag-muted">Ctrl + Enter</span>
            )}
          </div>
          <CodeEditor value={code} onChange={handleChange} onRun={run} ariaLabel={`${lab.title} 代码编辑器`} />
        </div>

        <div className="lab-pane lab-output-pane">
          <div className="pane-bar pane-bar-tabs">
            <div className="tabs" role="tablist" aria-label="运行结果">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'checks'}
                className={`tab ${tab === 'checks' ? 'is-active' : ''}`}
                onClick={() => setTab('checks')}
              >
                检查
                {result && (
                  <span className={`tab-count ${allPassed ? 'is-pass' : ''}`}>
                    {passedCount}/{totalCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'console'}
                className={`tab ${tab === 'console' ? 'is-active' : ''}`}
                onClick={() => setTab('console')}
              >
                输出
                {result && result.logs.length > 0 && <span className="tab-count">{result.logs.length}</span>}
              </button>
            </div>
            {result && <span className="run-meta">{result.durationMs} ms</span>}
          </div>

          <div className="output-body" id={outputTabId} role="tabpanel">
            {!result && !running && (
              <div className="output-empty">
                <Icon name="terminal" size={18} />
                <span>等待运行</span>
              </div>
            )}

            {running && (
              <div className="output-empty">
                <Icon name="loader" size={18} className="spin" />
                <span>正在执行</span>
              </div>
            )}

            {!running && result && tab === 'checks' && (
              <div className="checks">
                {result.error ? (
                  <div className="run-error">
                    <div className="run-error-title">
                      <Icon name="alert" size={15} />
                      运行出错
                    </div>
                    <pre>{result.error}</pre>
                  </div>
                ) : totalCount === 0 ? (
                  <div className="output-empty">
                    <span>没有检查项</span>
                  </div>
                ) : (
                  <div className={`checks-summary ${allPassed ? 'is-pass' : 'is-fail'}`}>
                    <Icon name={allPassed ? 'circle-check' : 'circle-x'} size={17} />
                    <span>{allPassed ? `全部通过 ${passedCount} / ${totalCount}` : `通过 ${passedCount} / ${totalCount}`}</span>
                  </div>
                )}

                {result.tests.length > 0 && (
                  <ul className="test-list">
                    {result.tests.map((t, i) => (
                      <li key={`${t.name}-${i}`} className={`test-item ${t.ok ? 'is-pass' : 'is-fail'}`}>
                        <span className="test-icon">
                          <Icon name={t.ok ? 'circle-check' : 'circle-x'} size={17} />
                        </span>
                        <div className="test-content">
                          <span className="test-name">{t.name}</span>
                          {!t.ok && t.error && <span className="test-error">{t.error}</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {!running && result && tab === 'console' && (
              <div className="console">
                {result.logs.length > 0 ? (
                  result.logs.map((log, i) => (
                    <div key={i} className={`console-line level-${log.level}`}>
                      <span className="console-caret" aria-hidden="true">
                        ›
                      </span>
                      <span className="console-text">{log.text}</span>
                    </div>
                  ))
                ) : result.error ? (
                  <>
                    <div className="console-line level-error">
                      <span className="console-caret" aria-hidden="true">
                        ✗
                      </span>
                      <span className="console-text">运行出错（{result.durationMs} ms）</span>
                    </div>
                    <pre className="console-pre">{result.error}</pre>
                  </>
                ) : (
                  <>
                    <div className={`console-line ${allPassed ? 'level-info' : 'level-warn'}`}>
                      <span className="console-caret" aria-hidden="true">
                        ›
                      </span>
                      <span className="console-text">
                        运行完成 · 断言 {passedCount} / {totalCount} 通过 · {result.durationMs} ms
                      </span>
                    </div>
                    {result.tests.map((t, i) => (
                      <div key={`${t.name}-${i}`} className={`console-line ${t.ok ? 'level-info' : 'level-warn'}`}>
                        <span className="console-caret" aria-hidden="true">
                          {t.ok ? '✓' : '✗'}
                        </span>
                        <span className="console-text">
                          {t.name}
                          {!t.ok && t.error ? ` — ${t.error}` : ''}
                        </span>
                      </div>
                    ))}
                    <div className="console-line level-muted">
                      <span className="console-caret" aria-hidden="true">
                        #
                      </span>
                      <span className="console-text">代码没有调用 console.log()，以上是运行摘要与断言明细。</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
