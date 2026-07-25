import React from "react";
import ThemeProvider, { type ThemeProviderProps } from "./ThemeProvider";

export type { ThemeColors } from "./themeProviderUtils";

export interface ThemeSwitcherProps extends ThemeProviderProps {
  /** @deprecated 使用 HeaderToolbar 的 onOpenSettings */
  onOpenSettings?: () => void;
}

/**
 * @deprecated 使用 ThemeProvider + HeaderToolbar。本组件仅保留主题注入，不再渲染悬浮工具按钮。
 */
export default function ThemeSwitcher({
  children,
  onOpenSettings: _onOpenSettings,
  ...providerProps
}: ThemeSwitcherProps) {
  void _onOpenSettings;
  return <ThemeProvider {...providerProps}>{children}</ThemeProvider>;
}
