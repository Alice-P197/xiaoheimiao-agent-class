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
- **进行中**：无。
- **未开始**：可选后续：英文版、章节小测、错题本导出、题目难度自适应。

## 三、如何接手（下一个智能体照着做）

1. 入口：先读 `README.md`（结构、脚本、题目与章节扩展方式）和本文件；内容在 `src/data/chapters/`，元数据在 `src/data/course.ts` 与 `src/data/labs.ts`，题目在 `src/labs/*.js`，样式在 `src/styles/`。
2. 改题目：编辑 `src/labs/<id>.js` 的三段内容，保持 starter 至少一个检查失败，然后跑 `npm run verify:labs`。
3. 验证：`npm run build` → `npm run preview -- --port 4173 --strictPort` → `node scripts/e2e.mjs`（自动查找 Chrome/Edge，或设置 `CHROME_PATH`）。
4. 发布：`npm run deploy`（构建并推送 `gh-pages` 分支）。GitHub Pages 应指向 `gh-pages` 根目录且已包含 `.nojekyll`。

## 四、阻塞 / 待人工确认

- 无。可选人工确认：是否绑定自定义域名；第 18 章产品资料是否随最新官方文档更新。

## 五、构建与运行命令

```powershell
cd C:\Users\Fischer\work\agent-dev-mastery
npm install
npm run dev
npm run verify:labs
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

## 七、上次交接

- 从：Claude Code → 给：后续接手者，时间：2026-12-17
- 交接内容：新课程已上线；改动后务必跑 `npm run verify:labs` 与 `node scripts/e2e.mjs` 再 `npm run deploy`。第 18 章产品细节更新时请同步修改 `ch18.md` 与 `course.ts` 中的延伸阅读链接。
