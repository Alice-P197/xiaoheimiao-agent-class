import { DEEP_DIVES } from '../data/deepdive';
import { Icon } from './Icon';

export function DeepDive({ chapterId }: { chapterId: number }) {
  const data = DEEP_DIVES[chapterId];
  if (!data) return null;
  return (
    <section className="deepdive" id="deepdive" aria-labelledby="deepdive-title">
      <header className="dd-head">
        <div className="dd-kicker">精讲 · 数字例 · 面试追问</div>
        <h2 id="deepdive-title">深入一层，把这一章真正学会</h2>
        <p className="dd-sub">看懂推导与数字，避开常见误区，再用面试追问检验自己是否真的理解。</p>
      </header>

      <div className="dd-worked">
        <div className="dd-label">数字例 / 推演</div>
        <h3>{data.workedTitle}</h3>
        <p>{data.workedIntro}</p>
        <ol>
          {data.workedPoints.map((point, i) => (
            <li key={i}>
              <span className="dd-step-num" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="dd-cols">
        <div className="dd-pitfalls">
          <div className="dd-label dd-label--warn">常见误区</div>
          <ul>
            {data.pitfalls.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
        <div className="dd-qa">
          <div className="dd-label dd-label--cobalt">面试追问</div>
          <div className="dd-qa-list">
            {data.qa.map((item, i) => (
              <details key={i} className="dd-qa-item">
                <summary>
                  <span className="dd-q">Q{i + 1}</span>
                  <span className="dd-q-text">{item.q}</span>
                  <Icon name="chevron-down" size={16} />
                </summary>
                <div className="dd-a">
                  <span className="dd-a-label">参考回答</span>
                  <p>{item.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
