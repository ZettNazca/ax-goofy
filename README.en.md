# Explorasa

> **E**xplorasa — **Y**et **A**nother **T**otal **C**ommander

A cross-platform dual-pane file manager aiming to replicate the efficient workflow of [Total Commander](https://www.ghisler.com/). Built with **Tauri v2 + React + Vite**, organized as a **pnpm + Turborepo** monorepo.

[简体中文](README.md) | English

## RFC & collaboration

- Specs: `docs/rfc/` (index: `docs/rfc/000-roadmap.md`)
- Progress: `ROADMAP.md` · Active tasks: `TASK_TRACKING.md`
- **AI / Cursor**: see [AGENTS.md](AGENTS.md) for the RFC workflow skill and agent rule

## Monorepo Structure

```
explorasa/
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
├── dev.config.yaml         @systembug/pangu entry (pnpm dev)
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

Dev entry uses [**@systembug/pangu**](https://www.npmjs.com/package/@systembug/pangu) (interactive menu; config: **`dev.config.yaml`** at repo root). On npm the scope is **lowercase** `@systembug/pangu`. This is **not** the typography `pangu` (CJK spacing) package.

```sh
pnpm install
pnpm dev                    # menu: pick desktop or site (only one process)
pnpm run dev -- desktop     # skip menu; same as pnpm desktop
pnpm desktop                # direct Tauri dev
```

Desktop Vite URL: `http://localhost:1420` (matches `devUrl` in `apps/desktop/src-tauri/tauri.conf.json`). Avoid `pnpm exec turbo dev` for routine work (parallel dev servers, port clashes).

## Packages

| Package | Description |
|---------|-------------|
| `@explorasa/desktop` | Tauri desktop file manager |
| `@explorasa/ui` | Shared UI components (SplitterLayout, ResizableTable, DeviceBar, PathBreadcrumb, ThemeSwitcher) |
| `@explorasa/site` | GitHub Pages project site |

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | **@systembug/pangu:** pick a workspace package, then one `pnpm --filter … dev` |
| `pnpm desktop` | **Desktop:** `tauri dev` (no menu) |
| `pnpm site:dev` | **Site only:** Vite for GitHub Pages (default port 5173) |
| `pnpm build` | Build all packages (Turborepo) |
| `pnpm test` | Run all tests |
| `pnpm desktop:build` | Build desktop bundles |
| `pnpm site:build` | Build site |

Do **not** use `pnpm exec turbo dev` for day-to-day work: it runs multiple `dev` tasks in parallel (port clashes, noisy logs). Use it only when you intentionally need that.
