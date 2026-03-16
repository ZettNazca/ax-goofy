# Commando

A Total Commander alternative built with **Tauri v2 + React + Vite**, organized as a **pnpm + Turborepo** monorepo.

## Monorepo Structure

```
commando/
├── apps/
│   └── desktop/            Tauri desktop application
│       ├── src/            React frontend
│       ├── src-tauri/      Rust backend
│       └── package.json
├── packages/
│   └── ui/                 Shared UI components
│       ├── src/
│       └── package.json
├── site/                   GitHub Pages project site
│   ├── src/
│   └── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

## Prerequisites

- [Node.js](https://nodejs.org/) >= 18
- [pnpm](https://pnpm.io/) >= 10
- [Rust](https://www.rust-lang.org/tools/install) >= 1.77
- Platform-specific Tauri dependencies: [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/)

## Quick Start

```sh
pnpm install
pnpm dev
```

## Packages

| Package | Description |
|---------|-------------|
| `@commando/desktop` | Tauri desktop file manager |
| `@commando/ui` | Shared UI components (SplitterLayout, ResizableTable, DeviceBar, PathBreadcrumb, ThemeSwitcher) |
| `@commando/site` | GitHub Pages project site |

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start all dev servers (Turborepo) |
| `pnpm build` | Build all packages |
| `pnpm test` | Run all tests |
| `pnpm --filter @commando/desktop dev` | Dev desktop app only |
| `pnpm --filter @commando/site dev` | Dev site only |
