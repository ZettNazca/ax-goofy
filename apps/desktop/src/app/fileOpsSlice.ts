import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  FileOpProgress,
  ConflictInfo,
  FileOpResult,
  ResolvedTransfer,
} from "../api/file-ops-bridge";
import { basenamePath, joinPath } from "../common/path";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

export type FileOpType = "copy" | "move" | "delete";
export type FileOpStatus =
  | "running"
  | "paused"
  | "completed"
  | "cancelled"
  | "error";

export interface FileOperation {
  id: string;
  type: FileOpType;
  status: FileOpStatus;
  progress: FileOpProgress;
}

export interface CompletedOperation {
  id: string;
  type: FileOpType;
  filesProcessed: number;
  completedAt: number;
  error?: string;
}

/** 单次成功 copy/move 完成后压栈；Ctrl+Z 按 LIFO 逆操作（与操作实际顺序一致） */
export type FileOpUndoFrame =
  | { kind: "move"; pairs: { from: string; to: string }[] }
  | { kind: "copy"; destPaths: string[] }
  | { kind: "delete"; paths: string[] };

/** 等待执行的文件操作（RFC-013 串行队列；后端仍一次只跑一个 op） */
export interface PendingQueuedOp {
  queueId: string;
  kind: FileOpType;
  sources: string[];
  /** 复制/移动目标目录；删除时为 null */
  destDir: string | null;
  /** 删除时是否进回收站 */
  useTrash?: boolean;
}

interface FileOpsState {
  /** 活跃的操作（key = opId） */
  activeOperations: Record<string, FileOperation>;
  /** 待处理的冲突 */
  conflictPending: ConflictInfo | null;
  /** 已完成操作的历史 */
  history: CompletedOperation[];
  /** 排队等待的复制/移动/删除（busy 时入队，空闲时由 useFileOps 依次 drain） */
  pendingQueue: PendingQueuedOp[];
  /** 进行中的 copy/move 的撤销元数据（按 opId，完成或取消时清除） */
  pendingUndoByOpId: Record<string, FileOpUndoFrame>;
  /** 最近成功的复制/移动 LIFO */
  fileOpUndoStack: FileOpUndoFrame[];
}

// ---------------------------------------------------------------------------
// 初始状态
// ---------------------------------------------------------------------------

const initialState: FileOpsState = {
  activeOperations: {},
  conflictPending: null,
  history: [],
  pendingQueue: [],
  pendingUndoByOpId: {},
  fileOpUndoStack: [],
};

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const MAX_HISTORY = 50;

/** 等待队列长度上限，防止无限堆积 */
export const MAX_PENDING_FILE_OP_QUEUE = 50;

const MAX_FILE_OP_UNDO = 50;

/** 用 Rust 回传的落盘路径覆盖撤销元数据（修复 autorename 后路径不一致） */
function reconcileUndoMetaWithTransfers(
  undoMeta: FileOpUndoFrame,
  opType: FileOpType | undefined,
  transfers: ResolvedTransfer[] | undefined,
): FileOpUndoFrame {
  if (!transfers?.length || !opType) return undoMeta;

  if (undoMeta.kind === "move" && opType === "move") {
    return {
      kind: "move",
      pairs: transfers.map((t) => ({ from: t.from, to: t.to })),
    };
  }

  if (undoMeta.kind === "copy" && opType === "copy") {
    return {
      kind: "copy",
      destPaths: transfers.map((t) => t.to),
    };
  }

  return undoMeta;
}

