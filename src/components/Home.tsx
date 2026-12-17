import {
  CHAPTERS,
  PARTS,
  TOTAL_LABS,
  chaptersInPart,
  labCountForChapter,
} from '../data/course';
import { HeroLoop } from './HeroLoop';
import { Icon } from './Icon';

interface Props {
  completed: Set<number>;
}

const CASES = [
  {
    chapter: 1,
    kind: '大模型基础',
    title: '客服机器人为什么记错政策',
    desc: '幻觉不是靠更强的模型解决的，而是靠上下文、检索与边界设计。',
  },
  {
    chapter: 5,
    kind: '单智能体',
    title: '电商退款助手',
    desc: '读取自动执行，写入保留确认：把循环、工具与权限装进一个可靠闭环。',
  },
  {
    chapter: 8,
    kind: '记忆与 RAG',
    title: '企业制度问答',
    desc: '按部门、版本与生效日期过滤，并核查每个引用是否真的支撑结论。',
  },
  {
    chapter: 10,
    kind: '多智能体',
    title: '竞品调研小组',
    desc: 'Supervisor 拆解与汇总，Worker 隔离上下文并行检索并合并冲突证据。',
  },
  {
    chapter: 11,
    kind: '状态图',
    title: '深度研究报告生成',
    desc: '并行检索、事实核查、修订循环与检查点恢复组成可审计的状态图。',
  },
  {
    chapter: 14,
    kind: 'Harness',
    title: '代码修复 Harness',
    desc: '探索子智能体、权限规则、临时工作区沙箱与钩子协作完成修复。',
  },
  {
    chapter: 18,
    kind: '客户端设计',
    title: '四大客户端对比与选型',
    desc: 'Claude Code、Codex、DSH 与 Antigravity：四条路线与各自的权衡。',
  },
  {
    chapter: 20,
    kind: '面试冲刺',
    title: '60 分钟系统设计面试',
    desc: '从需求澄清到架构、可靠性、安全、评测与权衡的完整答题框架。',
  },
];

const CASE_COUNT = CHAPTERS.flatMap((ch) => ch.sections.flatMap((s) => s.blocks)).filter(
  (b) => b.type === 'case'
).length;

const pad = (n: number) => String(n).padStart(2, '0');

export function Home({ completed }: Props) {
  const nextChapter = CHAPTERS.find((ch) => !completed.has(ch.id)) ?? CHAPTERS[0];
  const started = completed.size > 0;

  const scrollToSyllabus = () => {
    const el = document.getElementById('syllabus');
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <main id="main-content" className="home">
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="hero-kicker-mark" aria-hidden="true" />
            交互式工程教程 · 从零基础到大厂面试
          </div>
          <h1 className="hero-title">
            <span className="hero-title-cat">小黑喵</span>
            Agent 开发
            <span className="hero-title-accent">小课堂</span>
          </h1>
          <p className="hero-lead">
            五个阶段、二十个章节、五十四道可运行代码题。从大模型如何工作开始，把单 Agent
            讲透，再走到多智能体、Harness 架构，最后对比 Claude Code、Codex、DSH 与
            Antigravity 的客户端设计，带你真正从入门到精通。
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary btn-lg" href={`#/chapter/${nextChapter.id}`}>
              {started ? '继续学习' : '开始学习'}
              <Icon name="arrow-right" size={17} />
            </a>
            <button type="button" className="btn btn-outline btn-lg" onClick={scrollToSyllabus}>
              课程地图
              <Icon name="arrow-down" size={16} />
            </button>
          </div>
          <dl className="hero-stats">
            <div>
              <dt>章节</dt>
              <dd>{CHAPTERS.length}</dd>
            </div>
            <div>
              <dt>代码题</dt>
              <dd>{TOTAL_LABS}</dd>
            </div>
            <div>
              <dt>典型案例</dt>
              <dd>{CASE_COUNT}</dd>
            </div>
            <div>
              <dt>学习阶段</dt>
              <dd>{PARTS.length}</dd>
            </div>
          </dl>
        </div>
        <div className="hero-visual">
          <div className="hero-visual-glow" aria-hidden="true" />
          <HeroLoop />
        </div>
      </section>

      <section className="syllabus" id="syllabus" aria-labelledby="syllabus-title">
        <header className="section-head">
          <h2 id="syllabus-title">课程地图</h2>
          <p>五个阶段，二十个章节：从大模型原理出发，一路走到客户端设计与面试冲刺。</p>
        </header>

        <div className="phases">
          {PARTS.map((part) => (
            <section key={part.id} className={`phase phase--${part.accent}`} aria-labelledby={`phase-${part.id}`}>
              <header className="phase-head">
                <div className="phase-ordinal" aria-hidden="true">
                  {part.ordinal}
                </div>
                <div className="phase-info">
                  <div className="phase-kicker">第 {part.ordinal} 阶段</div>
                  <h3 id={`phase-${part.id}`}>{part.name}</h3>
                  <p>{part.description}</p>
                </div>
              </header>

              <ol className="chapter-list">
                {chaptersInPart(part.id).map((ch) => {
                  const done = completed.has(ch.id);
                  const labs = labCountForChapter(ch.id);
                  return (
                    <li key={ch.id}>
                      <a
                        href={`#/chapter/${ch.id}`}
                        className={`chapter-row ${done ? 'is-done' : ''}`}
                        aria-label={`第 ${ch.id} 章 ${ch.title}：${ch.subtitle}`}
                      >
                        <span className="chapter-row-num">{pad(ch.id)}</span>
                        <span className="chapter-row-main">
                          <span className="chapter-row-title">{ch.title}</span>
                          <span className="chapter-row-sub">{ch.subtitle}</span>
                        </span>
                        <span className="chapter-row-meta">
                          <span>{ch.minutes} 分钟</span>
                          <span>{labs} 道代码题</span>
                        </span>
                        <span className="chapter-row-status">
                          {done ? (
                            <>
                              <Icon name="circle-check" size={16} />
                              已完成
                            </>
                          ) : (
                            <Icon name="arrow-right" size={16} />
                          )}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </section>

      <section className="home-cases" aria-labelledby="cases-title">
        <header className="section-head">
          <h2 id="cases-title">典型应用场景</h2>
          <p>每章一个真实业务切面，从单智能体到客户端选型，看懂架构选择背后的权衡。</p>
        </header>
        <div className="case-links">
          {CASES.map((c) => (
            <a key={c.title} href={`#/chapter/${c.chapter}`} className="case-link">
              <span className="case-link-top">
                <span className="case-link-kind">{c.kind}</span>
                <span className="case-link-ch">第 {pad(c.chapter)} 章</span>
              </span>
              <span className="case-link-title">{c.title}</span>
              <span className="case-link-desc">{c.desc}</span>
              <span className="case-link-arrow" aria-hidden="true">
                <Icon name="arrow-right" size={16} />
              </span>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
