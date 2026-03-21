# Explorasa

> **E**xplorasa — **Y**et **A**nother **T**otal **C**ommander

跨平台双窗格文件管理器，致力于复刻 [Total Commander](https://www.ghisler.com/) 的高效操作体验。基于 **Tauri v2 + React + Vite** 构建，以 **pnpm + Turborepo** monorepo 组织。

简体中文 | [English](README.en.md)

## RFC 与协作

- 功能规格：`docs/rfc/`（索引见 `docs/rfc/000-roadmap.md`）
- 进度总览：`ROADMAP.md` · 当前任务：`TASK_TRACKING.md`
- **AI / Cursor**：RFC 工作流技能与代理说明见 [AGENTS.md](AGENTS.md)

## Monorepo 结构

```
explorasa/
├── apps/
│   └── desktop/            Tauri 桌面应用
│       ├── src/            React 前端
│       ├── src-tauri/      Rust 后端
│       └── package.json
├── packages/
│   └── ui/                 共享 UI 组件
│       ├── src/
│       └── package.json
├── site/                   GitHub Pages 项目站点
│   ├── src/
│   └── package.json
├── dev.config.yaml         @systembug/pangu 开发入口（pnpm dev）
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

## 环境要求

- [Node.js](https://nodejs.org/) >= 18
- [pnpm](https://pnpm.io/) >= 10
- [Rust](https://www.rust-lang.org/tools/install) >= 1.77
- Tauri 平台依赖: [Tauri 环境配置](https://v2.tauri.app/start/prerequisites/)

## 快速开始

开发入口使用 [**@systembug/pangu**](https://www.npmjs.com/package/@systembug/pangu)（交互式菜单，配置见根目录 **`dev.config.yaml`**）。npm 上包名为 **小写** `@systembug/pangu`；与排版库 `pangu`（盘古之白）不是同一个包。

```sh
pnpm install
pnpm dev                    # 出现菜单：选「桌面应用」或「项目站点」，只启动一项
pnpm run dev -- desktop     # 无菜单，直接启动桌面（等价于 pnpm desktop）
pnpm desktop                # 同上，直接启动 Tauri
```

桌面 Vite 地址：`http://localhost:1420`（与 `apps/desktop/src-tauri/tauri.conf.json` 的 `devUrl` 一致）。不要用 `pnpm exec turbo dev` 日常并行起多个 dev，易抢端口。

## 包说明

| 包 | 说明 |
|---|------|
| `@explorasa/desktop` | Tauri 桌面文件管理器 |
| `@explorasa/ui` | 共享 UI 组件 (SplitterLayout, ResizableTable, DeviceBar, PathBreadcrumb, ThemeSwitcher) |
| `@explorasa/site` | GitHub Pages 项目站点 |

## 常用命令

| 命令 | 说明 |
|------|------|
| `pnpm dev` | **@systembug/pangu**：交互选包后只起一个 `pnpm --filter … dev` |
| `pnpm desktop` | 直接启动桌面：`tauri dev`（不经菜单） |
| `pnpm site:dev` | **仅** GitHub Pages 站点（Vite，默认端口 5173） |
| `pnpm build` | 构建所有包（Turborepo） |
| `pnpm test` | 运行所有测试 |
| `pnpm desktop:build` | 构建桌面安装包 |
| `pnpm site:build` | 构建站点 |

说明：不要用 `pnpm exec turbo dev` 作为日常入口，它会并行跑多个包的 `dev`，易占端口、也难读日志。需要并行时再自行执行。
