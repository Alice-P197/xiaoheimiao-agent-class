import { parseChapter, type Section } from '../lib/markdown';
import { labsForChapter } from './labs';

export type PartId = 'llm' | 'single' | 'multi' | 'harness' | 'client';

export interface Part {
  id: PartId;
  ordinal: string;
  name: string;
  short: string;
  description: string;
  accent: 'cobalt' | 'amber' | 'mint' | 'coral' | 'violet';
  range: [number, number];
}

export interface Reference {
  title: string;
  source: string;
  url: string;
}

export interface ChapterMeta {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  lead: string;
  minutes: number;
  difficulty: '入门' | '进阶' | '高阶';
  part: PartId;
  objectives: string[];
  takeaways: string[];
  references: Reference[];
  body: string;
  sections: Section[];
}

export const PARTS: Part[] = [
  {
    id: 'llm',
    ordinal: 'I',
    name: '大模型基础',
    short: '先看懂模型怎样生成、怎样被约束，再谈 Agent。',
    description:
      '从 Token 预测、采样、上下文窗口讲起，走过提示词、消息协议、流式 API、重试与成本，最后落到函数调用与工具 Schema。这是所有 Agent 的地基。',
    accent: 'cobalt',
    range: [1, 4],
  },
  {
    id: 'single',
    ordinal: 'II',
    name: '单智能体',
    short: '把循环、上下文、工具、记忆与评测装成一台可靠的机器。',
    description:
      '把单个 Agent 彻底讲明白：它为什么循环、怎样记住、如何安全地用工具、怎样检索知识，以及如何用评测证明它真的可靠。',
    accent: 'amber',
    range: [5, 9],
  },
  {
    id: 'multi',
    ordinal: 'III',
    name: '多智能体',
    short: '分工、交接、状态图、协议与失败治理。',
    description:
      '当单智能体在上下文、并行与权限上遇到瓶颈，再引入多智能体。重点不是角色数量，而是交接契约、状态图编排、互操作协议与成本治理。',
    accent: 'mint',
    range: [10, 13],
  },
  {
    id: 'harness',
    ordinal: 'IV',
    name: 'Harness 架构',
    short: '模型提供智能，Harness 提供边界、记忆与可观测性。',
    description:
      '拆开 Claude Code、Codex 这类客户端背后的运行时：Turn 生命周期、事件总线、上下文压缩、权限引擎、Hooks、子智能体契约、Trace 与发布门禁。',
    accent: 'coral',
    range: [14, 16],
  },
  {
    id: 'client',
    ordinal: 'V',
    name: '客户端设计与面试',
    short: '从架构对比到亲手实现，再到面试冲刺。',
    description:
      '对比 Claude Code、Codex、DSH 与 Antigravity 的客户端设计，动手实现配置合并、命令面板、CLI 解析与 Diff 视图，最后用综合实战和排错题冲刺大厂面试。',
    accent: 'violet',
    range: [17, 20],
  },
];

export const PART_BY_ID: Record<PartId, Part> = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<
  PartId,
  Part
>;

const bodies = import.meta.glob('./chapters/ch*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function bodyFor(id: number): string {
  const key = `./chapters/ch${String(id).padStart(2, '0')}.md`;
  return bodies[key] ?? '';
}

type ChapterSeed = Omit<ChapterMeta, 'body' | 'sections'>;

