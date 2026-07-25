/**
 * Playwright E2E 专用 Vite：端口与 Tauri dev（1422）隔离。
 * 端口见 `config/desktop-e2e-port.json` 与仓库外 `ws/prj/port.md`。
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const kill = require("kill-port");

const __dirname = dirname(fileURLToPath(import.meta.url));
const configPath = join(__dirname, "..", "config", "desktop-e2e-port.json");
const { port } = JSON.parse(readFileSync(configPath, "utf8"));

try {
    await kill(port, "tcp");
} catch {
    // 端口空闲时忽略
}
