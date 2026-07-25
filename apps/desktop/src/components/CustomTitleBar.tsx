import React, { useCallback } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { CUSTOM_TITLE_BAR_HEIGHT_PX } from "./titleBarConstants";

const APP_TITLE = "Explorasa";

const isTauriRuntime = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/**
 * Tauri 自定义标题栏（文档流首行；macOS Overlay 保留交通灯）。
 * @see https://v2.tauri.app/learn/window-customization/
 */
const CustomTitleBar: React.FC = () => {
  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (!isTauriRuntime() || event.button !== 0) {
      return;
    }

    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea")) {
      return;
    }

    const appWindow = getCurrentWindow();
    if (event.detail === 2) {
      void appWindow.toggleMaximize();
      return;
    }

    void appWindow.startDragging();
  }, []);

  return (
    <header
      data-testid="custom-title-bar"
      data-tauri-drag-region
      className="custom-title-bar flex w-full shrink-0 items-center border-b border-teal-800 bg-teal-700 pl-[76px] pr-3 select-none dark:border-teal-950 dark:bg-teal-900"
      style={{ height: CUSTOM_TITLE_BAR_HEIGHT_PX }}
      onPointerDown={handlePointerDown}
    >
      <span
        data-tauri-drag-region
        className="pointer-events-none text-sm font-semibold text-white"
      >
        {APP_TITLE}
      </span>
    </header>
  );
};

export default CustomTitleBar;