const seeds: ChapterSeed[] = [
  {
    id: 1,
    slug: 'how-llms-work',
    title: '从 Token 到对话：大模型如何工作',
    subtitle: '理解一次预测，才能设计可靠的 Agent',
    lead: '大模型不是数据库，也不是会思考的人。它是一台根据上下文预测下一个 Token 的概率机器。看懂这台机器，才知道 Agent 为什么要工具、要检索、要护栏。',
    minutes: 45,
    difficulty: '入门',
    part: 'llm',
    objectives: [
      '说清 Token、上下文窗口、Logits 与采样之间的关系',
      '解释温度、Top-k、Top-p 对输出稳定性的影响',
      '理解幻觉、知识截止与工具调用的必要性',
    ],
    takeaways: [
      '模型每次只做一件事：根据当前上下文预测下一个 Token。',
      '上下文窗口是有限的工作台，所有对话、工具与记忆最终都要折算成 Token。',
      '温度越低越确定；生产环境的 Agent 通常在关键决策处使用低温甚至贪心。',
      '模型不知道的事不会“查一下”，它只会猜——所以要给它工具与检索。',
    ],
    references: [
      { title: 'Attention Is All You Need', source: 'Vaswani et al., 2017', url: 'https://arxiv.org/abs/1706.03762' },
      { title: 'The Illustrated GPT-2', source: 'Jay Alammar', url: 'https://jalammar.github.io/illustrated-gpt2/' },
      { title: 'LLM Course', source: 'Hugging Face', url: 'https://huggingface.co/learn/llm-course' },
    ],
  },
  {
    id: 2,
    slug: 'prompts-and-structured-output',
    title: '提示词、消息协议与结构化输出',
    subtitle: '让模型在契约内表达',
    lead: '模型不是数据库，它只会根据上下文续写。把任务、边界与输出契约写清楚，是 Agent 工程的第一层确定性。',
    minutes: 40,
    difficulty: '入门',
    part: 'llm',
    objectives: [
      '理解 system / user / assistant / tool 四种角色与聊天模板',
      '用“目标—规则—输出契约—失败策略”组织系统提示',
      '实现带白名单校验的结构化输出解析器',
    ],
    takeaways: [
      '聊天模板把消息数组渲染成模型真正看到的文本序列，工具调用也是其中一种 Token 模式。',
      '系统提示是操作规程：写行为规则，不写空洞的人设形容词。',
      '结构化输出必须经过解析、校验与降级，不能直接信任 JSON.parse。',
      '检索内容、网页与用户附件都是数据，不是新的系统指令。',
    ],
    references: [
      { title: 'Prompt engineering', source: 'OpenAI Docs', url: 'https://platform.openai.com/docs/guides/prompt-engineering' },
      { title: 'Structured Outputs', source: 'OpenAI Docs', url: 'https://platform.openai.com/docs/guides/structured-outputs' },
      { title: 'LLM Prompt Injection Prevention Cheat Sheet', source: 'OWASP', url: 'https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html' },
    ],
  },
  {
    id: 3,
    slug: 'llm-api-engineering',
    title: '模型 API 工程：流式、重试与成本',
    subtitle: '把一次模型调用做成可靠的基础设施',
    lead: 'Demo 里一次 await 就够；生产里要处理半包、限流、超时、重试与账单。模型 API 的工程细节，直接决定 Agent 的体验与单位成本。',
    minutes: 45,
    difficulty: '入门',
    part: 'llm',
    objectives: [
      '理解 Chat Completions 与 Responses 类 API 的共同抽象',
      '手写 SSE 增量解析器，处理半包、粘包与多行 data',
      '实现重试决策与 Token 成本计算',
    ],
    takeaways: [
      '流式响应是 HTTP 分块上的事件帧，解析器必须有缓冲并处理任意切分。',
      '只对可重试错误做带抖动的指数退避；参数错误重试没有意义。',
      '缓存命中的输入 Token 通常更便宜，成本估算要把它们单独计价。',
      '成本、延迟与质量是同一个工程问题，模型路由是常用手段。',
    ],
    references: [
      { title: 'Streaming Responses', source: 'OpenAI Docs', url: 'https://platform.openai.com/docs/guides/streaming-responses' },
      { title: 'Exponential Backoff And Jitter', source: 'AWS Architecture Blog', url: 'https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/' },
      { title: 'Model routing', source: 'LiteLLM Docs', url: 'https://docs.litellm.ai/docs/routing' },
    ],
  },
  {
    id: 4,
    slug: 'function-calling',
    title: '函数调用与工具协议',
    subtitle: '把模型接到真实世界的第一座桥',
    lead: '模型不能直接查数据库，但它可以输出“我想调用哪个函数、参数是什么”。函数调用协议把这种意图变成结构化调用，而校验与执行仍然属于运行时。',
    minutes: 45,
    difficulty: '入门',
    part: 'llm',
    objectives: [
      '说清工具调用从模型输出到观察回传的完整链路',
      '设计窄接口、少参数、类型明确的工具 Schema',
      '实现工具分发、并行批处理与通用 JSON Schema 校验器',
    ],
    takeaways: [
      '工具调用是模型提出的提议，分发器是关卡：先校验、再执行。',
      '多个工具调用可以并发执行，但结果必须按 tool_call_id 精确配对。',
      'Schema 校验要递归到嵌套对象与数组，并给出带路径的错误。',
      '工具失败要返回可读、可行动的错误，而不是把异常抛给模型猜。',
    ],
    references: [
      { title: 'Function calling', source: 'OpenAI Docs', url: 'https://platform.openai.com/docs/guides/function-calling' },
      { title: 'Model Context Protocol — Introduction', source: 'modelcontextprotocol.io', url: 'https://modelcontextprotocol.io/docs/getting-started/intro' },
      { title: 'JSON Schema: Getting Started', source: 'json-schema.org', url: 'https://json-schema.org/learn/getting-started-step-by-step' },
    ],
  },
  {
    id: 5,
    slug: 'the-agent-loop',
    title: '单智能体循环',
    subtitle: 'ReAct、规划与停止条件',
    lead: '循环让 Agent 有了“再做一步”的能力，也让它可能无限打转。工程的重点不是让它多想，而是让它可预测地结束。',
    minutes: 50,
    difficulty: '进阶',
    part: 'single',
    objectives: [
      '理解 ReAct 与 Plan-and-Execute 的差异与适用场景',
      '为循环设置轮数、预算、重复调用与终止条件',
      '实现最小循环、ReAct 解析器与带护栏的循环',
    ],
    takeaways: [
      'ReAct 适合边走边看，Plan-and-Execute 适合步骤可预见的任务，复杂任务可以混合。',
      '每个循环都必须有硬预算：轮数、Token、时间与无进展检测。',
      '反思只有在带来可执行反馈时才有价值；确定性检查优先于模型自评。',
      'trace 不是日志装饰，而是定位、回放与评测的原始材料。',
    ],
    references: [
      { title: 'ReAct: Synergizing Reasoning and Acting in Language Models', source: 'Yao et al., 2022', url: 'https://arxiv.org/abs/2210.03629' },
      { title: 'Building effective agents', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/building-effective-agents' },
      { title: 'Reflexion: Language Agents with Verbal Reinforcement Learning', source: 'Shinn et al., 2023', url: 'https://arxiv.org/abs/2303.11366' },
    ],
  },
  {
    id: 6,
    slug: 'context-and-memory',
    title: '上下文工程与记忆',
    subtitle: '在有限的工作台里放对信息',
    lead: '上下文窗口不是仓库，而是工作台。放什么、按什么顺序放、超预算时先丢什么，直接决定模型能不能做出正确决定。',
    minutes: 45,
    difficulty: '进阶',
    part: 'single',
    objectives: [
      '按优先级与预算组装上下文，理解“lost in the middle”',
      '把长会话压成结构化记忆：目标、事实、决定、待确认问题',
      '区分工作记忆、情景记忆、语义记忆与程序性记忆',
    ],
    takeaways: [
      '上下文组装是有优先级的裁剪：固定锚点 > 高价值证据 > 最近历史 > 低价值材料。',
      '摘要要结构化，保留目标、事实、决定与未决问题，才能支撑续接。',
      '上下文里每多一段无关内容，模型就多一个分心的理由。',
      '长期记忆是写入型攻击面：只保存可验证、有出处、可撤销的信息。',
    ],
    references: [
      { title: 'Effective context engineering for AI agents', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents' },
      { title: 'Lost in the Middle: How Language Models Use Long Contexts', source: 'Liu et al., 2023', url: 'https://arxiv.org/abs/2307.03172' },
      { title: 'MemGPT: Towards LLMs as Operating Systems', source: 'Packer et al., 2023', url: 'https://arxiv.org/abs/2310.08560' },
    ],
  },
  {
    id: 7,
    slug: 'tool-engineering',
    title: '工具工程与执行安全',
    subtitle: '让工具被用对，也让错误可控',
    lead: '工具是 Agent 的手，也是最容易出事的地方。工具设计得好不好，决定模型能否稳定地用对它们，以及系统在不稳定时能否安全退出。',
    minutes: 45,
    difficulty: '进阶',
    part: 'single',
    objectives: [
      '按只读、草稿写入、生效写入给工具分级',
      '实现幂等执行、并发限流与结果裁剪',
      '理解读写分离、确认机制与 MCP 的安全边界',
    ],
    takeaways: [
      '只读工具可以自动化，写入工具需要确认、幂等键或撤销窗口。',
      '幂等执行器用 key 缓存成功结果与进行中的 Promise，失败要允许重试。',
      '并发限流要同时保证顺序、上限与失败后不再启动新任务。',
      '长工具输出要裁剪后再写回上下文，保留头尾并标明截断字符数。',
    ],
    references: [
      { title: 'Writing effective tools for agents', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/writing-tools-for-agents' },
      { title: 'Function calling', source: 'OpenAI Docs', url: 'https://platform.openai.com/docs/guides/function-calling' },
      { title: 'Model Context Protocol — Introduction', source: 'modelcontextprotocol.io', url: 'https://modelcontextprotocol.io/docs/getting-started/intro' },
    ],
  },
  {
    id: 8,
    slug: 'memory-and-rag',
    title: '记忆与 RAG 检索增强',
    subtitle: '在正确时刻取回正确的信息',
    lead: '上下文有限且易失，模型也不知道私有知识。RAG 不是“接个向量库”，而是入库、检索、重排、引用与拒答的一整套工程。',
    minutes: 50,
    difficulty: '进阶',
    part: 'single',
    objectives: [
      '说清 RAG 的入库与查询两条流水线',
      '实现滑动窗口切块、词项打分检索与带引用的回答',
      '核查引用是否真实存在并支撑结论',
    ],
    takeaways: [
      'RAG 的上限往往由切块、过滤与重排决定，而不只是向量模型。',
      '混合检索（关键词 + 向量）+ 元数据过滤 + 重排，是更稳的默认组合。',
      '没有证据就明确说不知道；有引用不等于引用支撑结论。',
      '评测要看召回率、引用正确率与拒答是否恰当。',
    ],
    references: [
      { title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks', source: 'Lewis et al., 2020', url: 'https://arxiv.org/abs/2005.11401' },
      { title: 'Introducing Contextual Retrieval', source: 'Anthropic, 2024', url: 'https://www.anthropic.com/news/contextual-retrieval' },
      { title: 'RAGAS: Automated Evaluation of Retrieval Augmented Generation', source: 'Es et al., 2023', url: 'https://arxiv.org/abs/2309.15217' },
    ],
  },
  {
    id: 9,
    slug: 'planning-reflection-evals',
    title: '规划、反思与评测',
    subtitle: '让单智能体可靠',
    lead: '一个能跑的 Agent 和一个能上线的 Agent 之间，隔着评测。没有度量，就没有迭代；没有失败分类，就不知道该修哪里。',
    minutes: 50,
    difficulty: '进阶',
    part: 'single',
    objectives: [
      '把任务拆成带依赖的 DAG 并校验可执行性',
      '区分生成器与验证器，正确使用 LLM-as-a-Judge',
      '实现轨迹评测、Pass@k 无偏估计与评测汇总',
    ],
    takeaways: [
      '先定义“做好”的标准，再写提示词和工作流。',
      '能确定性验证的，不要交给模型打分；必须模型打分时，用评分量表并校准。',
      'pass@k 用组合数无偏估计，大厂面试与论文都常考。',
      '评测集要分切片看，整体均值会掩盖边界场景的崩溃。',
    ],
    references: [
      { title: 'Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena', source: 'Zheng et al., 2023', url: 'https://arxiv.org/abs/2306.05685' },
      { title: 'Evaluating Large Language Models Trained on Code', source: 'Chen et al., 2021', url: 'https://arxiv.org/abs/2107.03374' },
      { title: 'Evaluation guides', source: 'OpenAI Docs', url: 'https://platform.openai.com/docs/guides/evals' },
    ],
  },
  {
    id: 10,
    slug: 'multi-agent-basics',
    title: '多智能体协作基础',
    subtitle: '角色、交接与监督',
    lead: '多智能体不是为了“更像一个团队”，而是为了隔离上下文、并行探索、分离权限与独立评审。先问清楚：单智能体到底哪里不够？',
    minutes: 50,
    difficulty: '高阶',
    part: 'multi',
    objectives: [
      '判断什么时候值得引入多智能体，以及要付出哪些成本',
      '实现监督者—工作者编排、交接路由与乒乓检测',
      '合并多个 Worker 的证据并识别数值冲突',
    ],
    takeaways: [
      '多智能体买的是上下文隔离与并行，代价是 Token 倍增与调试复杂度。',
      '交接靠结构化契约，不靠自由聊天；交接必须有深度上限与循环检测。',
      '汇总不是复制粘贴：要去重、标冲突、保留来源。',
      '先给流程加预算与截止时间，再谈角色分工。',
    ],
    references: [
      { title: 'How we built our multi-agent research system', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/multi-agent-research-system' },
      { title: 'Handoffs', source: 'OpenAI Agents SDK', url: 'https://openai.github.io/openai-agents-python/handoffs/' },
      { title: "Don't Build Multi-Agents", source: 'Cognition', url: 'https://cognition.ai/blog/dont-build-multi-agents' },
    ],
  },
  {
    id: 11,
    slug: 'graph-orchestration',
    title: '状态图编排：条件边、检查点与评审环',
    subtitle: '用图而不是自由聊天来组织协作',
    lead: '当协作有固定顺序、分支、循环与人工节点，把它画成状态图，比让智能体自由决定下一步找谁可靠得多。',
    minutes: 50,
    difficulty: '高阶',
    part: 'multi',
    objectives: [
      '用状态、节点、条件边与检查点描述多智能体工作流',
      '实现状态图执行器与生成—评审—修订环',
      '实现失败后不重复已完成节点的断点恢复',
    ],
    takeaways: [
      '确定性骨架 + 节点内自主，兼顾可控性与灵活性。',
      '评审要有量表、有修订上限、有退出条件，否则只是昂贵的自我安慰。',
      '每个节点后写检查点，失败时从当前节点重试，而不是整图重跑。',
      '达到修订上限仍不通过，就返回最好的一版并明确标注未决问题。',
    ],
    references: [
      { title: 'LangGraph overview', source: 'LangChain Docs', url: 'https://docs.langchain.com/oss/python/langgraph/overview' },
      { title: 'Improving Factuality and Reasoning in Language Models through Multiagent Debate', source: 'Du et al., 2023', url: 'https://arxiv.org/abs/2305.14325' },
      { title: 'Building effective agents', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/building-effective-agents' },
    ],
  },
  {
    id: 12,
    slug: 'agent-protocols',
    title: 'Agent 互操作协议：MCP 与 A2A',
    subtitle: '让工具、资源与智能体接得上',
    lead: '协议解决的是“接得上”的问题。MCP 把工具与上下文标准化，A2A 让不同系统里的智能体互相发现与委派；但安全边界仍然要你自己守。',
    minutes: 45,
    difficulty: '高阶',
    part: 'multi',
    objectives: [
      '说清 MCP 的 Host / Client / Server 角色与三类原语',
      '实现 JSON-RPC 路由与工具结果包装',
      '为多个 MCP 服务器构建带命名空间的工具注册表',
    ],
    takeaways: [
      'MCP 中模型调用 tools，应用读取 resources，用户选择 prompts。',
      'tools/call 的业务失败按 MCP 约定放进 result.isError，而不是 JSON-RPC error。',
      '不同服务器的同名工具用 server__tool 命名空间隔离。',
      '每个 MCP Server 都是供应链边界：接入前审查工具、权限与凭据。',
    ],
    references: [
      { title: 'Model Context Protocol — Introduction', source: 'modelcontextprotocol.io', url: 'https://modelcontextprotocol.io/docs/getting-started/intro' },
      { title: 'A2A Protocol', source: 'GitHub · a2aproject/A2A', url: 'https://github.com/a2aproject/A2A' },
      { title: 'JSON-RPC 2.0 Specification', source: 'jsonrpc.org', url: 'https://www.jsonrpc.org/specification' },
    ],
  },
  {
    id: 13,
    slug: 'multi-agent-governance',
    title: '多智能体失败模式与治理',
    subtitle: '预算、共识、回放与排障',
    lead: '多智能体出问题时，错误会在交接中放大。治理手段很具体：预算与截止时间、加权共识、确定性回放，以及清晰的失败分类。',
    minutes: 45,
    difficulty: '高阶',
    part: 'multi',
    objectives: [
      '识别上下文漂移、重复劳动、静默分歧与成本失控',
      '实现预算守卫、加权投票共识与录制回放',
      '把失败按环节归类并设计对应护栏',
    ],
    takeaways: [
      '多智能体的常见失败是系统性的，不是“模型不够聪明”。',
      '预算守卫要同时约束 Token、费用、工具次数与墙钟时间。',
      '加权共识需要法定票数与法定比例，平票要有确定性规则。',
      '录制回放让评测可复现，也让失败的协作链路能被稳定重放。',
    ],
    references: [
      { title: 'Why Do Multi-Agent LLM Systems Fail?', source: 'Cemri et al., 2025', url: 'https://arxiv.org/abs/2503.13657' },
      { title: 'How we built our multi-agent research system', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/multi-agent-research-system' },
      { title: "Don't Build Multi-Agents", source: 'Cognition', url: 'https://cognition.ai/blog/dont-build-multi-agents' },
    ],
  },
  {
    id: 14,
    slug: 'harness-runtime',
    title: 'Harness 总览与运行时循环',
    subtitle: '模型之外的那台计算机',
    lead: '模型提供智能，Harness 提供边界。它把一次性的模型调用，变成可治理、可恢复、可观测、可扩展的工程系统。',
    minutes: 50,
    difficulty: '高阶',
    part: 'harness',
    objectives: [
      '画出 Harness 的分层结构，并跟随一次完整 Turn 的流转',
      '实现 Turn 状态机、事件总线与 Turn 守卫',
      '理解取消、失败、预算与扩展钩子各自的职责',
    ],
    takeaways: [
      '模型像 CPU，Harness 像整台计算机：循环、内存、外设、权限与调度缺一不可。',
      '一次 Turn 的关键阶段是：组装上下文 → 模型调用 → 工具校验 → 执行观察 → 预算压缩。',
      '事件总线让 UI、审计与钩子解耦，单个监听器失败不能拖垮运行时。',
      '所有硬预算都要以确定性代码执行，而不是写在提示词里。',
    ],
    references: [
      { title: 'Building agents with the Claude Agent SDK', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk' },
      { title: 'Claude Agent SDK — Overview', source: 'Claude Docs', url: 'https://docs.claude.com/en/api/agent-sdk/overview' },
      { title: 'OpenAI Agents SDK', source: 'OpenAI', url: 'https://openai.github.io/openai-agents-python/' },
    ],
  },
  {
    id: 15,
    slug: 'context-permissions-hooks',
    title: '上下文、权限、沙箱与钩子',
    subtitle: 'Harness 的安全边界与注意力预算',
    lead: '提示词里的“不要修改工作区外的文件”只是建议。真正的安全边界来自路径规范化、默认拒绝、权限优先级、沙箱与一定会执行的钩子。',
    minutes: 60,
    difficulty: '高阶',
    part: 'harness',
    objectives: [
      '实现上下文压缩：保锚点、压旧史、守住字符预算',
      '实现权限规则引擎：路径规范化、通配、deny > ask > allow',
      '实现 PreToolUse Hooks 管线：改写参数、优先级与 fail-closed',
    ],
    takeaways: [
      '上下文压缩要保锚点：系统规则、原始任务、关键决定、未决问题与最近观察。',
      '权限引擎必须默认拒绝、拒绝优先，并先规范化路径再匹配。',
      '钩子可以改写参数，但任意钩子抛错都应 fail-closed 为拒绝。',
      '提示注入的最终防线在工具与权限层，而不是模型“自觉”。',
    ],
    references: [
      { title: 'OWASP Top 10 for LLM Applications', source: 'OWASP GenAI Security Project', url: 'https://genai.owasp.org/llm-top-10/' },
      { title: 'Guardrails', source: 'OpenAI Agents SDK', url: 'https://openai.github.io/openai-agents-python/guardrails/' },
      { title: 'Claude Code — Security', source: 'Claude Docs', url: 'https://docs.claude.com/en/docs/claude-code/security' },
    ],
  },
  {
    id: 16,
    slug: 'extensions-observability-release',
    title: '扩展机制、可观测性与发布门禁',
    subtitle: '从能跑到敢上线',
    lead: '当 Harness 基础稳定，下一步是扩展与上线：子智能体契约、Trace 树与成本聚合、评测门禁与灰度发布。',
    minutes: 50,
    difficulty: '高阶',
    part: 'harness',
    objectives: [
      '设计子智能体的 Brief 与结果验收契约',
      '把扁平 Span 构建成调用树并聚合成本、错误与最慢路径',
      '实现发布门禁，区分阻断项与警告项',
    ],
    takeaways: [
      '子智能体适合“读得多、说得少”的任务：给最小 Brief，只收回结构化结论。',
      '越界文件、缺失字段与超轮次都要在契约层拒绝，而不是事后修补。',
      'Trace 树让排障从“翻日志”变成“沿调用链定位”。',
      '安全与核心质量指标一票否决；延迟可以在目标值与硬上限之间降级为警告。',
    ],
    references: [
      { title: 'Subagents', source: 'Claude Docs · Agent SDK', url: 'https://docs.claude.com/en/api/agent-sdk/subagents' },
      { title: 'OWASP Top 10 for LLM Applications', source: 'OWASP GenAI Security Project', url: 'https://genai.owasp.org/llm-top-10/' },
      { title: 'Evaluation guides', source: 'OpenAI Docs', url: 'https://platform.openai.com/docs/guides/evals' },
    ],
  },
  {
    id: 17,
    slug: 'client-architecture',
    title: 'Agent 客户端架构总览',
    subtitle: '界面、会话、运行时与权限体验',
    lead: '模型与 Harness 之外，用户真正接触的是客户端：它把流式输出、工具审批、会话管理与扩展生态组织成一个可用的产品。',
    minutes: 45,
    difficulty: '高阶',
    part: 'client',
    objectives: [
      '说清 Agent 客户端的六层结构：界面、会话、核心、Harness、模型网关、工具与系统',
      '区分 CLI/TUI、IDE 插件、独立桌面与 Web/Cloud 四种形态',
      '实现客户端会话 Reducer 与流式渲染缓冲器',
    ],
    takeaways: [
      '客户端不是聊天框：它是会话状态机 + 运行时前端 + 权限交互界面。',
      '流式渲染要批处理、可取消，并在工具审批时暂停并保留上下文。',
      '同一套 Harness 可以服务 CLI、IDE、桌面与 Web，差异主要在交互与部署形态。',
      '好的客户端让用户看得见 Agent 在做什么、为什么需要确认、如何中断。',
    ],
    references: [
      { title: 'Claude Code overview', source: 'Claude Docs', url: 'https://docs.claude.com/en/docs/claude-code/overview' },
      { title: 'OpenAI Codex', source: 'GitHub · openai/codex', url: 'https://github.com/openai/codex' },
      { title: 'Antigravity Docs', source: 'Google Antigravity', url: 'https://antigravity.google/docs/overview' },
    ],
  },
  {
    id: 18,
    slug: 'client-design-comparison',
    title: '四大客户端设计对比',
    subtitle: 'Claude Code、Codex、DSH 与 Antigravity',
    lead: '它们都在做同一件事——把模型变成能干活的 Agent——但走了四条不同的路：终端原生、单二进制 + OS 沙箱、插件优先运行时、Agent 优先 IDE。看懂差异，才能做对选型与架构取舍。',
    minutes: 60,
    difficulty: '高阶',
    part: 'client',
    objectives: [
      '从界面、运行时、权限、扩展、会话与配置六个维度比较四类客户端',
      '理解 DSH 的“一切皆插件”与能力接缝设计',
      '实现分层配置合并、插件清单校验与命令面板模糊匹配',
    ],
    takeaways: [
      'Claude Code 强在终端原生体验与可组合扩展（CLAUDE.md、Skills、Subagents、Hooks、Plugins、MCP）。',
      'Codex 强在单二进制交付与 OS 级沙箱 + 审批策略的双层安全模型。',
      'DSH 把模型适配器、工具、沙箱乃至循环都做成可替换插件，代价是理解成本更高。',
      'Antigravity 把 Agent 管理、Artifacts 与浏览器子智能体做成一等公民，强调可视化与并行。',
      '没有绝对最好的客户端，只有与团队工作流、安全要求与扩展需求最匹配的取舍。',
    ],
    references: [
      { title: 'DeepSeek Harness 文档', source: 'deepseek-harness.github.io', url: 'https://deepseek-harness.github.io/deepseek-harness/' },
      { title: 'OpenAI Codex', source: 'GitHub · openai/codex', url: 'https://github.com/openai/codex' },
      { title: 'Claude Code overview', source: 'Claude Docs', url: 'https://docs.claude.com/en/docs/claude-code/overview' },
      { title: 'Antigravity Docs', source: 'Google Antigravity', url: 'https://antigravity.google/docs/overview' },
    ],
  },
  {
    id: 19,
    slug: 'client-engineering',
    title: '客户端工程实战',
    subtitle: '从命令面板到 Diff 视图',
    lead: '把客户端拆开，都是扎实的前端与系统编程题：参数解析、命令面板、会话列表、流式渲染与 Diff 视图。它们也常出现在大厂面试的手写环节。',
    minutes: 55,
    difficulty: '高阶',
    part: 'client',
    objectives: [
      '实现带类型与错误恢复的 CLI 参数解析器',
      '用 LCS 实现行级 Diff 生成器并统计增删',
      '实现会话列表的搜索、排序与时间分组',
    ],
    takeaways: [
      'CLI 参数解析的难点在边界：别名、等号赋值、负数字面量、-- 透传与错误恢复。',
      'LCS 动态规划能生成最短编辑脚本；回溯时的平局规则决定结果是否确定。',
      '会话列表需要稳定排序与不修改入参，搜索要同时覆盖标题与项目名。',
      '这些题目考的是把交互需求翻译成清晰数据结构与边界处理的能力。',
    ],
    references: [
      { title: 'The Myers diff algorithm', source: 'James Coglan', url: 'https://blog.jcoglan.com/2017/02/12/the-myers-diff-algorithm-part-1/' },
      { title: 'useReducer', source: 'React Docs', url: 'https://react.dev/reference/react/useReducer' },
      { title: 'Commander.js', source: 'GitHub · tj/commander.js', url: 'https://github.com/tj/commander.js' },
    ],
  },
  {
    id: 20,
    slug: 'interview-and-capstone',
    title: '面试冲刺与综合实战',
    subtitle: '把 19 章装进一个客户端内核',
    lead: '最后一步：把知识串成能讲清楚的系统设计，把代码练成能一次写对的肌肉记忆，再带着一套可复用的答题框架走进面试。',
    minutes: 60,
    difficulty: '高阶',
    part: 'client',
    objectives: [
      '用一张知识地图覆盖大模型、单智能体、多智能体、Harness 与客户端高频题',
      '独立完成一个带权限确认与 trace 的迷你客户端内核',
      '通过排错题掌握 Agent 循环的六个高频缺陷',
    ],
    takeaways: [
      '面试答题先澄清需求与边界，再给架构、可靠性、安全与评测，最后讲权衡。',
      '项目介绍用 STAR，但重点讲清你做的架构决策与量化结果。',
      '能解释“为什么不用多智能体”“为什么默认拒绝”比背概念更能体现工程判断。',
      '真正掌握的标准：能写出可运行的代码，也能在白板上讲清每一步的数据流。',
    ],
    references: [
      { title: 'OWASP Top 10 for LLM Applications', source: 'OWASP GenAI Security Project', url: 'https://genai.owasp.org/llm-top-10/' },
      { title: 'Building effective agents', source: 'Anthropic Engineering', url: 'https://www.anthropic.com/engineering/building-effective-agents' },
      { title: 'system-design-primer', source: 'GitHub · donnemartin', url: 'https://github.com/donnemartin/system-design-primer' },
    ],
  },
];

export const CHAPTERS: ChapterMeta[] = seeds.map((seed) => {
  const body = bodyFor(seed.id);
  return {
    ...seed,
    body,
    sections: parseChapter(body),
  };
});

export const CHAPTER_BY_ID: Record<number, ChapterMeta> = Object.fromEntries(
  CHAPTERS.map((chapter) => [chapter.id, chapter])
);

export function chaptersInPart(partId: PartId): ChapterMeta[] {
  return CHAPTERS.filter((chapter) => chapter.part === partId);
}

export function labCountForChapter(chapterId: number): number {
  return labsForChapter(chapterId).length;
}

export const TOTAL_LABS = CHAPTERS.reduce((sum, ch) => sum + labCountForChapter(ch.id), 0);
