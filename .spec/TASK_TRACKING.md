# Task Tracking

冲刺与验收跟踪。**须与根目录 [`ROADMAP.md`](./ROADMAP.md) 保持一致**：同一 RFC 的 **状态符号（✅ / 🔨 / ⏳）** 与 **阶段/备注语义** 两边同步更新，避免只改其一。

---

## 与 ROADMAP 对照

| RFC | `ROADMAP.md` 状态 | 本文件 |
|-----|-------------------|--------|
| RFC-001～012 | ✅ | 不再展开；细节以各篇 `docs/rfc/NNN-*.md` 为准 |
| RFC-013 | ✅ P0 已交付 | 见 **§ RFC-013**；P1 余量 → **RFC-023** |
| RFC-014 | ✅ P0 已交付 | 见 **§ RFC-014**；P1 余量 → **RFC-024** |
| RFC-015 | ✅ 完成 | 见 **§ RFC-015** |
| RFC-016 | ✅ P0 已交付 | 见 **§ RFC-016** |
| RFC-016～029 | ⏳ 待开始（016 除外） | 见 **§ TC Parity Backlog** |
| RFC-030 | ⏸️ Deferred | 插件生态；见 RFC-030 |

---

## RFC-015: Rust Backend Cargo Workspace Refactoring（已完成）

**状态**: ✅ 完成（与 `ROADMAP.md` 一致）  
**规格**: `docs/rfc/015-rust-backend-cargo-workspace-refactoring.md`

### 检查清单

- [x] 根目录 `Cargo.toml` 配置 Cargo Workspace
- [x] 创建各领域 crate (`crates/explorasa-core-ops`, `crates/explorasa-archive`, `crates/explorasa-search`, `crates/explorasa-sync`, `crates/explorasa-remote`, `crates/explorasa-rename`)
- [x] 拆分与迁移 Rust 代码，`apps/desktop/src-tauri` 依赖 workspace crates
- [x] 校验 `cargo check` 编译通过

---

## TC Parity Backlog（RFC-016～030 · 2026-07-24 立项）

**状态**: ⏳ 全部待开始（与 `ROADMAP.md` 一致）  
**规格目录**: `.spec/rfc/016-*.md` … `030-*.md`

| RFC | 标题 | 阶段 |
|-----|------|------|
| RFC-016 | Core File Operations Parity | Phase 6 | ✅ P0 已交付 |
| RFC-017 | Search & Duplicate Finder | Phase 6 |
| RFC-018 | Quick View & Viewer Parity | Phase 6 |
| RFC-019 | Archive Format Parity | Phase 6 |
| RFC-020 | Command Line Parity | Phase 6 |
| RFC-022 | Customization & Tab Parity | Phase 6 |
| RFC-023 | Extended Parity P1 Closure | Phase 6 |
| RFC-024 | Native Dialogs & Startup Preferences | Phase 6 |
| RFC-021 | FTP/SFTP Advanced | Phase 7 |
| RFC-025 | Directory Tree & Branch View | Phase 7 |
| RFC-026 | Selection Mask & Keyboard Help | Phase 7 |
| RFC-027 | File Utilities Toolbox | Phase 7 |
| RFC-028 | Sync & Compare Advanced | Phase 7 |
| RFC-029 | TC Button Bar & User Macros | Phase 7 |
| RFC-030 | Plugin & Lister Ecosystem | Phase 8 | ⏸️ Deferred |

**说明**: 开工某一 RFC 时，在本文件新建对应 `## RFC-NNN` 小节并从该 RFC 复制检查清单；完工后 `ROADMAP.md` 标 ✅。

---

## RFC-014: Home Directory & Startup Path Defaults（已交付 P0）

**状态**: ✅ P0 已交付（与 `ROADMAP.md` 一致）  
**规格**: `docs/rfc/014-home-directory-and-startup-defaults.md`

### 检查清单（与 RFC-014 Implementation 对齐）

#### 启动与 Redux

- [x] `App`：`restoreTabs` 之后按活动标签路径 `fetchDirectoryForTab`；空路径 → `getHomeDir()` → 失败则 `/`
- [x] `getHomeDir` 失败时 `catch` 仍能 bootstrap，不阻塞书签/配置加载
- [x] `homeDir` 存于 React state；`useState` 已从 `react` 导入

#### 对话框与快捷键 UI

- [x] 搜索 `initialDir`、书签 `currentPath`、同步 `leftDir`/`rightDir` 使用 `pane0FallbackPath` / `pane1FallbackPath`（`pane || home || /`）
- [x] 抽离可复用的 `effectiveDir()` 并在 `App.tsx` 中复用
- [x] Jest：`effectiveDir` 单元测试通过

#### P1

- [ ] Tauri 原生选目录：`defaultPath` = 焦点窗格路径 `||` home
- [ ] 相关菜单/IPC 与前端对齐

#### 测试

- [ ] Jest：`effectiveDir` / fallback 纯函数（空串、空格、有路径、home 为 null）
- [ ] 手测：无 `localStorage` 首次启动；有 `explorasa-tabs-v1` 恢复后路径不被错误覆盖

#### 交付同步

- [x] `ROADMAP.md` 含 RFC-014 行且状态已随实现改为 🔨
- [ ] RFC-014 正文检查清单与 **最后更新** 与代码一致；P0 全满后 **ROADMAP → ✅**

### 任务进度

* 2026-03-28 — `App.tsx`：`bootstrapPanes` + `homeDir` + `pane*FallbackPath`；与 RFC-014「现状说明」一致。

---

## RFC-013: Extended TC Parity & Quality

**状态**: ✅ **P0 已交付**（与 `ROADMAP.md`「✅ P0 已交付」一致）  
**说明**: **不**声称 RFC-013 全文结案。`docs/rfc/013-*.md` 内仍有 `[ ]`（如可选 CI、Rust 侧删除撤销「若做」、P1 E2E/命令条等）。路线图上的 ✅ 只表示 **当时承诺的 P0 范围** 已合并。

### 仍未关闭（RFC 正文与 Goals 已写明，非「偷偷欠账」）

- [ ] P1：Tauri WebView E2E（tauri-driver 等）接线
- [ ] P1：用户命令条（轻量）
- [ ] （可选）CI：`workflow_dispatch` / nightly 跑 Playwright 或 tauri-driver

### 任务进度（摘要）

* 2026-03-28 — P0：传输队列、`performFileOpUndo`、复制/移动撤销栈、Jest/文档；路线图标注为 P0 交付，**不**等同于 P1 已完成。

---

## RFC-001: Core File Operations（历史）

**状态**: ✅ 完成（与 `ROADMAP.md` 一致）

**说明**: 核心文件操作、进度/冲突对话框与快捷键已由后续 RFC（含 013 测试覆盖）继承；全链路 Playwright 仍以 RFC-013 备注为准。
