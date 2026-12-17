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
  - **方向调整（2026-12-17 用户明确）**：不需要本地 CLI 项目，要的是**线上**同时支持 Python 与 JavaScript 两套代码栈、能够自己搭建一套 BYOK（Bring Your Own Key）项目、从第 1 章到最后一章在线完成完整项目。上一轮的 `project/` 本地 CLI 已从仓库移除。
  - 在线 Python 运行时：新增 `src/lib/pyRunner.ts`（Blob Worker + Pyodide 0.28.3，CDN 主源 jsDelivr、备用 fastly，120s 加载超时 / 20s 运行超时并销毁 Worker 重试；提供 `check / assert_true / assert_equal / assert_close / assert_in` 断言与 `ctx` 注入），CodeEditor 支持 Python 语法高亮（`@codemirror/lang-python`）。
  - 双语言代码实战升级为**可在线编辑运行**：每章 Python 卡在浏览器内经 Pyodide 运行、JavaScript 卡在沙箱运行，实时显示运行输出并与参考输出比对（与参考输出一致 / 输出与参考不同 / 运行出错），支持恢复参考代码、Ctrl/⌘+Enter 运行。
  - BYOK：新增 `src/lib/byok.ts`（配置存储、预设、定价、流式 Chat Completions 客户端）、`src/lib/byokEngine.ts`（真实模型主循环，复用 `workbenchEngine.ts` 导出的 `OPENAI_TOOLS` / `executeTool` / `REFUND_STATE`）、`ByokPanel.tsx`；`Workbench.tsx` 在 BYOK 启用且就绪时改走真实模型（流式、工具调用、审批允许/拒绝、trace、Token 用量；未知模型显示「费用以服务商账单为准」；401 等错误在对话与 trace 中明确提示）。密钥只存浏览器 `localStorage`（记住）或 `sessionStorage`（仅当前标签页），无 Key 时不落盘，清除按钮立即移除；无后端、不上传。
  - 毕业内核（两套代码栈）：新增 `src/examples/capstone.py` 与 `capstone.js`（结构一一对应，离线输出逐行一致），`CapstoneLab.tsx` 支持 Python / JavaScript 切换、在线编辑、离线自测、用我的 Key 运行（Python 经 Pyodide `pyfetch`，JS 经沙箱 `fetch`，`runner.ts` 增加 `ctx` / `allowNetwork` / `timeoutMs` / `runtime:false` 选项），可模拟拒绝 `create_refund`。
  - Studio 改版：01 接入模型 + 工作台；02 20 个里程碑；03 两套代码栈与 4 步路线；04 毕业内核。Home、index.html、README、E2E、verify-examples（新增 capstone 对比）同步更新。
  - 验证：verify-labs 54/54（301 检查）、verify-examples 21/21（20 章 + capstone，0 输出不一致）、`npm run build` 通过；本地 preview E2E 全绿，覆盖：第 1 章 Python（Pyodide）与 JS 在线运行均与参考一致、第 4 章 Python asyncio 在线运行、毕业内核 Python/JS 离线自测输出一致、**BYOK 全链路**（本地 mock 模型接口：错误 Key 401 报错且不执行工具；工作台流式工具循环 + 审批 + R-1042；未知模型费用提示；Python 内核直连允许；JS 内核直连拒绝；清除密钥后回到演示引擎并清空存储）、移动端无横向溢出。
- **进行中**：无。
- **未开始**：可选后续：英文版、章节小测、错题本导出、题目难度自适应；BYOK 目前只支持 OpenAI 兼容 Chat Completions 协议（未接 Anthropic Messages 协议）。

## 三、如何接手（下一个智能体照着做）

1. 入口：先读 `README.md`（结构、脚本、题目与章节扩展方式）和本文件；内容在 `src/data/chapters/`，元数据在 `src/data/course.ts` 与 `src/data/labs.ts`，题目在 `src/labs/*.js`，样式在 `src/styles/`。
2. 改题目：编辑 `src/labs/<id>.js` 的三段内容，保持 starter 至少一个检查失败，然后跑 `npm run verify:labs`。
3. 改双语言示例：编辑 `src/examples/chXX.py` 与 `.js`（两边输出必须逐行一致），然后跑 `npm run verify:examples` 重新生成 `src/data/exampleOutputs.json`。
4. 改 BYOK / 工作台 / 毕业内核：演示引擎在 `src/lib/workbenchEngine.ts`，真实模型客户端在 `src/lib/byok.ts` 与 `byokEngine.ts`，工具声明与执行要两边一致；`capstone.py` 与 `capstone.js` 离线输出必须逐行一致（`npm run verify:examples` 会校验）。本地 E2E 会自动起一个 mock 模型接口验证 BYOK 全链路（假 Key `test-key-local`），不需要真实密钥；线上 HTTPS 页面无法访问 `http://127.0.0.1`，所以线上跑 E2E 会自动跳过这段。
5. 不要提交任何真实密钥；BYOK 的 Key 只存在用户浏览器里。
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
npm run build
npm run preview -- --port 4173 --strictPort
node scripts/e2e.mjs
npm run deploy
```

## 六、最近改动（只记关键 3~5 条，细节看 git log）

- 从 10 章 / 11 实验升级为 20 章 / 54 题 / 5 阶段，品牌更名为「小黑喵 Agent 开发小课堂」。
- 新增 43 道题并迁移旧题到单文件格式；新增 5 幅架构图、Markdown 管道表格、对比表样式。
- 新增第 17–20 章客户端架构、四大客户端对比（Claude Code / Codex / DSH / Antigravity）、客户端工程与面试冲刺内容。
- 修复首版遗留的样式优先级问题，E2E 全程通过；仓库重命名为 `xiaoheimiao-agent-class` 并重新发布。
- 加深内容：10 张四款客户端官方界面截图 + 画廊/大图查看；54 道题解精讲；20 章数字例、常见误区与 60 组面试问答；E2E 新增对应检查并全部通过。
- 第三轮：20 章双语言实战（40 份 Python/JS 示例 + 真实输出 + verify-examples 校验）；修复实验「输出」标签页为空。
- 第四轮：项目工坊（`#/studio`）+ 页面内实时 Agent 工作台（审批允许/拒绝、trace、预算）+ 零依赖 Python CLI 项目与 11 个离线测试 + 首页/侧边栏入口；README、STATUS、E2E、package scripts 同步更新。
- 第五轮（用户调整方向）：移除本地 CLI `project/`；接入浏览器内 Pyodide 让 20 章 Python 实战在线可编辑运行；新增 BYOK 模型接入（工作台真实模型流式工具循环 + 审批 + 报错 + 仅浏览器存储）；新增 Python/JavaScript 两套毕业内核在线编辑、离线自测与 BYOK 直连；Studio 改版为「接入模型 → 里程碑 → 两套代码栈路线 → 毕业内核」；E2E 加本地 mock 模型接口验证 BYOK 全链路。

## 七、上次交接

- 从：Claude Code → 给：后续接手者，时间：2026-12-17
- 交接内容：线上双代码栈（Python via Pyodide + JavaScript）与 BYOK 毕业项目已上线；改动后务必跑 `npm run verify:labs`、`npm run verify:examples`、`npm run build` 与 `node scripts/e2e.mjs` 再 `npm run deploy`。仓库名与站点地址固定不可更改；用户不需要本地 CLI；BYOK 密钥只存浏览器、不要上传或提交任何真实密钥。
