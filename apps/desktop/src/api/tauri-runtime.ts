/** 是否在 Tauri 桌面壳内运行（非 Vite 浏览器模式） */
export const isTauriRuntime = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
