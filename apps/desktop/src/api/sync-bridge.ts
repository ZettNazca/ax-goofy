import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// 类型定义（与 Rust sync_commands.rs 对应）
// ---------------------------------------------------------------------------

/** 目录对比选项 */
export interface CompareOptions {
  /** 按文件内容（SHA-256）对比 */
  byContent: boolean;
  /** 按文件大小对比 */
  bySize: boolean;
  /** 按修改日期对比 */
  byDate: boolean;
  /** 是否忽略隐藏文件 */
  ignoreHidden: boolean;
}

/** 对比状态枚举常量 */
export const COMPARE_STATUS = {
  LEFT_ONLY: "left_only",
  RIGHT_ONLY: "right_only",
  IDENTICAL: "identical",
  DIFFERENT: "different",
  NEWER_LEFT: "newer_left",
  NEWER_RIGHT: "newer_right",
} as const;

export type CompareStatus = (typeof COMPARE_STATUS)[keyof typeof COMPARE_STATUS];

/** 单条对比结果 */
export interface CompareEntry {
  name: string;
  relativePath: string;
  leftSize: number | null;
  rightSize: number | null;
  leftMtime: number | null;
  rightMtime: number | null;
  status: CompareStatus;
}

/** 同步动作类型常量 */
export const SYNC_ACTION = {
  COPY_TO_RIGHT: "copy_to_right",
  COPY_TO_LEFT: "copy_to_left",
  DELETE_LEFT: "delete_left",
  DELETE_RIGHT: "delete_right",
  SKIP: "skip",
} as const;

export type SyncActionType = (typeof SYNC_ACTION)[keyof typeof SYNC_ACTION];

/** 单条同步动作 */
export interface SyncAction {
  relativePath: string;
  action: SyncActionType;
}

/** 同步结果 */
export interface SyncResult {
  successCount: number;
  failCount: number;
  errors: string[];
}

/** diff 行类型常量 */
export const DIFF_TYPE = {
  EQUAL: "equal",
  MODIFIED: "modified",
  ADDED: "added",
  REMOVED: "removed",
} as const;

export type DiffType = (typeof DIFF_TYPE)[keyof typeof DIFF_TYPE];

/** 单行 diff 结果 */
export interface DiffLine {
  lineNumber: number;
  leftContent: string | null;
  rightContent: string | null;
  diffType: DiffType;
}

// ---------------------------------------------------------------------------
// 命令调用
// ---------------------------------------------------------------------------

/** 对比两个目录，返回所有文件的对比结果 */
export const compareDirectories = (
  left: string,
  right: string,
  options: CompareOptions,
): Promise<CompareEntry[]> =>
  invoke<CompareEntry[]>("compare_directories", { left, right, options });

/** 执行同步操作 */
export const syncDirectories = (
  entries: SyncAction[],
  leftBase: string,
  rightBase: string,
): Promise<SyncResult> =>
  invoke<SyncResult>("sync_directories", { entries, leftBase, rightBase });

/** 对比两个文件内容，返回逐行 diff */
export const compareFiles = (
  left: string,
  right: string,
): Promise<DiffLine[]> =>
  invoke<DiffLine[]>("compare_files", { left, right });
