# STATUS · 小黑喵 Agent 开发小课堂（xiaoheimiao-agent-class）

**最后更新**：2026-12-17 ｜ **更新者**：Claude Code

---

## 一、成员与分工

| 智能体 | 分支 / worktree | 负责模块 / 任务 | 状态 | 更新时间 |
|---|---|---|---|---|
| Claude Code | `main`（本地真身 `C:\Users\Fischer\work\agent-dev-mastery`） | 全站设计、20 章内容、54 道代码题、15 幅图、深度精讲、客户端截图、部署 | 已完成 | 12-17 |

- 状态：`进行中` / `待接手` / `已完成` / `阻塞`。

## 二、做到哪了（当前进度）

- **已完成**：
  - 品牌与课程升级为「小黑喵 Agent 开发小课堂」：5 个阶段（大模型基础 / 单智能体 / 多智能体 / Harness 架构 / 客户端设计与面试）、20 个章节、54 道可运行代码题、20 个典型案例、15 幅内联 SVG 架构图，以及对比表格渲染。
  - 54 道题全部采用单文件 `src/labs/<id>.js`（`// @starter` / `// @solution` / `// @tests`），Node 校验共 301 项断言；浏览器 E2E 覆盖 54 道题「初始失败 → 答案全部通过」。
  - 第 18 章横向对比 Claude Code、Codex、DSH、Antigravity 的客户端设计（基于截至 2026 年公开资料，已在正文注明时效）。
  - 学习进度 storage key 升级为 `xiaoheimiao-agent-class:progress:v2`，旧进度不迁移。
  - 部署：GitHub 仓库 `Alice-P197/xiaoheimiao-agent-class`（由 `agent-dev-mastery` 重命名），`gh-pages` 分支发布到 <https://alice-p197.github.io/xiaoheimiao-agent-class/>。
  - 内容加深（第二轮反馈）：第 18 章新增「先看真实界面」截图画廊，收录 Claude Code（3 张，code.claude.com 官方页面）、Codex（1 张，openai/codex README）、DSH（3 张，deepseek.com/harness 与官方仓库）、Antigravity（3 张，antigravity.google/docs/overview）共 10 张真实界面截图，带「看什么」说明、来源链接、点击放大与 ESC 关闭；图片存 `public/clients/`。
  - 内容加深：新增 `src/data/labGuides.ts`，全部 54 道题每题配「解题思路 / 关键步骤 / 常见坑 / 面试延伸」，Lab 工具条新增「精讲」面板；新增 `src/data/deepdive.ts` 与 `DeepDive.tsx`，20 章每章配数字例/推演、常见误区与 3 道面试追问及参考答案（共 60 组），渲染在正文之后并纳入目录与滚动高亮。
  - **项目约束（2026-12-17 用户明确要求）**：不要更改仓库名和站点，后续所有改动都在现有仓库与站点上进行。当前仓库 `Alice-P197/xiaoheimiao-agent-class`、站点 <https://alice-p197.github.io/xiaoheimiao-agent-class/>、本地目录 `C:\Users\Fischer\work\agent-dev-mastery` 固定不变。
  - 双语言代码实战（第三轮反馈）：新增 `src/examples/ch01…ch20.py/.js` 共 40 份可运行示例，内容为每章核心算法的 Python 与 JavaScript 两份实现；`scripts/verify-examples.mjs` 分别用 `python -X utf8 -I` 与 `node` 真实执行、比对输出并生成 `src/data/exampleOutputs.json`（20/20 输出一致）；`CodeExamples.tsx` 在每章正文后展示两张代码卡、真实运行输出、「逐行看懂」与「工程落地」，纳入目录与滚动高亮；`highlight.ts` 增加 Python 语法高亮。
  - 修复代码题「输出」标签页为空的问题：没有 `console.log()` 时展示「运行完成 · 断言 n/m 通过 · 耗时」及逐项断言摘要，出错时展示错误详情；新增 `.console-*` 状态样式。
  - 项目工坊与毕业项目（第四轮反馈「学完一章真的做出东西、从零搭出专业 Agent 应用」）：新增 `#/studio` 路由与 `Studio.tsx`（Hero、里程碑进度、工作台、Python CLI 指南）；新增 `src/data/studio.ts`（20 个章节里程碑 + 5 个工具）；新增 `src/lib/workbenchEngine.ts` 与 `Workbench.tsx` —— 三栏实时演示（会话 / 流式对话 + 审批卡 / trace + 权限 + 预算），支持退款审批允许与拒绝、金额计算、知识库引用、会话隔离、停止运行；首页新增项目工坊横幅，侧边栏新增工坊入口并显示里程碑计数。
  - 新增 `project/xiaohei_agent.py` 零第三方依赖 Python CLI（`--demo` / `--deny` / `--json` / `--live` 接入 OpenAI 兼容模型，环境变量读取密钥，`allow/ask` 权限策略、trace、Token 与费用、递归下降计算器、参数校验与未知工具拒绝）、`project/test_xiaohei_agent.py`（11 个离线用例）与 `project/README.md`（20 步里程碑扩展路线）。
  - 验证：verify-labs 54/54（301 检查）、verify-examples 20/20、verify:project 11/11、`npm run build` 通过、E2E 在本地 preview 全部通过（新增双语言示例、项目工坊、工作台审批/拒绝/计算/知识库、移动端工作台、实验输出摘要等检查）。
