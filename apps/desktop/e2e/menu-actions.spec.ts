import { test, expect } from "@playwright/test";

async function emitMenuAction(
  page: import("@playwright/test").Page,
  action: string
): Promise<void> {
  await page.evaluate((id) => {
    const emit = (
      window as unknown as { __e2eEmitMenuAction?: (a: string) => void }
    ).__e2eEmitMenuAction;
    if (!emit) throw new Error("E2E menu-action bridge not installed");
    emit(id);
  }, action);
}

test.describe("menu-action → App handlers", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByTestId("file-pane-0")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("create-dir", async ({ page }) => {
    await emitMenuAction(page, "create-dir");
    await expect(page.getByTestId("create-dir-dialog")).toBeVisible();
  });

  test("open-settings", async ({ page }) => {
    await emitMenuAction(page, "open-settings");
    await expect(page.getByRole("heading", { name: "设置" })).toBeVisible();
  });

  test("remote-connect", async ({ page }) => {
    await emitMenuAction(page, "remote-connect");
    await expect(page.getByText("连接远程服务器")).toBeVisible();
  });
});
