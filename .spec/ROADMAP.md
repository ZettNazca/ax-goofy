# Explorasa Roadmap

> 简体中文 | [English](README.en.md)

**冲刺台账**：详细勾选与日期见 [`TASK_TRACKING.md`](./TASK_TRACKING.md)。  
**RFC 规格**：`.spec/rfc/NNN-*.md`（Total Commander parity 缺口 RFC-016～030 已立项）。

更新任一文件时，请 **同步 RFC 状态（✅ / 🔨 / ⏳）**，避免与下表漂移。

## 进度总览

| 阶段 | RFC | 标题 | 状态 | 备注 |
|------|-----|------|------|------|
| Phase 1 | RFC-001 | Core File Operations | ✅ 完成 | 复制/移动/删除/重命名/新建文件夹 |
| Phase 1 | RFC-002 | Multi-Tab Support | ✅ 完成 | 每个窗格多标签页 + 持久化 |
| Phase 1 | RFC-003 | Keyboard Navigation | ✅ 完成 | 完整键盘导航、光标、快速搜索 |
| Phase 2 | RFC-004 | Search & Filter | ✅ 完成 | 文件搜索 + Ctrl+F 快速过滤 |
| Phase 2 | RFC-005 | File Viewer | ✅ 完成 | F3 文本/十六进制/图片预览 |
| Phase 2 | RFC-006 | Archive Handling | ✅ 完成 | ZIP/TAR/TAR.GZ 浏览与解压缩 |
| Phase 3 | RFC-007 | Command Line Bar | ✅ 完成 | 底部命令行 + 输出面板 |
| Phase 3 | RFC-008 | Bookmarks | ✅ 完成 | 目录书签 + 分类管理 |
| Phase 3 | RFC-009 | Multi-Rename | ✅ 完成 | 批量重命名 + 实时预览 + 撤销 |
| Phase 4 | RFC-010 | Directory Sync & Compare | ✅ 完成 | 目录对比 + 文件 diff + 同步 |
| Phase 4 | RFC-011 | FTP / SFTP | ✅ 完成 | 远程连接 + 上传下载（高级见 RFC-021） |
| Phase 4 | RFC-012 | Customization | ✅ 完成 | 自定义列/颜色/字体/主题/布局 |
| Phase 5 | RFC-013 | Extended TC Parity & Quality | ✅ P0 已交付 | P1 余量见 **RFC-023** |
| Phase 5 | RFC-014 | Home Directory & Startup Path Defaults | ✅ P0 已交付 | P1 余量见 **RFC-024** |
| Phase 6 | RFC-015 | Rust Backend Cargo Workspace Refactoring | ✅ 完成 | `crates/*` workspace |
| Phase 6 | RFC-016 | Core File Operations Parity | ✅ P0 已交付 | 全部自动重命名、symlink 防环、冲突策略持久化；P1 审计日志见 RFC 正文 |
| Phase 6 | RFC-017 | Search & Duplicate Finder | ⏳ 待开始 | 重复文件、搜索模板、归档内搜索 |
| Phase 6 | RFC-018 | Quick View & Viewer Parity | ⏳ 待开始 | Ctrl+Q、增强预览、MD/PDF/媒体 |
| Phase 6 | RFC-019 | Archive Format Parity | ⏳ 待开始 | 7Z/RAR、TAR.BZ2/XZ、归档互拷/追加 |
| Phase 6 | RFC-020 | Command Line Parity | ⏳ 待开始 | Tab 补全、外开终端、历史持久化 |
| Phase 6 | RFC-022 | Customization & Tab Parity | ⏳ 待开始 | 缩略图网格、Git 列、标签拖拽/颜色 |
| Phase 6 | RFC-023 | Extended Parity P1 Closure | ⏳ 待开始 | Tauri E2E、用户命令条、删除撤销 |
| Phase 6 | RFC-024 | Native Dialogs & Startup Preferences | ⏳ 待开始 | 原生选目录、可配置启动目录 |
| Phase 7 | RFC-021 | FTP/SFTP Advanced | ⏳ 待开始 | FTPS、FXP、断点续传、代理、连接管理 |
| Phase 7 | RFC-025 | Directory Tree & Branch View | ⏳ 待开始 | 目录树、分支/扁平视图、隐藏文件 |
| Phase 7 | RFC-026 | Selection Mask & Keyboard Help | ⏳ 待开始 | NUM+/−、恢复选择、F1 帮助、Vim 模式 |
| Phase 7 | RFC-027 | File Utilities Toolbox | ⏳ 待开始 | 分割合并、属性、编码、目录大小 |
| Phase 7 | RFC-028 | Sync & Compare Advanced | ⏳ 待开始 | 目录↔ZIP 同步、可编辑 diff |
| Phase 7 | RFC-029 | TC Button Bar & User Macros | ⏳ 待开始 | 用户按钮栏、宏变量 |
| Phase 8 | RFC-030 | Plugin & Lister Ecosystem | ⏸️ Deferred | 插件生态；无时间表，TC parity 不依赖 |

