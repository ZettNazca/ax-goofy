# Explorasa — Agent 与技能说明

## 仓库边界

- **`apps/desktop`**：Tauri 应用；**`dev`/`build` = Vite**（与 Tauri 模板一致）；**`tauri:dev`/`tauri:build`** = Tauri。
- **`packages/*`**：仅共享组件。
- **`site/`**：GitHub Pages 站点。
- 根目录 **`pnpm dev`**：**`@systembug/pangu`** + **`dev.config.yaml`**；桌面项必须 **`args: [run, tauri:dev]`**，否则会只跑 Vite。

详见 **`docs/architecture/monorepo-boundaries.md`**。

## RFC 工作流 Skill

- **路径**：`.cursor/skills/explorasa-rfc-workflow/SKILL.md`
- **用途**：
  1. **新建 / 更新 RFC**（`docs/rfc/`，并与 `docs/rfc/000-roadmap.md` 一致）
  2. **何时更新 `ROADMAP.md`**：开工、完工、取消、新增 RFC 时同步进度表
  3. **何时更新 `TASK_TRACKING.md`**：开工时建检查清单，推进时勾选，完工时标 ✅

## RFC 代理 Rule

- **路径**：`.cursor/rules/explorasa-rfc-agent.mdc`（`alwaysApply: false`）
- **触发**：用户在对话中要求做 **RFC 相关**工作（实现某 RFC、写 RFC、更新路线图、更新 TASK_TRACKING 等）
- **行为**：先读上述 Skill，再读相关 RFC 与两个跟踪文件，实现或改文档后按 Skill 同步三处文档。

## 人工选用

在 Cursor 中编辑 `docs/rfc/**` 或提及「按 RFC 开发」时，可手动启用规则 **explorasa-rfc-agent**，或 @ 引用 `explorasa-rfc-workflow` 技能（若界面支持）。
