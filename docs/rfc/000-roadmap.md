# RFC-000: Explorasa Roadmap & RFC Index

| 字段       | 值                        |
| ---------- | ------------------------- |
| **编号**   | RFC-000                   |
| **标题**   | Explorasa Roadmap & RFC Index |
| **状态**   | Draft                     |
| **作者**   | Explorasa Core Team        |
| **创建日期** | 2026-03-15              |
| **最后更新** | 2026-03-15              |

---

## Summary

本文档是 Explorasa 项目的总体路线图和所有 RFC 的主索引。它定义了项目愿景、当前状态、阶段划分以及每个 RFC 的概要信息，为开发团队提供统一的全局视角和优先级指引。

---

## Context / Problem

### 项目愿景

Explorasa 的目标是复刻 Total Commander 的核心体验，打造一款**现代化、跨平台的双窗格文件管理器**。我们选择 Tauri v2 (Rust 后端) + React 18 + Vite 作为技术基座，以获得接近原生的性能和真正的跨平台能力（Windows / macOS / Linux）。

Total Commander 之所以经久不衰，在于其以下核心价值：

- **键盘驱动**：绝大多数操作可通过快捷键完成，极大提升生产力
- **双窗格设计**：文件操作的源与目标一目了然
- **功能密度**：在一个界面内集成文件操作、搜索、归档、FTP 等功能
- **高度可定制**：快捷键、工具栏、配色均可自定义

Explorasa 将分阶段逐步实现这些能力。

### 当前状态

截至本文档撰写时，Explorasa 已完成以下基础功能：

| 模块                     | 状态     | 说明                                            |
| ------------------------ | -------- | ----------------------------------------------- |
| 双窗格文件浏览器          | ✅ 完成  | `SplitterLayout` + 左右 `FilePane`               |
| 面包屑导航               | ✅ 完成  | `PathBreadcrumb` 组件，支持点击跳转              |
| 设备/驱动器栏             | ✅ 完成  | `DeviceBar` 组件，调用 Rust `list_drives` 命令    |
| 目录列表                 | ✅ 完成  | Rust `list_dir` 命令返回文件条目，前端渲染        |
| 原生菜单 + i18n          | ✅ 完成  | Tauri 原生菜单，i18next 中英文切换               |
| 暗色模式                 | ✅ 完成  | Tailwind CSS + Radix Themes 主题切换             |
| 可调列宽表格              | ✅ 完成  | `ResizableTable` 基于 TanStack Table             |
| 分割布局                 | ✅ 完成  | `SplitterLayout` 支持拖拽调整比例                 |

技术栈概览：

- **前端**：React 18 + Vite + Redux Toolkit + Tailwind CSS + Radix UI + TanStack Table
- **后端**：Tauri v2 (Rust)，async 命令通过 IPC 调用
- **Monorepo**：pnpm + Turborepo，`apps/desktop`、`packages/ui`、`site/`（GitHub Pages）

---

## Goals

1. 建立清晰的阶段化开发路线图，让每个贡献者知道下一步做什么
2. 为所有技术方案提供 RFC 索引，便于查阅和追踪
3. 明确各功能之间的依赖关系，避免并行开发时出现冲突
4. 为社区贡献者提供入口点——每个 RFC 都是一个独立的贡献机会

---

## Proposed Solution

### Phase 1: Foundation（基础能力）

构建文件管理器的核心交互能力。完成后 Explorasa 将具备日常文件管理的基本功能。

| RFC   | 标题                        | 核心目标                                   |
| ----- | --------------------------- | ------------------------------------------ |
| RFC-001 | Core File Operations      | 复制、移动、删除、重命名、新建文件夹         |
| RFC-002 | Multi-Tab Support         | 每个窗格支持多标签页，标签持久化             |
| RFC-003 | Keyboard Navigation       | 完整的键盘导航和快捷键系统                   |

### Phase 2: Power Features（进阶功能）

引入搜索、预览和归档处理，使 Explorasa 成为一站式文件操作工具。

| RFC   | 标题                        | 核心目标                                   |
| ----- | --------------------------- | ------------------------------------------ |
| RFC-004 | Search & Filter           | 文件名/内容搜索，实时过滤，正则支持          |
| RFC-005 | File Viewer               | F3 快速预览——文本、图片、十六进制             |
| RFC-006 | Archive Handling          | 进入压缩包如同进入目录，支持 zip/tar/7z      |

### Phase 3: Productivity（生产力工具）

为高级用户提供自动化和效率工具。

| RFC   | 标题                        | 核心目标                                   |
| ----- | --------------------------- | ------------------------------------------ |
| RFC-007 | Command Line Bar          | 底部命令行，支持快速执行 shell 命令          |
| RFC-008 | Bookmarks                 | 目录书签（Ctrl+D）和快速跳转                 |
| RFC-009 | Multi-Rename              | 批量重命名工具，支持正则、序号、日期模板      |

