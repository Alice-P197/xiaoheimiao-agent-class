import { LAB_GUIDES, type LabGuide } from './labGuides';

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
  guide: LabGuide;
  starter: string;
  solution: string;
  tests: string;
}

function splitLabSource(raw: string): { starter: string; solution: string; tests: string } {
  const text = raw.replace(/\r\n?/g, '\n');
  const parts: Record<string, string[]> = {};
  let current: string | null = null;
  for (const line of text.split('\n')) {
    const match = line.match(/^\/\/ @(starter|solution|tests)\s*$/);
    if (match) {
      current = match[1];
      parts[current] = [];
    } else if (current) {
      parts[current].push(line);
    }
  }
  const join = (key: string) => (parts[key] ?? []).join('\n').trim() + '\n';
  return { starter: join('starter'), solution: join('solution'), tests: join('tests') };
}

const labModules = import.meta.glob('../labs/*.js', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const sources: Record<string, { starter: string; solution: string; tests: string }> = {};
for (const [filePath, raw] of Object.entries(labModules)) {
  const id = filePath.split('/').pop()?.replace(/\.js$/, '');
  if (id) sources[id] = splitLabSource(raw);
}

type LabSeed = Omit<LabMeta, 'starter' | 'solution' | 'tests' | 'order' | 'guide'>;

const seeds: LabSeed[] = [
  // ---------- 第 1 章 大模型如何工作 ----------
  {
    id: 'context-budget',
    chapterId: 1,
    title: '上下文预算分配器',
    difficulty: '基础',
    minutes: 10,
    brief: '实现 estimateTokens 配套的 fitContext：保留 system 与最后一条 user 锚点，再从新到旧把其余消息装进 token 预算，返回保留消息、用量与被丢弃数量。',
    goals: ['理解上下文窗口是有限预算', '区分必须保留的锚点与可裁剪的历史'],
    hints: ['先把所有 system 与最后一条 user 放进 keep 集合，计算 used。', '从消息末尾向前遍历非锚点消息，装得下就保留，输出时按原始顺序过滤。'],
  },
  {
    id: 'sampler',
    chapterId: 1,
    title: '采样策略模拟器',
    difficulty: '基础',
    minutes: 12,
    brief: '实现 sampleToken：支持 temperature、top-k、top-p 与按随机数 r 的确定性采样，返回选中的 token、归一化概率与候选分布。',
    goals: ['理解 softmax、温度与截断采样的作用', '能手工实现 top-p 最小前缀与概率归一化'],
    hints: ['temperature <= 0 直接取 logit 最大者。', '先除以温度并做数值稳定 softmax（减去最大值），再排序、截断、归一化。'],
  },
  // ---------- 第 2 章 提示词与结构化输出 ----------
  {
    id: 'chat-template',
    chapterId: 2,
    title: '聊天模板拼装器',
    difficulty: '基础',
    minutes: 10,
    brief: '把消息数组渲染成 ChatML 风格文本：处理 system 注入、tools 块、assistant 的 toolCalls 与 tool 消息格式。',
    goals: ['理解模型看到的是模板化的文本序列', '掌握工具调用在消息协议中的编码方式'],
    hints: ['每条消息都是 <|im_start|>role\\nbody<|im_end|>\\n。', 'tools 块只在第一个 system 之后插入一次；assistant 的 toolCalls 每行一个 <tool_call>。'],
  },
  {
    id: 'parse-decision',
    chapterId: 2,
    title: '决策解析器',
    difficulty: '基础',
    minutes: 8,
    brief: '模型输出的是文本，不是可信对象。实现 parseDecision：兼容纯 JSON 与 Markdown 代码围栏，校验 action 白名单与 args 类型；任何异常都返回 escalate，不抛错。',
    goals: ['清洗代码围栏并解析 JSON', '用白名单与类型校验约束模型动作', '把解析失败统一降级为转人工'],
    hints: ['先 String(text ?? "").trim()，再用正则去掉首尾围栏。', 'args 为 undefined 时补 {}；null 与数组都不是合法 args。'],
  },
  // ---------- 第 3 章 模型 API 工程 ----------
  {
    id: 'sse-parser',
    chapterId: 3,
    title: 'SSE 流式解析器',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现增量 SSE 解析器：事件可被任意切分到多个 chunk，支持多行 data、event 字段、注释行与 CRLF，flush 时输出残留块。',
    goals: ['理解流式响应的分帧与缓冲', '处理半包、粘包与多行字段'],
    hints: ['缓冲区按空行（\\n\\n 或 \\r\\n\\r\\n）切分事件块。', '先移除 once 或先处理完整块；flush 时把剩余非空缓冲按单块解析。'],
  },
  {
    id: 'retry-policy',
    chapterId: 3,
    title: '重试与退避策略',
    difficulty: '基础',
    minutes: 10,
    brief: '实现 planRetry：根据状态码或 retryable 标志判断能否重试，处理最大尝试次数、指数退避 + equal jitter 以及 Retry-After。',
    goals: ['区分可重试与不可重试错误', '掌握指数退避、抖动与上限裁剪'],
    hints: ['有 status 看 retryableStatuses，没有 status 看 error.retryable === true。', 'raw = min(maxDelayMs, base * 2^(attempt-1))，delay = round(raw/2 + random*raw/2)。'],
  },
  {
    id: 'token-cost',
    chapterId: 3,
    title: 'Token 成本与预算计算',
    difficulty: '基础',
    minutes: 8,
    brief: '实现 calcCost 与 summarizeUsage：区分普通输入、缓存命中输入与输出单价，并汇总多条请求的成本与均值。',
    goals: ['理解缓存 token 的计费方式', '能对调用记录做成本聚合'],
    hints: ['cached 先裁剪到 [0, inputTokens]；缓存价缺省时继承 input 价。', '成本单位是美元 / 百万 token，记得除以 1e6。'],
  },
  // ---------- 第 4 章 函数调用与工具协议 ----------
  {
    id: 'tool-dispatch',
    chapterId: 4,
    title: '工具分发器',
    difficulty: '进阶',
    minutes: 12,
    brief: '模型给出的工具调用只是提议。实现 validateArgs 与 dispatchTool：校验必填字段与类型，失败时不执行工具；未知工具与异常都转成 { ok: false, error }。',
    goals: ['按 schema 校验参数', '把未知工具、校验失败与执行异常统一为结果对象', '保证失败路径不产生副作用'],
    hints: ['先查 registry[call.name]，再校验参数，最后才 await tool.execute。', '类型判断注意 typeof null === "object"，数组也不是普通对象。'],
  },
  {
    id: 'tool-batch',
    chapterId: 4,
    title: '并行工具批处理',
    difficulty: '进阶',
    minutes: 10,
    brief: '一次回复可能包含多个工具调用。实现 runToolBatch：并发执行、与 toolCallId 一一配对、单个失败不影响其他调用。',
    goals: ['理解并行工具调用的结果配对', '隔离未知工具与执行异常'],
    hints: ['用 Promise.all 包住 calls.map(async ...)，自然保持输出顺序。', '每个分支都返回规范化对象，不要 throw 到外层。'],
  },
  {
    id: 'schema-validate',
    chapterId: 4,
    title: 'JSON Schema 子集校验器',
    difficulty: '挑战',
    minutes: 18,
    brief: '实现递归的 validateSchema：支持 type（含联合类型）、required、properties、additionalProperties: false、enum、minimum/maximum、minLength 与 items，并输出带路径的错误。',
    goals: ['掌握工具参数校验的常见规则', '能写出递归 + 路径追踪的校验器'],
    hints: ['核心是 check(value, schema, path)，根路径为 $，对象子路径用 .key，数组用 [i]。', '类型不符时直接 return，避免后续规则产生噪音；additionalProperties 只检查对象。'],
  },
  // ---------- 第 5 章 单智能体循环 ----------
  {
    id: 'loop-minimal',
    chapterId: 5,
    title: '让 Agent 跑完第一圈',
    difficulty: '基础',
    minutes: 10,
    brief: '补全一个最小 Agent 循环：模型返回 toolCalls 就执行工具并把观察写回消息列表；模型给出最终回答时立刻停止。',
    goals: ['理解 assistant → tool → assistant 的消息流转', '把工具结果序列化为观察消息', '用 stopped 字段区分 final 与 max_turns'],
    hints: ['判断停止：if (!res.toolCalls || res.toolCalls.length === 0) return ...', '观察消息 role 是 "tool"，content 用 JSON.stringify(result)。'],
  },
  {
    id: 'react-parser',
    chapterId: 5,
    title: 'ReAct 文本轨迹解析器',
    difficulty: '进阶',
    minutes: 12,
    brief: '从经典 Thought / Action / Action Input / Final Answer 文本中提取结构化步骤；Action Input 能解析为 JSON 就保留对象，否则保留字符串。',
    goals: ['理解函数调用出现之前的 ReAct 文本协议', '掌握按行解析与容错'],
    hints: ['Action Input 用 try { JSON.parse } catch 保留原始字符串。', '遇到 Final Answer 后把后续非空行拼成最终回答并结束。'],
  },
  {
    id: 'loop-guard',
    chapterId: 5,
    title: '带护栏的循环',
    difficulty: '进阶',
    minutes: 15,
    brief: '给循环加上三条护栏：重复调用检测、最大轮数、工具异常隔离。相同工具与完全相同的参数再次出现时，立即以 stopped: "stuck" 结束，且不重复执行。',
    goals: ['用 name + 参数签名识别无进展循环', '记录可审计的 trace', '让坏工具转成错误观察而不是拖垮循环'],
    hints: ['签名写成 call.name + ":" + JSON.stringify(args)，放进 Set。', '检测到重复立即 return；成功观察是 { ok: true, data }。'],
  },
  // ---------- 第 6 章 上下文工程与记忆 ----------
  {
    id: 'context-assemble',
    chapterId: 6,
    title: '上下文组装器',
    difficulty: '进阶',
    minutes: 12,
    brief: '按优先级把证据、记忆与历史装进字符预算：system/task 固定保留，证据按分数降序整条装入，历史从最新往旧装并保持时间顺序。',
    goals: ['理解上下文组装的优先级与省略策略', '避免修改入参并准确统计 omitted'],
    hints: ['证据先 map 带原索引再按 score 降序排序，同分保持原顺序。', '历史从末尾向前尝试，用布尔数组记录后按原顺序 filter。'],
  },
  {
    id: 'memory-summary',
    chapterId: 6,
    title: '会话记忆摘要器',
    difficulty: '进阶',
    minutes: 12,
    brief: '把消息列表压成结构化记忆：目标、工具事实、决定句、开放问题与最后动作，为长会话压缩与跨轮续接打基础。',
    goals: ['区分事实、决定与待确认问题', '实现确定性的句级抽取与去重'],
    hints: ['切句时保留句末标点，再单独 stripEnd 判断问句。', '记得过滤 system 消息，工具事实摘要超过 60 字加省略号。'],
  },
  // ---------- 第 7 章 工具工程与执行安全 ----------
  {
    id: 'idempotent-executor',
    chapterId: 7,
    title: '幂等执行器',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 createIdempotentExecutor：相同 key 的成功结果被缓存；并发相同 key 共享同一 Promise；失败不缓存并可重试。',
    goals: ['理解写入型工具的幂等保护', '处理并发去重与失败清理'],
    hints: ['Map 里存的是 Promise 而不是结果，这样并发调用自然共享一次执行。', '在 Promise 的 catch 里 delete(key) 后再 throw，成功路径无需额外处理。'],
  },
  {
    id: 'concurrency-map',
    chapterId: 7,
    title: '并发限流调度器',
    difficulty: '进阶',
    minutes: 14,
    brief: '实现 mapWithConcurrency：最多 limit 个 worker 并发执行，结果按输入顺序返回；任意 worker 失败则 fail-fast 且不再启动新任务。',
    goals: ['掌握并发池与顺序保持', '实现 fail-fast 语义'],
    hints: ['开 width 条 lane，每条 lane 用共享的 next 指针领取下标。', '用 failed 标志位让其他 lane 在失败后停止领取新任务。'],
  },
  {
    id: 'clip-tool-result',
    chapterId: 7,
    title: '工具结果裁剪器',
    difficulty: '基础',
    minutes: 8,
    brief: '长工具输出会挤爆上下文。实现 clipToolResult：按 Unicode 码点保留头部与尾部，并用带截断字符数的标记连接。',
    goals: ['理解观察结果裁剪对上下文预算的意义', '正确处理 emoji 等多码元字符'],
    hints: ['先 Array.from(text) 再按数量切片，避免切开代理对。', 'headCount = floor(maxChars * headRatio)，tailCount = maxChars - headCount。'],
  },
  // ---------- 第 8 章 记忆与 RAG ----------
  {
    id: 'chunker',
    chapterId: 8,
    title: '滑动窗口文本切块器',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 chunkText：按 size 与 overlap 滑动切块，尽量在半块之后的最近句子边界结束，并输出原文下标。',
    goals: ['理解切块对检索召回的影响', '掌握边界回退与重叠窗口'],
    hints: ['边界只在 [pos + ceil(size/2), end - 1] 内从后往前找。', '下一位置是 max(end - overlap, pos + 1)，end >= text.length 时结束。'],
  },
  {
    id: 'rag-answer',
    chapterId: 8,
    title: '带引用的检索回答',
    difficulty: '进阶',
    minutes: 12,
    brief: '不接向量库，先用词项重叠理解 RAG 的核心：给片段打分、按阈值过滤、取 Top-K，没有足够依据时明确拒答，回答附带引用。',
    goals: ['实现最基础的检索打分', '用 minScore 与 topK 控制证据质量', '用“资料中没有足够依据”替代猜测'],
    hints: ['把 chunk.title 与 chunk.text 拼在一起分词后转 Set。', '过滤在排序之前；没有片段通过阈值就返回固定拒答对象。'],
  },
  {
    id: 'citation-check',
    chapterId: 8,
    title: '引用支撑核查器',
    difficulty: '进阶',
    minutes: 12,
    brief: '检查回答中每个 [编号] 是否存在于证据中，并用词项重叠判断证据是否真的支撑该句；不存在的引用与弱支撑都要报告。',
    goals: ['理解“有引用”不等于“引用支撑结论”', '实现句级切分与引用抽取'],
    hints: ['按句切分保留句末标点，用 matchAll(/\\[([\\w-]+)\\]/g) 抽编号。', '核查前先去掉引用标记再做词项重叠计算。'],
  },
  // ---------- 第 9 章 规划、反思与评测 ----------
  {
    id: 'plan-dag',
    chapterId: 9,
    title: '计划 DAG 校验与拓扑排序',
    difficulty: '进阶',
    minutes: 12,
    brief: '校验步骤计划：发现重复 ID、缺失依赖与循环依赖；合法时用 Kahn 算法给出保持输入顺序的拓扑序。',
    goals: ['掌握计划依赖图的合法性检查', '实现稳定顺序的拓扑排序'],
    hints: ['先建 byId、入度表与 dependents 邻接表，校验错误后直接返回。', '就绪集合每次按原始索引排序再取第一个，即可保持输入顺序。'],
  },
  {
    id: 'trajectory-eval',
    chapterId: 9,
    title: '轨迹评测器',
    difficulty: '进阶',
    minutes: 10,
    brief: '把“感觉还行”变成分数。实现 evaluateRun：检查必用工具、禁用工具、轮数上限与回答关键词，每项失败都有具体原因。',
    goals: ['把轨迹约束表达为可执行检查', '输出可读的失败原因而不是只有分数'],
    hints: ['先写 record(ok, message) 统一维护 total / passed / failures。', '工具出现与否用 Set 判断；total 为 0 时 score 为 1。'],
  },
  {
    id: 'pass-at-k',
    chapterId: 9,
    title: 'Pass@k 估计与评测汇总',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现无偏估计 passAtK(n, c, k) = 1 - C(n-c,k)/C(n,k)，以及 summarizeEval 对多任务的通过率、pass@k、延迟与成本汇总。',
    goals: ['理解大厂面试常考的 pass@k 公式', '处理边界条件与参数校验'],
    hints: ['n - c < k 时直接返回 1；否则用 k 次连乘 (n-c-i)/(n-i) 求比值，避免大组合数溢出。', '参数校验要覆盖非整数、c 越界与 k 越界。'],
  },
  // ---------- 第 10 章 多智能体协作基础 ----------
  {
    id: 'orchestrator',
    chapterId: 10,
    title: '监督者—工作者编排',
    difficulty: '进阶',
    minutes: 15,
    brief: 'Supervisor 先产出 JSON 分工计划，运行时过滤不存在的 Worker 并按 maxWorkers 截断，Promise.all 并行执行后交回 Supervisor 汇总。',
    goals: ['解析监督者的结构化计划', '隔离 Worker 输入并用 Promise.all 并行分派'],
    hints: ['先过滤不存在的 worker 记入 skipped，再截取前 maxWorkers 个。', 'findings 用 selected.map(async ...) + Promise.all 生成，顺序自然一致。'],
  },
  {
    id: 'handoff-router',
    chapterId: 10,
    title: '交接路由与乒乓检测',
    difficulty: '进阶',
    minutes: 12,
    brief: '按 handoffTo 在智能体之间转移任务，检测交回自己或 A→B→A 的乒乓循环、超过 maxHops 与未知目标。',
    goals: ['理解交接协议与循环检测', '实现有上限的转移状态机'],
    hints: ['path 存已经处理过任务的智能体；handoffTo 已在 path 中就返回 loop。', '每次追加 current 后 path.length 即为 hop，达到 maxHops 后不能再交接。'],
  },
  {
    id: 'merge-evidence',
    chapterId: 10,
    title: '证据表合并与冲突检测',
    difficulty: '进阶',
    minutes: 12,
    brief: '合并多个 Worker 的证据：按规范化 URL + 指标 + 值去重，同一指标出现多个不同数值时记录冲突并保留每个值的首次来源。',
    goals: ['理解多智能体结果汇总的去重与冲突处理', '写出确定性的分组聚合'],
    hints: ['URL 规范化：trim → 小写 → 去掉末尾所有斜杠。', '冲突只在 evidence 去重之后统计，每个数值只留首次出现的那条。'],
  },
  // ---------- 第 11 章 状态图编排 ----------
  {
    id: 'review-loop',
    chapterId: 11,
    title: '生成—评审—修订环',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现带条件边与最大迭代次数的质量环：每轮先生成/修订，再由评审返回 { score, passed, issues }；passed 为真且分数达到 passingScore 才通过。',
    goals: ['把评审结果解析为条件边依据', '把上一轮问题注入修订提示词', '用 maxRevisions 保证环一定结束'],
    hints: ['第 round 轮的两个 turn 分别是 2*round-1（写/改）与 2*round（评审）。', '评审 JSON 解析失败时构造未通过的 review，而不是让程序崩溃。'],
  },
  {
    id: 'graph-runner',
    chapterId: 11,
    title: '状态图执行器',
    difficulty: '挑战',
    minutes: 15,
    brief: '实现 runGraph：按 start 与 edges 依次执行节点并浅合并状态，支持函数形式的条件边，达到 maxSteps 时返回 max_steps。',
    goals: ['理解状态图执行循环', '掌握条件边与最大步数保护'],
    hints: ['节点返回 undefined 视为 {}；edge 可以是字符串或接收 state 的函数。', 'next === "END" 先返回 done；否则若 steps >= maxSteps 返回 max_steps。'],
  },
  {
    id: 'checkpoint-resume',
    chapterId: 11,
    title: '检查点与断点恢复',
    difficulty: '挑战',
    minutes: 15,
    brief: '实现 runResumable：每个节点成功后推进检查点，节点失败时返回指向失败节点的检查点；再次传入检查点续跑时不重复执行已完成节点。',
    goals: ['理解检查点、恢复与幂等节点', '掌握失败回退到当前节点的语义'],
    hints: ['失败时返回的 checkpoint.next 必须还是 current，state/path 只含已成功节点。', '不要修改传入的 checkpoint 对象，开始时就克隆 state 与 path。'],
  },
  // ---------- 第 12 章 互操作协议 ----------
  {
    id: 'mcp-router',
    chapterId: 12,
    title: 'MCP JSON-RPC 路由处理器',
    difficulty: '进阶',
    minutes: 15,
    brief: '实现简化版 MCP 服务端路由：initialize、tools/list、tools/call、resources/list、resources/read，以及标准错误码与通知处理。',
    goals: ['理解 MCP 的 JSON-RPC 消息格式', '掌握工具调用结果的 content 包装与 isError 语义'],
    hints: ['没有 id 字段的消息是通知，返回 null；非法请求用 -32600，未知方法用 -32601，未知工具/资源用 -32602。', 'handler 抛错时返回 result.isError = true，而不是 JSON-RPC error。'],
  },
  {
    id: 'tool-registry',
    chapterId: 12,
    title: '多服务器工具注册与命名冲突',
    difficulty: '进阶',
    minutes: 10,
    brief: '把多个 MCP 服务器的工具注册成带命名空间的注册表（server__tool），校验服务器名与工具重名，并统计跨服务器共享的原始工具名。',
    goals: ['理解 MCP 工具命名空间约定', '实现注册表校验与共享名统计'],
    hints: ['用 Map<toolName, Set<serverName>> 统计共享名，再过滤 size > 1 并排序。', '服务器名重复与同一服务器内工具重名都要立即抛错。'],
  },
  // ---------- 第 13 章 多智能体治理 ----------
  {
    id: 'budget-guard',
    chapterId: 13,
    title: '预算与截止时间守卫',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 createBudgetGuard：统一累计 token、费用与工具调用次数，检查墙钟截止时间，并按固定顺序返回超限原因与剩余额度快照。',
    goals: ['理解多智能体的成本与截止时间治理', '掌握可注入时钟的确定性测试'],
    hints: ['start 在创建时记录，截止判断为 now() - start >= deadlineMs。', 'charge 中负数与 NaN 按 0 处理；remaining 允许为负。'],
  },
  {
    id: 'vote-consensus',
    chapterId: 13,
    title: '投票与共识聚合',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 aggregateVotes：按置信度加权汇总多个智能体的选择，处理最低票数、法定比例、权重为 0 与确定性排序。',
    goals: ['理解多智能体投票与加权共识', '实现确定性的分组排序与边界'],
    hints: ['权重缺省为 1；NaN 按 0、负数夹到 0。', '排序规则：weight 降序 → count 降序 → choice 字典序升序。'],
  },
  {
    id: 'record-replay',
    chapterId: 13,
    title: '录制与回放器',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 createRecorder 与 createReplay：把模型/工具调用按稳定序列化的参数录成 cassette，离线回放时无需访问真实服务。',
    goals: ['理解录制回放对确定性评测的价值', '实现递归键排序的稳定序列化'],
    hints: ['stableStringify：数组保持顺序，普通对象按 key 排序后递归。', 'key = name + "::" + stableStringify(args ?? {})；cassette 返回深拷贝。'],
  },
  // ---------- 第 14 章 Harness 总览与运行时循环 ----------
  {
    id: 'turn-machine',
    chapterId: 14,
    title: 'Turn 生命周期状态机',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现不可变 reducer transitionTurn：驱动 idle → thinking → 工具审批/执行 → 下一轮或完成，并支持取消、失败与重置。',
    goals: ['理解一次 Turn 的完整生命周期', '掌握不可变状态机与非法迁移处理'],
    hints: ['先处理 RESET、终态保护、CANCEL 与 ERROR，再按 phase 分发剩余事件。', '不合法迁移直接 return state 本身，不要复制对象。'],
  },
  {
    id: 'event-bus',
    chapterId: 14,
    title: '事件总线',
    difficulty: '进阶',
    minutes: 14,
    brief: '实现 createEventBus：on / once / 通配符 "*"、按顺序 await 监听器、异常隔离并上报 onError，emit 返回调用与失败计数。',
    goals: ['理解 Harness 事件流与钩子式扩展', '掌握 once 的提前移除与异常隔离'],
    hints: ['emit 前先把本次要执行的 once 监听器从列表移除，再逐个 await。', '每个 handler 单独 try/catch，异常不影响后续监听器。'],
  },
  {
    id: 'turn-guard',
    chapterId: 14,
    title: 'Turn 守卫',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 createTurnGuard：统计轮数、token、工具调用次数、重复签名与连续错误，按固定顺序给出是否继续的原因列表。',
    goals: ['把循环护栏封装成可复用组件', '理解“达到即停”与“严格超过才停”的区别'],
    hints: ['turns >= maxTurns 即停；tokens > maxTokens 才停。', 'observeTool 成功时把 errorStreak 清零，失败才累加。'],
  },
  // ---------- 第 15 章 上下文、权限、沙箱与钩子 ----------
  {
    id: 'context-compact',
    chapterId: 15,
    title: '上下文压缩器',
    difficulty: '挑战',
    minutes: 15,
    brief: '实现 compactContext：保留 system 与第一条 user 锚点，把中间旧消息压成一条结构化摘要，在字符预算内先丢较旧 recent，再截短摘要。',
    goals: ['区分固定锚点、旧历史与最近消息', '生成确定性的历史摘要', '在预算内做有优先级的裁剪'],
    hints: ['先按 role 分出 systems，再找第一条 user 作为锚点；tail 是锚点之后的消息。', '每轮用 countChars(build()) 判断预算，摘要截短前给 fixed + recent 留空间。'],
  },
  {
    id: 'permission-engine',
    chapterId: 15,
    title: '权限规则引擎',
    difficulty: '挑战',
    minutes: 18,
    brief: '实现 authorize(call, policy)：规范化路径、把 * 与 ** 通配转成正则、匹配 tool/path，按 deny > ask > allow 裁决，默认拒绝。',
    goals: ['用规范化阻断 ../ 与反斜杠绕过', '实现 * 与 ** 两种路径通配', '把默认拒绝与拒绝优先写成确定性代码'],
    hints: ['规范化按 / 切段：跳过空段与 "."，".." 弹出一段。', 'glob 逐段处理：** 单独成段转 (?:.*/)?（末段转 .*），普通段的 * 转 [^/]*。'],
  },
  {
    id: 'hooks-pipeline',
    chapterId: 15,
    title: 'Hooks 管线（PreToolUse）',
    difficulty: '挑战',
    minutes: 15,
    brief: '实现 runPreToolHooks：顺序执行钩子、合并裁决优先级 deny > ask > allow、支持改写 args、deny 短路，钩子抛错时 fail-closed。',
    goals: ['理解 Harness 钩子的拦截与改写能力', '掌握 fail-closed 与审计轨迹'],
    hints: ['当前 args 用浅拷贝传给每个钩子，返回 args 时替换为下一轮使用的参数。', '抛错的钩子按 deny 处理，reason 为 "hook_error: " + err.message。'],
  },
  // ---------- 第 16 章 扩展机制、可观测性与发布 ----------
  {
    id: 'subagent-contract',
    chapterId: 16,
    title: '子智能体 Brief 与结果契约',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 buildBrief 与 acceptResult：规范化 role/goal/scope/maxTurns/returnFields，验收返回字段是否完整、轮数是否超限、触及文件是否越界。',
    goals: ['理解子智能体的输入输出契约', '实现结构化的越界与缺字段检查'],
    hints: ['清理列表用 Set 去重再过滤空串；maxTurns 必须是 1~20 的整数。', 'scope 前缀匹配要么等于 scope，要么以 scope + "/" 开头；scope 为空不允许任何文件。'],
  },
  {
    id: 'trace-tree',
    chapterId: 16,
    title: '调用树与成本聚合',
    difficulty: '挑战',
    minutes: 15,
    brief: '把扁平 span 列表构造成调用树，聚合 token 与成本、收集错误节点，并找出根到叶耗时总和最大的路径。',
    goals: ['理解 Trace 树与 Span 父子关系', '实现树构建、聚合与最慢路径搜索'],
    hints: ['先为每个 span 创建带 children 的节点放进 Map，再按 parentId 挂载，找不到父节点就当根。', '最慢路径用 DFS 维护路径与累计耗时，只比较叶子节点；严格大于才替换。'],
  },
  {
    id: 'release-gate',
    chapterId: 16,
    title: '发布门禁',
    difficulty: '进阶',
    minutes: 10,
    brief: '把评测报告变成上线决策：样本量、通过率、有据率、安全违规、工具错误率、成本与延迟分别检查；延迟在目标值与硬上限之间只警告。',
    goals: ['区分阻断项与警告项', '把阈值边界写成明确的比较方向', '让每条阻断信息带上指标名'],
    hints: ['先写 block(condition, message)，集中阻断判断。', '延迟硬上限 = thresholds.hardP95LatencyMs ?? thresholds.maxP95LatencyMs。'],
  },
  // ---------- 第 17 章 客户端架构总览 ----------
  {
    id: 'session-reducer',
    chapterId: 17,
    title: '客户端会话 Reducer',
    difficulty: '进阶',
    minutes: 14,
    brief: '实现不可变 sessionReducer：驱动发送、流式 delta、工具审批、执行结果、取消、失败与重置的完整客户端状态流转。',
    goals: ['理解客户端会话状态机', '掌握不可变更新与非法动作忽略'],
    hints: ['先处理 RESET、进行中状态的 CANCEL/FAIL，再按 status 分发具体动作。', '不合法动作返回原 state 对象；合法迁移不要修改旧 state 的 messages。'],
  },
  {
    id: 'stream-buffer',
    chapterId: 17,
    title: '流式渲染缓冲器',
    difficulty: '基础',
    minutes: 8,
    brief: '实现 createStreamBuffer：按块数或字符数阈值自动合并刷新，手动 flush 返回拼接结果并触发 onFlush，空缓冲不触发回调。',
    goals: ['理解客户端批处理渲染的性能取舍', '掌握缓冲清空与回调语义'],
    hints: ['push 时同时累加块数与字符数，满足任一阈值就调用 flush 并返回 true。', 'flush 先保存合并串并清空状态，再调用 onFlush(combined)。'],
  },
  // ---------- 第 18 章 四大客户端设计对比 ----------
  {
    id: 'config-merge',
    chapterId: 18,
    title: '分层配置合并器',
    difficulty: '进阶',
    minutes: 14,
    brief: '实现 mergeConfig：低优先级到高优先级深合并配置；权限类数组取并集去重，其余数组整体替换，合并后 deny 从 allow 与 ask 中移除。',
    goals: ['理解客户端配置分层（global/project/session/cli）', '实现深合并与 deny 优先规则'],
    hints: ['集合型键：allow、ask、deny、writableRoots、PreToolUse、PostToolUse。', 'undefined 值跳过；合并全部层之后再统一做一次 deny 清理。'],
  },
  {
    id: 'manifest-validate',
    chapterId: 18,
    title: '插件清单校验器',
    difficulty: '进阶',
    minutes: 12,
    brief: '实现 validateManifest：校验名称、语义化版本、入口文件、权限字段白名单与类型、hooks 白名单、skills 与未知顶层字段。',
    goals: ['理解插件清单的权限声明模型', '实现规则密集的清单校验'],
    hints: ['name 正则：^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$；version 只接受三段数字。', 'permissions 中只允许 tools/filesystem/network/shell 四个键，未知权限字段也要报错。'],
  },
  {
    id: 'fuzzy-command',
    chapterId: 18,
    title: '命令面板模糊匹配',
    difficulty: '基础',
    minutes: 10,
    brief: '实现命令面板的模糊搜索：query 字符按顺序出现在 name 中才算匹配，连续匹配与分隔符后匹配加分；rankCommands 过滤并排序。',
    goals: ['理解客户端命令面板的交互实现', '实现确定性的打分与排序'],
    hints: ['逐字符 indexOf(ch, from) 贪心查找；相邻 +15，开头或分隔符后 +20，基础 +10。', '空 query 时全部 score 为 0，并按 name 字典序排序。'],
  },
  // ---------- 第 19 章 客户端工程实战 ----------
  {
    id: 'cli-args',
    chapterId: 19,
    title: 'CLI 参数解析器',
    difficulty: '进阶',
    minutes: 15,
    brief: '实现 parseArgs(argv, spec)：支持 --key=value、--key value、别名、布尔与数字类型、默认值、重复覆盖、-- 之后的透传，以及错误收集。',
    goals: ['理解 CLI 客户端的参数解析需求', '掌握类型校验与错误恢复'],
    hints: ['先按第一个 = 拆出 rawName 与 inlineValue，再决定是否读取下一个 token。', 'number 参数后面以 - 开头的 token 若可解析为数字，应作为值而非新 flag。'],
  },
  {
    id: 'line-diff',
    chapterId: 19,
    title: '行级 Diff 生成器',
    difficulty: '挑战',
    minutes: 18,
    brief: '用 LCS 动态规划实现 diffLines：生成 equal / remove / add 编辑脚本与统计信息，能分别还原旧文本与新文本。',
    goals: ['理解 LCS 与最短编辑脚本', '为大厂手写代码题做练习'],
    hints: ['从后往前填 dp[i][j]：相等取 dp[i+1][j+1]+1，否则取 max(dp[i+1][j], dp[i][j+1])。', '回溯时相等输出 equal；dp[i+1][j] >= dp[i][j+1] 优先 remove，否则 add。'],
  },
  {
    id: 'session-list',
    chapterId: 19,
    title: '会话列表：搜索、排序与分组',
    difficulty: '基础',
    minutes: 10,
    brief: '实现 filterAndSortSessions 与 groupSessions：按标题/项目搜索，置顶优先再按更新时间降序，并按今天、最近 7 天、更早分桶。',
    goals: ['实现客户端侧边栏的数据处理', '掌握不修改入参与稳定排序'],
    hints: ['过滤与排序都返回新数组；同条件用 title.localeCompare 兜底。', '分组按固定顺序输出，只保留非空桶；时间边界是 < 24h 与 < 7 天。'],
  },
  // ---------- 第 20 章 面试冲刺与综合实战 ----------
  {
    id: 'client-kernel',
    chapterId: 20,
    title: '综合实战：迷你客户端内核',
    difficulty: '挑战',
    minutes: 20,
    brief: '把循环、工具分发、权限确认（allow/ask/deny）、重复调用检测、异常隔离与 trace 集成到一个客户端内核中。',
    goals: ['串联前 19 章的核心机制', '练习把安全与可观测性放进主循环'],
    hints: ['每轮先写 assistant 消息与 trace，再判断 toolCalls 是否为空。', 'ask 决策要 await approve(call)，通过记 allow，否则按 deny 写回权限拒绝观察。'],
  },
  {
    id: 'loop-debug',
    chapterId: 20,
    title: '故障排查：修复 Agent 循环的六个缺陷',
    difficulty: '挑战',
    minutes: 20,
    brief: '给定一段能“看起来跑通”的 Agent 循环，找出并修复 6 个缺陷：空数组判断、权限未生效、缺少 await、异常未隔离、消息角色错误与轮次从 0 开始。',
    goals: ['练习通过失败用例定位缺陷', '把前面学到的护栏一次写对'],
    hints: ['先跑一遍看哪几个断言失败，再逐个对照期望行为检查循环。', '判断提示：空数组是 truthy；Promise 需要 await；工具观察的 role 应为 "tool"；轮次从 1 开始。'],
  },
];

export const LABS: LabMeta[] = seeds.map((seed, index) => ({
  ...seed,
  order: String(index + 1).padStart(2, '0'),
  guide: LAB_GUIDES[seed.id] ?? {
    approach: '先阅读初始代码中的注释与检查项，再动手实现。',
    steps: [],
    pitfalls: [],
    interview: '',
  },
  starter: sources[seed.id]?.starter ?? '// starter missing\n',
  solution: sources[seed.id]?.solution ?? '// solution missing\n',
  tests: sources[seed.id]?.tests ?? '',
}));

export const LAB_BY_ID: Record<string, LabMeta> = Object.fromEntries(LABS.map((lab) => [lab.id, lab]));

export function labsForChapter(chapterId: number): LabMeta[] {
  return LABS.filter((lab) => lab.chapterId === chapterId);
}
