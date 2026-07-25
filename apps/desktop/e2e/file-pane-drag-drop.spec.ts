import { test, expect } from "@playwright/test";
import {
  crossPaneDrop,
  readInvokeLog,
  resetInvokeLog,
  waitForPaneReady,
} from "./helpers/file-pane-drop";

test.beforeEach(async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await resetInvokeLog(page);
  await waitForPaneReady(page);
});

test("pane drop without shift invokes copy_files", async ({ page }) => {
  await crossPaneDrop(page, { targetPaneIndex: 1, moveOnDrop: false });

  const log = await readInvokeLog(page);
  expect(log.filter((e) => e.cmd === "copy_files").length).toBeGreaterThanOrEqual(
    1,
  );
  expect(log.some((e) => e.cmd === "move_files")).toBe(false);
});

test("pane shift drop invokes move_files", async ({ page }) => {
  await crossPaneDrop(page, { targetPaneIndex: 1, moveOnDrop: true });

  const log = await readInvokeLog(page);
  expect(log.filter((e) => e.cmd === "move_files").length).toBeGreaterThanOrEqual(
    1,
  );
  expect(log.some((e) => e.cmd === "copy_files")).toBe(false);
});

test("shift click before drag does not force move", async ({ page }) => {
  const row = page
    .getByTestId("file-pane-0")
    .locator('[data-row-index="0"]');
  await page.keyboard.down("Shift");
  await row.click();
  await page.keyboard.up("Shift");

  await crossPaneDrop(page, { targetPaneIndex: 1, moveOnDrop: false });

  const log = await readInvokeLog(page);
  expect(log.some((e) => e.cmd === "copy_files")).toBe(true);
  expect(log.some((e) => e.cmd === "move_files")).toBe(false);
});

test("same-pane drop does not invoke copy or move", async ({ page }) => {
  await crossPaneDrop(page, { targetPaneIndex: 0, moveOnDrop: false });

  const log = await readInvokeLog(page);
  expect(log.some((e) => e.cmd === "copy_files")).toBe(false);
  expect(log.some((e) => e.cmd === "move_files")).toBe(false);
});
