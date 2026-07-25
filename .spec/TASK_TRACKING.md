# Task Tracking

冲刺与验收跟踪。**须与根目录 [`ROADMAP.md`](./ROADMAP.md) 保持一致**：同一 RFC 的 **状态符号（✅ / 🔨 / ⏳）** 与 **阶段/备注语义** 两边同步更新，避免只改其一。

---

## 与 ROADMAP 对照

| RFC | `ROADMAP.md` 状态 | 本文件 |
|-----|-------------------|--------|
| RFC-001～012 | ✅ | 归档于 `.spec/rfc/completed/` |
| RFC-013 | ✅ P0 已交付 | 见 **§ RFC-013**；P1 已由 **RFC-023** 收束 |
| RFC-014 | ✅ P0 已交付 | 见 **§ RFC-014**；P1 余量 → **RFC-024** |
| RFC-015 | ✅ 完成 | 见 **§ RFC-015** |
| RFC-031 | ✅ 完成 | 见 **§ RFC-031** |
| RFC-032 | 🔨 进行中 | 见 **§ RFC-032**（2026-07-25 截图回归） |

---

## RFC-032: Top Header & Device Bar Layout Refactoring（进行中）

**状态**: 🔨 进行中（曾误标 ✅；`ThemeSwitcher` 仍为 `fixed`，见 RFC §验收回归）  
**规格**: `.spec/rfc/032-top-header-and-device-bar-layout-refactoring.md`  
**阶段**: **032a** 文档流顶栏 → **032b** 自定义拖窗（032a 完成前禁止关 `decorations`）

### 032a 检查清单

- [x] `DeviceBar.test.tsx` 基础 resize 用例（迁至 `packages/ui`，含 ResizeObserver + reservedEndWidth）
- [x] Kent/Linus/Martin 评审反馈写入 RFC
- [x] 拆 `ThemeProvider` + `HeaderToolbar`；`ThemeSwitcher` `@deprecated`
- [x] 移除 `ThemeSwitcher` `fixed` / `z-50`
- [x] `AppTopChrome` + DeviceBar **策略 A**（自 `FilePane` 迁出，焦点窗格驱动）
- [x] `ResizeObserver` + 右侧工具区宽度预留（`HEADER_TOOLBAR_RESERVED_WIDTH=80`）
- [x] z-index：`AppTopChrome` `z-10`；chrome 无 `fixed`/`z-50`
- [x] `AppTopChrome.test` / `DeviceBar.test` / `ThemeSwitcher.test`
- [x] `e2e/app-top-chrome.spec.ts`
- [ ] 手测对照截图 #1（真壳）
- [x] `pnpm --filter @explorasa/desktop test` 全绿（154）；`e2e-file-ops` 14/14 + `app-top-chrome` 1/1

### 032b 检查清单（依赖 032a ✅）

- [ ] 平台矩阵落地 `tauri.conf.json`（macOS 交通灯方案）
- [ ] `TitleBarRow` + `data-tauri-drag-region`（仅标题+空白；书签/按钮排除）
- [ ] 窗口控制钮（P1）
- [ ] 真壳拖窗 + RFC-022 无冲突手测

---

## RFC-031: Single Instance Execution & Argument Forwarding（已完成）

**状态**: ✅ 完成（与 `ROADMAP.md` 一致）  
**规格**: `docs/rfc/031-single-instance-execution.md`

### 检查清单

- [x] 添加 `tauri-plugin-single-instance` 依赖
- [x] 在 `src-tauri/src/lib.rs` 中初始化 single instance 插件
- [x] 在窗口被重复唤醒时取消最小化 (`unminimize`)、显示 (`show`) 并获得焦点 (`set_focus`)
- [x] 校验 `cargo check` 编译通过
| RFC-016 | ✅ P0 已交付（**P1 文件操作余量 → 优先队列 #1**） | 见 **§ RFC-016**；P1 见 **§ File Ops Priority** |
| RFC-023 | ✅ P0 已交付 | 见 **§ RFC-023**（已结案） |
| RFC-024 | ✅ P0+P1 已交付 | 见 **§ RFC-024**（已结案） |
| RFC-016～029 | ⏳ 待开始（016 P0、023、024 除外） | **§ File Ops Priority** 先于 RFC-018 |
| RFC-030 | ⏸️ Deferred | 插件生态；见 RFC-030 |

---

## RFC-015: Rust Backend Cargo Workspace Refactoring（已完成）

**状态**: ✅ 完成（与 `ROADMAP.md` 一致）  
**规格**: `.spec/rfc/completed/015-rust-backend-cargo-workspace-refactoring.md`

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
| RFC-022 | Customization & Tab Parity | Phase 6 | 🔨 P2 窗格拖放 |
| RFC-023 | Extended Parity P1 Closure | Phase 6 | ✅ P0 已交付 |
| RFC-024 | Native Dialogs & Startup Preferences | Phase 6 | ✅ P0+P1 已交付 |
| RFC-021 | FTP/SFTP Advanced | Phase 7 |
| RFC-025 | Directory Tree & Branch View | Phase 7 |
| RFC-026 | Selection Mask & Keyboard Help | Phase 7 |
| RFC-027 | File Utilities Toolbox | Phase 7 |
| RFC-028 | Sync & Compare Advanced | Phase 7 |
| RFC-029 | TC Button Bar & User Macros | Phase 7 |
| RFC-030 | Plugin & Lister Ecosystem | Phase 8 | ⏸️ Deferred |

