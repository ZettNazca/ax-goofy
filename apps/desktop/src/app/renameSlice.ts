import { createSlice, PayloadAction } from "@reduxjs/toolkit";

// ---------------------------------------------------------------------------
// 状态接口
// ---------------------------------------------------------------------------

interface RenameState {
  /** 重命名对话框是否打开 */
  isDialogOpen: boolean;
  /** 待重命名的文件路径列表 */
  files: string[];
  /** 是否有可撤销的重命名日志 */
  hasUndoLog: boolean;
}

const initialState: RenameState = {
  isDialogOpen: false,
  files: [],
  hasUndoLog: false,
};

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const renameSlice = createSlice({
  name: "rename",
  initialState,
  reducers: {
    /** 打开重命名对话框并传入选中文件 */
    openRenameDialog(state, action: PayloadAction<string[]>) {
      state.isDialogOpen = true;
      state.files = action.payload;
    },

    /** 关闭重命名对话框 */
    closeRenameDialog(state) {
      state.isDialogOpen = false;
      state.files = [];
    },

    /** 设置是否存在撤销日志 */
    setHasUndoLog(state, action: PayloadAction<boolean>) {
      state.hasUndoLog = action.payload;
    },
  },
});

export const { openRenameDialog, closeRenameDialog, setHasUndoLog } =
  renameSlice.actions;

export default renameSlice.reducer;
