import { test, expect } from "@playwright/test";
import { E2E_BASE_URL } from "./constants";

// TODO: 迁移到 Tauri 后需使用 WebDriver 或 tauri-driver 进行 E2E 测试
// 当前暂时使用 web 模式测试核心 UI 组件逻辑
test.skip("breadcrumb displays and navigates correctly", async ({ page }) => {
    await page.goto(E2E_BASE_URL);
    await expect(page.getByText("Users")).toBeVisible();
    await expect(page.getByText("albert.li")).toBeVisible();
    await page.getByText("Users").click();
});
