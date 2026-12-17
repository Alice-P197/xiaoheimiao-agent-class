# 小黑喵 Agent 开发小课堂

一套以**代码题练习**为核心的交互式 Agent 工程教程：**5 个阶段、20 个章节、54 道可运行代码题、20 个典型案例、15 幅架构图**。

从大模型如何工作讲起，把单 Agent 彻底讲明白，再进入多智能体、Harness 架构与客户端设计，横向对比 Claude Code、Codex、DSH 与 Antigravity，最后用综合实战与排错题冲刺大厂面试。

**在线访问**：<https://alice-p197.github.io/xiaoheimiao-agent-class/>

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

- **54 道可运行代码题，每题都配「题解精讲」**：题目说明、初始代码、运行、逐项断言（共 301 项检查）、提示、参考答案、重置确认之外，新增「精讲」面板：**解题思路、关键步骤、常见坑、面试延伸**四个部分，全部 54 题均已覆盖，帮助学习者理解「为什么这样写」而不是只对答案。
- **每章「深度精讲」**：20 章各配一组**数字例 / 推演**（手算采样、SSE 切包、成本账、预算分配、检索打分、Pass@k、评审与断点恢复、路径权限判定、发布门禁、会话状态、参数解析、Diff 回溯、系统设计时间分配等）、**常见误区**（每条解释错误原因与正确做法）和 **3 道面试追问 + 参考答案**（共 60 组问答，可先思考再展开）。
- **真正从零到面试**：从 Token 预测与采样讲起，覆盖大模型 API 工程、工具调用、单 Agent、RAG、评测、多智能体、状态图、MCP、Harness、客户端设计、系统设计与排错。
- **客户端对比 + 真实界面截图**：第 18 章收录 4 款客户端共 10 张官方界面截图（Claude Code 3 张、Codex 1 张、DSH 3 张、Antigravity 3 张），支持点击放大查看；每张图配「看什么」说明，并附来源链接与版权说明（截图用于教学对比，版权归各产品官方所有）。随后从形态、运行时、安全模型、扩展、上下文、会话与配置六个维度给出对比矩阵、设计启示与选型案例。产品迭代很快，文中已注明基于截至 2026 年的公开资料，具体以各官方文档为准。
- **学习进度**：章节完成状态、实验通过记录与草稿代码保存在浏览器本地，支持一键重置。
- **响应式与无障碍**：桌面三栏阅读、移动端抽屉导航、键盘可操作、`prefers-reduced-motion` 下关闭自动播放与动效。

## 本地运行

需要 Node.js 20+（开发环境使用 Node 24）。

```powershell
npm install
npm run dev        # 本地开发
npm run build      # 类型检查 + 生产构建到 dist/
npm run preview    # 预览构建产物（默认 http://localhost:4173/）
```

## 验证

```powershell
# 1. 在 Node 中校验全部 54 道题：参考答案必须全过，初始代码必须失败
npm run verify:labs

# 2. 浏览器端到端检查（需先启动 npm run preview）
node scripts/e2e.mjs   # 自动查找 Chrome/Edge，或设置 CHROME_PATH
```

`scripts/e2e.mjs` 会检查首页、全部 20 章、54 道题的「初始失败 → 应用答案 → 全部通过」、15 幅图与对比表渲染、每章深度精讲（数字例 + 误区 + 3 个追问）、题目精讲面板、客户端截图加载与点击放大/ESC 关闭、进度持久化、目录弹层、重置进度、移动端布局与无障碍动效设置，并输出截图到 `screenshots/`（已忽略提交）。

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
│  │  ├─ Home.tsx             首页：Hero、五阶段课程地图、典型应用
│  │  ├─ ChapterView.tsx      章节页：头部、正文、要点、参考、翻页
│  │  ├─ Blocks.tsx           自定义 Markdown 块渲染（含表格）
│  │  ├─ ClientGallery.tsx    第 18 章客户端截图画廊与大图查看
│  │  ├─ DeepDive.tsx         每章「数字例 / 常见误区 / 面试追问」组件
│  │  ├─ Lab.tsx              代码题工作台（含精讲面板）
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
│  │  ├─ chapters/ch01.md…    20 章正文
│  │  └─ labs 语法见下方
│  ├─ 注：public/clients/ 存放 10 张客户端官方截图（WebP/PNG）
│  ├─ labs/<lab-id>.js        54 个单文件题目
│  ├─ lib/
│  │  ├─ runner.ts            iframe 沙箱运行器
│  │  ├─ markdown.ts          章节 Markdown 解析器
│  │  └─ highlight.ts         Prism 代码高亮
│  ├─ runner/runtime.js       沙箱内注入的 MockLLM / Agent
│  └─ styles/                 tokens / base / layout / home / content / lab
├─ scripts/
│  ├─ verify-labs.mjs         Node 端题目校验
│  └─ e2e.mjs                 浏览器端到端检查
├─ public/                    favicon、.nojekyll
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
- 实验运行环境为 `sandbox="allow-scripts"` 的隔离 iframe，并附带限制网络的 CSP；模型由 `MockLLM` 脚本化模拟。
- 第 18 章关于客户端的描述基于公开文档、开源仓库与社区资料整理，产品细节可能随版本变化，请以官方文档为准。
- `public/clients/` 中的界面截图来自 Claude Code（code.claude.com）、Codex（github.com/openai/codex README）、DSH（deepseek.com/harness 与官方仓库文档）、Antigravity（antigravity.google/docs/overview）的公开页面，仅用于教学对比与架构分析，版权归各产品官方所有；如官方要求下架可替换为链接。
- 界面文案遵循简洁的软件产品规范；教程正文与实验说明不受此限。

## License

MIT
