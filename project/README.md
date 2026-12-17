# 小黑喵 Agent 工作台（本地 Python 项目）

这是「小黑喵 Agent 开发小课堂」的毕业项目：一个**能直接运行**的 Agent 应用，带工具注册表、权限确认、Trace 与成本计量。

- `project/xiaohei_agent.py`：零第三方依赖的 Python 实现（仅用标准库，Python 3.10+）。
- `src/lib/workbenchEngine.ts` + `src/components/Workbench.tsx`：同一架构的 JavaScript 版本，直接运行在教程站点的「项目工坊」页面里。
- 教程站点：<https://alice-p197.github.io/xiaoheimiao-agent-class/#/studio>

网页版负责「看得见」：流式输出、审批卡片、运行轨迹与预算实时更新。本目录的 Python 版负责「带得走」：同样的工具、同样的 `allow / ask` 权限策略、同样的 trace，可以在自己的终端里运行、调试、继续扩展。

---

## 1. 三分钟跑起来

```bash
# 1. 确定性演示：不需要网络与 API Key
python project/xiaohei_agent.py --demo

# 2. 拒绝写入：验证「用户拒绝时不产生任何副作用」
python project/xiaohei_agent.py --demo --deny

# 3. 机读输出：便于写自己的评测脚本
python project/xiaohei_agent.py --demo --json

# 4. 运行自测（离线，11 个用例）
python -X utf8 -I project/test_xiaohei_agent.py
```

演示模式会完整走一遍退款流程：

```text
[演示模式] 任务：订单 A-1042 能退款吗？
引擎：确定性脚本模拟模型决策（真实模型请加 --live 并设置 OPENAI_API_KEY）

  · [assistant] 理解目标并规划 — 识别意图：退款申请 → 查询订单 → 核对政策 → 写入前确认 → 生成答复
  ✓ [permission] 权限判定：allow — lookup_order · 只读 · 自动允许
  · [tool] 调用 lookup_order — {"orderId": "A-1042"}
  ✓ [result] 观察结果 — {"orderId": "A-1042", "status": "delivered", "days": 3, "amount": 59, "category": "数码"}
  · [assistant] 决定下一步 — 订单已签收 3 天，继续调用 check_policy 核对政策
  ✓ [permission] 权限判定：allow — check_policy · 只读 · 自动允许
  · [tool] 调用 check_policy — {"category": "数码", "days": 3}
  ✓ [result] 观察结果 — {"eligible": true, "rule": "7 天无理由退货", "windowDays": 7, "category": "数码"}
  · [assistant] 决定下一步 — 符合 7 天无理由退货，准备调用 create_refund（写入前需要确认）
  ? [permission] 等待用户确认：ask — create_refund · 生效写入 · 需要人工确认

  ┌─ 需要你的确认 [create_refund] ─────────────────────────────
  │ 原因：调用 create_refund 将产生生效写入，参数：{"orderId": "A-1042", "amount": 59, "reason": "七天无理由"}
  │ 写入内容：{"orderId": "A-1042", "amount": 59, "reason": "七天无理由"}
  │ 演示模式自动允许（加 --deny 可模拟用户拒绝）
  └────────────────────────────────────────────────────

  ✓ [permission] 用户已允许执行 — create_refund · 生效写入
  · [tool] 调用 create_refund — {"orderId": "A-1042", "amount": 59, "reason": "七天无理由"}
  ✓ [result] 观察结果 — {"refundId": "R-1042", "orderId": "A-1042", "amount": 59, "reason": "七天无理由", "status": "created", "eta": "3 个工作日内原路退回"}
  · [final] 最终回答 — 退款单已创建并告知到账时效

────────────────────────────────────────────────────────────────
最终回答：
  已为订单 A-1042 创建退款单（单号 R-1042，金额 59 元）。审核通过后预计 3 个工作日内原路退回，请留意短信通知。

运行摘要：
  轮次：4　估算 Tokens：1024　估算成本：$0.0002
  已创建退款单：{"R-1042": {...}}
  权限策略：lookup_order=allow　check_policy=allow　search_kb=allow　calculator=allow　create_refund=ask
```

加上 `--deny` 后，最终回答变为「已取消退款申请，没有创建任何退款单，订单 A-1042 保持『已签收』状态」，摘要里显示「无（未发生任何写入）」。

> 说明：`--demo` 用脚本模拟模型的工具决策（这是「确定性」的来源），Token 数为估算值；接入真实模型后 Token 与费用取自接口返回的 `usage`。

