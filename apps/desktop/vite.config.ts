import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import desktopDevPort from "./config/desktop-dev-port.json";

/** 与 `site` 默认 5173 错开；与 `tauri.conf.json` 的 `devUrl` 一致（见 `config/desktop-dev-port.json`） */
const DEV_PORT = desktopDevPort.port;

const host = process.env.TAURI_DEV_HOST;
const e2eMock = process.env.VITE_E2E_MOCK === "true";

// https://vitejs.dev/config/
export default defineConfig({
    resolve: {
        alias: {
            "@": path.join(__dirname, "src"),
            ...(e2eMock
                ? {
                      "@tauri-apps/api/core": path.join(
                          __dirname,
                          "src/e2e/mock-tauri-core.ts"
                      ),
                      "@tauri-apps/api/event": path.join(
                          __dirname,
                          "src/e2e/mock-tauri-event.ts"
                      ),
                      "@tauri-apps/api/window": path.join(
                          __dirname,
                          "src/e2e/mock-tauri-window.ts"
                      ),
                  }
                : {}),
        },
    },
    plugins: [react()],
    clearScreen: false,
    server: {
        port: DEV_PORT,
        strictPort: true,
        host: host || false,
        hmr: host
            ? {
                  protocol: "ws",
                  host,
                  port: DEV_PORT,
              }
            : undefined,
        watch: {
            ignored: ["**/src-tauri/**"],
        },
    },
    envPrefix: ["VITE_", "TAURI_ENV_*"],
    build: {
        target:
            process.env.TAURI_ENV_PLATFORM === "windows"
                ? "chrome105"
                : "safari13",
        minify: !process.env.TAURI_ENV_DEBUG ? "esbuild" : false,
        sourcemap: !!process.env.TAURI_ENV_DEBUG,
    },
});
