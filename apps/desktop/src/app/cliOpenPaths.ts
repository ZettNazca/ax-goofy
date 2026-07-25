import type { AppDispatch } from "./store";
import { addTab, fetchDirectoryForTab } from "./tabsSlice";

/** Tauri `cli-open-paths` 事件名（与 Rust `CLI_OPEN_PATHS_EVENT` 一致） */
export const CLI_OPEN_PATHS_EVENT = "cli-open-paths";

/**
 * 将 CLI 路径分发到窗格：1 条 → 焦点窗格；2 条 → 左右窗格；更多 → 前两窗格 + 焦点窗格新标签。
 */
export function dispatchCliOpenPaths(
  paths: string[],
  dispatch: AppDispatch,
  focusedPaneIndex: 0 | 1
): void {
  if (paths.length === 0) {
    return;
  }

  const openPane = (paneIndex: 0 | 1, path: string) => {
    dispatch(fetchDirectoryForTab({ paneIndex, path }));
  };

  if (paths.length === 1) {
    openPane(focusedPaneIndex, paths[0]);
    return;
  }

  openPane(0, paths[0]);
  openPane(1, paths[1]);

  paths.slice(2).forEach((path) => {
    dispatch(addTab({ paneIndex: focusedPaneIndex, path }));
    openPane(focusedPaneIndex, path);
  });
}