## TC Parity 缺口映射（RFC-016～030）

| 来源 | 新 RFC |
|------|--------|
| RFC-001 结案 ⚠️/❌ | RFC-016 |
| RFC-004 P1/P2 | RFC-017 |
| RFC-005 P1/P2 | RFC-018 |
| RFC-006 P1/P2 | RFC-019 |
| RFC-007 P1/P2 | RFC-020 |
| RFC-011 P1+ | RFC-021 |
| RFC-002 P1/P2 + RFC-012 缺口 | RFC-022 |
| RFC-013 P1 余量 | RFC-023 |
| RFC-014 P1/P2 | RFC-024 |
| TC 目录树/分支视图（无旧 RFC） | RFC-025 |
| RFC-003 P2 + TC 掩码选择 | RFC-026 |
| TC 工具箱（无旧 RFC） | RFC-027 |
| RFC-010 扩展 | RFC-028 |
| RFC-013 P1 用户命令 + TC 按钮栏 | RFC-029 |
| RFC-013 P2 插件/Lister | RFC-030 |

## 已完成的基础设施

| 模块 | 状态 | 说明 |
|------|------|------|
| 双窗格文件浏览器 | ✅ 完成 | SplitterLayout + 左右 FilePane |
| 面包屑导航 | ✅ 完成 | PathBreadcrumb 组件 |
| 设备/驱动器栏 | ✅ 完成 | DeviceBar + Rust list_drives |
| 目录列表 | ✅ 完成 | Rust list_dir + 前端渲染 |
| 原生菜单 + i18n | ✅ 完成 | Tauri 原生菜单 + i18next |
| 暗色模式 | ✅ 完成 | Tailwind + Radix Themes |
| 可调列宽表格 | ✅ 完成 | ResizableTable + TanStack Table |
| Monorepo | ✅ 完成 | pnpm + Turborepo |
| App 图标 | ✅ 完成 | 全平台图标生成 |
| Rust workspace | ✅ 完成 | RFC-015 `crates/*` |

## 状态说明

- ✅ 完成 — **该 RFC 在路线图层面承诺的范围** 已实现并合并（若备注写明 **P0**，则 **不含** 未关闭的 P1 / 可选项）。
- ✅ P0 已交付 — **明确**仅 P0 收束；P1 仍以 RFC 正文与备注为准。
- 🔨 进行中 — 当前正在开发
- ⏳ 待开始 — 尚未开始
- ⏸️ Deferred — 有意保留规格，**当前不排期**（可随时重新立项）
- ❌ 已取消 — 不再计划实现

## 建议实现顺序（Phase 6 起）

**Foundation（当前优先）**

1. ~~**RFC-016**~~ ✅ P0 — 核心文件操作可靠
2. **RFC-023** → **RFC-024** — 删除撤销、E2E、原生对话框
3. **RFC-018** → **RFC-019** → **RFC-017** — Quick View、归档、重复文件

**后续**

4. **RFC-020** → **RFC-022** → **RFC-021**
5. **RFC-025**～**029**
6. ~~**RFC-030**~~（插件 — **Deferred**）