---

## 2. 接入真实模型

任何兼容 OpenAI Chat Completions 协议的接口都可以（OpenAI、DeepSeek、通义、本地 vLLM / Ollama 等）。**密钥只从环境变量读取，不要写进代码或提交到仓库。**

```bash
export OPENAI_API_KEY="sk-..."                                # 必填
export OPENAI_BASE_URL="https://api.openai.com/v1"           # 可选
export OPENAI_MODEL="gpt-4o-mini"                            # 可选

python project/xiaohei_agent.py --live --task "订单 A-1042 能退款吗？"
python project/xiaohei_agent.py --live --task "退款多久到账？"
python project/xiaohei_agent.py --live --task "帮我算一下 (199 + 249) * 1.15"
python project/xiaohei_agent.py --live --task "订单 B-2088 能退款吗？" --deny
```

PowerShell 写法：

```powershell
$env:OPENAI_API_KEY = "sk-..."
python project/xiaohei_agent.py --live --task "订单 A-1042 能退款吗？"
```

`--live` 模式下：

- 把 5 个工具以 `tools` 字段交给模型，模型返回 `tool_calls` 时逐个做参数校验与权限判定，再把观察结果以 `role: "tool"` 写回消息，进入下一轮，直到模型不再调用工具或达到 `--max-turns`。
- `create_refund` 命中 `ask` 策略：默认在终端打印写入内容并询问 `允许执行？[y/N]`。`--yes` 自动允许（脚本/CI），`--deny` 自动拒绝。
- 模型返回的 `usage.prompt_tokens / completion_tokens` 会累加到摘要，费用按演示单价（$0.15 / $0.60 每百万 Token）估算。
- 网络或鉴权失败会给出明确错误并以退出码 1 结束；未设置 `OPENAI_API_KEY` 时提示改用 `--demo`。

---

## 3. 架构：五个分区对应课程模块

`project/xiaohei_agent.py` 按职责分成六段，可以直接对照教程章节阅读和改造：

| 分区 | 代码位置 | 职责 | 对应章节 |
| --- | --- | --- | --- |
| 1. 数据与知识库 | `ORDERS` / `REFUNDS` / `KB` | 演示用订单、退款单、制度条文 | 第 8 章 RAG |
| 2. Trace 与用量 | `Tracer` / `TraceEntry` / `Usage` | 事件流、Token 与费用计量 | 第 3、16 章 |
| 3. 工具实现 | `tool_*` / `_CalcParser` | 只读查询、计算器、写入退款单 | 第 4、7 章 |
| 4. 工具注册表与策略 | `ToolSpec` / `TOOLS` / `validate` | Schema、参数校验、`allow` / `ask` 分级 | 第 4、15 章 |
| 5. Agent 内核 | `Agent.call_tool` / `run_demo` / `run_live` | 权限裁决、审批、主循环、消息历史 | 第 5、14、17 章 |
| 6. 命令行入口 | `make_approver` / `main` | 演示/真实模式、审批交互、摘要与 JSON 输出 | 第 19 章 |

几个值得注意的设计决定：

- **权限判定在参数校验之后、工具执行之前。** 参数不合法的 `create_refund` 根本不会弹确认框，也不会产生写入。
- **工具异常不会让进程崩溃。** 异常被包装成 `{"ok": false, "error": ...}` 作为观察结果交还给模型，由模型决定怎么向用户解释。
- **拒绝是正常路径。** `ask` 工具被拒绝时返回 `{"ok": false, "error": "用户拒绝执行，未产生任何写入"}`，trace 同时记录「用户拒绝执行」，订单保持原状态。
- **计算器不用 `eval`。** `_CalcParser` 是递归下降解析器，只接受数字、括号与四则运算符；除零、括号不匹配、非法字符都返回结构化错误。
- **未知工具直接拒绝。** 模型幻觉出一个不存在的工具名时，权限层返回 `未知工具 xxx`，不会执行任何东西。
- **同一套行为有两份实现。** 浏览器里的 `src/lib/workbenchEngine.ts` 和这里的 Python 版保持同样的工具名、策略、观察结果结构和拒绝语义，方便互相印证。

---

## 4. 按章节继续搭建：20 个里程碑

教程的「项目工坊」页把这 20 个模块列为可打勾的里程碑。本站工作台已经内置了其中的核心骨架，你可以按顺序把它们逐块替换成自己的实现：

