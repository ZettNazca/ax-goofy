import { expect, type Page } from "@playwright/test";

/** 与 `src/e2e/archiveVfsMock.ts` 路径一致 */
export const E2E_ARCHIVE_ROOT = "/tmp/demo.tar.bz2";
export const E2E_ARCHIVE_INNER = "/tmp/demo.tar.bz2/docs";
export const E2E_HOME = "/mock/home";

type E2eInvokeRecord = { cmd: string; args?: Record<string, unknown> };

export async function resetInvokeLog(page: Page) {
  await page.evaluate(() => {
    window.__E2E_INVOKE_LOG__ = [];
  });
}

export async function readInvokeLog(page: Page): Promise<E2eInvokeRecord[]> {
  return page.evaluate(() => window.__E2E_INVOKE_LOG__ ?? []);
}

export async function openArchiveInner(page: Page) {
  const pane = page.getByTestId("file-pane-0");
  await expect(pane).toBeVisible({ timeout: 15_000 });
  await pane.getByText("demo.tar.bz2").dblclick();
  await expect(pane.getByText("docs")).toBeVisible();
  await pane.getByText("docs").dblclick();
  await expect(pane.getByText("readme.txt")).toBeVisible();
}
