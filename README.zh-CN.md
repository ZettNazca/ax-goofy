# Commando

基于 **Tauri v2 + React + Vite** 的 Total Commander 替代方案，以 **pnpm + Turborepo** monorepo 组织。

[English](README.md) | 简体中文

## Monorepo 结构

```
commando/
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

```sh
pnpm install
pnpm dev
```

## 包说明

| 包 | 说明 |
|---|------|
| `@commando/desktop` | Tauri 桌面文件管理器 |
| `@commando/ui` | 共享 UI 组件 (SplitterLayout, ResizableTable, DeviceBar, PathBreadcrumb, ThemeSwitcher) |
| `@commando/site` | GitHub Pages 项目站点 |
