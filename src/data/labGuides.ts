export interface LabGuide {
  approach: string;
  steps: string[];
  pitfalls: string[];
  interview: string;
}

export const LAB_GUIDES: Record<string, LabGuide> = {
  'context-budget': {
    approach: '这是一个「带锚点的装箱问题」：system 与最后一条 user 是必须保留的锚点，其余消息按从新到旧的顺序贪心装入预算。因为越新的消息对当前回复越重要，贪心从后往前扫描即可。',
    steps: [
      '先算出每条消息的开销：estimateTokens(content) + 4 的固定角色开销。',
      '一次遍历标记所有 system 与最后一条 user，累加得到锚点开销，并立即判断 overBudget。',
      '未超预算时从末尾往前扫描非锚点消息，装得下就加入 keep 集合并累加 used。',
      '按原始下标过滤出结果，dropped = 原长度 − 结果长度。',
    ],
    pitfalls: [
      '先截断再补锚点：会让最后一条 user 被挤掉，模型答非所问。',
      '超预算时仍强行裁剪锚点：system 规则被删比超预算更危险，正确做法是保留并标记 overBudget。',
    ],
    interview: '面试常追问「如果只能按轮次保留，和按优先级保留有什么区别」——答案要落到 lost in the middle 与锚点不可丢。',
  },
  sampler: {
    approach: '采样 = softmax + 排序 + 截断 + 重新归一化 + 逆累积分布采样。temperature 改变分布尖锐度，top-k/top-p 决定候选集合，r 决定最终落在哪个区间。',
    steps: [
      'temperature <= 0 单独走贪心分支：找最大 logit，返回概率 1。',
      '对 logit / temperature 做减最大值的稳定 softmax，映射为 {token, prob, index} 并按 prob 降序（同分按下标）。',
      '依次应用 topK 切片与 topP 前缀保留（累计概率首次 >= topP 即停）。',
      '对保留项重新归一化，再用累计概率首次严格大于 r 选出 token。',
    ],
    pitfalls: [
      'softmax 前不减最大值：温度很高或 logit 很大时会溢出成 Infinity/NaN。',
      'top-p 先截断再归一化却用原始概率比较累计值；必须先截断再归一化，并且至少保留 1 个候选。',
    ],
    interview: '高频题：「temperature=0 和 top-k=1 有什么区别？」——前者是确定性贪心，后者在低概率尾部被砍掉后仍可能在头部采样。',
  },
  'chat-template': {
    approach: '聊天模板本质是字符串编码：固定起止标记 + 角色 + 内容，工具调用和工具结果也有约定格式。按顺序拼装即可，重点在边界情况（无 system、工具块只插一次、空 content）。',
    steps: [
      '先校验所有 role 合法，再按需在最前插入 defaultSystem。',
      '生成 tools 系统块（若有），并在第一个 system 块之后插入一次；若没有 system 也要在开头补一次。',
      '逐条渲染：tool 消息补 name= 前缀；assistant 的 toolCalls 序列化成 tool_call 行，空 content 时不要留前导换行。',
      '最后按 addGenerationPrompt 决定是否追加 assistant 起始标记。',
    ],
    pitfalls: [
      '把 tools 块拼在每条 system 后面：模型会看到重复的工具定义，浪费上下文。',
      'toolCalls 序列化时直接拼对象：得到 [object Object]，应显式 JSON.stringify 并统一缺省 args。',
    ],
    interview: '理解模板有助于回答「为什么工具结果必须作为消息写回上下文」「系统提示为什么容易被提示注入影响」。',
  },
  'parse-decision': {
    approach: '把模型输出当成不可信输入：先清洗，再解析，再校验，任何一步失败都降级为 escalate，而不是抛异常中断流程。',
    steps: [
      '用 String(text ?? "").trim() 后，依次去掉开头的 ```json 围栏与结尾的 ```。',
      'JSON.parse 放在 try/catch 中，失败返回带 reason 的 escalate。',
      '校验解析结果是非数组对象、action 在白名单内、args 缺省为 {} 且为普通对象。',
    ],
    pitfalls: [
      '直接 JSON.parse 不捕获异常：模型偶发输出解释文字就会让整条链路崩溃。',
      '接受数组作为 args：数组能骗过 typeof === "object"，要用 Array.isArray 排除。',
    ],
    interview: '对应真实工程中的「结构化输出 + 校验 + 降级」三件套；可以延伸到 JSON Schema 与严格模式。',
  },
  'sse-parser': {
    approach: '流式解析的关键是维护缓冲区：每次 push 后，只要缓冲区里出现完整的分隔（空行）就切出事件，剩下的不完整尾部留到下一次。flush 处理流结束时残留的块。',
    steps: [
      '把 chunk 追加到 buffer，用正则匹配空行分隔符（兼容 \\n\\n 与 \\r\\n\\r\\n）。',
      '对每个完整块按行解析：忽略 : 注释，收集 event 与多行 data（冒号后只去掉一个空格）。',
      '没有 data 的块不产生事件；data 为 [DONE] 也原样输出为事件。',
      'flush 时若缓冲区有非空内容，按单块再解析一次并清空。',
    ],
    pitfalls: [
      '按 chunk 直接 split 空行：事件被网络切碎时会解析失败或丢数据。',
      'data 值用 trimStart 去所有空格：会破坏 JSON 中字符串开头的空格；规范只允许去掉一个可选空格。',
    ],
    interview: '这是典型的「流式协议解析」题，常考半包/粘包、多字节字符跨 chunk、以及 [DONE] 与错误的区分。',
  },
  'retry-policy': {
    approach: '重试逻辑 = 可重试判断 + 预算判断 + 延迟计算。先决定「该不该重试」，再决定「等多久」，避免把参数错误重放多次。',
    steps: [
      'attempt >= maxAttempts 直接拒绝，reason 为 attempts_exhausted。',
      '有 status 时看是否在 retryableStatuses；没有 status 时看 error.retryable 是否为 true。',
      '可重试时先看 retryAfterMs（裁剪到 [0, maxDelayMs]），否则用 base * 2^(attempt-1) 封顶后做 equal jitter。',
    ],
    pitfalls: [
      '把所有异常都当成可重试：400 参数错误重试 3 次只是浪费配额与延迟。',
      '重试没有抖动：大量客户端同时失败后会同时重试，形成惊群。',
    ],
    interview: '追问点：幂等性（哪些请求能重试）、最大延迟、熔断与重试预算（避免重试风暴放大下游故障）。',
  },
  'token-cost': {
    approach: '成本按「普通输入 / 缓存命中输入 / 输出」三段分别计价再求和。关键是先裁剪缓存 token 数，再以百万 token 为单位换算。',
    steps: [
      'cached = clamp(cachedInputTokens, 0, inputTokens)，防止脏数据算出负成本。',
      '非缓存输入 = inputTokens − cached；缓存单价缺省时继承普通输入单价。',
      'summarizeUsage 遍历记录累加 token 与每条成本，注意 cachedTokens 也要累计裁剪后的值。',
    ],
    pitfalls: [
      '把 cachedInputTokens 当成「额外」输入再加一次：它已包含在 inputTokens 内。',
      '忘记除以 1e6：价格表单位是每百万 token，不是每 token。',
    ],
    interview: '延伸：如何用模型路由、缓存、截断历史、并行工具调用降低成本；如何给单任务做预算守卫。',
  },
  'tool-dispatch': {
    approach: '分发器是模型与真实世界之间的关卡：查表 → 校验 → 执行 → 包裹结果。任何失败路径都必须返回统一的 { ok: false, error }，且不能执行工具。',
    steps: [
      '先查 registry[call.name]，不存在立刻返回未知工具错误。',
      'validateArgs 依次检查 args 是普通对象、required 字段非空、properties 中已提供字段的类型。',
      '校验通过才 try/catch 执行 tool.execute，成功包成 { ok: true, data }，异常转成 { ok: false, error }。',
    ],
    pitfalls: [
      '先执行再校验：危险参数已经产生了副作用。',
      '只检查 required 不检查类型：amount: "59" 或 null 会流进下游。',
    ],
    interview: '可延伸到 JSON Schema、Zod 校验、MCP 的 tools/call，以及「验证失败 vs 执行失败」的错误分类。',
  },
  'tool-batch': {
    approach: '并发执行多个调用，但把每个调用的成功/失败都收敛成结果对象，这样既缩短耗时，又保证与 tool_call_id 的严格配对。',
    steps: [
      '对 calls 做 map，每个元素返回一个 async 函数。',
      '函数内先查 executors[name]，不存在直接返回 ok:false。',
      '用 try/catch 包住 await fn(args)，整个 map 交给 Promise.all——Promise.all 的顺序与输入一致。',
    ],
    pitfalls: [
      '用 for...of + await 串行执行：三个各 200ms 的工具会花 600ms。',
      '在 map 回调里 throw：会让 Promise.all 整体 reject，其他成功结果也拿不到。',
    ],
    interview: '追问：如果其中一个工具卡住不返回怎么办？答案是加单工具超时（AbortController / Promise.race）与整体并发上限。',
  },
  'schema-validate': {
    approach: '递归下降：写一个 check(value, schema, path)，先校验当前节点类型，再根据类型进入对象 / 数组 / 标量分支，所有错误带上路径。',
    steps: [
      'typeMatches 支持 object/array/string/number/integer/boolean/null，以及类型数组的「或」语义。',
      '类型不符直接 return，避免继续报一堆连带错误。',
      '对象分支检查 required、递归校验 properties、在 additionalProperties === false 时检查多余键。',
      '数组用 items 逐个递归，路径拼成 path[i]；对象子路径拼成 path.key。',
    ],
    pitfalls: [
      'typeof null === "object" 与数组也是 object：object 类型判断必须排除两者。',
      'integer 用 typeof === "number" 判断：1.5 会漏过，要用 Number.isInteger。',
    ],
    interview: '大厂前端/后端常考手写 Schema 校验；工作里可以换成 Ajv/Zod，但要理解 additionalProperties 与联合类型的语义。',
  },
  'loop-minimal': {
    approach: '最小 Agent 循环就是一个 while：调用模型 → 判断有没有工具调用 → 执行并写回观察 → 再调用模型。'
      + '退出条件只有两个：模型不再要工具，或者用尽 maxTurns。',
    steps: [
      '初始化 messages 为 [{ role: "user", content: task }]。',
      '每轮把 assistant 回复（含 content）推进 messages；若 toolCalls 为空立即返回 final。',
      '对每个 call 执行工具，结果 JSON.stringify 后作为 role: "tool" 消息写回；循环结束返回 max_turns。',
    ],
    pitfalls: [
      '忘记写回 tool 消息：下一轮模型看不到工具结果，只会重复调用或胡编。',
      '未知工具直接抛异常：应转为错误观察让模型有机会降级或换工具。',
    ],
    interview: '这是所有 Agent 框架（LangGraph、OpenAI Agents SDK、Claude Agent SDK）最核心的循环；面试要求能白板手写。',
  },
  'react-parser': {
    approach: '按行扫描状态机：识别 Thought 开启一个步骤，Action 记录动作，Action Input 收尾并落盘为 step，Final Answer 之后全部归入最终答案。',
    steps: [
      '逐行用正则匹配字段前缀（允许行首空白）。',
      '遇到 Action Input 时尝试 JSON.parse，成功保留对象，失败保留字符串。',
      '遇到 Final Answer 后把剩余非空行拼成答案并结束解析。',
    ],
    pitfalls: [
      '把 Observation 也解析进步骤：Observation 是环境返回，不是模型输出。',
      '多行 Final Answer 只取第一行：应收集到结尾并按换行拼接。',
    ],
    interview: '函数调用普及后 ReAct 文本协议仍是理解「推理与行动交替」的最佳入口，也常考解析器边界。',
  },
  'loop-guard': {
    approach: '在最小循环上增加三件事：seen 集合去重、trace 记录、工具异常隔离。核心是把「循环能不能继续」变成确定性判断，而不是依赖模型自觉。',
    steps: [
      '在每轮 llm.chat 后先判断是否 final；有 toolCalls 才进入工具处理。',
      '每个调用先算签名 name + ":" + JSON.stringify(args)，已存在立即返回 stuck。',
      '执行时区分未知工具、成功、抛错三种结果，统一记入 trace 并 JSON 序列化写回 messages。',
    ],
    pitfalls: [
      '签名包含 call.id：模型每次生成的 id 不同，永远检测不到重复。',
      '检测到重复后仍然执行一次再返回：副作用已经发生，去重失去意义。',
    ],
    interview: '追问：除了完全相同的调用，如何检测「语义重复」或 token 数不增长的无进展循环？可以比较工具结果摘要或维护进展计数器。',
  },
  'context-assemble': {
    approach: '把上下文窗口当作预算池，按优先级依次分配：固定锚点 → 证据 → 记忆 → 历史。每个候选「整条装入或整条跳过」，避免把一条证据切成半截导致语义不完整。',
    steps: [
      'used 初始为 system 与 task 的长度之和。',
      '证据带原索引排序（score 降序，同分按原顺序），逐条尝试装入，失败的 id 放进 omitted。',
      '记忆按输入顺序尝试；历史用布尔数组从后往前标记，再按原顺序 filter 输出。',
    ],
    pitfalls: [
      '直接 sort 原数组：会修改调用方数据，且同分时顺序不稳定。',
      '历史从旧到新装：预算不够时留下的是过时信息，最新一轮上下文反而丢失。',
    ],
    interview: '对应真实系统的上下文预算分配；可延伸讨论 token 估算误差、动态预算与按轮压缩。',
  },
  'memory-summary': {
    approach: '用确定性规则抽取结构化记忆，而不是让模型自由发挥：目标取第一条 user，事实取 tool 消息，决定与待确认问题按句抽取并去重。',
    steps: [
      'flatten 把空白折叠成单个空格，便于截断与匹配。',
      'splitKeepMark 保留句末标点切句，stripEnd 去掉句末标点后存储。',
      '决定句仅来自 assistant 且包含决定/采用/结论；问句来自 user 与 assistant，以问号结尾或含待确认/待定/TODO。',
    ],
    pitfalls: [
      '切句时把问号一起丢掉：后续无法判断原句是否是问句。',
      '忘记过滤 system 消息：系统提示会被误提取为事实或待确认项。',
    ],
    interview: '真实产品里这一步通常由另一个小模型完成，但确定性规则是可测试的基线；可以讨论摘要丢失与记忆投毒。',
  },
  'idempotent-executor': {
    approach: '幂等的关键是「缓存 Promise 而不是结果」：第一个调用立即把进行中的 Promise 放进 Map，并发的后续调用拿到同一个 Promise；失败时把它从 Map 删除，允许重试。',
    steps: [
      'store 用 Map<key, Promise>，run 首先检查 store.has(key)，有则直接返回同一个 Promise。',
      '没有则用 Promise.resolve().then(() => execute(payload)) 创建 Promise（顺便把同步抛错变成 rejection）。',
      '在 .catch 中 delete(key) 后重新 throw，保证只在失败时清除缓存。',
    ],
    pitfalls: [
      '在 await 之后才写缓存：两个并发请求都会进入 execute，产生两笔转账。',
      '缓存的 reject 不清理：一次偶发超时后，这个 key 永久失败。',
    ],
    interview: '高频系统设计题：支付/下单接口如何防重？可以对比幂等键、数据库唯一约束、状态机与去重表。',
  },
  'concurrency-map': {
    approach: '并发池的经典写法：共享一个 next 下标，启动 width 条 worker 循环领取任务；每条任务按 index 写回结果数组，因此完成顺序无关，输出顺序恒定。',
    steps: [
      '参数校验后将 width 限制为 min(limit, items.length)。',
      'lane 函数里 while(!failed) 领取 index，越界就 return；执行 worker 成功后写 results[index]。',
      'catch 中把 failed 置 true 再 throw；外层 Promise.all 会在任一 lane 失败时 reject。',
    ],
    pitfalls: [
      '用 Promise.all(items.map(...)) 再在外层做批量等待：无法限制真正的同时执行数。',
      '结果用 push 收集：完成顺序不同会导致结果顺序错乱。',
    ],
    interview: '手写并发调度器是高频题；追问包括失败后是否继续、如何收集全部错误（allSettled）、以及限速/令牌桶。',
  },
  'clip-tool-result': {
    approach: '裁剪不是简单 slice(0, N)：错误信息常在末尾，所以保留头尾；同时按 Unicode 码点切分，避免把 emoji 或代理对劈开。',
    steps: [
      'maxChars <= 0 直接返回空串；用 Array.from 转成码点数组再比较长度。',
      '按 headRatio 计算 headCount 与 tailCount，夹在 [0, 1] 防止越界。',
      'removed = 总长度 − headCount − tailCount，拼上固定格式的截断标记。',
    ],
    pitfalls: [
      '用 String.prototype.slice 按 UTF-16 下标切 emoji：会把一个字符切成乱码。',
      '把 removed 算成 maxChars 相关值：它应是真正被丢弃的字符数。',
    ],
    interview: '常见于「超长工具输出如何回填上下文」的工程题，可延伸到把完整输出落盘并返回文件路径的做法。',
  },
  chunker: {
    approach: '滑动窗口 + 句子边界回退：窗口默认在 pos + size 结束，但如果落点不在文本末尾，就在后半段里往回找最近的句号/问号/换行，让切块尽量语义完整。',
    steps: [
      '校验 size/overlap 合法性，空串返回空数组。',
      '每轮计算 end = min(pos + size, len)，若未到末尾，在 [pos + ceil(size/2), end - 1] 从后往前找边界字符。',
      'push 出 {index, text, start, end}；end 到末尾就停，否则 pos = max(end - overlap, pos + 1)。',
    ],
    pitfalls: [
      'overlap >= size 会导致 pos 不前进或前进过慢，必须校验并拒绝。',
      '在 pos 附近而不是窗口后半段找边界：块会过短，块数爆炸。',
    ],
    interview: '可延伸到按标题/表格切块、父子块（small-to-big）、给块补充上下文摘要以及召回率评测。',
  },
  'rag-answer': {
    approach: '最小检索器 = 词项集合重叠打分 + 阈值过滤 + 排序 + Top-K。中文没有空格，用相邻两字 bigram 近似词项，英文数字按连续串切分。',
    steps: [
      'scoreChunk 把 title 与 text 拼起来分词为 Set，命中查询词项数 / 查询词项数即分数。',
      'answerWithCitations 对每个 chunk 打分，过滤 < minScore，降序排列后取前 topK。',
      '无命中返回固定拒答文案与空引用；有命中则用最高分片段组成答案并输出两位小数的引用列表。',
    ],
    pitfalls: [
      '空查询返回 1 或 NaN：分母为 0 时应直接返回 0 并拒答。',
      '先排序再过滤也没错，但阈值写反（过滤高分）或忽略阈值都会把噪声证据塞进上下文。',
    ],
    interview: '追问：BM25 与向量检索区别？为什么需要混合检索与重排？如何评测召回率与 groundedness？',
  },
  'citation-check': {
    approach: '核查分两层：引用编号是否真实存在（缺来源），以及证据内容是否支撑句子（弱支撑）。支撑度用句子词项被证据覆盖的比例近似。',
    steps: [
      '按句切分 answer 并保留句末标点，只处理包含 [id] 的句子并累计 checked。',
      '对每个 id 先查 evidence Map，缺失记 missing_source。',
      '去掉引用标记后分词，与证据（含 title）词项求交集比例，低于 minOverlap 记 unsupported。',
    ],
    pitfalls: [
      '把引用标记本身也拿去分词：会让 overlap 虚高，甚至把缺失来源的句子算成有支撑。',
      '按全文做词项匹配而不是按句：一句错误结论可能借用了其他句子的关键词。',
    ],
    interview: '这是 RAG 评测里「引用忠实度 / attribution」的简化版；可延伸谈 NLI 模型、人工抽检与 RAGAS 指标。',
  },
  'plan-dag': {
    approach: '计划校验分三步：建图查重与缺失依赖 → Kahn 算法拓扑排序 → 如果排序结果数量少于节点数，说明有环。',
    steps: [
      '用 Map 记录唯一 id 及输入下标，同时发现重复 id 和指向不存在节点的依赖。',
      '构建入度表 indegree 与邻接表 dependents。',
      '就绪队列每次按原始下标排序取最小者，出队后减少后继入度；最终 order.length !== 节点数 即存在循环依赖。',
    ],
    pitfalls: [
      '用 DFS 判环却忘了自依赖：a 依赖 a 也是环，Kahn 会自然处理。',
      '只校验缺失依赖不校验重复 id：后续 Map 会悄悄覆盖前一个定义。',
    ],
    interview: '拓扑排序是图论必考；追问：如果要按优先级而不是输入顺序选就绪节点，用堆即可。',
  },
  'trajectory-eval': {
    approach: '把评测规则翻译成一组独立的检查项，每项都记录通过数与失败原因；总分只是通过项占比，更重要的是 failures 里的可读信息。',
    steps: [
      '用 record(ok, message) 统一维护 total / passed / failures。',
      '从 run.toolCalls 构建已用工具 Set，分别处理 mustUse 与 mustNotUse。',
      '处理 maxTurns 与 mustInclude，最后 total 为 0 时 score 固定 1，否则 passed / total 保留两位小数。',
    ],
    pitfalls: [
      '分母用固定常数：规则集不同时分数不可比，还会被空规则集除以零。',
      '只返回分数不返回原因：线上退化时无法定位是哪类约束破了。',
    ],
    interview: '延伸：离线评测如何切片、如何做回归门禁、为什么除了结果还要评轨迹（工具选择、轮数、成本）。',
  },
  'pass-at-k': {
    approach: '直接算 C(n,k) 很容易溢出，改成连续乘积：C(n-c,k)/C(n,k) = Π (n-c-i)/(n-i)，再取 1 − 该比值；当 n − c < k 时必为 1。',
    steps: [
      '先做整数与范围校验，非法参数抛错。',
      '若 n − c < k 直接返回 1，否则循环 k 次累乘 (n-c-i)/(n-i) 并返回 1 − ratio。',
      'summarizeEval 遍历任务，累加 c>0 数量、各任务 passAtK、延迟与成本后取均值或总和。',
    ],
    pitfalls: [
      '用缩放后的样本率 p = c/n 代入二项公式近似：那不是无偏估计，样本少时偏差明显。',
      'k > n 时没有校验：公式语义不成立，应直接抛参数错误。',
    ],
    interview: 'Codex 论文带火的指标，面试常考公式推导与数值手算，例如 n=5, c=2, k=2 时 1 − C(3,2)/C(5,2) = 0.7。',
  },
  orchestrator: {
    approach: '监督者模式的骨架是「计划 → 分派 → 收集 → 汇总」。运行时只做四件事：解析计划 JSON、过滤不存在的 Worker、并行执行、把 findings 交回 Supervisor。',
    steps: [
      'Supervisor 第一次 chat 产出 JSON 计划，strip 掉可选代码围栏后 JSON.parse。',
      '遍历 assignments，不存在的 worker 记入 skipped，其余截取前 maxWorkers 个。',
      'selected.map(async item => ({ worker, brief, result: await workers[item.worker]({ task, brief }) })) 交给 Promise.all。',
      '第二次 chat 的提示词同时包含原始任务与 JSON.stringify(findings)。',
    ],
    pitfalls: [
      '先截取再过滤：不存在的 worker 占掉名额，真实可用 Worker 反而没执行。',
      '把完整 messages 或前一个 Worker 的结果塞给其他 Worker：破坏上下文隔离，容易相互锚定。',
    ],
    interview: '常问：多智能体为什么能提升效果、Token 成本如何放大、如何防止 Worker 跑偏与重复劳动。',
  },
  'handoff-router': {
    approach: '交接就是一个带保护的有向游走：记录已经处理过任务的智能体路径，遇到未知目标、回到路径中已有节点或达到最大跳数就停止。',
    steps: [
      '循环开始先检查 agents[current] 是否存在，不存在返回 unknown_agent。',
      '把 current 放进 path 并调用处理函数，得到 handoffTo 或最终 answer。',
      'handoffTo 为空返回 done；已在 path 中返回 loop；path.length >= maxHops 返回 max_hops；否则推进 current。',
    ],
    pitfalls: [
      '只检测 A→B→A 而漏掉自己交给自己：用 path.includes(handoffTo) 可一次覆盖两种情况。',
      'hop 用外部计数器且漏加：传给处理者的 hop 应与 path.length 一致。',
    ],
    interview: '对应多智能体路由的终止性保证；可延伸到 OpenAI Agents SDK 的 handoff、状态图中的条件边与最大步数。',
  },
  'merge-evidence': {
    approach: '证据合并 = 去重 + 冲突检测。去重键由规范化 URL、指标名与值组成；冲突检测在去重后的集合上按指标分组，出现多个不同值就列出各自首次来源。',
    steps: [
      'URL 统一小写、trim 并去掉末尾所有斜杠，拼上 metric 与 String(value) 作为 Set 去重键。',
      '重复项只增加 duplicates 计数，保留首次出现的对象副本。',
      '按 metric 建立 Map<值, 首次条目>，size > 1 即冲突；conflicts 按 metric 字典序排序。',
    ],
    pitfalls: [
      '按 URL 单独去重：同一来源可以支撑多个指标，会被错误删掉。',
      '冲突只记录值不记录来源：Supervisor 无法裁定该信谁，也无法回溯。',
    ],
    interview: '多智能体调研系统的核心工程问题之一；追问还会涉及来源信誉、时间新旧与冲突自动裁定策略。',
  },
  'review-loop': {
    approach: '评审环是一张带计数器的状态图：每轮两个模型调用（写/改、评审），评审结果经解析后决定通过还是继续修订，最多 maxRevisions + 1 轮。',
    steps: [
      'turn 从 0 开始，每轮先用 ++turn 做生成/修订调用，再用 ++turn 做评审调用。',
      '第 1 轮提示词是「请撰写：主题」，后续轮必须同时包含上一版 draft 与 review.issues。',
      '评审 JSON 解析失败时构造未通过的 review，不崩溃；passed === true 且 score >= passingScore 才返回。',
      '循环结束返回 max_revisions 与最后一轮问题。',
    ],
    pitfalls: [
      '把 passed 或 score 任一项当作通过条件：宽松条件会让低分草稿过关。',
      '修订提示词只写「请改进」不带具体 issues：修订轮变成随机重写。',
    ],
    interview: '追问：评审者与被评审者同模型会有什么偏差？如何防互相吹捧、如何设置量表与终止条件。',
  },
  'graph-runner': {
    approach: '状态图执行器是一个 while 循环：当前节点执行 → 浅合并状态 → 查边（字符串或函数）→ 决定下一步；END 正常退出，maxSteps 防止无限循环。',
    steps: [
      'state 初始为 input 的浅拷贝，current = graph.start，path/steps 归零。',
      '若节点不存在抛未知节点；执行后 partial 与 state 浅合并，steps 与 path 更新。',
      '解析 edges（函数要 await），缺失抛错；next === "END" 返回 done；否则 steps >= maxSteps 返回 max_steps。',
    ],
    pitfalls: [
      '检查未知节点时写 !nodes[current]：节点值为函数，空节点判断没问题，但要确认 typeof === "function"。',
      '先判断 maxSteps 再判断 END：最后一步恰好到 END 会被误判为 max_steps。',
    ],
    interview: '对应 LangGraph 的 StateGraph / Pregel 模型；追问：状态如何用 reducer 合并、如何并行分支、如何中断审批。',
  },
  'checkpoint-resume': {
    approach: '检查点的语义是「下一个要执行的节点」。每个节点成功后把 next、state 快照、path 推进；节点失败时不推进，因此返回的 checkpoint.next 仍指向失败节点。',
    steps: [
      '进入时克隆 checkpoint 的 state 与 path，避免修改入参。',
      '节点执行放在 try/catch 中，异常时返回 status: failed 与指向 current 的检查点。',
      '成功后合并 state、push path、计算 next；END 返回 done，达到 maxSteps 返回 max_steps 并保存 next。',
    ],
    pitfalls: [
      '节点失败前就更新了 checkpoint.next 为下一节点：续跑时会跳过失败节点。',
      '直接复用传入的 state 对象：调用方持有的快照会被悄悄修改。',
    ],
    interview: '追问：如何保证节点幂等？如何把检查点持久化到数据库？恢复时已经产生的副作用怎么办。',
  },
  'mcp-router': {
    approach: 'MCP 路由就是一个 JSON-RPC 分发器：校验协议头 → 判断是否通知 → 按 method 分发 → 组装标准错误码。业务工具失败放在 result.isError 里而不是协议 error。',
    steps: [
      'jsonrpc 不为 "2.0" 或缺 method 返回 -32600；没有 id 字段视为通知返回 null。',
      'initialize 回显协议版本与能力；tools/list 返回工具描述（缺省补空 description 与 object schema）。',
      'tools/call 找不到工具返回 -32602；handler 抛错返回 isError true 的文本结果；输出非字符串则 JSON.stringify。',
      'resources/list、resources/read 类似；未知方法返回 -32601。',
    ],
    pitfalls: [
      '把工具执行异常返回成 JSON-RPC error：模型看不到业务错误上下文，无法自行修正；应使用 isError。',
      '通知消息也返回响应：会让客户端协议状态错乱。',
    ],
    interview: 'MCP 正在成为 Agent 工具接入的事实标准；面试可问 Host/Client/Server 区别、三种原语与安全边界。',
  },
  'tool-registry': {
    approach: '多服务器注册的核心是命名空间隔离：用 server__tool 作为限定名，服务器级与工具级分别查重，再统计跨服务器共享的原始工具名。',
    steps: [
      '校验服务器名正则与重复；同一服务器内用 Set 检查工具重名。',
      '生成 entry { qualifiedName, server, name, description, inputSchema } 并填充 tools 与 byName。',
      '用 Map<工具名, Set<服务器>> 记录来源，最后筛出 Set.size > 1 的名字排序输出。',
    ],
    pitfalls: [
      '只做扁平注册：两个服务器都有 search 时后者覆盖前者。',
      '把限定名当原始名去重：不同服务器的同名工具本应共存。',
    ],
    interview: '追问：如果 MCP 工具描述很长，如何按需加载（tool search / deferred schema）以节省上下文。',
  },
  'budget-guard': {
    approach: '守卫对象内部维护已用资源与起始时间，check 用一组固定顺序的严格比较生成原因列表；通过注入 now() 让截止时间可测试。',
    steps: [
      '创建时记录 start = now()，used 初始化为 0。',
      'charge 把每项非负化后累加（负数/NaN 按 0），然后返回 snapshot。',
      'check 依次判断 tokens > maxTokens、cost > maxCostUsd、toolCalls > maxToolCalls、now() − start >= deadlineMs。',
      'snapshot 计算 remaining = 上限 − 已用，并附带 ok 与 reasons。',
    ],
    pitfalls: [
      '测试里写 now: () => 200 却忘了 start 也取自它：elapsed 为 0，永远不会超时；需要可变时钟。',
      'token 用 >= 判断：与「超过预算才停、等于预算仍可用」的语义不符。',
    ],
    interview: '追问：分布式多智能体如何共享预算？答案是集中式配额服务或令牌桶，并给每个子任务预留配额。',
  },
  'vote-consensus': {
    approach: '加权共识分两步：先按 choice 聚合权重与票数并排序，再根据最低票数、总权重与 quorum 判定是否形成共识。',
    steps: [
      'confidence 缺省 1，非有限数按 0，负数夹到 0；累加到 groups 并统计 rawTotal。',
      'tally 按 weight 降序、count 降序、choice 字典序升序排序，权重四舍五入到 4 位。',
      '依次判断票数 < minVotes、rawTotal <= 0、top.weight / rawTotal >= quorum。',
    ],
    pitfalls: [
      '用四舍五入后的 weight 算占比：会引入边界误判，用 rawTotal 与原始权重判断。',
      '没有确定性排序：相同输入在不同引擎下 tally 顺序可能不同，测试与展示不稳定。',
    ],
    interview: '可延伸到「辩论后裁判」「LLM-as-judge 聚合」「如何处理平票并升级人工」以及置信度校准问题。',
  },
  'record-replay': {
    approach: '录制回放的关键是稳定 key：递归排序对象键、保持数组顺序后序列化 args，再拼上调用名。回放时同一 key 直接返回录制结果，不执行任何真实逻辑。',
    steps: [
      'stableStringify 对数组逐项递归，对普通对象先 Object.keys().sort() 再拼 JSON 字符串。',
      'recorder.record 成功记录 result，失败记录 error 后重新抛出；cassette 返回深拷贝。',
      'replay.call 查不到条目抛「回放缺失」，有 error 抛对应错误，否则返回深拷贝 result。',
    ],
    pitfalls: [
      '直接用 JSON.stringify(args)：对象键顺序不同会生成不同 key，回放全部 miss。',
      '回放时返回录制条目的引用：调用方修改结果会污染 cassette，后续回放结果被改坏。',
    ],
    interview: '录制回放是确定性评测、离线调试与 CI 回归的常用技巧；追问：如何处理流式输出、时间戳与非确定性 ID。',
  },
  'turn-machine': {
    approach: '把生命周期建模成「阶段 + 事件 → 新阶段」的纯函数：先统一处理 RESET、终态保护、CANCEL 与 ERROR，再按当前 phase 处理正常迁移，不合法就返回原对象。',
    steps: [
      '定义 INITIAL 与 ACTIVE 集合；RESET 返回新初始对象，非 ACTIVE 状态除 RESET 外一律忽略。',
      'CANCEL 与 ERROR 对任意非终态生效，并清理 pendingTools。',
      'thinking 处理 TOOL_CALLS / FINAL；awaiting_permission 处理 APPROVE / DENY；executing 处理 TOOLS_DONE 并让 turn + 1。',
    ],
    pitfalls: [
      '对不合法事件返回 { ...state } 新对象：会让 UI 误以为状态变化并触发无意义重渲染，应返回原引用。',
      'thinking 收到 TOOL_CALLS 且 count 为 0：应忽略而不是进入 executing。',
    ],
    interview: '和前端 useReducer、XState 状态机是同一套思维；追问：为什么不用多个布尔标志（isLoading/isStreaming/…）。',
  },
  'event-bus': {
    approach: '事件总线维护 type → listener 列表。emit 时先快照本次要调用的监听器（含通配符），提前移除 once，再逐个 await 并用 try/catch 隔离错误。',
    steps: [
      'add 把 { handler, once } 推入对应列表，返回的取消函数按引用从列表 splice。',
      'emit 合并直接监听器与 "*" 监听器，先移除所有 once 记录，再串行 await。',
      '每个 handler 单独捕获同步与异步错误，累计 failed 并调用 onError({ handler, error, type })。',
    ],
    pitfalls: [
      '边遍历边删除数组元素：会跳过后续监听器；应先拷贝队列再处理。',
      '因为一个监听器抛错就中断 emit：UI 或审计的后续订阅者会静默丢失事件。',
    ],
    interview: '追问：同步还是异步 emit、如何保证事件顺序、通配符与优先级、监听器泄漏如何排查。',
  },
  'turn-guard': {
    approach: '守卫内部只维护计数与 Map，check 每次都从当前状态重新推导原因列表，因此天然幂等；reset 清空所有计数方便复用。',
    steps: [
      'beginTurn 让 turns + 1 并累加非负 tokens。',
      'observeTool 累加 toolCalls 与对应 signature 次数，成功清零 errorStreak、失败累加。',
      'check 按 max_turns → token_budget → tool_budget → stuck_repeat → error_streak 固定顺序收集原因。',
    ],
    pitfalls: [
      '错误计数不区分连续与累计：偶发失败会累积到把长任务误杀，应只统计连续错误。',
      '轮数用 > 判断：maxTurns 为 3 时第 3 轮结束就应停止，不能用严格大于。',
    ],
    interview: '可延伸到生产中的守护策略：超时、预算、限流、熔断与人工接管阈值如何配置与观测。',
  },
  'context-compact': {
    approach: '压缩不是按时间砍：先把 system 与第一条 user 锚点固定下来，再把锚点之后的对话拆成「旧历史」与「最近几条」，旧历史压成结构化摘要，预算不足时优先丢最旧的 recent、再截短摘要。',
    steps: [
      '分离 systems 与其余消息，找到第一条 user 作为锚点；锚点之后按 keepRecent 切出 recent 与 older。',
      'older 逐条生成 [序号 标签] 前 16 字… 的摘要，role 为 tool 的消息标签用 tool:name。',
      '计算字符数，先循环丢弃 recent[0]（至少保留 1 条），再按剩余预算截短摘要，放不下就丢弃摘要。',
    ],
    pitfalls: [
      '把摘要当成普通 system 消息参与排序：它应固定位于锚点之后、recent 之前。',
      '压缩时重新生成新对象并修改原消息：必须拷贝，不能污染入参 messages。',
    ],
    interview: '追问：压缩会丢哪些信息？如何设计「锚点清单」？如何评估压缩后的任务成功率而不是只看长度。',
  },
  'permission-engine': {
    approach: '权限引擎 = 路径规范化 + 通配转正则 + 规则匹配 + 优先级裁决。先消除路径表示差异，再逐条检查 tool 与 pattern，最后 deny > ask > allow，默认 deny。',
    steps: [
      'normalizePath 按 / 切段，跳过空段与 "."，".." 弹出上一段。',
      'globToRegExp 逐段处理：** 单独成段时非末段转 (?:.*/)?、末段转 .*；普通段内 * 转 [^/]*，其余字符转义。',
      'authorize 遍历规则，tool 相同或为 "*" 且 pattern 匹配（需有 path）时收集 effect 到 Set。',
      '按 deny、ask、allow 顺序返回，未命中返回 deny。',
    ],
    pitfalls: [
      '先匹配 pattern 再规范化路径：src/../.env 能绕过 **/.env 的拒绝规则。',
      '用普通字符串 includes 做前缀判断：src2/a.js 会误匹配 src 前缀，通配正则必须锚定 ^ 与 $。',
    ],
    interview: '安全岗与 Agent 岗都爱问：默认允许还是默认拒绝？deny 优先还是最后匹配优先？Windows 路径大小写与符号链接如何处理？',
  },
  'hooks-pipeline': {
    approach: 'Pipeline 按顺序执行钩子并维护当前 args 与裁决状态：deny 立即短路，ask 记录但不阻断后续，allow 只是默认；任何钩子抛错按 deny 处理（fail-closed）。',
    steps: [
      '从 hooks.PreToolUse 取数组，args 初始为 context.args 的浅拷贝。',
      '逐个 await 钩子，传入 { tool, args: { ...args }, callId, index }，把结果写入 audit（带 index 与 decision）。',
      '返回的 args 替换当前 args；deny 立即 return；ask 提升最终裁决；抛错返回 hook_error 的 deny。',
    ],
    pitfalls: [
      '把原 args 对象直接传给钩子：钩子内部修改会污染审计与调用方。',
      '钩子抛错时当作 allow 继续：策略服务故障恰好成为绕过窗口，必须 fail-closed。',
    ],
    interview: 'Hooks 与权限引擎、沙箱的区别是什么？——权限是声明式规则，Hooks 是可编程逻辑，沙箱是执行隔离，三者互补。',
  },
  'subagent-contract': {
    approach: '契约包含输入规范化和输出验收：Brief 负责把调用方给的松散参数清洗为确定结构，acceptResult 负责检查字段完整性、轮数上限和文件越界。',
    steps: [
      'buildBrief 校验 role/goal 非空、maxTurns 为 1~20 整数、returnFields 非空，所有列表去重去空。',
      'acceptResult 先判断结果是非数组对象；对 returnFields 逐个用 isEmptyValue 判空。',
      'turns 超过 maxTurns 记错；touchedFiles 逐个按 scope 前缀校验（等于或 scope + "/" 开头）。',
    ],
    pitfalls: [
      '用 !result[field] 判空：数字 0 或布尔 false 会被误判为空，应按字段类型判空。',
      'scope 用 startsWith 而不加 "/"：scope 为 src/auth 时会放行 src/auth2/evil.js。',
    ],
    interview: '对应真实 Harness 的子智能体管理和沙箱边界；追问：如何防止子智能体递归创建子智能体、如何限制其工具集。',
  },
  'trace-tree': {
    approach: '先把所有 span 复制成带 children 的空节点放进 Map，再第二次遍历按 parentId 挂载；找不到父节点或 parentId 为空的就是根。最后 DFS 聚合 token/成本并寻找最慢根到叶路径。',
    steps: [
      '第一次遍历建节点并计算 totalTokens、totalCost、errors。',
      '第二次遍历：parent 存在且不是自己就 push 到父节点 children，否则 push 到 roots。',
      'DFS 携带当前路径与累计耗时，只对叶子节点比较（严格大于才更新，保证并列保留先遍历到的）。',
    ],
    pitfalls: [
      '一次遍历时试图直接挂载：子节点先于父节点出现时 parent 还不在 Map 里。',
      '把 totalDurationMs 当总耗时的来源：span 耗时已包含子 span，应求最慢路径而不是简单求和。',
    ],
    interview: '可延伸到 OpenTelemetry Span、分布式追踪的父子关系与关键路径分析；追问：有环的非法 trace 如何处理。',
  },
  'release-gate': {
    approach: '门禁是纯函数：把报告与阈值逐项比较，阻断项与警告项分开收集。延迟是唯一分层的指标——目标值与硬上限之间只警告，超过硬上限才阻断。',
    steps: [
      '写 block(condition, message) 辅助函数，依次检查 tasks、passRate、groundedRate、safetyViolations、toolErrorRate、costPerTask。',
      'hardLatency = thresholds.hardP95LatencyMs ?? thresholds.maxP95LatencyMs。',
      'p95 超过 hardLatency 阻断；否则若超过 maxP95LatencyMs 只记 warning；decision 由 blockers.length 决定。',
    ],
    pitfalls: [
      '没有提供 hardP95LatencyMs 时把延迟警告当成放行：缺省硬上限应回退到目标值。',
      '阻断信息不写指标名：前端或值班同学无法快速定位是哪一项没过。',
    ],
    interview: '追问：阈值如何定？样本量为什么是硬门禁？灰度期间看哪些线上指标？如何设计自动回滚。',
  },
  'session-reducer': {
    approach: '会话状态机把所有合法迁移写进一个纯函数：终态与进行中状态用白名单控制，动作不合法直接返回原 state 引用，保证界面不会出现非法状态组合。',
    steps: [
      '先处理 RESET、进行中状态的 CANCEL 与 FAIL，再按 status 分发 SEND / DELTA / ASSISTANT_DONE / APPROVE / DENY / TOOL_RESULT。',
      '每次更新 messages 都用 [...state.messages, newMsg]，保持不可变。',
      'ASSISTANT_DONE 根据是否携带 toolCall 决定进入 awaiting_permission 还是 done。',
    ],
    pitfalls: [
      '用可变 push 修改 state.messages：React 等视图层可能不重渲染，旧快照也被改坏。',
      '忽略 DENY 后要把 pending.name 写入工具消息：模型下一轮需要知道被拒绝的是哪个工具。',
    ],
    interview: '前端客户端岗高频：为什么用 reducer 而不是多个 useState？如何避免流式输出与用户输入之间的竞态。',
  },
  'stream-buffer': {
    approach: '缓冲器的职责是把高频小块合并成少量大块：push 只负责累积与判断阈值，flush 负责清空、拼接并回调。',
    steps: [
      '内部维护 chunks 数组与 chars 计数；push 时 push 文本并累加长度。',
      '块数 >= maxChunks 或字符数 >= maxChars 时调用 flush 并返回 true。',
      'flush 空缓冲返回空串且不回调；非空时先取合并串并清空状态，再调用 onFlush。',
    ],
    pitfalls: [
      '先调 onFlush 再清空：回调里如果重入 push，新内容会被一起清掉。',
      '空缓冲也触发 onFlush：会产生大量无意义的空渲染。',
    ],
    interview: '可延伸到 requestAnimationFrame 批处理、背压（backpressure）、节流与防抖的区别，以及大模型流式 Markdown 的增量解析。',
  },
  'config-merge': {
    approach: '配置合并是递归的深合并，但要区分「覆盖」与「集合」语义：权限和 Hook 列表取并集去重，其余数组整体替换；全部合并完成后再做 deny 清理。',
    steps: [
      'isPlainObject 排除 null 与数组；mergeObjects 遍历 next 的键，undefined 跳过。',
      'mergeValue 对两侧都是数组且键在 SET_KEYS 中时取并集，否则用高优先级数组替换。',
      '顶层合并结束后，若 permissions 存在，把 deny 中的规则从 allow 与 ask 中过滤掉。',
    ],
    pitfalls: [
      '把权限数组也整体替换：低层级的用户规则会被项目配置无意清空，或反之丢失项目 deny。',
      '在每一层合并后立即清理 deny：后续层可能新增 allow，清理必须放到最后。',
    ],
    interview: '对应真实客户端的 settings 分层与合并规则；追问：如何支持「用户不可覆盖 managed 配置」与列表项合并策略。',
  },
  'manifest-validate': {
    approach: '清单校验是规则密集型任务：把每条规则写成独立、带字段名的错误信息，避免抛异常中断，让插件作者一次看到全部问题。',
    steps: [
      '先校验顶层必须是普通对象，再遍历顶层键检查是否在允许集合内。',
      '按 name 正则、version 三段数字、entry 后缀逐一校验可选字符串字段。',
      'permissions 单独校验未知键、tools 去重与非空、filesystem 枚举、network/shell 布尔；最后校验 hooks 白名单与 skills。',
    ],
    pitfalls: [
      'name 正则允许首尾连字符或大写：会导致插件市场命名冲突与路径问题。',
      '只检查 permissions 是对象，不检查内部未知键：拼错的 netwrok 会被静默忽略，让人误以为声明了限制。',
    ],
    interview: '可延伸到插件权限最小化、签名校验、依赖版本约束与沙箱权限映射。',
  },
  'fuzzy-command': {
    approach: '模糊匹配用贪心子序列：按顺序在目标中找每个查询字符，找不到即不匹配；得分由基础分、相邻加分与词边界加分组成。',
    steps: [
      '统一转小写，query 为空返回 0；用 indexOf(ch, from) 依次查找。',
      '每个字符 +10；若 index === prev + 1 再 +15；若在开头或前一字符是分隔符再 +20。',
      'rankCommands 对 name 求分并过滤 null，按分数降序、name 字典序升序返回新对象数组。',
    ],
    pitfalls: [
      '匹配失败返回 0 而不是 null：会被误当成合法匹配混进结果。',
      '空查询时不过滤但随便排序：应返回全部命令、score 0 且按名称排序，界面才稳定。',
    ],
    interview: '前端交互高频题；追问：如何做高亮下标、如何支持拼音首字母、如何处理上万条命令的性能。',
  },
  'cli-args': {
    approach: '参数解析是一个逐 token 的状态扫描：先判断 -- 终止符，再区分位置参数与 flag，拆分 = 内联值，再按类型读取值并做错误恢复。',
    steps: [
      '初始化 values 时写入 defaults 与各 flag 的 default。',
      '循环处理 tokens：-- 后全部进 positionals；以 - 开头解析 flag 名与可选的 = 值。',
      '按 boolean/string/number 分别处理：布尔不接受 = 值；数字允许负数字面量并校验有限数；字符串遇到下一个 flag 视为缺值。',
      '错误记录到 errors 并按发现顺序继续解析，不写入失败参数。',
    ],
    pitfalls: [
      '把 --max -3 当成缺少参数：数字类型的负值应被识别为值。',
      '遇到第一个错误就抛异常：用户需要一次看到全部参数问题；应收集 errors。',
    ],
    interview: '看似简单实则考边界：短选项合并、可选值、子命令、环境变量回退；可对比 commander / yargs 的设计。',
  },
  'line-diff': {
    approach: 'LCS 动态规划求最长公共子序列：dp[i][j] 表示 a[i:] 与 b[j:] 的 LCS 长度；回溯时相等输出 equal，否则按 dp 大小决定 remove 或 add，平局固定优先 remove。',
    steps: [
      '先把 CRLF 归一化并按 \\n 切行；空字符串特判为空数组。',
      '从后往前填 (n+1)×(m+1) 的 dp 表。',
      '从 (0,0) 回溯生成 ops；任一序列先用完后把剩余全部输出为 remove 或 add。',
      '遍历 ops 统计 added/removed/unchanged 并计算 changed。',
    ],
    pitfalls: [
      '把空字符串 split 成 [""]：会多出一行空行，与空文本语义不符，需要特殊处理。',
      '修改行时输出顺序写成 add 再 remove： Diff 阅读习惯与部分工具约定先删后增，回溯顺序要固定。',
    ],
    interview: '手写 Diff 是大厂高频算法题；追问：O(nm) 空间如何优化？Myers 算法与 patience diff 各自解决什么问题。',
  },
  'session-list': {
    approach: '两步都是纯数据处理：搜索 + 稳定排序，然后按置顶与时间分桶。所有函数返回新数组，时间由参数传入，方便单元测试。',
    steps: [
      '过滤：query 去空白转小写，空查询保留全部，否则匹配 title 或 project 的小写包含。',
      '排序：pinned 不同的 pinned 在前；同组 updatedAt 降序；再相同用 title.localeCompare。',
      '分桶：按 pinned → age < 24h → age < 7d → 更早 放入 Map，按固定标签顺序输出非空桶。',
    ],
    pitfalls: [
      '直接对入参数组 sort：会改变调用方状态且 React 可能不重渲染。',
      '分桶时按 Map 插入顺序输出：时间分组会随数据顺序乱跳，应固定标签顺序。',
    ],
    interview: '前端业务题常见：如何做虚拟列表、服务端分页与本地搜索的取舍、时间分组的时区问题。',
  },
  'client-kernel': {
    approach: '综合内核把循环、分发、权限、确认、异常隔离与 trace 串成一个闭环：每轮先处理模型消息，再逐个调用做「去重 → 策略 → 审批 → 执行 → 观察」流水线。',
    steps: [
      '每轮记录 assistant 消息与 trace；toolCalls 为空立即返回 final。',
      '每个调用用 name + JSON.stringify(args) 去重；policy 返回 ask 时 await approve(call)，通过记 allow，否则记 deny 并写回权限拒绝观察。',
      '按 deny / 未知工具 / 正常执行三种分支生成 observation，写入 trace 与 role: "tool" 消息。',
      '轮数耗尽返回 max_turns，turns 使用 1 起步的轮次。',
    ],
    pitfalls: [
      'ask 被拒绝后仍然执行工具：审批只是 UI 装饰。',
      '忘记政策阶段传入的是原始 call（包含 name/args/id）：approve 回调依赖这些信息展示给用户。',
    ],
    interview: '这是把前 19 章串起来的综合题；面试中能独立写出这个内核，基本覆盖 Agent 开发实习/初级岗的编码要求。',
  },
  'loop-debug': {
    approach: '排错的方法是逐条对照失败断言与期望行为，而不是通读代码。六个缺陷覆盖了空数组判断、权限执行、await、异常隔离、消息角色与轮次边界。',
    steps: [
      '空数组是 truthy：条件改为 !toolCalls || toolCalls.length === 0 才能正确返回 final。',
      '执行前先看 policy(call) === "deny"；工具未知名与 try/catch 统一转成 { ok: false, error } 观察。',
      '工具执行必须 await，观察以 role: "tool" 写回；turn 从 1 到 maxTurns，trace 与返回的 turns 保持一致。',
    ],
    pitfalls: [
      '只改测试不看行为：例如把 turns 返回成 turn - 1 蒙混过关，真实调用方仍会拿到错误轮次。',
      '在 catch 里返回 ok:true 或吞掉错误：模型无法感知失败，会继续基于空结果推理。',
    ],
    interview: '面试常给一段有 bug 的 Agent 代码要求白板排错；能快速说出每处 bug 的后果（而不是只说「这里少个 await」）是加分项。',
  },
};
