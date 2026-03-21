import desktopDevPort from "../config/desktop-dev-port.json";

/** E2E 访问本地 dev server 的根地址（与 Vite / Tauri devUrl 一致） */
export const E2E_BASE_URL = `http://localhost:${desktopDevPort.port}` as const;
