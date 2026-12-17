import type { ReactNode } from 'react';

const BODY = "'Noto Sans SC Variable', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const MONO = "'JetBrains Mono Variable', ui-monospace, monospace";

const P = {
  ink: '#0B1B2B',
  cobalt: '#2447F9',
  amber: '#C47F00',
  mint: '#0E8A72',
  coral: '#C8433A',
};

type Tone = 'plain' | 'cobalt' | 'amber' | 'mint' | 'ink' | 'coral';

const TONES: Record<Tone, { fill: string; stroke: string; title: string; sub: string; bar?: string }> = {
  plain: { fill: '#FFFFFF', stroke: '#CDD6DF', title: P.ink, sub: '#5D6C7B' },
  cobalt: { fill: '#EEF2FF', stroke: '#A8B9FF', title: '#102A83', sub: '#46568F', bar: P.cobalt },
  amber: { fill: '#FFF5DE', stroke: '#EAC273', title: '#6B4A05', sub: '#806A3D', bar: P.amber },
  mint: { fill: '#E7F6F0', stroke: '#8FD2BF', title: '#0B5C4C', sub: '#3F6F63', bar: P.mint },
  ink: { fill: P.ink, stroke: P.ink, title: '#F6F8F4', sub: '#A8BDD3', bar: '#F4A61A' },
  coral: { fill: '#FCECEA', stroke: '#E8A49D', title: '#8A2A22', sub: '#87524D', bar: P.coral },
};

function Frame({
  id,
  w,
  h,
  title,
  children,
}: {
  id: string;
  w: number;
  h: number;
  title: string;
  children: ReactNode;
}) {
  const tones = ['ink', 'cobalt', 'amber', 'mint', 'coral'] as const;
  return (
    <svg
      className="dg-svg"
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={title}
      style={{ fontFamily: BODY }}
    >
      <defs>
        {tones.map((tone) => (
          <marker
            key={tone}
            id={`${id}-${tone}`}
            viewBox="0 0 10 10"
            refX="8.2"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" fill={P[tone]} />
          </marker>
        ))}
      </defs>
      {children}
    </svg>
  );
}

function Box({
  x,
  y,
  w,
  h,
  title,
  sub,
  tone = 'plain',
  align = 'center',
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  tone?: Tone;
  align?: 'center' | 'left';
}) {
  const t = TONES[tone];
  const cx = x + w / 2;
  const titleY = sub ? y + h / 2 - 3 : y + h / 2 + 4.5;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={11} fill={t.fill} stroke={t.stroke} strokeWidth={1.3} />
      {t.bar && <rect x={x + 13} y={y} width={26} height={3} rx={1.5} fill={t.bar} />}
      {align === 'center' ? (
        <>
          <text x={cx} y={titleY} textAnchor="middle" fontSize={14} fontWeight={650} fill={t.title}>
            {title}
          </text>
          {sub && (
            <text x={cx} y={titleY + 17} textAnchor="middle" fontSize={11} fill={t.sub}>
              {sub}
            </text>
          )}
        </>
      ) : (
        <>
          <text x={x + 18} y={titleY} fontSize={14} fontWeight={650} fill={t.title}>
            {title}
          </text>
          {sub && (
            <text x={x + 18} y={titleY + 17} fontSize={11} fill={t.sub}>
              {sub}
            </text>
          )}
        </>
      )}
    </g>
  );
}

function Arrow({
  mk,
  d,
  tone = 'ink',
  dashed = false,
  label,
  lx,
  ly,
  anchor = 'middle',
  mono = true,
}: {
  mk: string;
  d: string;
  tone?: Exclude<Tone, 'plain'>;
  dashed?: boolean;
  label?: string;
  lx?: number;
  ly?: number;
  anchor?: 'start' | 'middle' | 'end';
  mono?: boolean;
}) {
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={P[tone]}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '5 5' : undefined}
        markerEnd={`url(#${mk}-${tone})`}
      />
      {label && (
        <text
          x={lx}
          y={ly}
          textAnchor={anchor}
          fontSize={11}
          fill="#526375"
          fontFamily={mono ? MONO : BODY}
          stroke="#F7F8F4"
          strokeWidth={4}
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          {label}
        </text>
      )}
    </g>
  );
}

function Tag({
  x,
  y,
  w,
  h,
  text,
  tone = 'plain',
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  tone?: Tone;
}) {
  const t = TONES[tone];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={t.fill} stroke={t.stroke} strokeWidth={1.1} />
      <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fill={t.title}>
        {text}
      </text>
    </g>
  );
}

