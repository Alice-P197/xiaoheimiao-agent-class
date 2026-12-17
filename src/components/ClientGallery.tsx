import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

interface Shot {
  src: string;
  alt: string;
  caption: string;
  note: string;
  wide?: boolean;
  half?: boolean;
}

interface ClientCase {
  id: string;
  name: string;
  tag: string;
  accent: 'cobalt' | 'ink' | 'amber' | 'mint' | 'violet';
  sourceLabel: string;
  sourceUrl: string;
  summary: string;
  shots: Shot[];
  points: string[];
}

const CLIENTS: ClientCase[] = [
  {
    id: 'claude',
    name: 'Claude Code',
    tag: '终端原生，多端共享同一套引擎',
    accent: 'cobalt',
    sourceLabel: 'code.claude.com（官方页面）',
    sourceUrl: 'https://code.claude.com/docs/en/overview',
    summary:
      '界面克制、信息密度高：终端里用工具调用流与内联 diff 呈现工作过程，桌面/Web 端把同一套会话能力搬到图形界面。',
    shots: [
      {
        src: './clients/claude-code-welcome.webp',
        alt: 'Claude Code 终端欢迎界面',
        caption: '终端欢迎界面',
        note: '启动后直接进入全屏交互，底部输入框可随时输入自然语言或斜杠命令。',
      },
      {
        src: './clients/claude-code-tools.webp',
        alt: 'Claude Code 执行任务时的 Read / Write 工具调用与内联 diff',
        caption: '工具调用与内联 diff',
        note: 'Read / Write 以时间线呈现，写入内容直接高亮；底部「Ask before editing」显示当前权限模式，「Queue another message」支持在任务运行时排队追加指令。',
      },
      {
        src: './clients/claude-code-desktop.webp',
        alt: 'Claude Code 桌面或 Web 端的新建会话界面',
        caption: '桌面 / Web 端的会话入口',
        note: '同一个 Code 引擎换到图形界面：输入框、仓库选择与分支搜索成为主要入口，适合多会话并行与远程续接。',
      },
    ],
    points: [
      '看权限：编辑类动作默认先询问（Ask before editing），权限模式直接显示在输入框下方。',
      '看扩展：CLAUDE.md、Skills、Subagents、Hooks、MCP 与 Plugins 都挂载在同一运行时上。',
      '看上下文：终端与桌面/Web 共用同一套配置与记忆，任务可在多个界面之间迁移。',
    ],
  },
  {
    id: 'codex',
    name: 'Codex',
    tag: '单二进制终端客户端 + OS 级沙箱',
    accent: 'ink',
    sourceLabel: 'github.com/openai/codex（官方 README 展示图）',
    sourceUrl: 'https://github.com/openai/codex',
    summary:
      '全屏 TUI 强调“边做边审阅”：左侧是对话与工具执行时间线，右侧可以并排查看文件内容与基准结果，修改以红绿 diff 呈现。',
    shots: [
      {
        src: './clients/codex-cli.png',
        alt: 'Codex CLI 分栏界面：左侧对话与编辑 diff，右侧 Markdown 预览',
        caption: '分栏式终端界面（官方示意图）',
        note: '左侧显示任务、编辑说明（Edited index.py +5 −1）、测试结果（15 checks passed）与耗时；右侧并排预览生成的文件。底部状态栏展示模型、审批/沙箱上下文与快捷键。',
        wide: true,
      },
    ],
    points: [
      '看安全：界面本身很简洁，真正的差异化在背后——OS 沙箱决定能写哪里、能否联网，审批策略决定何时需要确认。',
      '看可脚本化：同一套内核既支持交互式 TUI，也支持 codex exec 与 app-server，方便接入 CI 与 IDE。',
      '看上下文：AGENTS.md 自全局到当前目录分层加载，配置文件使用 TOML，profile 可切换不同模型与安全设置。',
    ],
  },
  {
    id: 'dsh',
    name: 'DSH（DeepSeek Harness）',
    tag: '一切皆插件：对话与轨迹并重',
    accent: 'amber',
    sourceLabel: 'deepseek.com/harness（官方页面）与 deepseek-ai/deepseek-harness 文档',
    sourceUrl: 'https://deepseek.com/harness',
    summary:
      '桌面端把「对话」和「轨迹」放在同一界面的两个标签页里：一边聊天，一边能按 Turn、节点、工具调用逐层检查 Context、Payload、Result、Schema 与耗时。',
    shots: [
      {
        src: './clients/dsh-trace.webp',
        alt: 'DeepSeek Harness 对话与轨迹面板：时间线、工具调用详情与耗时',
        caption: '对话 + 轨迹双视图',
        note: '顶部用色块时间线展示 Input / Model / Tools 的节奏；左侧列出 Turn、USER、CONTEXT、ASSISTANT、TOOL；右侧面板展示当前 TOOL 节点的 Summary、Payload、Result、Schema 与 Timing。这是“可观测性内置到客户端”的直观例子。',
        wide: true,
      },
      {
        src: './clients/dsh-plugins.webp',
        alt: 'DeepSeek Harness 插件管理页面：官方插件开关列表',
        caption: '插件管理页',
        note: '「智能体团队」「语音输入」「终端」「Agent 循环」「Subagent」「网页搜索」都以插件形式出现并可单独开关——对应“模型适配器、工具、沙箱乃至循环都是可替换插件”的架构。',
        wide: true,
      },
      {
        src: './clients/dsh-models.png',
        alt: 'DeepSeek Harness 模型设置页：提供商、API 密钥与模型列表',
        caption: '模型与提供商配置',
        note: '模型、插件、Agent 预设、远程连接都在设置中按“能力接缝”配置；API 密钥优先读取环境变量，体现了 Host 侧统一管理凭据的设计。',
        half: true,
      },
    ],
    points: [
      '看可观测：轨迹视图直接暴露模型请求、工具 Schema、结果与耗时，排障时不用翻日志文件。',
      '看插件化：插件列表里能开关 Agent 循环与 Subagent，说明主循环并非不可替换的内核。',
      '看客户端形态：同一运行时通过 JSON-RPC / ACP 服务桌面、Web 与自动化客户端。',
    ],
  },
  {
    id: 'antigravity',
    name: 'Google Antigravity',
    tag: 'Agent 优先的桌面工作台与内置浏览器',
    accent: 'mint',
    sourceLabel: 'antigravity.google/docs/overview（官方文档）',
    sourceUrl: 'https://antigravity.google/docs/overview',
    summary:
      '把“管理 Agent 的工作”当成主界面：左侧项目与会话列表，中间是 Agent 的验证过程，右侧直接嵌入浏览器或产物面板；计划、Swarm 看板都以可视化产物呈现。',
    shots: [
      {
        src: './clients/antigravity-app.png',
        alt: 'Antigravity App 工作区：左侧项目与会话，中间 Agent 对话，右侧内置浏览器验证网页',
        caption: 'Antigravity App：对话与内置浏览器并排',
        note: '左侧按项目组织会话（Projects）；中间 Agent 在真实浏览器中检查页面并汇报“0 console errors”；右侧浏览器打开被验证的站点。底部输入区显示当前模型与权限预设（Default）。',
        wide: true,
      },
      {
        src: './clients/antigravity-plan.png',
        alt: 'Antigravity 实现计划 Artifact：代码 diff 与 Proceed 按钮',
        caption: 'Implementation Plan 产物',
        note: '执行前先生成 Implementation Plan：把拟修改的 diff 与说明放在同一份可审阅产物里，用户确认后再继续。',
        wide: true,
      },
      {
        src: './clients/antigravity-swarm.png',
        alt: 'Antigravity Swarm 多智能体看板：并行 Worker 列表与共享动态',
        caption: 'Swarm 多智能体看板',
        note: '多个专家 Worker 并行工作，共享同一条动态流，左侧可逐个查看状态——把“多智能体协作”做成了可观察的界面对象。',
        wide: true,
      },
    ],
    points: [
      '看产物：计划、Diff、Walkthrough、截图、浏览器录像都是可评论、可确认的 Artifact，而不是散落在聊天记录里。',
      '看验证：内置浏览器让 Agent 真正打开页面、点击并检查控制台，而不是只“写完代码就说完成”。',
      '看多 Agent：Swarm 看板把并行 Worker 的状态显式呈现，方便人工介入与审阅。',
    ],
  },
];

