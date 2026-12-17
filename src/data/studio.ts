export interface Milestone {
  chapterId: number;
  stage: string;
  module: string;
  deliverable: string;
  verify: string;
}

export const MILESTONES: Milestone[] = [
  { chapterId: 1, stage: '模型基础', module: '模型适配器与预算器', deliverable: '写一个能估算 Token 并分配上下文预算的模块，为工作台的模型调用打底。', verify: '能保留 system 与当前任务，超预算时按优先级省略并记录 omitted。' },
  { chapterId: 2, stage: '模型基础', module: '结构化决策解析器', deliverable: '把模型自由文本解析为可校验的 JSON 决策，异常时降级为转人工。', verify: '解析器通过 6 类用例：围栏、非法 JSON、未知动作、args 类型等。' },
  { chapterId: 3, stage: '模型基础', module: '流式网关与重试', deliverable: '实现 SSE 流式解析、重试退避、Token 计费，作为工作台的模型网关。', verify: '半包/粘包可正确还原；429 按退避重试；成本按缓存分别计价。' },
  { chapterId: 4, stage: '模型基础', module: '工具协议与批量调度', deliverable: '定义工具 Schema、实现分发器与并行批处理、通用参数校验。', verify: '非法参数不执行；多个调用并发且按 tool_call_id 配对。' },
  { chapterId: 5, stage: '单智能体', module: 'Agent 主循环', deliverable: '写出能调用工具、写回观察、在最终回答或预算上限停止的主循环。', verify: '3 轮退款流程跑通；重复调用触发 stuck；未知工具不崩溃。' },
  { chapterId: 6, stage: '单智能体', module: '上下文组装与记忆', deliverable: '按优先级组装证据、记忆与历史，并生成结构化会话摘要。', verify: '预算内保留高价值信息；摘要包含目标、事实、决定与未决问题。' },
  { chapterId: 7, stage: '单智能体', module: '执行安全与结果治理', deliverable: '为写入工具加幂等键、并发限流，并裁剪长工具输出。', verify: '同 key 并发只执行一次；失败可重试；输出保留头尾并标注截断。' },
  { chapterId: 8, stage: '单智能体', module: '知识库检索（RAG）', deliverable: '把制度文档切块、打分检索并生成带引用的回答与拒答。', verify: '证据不足时明确拒答；引用编号真实且能支撑结论。' },
  { chapterId: 9, stage: '单智能体', module: '评测与回归', deliverable: '实现轨迹评测、计划校验与 pass@k 统计，建立第一份离线评测。', verify: '评测报告包含分项失败原因与通过率，可对比改动前后。' },
  { chapterId: 10, stage: '多智能体', module: '监督者与工作者', deliverable: 'Supervisor 拆解任务并分派 brief，Worker 隔离上下文并行产出证据。', verify: 'Worker 拿不到彼此结果；证据表去重并标记数值冲突。' },
  { chapterId: 11, stage: '多智能体', module: '状态图与检查点', deliverable: '用状态图编排 撰写—核查—修订 环，并为每个节点保存检查点。', verify: '评审不通过能回到撰写；失败恢复不重复执行已完成节点。' },
  { chapterId: 12, stage: '多智能体', module: 'MCP 工具接入', deliverable: '实现 MCP JSON-RPC 路由与多服务器命名空间注册表。', verify: 'initialize / tools/list / tools/call 正常；错误码与 isError 区分正确。' },
  { chapterId: 13, stage: '多智能体', module: '预算、共识与回放', deliverable: '加入统一预算守卫、加权投票与录制回放，控制多智能体成本与分歧。', verify: '超限给出固定顺序原因；未达 quorum 不硬选；回放无需真实服务。' },
  { chapterId: 14, stage: 'Harness', module: '运行时与事件总线', deliverable: '把 Turn 生命周期、事件总线与 Turn 守卫装进工作台内核。', verify: 'UI、审计、指标只订阅事件；终态不可被旧事件改写。' },
  { chapterId: 15, stage: 'Harness', module: '权限引擎与 Hooks', deliverable: '实现路径规范化、通配规则、deny 优先的权限裁决与 PreToolUse 钩子。', verify: 'src/../.env 被拒绝；写锁文件被拒绝；钩子异常 fail-closed。' },
  { chapterId: 16, stage: 'Harness', module: '子智能体、Trace 与门禁', deliverable: '接入子智能体契约、调用树聚合与发布门禁。', verify: '越界文件与超轮次被拒绝；可找出最慢路径；门禁区分阻断与警告。' },
  { chapterId: 17, stage: '客户端', module: '会话状态机与流式渲染', deliverable: '实现会话 Reducer 与渲染缓冲，让流式输出、审批与取消不竞态。', verify: '非法动作被忽略；取消后旧增量不再写入；缓冲合并顺序正确。' },
  { chapterId: 18, stage: '客户端', module: '配置分层与插件扩展', deliverable: '实现配置合并与插件清单校验，支持团队级权限策略。', verify: '权限数组并集去重，deny 最后清理；非法清单一次报出全部问题。' },
  { chapterId: 19, stage: '客户端', module: '命令面板、CLI 与 Diff', deliverable: '实现参数解析、模糊命令面板、会话列表与行级 Diff 视图。', verify: '负数与 -- 透传正确；Diff 可还原新旧文本；搜索排序稳定。' },
  { chapterId: 20, stage: '毕业交付', module: '工作台内核集成与排错', deliverable: '把前 19 个模块装进一个带权限确认、trace 与评测的完整客户端内核。', verify: '综合场景通过全部检查；能定位并修复循环中的 6 个真实缺陷。' },
];

export const WORKBENCH_TOOLS = [
  { name: 'lookup_order', desc: '按订单号查询状态与签收天数', risk: '只读', policy: '自动允许' },
  { name: 'check_policy', desc: '核对退款政策与适用条件', risk: '只读', policy: '自动允许' },
  { name: 'search_kb', desc: '检索制度知识库并返回引用', risk: '只读', policy: '自动允许' },
  { name: 'calculator', desc: '计算金额、折扣与加总', risk: '只读', policy: '自动允许' },
  { name: 'create_refund', desc: '为订单创建退款单（生效写入）', risk: '写入', policy: '需要确认' },
];
