import { test, expect } from "@playwright/test";

// TODO: 迁移到 Tauri 后需使用 WebDriver 或 tauri-driver 进行 E2E 测试
test.skip("homepage has title", async ({ page }) => {
    await page.goto("http://localhost:1420");
    expect(await page.title()).toBe("Explorasa");
});
