import { test, expect } from "@playwright/test";
import { E2E_BASE_URL } from "./constants";

/** Agent-runnable smoke: Vite shell mounts React root (browser mode, no Tauri IPC). */
test("dev shell loads", async ({ page }) => {
    await page.goto(E2E_BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#root")).toBeVisible({ timeout: 15_000 });
});
