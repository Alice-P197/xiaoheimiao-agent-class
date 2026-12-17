import { useMemo } from 'react';
import { getCodeExample } from '../data/examples';
import { highlightCode } from '../lib/highlight';
import { renderInline } from './Blocks';
import { CopyButton } from './CodeBlock';
import { Icon } from './Icon';

function ExampleCard({
  lang,
  label,
  file,
  code,
  output,
}: {
  lang: 'python' | 'javascript';
  label: string;
  file: string;
  code: string;
  output: string;
}) {
  const html = useMemo(() => highlightCode(code, lang), [code, lang]);
  return (
    <div className={`ce-card ce-card--${lang}`}>
      <div className="ce-bar">
        <span className={`ce-lang ce-lang--${lang}`}>{label}</span>
        <span className="ce-file">{file}</span>
        <CopyButton text={code} tip={`复制 ${label} 代码`} />
      </div>
      <pre className="ce-code" tabIndex={0} aria-label={`${label} 示例代码`}>
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
      <div className="ce-output">
        <div className="ce-output-bar">
          <Icon name="terminal" size={13} />
          运行输出
          <span className="ce-output-hint">真实执行结果</span>
        </div>
        <pre>{output || '（无输出）'}</pre>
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
        <div className="ce-kicker">双语言代码实战 · Python × JavaScript</div>
        <h2 id="ce-title">同一道题，两种语言，真实运行输出</h2>
        <p className="ce-scenario">{ex.scenario}</p>
      </header>

      <div className="ce-title-row">
        <span className="ce-step">代码实战</span>
        <h3>{ex.title}</h3>
      </div>

      <div className="ce-grid">
        <ExampleCard lang="python" label="Python" file={`ch${n}.py`} code={ex.python} output={ex.pythonOutput} />
        <ExampleCard lang="javascript" label="JavaScript" file={`ch${n}.js`} code={ex.javascript} output={ex.jsOutput} />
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
