# Agent 开发：从入门到精通

一套以**代码块练习**为核心的交互式工程教程。十个章节，沿着「单智能体 → 多智能体 → Harness 架构」的路线，把每个概念落到可读、可改、可运行的代码上。

**在线访问**：<https://alice-p197.github.io/agent-dev-mastery/>

---

## 课程内容

| 阶段 | 章节 | 主题 | 代码实验 | 典型应用 |
|---|---|---|---|---|
| 一、单智能体基石 | 01 | 重新认识 Agent | 让 Agent 跑完第一圈 | 电商退款助手 |
| | 02 | 指令、上下文与结构化输出 | 决策解析器 | 合同要素抽取 |
| | 03 | 工具调用 | 工具分发器 | 差旅预订助手 |
| | 04 | 单智能体循环 | 带护栏的循环 | 售后工单排查 |
| | 05 | 记忆与 RAG | 带引用的检索回答 | 企业制度问答 |
| | 06 | 规划、反思与评测 | 轨迹评测器 | 客服 Agent 上线评审 |
| 二、多智能体系统 | 07 | 多智能体协作 | 监督者—工作者编排 | 竞品调研小组 |
| | 08 | 多智能体编排 | 生成—评审—修订环 | 深度研究报告生成 |
| 三、Harness 架构 | 09 | Harness 架构 | 上下文压缩器、权限规则引擎 | 代码修复 Harness |
| | 10 | 生产级 Agent | 发布门禁 | 研究报告助手（综合实战） |

合计 **10 章、11 个可运行代码实验、9 个典型案例、10 幅架构图**。

## 特点

- **真正的交互式练习**：每个实验内置代码编辑器、运行按钮、断言检查、提示、参考答案与重置；代码在隔离的 iframe 沙箱中执行，每次运行返回逐项通过/失败结果。
- **零配置、无需 API Key**：实验运行时提供确定性的 `MockLLM` 与 `Agent` 参考实现，把学习重点放在循环、校验、编排、权限与评测等工程逻辑上，结果可复现。
- **专业内容密度**：从 ReAct、结构化输出、工具契约、RAG、评测金字塔，讲到监督者—工作者拓扑、状态图、Harness 分层、权限引擎、上下文压缩与发布门禁。
- **可追踪的学习进度**：章节完成状态、实验通过记录、草稿代码保存在浏览器本地；支持重置。
- **响应式与无障碍**：桌面三栏阅读、移动端抽屉导航；键盘可操作；`prefers-reduced-motion` 下关闭自动播放与动效。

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
# 1. 在 Node 中校验全部实验：参考答案必须全过，初始代码必须失败
npm run verify:labs

# 2. 浏览器端到端检查（需先启动 npm run preview）
$env:CHROME_PATH = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'  # 可选，默认自动查找 Chrome/Edge
node scripts/e2e.mjs
```

`scripts/e2e.mjs` 会检查首页、全部 10 章、11 个实验的「初始失败 → 应用答案 → 全部通过」流程、进度持久化、目录弹层、重置进度、移动端布局与无障碍动效设置，并输出截图到 `screenshots/`（已忽略提交）。

## 部署到 GitHub Pages

站点使用相对路径与 Hash 路由（`#/chapter/3`），可直接部署在任意子路径下。

```powershell
npm run deploy     # 构建并推送到 gh-pages 分支
```

首次部署后，在仓库 **Settings → Pages** 中选择 `gh-pages` 分支的根目录；或将仓库的 Pages 构建类型设为 workflow 之外的 Branch 模式。仓库已包含 `.nojekyll`，避免静态资源被 Jekyll 忽略。

## 项目结构

```text
agent-dev-mastery/
├─ src/
│  ├─ App.tsx                 路由、学习进度、弹窗、Toast
│  ├─ components/
│  │  ├─ Home.tsx             首页：Hero、课程地图、典型应用
│  │  ├─ ChapterView.tsx      章节页：头部、正文、要点、参考、翻页
│  │  ├─ Blocks.tsx           Markdown 块渲染与行内格式
│  │  ├─ Lab.tsx              代码实验工作台
│  │  ├─ CodeEditor.tsx       CodeMirror 6 编辑器
│  │  ├─ CodeBlock.tsx        静态代码块与复制
│  │  ├─ Diagrams.tsx         10 幅内联 SVG 架构图
│  │  ├─ HeroLoop.tsx         首页可步进的 Agent trace 演示
│  │  ├─ Sidebar.tsx / TopBar.tsx / Footer.tsx
│  │  └─ Icon.tsx             内联图标集
│  ├─ data/
│  │  ├─ course.ts            阶段、章节元数据与解析入口
│  │  ├─ labs.ts              实验元数据 + raw 代码加载
│  │  ├─ chapters/ch01.md…    10 章正文（自定义 Markdown 扩展）
│  │  └─ chapters 语法见下方
│  ├─ labs/<lab-id>/
│  │  ├─ starter.js           初始代码（应当无法通过全部检查）
│  │  ├─ solution.js          参考答案（必须通过全部检查）
│  │  └─ tests.js             断言用例（在用户代码之后执行）
│  ├─ lib/
│  │  ├─ runner.ts            iframe 沙箱运行器
│  │  ├─ markdown.ts          章节 Markdown 解析器
│  │  └─ highlight.ts         Prism 代码高亮
│  ├─ runner/runtime.js       沙箱内注入的 MockLLM / Agent
│  └─ styles/                 tokens / base / layout / home / content / lab
├─ scripts/
│  ├─ verify-labs.mjs         Node 端实验校验
│  └─ e2e.mjs                 浏览器端到端检查
├─ public/                    favicon、.nojekyll
└─ docs/STATUS.md             项目交接
```

## 编写新章节

章节正文位于 `src/data/chapters/chXX.md`，支持以下自定义语法：

````markdown
## 3.1 小节标题

普通段落，支持 **加粗**、`行内代码` 与 [链接](https://example.com)。

- 无序列表
1. 有序列表（自动编号为 01、02…）

```js title="dispatcher.js"
// 带文件名与复制的静态代码块
```

> [!INSIGHT] 标题
> 提示内容；也支持 [!WARNING] 与 [!NOTE]。

:::diagram harness-architecture
caption: 图 9-1　可选图注。
:::

:::case 案例标题
- 业务场景：……
- 架构：……
:::

:::lab lab-01
:::
````

- 新实验放在 `src/labs/<id>/`（`starter.js`、`solution.js`、`tests.js`），并在 `src/data/labs.ts` 的 `seeds` 中登记元数据。
- `tests.js` 与用户代码处于同一作用域，可直接调用用户定义的函数，可使用 `await check(name, fn)`、`assert(cond, msg)`、`assertEqual(actual, expected, msg)` 以及全局 `MockLLM`、`Agent`。
- 新图在 `src/components/Diagrams.tsx` 中注册后即可通过 `:::diagram <name>` 引用。

## 说明

- 正文中的框架、协议与论文引用见各章「延伸阅读」；代码为教学目的做了最小化实现，侧重架构与工程约束，不替代生产级库。
- 实验运行环境为 `sandbox="allow-scripts"` 的隔离 iframe，并附带限制网络的 CSP；模型由 `MockLLM` 脚本化模拟。
- 界面文案遵循简洁的软件产品规范；教程正文与实验说明不受此限。

## License

MIT
