# Explorasa — Agent 与技能说明

## 仓库边界

- **`apps/desktop`**：Tauri 应用；**`dev`/`build` = Vite**（与 Tauri 模板一致）；**`tauri:dev`/`tauri:build`** = Tauri。
- **`packages/*`**：仅共享组件。
- **`site/`**：GitHub Pages 站点。
- 根目录 **`pnpm dev`**：**`@systembug/pangu`** + **`dev.config.yaml`**；桌面项必须 **`args: [run, tauri:dev]`**，否则会只跑 Vite。

详见 **`docs/architecture/monorepo-boundaries.md`**。

## 测试入口

- 桌面 Jest：`pnpm --filter @explorasa/desktop test`
- Playwright（Web 夹具）：`pnpm --filter @explorasa/desktop e2e`
- 说明与 Tauri 真壳 E2E 约定：根目录 **`README.md`** / **`README.en.md`**（RFC-013）

## RFC 工作流 Skill

- **管理 / 接话（优先）**：`.cursor/skills/explorasa-rfc-management/SKILL.md`  
  - 用户意图 → 动作顺序；**进度以根目录 `ROADMAP.md` 为唯一权威**；规格在 `docs/rfc/NNN-*.md`，命名与更新流程见 **explorasa-rfc-workflow**；`TASK_TRACKING` 冲刺台账；会话收尾自检。
- **规范细则**：`.cursor/skills/explorasa-rfc-workflow/SKILL.md`  
  1. **新建 / 更新 RFC**（`docs/rfc/NNN-*.md`，与 **`ROADMAP.md`** 编号/阶段一致；细则见 **`explorasa-rfc-workflow`** 正文）
  2. **何时更新 `ROADMAP.md`**：开工、完工、取消、新增 RFC 时同步进度表
  3. **何时更新 `TASK_TRACKING.md`**：开工时建检查清单，推进时勾选，完工时标 ✅

## RFC 代理 Rule

- **路径**：`.cursor/rules/explorasa-rfc-agent.mdc`（`alwaysApply: false`）
- **触发**：用户在对话中要求做 **RFC 相关**工作（实现某 RFC、写 RFC、更新路线图、更新 TASK_TRACKING 等）
- **行为**：先读 **explorasa-rfc-management** 与 **explorasa-rfc-workflow**，再读相关 RFC 与 `ROADMAP.md`、`TASK_TRACKING.md`，实现或改文档后按 Skill 同步文档。

## 人工选用

在 Cursor 中编辑 `docs/rfc/**` 或提及「按 RFC 开发」时，可手动启用规则 **explorasa-rfc-agent**，或 @ 引用 **`explorasa-rfc-management`** / **`explorasa-rfc-workflow`**（若界面支持）。
