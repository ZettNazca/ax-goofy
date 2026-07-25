import { useEffect } from "react";
import {
  FILE_PANE_COMMAND_EVENT,
  type FilePaneCommandDetail,
} from "../app/filePaneCommandBridge";

interface UseFilePaneCommandsOptions {
  paneIndex: 0 | 1;
  onCreateDir: () => void;
  onDelete: (useTrash: boolean) => void;
}

/**
 * 订阅 Tauri 菜单 / 全局快捷键 F7/F8。
 * macOS：裸 F7/F8 常为媒体键，由 Rust global-shortcut（MediaRewind/PlayPause）+ NSMenu accelerator 处理。
 */
export function useFilePaneCommands({
  paneIndex,
  onCreateDir,
  onDelete,
}: UseFilePaneCommandsOptions): void {
  useEffect(() => {
    const handler = (event: Event) => {
      const { paneIndex: target, command, useTrash } =
        (event as CustomEvent<FilePaneCommandDetail>).detail;
      if (target !== paneIndex) return;

      if (command === "create-dir") {
        onCreateDir();
        return;
      }
      if (command === "delete") {
        onDelete(useTrash ?? true);
      }
    };

    window.addEventListener(FILE_PANE_COMMAND_EVENT, handler);
    return () => window.removeEventListener(FILE_PANE_COMMAND_EVENT, handler);
  }, [paneIndex, onCreateDir, onDelete]);
}