### Phase 4: Advanced（高级能力）

让 Explorasa 在功能深度上对标 Total Commander。

| RFC   | 标题                        | 核心目标                                   |
| ----- | --------------------------- | ------------------------------------------ |
| RFC-010 | Directory Sync & Compare  | 目录对比、同步，标记差异文件                  |
| RFC-011 | FTP / SFTP                | 远程文件系统面板，像本地目录一样操作          |
| RFC-012 | Customization             | 快捷键自定义、工具栏配置、配色方案            |

---

## Implementation Details

### RFC 全表

| 编号    | 标题                          | 状态   | 阶段    | 依赖                |
| ------- | ----------------------------- | ------ | ------- | ------------------- |
| RFC-000 | Roadmap & RFC Index           | Draft  | —       | —                   |
| RFC-001 | Core File Operations          | Draft  | Phase 1 | —                   |
| RFC-002 | Multi-Tab Support             | Draft  | Phase 1 | —                   |
| RFC-003 | Keyboard Navigation           | Draft  | Phase 1 | RFC-001（功能键绑定）|
| RFC-004 | Search & Filter               | Draft  | Phase 2 | RFC-001             |
| RFC-005 | File Viewer                   | Draft  | Phase 2 | RFC-003（F3 触发）  |
| RFC-006 | Archive Handling              | Draft  | Phase 2 | RFC-001             |
| RFC-007 | Command Line Bar              | Draft  | Phase 3 | —                   |
| RFC-008 | Bookmarks                     | Draft  | Phase 3 | RFC-002             |
| RFC-009 | Multi-Rename                  | Draft  | Phase 3 | RFC-001             |
| RFC-010 | Directory Sync & Compare      | Draft  | Phase 4 | RFC-001             |
| RFC-011 | FTP / SFTP                    | Draft  | Phase 4 | RFC-001, RFC-002    |
| RFC-012 | Customization                 | Draft  | Phase 4 | RFC-003             |

### RFC 生命周期

每个 RFC 遵循以下状态流转：

```
Draft → Under Review → Accepted → In Progress → Completed
                    ↘ Rejected / Deferred
```

- **Draft**：初稿，可随时修改
- **Under Review**：提交 PR 供团队讨论
- **Accepted**：方案通过，可开始实施
- **In Progress**：开发中
- **Completed**：功能已合并到主分支

### 文件组织规范

所有 RFC 文档存放在 `docs/rfc/` 目录下，命名格式为 `NNN-kebab-case-title.md`。配套的设计图、流程图等资源放在 `docs/rfc/assets/` 子目录中。

---

## Alternatives Considered

1. **不使用 RFC 流程，直接开发**：对于个人项目可行，但随着功能复杂度增长，缺乏设计文档会导致架构混乱和返工。RFC 流程的开销在中长期会被节省的返工时间所抵消。

2. **使用 GitHub Issues 替代 RFC**：Issues 适合 Bug 追踪和小型任务，但不适合记录完整的技术方案。RFC 文档可以包含足够的上下文、替代方案分析和设计决策理由。

3. **一次性完整设计所有功能**：瀑布式设计的风险是前期假设可能在实现过程中被推翻。分阶段 RFC 允许每个功能独立演进，后续 RFC 可以基于前序功能的实际实现经验来调整设计。

---

## Risks and Concerns

| 风险                          | 影响   | 缓解措施                                    |
| ----------------------------- | ------ | ------------------------------------------- |
| Tauri v2 尚在快速演进          | 中     | 锁定 Tauri 版本，关注 changelog，及时适配    |
| 跨平台文件系统差异             | 高     | Rust 后端统一抽象，前端不直接处理 FS 差异     |
| 功能范围蔓延                  | 中     | 严格按 RFC 范围实现，新想法写新 RFC           |
| 键盘快捷键与系统快捷键冲突      | 低     | RFC-012 提供自定义能力作为兜底方案            |

---

## Testing Strategy

- 每个 RFC 在 Implementation Details 中必须包含专门的测试计划
- Rust 后端命令使用 `#[cfg(test)]` 模块 + 临时目录进行单元测试
- React 组件使用 `@testing-library/react` + Jest 进行单元测试
- 关键用户流程使用 Playwright 进行端到端测试
- CI/CD 流水线（Turborepo + GitHub Actions）确保每次提交都通过测试

---

## Dependencies

- **Tauri v2**：`@tauri-apps/api ^2`，`@tauri-apps/cli ^2`
- **React 18**：`react ^18.2.0`
- **Redux Toolkit**：`@reduxjs/toolkit ^1.9.3`
- **Tailwind CSS**：`tailwindcss ^3.4`
- **Radix UI**：`@radix-ui/themes ^3.2.1`
- **TanStack Table**：`@tanstack/react-table ^8.21.3`
- **pnpm + Turborepo**：Monorepo 管理
- **Playwright**：E2E 测试框架