/* ---------- 1. Agent Loop ---------- */
function AgentLoop() {
  const id = 'agent-loop';
  return (
    <Frame id={id} w={760} h={300} title="Agent 最小闭环：模型、工具、真实世界与最终回答">
      <rect x={24} y={20} width={712} height={38} rx={10} fill={P.ink} />
      <text x={40} y={44} fontSize={12.5} fill="#F6F8F4" fontWeight={600}>
        循环控制器
      </text>
      <text x={124} y={44} fontSize={11.5} fill="#A8BDD3">
        轮数上限　/　预算　/　超时　/　重复调用检测　/　终止条件
      </text>

      <Box x={24} y={96} w={124} h={70} title="目标 / 任务" sub="自然语言输入" />
      <Box x={196} y={96} w={140} h={70} title="模型" sub="推理 · 决策" tone="cobalt" />
      <Box x={400} y={96} w={170} h={70} title="工具运行时" sub="校验 · 权限 · 执行" tone="amber" />
      <Box x={624} y={96} w={112} h={70} title="真实世界" sub="API · 数据库" />

      <Arrow mk={id} d="M152 131 H 190" label="上下文" lx={171} ly={120} />
      <Arrow mk={id} d="M340 122 H 394" tone="amber" label="工具调用" lx={367} ly={112} />
      <Arrow mk={id} d="M396 150 H 344" tone="mint" label="观察" lx={368} ly={170} />
      <Arrow mk={id} d="M574 122 H 618" tone="amber" label="执行" lx={596} ly={112} />
      <Arrow mk={id} d="M620 150 H 576" tone="mint" label="结果" lx={598} ly={170} />

      <Arrow mk={id} d="M266 170 V 232 H 424" tone="mint" label="无工具调用" lx={332} ly={223} />
      <Box x={430} y={204} w={190} h={56} title="最终回答" sub="停止并交付结果" tone="mint" />
      <text x={40} y={276} fontSize={11} fill="#5D6C7B">
        有工具调用 → 继续下一轮　·　达到任一停止条件 → 返回明确状态与 trace
      </text>
    </Frame>
  );
}

/* ---------- 2. Tool Pipeline ---------- */
function ToolPipeline() {
  const id = 'tool-pipeline';
  const xs = [20, 168, 316, 464, 612];
  return (
    <Frame id={id} w={760} h={276} title="工具调用链路：模型提出调用，运行时校验、授权、执行并写回观察">
      <rect x={20} y={18} width={720} height={36} rx={10} fill={P.ink} />
      <text x={36} y={41} fontSize={12.5} fill="#F6F8F4" fontWeight={600}>
        一次工具调用
      </text>
      <text x={128} y={41} fontSize={11.5} fill="#A8BDD3">
        模型只提出提议；校验、授权、执行与结果回传由运行时负责
      </text>

      <Box x={xs[0]} y={78} w={126} h={72} title="模型" sub="输出工具调用" tone="cobalt" />
      <Box x={xs[1]} y={78} w={126} h={72} title="参数校验" sub="schema · 必填 · 类型" tone="amber" />
      <Box x={xs[2]} y={78} w={126} h={72} title="权限判定" sub="allow · ask · deny" tone="ink" />
      <Box x={xs[3]} y={78} w={126} h={72} title="工具执行" sub="超时 · 幂等 · 隔离" tone="amber" />
      <Box x={xs[4]} y={78} w={126} h={72} title="写回观察" sub="摘要 + 可行动错误" tone="mint" />

      {[0, 1, 2, 3].map((i) => (
        <Arrow key={i} mk={id} d={`M${xs[i] + 128} 114 H ${xs[i + 1] - 4}`} />
      ))}

      <Arrow mk={id} d="M379 152 V 194" tone="coral" />
      <rect x={20} y={198} width={720} height={48} rx={11} fill={TONES.coral.fill} stroke={TONES.coral.stroke} strokeWidth={1.3} />
      <text x={380} y={227} textAnchor="middle" fontSize={12} fill={TONES.coral.title}>
        校验失败 / 权限不足 / 执行异常 → { '{ ok: false, error, hint }' } 回到模型，不产生副作用
      </text>
    </Frame>
  );
}

/* ---------- 3. ReAct vs Plan-and-Execute ---------- */
function ReactVsPlan() {
  const id = 'react-plan';
  return (
    <Frame id={id} w={760} h={296} title="ReAct 与 Plan-and-Execute 的节奏对比">
      <rect x={20} y={18} width={720} height={36} rx={10} fill={P.ink} />
      <text x={36} y={41} fontSize={12.5} fill="#F6F8F4" fontWeight={600}>
        谁决定下一步
      </text>
      <text x={128} y={41} fontSize={11.5} fill="#A8BDD3">
        ReAct 在每一步后重新判断；Plan-and-Execute 先形成路线图，再按条件重规划
      </text>

      <rect x={20} y={70} width={348} height={206} rx={13} fill="#FFFFFF" stroke="#CDD6DF" strokeWidth={1.2} />
      <rect x={20} y={70} width={348} height={3} rx={1.5} fill={P.cobalt} />
      <text x={38} y={98} fontSize={15} fontWeight={650} fill={P.ink}>
        ReAct
      </text>
      <text x={92} y={98} fontSize={11.5} fill="#5D6C7B">
        边做边判断
      </text>
      <Box x={38} y={122} w={90} h={48} title="决策" tone="cobalt" />
      <Box x={156} y={122} w={90} h={48} title="行动" tone="amber" />
      <Box x={274} y={122} w={78} h={48} title="观察" tone="mint" />
      <Arrow mk={id} d="M130 146 H 152" />
      <Arrow mk={id} d="M248 146 H 270" />
      <Arrow mk={id} d="M313 170 V 202 H 83 V 174" tone="cobalt" dashed label="再次决策" lx={198} ly={218} />
      <text x={194} y={252} textAnchor="middle" fontSize={11.5} fill="#5D6C7B">
        灵活 · 适合信息逐步显露的排查与检索
      </text>

      <rect x={392} y={70} width={348} height={206} rx={13} fill="#FFFFFF" stroke="#CDD6DF" strokeWidth={1.2} />
      <rect x={392} y={70} width={348} height={3} rx={1.5} fill={P.amber} />
      <text x={410} y={98} fontSize={15} fontWeight={650} fill={P.ink}>
        Plan-and-Execute
      </text>
      <text x={562} y={98} fontSize={11.5} fill="#5D6C7B">
        先计划，再执行
      </text>
      <Box x={410} y={122} w={78} h={48} title="计划" tone="amber" />
      <Box x={514} y={122} w={78} h={48} title="步骤 A" />
      <Box x={618} y={122} w={78} h={48} title="步骤 B" />
      <Arrow mk={id} d="M490 146 H 510" />
      <Arrow mk={id} d="M594 146 H 614" />
      <Arrow mk={id} d="M657 170 V 202 H 449 V 174" tone="amber" dashed label="失败 / 冲突：重规划" lx={553} ly={218} />
      <text x={566} y={252} textAnchor="middle" fontSize={11.5} fill="#5D6C7B">
        可控 · 适合步骤可预见、可并行的任务
      </text>
    </Frame>
  );
}

