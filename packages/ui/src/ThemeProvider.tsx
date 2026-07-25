import React, { useEffect, useState, useCallback } from "react";
import { Theme } from "@radix-ui/themes";
import {
  type ThemeAppearance,
  type ThemeColors,
  clearCssVariables,
  injectCssVariables,
  resolveThemeAppearance,
} from "./themeProviderUtils";

const THEME_KEY = "app-theme";

export interface ThemeProviderProps {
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

/** Radix Theme 包装器：注入 data-theme / CSS 变量，不含顶栏按钮 DOM */
export default function ThemeProvider({
  children,
  activeThemeId,
  themeColors,
  fontFamily,
  fontSize,
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<ThemeAppearance>(() => {
    return (localStorage.getItem(THEME_KEY) as ThemeAppearance) || "dark";
  });

  useEffect(() => {
    if (activeThemeId === "light" || activeThemeId === "dark") {
      setTheme(activeThemeId);
    }
  }, [activeThemeId]);

  const resolvedAppearance = resolveThemeAppearance(activeThemeId, theme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedAppearance);
    if (resolvedAppearance === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem(THEME_KEY, resolvedAppearance);
  }, [resolvedAppearance]);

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

  return (
    <Theme appearance={resolvedAppearance}>
      {children}
    </Theme>
  );
}
