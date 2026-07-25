import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import desktopDevPort from "./config/desktop-dev-port.json";
import desktopE2ePort from "./config/desktop-e2e-port.json";

const host = process.env.TAURI_DEV_HOST;
const e2eMock = process.env.VITE_E2E_MOCK === "true";

/** Tauri / 日常 dev → 1422；Playwright E2E mock → 4176（见 ws/prj/port.md） */
const DEV_PORT = e2eMock ? desktopE2ePort.port : desktopDevPort.port;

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