/* ---------- 4. Memory Layers ---------- */
function MemoryLayers() {
  const id = 'memory-layers';
  return (
    <Frame id={id} w={760} h={314} title="Agent 的四层记忆：工作记忆、情景记忆、语义记忆与程序性记忆">
      <line x1={64} y1={44} x2={64} y2={280} stroke="#A9B8C6" strokeWidth={1.4} strokeDasharray="4 5" />
      <text x={44} y={38} textAnchor="middle" fontSize={11} fill="#5D6C7B">
        短暂
      </text>
      <text x={44} y={296} textAnchor="middle" fontSize={11} fill="#5D6C7B">
        持久
      </text>

      <Box x={100} y={22} w={470} h={58} title="工作记忆" sub="上下文窗口 · 任务 · 最近几轮对话与工具观察" tone="cobalt" />
      <Box x={100} y={92} w={470} h={58} title="情景记忆" sub="历史运行轨迹 · 决策与结果摘要" tone="mint" />
      <Box x={100} y={162} w={470} h={58} title="语义记忆" sub="制度、文档与业务知识 · 检索增强的主要对象" tone="amber" />
      <Box x={100} y={232} w={470} h={58} title="程序性记忆" sub="系统提示 · 技能说明 · 可复用的工作流模板" />

      <Tag x={596} y={34} w={112} h={30} text="会话内 · 最易变" tone="cobalt" />
      <Tag x={596} y={104} w={112} h={30} text="跨会话 · 可检索" tone="mint" />
      <Tag x={596} y={174} w={112} h={30} text="需版本 · 权限过滤" tone="amber" />
      <Tag x={596} y={244} w={112} h={30} text="需版本化 · 可评审" />
    </Frame>
  );
}

/* ---------- 5. RAG Pipeline ---------- */
function RagPipeline() {
  const id = 'rag-pipeline';
  const xs = [24, 172, 320, 468, 616];
  return (
    <Frame id={id} w={760} h={330} title="RAG 的两条流水线：入库与查询">
      <rect x={24} y={22} width={4} height={14} rx={2} fill={P.amber} />
      <text x={36} y={34} fontSize={12.5} fontWeight={650} fill={P.ink}>
        入库流水线
      </text>
      <text x={118} y={34} fontSize={11} fill="#5D6C7B">
        文档变片段，片段带元数据，写入索引
      </text>
      <Box x={xs[0]} y={46} w={120} h={62} title="原始文档" sub="制度 · 手册 · 工单" />
      <Box x={xs[1]} y={46} w={120} h={62} title="解析与切块" sub="按章节 · 补上下文" tone="amber" />
      <Box x={xs[2]} y={46} w={120} h={62} title="元数据" sub="来源 · 版本 · 权限" tone="amber" />
      <Box x={xs[3]} y={46} w={120} h={62} title="向量化" sub="稠密 + 稀疏表示" tone="amber" />
      <Box x={xs[4]} y={46} w={120} h={62} title="索引" sub="可过滤 · 可更新" tone="amber" />
      {[0, 1, 2, 3].map((i) => (
        <Arrow key={i} mk={id} d={`M${xs[i] + 122} 77 H ${xs[i + 1] - 4}`} tone="amber" />
      ))}

      <rect x={440} y={140} width={220} height={42} rx={11} fill={TONES.ink.fill} stroke={TONES.ink.stroke} />
      <text x={550} y={166} textAnchor="middle" fontSize={12} fill="#F6F8F4">
        向量索引 + 关键词索引 + 元数据
      </text>
      <Arrow mk={id} d="M676 112 V 136" tone="amber" dashed />
      <Arrow mk={id} d="M500 182 V 198 H 380 V 220" tone="cobalt" dashed label="按权限 / 版本过滤后检索" lx={438} ly={212} />

      <rect x={24} y={200} width={4} height={14} rx={2} fill={P.cobalt} />
      <text x={36} y={212} fontSize={12.5} fontWeight={650} fill={P.ink}>
        查询流水线
      </text>
      <text x={118} y={212} fontSize={11} fill="#5D6C7B">
        先确保找到正确证据，再让模型组织答案
      </text>
      <Box x={xs[0]} y={230} w={120} h={62} title="用户提问" sub="需要拆解或改写" />
      <Box x={xs[1]} y={230} w={120} h={62} title="改写 / 拆解" sub="补全指代 · 拆子问题" tone="cobalt" />
      <Box x={xs[2]} y={230} w={120} h={62} title="过滤 · 检索" sub="混合召回 Top-K" tone="cobalt" />
      <Box x={xs[3]} y={230} w={120} h={62} title="重排" sub="按与问题的相关性" tone="cobalt" />
      <Box x={xs[4]} y={230} w={120} h={62} title="生成回答" sub="引用编号 · 可拒答" tone="mint" />
      {[0, 1, 2, 3].map((i) => (
        <Arrow key={i} mk={id} d={`M${xs[i] + 122} 261 H ${xs[i + 1] - 4}`} tone="cobalt" />
      ))}
    </Frame>
  );
}

