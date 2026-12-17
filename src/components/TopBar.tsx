import { useEffect, useRef, useState } from 'react';
import { CHAPTERS, type ChapterMeta } from '../data/course';
import { Icon } from './Icon';

interface Props {
  view: 'home' | 'chapter' | 'studio';
  chapter: ChapterMeta | null;
  completedCount: number;
  scrollProgress: number;
  onMenu: () => void;
  sections: { id: string; title: string }[];
  activeSection: string;
  onJump: (id: string) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function TopBar({
  view,
  chapter,
  completedCount,
  scrollProgress,
  onMenu,
  sections,
  activeSection,
  onJump,
}: Props) {
  const [tocOpen, setTocOpen] = useState(false);
  const tocRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTocOpen(false);
  }, [chapter?.id]);

  useEffect(() => {
    if (!tocOpen) return;
    const onDown = (event: PointerEvent) => {
      if (tocRef.current && !tocRef.current.contains(event.target as Node)) {
        setTocOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTocOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [tocOpen]);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn topbar-menu"
          onClick={onMenu}
          aria-label="打开章节导航"
          data-tip="章节导航"
        >
          <Icon name="menu" size={19} />
        </button>
        {view === 'chapter' && chapter ? (
          <nav className="crumbs" aria-label="面包屑">
            <a href="#/" className="crumb-home">
              课程
            </a>
            <Icon name="chevron-right" size={13} />
            <span className="crumb-chapter">第 {pad(chapter.id)} 章</span>
            <span className="crumb-title">{chapter.title}</span>
          </nav>
        ) : view === 'studio' ? (
          <nav className="crumbs" aria-label="面包屑">
            <a href="#/" className="crumb-home">
              课程
            </a>
            <Icon name="chevron-right" size={13} />
            <span className="crumb-title">项目工坊</span>
          </nav>
        ) : (
          <span className="topbar-title">课程总览</span>
        )}
      </div>

      <div className="topbar-right">
        {view === 'chapter' && sections.length > 0 && (
          <div className="toc-wrap" ref={tocRef}>
            <button
              type="button"
              className={`topbar-btn ${tocOpen ? 'is-active' : ''}`}
              onClick={() => setTocOpen((v) => !v)}
              aria-expanded={tocOpen}
              aria-haspopup="true"
              data-tip="本章目录"
            >
              <Icon name="list" size={15} />
              <span>目录</span>
            </button>
            {tocOpen && (
              <div className="toc-pop" aria-label="本章目录">
                <div className="toc-pop-title">本章目录</div>
                <ul>
                  {sections.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={`toc-pop-item ${activeSection === s.id ? 'is-active' : ''}`}
                        onClick={() => {
                          onJump(s.id);
                          setTocOpen(false);
                        }}
                      >
                        <span className="toc-pop-dot" aria-hidden="true" />
                        <span>{s.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="topbar-progress" aria-label={`已完成 ${completedCount} / ${CHAPTERS.length} 章`}>
          <span className="tp-label">已完成</span>
          <span className="tp-num">
            {completedCount}
            <span> / {CHAPTERS.length}</span>
          </span>
          <span className="tp-bar" aria-hidden="true">
            <span style={{ width: `${(completedCount / CHAPTERS.length) * 100}%` }} />
          </span>
        </div>
      </div>

      {view === 'chapter' && (
        <div className="reading-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${scrollProgress})` }} />
        </div>
      )}
    </header>
  );
}
