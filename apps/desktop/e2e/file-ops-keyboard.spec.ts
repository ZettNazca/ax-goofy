import { test, expect } from "@playwright/test";

/** E2E（VITE_E2E_MOCK）：F7 新建文件夹对话框 */
test("F7 opens create folder dialog", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.click();
  await pane.press("F7");

  await expect(page.getByTestId("create-dir-dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "📁 新建文件夹" })
  ).toBeVisible();
});

/** E2E：F8 删除确认（回收站 / 永久） */
test("F8 opens delete confirm with trash and permanent actions", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.click();

  // 选中第一行（readme.txt）
  await expect(pane.locator('[data-row-index="0"]')).toBeVisible({
    timeout: 15_000,
  });
  await pane.locator('[data-row-index="0"]').click();
  await pane.press("F8");

  const dialog = page.getByTestId("delete-confirm-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "移到回收站" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "永久删除" })).toBeVisible();
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).toBeHidden();
});
