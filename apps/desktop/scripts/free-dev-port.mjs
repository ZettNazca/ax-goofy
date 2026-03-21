/**
 * 在启动 Vite 前尝试释放桌面开发端口，避免上次未退出的 dev 进程占用导致
 * `Error: Port 1420 is already in use`。
 * 端口数值来自 `config/desktop-dev-port.json`（与 `vite.config.ts`、`tauri.conf.json` 的 devUrl 需保持一致）。
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
/** kill-port 为 CommonJS，通过 createRequire 在 ESM 中加载 */
const kill = require("kill-port");

const __dirname = dirname(fileURLToPath(import.meta.url));
const configPath = join(__dirname, "..", "config", "desktop-dev-port.json");
const { port } = JSON.parse(readFileSync(configPath, "utf8"));

try {
    await kill(port, "tcp");
} catch {
    // 无进程监听该端口时 kill-port 会拒绝；忽略即可，继续启动 Vite
}
