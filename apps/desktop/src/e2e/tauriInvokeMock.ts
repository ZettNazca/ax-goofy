import type { FileEntry } from "../api/tauri-bridge";

/** E2E 固定目录列表 */
export const E2E_MOCK_ENTRIES: FileEntry[] = [
  { name: "readme.txt", isDirectory: false, size: 128, mtime: 1_700_000_000_000 },
  { name: "docs", isDirectory: true },
];

const EMPTY_BOOKMARKS = {
  version: 1,
  categories: [{ id: "default", name: "默认", bookmarks: [], sortOrder: 0 }],
  showBar: false,
};

/**
 * Playwright / Vite E2E 用 invoke 替身（无 Tauri 壳）。
 * 仅实现启动 FilePane 与 F7/F8 对话框冒烟所需命令。
 */
export async function e2eInvoke<T>(
  cmd: string,
  _args?: Record<string, unknown>
): Promise<T> {
  switch (cmd) {
    case "list_dir":
      return E2E_MOCK_ENTRIES as T;
    case "get_home_dir":
      return "/mock/home" as T;
    case "list_drives":
      return [] as T;
    case "load_bookmarks":
      return EMPTY_BOOKMARKS as T;
    case "load_config":
      return {} as T;
    case "load_user_commands":
      return { commands: [] } as T;
    case "create_dir":
    case "save_config":
    case "save_bookmarks":
      return undefined as T;
    case "delete_files":
      return "e2e-mock-delete-op" as T;
    case "copy_files":
    case "move_files":
      return "e2e-mock-file-op" as T;
    default:
      return undefined as T;
  }
}

export const isE2eMockEnabled = (): boolean =>
  import.meta.env.VITE_E2E_MOCK === "true";
