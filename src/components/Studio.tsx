import { useEffect, useMemo, useState } from 'react';
import { CHAPTER_BY_ID, labCountForChapter } from '../data/course';
import { MILESTONES, WORKBENCH_TOOLS } from '../data/studio';
import { byokReady, clearByokStorage, defaultByok, loadByok, saveByok, type ByokSettings } from '../lib/byok';
import { ByokPanel } from './ByokPanel';
import { CapstoneLab } from './CapstoneLab';
import { Icon } from './Icon';
import { Workbench } from './Workbench';

interface Props {
  completed: Set<number>;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function Studio({ completed }: Props) {
  const [byok, setByok] = useState<ByokSettings>(() => loadByok());
  useEffect(() => {
    saveByok(byok);
  }, [byok]);

  const liveByok = byok.enabled && byokReady(byok) ? byok : null;

  const clearKey = () => {
    clearByokStorage();
    setByok((prev) => ({ ...defaultByok(), enabled: false, remember: prev.remember }));
  };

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
          <div className="studio-kicker">项目工坊 · 毕业项目 · BYOK</div>
          <h1>
            从零搭建
            <br />
            <span>小黑喵 Agent 工作台</span>
          </h1>
          <p className="studio-lead">
            不是零散的小函数，而是一个真正能用的 Agent 应用：会查订单、会算金额、会检索制度、会在写入前停下来请你确认，
            并把每一次决策、工具调用与权限判定写进运行轨迹。用 Python 和 JavaScript 两套代码栈在线练习，接入你自己的模型 Key（BYOK），
            从第 1 章一路搭到第 20 章，最后得到这个可运行、可审计的工作台。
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
              <span className="studio-stat-label">代码栈</span>
              <strong>2</strong>
              <span className="studio-stat-hint">Python + JavaScript 在线运行</span>
            </div>
            <div className="studio-stat">
              <span className="studio-stat-label">可运行代码题</span>
              <strong>54</strong>
              <span className="studio-stat-hint">另加 40 份双语言实战</span>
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
            <h2 id="wb-title">接入你的模型，先上手工作台</h2>
            <p>
              这是用前 19 章模块拼出来的客户端内核，直接运行在页面里。默认使用内置演示引擎；在下面填上你自己的 API Key（BYOK）并启用后，
              同一套界面会改由你的模型驱动——仍然保留工具调用、写入前确认、运行轨迹与用量统计。试试「订单 A-1042 能退款吗？」。
            </p>
          </div>
        </header>

        <ByokPanel value={byok} onChange={setByok} onClear={clearKey} />
        <Workbench byok={liveByok} />

        <div className="studio-capabilities">
          <a href="#byok-config">
            <strong>BYOK 模型接入</strong>
            <span>OpenAI、DeepSeek 或任意兼容接口，密钥只存在当前浏览器</span>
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
                    第 {pad(m.chapterId)} 章 · {ch?.title ?? ''} · {labCountForChapter(m.chapterId)} 道题 + 双语言实战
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
                ? '你已完成全部 20 个里程碑：从上下文预算到权限引擎，再到客户端与综合内核。最后到下方「毕业内核」用两套代码栈接入你自己的模型跑一遍。'
                : `还差 ${MILESTONES.length - doneCount} 个里程碑。完成章节并点击「完成本章」后，这里会自动更新。`}
            </span>
          </div>
        </div>
      </section>

      <section className="studio-section" aria-labelledby="stacks-title">
        <header className="studio-sec-head">
          <span className="studio-sec-num" aria-hidden="true">03</span>
          <div>
            <h2 id="stacks-title">两套代码栈：从第 1 章一路搭到第 20 章</h2>
            <p>
              同一个知识点，用 Python 和 JavaScript 各写一遍，而且都能在浏览器里直接改、直接运行——Python 由浏览器内的 Pyodide 运行时执行，
              JavaScript 在隔离沙箱里执行。每章的「双语言代码实战」都可以现场运行并对照参考输出。
            </p>
          </div>
        </header>