- **进行中**：无。
- **未开始**：可选后续：英文版、章节小测、错题本导出、题目难度自适应、为 `project/` 增加 Node.js 同名 CLI 实现。

## 三、如何接手（下一个智能体照着做）

1. 入口：先读 `README.md`（结构、脚本、题目与章节扩展方式）和本文件；内容在 `src/data/chapters/`，元数据在 `src/data/course.ts` 与 `src/data/labs.ts`，题目在 `src/labs/*.js`，样式在 `src/styles/`。
2. 改题目：编辑 `src/labs/<id>.js` 的三段内容，保持 starter 至少一个检查失败，然后跑 `npm run verify:labs`。
3. 改双语言示例：编辑 `src/examples/chXX.py` 与 `.js`（两边输出必须逐行一致），然后跑 `npm run verify:examples` 重新生成 `src/data/exampleOutputs.json`。
4. 改工作台引擎或 Python CLI：`src/lib/workbenchEngine.ts` 与 `project/xiaohei_agent.py` 保持同样的工具名、策略和观察结构；改完跑 `npm run verify:project` 与 E2E 里的工作台流程。
5. 验证：`npm run build` → `npm run preview -- --port 4173 --strictPort` → `node scripts/e2e.mjs`（自动查找 Chrome/Edge，或设置 `CHROME_PATH`）。
6. 发布：`npm run deploy`（构建并推送 `gh-pages` 分支）。GitHub Pages 应指向 `gh-pages` 根目录且已包含 `.nojekyll`。

## 四、阻塞 / 待人工确认

- 无。可选人工确认：是否绑定自定义域名；第 18 章产品资料是否随最新官方文档更新。

## 五、构建与运行命令

```powershell
cd C:\Users\Fischer\work\agent-dev-mastery
npm install
npm run dev
npm run verify:labs
npm run verify:examples
npm run verify:project
npm run build
npm run preview -- --port 4173 --strictPort
node scripts/e2e.mjs
npm run deploy
python project/xiaohei_agent.py --demo
```

## 六、最近改动（只记关键 3~5 条，细节看 git log）

- 从 10 章 / 11 实验升级为 20 章 / 54 题 / 5 阶段，品牌更名为「小黑喵 Agent 开发小课堂」。
- 新增 43 道题并迁移旧题到单文件格式；新增 5 幅架构图、Markdown 管道表格、对比表样式。
- 新增第 17–20 章客户端架构、四大客户端对比（Claude Code / Codex / DSH / Antigravity）、客户端工程与面试冲刺内容。
- 修复首版遗留的样式优先级问题，E2E 全程通过；仓库重命名为 `xiaoheimiao-agent-class` 并重新发布。
- 加深内容：10 张四款客户端官方界面截图 + 画廊/大图查看；54 道题解精讲；20 章数字例、常见误区与 60 组面试问答；E2E 新增对应检查并全部通过。
- 第三轮：20 章双语言实战（40 份 Python/JS 示例 + 真实输出 + verify-examples 校验）；修复实验「输出」标签页为空。
- 第四轮：项目工坊（`#/studio`）+ 页面内实时 Agent 工作台（审批允许/拒绝、trace、预算）+ 零依赖 Python CLI 项目与 11 个离线测试 + 首页/侧边栏入口；README、STATUS、E2E、package scripts 同步更新。

## 七、上次交接

- 从：Claude Code → 给：后续接手者，时间：2026-12-17
- 交接内容：双语言示例、项目工坊与 Python CLI 已上线；改动后务必跑 `npm run verify:labs`、`npm run verify:examples`、`npm run verify:project` 与 `node scripts/e2e.mjs` 再 `npm run deploy`。仓库名与站点地址固定不可更改；真实模型密钥只从环境变量读取。
