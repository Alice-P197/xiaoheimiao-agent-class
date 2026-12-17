import { useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, CHAPTER_BY_ID } from './data/course';
import { labsForChapter } from './data/labs';
import { ChapterView } from './components/ChapterView';
import { Footer } from './components/Footer';
import { Home } from './components/Home';
import { Icon } from './components/Icon';
import { Sidebar } from './components/Sidebar';
import { Studio } from './components/Studio';
import { TopBar } from './components/TopBar';

type Route = { view: 'home' } | { view: 'chapter'; id: number } | { view: 'studio' };

interface ProgressState {
  completed: number[];
  solved: string[];
  drafts: Record<string, string>;
}

const STORAGE_KEY = 'xiaoheimiao-agent-class:progress:v2';
const EMPTY_PROGRESS: ProgressState = { completed: [], solved: [], drafts: {} };
const pad = (n: number) => String(n).padStart(2, '0');

function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const data = JSON.parse(raw);
    const completed = Array.isArray(data.completed)
      ? data.completed.filter((n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= CHAPTERS.length)
      : [];
    const solved = Array.isArray(data.solved)
      ? data.solved.filter((s: unknown) => typeof s === 'string')
      : [];
    const drafts =
      data.drafts && typeof data.drafts === 'object' && !Array.isArray(data.drafts)
        ? (data.drafts as Record<string, string>)
        : {};
    return { completed, solved, drafts };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function parseRoute(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '');
  if (/^studio\/?$/.test(raw)) return { view: 'studio' };
  const match = raw.match(/^chapter\/(\d+)\/?$/);
  if (match) {
    const id = Number(match[1]);
    if (CHAPTER_BY_ID[id]) return { view: 'chapter', id };
  }
  return { view: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute());
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState('');
  const toastTimer = useRef<number | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const routeKey = route.view === 'chapter' ? `chapter-${route.id}` : route.view;
  const chapter = route.view === 'chapter' ? CHAPTER_BY_ID[route.id] : null;
  const completedSet = useMemo(() => new Set(progress.completed), [progress.completed]);
  const solvedSet = useMemo(() => new Set(progress.solved), [progress.solved]);
  const tocSections = useMemo(
    () =>
      chapter
        ? [
            ...chapter.sections.map((s) => ({ id: s.id, title: s.title })),
            { id: 'code-examples', title: '双语言代码实战' },
            { id: 'deepdive', title: '深度精讲与面试追问' },
          ]
        : [],
    [chapter]
  );

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // storage unavailable: progress remains in memory for this session
    }
  }, [progress]);

  useEffect(() => {
    document.title = chapter
      ? `第 ${pad(chapter.id)} 章 · ${chapter.title} — 小黑喵 Agent 开发小课堂`
      : route.view === 'studio'
        ? '项目工坊 · 小黑喵 Agent 工作台 — 小黑喵 Agent 开发小课堂'
        : '小黑喵 Agent 开发小课堂';
    window.scrollTo({ top: 0, behavior: 'auto' });
    setMobileOpen(false);
    setActiveSection(chapter ? chapter.sections[0]?.id ?? '' : '');
  }, [routeKey, chapter, route.view]);

  useEffect(() => {
    if (!chapter) {
      setScrollProgress(0);
      return;
    }
    let raf = 0;
    const update = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setScrollProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [chapter]);

  useEffect(() => {
    if (!chapter) return;
    const ids = [...chapter.sections.map((s) => s.id), 'code-examples', 'deepdive'];
    const update = () => {
      let current = ids[0] ?? '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) current = id;
      }
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 6) {
        current = ids[ids.length - 1] ?? current;
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [chapter]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  useEffect(() => {
    if (!resetOpen) return;
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setResetOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [resetOpen]);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  };

  const setDraft = (labId: string, code: string) => {
    setProgress((prev) => ({ ...prev, drafts: { ...prev.drafts, [labId]: code } }));
  };

  const markLabSolved = (labId: string, chapterId: number) => {
    if (progress.solved.includes(labId)) return;
    const chapterWasDone = progress.completed.includes(chapterId);
    const nextSolved = [...progress.solved, labId];
    const allSolved = labsForChapter(chapterId).every((lab) => nextSolved.includes(lab.id));

    setProgress((prev) => {
      const solved = prev.solved.includes(labId) ? prev.solved : [...prev.solved, labId];
      const nowAll =
        labsForChapter(chapterId).every((lab) => solved.includes(lab.id)) &&
        !prev.completed.includes(chapterId);
      const completed = nowAll
        ? [...prev.completed, chapterId].sort((a, b) => a - b)
        : prev.completed;
      return { ...prev, solved, completed };
    });

    if (allSolved && !chapterWasDone) showToast(`第 ${pad(chapterId)} 章已完成`);
    else showToast('实验通过');
  };

  const toggleComplete = (chapterId: number) => {
    const has = progress.completed.includes(chapterId);
    setProgress((prev) => ({
      ...prev,
      completed: prev.completed.includes(chapterId)
        ? prev.completed.filter((id) => id !== chapterId)
        : [...prev.completed, chapterId].sort((a, b) => a - b),
    }));
    showToast(has ? '已取消完成标记' : `第 ${pad(chapterId)} 章已完成`);
  };

  const resetProgress = () => {
    setProgress({ completed: [], solved: [], drafts: {} });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setResetOpen(false);
    showToast('学习进度已重置');
  };

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    setActiveSection(id);
  };

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        跳到正文
      </a>

      <Sidebar
        open={mobileOpen}
        view={route.view}
        chapterId={route.view === 'chapter' ? route.id : null}
        completed={completedSet}
        onClose={() => setMobileOpen(false)}
        onResetRequest={() => setResetOpen(true)}
      />
      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <TopBar
          view={route.view}
          chapter={chapter}
          completedCount={completedSet.size}
          scrollProgress={scrollProgress}
          onMenu={() => setMobileOpen(true)}
          sections={tocSections}
          activeSection={activeSection}
          onJump={jumpTo}
        />

        {route.view === 'studio' ? (
          <Studio completed={completedSet} />
        ) : route.view === 'home' || !chapter ? (
          <Home completed={completedSet} />
        ) : (
          <main id="main-content" className="chapter-shell">
            <ChapterView
              chapter={chapter}
              completed={completedSet.has(chapter.id)}
              drafts={progress.drafts}
              solvedLabs={solvedSet}
              onDraftChange={setDraft}
              onSolveLab={markLabSolved}
              onToggleComplete={toggleComplete}
            />
          </main>
        )}

        <Footer />
      </div>

      {chapter && tocSections.length > 0 && (
        <aside className="page-toc" aria-label="本页目录">
          <div className="page-toc-title">本章目录</div>
          <ul>
            {tocSections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`page-toc-item ${activeSection === s.id ? 'is-active' : ''}`}
                  onClick={() => jumpTo(s.id)}
                >
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <div className={`toast ${toast ? 'is-on' : ''}`} role="status" aria-live="polite">
        {toast && (
          <>
            <Icon name="check" size={15} />
            <span>{toast}</span>
          </>
        )}
      </div>

      {resetOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setResetOpen(false);
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-desc">
            <div className="modal-icon" aria-hidden="true">
              <Icon name="alert" size={20} />
            </div>
            <h2 id="reset-title">重置学习进度</h2>
            <p id="reset-desc">将清除全部章节完成记录、实验通过状态和草稿代码，且无法恢复。</p>
            <div className="modal-actions">
              <button ref={cancelRef} type="button" className="btn btn-outline" onClick={() => setResetOpen(false)}>
                取消
              </button>
              <button type="button" className="btn btn-danger" onClick={resetProgress}>
                确认重置
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
