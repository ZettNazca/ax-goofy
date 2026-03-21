import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  CompareEntry,
  SyncActionType,
  DiffLine,
  CompareStatus,
} from "../api/sync-bridge";

// ---------------------------------------------------------------------------
// 状态接口
// ---------------------------------------------------------------------------

interface SyncState {
  /** 目录对比对话框是否打开 */
  dialogOpen: boolean;
  /** 左侧目录路径 */
  leftDir: string;
  /** 右侧目录路径 */
  rightDir: string;
  /** 是否正在对比中 */
  isComparing: boolean;
  /** 对比结果列表 */
  entries: CompareEntry[];
  /** 每条条目的同步动作映射（key = relativePath） */
  actions: Record<string, SyncActionType>;
  /** 当前状态筛选器（null = 显示全部） */
  statusFilter: CompareStatus | null;
  /** 是否正在执行同步 */
  isSyncing: boolean;
  /** 同步结果摘要 */
  syncResult: { successCount: number; failCount: number; errors: string[] } | null;
  /** 对比或同步时的错误信息 */
  error: string | null;

  // --- 文件 diff 子状态 ---
  /** 文件 diff 对话框是否打开 */
  diffOpen: boolean;
  /** 左侧文件路径 */
  diffLeftPath: string;
  /** 右侧文件路径 */
  diffRightPath: string;
  /** diff 结果行 */
  diffLines: DiffLine[];
  /** 是否正在加载 diff */
  diffLoading: boolean;
}

const initialState: SyncState = {
  dialogOpen: false,
  leftDir: "",
  rightDir: "",
  isComparing: false,
  entries: [],
  actions: {},
  statusFilter: null,
  isSyncing: false,
  syncResult: null,
  error: null,

  diffOpen: false,
  diffLeftPath: "",
  diffRightPath: "",
  diffLines: [],
  diffLoading: false,
};

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const syncSlice = createSlice({
  name: "sync",
  initialState,
  reducers: {
    /** 打开目录对比对话框 */
    openSyncDialog(
      state,
      action: PayloadAction<{ leftDir: string; rightDir: string }>,
    ) {
      state.dialogOpen = true;
      state.leftDir = action.payload.leftDir;
      state.rightDir = action.payload.rightDir;
      state.entries = [];
      state.actions = {};
      state.syncResult = null;
      state.error = null;
    },

    /** 关闭目录对比对话框 */
    closeSyncDialog(state) {
      state.dialogOpen = false;
      state.entries = [];
      state.actions = {};
      state.syncResult = null;
      state.error = null;
    },

    /** 标记对比开始 */
    startCompare(state) {
      state.isComparing = true;
      state.entries = [];
      state.actions = {};
      state.error = null;
      state.syncResult = null;
    },

    /** 对比完成，写入结果 */
    setCompareResult(state, action: PayloadAction<CompareEntry[]>) {
      state.isComparing = false;
      state.entries = action.payload;
    },

    /** 对比出错 */
    setCompareError(state, action: PayloadAction<string>) {
      state.isComparing = false;
      state.error = action.payload;
    },

    /** 设置单条条目的同步动作 */
    setEntryAction(
      state,
      action: PayloadAction<{ relativePath: string; syncAction: SyncActionType }>,
    ) {
      state.actions[action.payload.relativePath] = action.payload.syncAction;
    },

    /** 批量设置所有条目的同步动作 */
    setBulkAction(
      state,
      action: PayloadAction<{ relativePaths: string[]; syncAction: SyncActionType }>,
    ) {
      for (const p of action.payload.relativePaths) {
        state.actions[p] = action.payload.syncAction;
      }
    },

    /** 设置状态筛选器 */
    setStatusFilter(state, action: PayloadAction<CompareStatus | null>) {
      state.statusFilter = action.payload;
    },

    /** 标记同步开始 */
    startSync(state) {
      state.isSyncing = true;
      state.syncResult = null;
      state.error = null;
    },

    /** 同步完成 */
    setSyncResult(
      state,
      action: PayloadAction<{ successCount: number; failCount: number; errors: string[] }>,
    ) {
      state.isSyncing = false;
      state.syncResult = action.payload;
    },

    /** 同步出错 */
    setSyncError(state, action: PayloadAction<string>) {
      state.isSyncing = false;
      state.error = action.payload;
    },

    // --- 文件 diff ---

    /** 打开文件 diff 视图 */
    openFileDiff(
      state,
      action: PayloadAction<{ leftPath: string; rightPath: string }>,
    ) {
      state.diffOpen = true;
      state.diffLeftPath = action.payload.leftPath;
      state.diffRightPath = action.payload.rightPath;
      state.diffLines = [];
      state.diffLoading = true;
    },

    /** 设置 diff 结果 */
    setDiffResult(state, action: PayloadAction<DiffLine[]>) {
      state.diffLoading = false;
      state.diffLines = action.payload;
    },

    /** 关闭文件 diff 视图 */
    closeFileDiff(state) {
      state.diffOpen = false;
      state.diffLines = [];
      state.diffLeftPath = "";
      state.diffRightPath = "";
    },
  },
});

export const {
  openSyncDialog,
  closeSyncDialog,
  startCompare,
  setCompareResult,
  setCompareError,
  setEntryAction,
  setBulkAction,
  setStatusFilter,
  startSync,
  setSyncResult,
  setSyncError,
  openFileDiff,
  setDiffResult,
  closeFileDiff,
} = syncSlice.actions;

export default syncSlice.reducer;
