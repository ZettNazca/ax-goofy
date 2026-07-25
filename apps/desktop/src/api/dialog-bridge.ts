import { open, save } from "@tauri-apps/plugin-dialog";

export interface OpenDirectoryOptions {
  /** 对话框初始目录（RFC-014 effectiveDir 结果） */
  defaultPath?: string;
  title?: string;
}

export interface SaveFileOptions {
  defaultPath?: string;
  defaultFileName?: string;
  title?: string;
}

/** 原生「选择文件夹」对话框；取消时返回 null */
export const openDirectoryDialog = async (
  options: OpenDirectoryOptions = {}
): Promise<string | null> => {
  const selected = await open({
    directory: true,
    multiple: false,
    defaultPath: options.defaultPath,
    title: options.title ?? "选择文件夹",
  });
  if (selected === null) return null;
  return Array.isArray(selected) ? selected[0] ?? null : selected;
};

/** 原生「另存为」对话框；取消时返回 null */
export const saveFileDialog = async (
  options: SaveFileOptions = {}
): Promise<string | null> => {
  const defaultPath =
    options.defaultPath && options.defaultFileName
      ? `${options.defaultPath.replace(/[/\\]$/, "")}/${options.defaultFileName}`
      : options.defaultPath;

  const selected = await save({
    defaultPath,
    title: options.title ?? "另存为",
  });
  return selected ?? null;
};