        <div className="studio-stacks">
          <article className="stack-card stack-card--python">
            <div className="stack-card-head">
              <span className="stack-tag stack-tag--python">Python 代码栈</span>
              <h3>浏览器里直接运行 Python</h3>
            </div>
            <p>
              20 章每章一张可编辑的 Python 实战卡，运行结果与参考输出逐行比对；毕业内核里的
              <code>capstone.py</code> 还可以读取你的 BYOK 配置，在浏览器内直接调用真实模型。
            </p>
            <ul>
              <li>20 章 Python 实战：改代码、点运行、看真实输出</li>
              <li>完整工具、权限确认与主循环都在一个 Python 文件里</li>
              <li>首次运行加载 Pyodide 运行时（约 10 MB），之后复用</li>
            </ul>
            <a className="btn btn-outline" href="#/chapter/1">
              第 01 章 · 开始 Python 实战
              <Icon name="arrow-right" size={15} />
            </a>
          </article>

          <article className="stack-card stack-card--javascript">
            <div className="stack-card-head">
              <span className="stack-tag stack-tag--javascript">JavaScript 代码栈</span>
              <h3>从代码实验到工作台引擎</h3>
            </div>
            <p>
              54 道在线代码实验、20 章 JavaScript 实战卡，以及上方工作台的实时引擎都用 JavaScript 编写；
              毕业内核的 <code>capstone.js</code> 与 Python 版结构一一对应，离线输出完全一致。
            </p>
            <ul>
              <li>54 道代码实验，301 项断言，初始代码失败、参考答案全过</li>
              <li>20 章 JavaScript 实战：改代码、点运行、看真实输出</li>
              <li>capstone.js：与 Python 版同构的 BYOK 毕业内核</li>
            </ul>
            <a className="btn btn-outline" href="#/chapter/1">
              第 01 章 · 开始 JavaScript 实战
              <Icon name="arrow-right" size={15} />
            </a>
          </article>
        </div>

        <ol className="studio-route">
          <li>
            <span className="sr-num">1</span>
            <div>
              <strong>准备好模型</strong>
              <span>在「模型接入（BYOK）」里填入自己的 API Key 并启用；暂时没有也可以先用内置演示引擎把流程跑通。</span>
            </div>
          </li>
          <li>
            <span className="sr-num">2</span>
            <div>
              <strong>按顺序完成第 01–20 章</strong>
              <span>每章读正文 → 做代码实验 → 在「双语言代码实战」里分别运行 Python 和 JavaScript，并对照「逐行看懂」理解差异。</span>
            </div>
          </li>
          <li>
            <span className="sr-num">3</span>
            <div>
              <strong>点亮 20 个里程碑</strong>
              <span>每完成一章回到工坊，对应模块自动点亮；全部达成后解锁毕业证书，并检查每一章的验收条件是否满足。</span>
            </div>
          </li>
          <li>
            <span className="sr-num">4</span>
            <div>
              <strong>用两套代码栈跑通毕业内核</strong>
              <span>在下方修改并运行 capstone.py / capstone.js：先离线自测，再用自己的 Key 直连真实模型完成一次完整任务。</span>
            </div>
          </li>
        </ol>
      </section>

      <section className="studio-section" aria-labelledby="cap-title">
        <header className="studio-sec-head">
          <span className="studio-sec-num" aria-hidden="true">04</span>
          <div>
            <h2 id="cap-title">毕业内核：同一套 BYOK 应用，两套代码栈</h2>
            <p>
              下面两份单文件代码就是完整应用的源码：工具注册表、权限策略、主循环、离线脚本模型与 BYOK 直连。
              可以直接编辑，按 <code>Ctrl / ⌘ + Enter</code> 或点击按钮运行：离线自测不需要 Key；填写 BYOK 后点击「用我的 Key 运行」，
              它会用你自己的模型完成同样的任务。
            </p>
          </div>
        </header>
        <CapstoneLab byok={byok} />
      </section>
    </main>
  );
}
