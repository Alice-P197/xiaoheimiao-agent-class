export type LabDifficulty = '基础' | '进阶' | '挑战';

export interface LabMeta {
  id: string;
  chapterId: number;
  order: string;
  title: string;
  difficulty: LabDifficulty;
  minutes: number;
  brief: string;
  goals: string[];
  hints: string[];
  starter: string;
  solution: string;
  tests: string;
}

const starterModules = import.meta.glob('../labs/*/starter.js', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const solutionModules = import.meta.glob('../labs/*/solution.js', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const testsModules = import.meta.glob('../labs/*/tests.js', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function byLabId(modules: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [filePath, content] of Object.entries(modules)) {
    const parts = filePath.split('/');
    const id = parts[parts.length - 2];
    if (id) out[id] = content;
  }
  return out;
}

const starters = byLabId(starterModules);
const solutions = byLabId(solutionModules);
const tests = byLabId(testsModules);

type LabSeed = Omit<LabMeta, 'starter' | 'solution' | 'tests'>;

const seeds: LabSeed[] = [
  {
    id: 'lab-01',
    chapterId: 1,
    order: '01',
    title: '让 Agent 跑完第一圈',
    difficulty: '基础',
    minutes: 10,
    brief:
      '补全一个最小 Agent 循环：只要模型返回 toolCalls，就执行工具并把观察结果写回消息列表；模型给出最终回答时立刻停止。工具不存在或达到 maxTurns 时，也要返回明确的结果。',
    goals: [
      '理解 assistant → tool → assistant 的消息流转',
      '把工具结果序列化为观察消息',
      '用 stopped 字段区分 final 与 max_turns',
    ],
    hints: [
      '判断停止：if (!res.toolCalls || res.toolCalls.length === 0) return ...',
      '工具字典是 tools[call.name]；执行前先判断它是否存在。',
      '观察消息的 role 是 "tool"，content 用 JSON.stringify(result)。',
    ],
  },
  {
    id: 'lab-02',
    chapterId: 2,
    order: '02',
    title: '决策解析器',
    difficulty: '基础',
    minutes: 8,
    brief:
      '模型输出的是文本，不是可信对象。实现 parseDecision(text)：兼容纯 JSON 和 Markdown 代码围栏，校验 action 白名单与 args 类型；任何异常都返回 escalate 决策，不要抛出异常。',
    goals: [
      '清洗 Markdown 代码围栏',
      '用白名单约束模型可选动作',
      '把解析失败统一降级为转人工',
    ],
    hints: [
      '先 String(text ?? "").trim()，再用两个正则去掉首尾围栏。',
      'JSON.parse 放进 try/catch，失败时返回带 reason 的 escalate 对象。',
      'args 为 undefined 时补 {}；null、数组都不是合法的 args。',
    ],
  },
  {
    id: 'lab-03',
    chapterId: 3,
    order: '03',
    title: '工具分发器',
    difficulty: '进阶',
    minutes: 12,
    brief:
      '模型给出的工具调用只是提议。实现 validateArgs 与 dispatchTool：检查必填字段和参数类型，校验失败时不执行工具；未知工具与工具异常都转成 { ok: false, error }。',
    goals: [
      '按 schema 校验参数',
      '把未知工具、校验失败、执行异常统一为结果对象',
      '保证失败路径不会产生副作用',
    ],
    hints: [
      '先查 registry[call.name]，再校验参数，最后才 await tool.execute(...)。',
      '类型判断时注意：typeof null === "object"，数组也不是普通对象。',
      '用 try/catch 包住 execute，把 err.message 作为 error 返回。',
    ],
  },
  {
    id: 'lab-04',
    chapterId: 4,
    order: '04',
    title: '带护栏的循环',
    difficulty: '进阶',
    minutes: 15,
    brief:
      '给循环加上三条护栏：重复调用检测、最大轮数、工具异常隔离。同一个工具用完全相同的参数再次被调用时，立即以 stopped: "stuck" 结束，并且不要重复执行它。',
    goals: [
      '用 name + 参数签名识别无进展循环',
      '记录可审计的 trace',
      '把未知工具与抛错工具转成错误观察，让模型有机会降级处理',
    ],
    hints: [
      '签名可以写成 call.name + ":" + JSON.stringify(args)，放进 Set。',
      '检测到重复要立即 return，不再执行工具，也不写入新 trace。',
      '成功时观察对象是 { ok: true, data }，trace 里同时记录 ok 与 result。',
    ],
  },
  {
    id: 'lab-05',
    chapterId: 5,
    order: '05',
    title: '带引用的检索回答',
    difficulty: '进阶',
    minutes: 12,
    brief:
      '不接向量库，先用词项重叠理解 RAG 的核心：给片段打分、按阈值过滤、取 Top-K，并且在没有足够依据时明确拒答。回答必须附带引用，而不是把检索结果直接拼接给用户。',
    goals: [
      '实现最基础的检索打分',
      '用 minScore 与 topK 控制证据质量',
      '用“资料中没有足够依据”替代猜测',
    ],
    hints: [
      '把 chunk.title 和 chunk.text 拼在一起再分词，转成 Set 去重。',
      'hits / queryTokens.length；queryTokens 为空时直接返回 0。',
      '过滤在排序之前；没有片段通过阈值就返回固定的拒答对象。',
    ],
  },
  {
    id: 'lab-06',
    chapterId: 6,
    order: '06',
    title: '轨迹评测器',
    difficulty: '进阶',
    minutes: 10,
    brief:
      '把“感觉还行”变成可比较的分数。实现 evaluateRun(run, spec)：检查必用工具、禁用工具、轮数上限与回答关键词；每项检查都有明确失败信息，score 为通过项占比。',
    goals: [
      '把轨迹约束表达为可执行检查',
      '输出可读的失败原因而不是只有分数',
      '处理规则集为空的边界情况',
    ],
    hints: [
      '先写一个 record(ok, message) 辅助函数，统一维护 total / passed / failures。',
      '工具出现与否用 Set 判断；mustInclude 用 answer.includes(keyword)。',
      'total 为 0 时直接让 score 为 1，避免除以零。',
    ],
  },
  {
    id: 'lab-07',
    chapterId: 7,
    order: '07',
    title: '监督者—工作者编排',
    difficulty: '进阶',
    minutes: 15,
    brief:
      '实现一个最小的 orchestrator：Supervisor 先产出 JSON 分工计划，运行时过滤掉不存在的 Worker 并按 maxWorkers 截断，用 Promise.all 并行执行，再把发现交回 Supervisor 汇总。',
    goals: [
      '解析监督者的结构化计划',
      '隔离 Worker 的输入上下文',
      '用 Promise.all 并行分派并按原顺序汇总',
    ],
    hints: [
      '解析计划前先清洗 ```json 围栏；解析失败时把 assignments 当作空数组。',
      '先过滤不存在的 worker 并记入 skipped，再截取前 maxWorkers 个。',
      'findings 由 selected.map(async (item) => { ... }) 配合 Promise.all 生成，自然保持顺序。',
    ],
  },
  {
    id: 'lab-08',
    chapterId: 8,
    order: '08',
    title: '生成—评审—修订环',
    difficulty: '进阶',
    minutes: 12,
    brief:
      '用代码实现一个带条件边与最大迭代次数的质量环：每轮先产出草稿，再由评审返回 { score, passed, issues }；不通过就把问题带进下一轮修订。passed 为真且 score 达到 passingScore 才算通过。',
    goals: [
      '把评审结果解析为条件边依据',
      '把上一轮问题注入修订提示词',
      '用 maxRevisions 保证环一定结束',
    ],
    hints: [
      '第 round 轮的两个 turn 分别是 2*round-1（写/改）与 2*round（评审）。',
      '修订提示词里同时放上一版 draft 和 review.issues.join(...)。',
      '评审 JSON 解析失败时，构造一个未通过的 review，而不是让程序崩溃。',
    ],
  },
  {
    id: 'lab-09a',
    chapterId: 9,
    order: '09A',
    title: '权限规则引擎',
    difficulty: '挑战',
    minutes: 18,
    brief:
      'Harness 不能相信模型会“自觉遵守规则”。实现 authorize(call, policy)：先规范化路径，再把通配模式转成正则，匹配 tool 与 path，最后按 deny > ask > allow 裁决；没有规则命中时默认拒绝。',
    goals: [
      '用规范化阻断 ../ 与反斜杠绕过',
      '实现 * 与 ** 两种路径通配',
      '把默认拒绝与拒绝优先写成确定性代码',
    ],
    hints: [
      '规范化可以按 / 切段：跳过空段与 "."，".." 弹出一段。',
      'glob 逐段处理：** 单独成段时转成 (?:.*/)?（最后一段转 .*），普通段里的 * 转 [^/]*。',
      '先把命中的 effect 放进 Set，再依次判断 deny、ask、allow。',
    ],
  },
  {
    id: 'lab-09b',
    chapterId: 9,
    order: '09B',
    title: '上下文压缩器',
    difficulty: '挑战',
    minutes: 15,
    brief:
      '长会话逼近上下文上限时，Harness 需要压缩历史而不丢任务锚点。实现 compactContext：保留 system 消息与第一条 user 任务锚点，把中间旧消息压成一条结构化摘要，在字符预算内保留尽量新的消息。',
    goals: [
      '区分固定锚点、旧历史与最近消息',
      '生成确定性的历史摘要',
      '在预算内优先丢弃最旧的 recent，再截短摘要',
    ],
    hints: [
      '先按 role 把 systems 与其余对话分开，再在对话里找第一条 user。',
      'tail 是锚点之后的消息；tail 的末尾 min(keepRecent, tail.length) 条是 recent，其余是 older。',
      '每轮用 countChars(build()) 判断是否超预算；截短摘要时给 fixed + recent 留足空间。',
    ],
  },
  {
    id: 'lab-10',
    chapterId: 10,
    order: '10',
    title: '发布门禁',
    difficulty: '进阶',
    minutes: 10,
    brief:
      '把评测报告变成可执行的上线决策。实现 releaseGate(report, thresholds)：样本量、通过率、有据率、安全违规、工具错误率、成本与延迟分别检查；安全与核心指标是硬门禁，延迟可以在目标值与硬上限之间降级为警告。',
    goals: [
      '区分阻断项与警告项',
      '把阈值边界写成明确的比较方向',
      '让每条阻断信息都带上指标名，便于定位',
    ],
    hints: [
      '先写 block(condition, message)，把阻断判断集中起来。',
      '延迟硬上限是 thresholds.hardP95LatencyMs ?? thresholds.maxP95LatencyMs。',
      '只有超过硬上限才阻断；在目标值与硬上限之间只记一条 warning。',
    ],
  },
];

export const LABS: LabMeta[] = seeds.map((seed) => ({
  ...seed,
  starter: starters[seed.id] ?? '// starter missing\n',
  solution: solutions[seed.id] ?? '// solution missing\n',
  tests: tests[seed.id] ?? '',
}));

export const LAB_BY_ID: Record<string, LabMeta> = Object.fromEntries(LABS.map((lab) => [lab.id, lab]));

export function labsForChapter(chapterId: number): LabMeta[] {
  return LABS.filter((lab) => lab.chapterId === chapterId);
}
