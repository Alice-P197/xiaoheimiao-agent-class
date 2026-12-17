import { useRef, useState, useSyncExternalStore } from 'react';
import { getCodeExample } from '../data/examples';
import { runInSandbox, type RunResult } from '../lib/runner';
import { getPyStatus, runPython, subscribePyStatus } from '../lib/pyRunner';
import { CodeEditor } from './CodeEditor';
import { renderInline } from './Blocks';
import { CopyButton } from './CodeBlock';
import { Icon } from './Icon';

const normalizeOutput = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');

function ExampleCard({
  lang,
  label,
  file,
  initialCode,
  referenceOutput,
}: {
  lang: 'python' | 'javascript';
  label: string;
  file: string;
  initialCode: string;
  referenceOutput: string;
}) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false);
  const pyStatus = useSyncExternalStore(subscribePyStatus, getPyStatus, getPyStatus);

  const changed = code !== initialCode;
  const run = async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    try {
      const res = lang === 'python' ? await runPython(code) : await runInSandbox(code, '');
      setResult(res);
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  };

  const reset = () => {
    setCode(initialCode);
    setResult(null);
  };

  const actualOutput = result && !result.error ? result.logs.map((l) => l.text).join('\n') : '';
  const matches = Boolean(result && !result.error && normalizeOutput(actualOutput) === normalizeOutput(referenceOutput));

  let hint = '参考输出 · 已校验';
  let hintTone = '';
  if (running) {
    hint = lang === 'python' && pyStatus !== 'ready' ? '首次运行需加载 Python 运行时（约 10 MB）…' : '运行中…';
    hintTone = 'is-run';
  } else if (result?.error) {
    hint = '运行出错';
    hintTone = 'is-fail';
  } else if (result && matches) {
    hint = `与参考输出一致 · ${result.durationMs} ms`;
    hintTone = 'is-pass';
  } else if (result) {
    hint = '输出与参考不同';
    hintTone = 'is-diff';
  } else if (changed) {
    hint = '代码已修改，点击运行';
    hintTone = 'is-diff';
  }

  return (
    <div className={`ce-card ce-card--${lang}`}>
      <div className="ce-bar">
        <span className={`ce-lang ce-lang--${lang}`}>{label}</span>
        <span className="ce-file">{file}</span>
        {(changed || result) && (
          <button type="button" className="ce-tool" onClick={reset} aria-label="恢复参考代码" data-tip="恢复参考代码">
            <Icon name="reset" size={14} />
          </button>
        )}
        <CopyButton text={code} tip={`复制 ${label} 代码`} />
        <button type="button" className="ce-run" onClick={run} disabled={running}>
          <Icon name={running ? 'loader' : 'play'} size={13} className={running ? 'spin' : undefined} />
          {running ? '运行中' : '运行'}
        </button>
      </div>

      <div className="ce-editor">
        <CodeEditor
          value={code}
          onChange={setCode}
          onRun={run}
          lang={lang}
          ariaLabel={`${label} 示例代码，可在线编辑并运行`}
        />
      </div>

      <div className="ce-output">
        <div className="ce-output-bar">
          <Icon name="terminal" size={13} />
          {result ? '运行输出' : '参考输出'}
          <span className={`ce-output-hint ${hintTone}`}>{hint}</span>
        </div>
        {result?.error ? (
          <pre className="ce-error">{result.error}</pre>
        ) : (
          <pre className={result ? 'is-live' : undefined}>{result ? actualOutput || '（没有输出）' : referenceOutput}</pre>
        )}
        {result && !result.error && !matches && (
          <div className="ce-ref">
            <span className="ce-ref-label">参考输出</span>
            <pre>{referenceOutput}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

export function CodeExamples({ chapterId }: { chapterId: number }) {
  const ex = getCodeExample(chapterId);
  if (!ex) return null;
  const n = String(chapterId).padStart(2, '0');
  return (
    <section className="code-examples" id="code-examples" aria-labelledby="ce-title">
      <header className="ce-head">
        <div className="ce-kicker">双语言代码实战 · Python × JavaScript · 可在线编辑运行</div>
        <h2 id="ce-title">同一道题，两种语言，在浏览器里直接运行</h2>
        <p className="ce-scenario">{ex.scenario}</p>
      </header>

      <div className="ce-title-row">
        <span className="ce-step">代码实战</span>
        <h3>{ex.title}</h3>
      </div>

      <div className="ce-grid">
        <ExampleCard
          key={`py-${chapterId}`}
          lang="python"
          label="Python"
          file={`ch${n}.py`}
          initialCode={ex.python}
          referenceOutput={ex.pythonOutput}
        />
        <ExampleCard
          key={`js-${chapterId}`}
          lang="javascript"
          label="JavaScript"
          file={`ch${n}.js`}
          initialCode={ex.javascript}
          referenceOutput={ex.jsOutput}
        />
      </div>

      <div className="ce-notes">
        <div className="ce-walk">
          <div className="ce-notes-title">
            <Icon name="list" size={15} />
            逐行看懂
          </div>
          <ol>
            {ex.walkthrough.map((item, i) => (
              <li key={i}>
                <span className="ce-num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{renderInline(item)}</span>
              </li>
            ))}
          </ol>
        </div>
        <aside className="ce-takeaway">
          <div className="ce-notes-title">
            <Icon name="bulb" size={15} />
            工程落地
          </div>
          <p>{ex.takeaway}</p>
        </aside>
      </div>
    </section>
  );
}
