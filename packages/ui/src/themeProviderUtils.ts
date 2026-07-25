/** CSS 自定义属性键值对，用于自定义主题注入 */
export interface ThemeColors {
  [key: string]: string;
}

export type ThemeAppearance = "light" | "dark" | "inherit";

/** 将 CSS 变量映射注入到 documentElement */
export const injectCssVariables = (colors: ThemeColors): void => {
  const root = document.documentElement;
  Object.entries(colors).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
};

/** 清除所有自定义注入的 CSS 变量 */
export const clearCssVariables = (colors: ThemeColors): void => {
  const root = document.documentElement;
  Object.keys(colors).forEach((key) => {
    root.style.removeProperty(key);
  });
};

export const resolveThemeAppearance = (
  activeThemeId: string | undefined,
  localTheme: ThemeAppearance
): "light" | "dark" => {
  if (activeThemeId === "light" || activeThemeId === "dark") {
    return activeThemeId;
  }
  return localTheme === "light" ? "light" : "dark";
};
