# Monorepo 边界

| 路径 | 作用 |
|------|------|
| **`apps/desktop`** | **Tauri + Vite + React**：`package.json` 里 **`dev` = `vite`**、`**build** = `vite build`**（与 [Tauri + Vite 模板](https://v2.tauri.app/start/create-project/) 一致）；**`tauri:dev` / `tauri:build`** 跑完整 Tauri。`tauri.conf.json` 的 `beforeDevCommand` / `beforeBuildCommand` 调 `pnpm run dev` / `pnpm run build`。 |
| **`packages/ui`** | 仅 workspace **共享组件**，供 desktop 引用。 |
| **`site/`** | **GitHub Pages** 文档站（独立 Vite），与桌面应用分离。 |

## 根目录 `pnpm dev`

使用 **`@systembug/pangu`**，配置 **`dev.config.yaml`**。桌面项带 **`args: [run, tauri:dev]`**，否则 pangu 默认只会执行子包的 **`dev` 脚本**（即 **仅 Vite**，不会起 Tauri）。
