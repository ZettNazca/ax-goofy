import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  FileOpProgress,
  ConflictInfo,
  FileOpResult,
} from "../api/file-ops-bridge";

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

interface FileOpsState {
  /** 活跃的操作（key = opId） */
  activeOperations: Record<string, FileOperation>;
  /** 待处理的冲突 */
  conflictPending: ConflictInfo | null;
  /** 已完成操作的历史 */
  history: CompletedOperation[];
}

// ---------------------------------------------------------------------------
// 初始状态
// ---------------------------------------------------------------------------

const initialState: FileOpsState = {
  activeOperations: {},
  conflictPending: null,
  history: [],
};

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const MAX_HISTORY = 50;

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
      const { opId, filesProcessed, error } = action.payload;
      const op = state.activeOperations[opId];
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
    },

    /** 标记操作为已取消 */
    cancelOperation(state, action: PayloadAction<string>) {
      const op = state.activeOperations[action.payload];
      if (op) {
        op.status = "cancelled";
        delete state.activeOperations[action.payload];
      }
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
} = fileOpsSlice.actions;

export default fileOpsSlice.reducer;
