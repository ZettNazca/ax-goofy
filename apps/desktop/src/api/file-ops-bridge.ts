import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 文件操作进度（与 Rust FileOpProgress 对应） */
export interface FileOpProgress {
  opId: string;
  currentFile: string;
  bytesDone: number;
  bytesTotal: number;
  filesDone: number;
  filesTotal: number;
  speedBps: number;
  etaSeconds: number;
}

/** 冲突信息（与 Rust ConflictInfo 对应） */
export interface ConflictInfo {
  opId: string;
  sourcePath: string;
  destPath: string;
  sourceSize: number;
  destSize: number;
  sourceMtime: number;
  destMtime: number;
}

/** 操作完成结果（与 Rust FileOpResult 对应） */
export interface ResolvedTransfer {
  from: string;
  to: string;
}

/** 操作完成结果（与 Rust FileOpResult 对应） */
export interface FileOpResult {
  opId: string;
  success: boolean;
  filesProcessed: number;
  error?: string;
  /** 实际落盘路径（含 autorename） */
  transfers?: ResolvedTransfer[];
}

/** Rust 在文件操作命令开始工作时发出（`file-op-started`） */
export interface FileOpStarted {
  opId: string;
  type: "copy" | "move" | "delete";
}

/** 冲突解决策略 */
export type ConflictStrategy = "ask" | "overwrite" | "skip" | "autorename";

/** 冲突选择（含「对后续同样生效」） */
export type ConflictChoice =
  | "overwrite"
  | "skip"
  | "autorename"
  | "overwrite_all"
  | "skip_all"
  | "autorename_all";

// ---------------------------------------------------------------------------
// 命令调用
// ---------------------------------------------------------------------------

/** 复制文件/目录到目标目录，返回操作 ID */
export const copyFiles = (
  sources: string[],
  dest: string,
  strategy: ConflictStrategy = "ask"
): Promise<string> => invoke<string>("copy_files", { sources, dest, strategy });

/** 移动文件/目录到目标目录，返回操作 ID */
export const moveFiles = (
  sources: string[],
  dest: string,
  strategy: ConflictStrategy = "ask"
): Promise<string> => invoke<string>("move_files", { sources, dest, strategy });

/** 删除文件/目录（useTrash=true 移入回收站） */
export const deleteFiles = (
  paths: string[],
  useTrash: boolean = true
): Promise<string> => invoke<string>("delete_files", { paths, useTrash });

/** 从回收站恢复已删除文件到原路径（RFC-023 删除撤销） */
export const restoreFromTrash = (paths: string[]): Promise<void> =>
  invoke<void>("restore_from_trash", { paths });

/** 重命名文件（就地重命名，同目录下改名） */
export const renameFile = (
  oldPath: string,
  newName: string
): Promise<void> => invoke<void>("rename_file", { oldPath, newName });

/** 创建目录（递归创建） */
export const createDir = (path: string): Promise<void> =>
  invoke<void>("create_dir", { path });

/** 取消正在执行的操作 */
export const cancelOp = (opId: string): Promise<void> =>
  invoke<void>("cancel_op", { opId });

/** 回复冲突解决选择 */
export const resolveConflict = (
  opId: string,
  choice: ConflictChoice
): Promise<void> => invoke<void>("resolve_conflict", { opId, choice });

// ---------------------------------------------------------------------------
// 事件监听
// ---------------------------------------------------------------------------

/** 监听「操作已开始」（先于首条进度，与 Redux `startOperation` 对齐） */
export const onFileOpStarted = (
  callback: (payload: FileOpStarted) => void
): Promise<UnlistenFn> =>
  listen<FileOpStarted>("file-op-started", (event) => {
    callback(event.payload);
  });

/** 监听文件操作进度事件 */
export const onFileOpProgress = (
  callback: (progress: FileOpProgress) => void
): Promise<UnlistenFn> =>
  listen<FileOpProgress>("file-op-progress", (event) => {
    callback(event.payload);
  });

/** 监听文件操作冲突事件 */
export const onFileOpConflict = (
  callback: (conflict: ConflictInfo) => void
): Promise<UnlistenFn> =>
  listen<ConflictInfo>("file-op-conflict", (event) => {
    callback(event.payload);
  });

/** 监听文件操作完成事件 */
export const onFileOpComplete = (
  callback: (result: FileOpResult) => void
): Promise<UnlistenFn> =>
  listen<FileOpResult>("file-op-complete", (event) => {
    callback(event.payload);
  });

/** 等待指定 opId 的完成事件（用于串行撤销等） */
export function waitForFileOpResult(opId: string): Promise<FileOpResult> {
  return new Promise((resolve, reject) => {
    let unsub: (() => void) | null = null;
    listen<FileOpResult>("file-op-complete", (event) => {
      if (event.payload.opId !== opId) return;
      unsub?.();
      resolve(event.payload);
    })
      .then((u) => {
        unsub = u;
      })
      .catch(reject);
  });
}
