import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// 类型定义（与 Rust rename_commands.rs 对应，camelCase 序列化）
// ---------------------------------------------------------------------------

/** 重命名模式参数 */
export interface RenamePattern {
  /** 搜索字符串（应用于文件名的查找部分） */
  search: string;
  /** 替换字符串（支持 [C] 计数器、[N] 原名占位符） */
  replace: string;
  /** 搜索是否使用正则表达式 */
  useRegex: boolean;
  /** 搜索是否区分大小写 */
  caseSensitive: boolean;
  /** 计数器起始值 */
  counterStart: number;
  /** 计数器步长 */
  counterStep: number;
  /** 计数器位数（零填充宽度） */
  counterDigits: number;
  /** 扩展名处理方式："keep" | "remove" | 自定义扩展名 */
  extensionHandling: string;
}

/** 重命名预览结果（单条） */
export interface RenamePreview {
  /** 原始文件名 */
  originalName: string;
  /** 计算得出的新文件名 */
  newName: string;
  /** 是否存在命名冲突 */
  hasConflict: boolean;
}

/** 重命名执行参数（单条） */
export interface RenamePair {
  /** 原始文件完整路径 */
  oldPath: string;
  /** 目标新文件名（仅文件名，非完整路径） */
  newName: string;
}

/** 重命名执行结果（单条） */
export interface RenameResult {
  /** 原始文件完整路径 */
  oldPath: string;
  /** 目标新文件名 */
  newName: string;
  /** 是否成功 */
  success: boolean;
  /** 失败时的错误信息 */
  error: string | null;
}

// ---------------------------------------------------------------------------
// 命令调用
// ---------------------------------------------------------------------------

/** 预览批量重命名结果（不执行实际操作） */
export const previewRename = (
  files: string[],
  pattern: RenamePattern
): Promise<RenamePreview[]> =>
  invoke<RenamePreview[]>("preview_rename", { files, pattern });

/** 执行批量重命名 */
export const executeRename = (
  renames: RenamePair[]
): Promise<RenameResult[]> =>
  invoke<RenameResult[]>("execute_rename", { renames });

/** 撤销最近一次批量重命名 */
export const undoLastRename = (): Promise<RenameResult[]> =>
  invoke<RenameResult[]>("undo_last_rename");
