# package.json 结构与脚本分析

## 1. 脚本部分
- `dev`：启动 Tauri 开发模式（自动启动 Vite 前端 + Rust 后端）。
- `dev:fe`：仅启动 Vite 前端开发服务器。
- `build`：执行 Tauri 生产构建（前端 + Rust 后端 + 打包）。
- `build:fe`：仅构建前端（`vite build`）。
- `test`：运行 Jest 单元测试。

## 2. 依赖与开发依赖
- 前端主流依赖如 React、Redux、@tanstack/react-table、@radix-ui 相关、dnd-kit、i18next 等均已配置。
- `@tauri-apps/api` 用于前端与 Tauri Rust 后端通信。
- 开发依赖包括 Vite、TypeScript、Jest、Playwright、Tailwind、`@tauri-apps/cli` 等。

## 3. Node 版本与 Volta
- `engines` 指定 Node 14.18+ 或 16+。
- `volta` 指定 Node 22.16.0、Yarn 1.22.17（但脚本实际用 npm）。

## 4. 后端入口
- Tauri 后端入口为 `src-tauri/src/lib.rs`，由 `tauri.conf.json` 配置。

## 5. 描述与作者信息
- 项目描述、作者、MIT 协议、私有属性等。

## 6. 无多余字段
- 没有多余的配置或冗余脚本，结构清晰。

---

> 本文档用于团队查阅 package.json 结构与脚本设计，便于后续维护与协作。