const ACCENT_CLASS: Record<ClientCase['accent'], string> = {
  cobalt: 'cg--cobalt',
  ink: 'cg--ink',
  amber: 'cg--amber',
  mint: 'cg--mint',
  violet: 'cg--violet',
};

export function ClientGallery() {
  const [active, setActive] = useState<{ src: string; alt: string; caption: string; client: string } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [active]);

  return (
    <div className="client-gallery">
      <p className="cg-disclaimer">
        以下截图来自各产品官方文档或官方仓库的公开页面，仅用于教学对比与架构分析；界面与功能迭代较快，请以各产品最新版本为准。
      </p>

      {CLIENTS.map((c, index) => (
        <section key={c.id} className={`cg-client ${ACCENT_CLASS[c.accent]}`} aria-labelledby={`cg-${c.id}`}>
          <header className="cg-head">
            <div className="cg-head-main">
              <span className="cg-index" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div>
                <h3 id={`cg-${c.id}`}>{c.name}</h3>
                <p className="cg-tag">{c.tag}</p>
              </div>
            </div>
            <a className="cg-source" href={c.sourceUrl} target="_blank" rel="noreferrer noopener">
              来源：{c.sourceLabel}
              <Icon name="external" size={13} />
            </a>
          </header>
          <p className="cg-summary">{c.summary}</p>

          <div className={`cg-shots ${c.shots.length === 1 ? 'is-single' : ''}`}>
            {c.shots.map((shot) => (
              <figure key={shot.src} className={`cg-figure ${shot.wide ? 'is-wide' : ''} ${shot.half ? 'is-half' : ''}`}>
                <button
                  type="button"
                  className="cg-thumb"
                  onClick={() => setActive({ src: shot.src, alt: shot.alt, caption: shot.caption, client: c.name })}
                  aria-label={`放大查看：${c.name} · ${shot.caption}`}
                >
                  <img src={shot.src} alt={shot.alt} loading="lazy" decoding="async" />
                  <span className="cg-zoom" aria-hidden="true">
                    <Icon name="eye" size={16} />
                    放大
                  </span>
                </button>
                <figcaption>
                  <span className="cg-cap-title">{shot.caption}</span>
                  <span className="cg-cap-note">{shot.note}</span>
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="cg-points">
            <div className="cg-points-title">从界面看设计</div>
            <ul>
              {c.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </section>
      ))}

      {active && (
        <div
          className="cg-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${active.client} · ${active.caption}`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setActive(null);
          }}
        >
          <div className="cg-lightbox-inner">
            <div className="cg-lightbox-bar">
              <span className="cg-lightbox-title">
                {active.client} · {active.caption}
              </span>
              <button
                ref={closeRef}
                type="button"
                className="icon-btn cg-lightbox-close"
                onClick={() => setActive(null)}
                aria-label="关闭大图"
                data-tip="关闭"
              >
                <Icon name="x" size={18} />
              </button>
            </div>
            <img src={active.src} alt={active.alt} />
          </div>
        </div>
      )}
    </div>
  );
}
