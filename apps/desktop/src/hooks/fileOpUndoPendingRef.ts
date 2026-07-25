/**
 * copy/move 在 invoke 返回前需要把 sources/dest 与后端 opId 关联；
 * opId 只在 Rust `file-op-started` 里可知，故在发起 IPC 前写入，由唯一的事件订阅者读取。
 */
export type FileOpUndoPendingBeforeStart =
  | { kind: "copy"; sources: string[]; destDir: string }
  | { kind: "move"; sources: string[]; destDir: string }
  | { kind: "delete"; paths: string[] };

export const fileOpUndoPendingBeforeStartRef: {
  current: FileOpUndoPendingBeforeStart | null;
} = { current: null };