/* ---------- 6. Eval Pyramid ---------- */
function EvalPyramid() {
  const id = 'eval-pyramid';
  const rows = [
    { x: 260, y: 56, w: 240, title: '线上灰度与监控', sub: '真实流量 · 投诉 · 转人工 · 回滚', tone: 'mint' as Tone },
    { x: 190, y: 116, w: 380, title: '端到端结果评测', sub: '任务完成 · 回答有据 · 安全合规', tone: 'amber' as Tone },
    { x: 120, y: 176, w: 520, title: '轨迹评测', sub: '工具选择 · 参数 · 轮数 · 成本', tone: 'cobalt' as Tone },
    { x: 50, y: 236, w: 660, title: '单元测试', sub: '工具校验 · 输出解析 · 权限规则 · 每次提交运行', tone: 'ink' as Tone },
  ];
  return (
    <Frame id={id} w={760} h={322} title="评测金字塔：从单元测试到线上灰度">
      {rows.map((r) => (
        <Box key={r.title} x={r.x} y={r.y} w={r.w} h={50} title={r.title} sub={r.sub} tone={r.tone} />
      ))}
      <line x1={736} y1={292} x2={736} y2={62} stroke="#8A99A8" strokeWidth={1.4} markerEnd={`url(#${id}-ink)`} />
      <text
        x={752}
        y={178}
        textAnchor="middle"
        fontSize={10.5}
        fill="#5D6C7B"
        transform="rotate(-90 752 178)"
      >
        越往上越贴近真实价值，也越昂贵
      </text>
      <text x={24} y={30} fontSize={11} fill="#5D6C7B">
        反馈更快、更确定
      </text>
    </Frame>
  );
}

/* ---------- 7. Supervisor-Workers ---------- */
function SupervisorWorkers() {
  const id = 'supervisor-workers';
  return (
    <Frame id={id} w={760} h={356} title="监督者—工作者拓扑：Supervisor 规划分派，Worker 隔离执行，证据表汇总">
      <Box x={260} y={22} w={240} h={64} title="Supervisor" sub="拆解任务 · 分派 brief · 汇总证据" tone="ink" />
      <Box x={40} y={146} w={190} h={68} title="市场研究 Worker" sub="检索 · 证据表 · 带来源" />
      <Box x={285} y={146} w={190} h={68} title="产品分析 Worker" sub="功能对比 · 证据表" />
      <Box x={530} y={146} w={190} h={68} title="定价分析 Worker" sub="价格带 · 证据表" />

      <Arrow mk={id} d="M336 86 C 230 104, 135 104, 135 142" label="brief" lx={214} ly={106} />
      <Arrow mk={id} d="M380 86 V 142" label="brief" lx={394} ly={118} anchor="start" />
      <Arrow mk={id} d="M424 86 C 530 104, 625 104, 625 142" label="brief" lx={548} ly={106} />

      <Box x={170} y={272} w={420} h={56} title="证据表 · 冲突清单 · 预算消耗" sub="结构化发现：可验证、可合并、可回放" tone="mint" />
      <Arrow mk={id} d="M135 214 C 135 242, 220 248, 250 268" tone="mint" />
      <Arrow mk={id} d="M380 214 V 268" tone="mint" label="发现" lx={392} ly={246} anchor="start" />
      <Arrow mk={id} d="M625 214 C 625 242, 540 248, 510 268" tone="mint" />

      <Arrow mk={id} d="M590 300 H 728 V 54 H 504" tone="cobalt" dashed label="汇总" lx={652} ly={44} />
    </Frame>
  );
}

