import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { SearchResult, SearchOptions } from "../api/search-bridge";

// ---------------------------------------------------------------------------
// 状态接口
// ---------------------------------------------------------------------------

interface SearchState {
  /** 搜索对话框是否打开 */
  dialogOpen: boolean;
  /** 当前是否正在搜索 */
  isSearching: boolean;
  /** 当前搜索 ID（用于取消 & 过滤事件） */
  searchId: string | null;
  /** 搜索条件快照 */
  searchParams: {
    root: string;
    pattern: string;
    options: SearchOptions;
  } | null;
  /** 累积搜索结果 */
  results: SearchResult[];
  /** 已扫描条目计数 */
  scannedCount: number;
  /** 错误信息 */
  error: string | null;
}

const initialState: SearchState = {
  dialogOpen: false,
  isSearching: false,
  searchId: null,
  searchParams: null,
  results: [],
  scannedCount: 0,
  error: null,
};

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const searchSlice = createSlice({
  name: "search",
  initialState,
  reducers: {
    /** 打开/关闭搜索对话框 */
    setSearchDialogOpen(state, action: PayloadAction<boolean>) {
      state.dialogOpen = action.payload;
    },

    /** 开始一次新搜索 */
    startSearch(
      state,
      action: PayloadAction<{
        searchId: string;
        root: string;
        pattern: string;
        options: SearchOptions;
      }>
    ) {
      state.isSearching = true;
      state.searchId = action.payload.searchId;
      state.searchParams = {
        root: action.payload.root,
        pattern: action.payload.pattern,
        options: action.payload.options,
      };
      state.results = [];
      state.scannedCount = 0;
      state.error = null;
    },

    /** 追加一批搜索结果 */
    appendResults(
      state,
      action: PayloadAction<{
        searchId: string;
        results: SearchResult[];
        scannedCount: number;
      }>
    ) {
      // 只处理当前搜索 ID 的结果，忽略过期事件
      if (action.payload.searchId !== state.searchId) return;
      state.results.push(...action.payload.results);
      state.scannedCount = action.payload.scannedCount;
    },

    /** 搜索完成 */
    finishSearch(state, action: PayloadAction<{ searchId: string }>) {
      if (action.payload.searchId !== state.searchId) return;
      state.isSearching = false;
    },

    /** 搜索出错 */
    setSearchError(state, action: PayloadAction<string>) {
      state.isSearching = false;
      state.error = action.payload;
    },

    /** 清空搜索结果 */
    clearResults(state) {
      state.results = [];
      state.scannedCount = 0;
      state.error = null;
      state.searchId = null;
      state.isSearching = false;
    },
  },
});

export const {
  setSearchDialogOpen,
  startSearch,
  appendResults,
  finishSearch,
  setSearchError,
  clearResults,
} = searchSlice.actions;

export default searchSlice.reducer;
