# 小黑喵 Agent 开发小课堂

> 更多项目与工具入口：[小黑喵HUB](https://alice-p197.github.io/)

一套以**代码题练习 + 项目实战**为核心的交互式 Agent 工程教程：**5 个阶段、20 个章节、54 道可运行代码题、40 份可在浏览器里直接编辑运行的 Python × JavaScript 双语言实战、20 个典型案例、15 幅架构图、1 个支持 BYOK 的可交互 Agent 工作台，以及 Python / JavaScript 两套在线运行的毕业内核**。

从大模型如何工作讲起，把单 Agent 彻底讲明白，再进入多智能体、Harness 架构与客户端设计，横向对比 Claude Code、Codex、DSH 与 Antigravity，最后用综合实战与排错题冲刺大厂面试。每一章对应「项目工坊」里的一个里程碑——用 Python 或 JavaScript 两套代码栈在线练习，接入你自己的模型 Key（BYOK），从第 1 章一路搭到第 20 章，得到完整可运行的 Agent 应用。

**在线访问**：<https://alice-p197.github.io/xiaoheimiao-agent-class/>  
**项目工坊（毕业项目）**：<https://alice-p197.github.io/xiaoheimiao-agent-class/#/studio>

---

## 课程地图

| 阶段 | 章节 | 主题 | 代码题 |
| --- | --- | --- | --- |
| I 大模型基础 | 01 | 从 Token 到对话：大模型如何工作 | 上下文预算分配器、采样策略模拟器 |
| | 02 | 提示词、消息协议与结构化输出 | 聊天模板拼装器、决策解析器 |
| | 03 | 模型 API 工程：流式、重试与成本 | SSE 流式解析器、重试与退避策略、Token 成本与预算计算 |
| | 04 | 函数调用与工具协议 | 工具分发器、并行工具批处理、JSON Schema 子集校验器 |
| II 单智能体 | 05 | 单智能体循环 | 最小 Agent 循环、ReAct 文本轨迹解析器、带护栏的循环 |
| | 06 | 上下文工程与记忆 | 上下文组装器、会话记忆摘要器 |
| | 07 | 工具工程与执行安全 | 幂等执行器、并发限流调度器、工具结果裁剪器 |
| | 08 | 记忆与 RAG 检索增强 | 滑动窗口切块器、带引用的检索回答、引用支撑核查器 |
| | 09 | 规划、反思与评测 | 计划 DAG 校验、轨迹评测器、Pass@k 估计与评测汇总 |
| III 多智能体 | 10 | 多智能体协作基础 | 监督者—工作者编排、交接路由与乒乓检测、证据表合并与冲突检测 |
| | 11 | 状态图编排 | 生成—评审—修订环、状态图执行器、检查点与断点恢复 |
| | 12 | Agent 互操作协议：MCP 与 A2A | MCP JSON-RPC 路由处理器、多服务器工具注册与命名冲突 |
| | 13 | 多智能体失败模式与治理 | 预算与截止时间守卫、投票与共识聚合、录制与回放器 |
| IV Harness 架构 | 14 | Harness 总览与运行时循环 | Turn 生命周期状态机、事件总线、Turn 守卫 |
| | 15 | 上下文、权限、沙箱与钩子 | 上下文压缩器、权限规则引擎、Hooks 管线 |
| | 16 | 扩展机制、可观测性与发布门禁 | 子智能体 Brief 与结果契约、调用树与成本聚合、发布门禁 |
| V 客户端设计与面试 | 17 | Agent 客户端架构总览 | 客户端会话 Reducer、流式渲染缓冲器 |
| | 18 | 四大客户端设计对比 | 分层配置合并器、插件清单校验器、命令面板模糊匹配 |
| | 19 | 客户端工程实战 | CLI 参数解析器、行级 Diff 生成器、会话列表搜索排序与分组 |
| | 20 | 面试冲刺与综合实战 | 迷你客户端内核、修复 Agent 循环的六个缺陷 |

每章还包含：学习目标、案例拆解、可复制的代码块、本章要点与延伸阅读。

## 特点

- **项目工坊：从零搭出一个小黑喵 Agent 工作台**（`#/studio`）：
  - 页面内直接运行的**工作台实时演示**（`Workbench.tsx` + `workbenchEngine.ts`）：三栏客户端界面，会话列表、流式对话、审批卡片、深色运行轨迹、工具权限表与 Token 预算。支持查订单、核对退款政策、计算金额与含税价、检索制度知识库；`create_refund` 命中 `ask` 策略时暂停并弹出确认卡，**允许**会生成退款单 `R-1042` 并写入 trace，**拒绝**则明确回答「未创建任何退款单」，`calculator`、`search_kb` 等只读工具自动执行。支持新建/切换会话、停止运行、拒绝后状态保持一致。
  - **20 个里程碑**：每章一个可验收的交付模块（模型适配器与预算器、结构化决策解析器、流式网关、工具注册表、Agent 主循环、上下文组装、幂等与裁剪、RAG、评测、Supervisor/Worker、状态图、MCP、预算与回放、运行时事件总线、权限引擎、Trace 与门禁、会话状态机、配置分层、命令面板、内核集成），完成章节后自动点亮；集齐 20 个里程碑解锁毕业证书。
  - **BYOK 模型接入**（Bring Your Own Key）：在工坊里选择服务商（OpenAI / DeepSeek / 自定义 OpenAI 兼容接口），填写 Base URL、模型与 API Key 并启用后，工作台改由**你的模型**驱动：浏览器直接向你的接口发起流式 Chat Completions 请求，模型自行决定调用 5 个工具，`create_refund` 仍然弹出确认卡，允许/拒绝、trace、Token 用量与（已知模型的）费用估算全部照常。密钥只保存在当前浏览器（可选 `localStorage` 记住或仅 `sessionStorage` 当前标签页有效），**不会上传到本站服务器**，也不写入 trace，可一键清除；401/404/429 与跨域失败都会给出明确提示。
  - **毕业内核：Python 与 JavaScript 两套代码栈在线运行**（`capstone.py` / `capstone.js`，结构一一对应、离线输出完全一致）：单文件包含工具注册表、参数校验、`allow/ask` 权限策略、人工确认、Agent 主循环、离线脚本模型与 BYOK 直连。在页面里可以直接编辑、按 `Ctrl/⌘ + Enter` 或点按钮运行：「离线自测」不需要 Key；「用我的 Key 运行」时 Python 版通过 Pyodide 的 `pyfetch`、JavaScript 版通过沙箱内 `fetch`，直接用你填写的 Key 请求你的模型完成同样的任务（含拒绝写入分支）。
  - **从第 1 章到第 20 章的一条完整路线**：20 个里程碑卡片 → 每章正文、代码实验与「双语言代码实战」→ 工坊路线图（准备模型 → 逐章学习 → 点亮里程碑 → 用两套代码栈跑通毕业内核）→ 毕业证书。本地 CLI 项目已按用户要求移除，所有练习与项目都可以在浏览器里完成。
- **Python × JavaScript 双语言代码实战（可在线编辑运行）**：20 章每章一组同一算法的两种实现（`src/examples/chXX.py` 与 `.js`），共 40 份可运行示例，全部由 `scripts/verify-examples.mjs` 分别用真实 Python 与 Node 执行并比对输出。页面上的每张卡片都是 **CodeMirror 编辑器**（Python 语法高亮 + JavaScript 语法高亮），可以修改代码后点击「运行」：Python 由浏览器内的 **Pyodide** 运行时执行（首次运行从 CDN 加载约 10 MB，之后复用），JavaScript 在隔离沙箱中执行，运行结果与已验证的参考输出逐行比对并显示「与参考输出一致 / 输出与参考不同 / 运行出错」。每章还配「逐行看懂」「工程落地」「深度精讲」与全部 54 道题的精讲面板。
- **实验输出不再留白**：代码题的「输出」标签页在没有 `console.log()` 时也会展示结构化的运行摘要与逐项断言详情（通过数、耗时、失败原因），而不是空的「暂无输出」。
- **54 道可运行代码题，每题都配「题解精讲」**：题目说明、初始代码、运行、逐项断言（共 301 项检查）、提示、参考答案、重置确认之外，新增「精讲」面板：**解题思路、关键步骤、常见坑、面试延伸**四个部分，全部 54 题均已覆盖，帮助学习者理解「为什么这样写」而不是只对答案。
- **每章「深度精讲」**：20 章各配一组**数字例 / 推演**（手算采样、SSE 切包、成本账、预算分配、检索打分、Pass@k、评审与断点恢复、路径权限判定、发布门禁、会话状态、参数解析、Diff 回溯、系统设计时间分配等）、**常见误区**（每条解释错误原因与正确做法）和 **3 道面试追问 + 参考答案**（共 60 组问答，可先思考再展开）。
- **真正从零到面试**：从 Token 预测与采样讲起，覆盖大模型 API 工程、工具调用、单 Agent、RAG、评测、多智能体、状态图、MCP、Harness、客户端设计、系统设计与排错。
- **客户端对比 + 真实界面截图**：第 18 章收录 4 款客户端共 10 张官方界面截图（Claude Code 3 张、Codex 1 张、DSH 3 张、Antigravity 3 张），支持点击放大查看；每张图配「看什么」说明，并附来源链接与版权说明（截图用于教学对比，版权归各产品官方所有）。随后从形态、运行时、安全模型、扩展、上下文、会话与配置六个维度给出对比矩阵、设计启示与选型案例。产品迭代很快，文中已注明基于截至 2026 年的公开资料，具体以各官方文档为准。
- **学习进度**：章节完成状态、实验通过记录与草稿代码保存在浏览器本地，支持一键重置。
- **响应式与无障碍**：桌面三栏阅读、移动端抽屉导航、键盘可操作、`prefers-reduced-motion` 下关闭自动播放与动效。

## 本地运行

需要 Node.js 20+（开发环境使用 Node 24）；运行双语言示例本地校验需要 Python 3.10+（开发环境使用 Python 3.14）。站点本身是纯前端静态文件；**在线运行 Python** 依赖浏览器首次运行从 `cdn.jsdelivr.net`（备用 `fastly.jsdelivr.net`）加载 Pyodide 0.28.3 运行时；**BYOK 真实模型**需要能访问你填写的模型接口并允许浏览器跨域（CORS）。

```powershell
npm install
npm run dev        # 本地开发
npm run build      # 类型检查 + 生产构建到 dist/
npm run preview    # 预览构建产物（默认 http://localhost:4173/）
```

## 验证

```powershell
# 1. 在 Node 中校验全部 54 道题：参考答案必须全过，初始代码必须失败（301 项断言）
npm run verify:labs

# 2. 用真实 python 与 node 分别运行 20 章双语言示例 + capstone 毕业内核，比对两边输出并写入 src/data/exampleOutputs.json
npm run verify:examples

# 3. 浏览器端到端检查（需先启动 npm run preview；本地预览时会自动启动一个本地 mock 模型接口测试 BYOK）
node scripts/e2e.mjs   # 自动查找 Chrome/Edge，或设置 CHROME_PATH
```

`scripts/e2e.mjs` 会检查首页与项目工坊横幅、全部 20 章、54 道题的「初始失败 → 应用答案 → 全部通过」、15 幅图与对比表渲染、每章双语言代码实战（Python + JavaScript 两张卡、真实非空输出、逐行看懂、工程落地）、**浏览器内真实运行**（第 1 章 Python 经 Pyodide 运行、JavaScript 沙箱运行，第 4 章 Python `asyncio` 运行，均与参考输出一致）、每章深度精讲（数字例 + 误区 + 3 个追问）、题目精讲面板与代码题输出摘要、客户端截图加载与点击放大/ESC 关闭、项目工坊 BYOK 设置面板、两套代码栈说明与 4 步路线、20 个里程碑、工作台演示交互（退款审批允许/拒绝、会话隔离、金额计算、知识库检索、trace 与预算更新）、**毕业内核**（Python 与 JavaScript 离线自测输出完全一致）、**BYOK 全链路**（本地预览时：错误 Key 返回 401 并在对话与 trace 中明确报错且不执行工具；正确 Key 时工作台走流式工具循环并弹出确认卡；Python 内核经 Pyodide 直连模型、JavaScript 内核在沙箱内直连模型并验证拒绝分支；清除密钥后回到演示引擎并从浏览器存储移除）、进度持久化、目录弹层、重置进度、移动端布局与无障碍动效设置，并输出截图到 `screenshots/`（已忽略提交）。

> 说明：E2E 中的 BYOK 测试使用本地 mock 模型接口与假 Key `test-key-local`，不会联系任何真实模型服务；线上 HTTPS 页面无法请求 `http://127.0.0.1`，因此对线上站点运行时该段会自动跳过。真实服务商的流式/工具调用协议按 OpenAI Chat Completions 兼容格式实现；少数不识别 `stream_options` 的兼容服务会自动去掉该参数重试一次。

## 部署到 GitHub Pages

站点使用相对路径与 Hash 路由（`#/chapter/18`），可直接部署在任意子路径下。

```powershell
npm run deploy     # 构建并推送到 gh-pages 分支
```

在仓库 **Settings → Pages** 中选择 `gh-pages` 分支的根目录。仓库已包含 `.nojekyll`。

## 项目结构

```text
xiaoheimiao-agent-class/（本地目录：work/agent-dev-mastery）
├─ src/
│  ├─ App.tsx                 路由、学习进度、弹窗、Toast
│  ├─ components/
│  │  ├─ Home.tsx             首页：Hero、项目工坊横幅、五阶段课程地图、典型应用
│  │  ├─ Studio.tsx           项目工坊页（#/studio）：BYOK 设置、工作台、里程碑、两套代码栈路线、毕业内核
│  │  ├─ ByokPanel.tsx        BYOK 模型接入面板（服务商 / Base URL / 模型 / API Key / 记住方式）
│  │  ├─ Workbench.tsx        页面内实时 Agent 工作台（演示引擎 + BYOK 真实模型，会话 / 对话 / 轨迹与预算三栏）
│  │  ├─ CapstoneLab.tsx      毕业内核工作区：Python / JavaScript 切换、离线自测、用我的 Key 运行
│  │  ├─ ChapterView.tsx      章节页：头部、正文、双语言实战、深度精讲、要点、翻页
│  │  ├─ CodeExamples.tsx     每章 Python × JavaScript 可编辑代码卡：在线运行、输出比对、逐行看懂、工程落地
│  │  ├─ Blocks.tsx           自定义 Markdown 块渲染（含表格）
│  │  ├─ ClientGallery.tsx    第 18 章客户端截图画廊与大图查看
│  │  ├─ DeepDive.tsx         每章「数字例 / 常见误区 / 面试追问」组件
│  │  ├─ Lab.tsx              代码题工作台（含精讲面板与运行摘要输出）
│  │  ├─ CodeEditor.tsx       CodeMirror 6 编辑器
│  │  ├─ CodeBlock.tsx        静态代码块与复制
│  │  ├─ Diagrams.tsx         15 幅内联 SVG 架构图
│  │  ├─ HeroLoop.tsx         首页可步进的 Agent trace 演示
│  │  ├─ Sidebar.tsx / TopBar.tsx / Footer.tsx
│  │  └─ Icon.tsx             内联图标集
│  ├─ data/
│  │  ├─ course.ts            5 个阶段、20 章元数据与解析入口
│  │  ├─ labs.ts              54 道题的元数据 + 代码加载
│  │  ├─ labGuides.ts         54 道题的题解精讲（思路/步骤/常见坑/面试延伸）
│  │  ├─ deepdive.ts          20 章深度精讲（数字例/误区/面试追问与答案）
│  │  ├─ examples.ts          双语言示例元数据（场景、逐行看懂、工程落地）与加载
│  │  ├─ exampleOutputs.json  由 verify-examples 生成的真实运行输出
│  │  ├─ studio.ts            20 个里程碑与工作台工具清单
│  │  ├─ chapters/ch01.md…    20 章正文
│  │  └─ labs 语法见下方
│  ├─ examples/ch01.py…       20 章双语言示例（每章 .py + .js，共 40 份）
│  ├─ examples/capstone.py    毕业内核 · Python 代码栈（工具 / 权限 / 主循环 / 离线自测 / BYOK 直连）
│  ├─ examples/capstone.js    毕业内核 · JavaScript 代码栈（与 Python 版结构对应、离线输出一致）
│  ├─ labs/<lab-id>.js        54 个单文件题目
│  ├─ lib/
│  │  ├─ runner.ts            iframe 沙箱运行器（支持 ctx 注入、可选网络、自定义超时）
│  │  ├─ pyRunner.ts          浏览器内 Python 运行时：Worker + Pyodide 0.28.3（CDN，含备用源与超时回收）
│  │  ├─ byok.ts              BYOK 配置存储、服务商预设、定价与流式 Chat Completions 客户端
│  │  ├─ byokEngine.ts        BYOK 真实模型主循环（工具调用、审批、trace、用量）
│  │  ├─ markdown.ts          章节 Markdown 解析器
│  │  ├─ workbenchEngine.ts   工作台演示引擎 + 共享工具实现 / 权限策略 / OpenAI 工具声明
│  │  └─ highlight.ts         Prism 代码高亮（JS + Python）
│  ├─ runner/runtime.js       沙箱内注入的 MockLLM / Agent
│  └─ styles/                 tokens / base / layout / home / content / lab / studio
├─ scripts/
│  ├─ verify-labs.mjs         Node 端题目校验
│  ├─ verify-examples.mjs     运行 20 章 Python/JS 示例 + capstone 并比对输出
│  └─ e2e.mjs                 浏览器端到端检查（含本地 mock 模型接口的 BYOK 全链路）
├─ public/                    favicon、.nojekyll、clients/（10 张客户端官方截图）
└─ docs/STATUS.md             项目交接
```

## 编写新章节与新题目

### 1. 章节 Markdown

章节正文位于 `src/data/chapters/chXX.md`，在 `src/data/course.ts` 中登记元数据。支持以下自定义语法：

````markdown
## 3.1 小节标题

普通段落，支持 **加粗**、`行内代码` 与 [链接](https://example.com)。

- 无序列表
1. 有序列表（自动编号为 01、02…）

| 列 A | 列 B |
| --- | --- |
| 单元格 | 单元格 |

```js title="dispatcher.js"
// 带文件名与复制的静态代码块
```

> [!INSIGHT] 标题
> 提示内容；也支持 [!WARNING] 与 [!NOTE]。

:::diagram harness-architecture
caption: 图 14-1　可选图注。
:::

:::case 案例标题
- 业务场景：……
- 架构：……
:::

:::lab lab-id
:::
````

### 2. 题目文件

每道题是一个 `src/labs/<id>.js` 文件，用三行标记分成三段：

```js
// @starter
// 初始代码（必须至少有一个检查失败）

// @solution
// 参考答案（必须通过全部检查）

// @tests
// 断言用例，与用户代码处于同一作用域
// 可用：await check(name, fn)、assert(cond, msg)、assertEqual(actual, expected, msg)
// 以及全局 MockLLM、Agent
```

在 `src/data/labs.ts` 的 `seeds` 中登记 `id`、`chapterId`、`title`、`difficulty`、`minutes`、`brief`、`goals`、`hints`。新增后运行：

```powershell
npm run verify:labs
```

### 3. 新架构图

在 `src/components/Diagrams.tsx` 中新增组件并注册到 `DIAGRAMS`，即可通过 `:::diagram <name>` 引用。

## 说明

- 正文中的框架、协议、论文与产品资料见各章「延伸阅读」；代码为教学目的做了最小化实现，侧重架构与工程约束，不替代生产级库。
- 代码实验与双语言 JavaScript 示例运行在 `sandbox="allow-scripts"` 的隔离 iframe 中，默认附带禁止网络的 CSP，模型由 `MockLLM` 脚本化模拟。只有「毕业内核」的 JavaScript 版在勾选真实模型运行时才允许该 iframe 发起网络请求（`connect-src *`），且请求只发往用户在 BYOK 设置里填写的 Base URL。
- **BYOK 与密钥**：API Key 只保存在用户自己的浏览器存储中（勾选「记住」写入 `localStorage`，否则只写入 `sessionStorage`），由浏览器直接随请求发送到用户填写的模型接口；本站没有后端，也不会上传、记录或回显密钥；运行轨迹中只显示模型名与 Base URL，不包含 Key。点击「清除密钥」会立即从浏览器存储移除并回到内置演示引擎。
- **在线 Python**：由 Pyodide 0.28.3 在独立的 Web Worker 中执行（首次从 jsDelivr 加载，失败时尝试 fastly 镜像），运行超时会销毁 Worker 并提示；Python 用户代码与 `capstone.py` 都在本地浏览器内执行，不会上传。
- 第 18 章关于客户端的描述基于公开文档、开源仓库与社区资料整理，产品细节可能随版本变化，请以官方文档为准。
- `public/clients/` 中的界面截图来自 Claude Code（code.claude.com）、Codex（github.com/openai/codex README）、DSH（deepseek.com/harness 与官方仓库文档）、Antigravity（antigravity.google/docs/overview）的公开页面，仅用于教学对比与架构分析，版权归各产品官方所有；如官方要求下架可替换为链接。
- 界面文案遵循简洁的软件产品规范；教程正文与实验说明不受此限。

## License

MIT