| # | 章节主题 | 你要交付的模块 | 在本项目中的落点 / 验收方式 |
| --- | --- | --- | --- |
| 01 | Token 与上下文预算 | 模型适配器与预算器 | 给 `Usage` 加 prompt 预算上限，超限时按优先级裁剪历史消息 |
| 02 | 结构化输出 | 决策解析器 | 解析 `tool_calls` 时容忍围栏/尾逗号，非法输出降级为转人工 |
| 03 | 流式、重试与成本 | 流式网关 | `_chat` 改为 `stream=True` 解析 SSE，429 按退避重试，按缓存分别计价 |
| 04 | 工具调用协议 | 工具注册表与校验 | 已有 `ToolSpec` / `TOOLS`；扩展为按 `tool_call_id` 配对与批量执行 |
| 05 | Agent 主循环 | 循环 + 终止条件 | 已有 `run_live`；加入重复调用检测（stuck）与最大步数 |
| 06 | 上下文工程 | 记忆与会话摘要 | 超过 `--max-turns` 时把历史压成「目标/事实/决定/未决」摘要 |
| 07 | 执行安全与治理 | 幂等键与输出裁剪 | `create_refund` 增加幂等键；长观察结果保留头尾并标注截断 |
| 08 | 检索增强生成 | 切块、召回、引用、拒答 | `tool_search_kb` 目前是关键词匹配；换成打分排序与引用校验 |
| 09 | 评测与回归 | 轨迹评测 | 用 `--json` 输出写一批用例，统计通过率与失败原因 |
| 10 | 多智能体协作 | Supervisor + Worker | 拆一个 `research` Worker，隔离上下文并行检索 KB 并汇总 |
| 11 | 状态图编排 | 撰写—核查—修订环 | 把退款流程重写为节点图，保存检查点以支持中断恢复 |
| 12 | MCP 协议 | JSON-RPC 工具接入 | 把 `TOOLS` 注册表改为 MCP 客户端，支持多服务器命名空间 |
| 13 | 预算共识与回放 | 预算守卫 + 录制回放 | 给 `Agent` 加截止时间；把 `--json` 的 trace 作为回放输入 |
| 14 | Harness 运行时 | Turn 生命周期与事件总线 | `Tracer` 改成发布/订阅总线，UI、审计、指标只订阅事件 |
| 15 | 权限引擎 | 路径规则、deny 优先、Hooks | 把 `policy` 字段扩展为规则表达式与执行前钩子 |
| 16 | 子智能体与可观测性 | 调用树与门禁 | 给 trace 加 `parent_id` / `duration_ms`，聚合出最慢路径 |
| 17 | 客户端状态机 | 会话 Reducer | 参考 `Workbench.tsx`，用状态机管理 idle → thinking → ask → done |
| 18 | 插件与配置 | 分层配置合并 | 支持从 `xiaohei.config.json` 读取模型、工具与权限覆盖 |
| 19 | 命令行与 Diff | 参数解析与命令面板 | 在 `argparse` 基础上加子命令 `chat` / `replay` / `eval` |
| 20 | 集成与排错 | 完整客户端内核 | 把以上模块接进一个入口，并补齐 `test_xiaohei_agent.py` 的覆盖 |

网页端每一章末尾的「双语言代码实战」都提供同一算法的 Python 与 JavaScript 实现及真实运行输出；`project/xiaohei_agent.py` 是把这些零件组装成应用之后的成品起点。

---

## 5. 目录与测试

```text
project/
├── xiaohei_agent.py        # 主程序：工具、策略、Agent 内核、CLI
├── test_xiaohei_agent.py   # 离线自测：工具、权限、审批、拒绝、JSON 输出
└── README.md               # 本文件
```

```bash
python -X utf8 -I project/test_xiaohei_agent.py   # 11 个用例，全部离线
npm run verify:labs                                # 校验站点 54 道代码题
npm run verify:examples                            # 分别用 python 与 node 运行 20 组双语言示例并比对输出
```

## 6. 安全边界

- 不执行模型生成的任意代码；`calculator` 使用解析器而非 `eval`。
- 写入类工具只有 `create_refund`，策略为 `ask`，必须显式允许；未知工具与非法参数直接拒绝。
- 真实模式只从环境变量读取 `OPENAI_API_KEY`，不落盘、不写入 trace。
- `REFUNDS` 等状态只在进程内存中，退出即清空，适合练习与演示，不要直接当作生产账本使用。
