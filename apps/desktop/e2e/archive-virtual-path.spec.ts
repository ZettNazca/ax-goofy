import { test, expect } from "@playwright/test";
import {
  E2E_ARCHIVE_INNER,
  E2E_HOME,
  openArchiveInner,
  readInvokeLog,
  resetInvokeLog,
} from "./helpers/archive-vfs";

/** RFC-019 J1–J7、J6：归档虚拟路径（Playwright mock 壳） */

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

test("J4 extract to opposite pane via F5", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await resetInvokeLog(page);
  await openArchiveInner(page);

  const pane0 = page.getByTestId("file-pane-0");
  await pane0.click();
  const readmeRow = pane0.locator('[data-row-index="0"]');
  await expect(readmeRow).toContainText("readme.txt");
  await readmeRow.click();
  await pane0.press("F5");

  const log = await readInvokeLog(page);
  const plan = log.find((e) => e.cmd === "plan_vfs_operation");
  expect(plan?.args).toMatchObject({
    sources: [`${E2E_ARCHIVE_INNER}/readme.txt`],
    dest: E2E_HOME,
    op: "copy",
  });
  expect(log.some((e) => e.cmd === "extract_archive")).toBe(true);
});

test("S3 browse 7z archive root", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.getByText("demo.7z").dblclick();
  await expect(pane.getByText("docs")).toBeVisible();
  await expect(pane.getByText("[归档浏览]")).toBeVisible();
});

test("S4 browse rar archive root", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.getByText("demo.rar").dblclick();
  await expect(pane.getByText("docs")).toBeVisible();
  await expect(pane.getByText("[归档浏览]")).toBeVisible();
});

test("J7 selective multi-file extract via F5", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await resetInvokeLog(page);
  await openArchiveInner(page);

  const pane0 = page.getByTestId("file-pane-0");
  await pane0.click();
  const boxes = pane0.getByRole("checkbox", { name: "Select row" });
  await boxes.nth(0).click();
  await boxes.nth(1).click({ modifiers: ["Shift"] });
  await expect(pane0.getByText("已选中 2 项")).toBeVisible();
  await pane0.press("F5");

  const log = await readInvokeLog(page);
  const plan = log.find((e) => e.cmd === "plan_vfs_operation");
  expect(plan?.args?.sources).toEqual(
    expect.arrayContaining([
      `${E2E_ARCHIVE_INNER}/readme.txt`,
      `${E2E_ARCHIVE_INNER}/notes.txt`,
    ]),
  );
  const extract = log.find((e) => e.cmd === "extract_archive");
  expect(extract?.args).toMatchObject({
    archivePath: "/tmp/demo.tar.bz2",
    dest: E2E_HOME,
  });
  expect(extract?.args?.entries).toEqual(
    expect.arrayContaining(["docs/readme.txt", "docs/notes.txt"]),
  );
});
