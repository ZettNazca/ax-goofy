import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const { port } = JSON.parse(
    readFileSync(join(__dirname, "..", "config", "desktop-e2e-port.json"), "utf8"),
) as { port: number };

/** Playwright E2E mock Vite（与 Tauri dev 1422 隔离，见 ws/prj/port.md） */
export const E2E_BASE_URL = `http://localhost:${port}` as const;
