import type { FileEntry } from "../api/tauri-bridge";

export type E2eInvokeRecord = {
  cmd: string;
  args?: Record<string, unknown>;
};

declare global {
  interface Window {
    __E2E_INVOKE_LOG__?: E2eInvokeRecord[];
  }
}

/** Playwright 断言用：清空 invoke 记录 */
export function clearE2eInvokeLog(): void {
  if (typeof window !== "undefined") {
    window.__E2E_INVOKE_LOG__ = [];
  }
}

/** Playwright 断言用：读取 invoke 记录 */
export function getE2eInvokeLog(): E2eInvokeRecord[] {
  if (typeof window === "undefined") return [];
  return window.__E2E_INVOKE_LOG__ ?? [];
}

function recordE2eInvoke(cmd: string, args?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  const log = window.__E2E_INVOKE_LOG__ ?? [];
  log.push({ cmd, args });
  window.__E2E_INVOKE_LOG__ = log;
}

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
  args?: Record<string, unknown>
): Promise<T> {
  recordE2eInvoke(cmd, args);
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
