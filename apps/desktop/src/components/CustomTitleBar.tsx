import React from "react";
import { CUSTOM_TITLE_BAR_HEIGHT_PX } from "./titleBarConstants";

const APP_TITLE = "Explorasa";

/**
 * Tauri 自定义标题栏（固定贴窗口顶；macOS Overlay 保留交通灯）。
 * @see https://v2.tauri.app/learn/window-customization/
 */
const CustomTitleBar: React.FC = () => (
  <header
    data-testid="custom-title-bar"
    data-tauri-drag-region
    className="fixed top-0 left-0 right-0 z-[100] flex items-center pl-[76px] pr-3 bg-teal-700 dark:bg-teal-900 border-b border-teal-800 dark:border-teal-950 select-none"
    style={{ height: CUSTOM_TITLE_BAR_HEIGHT_PX }}
  >
    <span
      data-tauri-drag-region
      className="text-sm font-semibold text-white pointer-events-none"
    >
      {APP_TITLE}
    </span>
  </header>
);

export default CustomTitleBar;
