import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// ---------------------------------------------------------------------------
// 类型定义（与 Rust search_commands.rs 对应）
// ---------------------------------------------------------------------------

/** 搜索选项 */
export interface SearchOptions {
  /** 是否递归搜索子目录 */
  recursive: boolean;
  /** 是否区分大小写 */
  caseSensitive: boolean;
  /** 是否将 pattern 视为正则表达式 */
  useRegex: boolean;
  /** 是否进行文件内容搜索 */
  contentSearch: boolean;
}

/** 单条搜索结果 */
export interface SearchResult {
  /** 完整路径 */
  path: string;
  /** 文件/目录名 */
  name: string;
  /** 文件大小（字节） */
  size: number;
  /** 修改时间戳（毫秒） */
  mtime: number;
  /** 是否为目录 */
  isDirectory: boolean;
  /** 内容搜索时匹配的行文本 */
  matchLine: string | null;
}

/** 搜索进度事件载荷 */
export interface SearchProgress {
  /** 本次搜索唯一标识 */
  searchId: string;
  /** 本批次搜索结果 */
  results: SearchResult[];
  /** 已扫描的条目数 */
  scannedCount: number;
  /** 搜索是否已完成 */
  finished: boolean;
}

// ---------------------------------------------------------------------------
// 命令调用
// ---------------------------------------------------------------------------

/** 发起文件搜索，返回 searchId 用于取消 */
export const searchFiles = (
  root: string,
  pattern: string,
  options: SearchOptions
): Promise<string> =>
  invoke<string>("search_files", { root, pattern, options });

/** 取消正在进行的搜索 */
export const cancelSearch = (searchId: string): Promise<void> =>
  invoke<void>("cancel_search", { searchId });

// ---------------------------------------------------------------------------
// 事件监听
// ---------------------------------------------------------------------------

/** 监听搜索进度事件（流式推送结果） */
export const onSearchProgress = (
  callback: (progress: SearchProgress) => void
): Promise<UnlistenFn> =>
  listen<SearchProgress>("search-progress", (event) => {
    callback(event.payload);
  });
