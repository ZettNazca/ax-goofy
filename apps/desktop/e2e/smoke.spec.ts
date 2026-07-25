import { test, expect } from "@playwright/test";
import { E2E_BASE_URL } from "./constants";

/** Agent-runnable smoke: Vite shell mounts React root (browser mode, no Tauri IPC). */
test("dev shell loads", async ({ page }) => {
    await page.goto(E2E_BASE_URL, { waitUntil: "domcontentloaded" });
    // 浏览器模式无 Tauri 时 React 可能因 IPC 未就绪而不渲染子树；仅断言根节点挂载
    await expect(page.locator("#root")).toBeAttached({ timeout: 15_000 });
});
