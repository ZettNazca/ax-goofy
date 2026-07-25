/** Playwright / Vite E2E：无 Tauri 壳时的 window API 替身 */
let mockFullscreen = false;

export function getCurrentWindow() {
  return {
    onCloseRequested: async () => () => {},
    isFullscreen: async () => mockFullscreen,
    setFullscreen: async (value: boolean) => {
      mockFullscreen = value;
    },
  };
}
