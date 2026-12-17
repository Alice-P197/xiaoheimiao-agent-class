import outputs from './exampleOutputs.json';

export interface CodeExample {
  title: string;
  scenario: string;
  walkthrough: string[];
  takeaway: string;
  python: string;
  javascript: string;
  pythonOutput: string;
  jsOutput: string;
}

const pyModules = import.meta.glob('../examples/ch*.py', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const jsModules = import.meta.glob('../examples/ch*.js', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

type Meta = Omit<CodeExample, 'python' | 'javascript' | 'pythonOutput' | 'jsOutput'>;

const META: Record<number, Meta> = {
  1: {
    title: '手算 Softmax + Top-p 采样：Python 与 JS 输出完全一致',
    scenario: '词表只有 A、B、C、D 四个候选 Token，Logits 为 [2, 1, 0, -1]。温度设为 0.5、Top-p 设为 0.9，用随机数 r = 0.5 选出下一个 Token。',
    walkthrough: [
      '`softmax()` 先除以 temperature，再减去最大值后取 exp，避免溢出；最后归一化得到概率分布。',
      '`top_p()` 按概率降序累加，累计值首次达到 0.9 就停止，只保留 A、B 两个候选，再重新归一化。',
      '最后用累计概率与 r 比较，第一个累计值严格大于 0.5 的候选就是采样结果。',
      '两段代码输出逐字符相同——概率与采样是纯数学，不依赖语言生态。',
    ],
    takeaway: 'Agent 的关键决策步骤把 temperature 设低（甚至 0）以换取确定性；探索性文案再提高温度。动手实现一次，比背十遍公式更牢。',
  },
  2: {
    title: '把模型自由文本解析成可信决策，并安全降级',
    scenario: '模型可能返回带 Markdown 围栏的 JSON、编造白名单之外的动作，甚至直接回一句自然语言。下面依次解析这三种输出，看看分别应该得到什么结果。',
    walkthrough: [
      '`re.sub` / 正则先剥掉首尾的 ```json 围栏和空白，再做 JSON 解析。',
      'JSON 解析失败不抛异常，返回 `escalate` 与原因——这是“宁可转人工，也不猜”的工程底线。',
      '解析成功后继续校验：必须是对象、action 在白名单内、args 必须是对象。',
      '三条样例分别得到：`refund` 正常执行、越权动作转人工、非 JSON 转人工。',
    ],
    takeaway: '结构化输出要经过“清洗 → 解析 → 校验 → 降级”四步，绝不能直接相信模型输出；这也是第 4 章工具分发器的前身。',
  },
  3: {
    title: 'SSE 半包解析与一次请求的真实成本',
    scenario: '服务端发送两个 data 事件和一个 [DONE]，网络把事件切成了两个 chunk；随后计算一次 12 万输入 Token（其中 4 万命中缓存）、2 千输出 Token 的费用。',
    walkthrough: [
      '解析器维护 `buf`，每次拼接新 chunk 后循环寻找 `\\n\\n`，只有完整块才切出来。',
      '第二块跨 chunk 的 `{"delta":"好"}` 被正确拼回，证明“不能按 chunk 直接 split”。',
      '成本公式把输入拆成“未缓存 × 输入价 + 缓存 × 缓存价 + 输出 × 输出价”，最后除以 1,000,000。',
      '40,000 个缓存 Token 只按 0.5 美元/百万计价，最终费用 0.196 美元，比全部按普通输入计费省下约 0.06 美元。',
    ],
    takeaway: '流式、重试、计费是模型 API 工程的三件基本功；解析器必须有缓冲区，成本必须拆开缓存计算。',
  },
  4: {
    title: '并发执行两个工具调用，并让失败可读',
    scenario: '模型一次返回两个工具调用：查询订单与核对政策。Python 用 asyncio.gather、JavaScript 用 Promise.all 并发执行，同时演示参数校验失败与未知工具的处理。',
    walkthrough: [
      '`validate()` 同时检查必填字段与 `amount` 类型，校验在调用处理器之前完成。',
      '`asyncio.gather` / `Promise.all` 并行执行两个工具，总耗时取较慢的那个，结果顺序与输入一致。',
      '校验失败返回“参数校验失败: 缺少 days”，未知工具返回“未知工具: ghost”，两条路径都不会真正执行工具。',
      '两种语言都打印相同三行结果，验证并发与错误规范化的行为一致。',
    ],
    takeaway: '一次回复多个工具调用时要并发执行、按序配对；校验与错误隔离是分发器的职责，不是模型的责任。',
  },
  5: {
    title: '跑完一个 3 轮 Agent 循环：观察写回、最终停止与去重保护',
    scenario: '脚本模拟一个“查询订单 → 核对政策 → 给出结论”的 Agent 循环。每一步都把工具观察写回上下文，第三轮模型不再请求工具，循环以 final 停止。',
    walkthrough: [
      '循环遍历脚本回复：有 `call` 就执行工具并格式化观察，有 `say` 就作为最终回答返回。',
      '`seen` 集合记录 `name + args` 签名，同一调用第二次出现会立即返回 stuck，而不是重复执行。',
      'trace 里记录了每一轮的决策与观察，这就是后面 Harness 可观测性的最小雏形。',
      '输出四行分别对应 3 轮执行与最终停止原因。',
    ],
    takeaway: 'Agent 循环的核心是“模型决定下一步、运行时负责执行与记录、无工具调用即结束”，并且永远要带预算与去重护栏。',
  },
  6: {
    title: '6000 字符装不下时，先装什么、后装什么',
    scenario: '固定部分占 6 个字符，三条证据按分数 0.9/0.7/0.5 排序，记忆与历史按顺序装入，总预算 50 字符。看一次真实的选择过程。',
    walkthrough: [
      '先算固定开销 system + task，再从高分到低分尝试整条装入证据。',
      '证据 e2(20) 入选、e3(15) 放不下被跳过、e1(10) 入选，注意“放不下就跳过，继续试更短的”是这里的策略。',
      '记忆按给定顺序装入；历史从最新往旧装，最后反转回时间顺序输出。',
      '输出清晰列出 evidence、omitted、memories、history 与最终 used。',
    ],
    takeaway: '上下文组装是有优先级的预算分配，不是截断最近 N 条；被省略的内容要记录下来，才能评估是预算不够还是检索错了。',
  },
  7: {
    title: '并发下的幂等执行与工具结果裁剪',
    scenario: '两个相同幂等键 k1 的退款请求同时到达，之后又来一个新 key k2；同时把一段 32 字的日志裁成 16 字保留头尾。',
    walkthrough: [
      '`create_executor` 把“进行中的 Future/Promise”存进缓存，第二个 k1 直接复用，所以 executed 仍为 1。',
      'k2 是新 key，触发第二次真实调用，返回 R-2。',
      '`clip()` 按 Unicode 码点切分，头部 8 字、尾部 8 字，丢弃 16 字，并在中间标注截断数量。',
      '输出中“same key: R-1 R-1 | executed=1”是并发幂等最直观的证据。',
    ],
    takeaway: '幂等执行的要点是缓存 Promise 并在失败时清理；工具输出要裁剪后再回填上下文，完整结果应落盘保存。',
  },
  8: {
    title: '带引用的 RAG 回答：命中、排序与拒答',
    scenario: '知识库有退款到账、发票、退货条件三个片段。先问“退款多久到账”，再问一个知识库里完全没有的“今天天气怎么样”。',
    walkthrough: [
      '`tokenize` 把中文切成相邻两字 bigram、英文数字切成词项，并用 Set 去重。',
      '每个片段用“命中的查询词项数 / 查询词项总数”打分，低于 0.25 的片段不进入结果。',
      '第一问命中 refund-time（0.40），回答以“根据资料：”开头并附引用；第二问没有任何片段过阈值，返回固定拒答与空引用。',
      'Python 与 JS 输出的引用顺序和分数完全一致。',
    ],
    takeaway: 'RAG 不是“检索到就答”：阈值过滤与拒答是一等功能，回答必须能说清依据来自哪一条。',
  },
  9: {
    title: 'Pass@k 无偏估计与轨迹评测',
    scenario: '手算三组 pass@k，再用两条规则（必须调用某工具、回答必须包含关键词）评测一次运行，看看 0.50 分是怎么来的。',
    walkthrough: [
      '`pass_at_k` 在 `n - c < k` 时直接返回 1，否则用 k 次连乘计算比值再取 1 减。',
      '三组结果：pass@2(n=5,c=2)=0.70、pass@5(n=10,c=1)=0.50、pass@2(n=4,c=3)=1.00。',
      '评测器把 mustUse 与 mustInclude 每个条目都算一项检查：共 4 项，失败 2 项，分数 0.50。',
      '失败信息明确写出缺少的工具名与关键词，方便定位问题。',
    ],
    takeaway: '评测要输出“为什么失败”而不只是分数；pass@k 用组合数比值，不要用样本通过率近似。',
  },
  10: {
    title: '两个 Worker 并行产出，再合并证据检测冲突',
    scenario: '市场 Worker 与定价 Worker 并行返回发现；随后的证据表里出现同源同值的重复条目，以及同一指标 199 与 249 的冲突。',
    walkthrough: [
      '`asyncio.gather` / `Promise.all` 同时启动两个 Worker，各自只拿自己的 brief。',
      '`merge_evidence` 用“指标 + 值 + 规范化 URL”作为去重键，重复项计入 duplicates 而不是进入结果。',
      '按指标分组后，同一指标出现多个不同值就记录冲突：主力价格 -> 199, 249。',
      '输出直观展示“发现合并”与“冲突不掩盖”两个治理原则。',
    ],
    takeaway: '多智能体的价值在上下文隔离与并行，风险在重复与静默分歧；证据表必须去重并显式列出冲突。',
  },
  11: {
    title: '一个小状态图：评审不通过就回到撰写节点',
    scenario: '图只有两个节点：draft 起草并递增版本号，review 打分；分数小于 8 就沿条件边回到 draft，达到 8 就走向 END。',
    walkthrough: [
      '`run_graph` 每轮执行节点、浅合并状态、把节点名放进 path，再解析边。',
      '边可以是字符串，也可以是接收状态的函数；review 的出边就是条件边。',
      '第一轮评分 6 回退，第二轮评分 10 达标结束，path 为 draft>review>draft>review。',
      '`max_steps` 是防止状态图无限循环的硬护栏。',
    ],
    takeaway: '把循环、分支与终止条件画进状态图，编排就从“聊天”变成可测试、可恢复的流程工程。',
  },
  12: {
    title: '一次 MCP 会话：初始化、发现工具、调用与错误码',
    scenario: '路由器暴露 add 与一个会抛异常的 boom 工具。依次执行 initialize、tools/list、tools/call(add)、未知工具、boom、未知方法与一条通知消息。',
    walkthrough: [
      '没有 id 的消息是通知，返回 null；jsonrpc 或 method 不合法返回 -32600。',
      'tools/list 只返回名字列表（真实 MCP 还会带 description 与 inputSchema）。',
      'add 成功结果放进 `content: [{type:"text", text:"7"}]`，isError 为 false。',
      '未知工具返回协议错误 -32602；工具内部异常返回 result.isError=true；未知方法 -32601。',
    ],
    takeaway: '记住 MCP 的分层：协议错误放 JSON-RPC error，业务执行失败放 result.isError，这样模型才能读到错误并决策。',
  },
  13: {
    title: '预算守卫与加权共识：用计算替代感觉',
    scenario: '用量为 122000 Token，超出 120000 上限；三个 Worker 投票 A(1)、A(1)、B(3)，法定比例 quorum=0.6。',
    walkthrough: [
      '`check_budget` 按固定顺序逐项比较，只返回真正超限的原因：tokens_exceeded。',
      '`aggregate_votes` 以 confidence 为权重累加：A 得 2，B 得 3，总权重 5。',
      'B 的权重占比 3/5 = 0.60 ≥ quorum，因此共识为 B。',
      '如果想看“未达 quorum 时怎么办”，把 quorum 改为 0.7 就会得到 no_quorum 与 decision=null。',
    ],
    takeaway: '多智能体治理靠可计算规则：预算守卫统一四项资源，加权共识显式处理法定票数、权重与平票。',
  },
  14: {
    title: '一次 Turn 的状态迁移：从 idle 到 done',
    scenario: '依次触发 START、TOOL_CALLS（需要确认）、APPROVE、TOOLS_DONE、FINAL 五个事件，跟踪阶段与轮次变化。',
    walkthrough: [
      '初始 idle；START 进入 thinking 并把 turn 设为 1。',
      'TOOL_CALLS 且 needs_permission 为 true，进入 awaiting_permission；APPROVE 后进入 executing。',
      'TOOLS_DONE 回到 thinking，同时 turn 加 1；FINAL 进入终态 done。',
      '非法事件返回原状态对象——实际代码里这能避免无效重渲染与状态竞态。',
    ],
    takeaway: '用显式状态机描述 Turn 生命周期，比堆叠布尔标志更可靠；不合法迁移直接忽略，终态只能 RESET 离开。',
  },
  15: {
    title: '路径规范化 + 通配匹配 + deny 优先的权限裁决',
    scenario: '用同一套规则（src/** 允许读、**/.env 拒绝、src/** 写入需确认、*.lock 拒绝、secrets/** 拒绝、run_tests 允许）测试六个具体调用。',
    walkthrough: [
      '`read_file src/../.env` 先规范化成 `.env` 再匹配，命中 **/.env 返回 deny。',
      '`write_file src/yarn.lock` 同时命中 allow/ask 规则与 deny 规则，拒绝优先。',
      '`run_tests` 没有 path，只匹配不带 pattern 的规则，返回 allow。',
      '没有规则命中的 `delete_repo` 返回默认的 deny，而不是放行。',
    ],
    takeaway: '安全边界必须是确定性代码：先规范化路径、再匹配通配规则、按 deny > ask > allow 裁决、默认拒绝。',
  },
  16: {
    title: '从 Span 列表找出最慢路径，再跑一次发布门禁',
    scenario: '一棵调用树包含 turn-1、model、tool-batch、search、fetch 五个 span；同时用一份合格但延迟略高于目标的报告过门禁。',
    walkthrough: [
      '先建立 id → children 映射，再按 parent 挂载；找不到父节点的 span 当作根。',
      '深度优先遍历只比较叶子节点：turn-1 > tool-batch > search 合计 10+20+100 = 130ms 最慢。',
      'token 汇总为 400，错误节点为 tool-batch；门禁检查七项硬指标全部通过。',
      'P95 延迟 10000 高于目标 9000 但低于硬上限 12000，只产生 1 条警告，最终 ship。',
    ],
    takeaway: 'Trace 树把排障从“翻日志”变成“沿调用链定位”；发布门禁要区分阻断项与警告项，并正确处理边界。',
  },
  17: {
    title: '驱动一次会话状态机：从发送到工具审批再到完成',
    scenario: '依次派发 SEND、DELTA、ASSISTANT_DONE(带工具)、APPROVE、TOOL_RESULT、DELTA、ASSISTANT_DONE 七个动作，观察状态与消息列表变化。',
    walkthrough: [
      'SEND 只允许在空闲或终态触发，追加用户消息并进入 streaming。',
      'ASSISTANT_DONE 携带工具调用时不会直接完成，而是进入 awaiting_permission，等待用户确认。',
      'APPROVE 进入 tool_running；TOOL_RESULT 写入工具消息并回到 streaming 让模型继续。',
      '最终 done 时共 4 条消息（user、assistant、tool、assistant），draft 清空。',
    ],
    takeaway: '客户端核心是一个不可变 reducer：所有合法迁移写清楚、非法动作返回原对象，界面就不会出现自相矛盾的状态。',
  },
  18: {
    title: '分层配置合并：权限取并集、deny 最后清理',
    scenario: '三层配置：global 定义默认权限与默认 ask，project 增加 **/.env 拒绝，cli 覆盖模型并拒绝 run_command。',
    walkthrough: [
      '`merge_objects` 递归合并普通对象，标量由高优先级覆盖（model 变成 pro）。',
      'allow / ask / deny 属于集合型键，取并集并去重，保留首次出现顺序。',
      '全部合并完成后再清理：deny 中的 run_command 从 ask 中移除，得到 allow 2 条、ask 1 条、deny 3 条。',
      '输出结果清晰展示了“高层可以收紧权限，且 deny 始终覆盖 allow/ask”。',
    ],
    takeaway: '客户端配置分层的关键是区分覆盖与集合并集，并且把 deny 清理放在所有层合并之后，避免低层规则“复活”。',
  },
  19: {
    title: 'CLI 参数解析的边界与 LCS 行级 Diff 回溯',
    scenario: '解析含短别名、负数字面量与 -- 透传的命令行；再对 [a, old, c] 与 [a, new, c] 求最短编辑脚本。',
    walkthrough: [
      '`-p` 通过别名表映射到 prompt；`--max -3` 因数字类型允许负数字面量，被识别为值。',
      '`--` 之后全部进入 positionals，因此 `--literal` 不会被当作未知参数。',
      'Diff 先填 LCS 的 dp 表，再从 (0,0) 回溯：相同输出 equal，否则比较下方与右方 dp 值决定 remove 或 add。',
      '结果 ops 为 equal, remove, add, equal，统计 added=1、removed=1、unchanged=2。',
    ],
    takeaway: '客户端工程题的得分点在边界：参数错误要收集而非中断，Diff 的空串、换行与平局规则要提前定义清楚。',
  },
  20: {
    title: '综合实战：带权限确认与 trace 的迷你客户端内核',
    scenario: '用户问“订单 A-1042 能退款吗”。模型先调用 lookup_order（策略 allow），再调用 refund（策略 ask），但审批函数拒绝，最后模型给出转人工的最终回答。',
    walkthrough: [
      '每轮先判断脚本里是否还有工具调用；没有则写入最终 assistant 消息并返回 final。',
      'lookup_order 被策略放行并执行成功；refund 命中 ask，await approve() 返回 false，决策降级为 deny。',
      '被拒绝的工具不执行，观察写成 `{ok:false, error:"权限拒绝"}`，trace 里记录 decision=deny 与 ok=false。',
      '最终 status=final、turns=3，两段工具记录与最终回答完整可审计。',
    ],
    takeaway: '把循环、工具分发、权限确认、异常隔离与 trace 组合起来，就是一个可运行的专业 Agent 内核——这正是项目工坊里“小黑喵工作台”的心脏。',
  },
};

export function getCodeExample(chapterId: number): CodeExample | null {
  const meta = META[chapterId];
  if (!meta) return null;
  const n = String(chapterId).padStart(2, '0');
  const pyKey = Object.keys(pyModules).find((k) => k.endsWith(`/ch${n}.py`));
  const jsKey = Object.keys(jsModules).find((k) => k.endsWith(`/ch${n}.js`));
  const out = (outputs as Record<string, { python: string; js: string }>)[String(chapterId)] ?? { python: '', js: '' };
  if (!pyKey || !jsKey) return null;
  return {
    ...meta,
    python: pyModules[pyKey],
    javascript: jsModules[jsKey],
    pythonOutput: out.python,
    jsOutput: out.js,
  };
}
