# Task Tracking

冲刺与验收跟踪。**须与根目录 [`ROADMAP.md`](./ROADMAP.md) 保持一致**：同一 RFC 的 **状态符号（✅ / 🔨 / ⏳）** 与 **阶段/备注语义** 两边同步更新，避免只改其一。

---

## 与 ROADMAP 对照

| RFC | `ROADMAP.md` 状态 | 本文件 |
|-----|-------------------|--------|
| RFC-001～012 | ✅ | 不再展开；细节以各篇 `docs/rfc/NNN-*.md` 为准 |
| RFC-013 | ✅ P0 已交付 | 见 **§ RFC-013**（**非**「RFC 全文每条已勾选」；P1/可选项仍开放） |
| RFC-014 | 🔨 | **当前冲刺** — 见下文 **§ RFC-014** |

---

## RFC-014: Home Directory & Startup Path Defaults（当前）

**状态**: 🔨 进行中（与 `ROADMAP.md` 一致）  
**规格**: `docs/rfc/014-home-directory-and-startup-defaults.md`

### 检查清单（与 RFC-014 Implementation 对齐）

#### 启动与 Redux

- [x] `App`：`restoreTabs` 之后按活动标签路径 `fetchDirectoryForTab`；空路径 → `getHomeDir()` → 失败则 `/`
- [x] `getHomeDir` 失败时 `catch` 仍能 bootstrap，不阻塞书签/配置加载
- [x] `homeDir` 存于 React state；`useState` 已从 `react` 导入

#### 对话框与快捷键 UI

- [x] 搜索 `initialDir`、书签 `currentPath`、同步 `leftDir`/`rightDir` 使用 `pane0FallbackPath` / `pane1FallbackPath`（`pane || home || /`）
- [ ] 抽离可复用的 `effectiveDir()`（或 selector）并在新增「需初始目录」的 UI 中强制复用（RFC-014 P0 文档化）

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
