# Explorasa Roadmap

> 简体中文 | [English](README.en.md)

**冲刺台账**：详细勾选与日期见 [`TASK_TRACKING.md`](./TASK_TRACKING.md)。更新任一文件时，请 **同步 RFC 状态（✅ / 🔨 / ⏳）**，避免与下表漂移。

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
| Phase 4 | RFC-011 | FTP / SFTP | ✅ 完成 | 远程连接 + 上传下载 |
| Phase 4 | RFC-012 | Customization | ✅ 完成 | 自定义列/颜色/字体/主题/布局 |
| Phase 5 | RFC-013 | Extended TC Parity & Quality | ✅ P0 已交付 | **非整篇结案**：队列+撤销+文档/P0 清单已合；P1（Tauri WebView E2E、可选 CI、用户命令条）与正文部分 `[ ]` 仍未关闭 — 见 `docs/rfc/013-*.md` |
| Phase 5 | RFC-014 | Home Directory & Startup Path Defaults | 🔨 进行中 | 启动 bootstrap + 对话框 fallbacks（home）已落地；`effectiveDir` 抽离、Jest、原生 folder dialog defaultPath（P1）待补 |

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

## 状态说明

- ✅ 完成 — **该 RFC 在路线图层面承诺的范围** 已实现并合并（若备注或 `TASK_TRACKING` 写明 **P0**，则 **不含** 未关闭的 P1 / 可选项；勿把「路线图一格 ✅」理解成规格正文每一条都已勾选）。
- ✅ P0 已交付 — **明确**仅 P0 收束；P1 仍以 RFC 正文与备注为准。
- 🔨 进行中 — 当前正在开发
- ⏳ 待开始 — 尚未开始
- ❌ 已取消 — 不再计划实现
