import { useEffect } from "react";

/** 阻止 WebView/Chromium 默认右键菜单，保持桌面应用体验 */
export function useBlockNativeContextMenu(): void {
  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };
    document.addEventListener("contextmenu", onContextMenu);
    return () => document.removeEventListener("contextmenu", onContextMenu);
  }, []);
}