const fileOpsSlice = createSlice({
  name: "fileOps",
  initialState,
  reducers: {
    /** 注册一个新的活跃操作 */
    startOperation(
      state,
      action: PayloadAction<{ id: string; type: FileOpType }>
    ) {
      const { id, type: opType } = action.payload;
      // App + 两个 FilePane 各调用一次 useFileOps，会重复订阅 `file-op-started`；
      // 第二次 startOperation 会把已由 file-op-progress 写好的进度清零，必须忽略重复注册。
      if (state.activeOperations[id]) {
        return;
      }
      state.activeOperations[id] = {
        id,
        type: opType,
        status: "running",
        progress: {
          opId: id,
          currentFile: "",
          bytesDone: 0,
          bytesTotal: 0,
          filesDone: 0,
          filesTotal: 0,
          speedBps: 0,
          etaSeconds: 0,
        },
      };
    },

    /** 更新操作进度 */
    updateProgress(state, action: PayloadAction<FileOpProgress>) {
      const p = action.payload;
      const op = state.activeOperations[p.opId];
      if (op) {
        op.progress = p;
      }
    },

    /** 设置待处理的冲突 */
    setConflict(state, action: PayloadAction<ConflictInfo>) {
      state.conflictPending = action.payload;
      const op = state.activeOperations[action.payload.opId];
      if (op) {
        op.status = "paused";
      }
    },

    /** 清除冲突（用户已选择） */
    clearConflict(state) {
      if (state.conflictPending) {
        const op = state.activeOperations[state.conflictPending.opId];
        if (op) {
          op.status = "running";
        }
      }
      state.conflictPending = null;
    },

    /** 操作完成 */
    completeOperation(state, action: PayloadAction<FileOpResult>) {
      const { opId, filesProcessed, error, success } = action.payload;
      const op = state.activeOperations[opId];
      const opType = op?.type;
      const undoMeta = state.pendingUndoByOpId[opId];
      delete state.pendingUndoByOpId[opId];

      if (op) {
        state.history.unshift({
          id: opId,
          type: op.type,
          filesProcessed,
          completedAt: Date.now(),
          error: error ?? undefined,
        });
        if (state.history.length > MAX_HISTORY) {
          state.history.pop();
        }
        delete state.activeOperations[opId];
      }

      if (
        success &&
        undoMeta &&
        ((undoMeta.kind === "move" && opType === "move") ||
          (undoMeta.kind === "copy" && opType === "copy") ||
          (undoMeta.kind === "delete" && opType === "delete"))
      ) {
        const reconciled = reconcileUndoMetaWithTransfers(
          undoMeta,
          opType,
          action.payload.transfers,
        );
        state.fileOpUndoStack.unshift(reconciled);
        while (state.fileOpUndoStack.length > MAX_FILE_OP_UNDO) {
          state.fileOpUndoStack.pop();
        }
      }
    },

    /** 标记操作为已取消 */
    cancelOperation(state, action: PayloadAction<string>) {
      const id = action.payload;
      delete state.pendingUndoByOpId[id];
      const op = state.activeOperations[id];
      if (op) {
        op.status = "cancelled";
        delete state.activeOperations[id];
      }
    },

    /**
     * invoke copy_files / move_files 返回 opId 后登记；成功后按 kind 入撤销栈
     */
    registerFileOpUndoMeta(
      state,
      action: PayloadAction<
        | { opId: string; kind: "move"; sources: string[]; destDir: string }
        | { opId: string; kind: "copy"; sources: string[]; destDir: string }
        | { opId: string; kind: "delete"; paths: string[] }
      >,
    ) {
      const { opId, kind } = action.payload;
      if (kind === "move") {
        const { sources, destDir } = action.payload;
        state.pendingUndoByOpId[opId] = {
          kind: "move",
          pairs: sources.map((from) => ({
            from,
            to: joinPath(destDir, basenamePath(from)),
          })),
        };
      } else if (kind === "copy") {
        const { sources, destDir } = action.payload;
        state.pendingUndoByOpId[opId] = {
          kind: "copy",
          destPaths: sources.map((from) =>
            joinPath(destDir, basenamePath(from)),
          ),
        };
      } else {
        const { paths } = action.payload;
        state.pendingUndoByOpId[opId] = {
          kind: "delete",
          paths: [...paths],
        };
      }
    },

    /** 消费栈顶撤销帧（hook 在逆操作成功后调用） */
    popFileOpUndo(state) {
      state.fileOpUndoStack.shift();
    },

    /** 将操作排入等待队列（当前有活跃/冲突时由 UI 调用） */
    enqueuePendingOp(state, action: PayloadAction<PendingQueuedOp>) {
      state.pendingQueue.push(action.payload);
    },

    /** 移除队首（发起 invoke 前由 hook 调用） */
    dequeueFirstPending(state) {
      state.pendingQueue.shift();
    },

    /** invoke 失败时将项插回队首重试 */
    requeuePendingAtFront(state, action: PayloadAction<PendingQueuedOp>) {
      state.pendingQueue.unshift(action.payload);
    },

    /** 用户取消尚未开始的排队项 */
    removePendingOp(state, action: PayloadAction<string>) {
      state.pendingQueue = state.pendingQueue.filter(
        (q) => q.queueId !== action.payload,
      );
    },
  },
});

export const {
  startOperation,
  updateProgress,
  setConflict,
  clearConflict,
  completeOperation,
  cancelOperation,
  enqueuePendingOp,
  dequeueFirstPending,
  requeuePendingAtFront,
  removePendingOp,
  registerFileOpUndoMeta,
  popFileOpUndo,
} = fileOpsSlice.actions;

export default fileOpsSlice.reducer;
