import {
  CHAPTERS,
  PART_BY_ID,
  labCountForChapter,
  type ChapterMeta,
} from '../data/course';
import { Blocks, renderInline } from './Blocks';
import { CodeExamples } from './CodeExamples';
import { DeepDive } from './DeepDive';
import { Icon } from './Icon';

interface Props {
  chapter: ChapterMeta;
  completed: boolean;
  drafts: Record<string, string>;
  solvedLabs: Set<string>;
  onDraftChange: (labId: string, code: string) => void;
  onSolveLab: (labId: string, chapterId: number) => void;
  onToggleComplete: (chapterId: number) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function ChapterView({
  chapter,
  completed,
  drafts,
  solvedLabs,
  onDraftChange,
  onSolveLab,
  onToggleComplete,
}: Props) {
  const part = PART_BY_ID[chapter.part];
  const prev = CHAPTERS.find((c) => c.id === chapter.id - 1);
  const next = CHAPTERS.find((c) => c.id === chapter.id + 1);
  const labs = labCountForChapter(chapter.id);

  return (
    <article className="chapter">
      <header className="chapter-head">
        <div className={`chapter-kicker chapter-kicker--${part.accent}`}>
          <span className="chapter-kicker-dot" aria-hidden="true" />
          <span>
            第 {part.ordinal} 阶段 · {part.name}
          </span>
        </div>

        <div className="chapter-title-row">
          <span className="chapter-big-num" aria-hidden="true">
            {pad(chapter.id)}
          </span>
          <div>
            <h1>{chapter.title}</h1>
            <p className="chapter-subtitle">{chapter.subtitle}</p>
          </div>
        </div>

        <p className="chapter-lead">{chapter.lead}</p>

        <div className="chapter-meta">
          <span>
            <Icon name="clock" size={15} />
            {chapter.minutes} 分钟
          </span>
          <span>
            <Icon name="book" size={15} />
            {chapter.difficulty}
          </span>
          <span>
            <Icon name="code" size={15} />
            {labs} 个代码实验
          </span>
          <span>
            <Icon name="terminal" size={15} />
            Python + JS 双语言
          </span>
        </div>

        <div className="objectives">
          <div className="objectives-title">学习目标</div>
          <ul>
            {chapter.objectives.map((o) => (
              <li key={o}>
                <span className="objectives-check" aria-hidden="true">
                  <Icon name="check" size={13} />
                </span>
                <span>{o}</span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <div className="chapter-body">
        {chapter.sections.map((section) => (
          <section key={section.id} id={section.id} className="chapter-section" aria-labelledby={`${section.id}-title`}>
            <h2 id={`${section.id}-title`}>{section.title}</h2>
            <Blocks
              blocks={section.blocks}
              chapterId={chapter.id}
              drafts={drafts}
              solvedLabs={solvedLabs}
              onDraftChange={onDraftChange}
              onSolveLab={onSolveLab}
            />
          </section>
        ))}
      </div>

      <CodeExamples chapterId={chapter.id} />

      <DeepDive chapterId={chapter.id} />

      <section className="takeaways" aria-labelledby="takeaways-title">
        <div className="takeaways-head">
          <span className="takeaways-mark" aria-hidden="true" />
          <h2 id="takeaways-title">本章要点</h2>
        </div>
        <ul>
          {chapter.takeaways.map((t, i) => (
            <li key={i}>
              <span className="takeaway-num" aria-hidden="true">
                {pad(i + 1)}
              </span>
              <span>{renderInline(t)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="refs" aria-labelledby="refs-title">
        <h2 id="refs-title">延伸阅读</h2>
        <ul>
          {chapter.references.map((r) => (
            <li key={r.url}>
              <a href={r.url} target="_blank" rel="noreferrer noopener">
                <span className="ref-main">
                  <span className="ref-title">{r.title}</span>
                  <span className="ref-source">{r.source}</span>
                </span>
                <Icon name="external" size={15} />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className={`chapter-complete ${completed ? 'is-done' : ''}`}>
        <div className="chapter-complete-text">
          <strong>{completed ? '本章已完成' : '完成本章'}</strong>
          <span>{completed ? '已计入学习进度，可以继续下一章。' : '读完并跑通实验后，把进度记下来。'}</span>
        </div>
        <button
          type="button"
          className={`btn ${completed ? 'btn-done' : 'btn-primary'}`}
          onClick={() => onToggleComplete(chapter.id)}
          aria-pressed={completed}
        >
          <Icon name={completed ? 'check' : 'circle-check'} size={16} />
          {completed ? '已完成' : '完成本章'}
        </button>
      </div>

      <nav className="chapter-nav" aria-label="章节翻页">
        {prev ? (
          <a href={`#/chapter/${prev.id}`} className="chap-nav chap-nav-prev">
            <span className="chap-nav-dir">
              <Icon name="arrow-left" size={15} />
              上一章
            </span>
            <span className="chap-nav-title">
              <span className="chap-nav-num">{pad(prev.id)}</span>
              {prev.title}
            </span>
          </a>
        ) : (
          <a href="#/" className="chap-nav chap-nav-prev">
            <span className="chap-nav-dir">
              <Icon name="arrow-left" size={15} />
              课程总览
            </span>
            <span className="chap-nav-title">返回课程地图</span>
          </a>
        )}

        {next ? (
          <a href={`#/chapter/${next.id}`} className="chap-nav chap-nav-next">
            <span className="chap-nav-dir">
              下一章
              <Icon name="arrow-right" size={15} />
            </span>
            <span className="chap-nav-title">
              <span className="chap-nav-num">{pad(next.id)}</span>
              {next.title}
            </span>
          </a>
        ) : (
          <a href="#/" className="chap-nav chap-nav-next">
            <span className="chap-nav-dir">
              全部完成
              <Icon name="check" size={15} />
            </span>
            <span className="chap-nav-title">返回课程地图</span>
          </a>
        )}
      </nav>
    </article>
  );
}
