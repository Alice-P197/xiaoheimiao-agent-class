import { parseChapter, type Section } from '../lib/markdown';
import { labsForChapter } from './labs';

export type PartId = 'foundation' | 'multi' | 'harness';

export interface Part {
  id: PartId;
  ordinal: string;
  name: string;
  short: string;
  description: string;
  accent: 'cobalt' | 'amber' | 'mint';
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
    id: 'foundation',
    ordinal: 'I',
    name: '单智能体基石',
    short: '把模型、工具、循环、记忆与评测装成一台可靠的机器。',
    description:
      '先把一个智能体做对：理解它为什么行动、怎样约束它的输出、如何给它工具与记忆，以及怎样用评测判断它是否真的可靠。',
    accent: 'cobalt',
    range: [1, 6],
  },
  {
    id: 'multi',
    ordinal: 'II',
    name: '多智能体系统',
    short: '让多个角色分工、交接与评审，用图而不是自由聊天来编排。',
    description:
      '当单智能体的上下文、权限或并行需求成为瓶颈，再引入多智能体。重点不是角色数量，而是交接契约、编排拓扑与失败边界。',
    accent: 'amber',
    range: [7, 8],
  },
  {
    id: 'harness',
    ordinal: 'III',
    name: 'Harness 架构',
    short: '加上权限、沙箱、钩子、压缩与发布门禁，把原型变成生产系统。',
    description:
      '模型提供智能，Harness 提供边界。把循环、上下文、工具、权限、扩展机制与可观测性组织成可治理的运行时，再用评测门禁决定能否上线。',
    accent: 'mint',
    range: [9, 10],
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
    slug: 'from-chat-to-action',
    title: '重新认识 Agent',
    subtitle: '从对话模型到行动系统',
    lead: '聊天模型回答一个问题，Agent 为一个目标持续行动。差别不在模型参数，而在模型外面那层负责循环、工具与边界的运行时。',
    minutes: 35,
    difficulty: '入门',
    part: 'foundation',
    objectives: [
      '说清 Agent 的四个基本部件与它们的分工',
      '区分固定工作流、单智能体、多智能体与 Harness 的适用边界',
      '写出一个能调用工具、写回观察并正确停止的最小循环',
    ],
    takeaways: [
      'Agent = 模型 + 工具 + 状态 + 循环，四者都在约束下运行。',
      '模型负责决策，代码负责边界：权限、预算与终止条件不能交给模型自觉。',
      '先问“固定流程能不能解决”，再决定要不要引入自主性。',
      '工具调用只是模型提出的建议，执行是运行时的责任。',
    ],
    references: [
      {
        title: 'Building effective agents',
        source: 'Anthropic Engineering',
        url: 'https://www.anthropic.com/engineering/building-effective-agents',
      },
      {
        title: 'ReAct: Synergizing Reasoning and Acting in Language Models',
        source: 'Yao et al., 2022',
        url: 'https://arxiv.org/abs/2210.03629',
      },
      {
        title: 'Agents',
        source: 'Chip Huyen, 2025',
        url: 'https://huyenchip.com/2025/01/07/agents.html',
      },
    ],
  },
  {
    id: 2,
    slug: 'instructions-and-structured-output',
    title: '指令、上下文与结构化输出',
    subtitle: '让模型在契约内表达',
    lead: '模型不是数据库，它只会根据上下文预测下一个词。把任务、边界与输出契约写清楚，是 Agent 工程的第一层确定性。',
    minutes: 40,
    difficulty: '入门',
    part: 'foundation',
    objectives: [
      '用“目标—规则—输出契约—失败策略”组织系统提示',
      '理解上下文预算、信息顺序与注意力稀释',
      '实现一个带白名单校验的结构化输出解析器',
    ],
    takeaways: [
      '系统提示是操作规程：写行为规则，不写空洞的人设形容词。',
      '结构化输出必须经过解析、校验与降级，不能直接信任 JSON.parse。',
      '检索内容、网页和用户附件都是数据，不是新的系统指令。',
      '提示词要版本化，并用固定的黄金用例回归。',
    ],
    references: [
      {
        title: 'Structured Outputs',
        source: 'OpenAI Docs',
        url: 'https://platform.openai.com/docs/guides/structured-outputs',
      },
      {
        title: 'JSON Schema: Getting Started',
        source: 'json-schema.org',
        url: 'https://json-schema.org/learn/getting-started-step-by-step',
      },
      {
        title: 'LLM Prompt Injection Prevention Cheat Sheet',
        source: 'OWASP',
        url: 'https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html',
      },
    ],
  },
  {
    id: 3,
    slug: 'tool-calling',
    title: '工具调用',
    subtitle: '把模型接到真实世界',
    lead: '工具是 Agent 的手。工具契约设计得好不好，直接决定模型能否稳定地用对它们，也决定系统在出错时是否可控。',
    minutes: 45,
    difficulty: '进阶',
    part: 'foundation',
    objectives: [
      '画出一次工具调用从模型输出到观察回传的完整链路',
      '按窄接口、少参数、可幂等、错误可读的原则设计工具',
      '实现一个带参数校验与异常隔离的工具分发器',
      '区分只读与写入工具，并了解 MCP 的角色',
    ],
    takeaways: [
      '工具调用是提议，分发器是关卡：先校验、再执行。',
      '工具失败要返回可读、可行动的错误，而不是把异常抛给模型猜。',
      '只读工具可以自动化，写入工具需要确认、幂等键或 dry-run。',
      'MCP 统一了工具接入方式，但每个服务端都是需要审查的供应链边界。',
    ],
    references: [
      {
        title: 'Model Context Protocol — Introduction',
        source: 'modelcontextprotocol.io',
        url: 'https://modelcontextprotocol.io/docs/getting-started/intro',
      },
      {
        title: 'Function calling',
        source: 'OpenAI Docs',
        url: 'https://platform.openai.com/docs/guides/function-calling',
      },
      {
        title: 'Writing effective tools for agents',
        source: 'Anthropic Engineering',
        url: 'https://www.anthropic.com/engineering/writing-tools-for-agents',
      },
    ],
  },
  {
    id: 4,
    slug: 'the-agent-loop',
    title: '单智能体循环',
    subtitle: 'ReAct、规划与停止条件',
    lead: '循环让 Agent 有了“再做一步”的能力，也让它可能无限打转。工程的重点不是让它多想，而是让它可预测地结束。',
    minutes: 50,
    difficulty: '进阶',
    part: 'foundation',
    objectives: [
      '理解 ReAct 与 Plan-and-Execute 的差异与适用场景',
      '为循环设置轮数、预算、重复调用与终止工具等停止条件',
      '用独立验证器替代空洞的“自我反思”',
      '实现带护栏与可审计 trace 的循环',
    ],
    takeaways: [
      'ReAct 适合边走边看，Plan-and-Execute 适合步骤可预见的任务，复杂任务可以混合。',
      '每个循环都必须有硬预算：轮数、token、时间与无进展检测。',
      '反思只有在带来可执行反馈时才有价值；确定性检查优先于模型自评。',
      'trace 不是日志装饰，而是定位、回放与评测的原始材料。',
    ],
    references: [
      {
        title: 'ReAct: Synergizing Reasoning and Acting in Language Models',
        source: 'Yao et al., 2022',
        url: 'https://arxiv.org/abs/2210.03629',
      },
      {
        title: 'Reflexion: Language Agents with Verbal Reinforcement Learning',
        source: 'Shinn et al., 2023',
        url: 'https://arxiv.org/abs/2303.11366',
      },
      {
        title: 'Building effective agents',
        source: 'Anthropic Engineering',
        url: 'https://www.anthropic.com/engineering/building-effective-agents',
      },
    ],
  },
  {
    id: 5,
    slug: 'memory-and-rag',
    title: '记忆与 RAG',
    subtitle: '在正确时刻取回正确的信息',
    lead: '上下文窗口有限且易失。记忆不是把一切塞进去，而是在正确的时刻取回正确的信息，并让每个结论都能追溯到来源。',
    minutes: 45,
    difficulty: '进阶',
    part: 'foundation',
    objectives: [
      '区分工作记忆、情景记忆、语义记忆与程序性记忆',
      '说清 RAG 的入库与查询两条流水线',
      '实现带阈值、Top-K 与引用的检索回答，并知道何时拒答',
      '识别记忆写入与知识库投毒的风险',
    ],
    takeaways: [
      'RAG 的上限往往由切块、过滤与重排决定，而不只是向量模型。',
      '混合检索（关键词 + 向量）+ 元数据过滤 + 重排，是更稳的默认组合。',
      '没有证据就明确说不知道；引用必须支撑结论。',
      '长期记忆是写入型攻击面：只保存可验证、有出处的信息。',
    ],
    references: [
      {
        title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
        source: 'Lewis et al., 2020',
        url: 'https://arxiv.org/abs/2005.11401',
      },
      {
        title: 'Introducing Contextual Retrieval',
        source: 'Anthropic, 2024',
        url: 'https://www.anthropic.com/news/contextual-retrieval',
      },
      {
        title: 'RAGAS: Automated Evaluation of Retrieval Augmented Generation',
        source: 'Es et al., 2023',
        url: 'https://arxiv.org/abs/2309.15217',
      },
    ],
  },
  {
    id: 6,
    slug: 'planning-reflection-evals',
    title: '规划、反思与评测',
    subtitle: '让单智能体可靠',
    lead: '一个能跑的 Agent 和一个能上线的 Agent 之间，隔着评测。没有度量，就没有迭代；没有失败分类，就不知道该修哪里。',
    minutes: 50,
    difficulty: '进阶',
    part: 'foundation',
    objectives: [
      '把任务拆成带验收标准的步骤，并在失败时重规划',
      '区分生成器与验证器的职责，正确使用 LLM-as-a-Judge',
      '搭建从单元测试到线上监控的评测金字塔',
      '实现轨迹评测器，把工具选择、轮数与回答约束变成分数',
    ],
    takeaways: [
      '先定义“做好”的标准，再写提示词和工作流。',
      '能确定性验证的，不要交给模型打分；必须模型打分时，用评分量表并校准。',
      '评测集要分切片看，整体均值会掩盖边界场景的崩溃。',
      '没有进入 CI 的评测，最终都会退化。',
    ],
    references: [
      {
        title: 'Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena',
        source: 'Zheng et al., 2023',
        url: 'https://arxiv.org/abs/2306.05685',
      },
      {
        title: 'Evaluation guides',
        source: 'OpenAI Docs',
        url: 'https://platform.openai.com/docs/guides/evals',
      },
      {
        title: 'Building effective agents',
        source: 'Anthropic Engineering',
        url: 'https://www.anthropic.com/engineering/building-effective-agents',
      },
    ],
  },
  {
    id: 7,
    slug: 'multi-agent-collaboration',
    title: '多智能体协作',
    subtitle: '角色、交接与监督',
    lead: '多智能体不是为了“更像一个团队”，而是为了隔离上下文、并行探索、分离权限与独立评审。先问清楚：单智能体到底哪里不够？',
    minutes: 50,
    difficulty: '高阶',
    part: 'multi',
    objectives: [
      '判断什么时候值得引入多智能体，以及要付出哪些成本',
      '说清监督者—工作者与交接路由两种基础拓扑',
      '设计结构化交接包，隔离工作者的上下文',
      '实现一个先规划、再并行分派、最后汇总的编排器',
    ],
    takeaways: [
      '多智能体买的是上下文隔离与并行，代价是 token 倍增与调试复杂度。',
      '交接靠结构化契约，不靠自由聊天；每个 Worker 只拿完成任务所需的最小上下文。',
      '常见失败：上下文漂移、重复劳动、静默分歧、互相锚定与成本失控。',
      '先给流程加预算与截止时间，再谈角色分工。',
    ],
    references: [
      {
        title: 'How we built our multi-agent research system',
        source: 'Anthropic Engineering',
        url: 'https://www.anthropic.com/engineering/multi-agent-research-system',
      },
      {
        title: 'Handoffs',
        source: 'OpenAI Agents SDK',
        url: 'https://openai.github.io/openai-agents-python/handoffs/',
      },
      {
        title: "Don't Build Multi-Agents",
        source: 'Cognition',
        url: 'https://cognition.ai/blog/dont-build-multi-agents',
      },
    ],
  },
  {
    id: 8,
    slug: 'multi-agent-orchestration',
    title: '多智能体编排',
    subtitle: '用图、评审与共识组织协作',
    lead: '当协作有固定顺序、分支、循环与人工节点，把它画成状态图，比让智能体自由聊天可靠得多。',
    minutes: 45,
    difficulty: '高阶',
    part: 'multi',
    objectives: [
      '用状态、节点、条件边与检查点描述多智能体工作流',
      '选择合适的编排模式：串行、路由、并行、监督者、评审优化',
      '设计带评分量表与修订上限的生成—评审环',
      '理解检查点、断点恢复与人工介入的价值',
    ],
    takeaways: [
      '确定性骨架 + 节点内自主，兼顾可控性与灵活性。',
      '辩论适合开放推理，不适合已有唯一答案的事实查询；先独立作答再讨论，减少锚定。',
      '每个节点后写检查点，长流程才能恢复、回放与审计。',
      '评审要有量表、有上限、有退出条件，否则只是昂贵的自我安慰。',
    ],
    references: [
      {
        title: 'LangGraph overview',
        source: 'LangChain Docs',
        url: 'https://docs.langchain.com/oss/python/langgraph/overview',
      },
      {
        title: 'Improving Factuality and Reasoning in Language Models through Multiagent Debate',
        source: 'Du et al., 2023',
        url: 'https://arxiv.org/abs/2305.14325',
      },
      {
        title: 'Building effective agents',
        source: 'Anthropic Engineering',
        url: 'https://www.anthropic.com/engineering/building-effective-agents',
      },
    ],
  },
  {
    id: 9,
    slug: 'harness-architecture',
    title: 'Harness 架构',
    subtitle: '给智能体一副外骨骼',
    lead: '模型提供智能，Harness 提供边界。它把一次性的模型调用，变成可治理、可恢复、可观测、可扩展的工程系统。',
    minutes: 70,
    difficulty: '高阶',
    part: 'harness',
    objectives: [
      '画出 Harness 的分层结构，并跟随一次完整 Turn 的流转',
      '设计上下文分层、压缩与卸载策略',
      '实现默认拒绝的权限规则引擎：路径规范化、通配、deny > ask > allow',
      '理解沙箱、钩子、技能、子智能体与可观测性各自的职责',
    ],
    takeaways: [
      '模型像 CPU，Harness 像整台计算机：循环、内存、外设、权限与调度缺一不可。',
      '上下文压缩要保锚点：系统规则、原始任务、关键决定、未决问题与最近观察。',
      '安全边界必须是确定性的：路径规范化、默认拒绝、拒绝优先、写操作确认、沙箱执行。',
      '子智能体是上下文隔离工具：给它一份 brief，只收回结构化结论。',
      '可观测性不是加分项：trace、审计日志与回放是 Harness 的调试器。',
    ],
    references: [
      {
        title: 'Claude Agent SDK — Overview',
        source: 'Claude Docs',
        url: 'https://docs.claude.com/en/api/agent-sdk/overview',
      },
      {
        title: 'Model Context Protocol — Introduction',
        source: 'modelcontextprotocol.io',
        url: 'https://modelcontextprotocol.io/docs/getting-started/intro',
      },
      {
        title: 'Guardrails',
        source: 'OpenAI Agents SDK',
        url: 'https://openai.github.io/openai-agents-python/guardrails/',
      },
      {
        title: 'OWASP Top 10 for LLM Applications',
        source: 'OWASP GenAI Security Project',
        url: 'https://genai.owasp.org/llm-top-10/',
      },
    ],
  },
  {
    id: 10,
    slug: 'production-agents',
    title: '生产级 Agent',
    subtitle: '评测、发布与综合实战',
    lead: '最后一章把前面九章装进一个可上线的系统：选对场景、设好门禁、控制成本与风险，再决定是否发布。',
    minutes: 55,
    difficulty: '高阶',
    part: 'harness',
    objectives: [
      '说清 Demo 与生产系统之间的可靠性、成本、安全与体验差距',
      '设计离线评测、灰度发布、线上护栏与回滚流程',
      '实现发布门禁：区分阻断项与警告项，并处理阈值边界',
      '独立设计一个带人工审批的多智能体研究报告助手',
    ],
    takeaways: [
      '上线的依据不是演示效果，而是分切片、可复现的评测结果。',
      '安全与核心质量指标一票否决；延迟与成本可以分层设目标值与硬上限。',
      '成本、延迟与体验是同一个设计问题：路由、缓存、并行、流式与优雅降级。',
      '从最小可用架构开始，用真实 trace 驱动下一轮迭代。',
    ],
    references: [
      {
        title: 'OWASP Top 10 for LLM Applications',
        source: 'OWASP GenAI Security Project',
        url: 'https://genai.owasp.org/llm-top-10/',
      },
      {
        title: 'Evaluation guides',
        source: 'OpenAI Docs',
        url: 'https://platform.openai.com/docs/guides/evals',
      },
      {
        title: 'AI Risk Management Framework',
        source: 'NIST',
        url: 'https://www.nist.gov/itl/ai-risk-management-framework',
      },
      {
        title: 'Building effective agents',
        source: 'Anthropic Engineering',
        url: 'https://www.anthropic.com/engineering/building-effective-agents',
      },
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
