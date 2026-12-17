import { useMemo } from 'react';
import { CHAPTER_BY_ID, labCountForChapter } from '../data/course';
import { MILESTONES, WORKBENCH_TOOLS } from '../data/studio';
import { CodeBlock } from './CodeBlock';
import { Icon } from './Icon';
import { Workbench } from './Workbench';

interface Props {
  completed: Set<number>;
}

const pad = (n: number) => String(n).padStart(2, '0');
const REPO = 'https://github.com/Alice-P197/xiaoheimiao-agent-class';

export function Studio({ completed }: Props) {
  const doneCount = useMemo(
    () => MILESTONES.filter((m) => completed.has(m.chapterId)).length,
    [completed]
  );
  const pct = Math.round((doneCount / MILESTONES.length) * 100);
  const allDone = doneCount === MILESTONES.length;

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <main id="main-content" className="studio-shell">
      <section className="studio-hero">
        <div className="studio-hero-copy">
          <div className="studio-kicker">项目工坊 · 毕业项目</div>
          <h1>
            从零搭建
            <br />
            <span>小黑喵 Agent 工作台</span>
          </h1>
          <p className="studio-lead">
            不是零散的小函数，而是一个真正能用的 Agent 应用：会查订单、会算金额、会检索制度、会在写入前停下来请你确认，
            并把每一次决策、工具调用与权限判定写进运行轨迹。20 个章节对应 20 个里程碑，每学完一章，你就给工作台装上一块零件。
          </p>
          <div className="studio-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => scrollTo('workbench')}>
              立即体验工作台
              <Icon name="arrow-right" size={17} />
            </button>
            <a className="btn btn-outline btn-lg" href="#/chapter/1">
              从第 1 章开始搭建
            </a>
          </div>
        </div>
        <div className="studio-stats">
          <div className="studio-stat studio-stat--main">
            <span className="studio-stat-label">项目里程碑</span>
            <strong>
              {doneCount}
              <span> / {MILESTONES.length}</span>
            </strong>
            <div className="studio-progress">
              <span style={{ width: `${pct}%` }} />
            </div>
            <span className="studio-stat-hint">{allDone ? '全部里程碑达成，工作台由你拼装完成' : '完成章节后自动点亮对应模块'}</span>
          </div>
          <div className="studio-stat-grid">
            <div className="studio-stat">
              <span className="studio-stat-label">已接入工具</span>
              <strong>{WORKBENCH_TOOLS.length}</strong>
            </div>
            <div className="studio-stat">
              <span className="studio-stat-label">开发语言</span>
              <strong>2</strong>
              <span className="studio-stat-hint">Python + JavaScript</span>
            </div>
            <div className="studio-stat">
              <span className="studio-stat-label">可运行代码题</span>
              <strong>54</strong>
            </div>
            <div className="studio-stat">
              <span className="studio-stat-label">里程碑章节</span>
              <strong>20</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="studio-section" id="workbench" aria-labelledby="wb-title">
        <header className="studio-sec-head">
          <span className="studio-sec-num" aria-hidden="true">01</span>
          <div>
            <h2 id="wb-title">先上手：工作台实时演示</h2>
            <p>
              这是用前 19 章模块拼出来的客户端内核，直接运行在页面里。试试「订单 A-1042 能退款吗？」，
              在它调用 <code>create_refund</code> 前选择允许或拒绝——两种选择会带来不同的最终回答与轨迹。
            </p>
          </div>
        </header>
        <Workbench />
        <div className="studio-capabilities">
          <a href="#/chapter/4">
            <strong>工具分发</strong>
            <span>查询、政策、检索、计算自动执行，结果按调用配对</span>
          </a>
          <a href="#/chapter/5">
            <strong>主循环</strong>
            <span>模型决策 → 工具调用 → 观察写回 → 下一轮或结束</span>
          </a>
          <a href="#/chapter/15">
            <strong>权限引擎</strong>
            <span>只读自动允许，生效写入必须由你确认，拒绝即不执行</span>
          </a>
          <a href="#/chapter/16">
            <strong>Trace 与预算</strong>
            <span>每次决策、工具观察与 Token 消耗都记录在轨迹里</span>
          </a>
        </div>
      </section>

      <section className="studio-section" aria-labelledby="ms-title">
        <header className="studio-sec-head">
          <span className="studio-sec-num" aria-hidden="true">02</span>
          <div>
            <h2 id="ms-title">20 个里程碑：每一章交付一个模块</h2>
            <p>每张卡片都是一个可以验收的交付物：学完对应章节、跑通章节实验并标记完成后，里程碑自动点亮。</p>
          </div>
        </header>

        <div className="ms-grid">
          {MILESTONES.map((m) => {
            const ch = CHAPTER_BY_ID[m.chapterId];
            const done = completed.has(m.chapterId);
            return (
              <a
                key={m.chapterId}
                href={`#/chapter/${m.chapterId}`}
                className={`ms-card ${done ? 'is-done' : ''}`}
                aria-label={`里程碑 ${m.chapterId}：${m.module}（${done ? '已完成' : '未完成'}）`}
              >
                <div className="ms-top">
                  <span className="ms-num">{pad(m.chapterId)}</span>
                  <span className="ms-stage">{m.stage}</span>
                  <span className="ms-state">
                    {done ? (
                      <>
                        <Icon name="circle-check" size={15} /> 已交付
                      </>
                    ) : (
                      '待完成'
                    )}
                  </span>
                </div>
                <h3>{m.module}</h3>
                <p className="ms-deliver">{m.deliverable}</p>
                <div className="ms-verify">
                  <span>验收</span>
                  {m.verify}
                </div>
                <div className="ms-foot">
                  <span>
                    第 {pad(m.chapterId)} 章 · {ch?.title ?? ''} · {labCountForChapter(m.chapterId)} 道题
                  </span>
                  <Icon name="arrow-right" size={15} />
                </div>
              </a>
            );
          })}
        </div>

        <div className={`studio-cert ${allDone ? 'is-ready' : ''}`}>
          <div className="studio-cert-badge" aria-hidden="true">
            {allDone ? <Icon name="check" size={22} /> : <Icon name="book" size={22} />}
          </div>
          <div>
            <strong>{allDone ? '毕业达成：小黑喵 Agent 工作台已由你完整拼装' : '毕业证书等待点亮'}</strong>
            <span>
              {allDone
                ? `你已完成全部 20 个里程碑：从上下文预算到权限引擎，再到客户端与综合内核。带着这个项目和 54 道题的错题清单去面试吧。`
                : `还差 ${MILESTONES.length - doneCount} 个里程碑。完成章节并点击「完成本章」后，这里会自动更新。`}
            </span>
          </div>
        </div>
      </section>

      <section className="studio-section" aria-labelledby="local-title">
        <header className="studio-sec-head">
          <span className="studio-sec-num" aria-hidden="true">03</span>
          <div>
            <h2 id="local-title">把同一个应用跑在本地：Python CLI 版</h2>
            <p>
              页面里的工作台是 JavaScript 引擎实时运行；仓库同时提供同一架构的 Python 实现，零第三方依赖，
              演示模式无需 API Key，也可以接入任意 OpenAI 兼容模型。
            </p>
          </div>
        </header>

        <div className="studio-local">
          <div className="studio-local-main">
            <div className="studio-local-steps">
              <div className="sl-step">
                <span className="sl-num">1</span>
                <div>
                  <strong>克隆仓库并运行演示模式</strong>
                  <CodeBlock
                    lang="bash"
                    title="终端"
                    code={`git clone ${REPO}.git\ncd xiaoheimiao-agent-class\npython project/xiaohei_agent.py --demo`}
                  />
                  <p>
                    演示模式会完整走一遍：模型规划 → <code>lookup_order</code> → <code>check_policy</code> →{' '}
                    <code>create_refund</code> 触发人工确认 → 输出 trace、Token 与费用。拒绝确认时不会写入任何数据。
                  </p>
                </div>
              </div>
              <div className="sl-step">
                <span className="sl-num">2</span>
                <div>
                  <strong>接入真实模型</strong>
                  <CodeBlock
                    lang="bash"
                    title="终端"
                    code={`export OPENAI_API_KEY="sk-..."          # 读取环境变量，不写进代码\nexport OPENAI_BASE_URL="https://api.openai.com/v1"\nexport OPENAI_MODEL="gpt-4o-mini"\npython project/xiaohei_agent.py --live --task "订单 A-1042 能退款吗？"`}
                  />
                  <p>同一个循环、同一套工具和权限策略，只把确定性的演示模型换成真实的 Chat Completions 接口。</p>
                </div>
              </div>
              <div className="sl-step">
                <span className="sl-num">3</span>
                <div>
                  <strong>按 20 个里程碑继续扩展</strong>
                  <p>
                    先读 <code>project/xiaohei_agent.py</code> 的五个分区（工具注册、权限策略、上下文、主循环、trace），
                    再对照每一章的交付物逐块替换成你自己的实现：换成 SQLite 会话、接入 MCP、加状态图、加评测脚本。
                  </p>
                </div>
              </div>
            </div>
          </div>

          <aside className="studio-local-side">
            <div className="sl-card">
              <div className="sl-card-title">项目文件</div>
              <a href={`${REPO}/blob/main/project/xiaohei_agent.py`} target="_blank" rel="noreferrer noopener">
                <Icon name="code" size={15} />
                <span>
                  project/xiaohei_agent.py
                  <small>可运行 Python CLI：工具、权限、trace、演示/真实双模式</small>
                </span>
                <Icon name="external" size={14} />
              </a>
              <a href={`${REPO}/blob/main/project/README.md`} target="_blank" rel="noreferrer noopener">
                <Icon name="book" size={15} />
                <span>
                  project/README.md
                  <small>从 0 到 1 的 20 步搭建路线与验收清单</small>
                </span>
                <Icon name="external" size={14} />
              </a>
            </div>
            <div className="sl-card">
              <div className="sl-card-title">工作台已具备的能力</div>
              <ul className="sl-list">
                <li>工具注册表与参数校验（只读 / 写入分级）</li>
                <li>allow / ask / deny 权限裁决，写入前必须确认</li>
                <li>Token 预算与单次运行费用估算</li>
                <li>完整 trace：模型决策、工具调用、权限判定、观察结果</li>
                <li>会话隔离与历史记录，支持新建会话</li>
                <li>Python CLI 与浏览器 JS 双实现，行为一致</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
