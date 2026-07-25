import React from "react";
import { SunIcon, MoonIcon, GearIcon } from "@radix-ui/react-icons";

export interface TitleBarActionsProps {
  isDark: boolean;
  onThemeToggle: () => void;
  onOpenSettings?: () => void;
}

/** 自定义标题栏右侧：主题 + 设置（非 drag 区域） */
const TitleBarActions: React.FC<TitleBarActionsProps> = ({
  isDark,
  onThemeToggle,
  onOpenSettings,
}) => (
  <div
    className="titlebar-no-drag ml-auto flex shrink-0 items-center gap-1"
    data-testid="title-bar-actions"
  >
    <button
      type="button"
      className="rounded p-1.5 titlebar-action-btn transition-colors"
      onClick={onThemeToggle}
      aria-label="切换主题"
    >
      {isDark ? (
        <SunIcon className="h-4 w-4" style={{ color: "var(--color-accent)" }} />
      ) : (
        <MoonIcon className="h-4 w-4" />
      )}
    </button>
    {onOpenSettings && (
      <button
        type="button"
        className="rounded p-1.5 titlebar-action-btn transition-colors"
        onClick={onOpenSettings}
        aria-label="打开设置"
      >
        <GearIcon className="h-4 w-4" />
      </button>
    )}
  </div>
);

export default TitleBarActions;
