import { test, expect } from "@playwright/test";
import {
  dispatchDropCommit,
  readInvokeLog,
  resetInvokeLog,
  waitForPaneReady,
} from "./helpers/file-pane-drop";

test.beforeEach(async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await resetInvokeLog(page);
  await waitForPaneReady(page);
});

test("drop commit event copy → copy_files", async ({ page }) => {
  await dispatchDropCommit(page, {
    sourcePaneIndex: 0,
    paths: ["/mock/home/readme.txt"],
    kind: "copy",
  });

  const log = await readInvokeLog(page);
  expect(log.filter((e) => e.cmd === "copy_files").length).toBeGreaterThanOrEqual(
    1,
  );
  expect(log.some((e) => e.cmd === "move_files")).toBe(false);
});

test("drop commit event move → move_files", async ({ page }) => {
  await dispatchDropCommit(page, {
    sourcePaneIndex: 0,
    paths: ["/mock/home/readme.txt"],
    kind: "move",
  });

  const log = await readInvokeLog(page);
  expect(log.filter((e) => e.cmd === "move_files").length).toBeGreaterThanOrEqual(
    1,
  );
  expect(log.some((e) => e.cmd === "copy_files")).toBe(false);
});
