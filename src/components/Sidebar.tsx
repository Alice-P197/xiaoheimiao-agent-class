import { CHAPTERS, PARTS, chaptersInPart } from '../data/course';
import { MILESTONES } from '../data/studio';
import { Icon } from './Icon';

interface Props {
  open: boolean;
  view: 'home' | 'chapter' | 'studio';
  chapterId: number | null;
  completed: Set<number>;
  onClose: () => void;
  onResetRequest: () => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="brand-mark">
      <rect width="40" height="40" rx="10" fill="#0B1B2B" />
      <path
        d="M11.5 17.5 L10 9.5 L17 13.6 H23 L30 9.5 L28.5 17.5 V26.5 A4.5 4.5 0 0 1 24 31 H16 A4.5 4.5 0 0 1 11.5 26.5 Z"
        fill="none"
        stroke="#F6F8F4"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="16.4" cy="22.4" r="2.1" fill="#F4A61A" />
      <circle cx="23.6" cy="22.4" r="2.1" fill="#5B84FF" />
      <path d="M20 18.5 V 15.5" fill="none" stroke="#F6F8F4" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="1.5 2.4" />
    </svg>
  );
}

export function Sidebar({ open, view, chapterId, completed, onClose, onResetRequest }: Props) {
  const doneCount = completed.size;
  const currentIndex = view === 'chapter' && chapterId ? CHAPTERS.findIndex((c) => c.id === chapterId) + 1 : 0;

  return (
    <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="课程导航">
      <div className="sidebar-brand-row">
        <a href="#/" className="brand" onClick={onClose} aria-label="小黑喵 Agent 开发小课堂 · 返回课程总览">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">小黑喵</span>
            <span className="brand-sub">Agent 开发小课堂</span>
          </span>
        </a>
        <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="关闭导航" data-tip="关闭">
          <Icon name="x" size={18} />
        </button>
      </div>

      <div className="side-progress">
        <div className="side-progress-top">
          <span className="side-progress-label">学习进度</span>
          <span className="side-progress-num">
            {doneCount}
            <span> / {CHAPTERS.length}</span>
          </span>
          <button
            type="button"
            className="icon-btn side-reset"
            onClick={onResetRequest}
            aria-label="重置学习进度"
            data-tip="重置进度"
          >
            <Icon name="reset" size={14} />
          </button>
        </div>
        <div className="side-progress-track" aria-hidden="true">
          {CHAPTERS.map((ch) => (
            <span
              key={ch.id}
              className={`sp-seg ${completed.has(ch.id) ? 'is-done' : ''} ${currentIndex === ch.id ? 'is-current' : ''}`}
            />
          ))}
        </div>
      </div>

      <a
        href="#/studio"
        className={`side-studio ${view === 'studio' ? 'is-active' : ''}`}
        aria-current={view === 'studio' ? 'page' : undefined}
        onClick={onClose}
      >
        <span className="side-studio-icon" aria-hidden="true">
          <Icon name="terminal" size={17} />
        </span>
        <span className="side-studio-main">
          <strong>项目工坊</strong>
          <small>工作台演示 · {MILESTONES.length} 个里程碑</small>
        </span>
        <span className="side-studio-count">
          {doneCount}/{MILESTONES.length}
        </span>
      </a>

      <nav className="side-nav" aria-label="章节目录">
        {PARTS.map((part) => (
          <div className="nav-part" key={part.id}>
            <div className="nav-part-head">
              <span className={`nav-part-ord nav-part-ord--${part.accent}`}>阶段 {part.ordinal}</span>
              <span className="nav-part-name">{part.name}</span>
            </div>
            <ul className="nav-list">
              {chaptersInPart(part.id).map((ch) => {
                const active = view === 'chapter' && chapterId === ch.id;
                const done = completed.has(ch.id);
                return (
                  <li key={ch.id}>
                    <a
                      href={`#/chapter/${ch.id}`}
                      className={`nav-item ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => {
                        onClose();
                        if (active) window.scrollTo({ top: 0, behavior: 'auto' });
                      }}
                    >
                      <span className="nav-num">{pad(ch.id)}</span>
                      <span className="nav-title">{ch.title}</span>
                      {done && (
                        <span className="nav-done" aria-label="已完成">
                          <Icon name="check" size={13} />
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="sidebar-foot">
        <div className="side-path" aria-hidden="true">
          <span>大模型</span>
          <span className="side-path-line" />
          <span>单智能体</span>
          <span className="side-path-line" />
          <span>多智能体</span>
          <span className="side-path-line" />
          <span>Harness</span>
          <span className="side-path-line" />
          <span>客户端</span>
        </div>
      </div>
    </aside>
  );
}