/* ---------- 8. State Graph ---------- */
function StateGraph() {
  const id = 'state-graph';
  return (
    <Frame id={id} w={760} h={326} title="多智能体状态图：节点、条件边、检查点与人工审批">
      <Box x={24} y={48} w={64} h={40} title="开始" tone="ink" />
      <Box x={116} y={40} w={126} h={56} title="计划" sub="plan · 拆解子问题" tone="cobalt" />
      <Box x={270} y={40} w={150} h={56} title="并行检索" sub="research · 证据表" tone="amber" />
      <Box x={448} y={40} w={110} h={56} title="撰写" sub="write · 仅用证据" tone="cobalt" />
      <Box x={586} y={40} w={150} h={56} title="事实核查" sub="factCheck · 比对来源" tone="coral" />

      <Arrow mk={id} d="M88 68 H 112" />
      <Arrow mk={id} d="M242 68 H 266" />
      <Arrow mk={id} d="M420 68 H 444" />
      <Arrow mk={id} d="M558 68 H 582" />

      <Arrow mk={id} d="M640 40 V 22 H 503 V 36" tone="coral" dashed label="未通过：修订（最多 2 轮）" lx={571} ly={14} />
      <Arrow mk={id} d="M660 96 V 140 H 365 V 176" tone="mint" label="通过或达到修订上限" lx={520} ly={132} />

      <Box x={300} y={180} w={130} h={56} title="编辑" sub="edit · 结构与表达" tone="mint" />
      <Box x={470} y={180} w={150} h={56} title="人工审批" sub="approval · 发布前确认" tone="ink" />
      <Box x={654} y={184} w={86} h={48} title="发布" sub="publish" tone="plain" />

      <Arrow mk={id} d="M430 208 H 466" tone="mint" />
      <Arrow mk={id} d="M620 208 H 650" tone="mint" />

      <Box x={24} y={250} w={246} h={54} title="每个节点完成后写入检查点" sub="可恢复 · 可回放 · 可中断" align="left" />
    </Frame>
  );
}

