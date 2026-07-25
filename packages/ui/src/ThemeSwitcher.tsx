import React, { useEffect, useState } from "react";
import { Theme } from "@radix-ui/themes";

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

/** 主题 Provider：注入 Radix Theme、CSS 变量与 dark class（工具钮在 CustomTitleBar） */
export default function ThemeSwitcher({
  children,
  activeThemeId,
  themeColors,
  fontFamily,
  fontSize,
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

  const resolvedAppearance: Appearance =
    activeThemeId === "light" || activeThemeId === "dark"
      ? activeThemeId
      : theme;

  return (
    <Theme appearance={resolvedAppearance} className="h-full min-h-0 overflow-hidden">
      {children}
    </Theme>
  );
}
