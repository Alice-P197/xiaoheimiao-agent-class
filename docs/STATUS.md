# STATUS · agent-dev-mastery

**最后更新**：2026-12-17 ｜ **更新者**：Claude Code

---

## 一、成员与分工

| 智能体 | 分支 / worktree | 负责模块 / 任务 | 状态 | 更新时间 |
|---|---|---|---|---|
| Claude Code | `main`（仓库真身 `C:\Users\Fischer\work\agent-dev-mastery`） | 全站设计、十章内容、11 个实验、图与样式、部署 | 已完成 | 12-17 |

- 状态：`进行中` / `待接手` / `已完成` / `阻塞`。

## 二、做到哪了（当前进度）

- **已完成**：
  - React 19 + Vite + TypeScript 单页教程站，Hash 路由（`#/`、`#/chapter/:id`），相对路径构建，适配 GitHub Pages 子路径。
  - 首页（Hero + 可步进 trace 演示、三阶段课程地图、典型应用）+ 10 个章节页（学习目标、正文、代码块、提示框、典型案例、架构图、交互实验、本章要点、延伸阅读、完成与翻页）。
  - 11 个可运行代码实验（`src/labs/lab-*`）：编辑器（CodeMirror 6）、运行（隔离 iframe 沙箱）、断言检查、控制台、提示、参考答案、重置确认；学习进度 / 草稿存 `localStorage`。
  - 10 幅内联 SVG 架构图；9 个典型案例。
  - 验证脚本：`npm run verify:labs`（Node）与 `scripts/e2e.mjs`（Edge/Chrome 无头），全部通过。
  - 部署：GitHub 仓库 `Alice-P197/agent-dev-mastery`，`gh-pages` 分支发布到 <https://alice-p197.github.io/agent-dev-mastery/>。
- **进行中**：无。
- **未开始**：可选后续：更多章节测验题、英文版、学习证书导出。

## 三、如何接手（下一个智能体照着做）

1. 入口：先读 `README.md`（结构、脚本、扩展方式）和本文件；内容在 `src/data/chapters/`，实验在 `src/labs/`，样式在 `src/styles/`。
2. 改内容：按 README「编写新章节」的自定义 Markdown 语法改 `chXX.md`；改实验需同时维护 `starter.js`、`solution.js`、`tests.js` 并跑 `npm run verify:labs`。
3. 验证：`npm run build` → 启动 `npm run preview -- --port 4173 --strictPort` → `node scripts/e2e.mjs`（自动查找 Chrome/Edge，或设置 `CHROME_PATH`）。
4. 发布：`npm run deploy`（构建并推送 `gh-pages` 分支）。若 Pages 未构建，检查仓库 Settings → Pages 是否指向 `gh-pages` 根目录。

## 四、阻塞 / 待人工确认

- 无。需要人工确认的只有可选项：是否要绑定自定义域名、是否补英文版。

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

- 初版上线：10 章、11 个实验、10 幅图、9 个案例完成，E2E 30 项检查全部通过。
- 修复：实验沙箱 CSP 增加 `'unsafe-eval'`（仅限隔离 iframe）并补充 `assert/assertEqual`；案例标题、实验简介的样式优先级修正。
- 部署：创建公开仓库 `Alice-P197/agent-dev-mastery`，推送 `main` 与 `gh-pages`，开启 GitHub Pages。

## 七、上次交接

- 从：Claude Code → 给：后续接手者，时间：2026-12-17
- 交接内容：站点已上线，内容与实验均可按 README 扩展；改动后务必跑 `verify:labs` 与 `e2e.mjs` 再 `npm run deploy`。