**说明**: 开工某一 RFC 时，在本文件新建对应 `## RFC-NNN` 小节并从该 RFC 复制检查清单；完工后 `ROADMAP.md` 标 ✅ 并 `git mv` 至 `.spec/rfc/completed/`。

---

## File Ops Priority（文件操作优先 · 2026-07-24）

**策略**: 见 `ROADMAP.md` **Priority 1 — File Operations**。在下列项收束前，**不**开工 RFC-018/025 等非文件操作 RFC。

| 序 | RFC | P0/P1 | 状态 |
|----|-----|-------|------|
| **1** | RFC-016 | P1 审计日志 + 撤销/autorename 路径对齐 | ✅ **(DONE)** |
| 2 | RFC-019 | 归档格式扩展 | ⏳ **(CURRENT)** |
| 3 | RFC-027 | P0 属性 + 目录大小 | ⏳ |
| 4 | RFC-017 | P0 重复文件查找 | ⏳ |
| 5 | RFC-022 | P2 拖放复制/移动 | 🔨 **窗格间已落地** |
| 6 | RFC-028 | 目录↔ZIP 同步 | ⏳ |

**无 RFC 编号缺口**: 文件列表右键菜单（复制/剪切/删除/重命名）— 建议在 RFC-016 P1 后、RFC-019 前或并入 RFC-022 前的小冲刺。

### RFC-016 P1 检查清单（下一冲刺）

- [x] `audit_log` JSONL 模块 + 设置开关
- [x] 撤销栈路径与冲突 `autorename` 实际落盘路径对齐（`FileOpResult.transfers`）
- [x] Rust 单测 + Jest 撤销路径对齐测试
- [ ] 可选：文件列表右键菜单（若本冲刺纳入）

---

## RFC-022: Customization & Tab Parity（P2 进行中）

**状态**: 🔨 **P2 窗格间拖放已落地**（2026-07-25）；P0/P1 ⏳  
**规格**: `.spec/rfc/022-customization-and-tab-parity.md`（含 **§ P2 窗格间拖放**、不变量、回归测试）

### P2 窗格间拖放检查清单

- [x] HTML5 `draggable` 文件行（`ResizableTable`）
- [x] `filePaneDragDrop`：MIME + 内存 `activeDragPayload`（WebView `getData` 回退）
- [x] `commitFilePaneDrop` → `applyFilePaneDropCommit` → `doCopy`/`doMove`（默认复制，Shift=移动）
- [x] 窗格 `onDrop` + 全局 capture 双路径提交
- [x] WebKit `dragend` 先于 `drop`：延迟 session 清理 + `dropHandled` 生命周期
- [x] 对侧悬停 ring（`explorasa:file-pane-drag-hover`）
- [x] Jest：`filePaneDropRegression` + `filePaneDropBridge` + `useFilePaneDragDrop` + `filePanePointerDrag.integration`
- [x] `dragDropEnabled: false`（`tauri.conf.json`）
- [x] 手测：重复拖放触发冲突框（与 F5 一致）
- [ ] 标签间拖放（`TabBar` drop target）
- [ ] Tauri 真壳拖放 E2E（自动化）

### 任务进度

* 2026-07-24 — P2 窗格间拖放前端首版；WebKit session / `stopPropagation` 修复。
* 2026-07-25 — **根因修复**：`tauri.conf.json` `dragDropEnabled: false`；`applyFilePaneDropCommit` 统一 App/测试契约；RFC 合并 P2 单节 + 不变量；`filePaneDropRegression` 回归套件。

---

## RFC-023: Extended Parity P1 Closure（已结案）

**状态**: ✅ **P0 已交付**（2026-07-24 结案）  
**规格**: `.spec/rfc/completed/023-extended-parity-p1-closure.md`

### 检查清单

- [x] `pnpm e2e:tauri`：`scripts/e2e-tauri.mjs`
- [x] `UserCommandsPanel` + `user-commands.json`
- [x] 删除撤销：`restore_from_trash` + vault + Ctrl+Z
- [x] CI：`.github/workflows/e2e-rfc023.yml`
- [x] README / AGENTS 更新

### 开放项（不阻塞结案）

- [ ] 真壳 WebDriver F5/F7 / 切窗格 UI E2E

### 任务进度

* 2026-07-24 — P0 交付合并；RFC 正文结案；下一项 **RFC-024**。

---

## RFC-024: Native Dialogs & Startup Preferences（已结案）

**状态**: ✅ **P0+P1 已交付**（2026-07-24 结案）  
**规格**: `.spec/rfc/completed/024-native-dialogs-and-startup-preferences.md`

### 检查清单

- [x] `tauri-plugin-dialog` + `dialog:default` capability
- [x] `openDirectoryDialog` / `saveFileDialog`（`defaultPath = effectiveDir`）
- [x] 菜单 File → Open / Save 接线
- [x] `SettingsDialog` 常规 Tab：home / last / custom 启动目录
- [x] `resolveBootstrapPath` + Jest
- [x] RFC / ROADMAP 同步

### 任务进度

* 2026-07-24 — P0+P1 交付结案。

---

## RFC-014: Home Directory & Startup Path Defaults（已交付 P0）

**状态**: ✅ P0 已交付（与 `ROADMAP.md` 一致）  
**规格**: `.spec/rfc/completed/014-home-directory-and-startup-defaults.md`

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
**说明**: **不**声称 RFC-013 全文结案。`.spec/rfc/completed/013-*.md` 内仍有 `[ ]`（如可选 CI、Rust 侧删除撤销「若做」、P1 E2E/命令条等）。路线图上的 ✅ 只表示 **当时承诺的 P0 范围** 已合并。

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