/* ---------- 9. Harness Architecture ---------- */
function Lane({
  y,
  h,
  label,
  sub,
  items,
  tone = 'plain',
}: {
  y: number;
  h: number;
  label: string;
  sub: string;
  items: string[];
  tone?: Tone;
}) {
  const t = TONES[tone];
  const x0 = 184;
  const w = 556;
  const gap = 8;
  const iw = (w - gap * (items.length - 1)) / items.length;
  const ih = 30;
  const iy = y + (h - ih) / 2;
  const isInk = tone === 'ink';
  const pillFill = isInk ? 'rgba(255,255,255,0.08)' : tone === 'plain' ? '#F4F6F3' : '#FFFFFF';
  const pillStroke = isInk ? 'rgba(255,255,255,0.26)' : tone === 'plain' ? '#D5DCE3' : t.stroke;
  const pillText = isInk ? '#F6F8F4' : P.ink;
  const isDark = tone === 'ink';
  return (
    <g>
      <rect x={20} y={y} width={720} height={h} rx={12} fill={t.fill} stroke={t.stroke} strokeWidth={1.3} />
      <text x={36} y={y + h / 2 - 2} fontSize={13.5} fontWeight={650} fill={t.title}>
        {label}
      </text>
      <text x={36} y={y + h / 2 + 14} fontSize={10.5} fill={isDark ? t.sub : t.sub}>
        {sub}
      </text>
      {items.map((item, i) => {
        const ix = x0 + i * (iw + gap);
        return (
          <g key={item}>
            <rect x={ix} y={iy} width={iw} height={ih} rx={8} fill={pillFill} stroke={pillStroke} strokeWidth={1} />
            <text x={ix + iw / 2} y={iy + ih / 2 + 4} textAnchor="middle" fontSize={11.5} fill={pillText}>
              {item}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function HarnessArchitecture() {
  const id = 'harness-arch';
  return (
    <Frame id={id} w={760} h={444} title="Harness 分层架构：接入、循环控制器、上下文、行动边界、扩展治理与可观测性">
      <Lane y={18} h={44} label="接入与会话" sub="用户 · 文件 · 计划任务" items={['输入护栏', '流式输出', '取消 / 中断', '检查点恢复']} />
      <Lane
        y={72}
        h={70}
        label="循环控制器"
        sub="一次 Turn 的节奏"
        items={['组装上下文', '模型调用', '工具校验', '执行观察', '预算与压缩']}
        tone="cobalt"
      />
      <Lane
        y={152}
        h={64}
        label="上下文管理"
        sub="注意力预算"
        items={['系统提示分层', '记忆与工件', '压缩与卸载', '按需检索']}
        tone="mint"
      />
      <Lane
        y={226}
        h={64}
        label="行动边界"
        sub="可执行 + 可拦截"
        items={['工具运行时 / MCP', '权限引擎', '沙箱执行']}
        tone="amber"
      />
      <Lane y={300} h={58} label="扩展与治理" sub="小核心 · 可插拔" items={['钩子 Hooks', '技能 Skills', '子智能体', '插件 Plugin']} />
      <Lane
        y={368}
        h={58}
        label="可观测与评测"
        sub="调试器与反馈环"
        items={['Trace 链路', '审计日志', '成本核算', '回放', '评测集']}
        tone="ink"
      />
    </Frame>
  );
}

/* ---------- 10. Capstone Architecture ---------- */
function CapstoneArchitecture() {
  const id = 'capstone';
  return (
    <Frame id={id} w={760} h={470} title="研究报告助手的端到端架构：入口护栏、监督者、并行研究者、证据表、撰写核查、人工审批与发布门禁">
      <Box x={24} y={26} w={120} h={48} title="用户 brief" sub="主题 · 受众 · 预算" />
      <Box x={172} y={26} w={136} h={48} title="入口护栏" sub="权限 · 注入检测" tone="amber" />
      <Box x={336} y={22} w={200} h={58} title="Supervisor 规划" sub="拆子问题 · 写 brief · 定完成标准" tone="ink" />
      <Arrow mk={id} d="M148 50 H 168" />
      <Arrow mk={id} d="M308 50 H 332" />
      <Arrow mk={id} d="M410 80 C 280 94, 130 92, 130 114" tone="amber" label="brief" lx={236} ly={104} />
      <Arrow mk={id} d="M436 80 V 114" tone="amber" label="brief" lx={446} ly={100} anchor="start" />
      <Arrow mk={id} d="M462 80 C 530 94, 608 92, 608 114" tone="amber" label="brief" lx={556} ly={104} />

      <Box x={40} y={118} w={180} h={62} title="市场研究者" sub="只读检索 · 证据条目" />
      <Box x={286} y={118} w={180} h={62} title="产品研究者" sub="只读检索 · 证据条目" />
      <Box x={524} y={118} w={168} h={62} title="定价研究者" sub="只读检索 · 证据条目" />

      <Arrow mk={id} d="M130 180 C 130 196, 220 200, 238 214" tone="mint" />
      <Arrow mk={id} d="M376 180 V 214" tone="mint" />
      <Arrow mk={id} d="M608 180 C 608 196, 520 200, 500 214" tone="mint" />

      <Box x={160} y={218} w={380} h={54} title="证据表" sub="去重 · 时效 · 权限 · 冲突标记 · 未核实数字不入结论" tone="mint" />
      <Arrow mk={id} d="M300 272 V 284 H 154 V 298" tone="mint" />

      <Box x={64} y={302} w={180} h={54} title="撰写（带引用）" sub="仅用证据表 · 关键数字标注来源" tone="cobalt" />
      <Box x={290} y={302} w={160} h={54} title="事实核查" sub="逐句比对论断与证据" tone="coral" />
      <Box x={496} y={302} w={150} h={54} title="编辑" sub="结构 · 表达" />
      <Arrow mk={id} d="M248 329 H 286" tone="cobalt" />
      <Arrow mk={id} d="M454 329 H 492" tone="mint" />

      <Arrow mk={id} d="M380 356 V 372 H 140 V 360" tone="coral" dashed label="未通过：修订（≤ 2 轮）" lx={252} ly={367} />
      <Arrow mk={id} d="M571 356 V 388 H 320 V 394" tone="mint" />

      <Box x={250} y={398} w={140} h={48} title="人工审批" sub="看稿件 · 引用 · 成本" tone="ink" />
      <Box x={410} y={398} w={140} h={48} title="发布门禁" sub="评测切片 · 硬指标" tone="coral" />
      <Box x={570} y={398} w={140} h={48} title="发布" sub="对外交付" tone="mint" />
      <Arrow mk={id} d="M390 422 H 406" tone="mint" />
      <Arrow mk={id} d="M550 422 H 566" tone="mint" />

      <rect x={32} y={398} width={190} height={48} rx={11} fill={P.ink} />
      <text x={127} y={419} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#F6F8F4">
        Trace · 成本 · 评测集
      </text>
      <text x={127} y={435} textAnchor="middle" fontSize={10} fill="#A8BDD3">
        贯穿全流程的观测与反馈
      </text>
    </Frame>
  );
}

/* ---------- 11. LLM Pipeline ---------- */
function LlmPipeline() {
  const id = 'llm-pipeline';
  return (
    <Frame id={id} w={760} h={284} title="大模型一次 Token 预测的流水线：文本、Token、Transformer、Logits、采样与下一个 Token">
      <rect x={20} y={18} width={720} height={36} rx={10} fill={P.ink} />
      <text x={36} y={41} fontSize={12.5} fill="#F6F8F4" fontWeight={600}>
        一次 Token 预测
      </text>
      <text x={152} y={41} fontSize={11.5} fill="#A8BDD3">
        模型每一步只做一件事：根据当前上下文，给词表上的每个 Token 打分并选出一个
      </text>

      <Box x={20} y={84} w={108} h={64} title="文本输入" sub="messages" />
      <Box x={152} y={84} w={112} h={64} title="Token 序列" sub="ids: [15496, 995]" tone="cobalt" />
      <Box x={288} y={84} w={150} h={64} title="Transformer" sub="注意力 · 前馈 · KV Cache" tone="cobalt" />
      <Box x={462} y={84} w={116} h={64} title="Logits" sub="词表上的分数" tone="amber" />
      <Box x={602} y={84} w={138} h={64} title="采样" sub="温度 · Top-k · Top-p" tone="amber" />

      <Arrow mk={id} d="M130 116 H 148" />
      <Arrow mk={id} d="M266 116 H 284" />
      <Arrow mk={id} d="M440 116 H 458" />
      <Arrow mk={id} d="M580 116 H 598" />

      <Arrow mk={id} d="M671 148 V 206 H 208 V 154" tone="cobalt" dashed label="生成下一个 Token，拼回序列继续预测" lx={438} ly={196} />
      <text x={380} y={252} textAnchor="middle" fontSize={11.5} fill="#5D6C7B">
        循环直到生成停止符或达到最大输出长度；上下文里的全部内容都会参与每一步预测
      </text>
    </Frame>
  );
}

/* ---------- 12. Context Budget ---------- */
function ContextBudget() {
  const id = 'context-budget';
  return (
    <Frame id={id} w={760} h={322} title="上下文预算分配：固定锚点、高价值证据、记忆与最近历史">
      <rect x={20} y={18} width={720} height={36} rx={10} fill={P.ink} />
      <text x={36} y={41} fontSize={12.5} fill="#F6F8F4" fontWeight={600}>
        上下文窗口 = 有限预算
      </text>
      <text x={190} y={41} fontSize={11.5} fill="#A8BDD3">
        先放固定锚点，再按价值装入；超出预算时最先省略低价值与较旧的内容
      </text>

      <g>
        <rect x={24} y={74} width={110} height={36} rx={8} fill={P.ink} />
        <text x={79} y={97} textAnchor="middle" fontSize={11.5} fill="#F6F8F4">系统规则</text>
        <rect x={134} y={74} width={100} height={36} rx={8} fill={P.cobalt} />
        <text x={184} y={97} textAnchor="middle" fontSize={11.5} fill="#FFFFFF">当前任务</text>
        <rect x={234} y={74} width={240} height={36} rx={8} fill={TONES.amber.fill} stroke={TONES.amber.stroke} strokeWidth={1.2} />
        <text x={354} y={97} textAnchor="middle" fontSize={11.5} fill={TONES.amber.title}>证据（按 score 降序）</text>
        <rect x={474} y={74} width={100} height={36} rx={8} fill={TONES.mint.fill} stroke={TONES.mint.stroke} strokeWidth={1.2} />
        <text x={524} y={97} textAnchor="middle" fontSize={11.5} fill={TONES.mint.title}>记忆</text>
        <rect x={574} y={74} width={100} height={36} rx={8} fill="#FFFFFF" stroke="#A9B8C6" strokeWidth={1.2} />
        <text x={624} y={97} textAnchor="middle" fontSize={11.5} fill={P.ink}>最近历史</text>
        <rect x={674} y={74} width={62} height={36} rx={8} fill="none" stroke="#A9B8C6" strokeWidth={1.2} strokeDasharray="4 4" />
        <text x={705} y={97} textAnchor="middle" fontSize={11} fill="#7D8B96">余量</text>
      </g>

      <Tag x={24} y={140} w={132} h={34} text="P0 · 永远保留" tone="ink" />
      <Box x={172} y={136} w={200} h={42} title="system 规则" sub="行为边界与输出契约" />
      <Box x={388} y={136} w={200} h={42} title="当前任务" sub="最后一条 user / 原始目标" />

      <Tag x={24} y={200} w={132} h={34} text="P1 · 按价值整条装入" tone="amber" />
      <Box x={172} y={196} w={236} h={42} title="证据 · 记忆" sub="高分证据优先；整条放不下就跳过" tone="amber" />
      <text x={424} y={222} fontSize={11.5} fill="#5D6C7B">
        放不下的证据记入 omitted，供评测分析
      </text>

      <Tag x={24} y={260} w={132} h={34} text="P2 · 从新到旧" tone="cobalt" />
      <Box x={172} y={256} w={256} h={42} title="最近历史" sub="从最新往旧装入，输出保持时间顺序" tone="cobalt" />
      <text x={444} y={282} fontSize={11.5} fill="#5D6C7B">
        超预算时先丢较旧的历史，再截短摘要
      </text>
    </Frame>
  );
}

/* ---------- 13. MCP Topology ---------- */
function McpTopology() {
  const id = 'mcp-topology';
  return (
    <Frame id={id} w={760} h={344} title="MCP 的 Host、Client 与 Server 结构">
      <rect x={20} y={20} width={450} height={304} rx={14} fill="#FFFFFF" stroke="#CDD6DF" strokeWidth={1.4} />
      <text x={38} y={46} fontSize={13.5} fontWeight={650} fill={P.ink}>
        Host 应用（例如编码客户端）
      </text>
      <Box x={44} y={58} w={402} h={44} title="模型与授权策略" sub="决定暴露哪些 Server、写操作是否确认" />
      <Box x={44} y={112} w={178} h={48} title="Client A" sub="一一对应 · 握手 · 权限确认" tone="cobalt" />
      <Box x={44} y={186} w={178} h={48} title="Client B" sub="一一对应 · 握手 · 权限确认" tone="cobalt" />
      <text x={38} y={292} fontSize={11} fill="#5D6C7B">Host 是信任边界：凭据留在 Host，不进入提示词</text>

      <Box x={520} y={98} w={220} h={76} title="MCP Server A" sub="本地进程 · stdio" tone="amber" />
      <text x={630} y={167} textAnchor="middle" fontSize={10.5} fill={TONES.amber.sub}>tools: search · read_file</text>
      <Box x={520} y={176} w={220} h={76} title="MCP Server B" sub="远程服务 · Streamable HTTP" tone="mint" />
      <text x={630} y={245} textAnchor="middle" fontSize={10.5} fill={TONES.mint.sub}>tools: create_issue · resources</text>

      <Arrow mk={id} d="M222 136 H 514" label="JSON-RPC 2.0" lx={368} ly={126} />
      <Arrow mk={id} d="M222 214 H 514" label="JSON-RPC 2.0" lx={368} ly={204} />
    </Frame>
  );
}

/* ---------- 14. Turn Lifecycle ---------- */
function TurnLifecycle() {
  const id = 'turn-lifecycle';
  return (
    <Frame id={id} w={760} h={352} title="一次 Turn 的生命周期状态机">
      <Box x={24} y={146} w={96} h={52} title="idle" sub="等待输入" tone="ink" />
      <Box x={168} y={146} w={124} h={52} title="thinking" sub="模型推理" tone="cobalt" />
      <Box x={336} y={52} w={180} h={52} title="awaiting_permission" sub="等待用户确认" tone="amber" />
      <Box x={336} y={222} w={180} h={52} title="executing" sub="工具执行中" tone="amber" />
      <Box x={588} y={146} w={124} h={52} title="done" sub="最终回答" tone="mint" />

      <Arrow mk={id} d="M120 172 H 164" label="START" lx={142} ly={163} />
      <Arrow mk={id} d="M282 146 C 310 112, 320 94, 334 84" tone="amber" label="需确认" lx={292} ly={108} />
      <Arrow mk={id} d="M282 198 C 310 232, 320 250, 334 258" tone="amber" label="无需确认" lx={206} ly={236} />
      <Arrow mk={id} d="M426 104 V 218" tone="mint" label="APPROVE" lx={438} ly={164} anchor="start" />
      <Arrow mk={id} d="M372 52 V 26 H 214 V 142" tone="amber" dashed label="DENY" lx={292} ly={44} />
      <Arrow mk={id} d="M336 248 C 300 248, 268 232, 250 202" tone="cobalt" label="TOOLS_DONE · turn + 1" lx={248} ly={222} anchor="end" />
      <Arrow mk={id} d="M292 172 H 584" tone="mint" label="FINAL" lx={530} ly={163} />

      <text x={24} y={322} fontSize={11} fill="#5D6C7B">终态只能通过 RESET 离开</text>
      <Box x={300} y={300} w={200} h={38} title="CANCEL → cancelled" tone="coral" />
      <Box x={516} y={300} w={180} h={38} title="ERROR → failed" tone="coral" />
    </Frame>
  );
}

/* ---------- 15. Client Architecture ---------- */
function ClientArchitecture() {
  const id = 'client-arch';
  return (
    <Frame id={id} w={760} h={434} title="Agent 客户端六层架构：界面、会话、客户端核心、Harness、模型网关与工具系统">
      <Lane y={18} h={54} label="界面层" sub="用户看到与操作的一切" items={['CLI / TUI', 'IDE 面板', '桌面应用', 'Web / 云端']} />
      <Lane y={82} h={60} label="会话层" sub="持久化与恢复" items={['会话列表', '消息与草稿', '分支与恢复', '本地存储']} tone="cobalt" />
      <Lane y={152} h={60} label="客户端核心" sub="状态机与交互" items={['会话 Reducer', '流式缓冲', '命令面板', '审批卡片', 'Diff 视图']} tone="amber" />
      <Lane y={222} h={66} label="Harness 层" sub="第 14–16 章" items={['Turn 循环', '上下文管理', '工具运行时', '权限 / 沙箱', 'Hooks']} tone="mint" />
      <Lane y={298} h={58} label="模型网关" sub="多提供商适配" items={['流式 SSE', '重试 / 路由', 'Token 计费', '缓存']} />
      <Lane y={366} h={52} label="工具与系统" sub="真实环境" items={['文件系统', 'Shell', '浏览器', 'MCP Server', 'Git']} tone="ink" />
    </Frame>
  );
}

const DIAGRAMS: Record<string, { title: string; render: () => ReactNode }> = {
  'llm-pipeline': { title: '大模型 Token 预测流水线', render: () => <LlmPipeline /> },
  'context-budget': { title: '上下文预算分配', render: () => <ContextBudget /> },
  'mcp-topology': { title: 'MCP Host / Client / Server 结构', render: () => <McpTopology /> },
  'turn-lifecycle': { title: 'Turn 生命周期状态机', render: () => <TurnLifecycle /> },
  'client-architecture': { title: 'Agent 客户端六层架构', render: () => <ClientArchitecture /> },
  'agent-loop': { title: 'Agent 最小闭环', render: () => <AgentLoop /> },
  'tool-pipeline': { title: '工具调用链路', render: () => <ToolPipeline /> },
  'react-vs-plan': { title: 'ReAct 与 Plan-and-Execute 对比', render: () => <ReactVsPlan /> },
  'memory-layers': { title: '四层记忆', render: () => <MemoryLayers /> },
  'rag-pipeline': { title: 'RAG 两条流水线', render: () => <RagPipeline /> },
  'eval-pyramid': { title: '评测金字塔', render: () => <EvalPyramid /> },
  'supervisor-workers': { title: '监督者—工作者拓扑', render: () => <SupervisorWorkers /> },
  'state-graph': { title: '多智能体状态图', render: () => <StateGraph /> },
  'harness-architecture': { title: 'Harness 分层架构', render: () => <HarnessArchitecture /> },
  'capstone-architecture': { title: '研究报告助手架构', render: () => <CapstoneArchitecture /> },
};

export function Diagram({ name, caption }: { name: string; caption?: string }) {
  const item = DIAGRAMS[name];
  if (!item) return null;
  return (
    <figure className="diagram">
      <div className="diagram-scroll" tabIndex={0} role="group" aria-label={`${item.title}（可横向滚动）`}>
        {item.render()}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
