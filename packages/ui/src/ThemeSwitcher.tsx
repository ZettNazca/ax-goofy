import React, { useEffect, useState, useCallback } from "react";
import { Theme } from "@radix-ui/themes";
import { SunIcon, MoonIcon, GearIcon } from "@radix-ui/react-icons";

const THEME_KEY = "app-theme";

type Appearance = "light" | "dark" | "inherit";

/** CSS 自定义属性键值对，用于自定义主题注入 */
export interface ThemeColors {
  [key: string]: string;
}

export interface ThemeSwitcherProps {
  children: React.ReactNode;
  /** 从 Redux 传入的活动主题 ID（覆盖 localStorage 的值） */
  activeThemeId?: string;
  /** 活动主题的 CSS 变量映射 */
  themeColors?: ThemeColors;
  /** 字体族（应用到文件列表区域） */
  fontFamily?: string;
  /** 字号 */
  fontSize?: number;
  /** 主题切换回调（通知 Redux） */
  onThemeToggle?: () => void;
  /** 打开设置回调 */
  onOpenSettings?: () => void;
  /** 自定义标题栏高度，避免主题钮与 drag-region 重叠 */
  toolbarOffsetTop?: number;
}

/** 将 CSS 变量映射注入到 documentElement */
const injectCssVariables = (colors: ThemeColors) => {
  const root = document.documentElement;
  Object.entries(colors).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
};

/** 清除所有自定义注入的 CSS 变量 */
const clearCssVariables = (colors: ThemeColors) => {
  const root = document.documentElement;
  Object.keys(colors).forEach((key) => {
    root.style.removeProperty(key);
  });
};

export default function ThemeSwitcher({
  children,
  activeThemeId,
  themeColors,
  fontFamily,
  fontSize,
  onThemeToggle,
  onOpenSettings,
  toolbarOffsetTop = 0,
}: ThemeSwitcherProps) {
  const [theme, setTheme] = useState<Appearance>(() => {
    return (localStorage.getItem(THEME_KEY) as Appearance) || "dark";
  });

  useEffect(() => {
    if (activeThemeId === "light" || activeThemeId === "dark") {
      setTheme(activeThemeId);
    }
  }, [activeThemeId]);

  useEffect(() => {
    const resolvedTheme =
      activeThemeId === "light" || activeThemeId === "dark"
        ? activeThemeId
        : theme;

    document.documentElement.setAttribute("data-theme", resolvedTheme);
    if (resolvedTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem(THEME_KEY, resolvedTheme);
  }, [theme, activeThemeId]);

  useEffect(() => {
    if (themeColors && Object.keys(themeColors).length > 0) {
      injectCssVariables(themeColors);
      return () => clearCssVariables(themeColors);
    }
  }, [themeColors]);

  useEffect(() => {
    if (fontFamily) {
      document.documentElement.style.setProperty("--app-font-family", fontFamily);
    }
    if (fontSize) {
      document.documentElement.style.setProperty("--app-font-size", `${fontSize}px`);
    }
  }, [fontFamily, fontSize]);

  const handleToggle = useCallback(() => {
    if (onThemeToggle) {
      onThemeToggle();
    } else {
      setTheme((prev) => (prev === "dark" ? "light" : "dark"));
    }
  }, [onThemeToggle]);

  const resolvedAppearance: Appearance =
    activeThemeId === "light" || activeThemeId === "dark"
      ? activeThemeId
      : theme;

  return (
    <Theme appearance={resolvedAppearance}>
      <div
        className="fixed right-2 z-[110] flex items-center gap-1"
        style={{ top: toolbarOffsetTop + 8 }}
      >
        <button
          type="button"
          className="p-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
          onClick={handleToggle}
          aria-label="切换主题"
        >
          {resolvedAppearance === "dark" ? (
            <SunIcon className="h-5 w-5 text-yellow-300" />
          ) : (
            <MoonIcon className="h-5 w-5 text-gray-800" />
          )}
        </button>
        {onOpenSettings && (
          <button
            type="button"
            className="p-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
            onClick={onOpenSettings}
            aria-label="打开设置"
          >
            <GearIcon className="h-5 w-5 text-gray-600 dark:text-gray-300" />
          </button>
        )}
      </div>
      {children}
    </Theme>
  );
}
