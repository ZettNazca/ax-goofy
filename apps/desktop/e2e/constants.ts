import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const { port } = JSON.parse(
    readFileSync(join(__dirname, "..", "config", "desktop-dev-port.json"), "utf8"),
) as { port: number };

/** E2E 访问本地 dev server 的根地址（与 Vite / Tauri devUrl 一致） */
export const E2E_BASE_URL = `http://localhost:${port}` as const;
