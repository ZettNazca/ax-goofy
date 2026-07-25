import { test, expect } from "@playwright/test";

/** 窗格底栏「新建文件夹」按钮（不依赖 F 键 / 原生菜单） */
test("toolbar 新建文件夹 opens dialog", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.getByRole("button", { name: "新建文件夹" }).click();

  await expect(page.getByTestId("create-dir-dialog")).toBeVisible();
});
