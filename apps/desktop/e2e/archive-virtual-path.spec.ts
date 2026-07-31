import { test, expect } from "@playwright/test";

/** RFC-019 J1–J3、J6：归档虚拟路径（Playwright mock 壳） */

async function openArchiveFromHome(page: import("@playwright/test").Page) {
  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.getByText("demo.tar.bz2").dblclick();
  await expect(pane.getByText("docs")).toBeVisible();
}

test("J1 browse archive root", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.getByText("demo.tar.bz2").dblclick();
  await expect(pane.getByText("docs")).toBeVisible();
  await expect(pane.getByText("[归档浏览]")).toBeVisible();
});

test("J2 navigate inner dir", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const pane = page.getByTestId("file-pane-0");
  await openArchiveFromHome(page);
  await pane.getByText("docs").dblclick();
  await expect(pane.getByText("readme.txt")).toBeVisible();
});

test("J3 breadcrumb parent via Backspace", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const pane = page.getByTestId("file-pane-0");
  await openArchiveFromHome(page);
  await pane.getByText("docs").dblclick();
  await expect(pane.getByText("readme.txt")).toBeVisible();
  await pane.click();
  await page.keyboard.press("Backspace");
  await expect(pane.getByText("docs")).toBeVisible();
  await expect(pane.getByText("readme.txt")).toHaveCount(0);
});

test("J6 magic mismatch error", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.getByText("fake.tar.bz2").dblclick();
  const err = pane.getByTestId("vfs-error");
  await expect(err).toBeVisible();
  await expect(err).toContainText("不匹配");
  await expect(pane.getByText("demo.tar.bz2")).toBeVisible();
});
