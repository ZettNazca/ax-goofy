import React from "react";
import { SunIcon, MoonIcon, GearIcon } from "@radix-ui/react-icons";

const BTN_CLASS =
  "h-8 w-8 flex items-center justify-center rounded-md text-gray-600 dark:text-gray-400 hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0";

export interface HeaderToolbarProps {
  appearance: "light" | "dark";
  onThemeToggle: () => void;
  onOpenSettings?: () => void;
}

/** 顶栏右侧工具区：主题 / 设置（文档流，非 fixed） */
const HeaderToolbar: React.FC<HeaderToolbarProps> = ({
  appearance,
  onThemeToggle,
  onOpenSettings,
}) => (
  <div
    className="flex items-center gap-1 px-2 shrink-0"
    data-testid="header-toolbar"
  >
    <button
      type="button"
      className={BTN_CLASS}
      onClick={onThemeToggle}
      aria-label="切换主题"
    >
      {appearance === "dark" ? (
        <SunIcon className="h-4 w-4" aria-hidden />
      ) : (
        <MoonIcon className="h-4 w-4" aria-hidden />
      )}
    </button>
    {onOpenSettings && (
      <button
        type="button"
        className={BTN_CLASS}
        onClick={onOpenSettings}
        aria-label="打开设置"
      >
        <GearIcon className="h-4 w-4" aria-hidden />
      </button>
    )}
  </div>
);

export default HeaderToolbar;
