# Explorasa

> **E**xplorasa — **Y**et **A**nother **T**otal **C**ommander

Cross-platform dual-pane file manager. **Tauri v2 + Vite + React**.

| Area | Role |
|------|------|
| **`apps/desktop`** | The Tauri app: React in `src/`, Rust in `src-tauri/`. Scripts follow the [Tauri + Vite](https://v2.tauri.app/start/create-project/) layout: `dev` / `build` = Vite; `tauri:dev` / `tauri:build` = Tauri CLI. |
| **`packages/ui`** | Workspace shared components. |
| **`site/`** | GitHub Pages site (standalone Vite). |

See **`docs/architecture/monorepo-boundaries.md`**.

[简体中文](README.md) | English

## RFC & collaboration

- Specs: `docs/rfc/` (index: `docs/rfc/000-roadmap.md`)
- Progress: `ROADMAP.md` · `TASK_TRACKING.md`
- **AI / Cursor**: [AGENTS.md](AGENTS.md)

## Layout

```
explorasa/
├── apps/desktop/       Tauri + Vite + React
├── packages/ui/        Shared components
├── site/               GitHub Pages site
├── dev.config.yaml     pangu (pnpm dev)
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

## Prerequisites

- Node ≥ 18 · pnpm ≥ 10 · Rust ≥ 1.77 · [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

## Commands

```sh
pnpm install
pnpm dev              # @systembug/pangu: pick desktop or site
pnpm desktop          # tauri dev (no pangu)
pnpm site:dev
pnpm site:build
pnpm build
pnpm test
pnpm lint
pnpm desktop:build
```

**Note**: In `apps/desktop`, `pnpm dev` starts **Vite only**. For the full desktop app use **`pnpm run tauri:dev`**, repo root **`pnpm desktop`**, or **`pnpm dev`** → choose desktop (pangu uses `args` to run `tauri:dev`).

### Desktop dev port in use

If you see `Port 1420 is already in use`, `pnpm dev` (and Tauri’s `beforeDevCommand`) runs `scripts/free-dev-port.mjs` first to free the port from `apps/desktop/config/desktop-dev-port.json`. If it still fails, stop the process manually (e.g. `lsof -i :1420`). When you change the port in that JSON, also update `build.devUrl` in `apps/desktop/src-tauri/tauri.conf.json`.
