import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { listVfs, vfsEntryToFileEntry } from "../api/vfs-bridge";

interface FileEntry {
    name: string;
    isDirectory: boolean;
    size?: number;
    /** 压缩后大小（仅归档条目有效） */
    compressedSize?: number;
}

interface PaneState {
    currentPath: string;
    entries: FileEntry[];
}

interface FileManagerState {
    panes: [PaneState, PaneState];
    /** 当前活动窗格索引（0=左, 1=右），用于键盘导航焦点管理 */
    activePaneIndex: 0 | 1;
}

const initialState: FileManagerState = {
    panes: [
        { currentPath: "", entries: [] },
        { currentPath: "", entries: [] },
    ],
    activePaneIndex: 0,
};

export const fetchDirectory = createAsyncThunk(
    "fileManager/fetchDirectory",
    async (
        { paneIndex, path }: { paneIndex: 0 | 1; path: string },
        { dispatch }
    ) => {
        let entries: FileEntry[];

        const rows = await listVfs(path);
        entries = rows.map(vfsEntryToFileEntry);

        dispatch(setPanePath({ paneIndex, path }));
        dispatch(setPaneEntries({ paneIndex, entries }));
        return entries;
    }
);

const fileManagerSlice = createSlice({
    name: "fileManager",
    initialState,
    reducers: {
        setPanePath(
            state,
            action: PayloadAction<{ paneIndex: 0 | 1; path: string }>
        ) {
            if (action.payload.path) {
                state.panes[action.payload.paneIndex].currentPath =
                    action.payload.path;
            }
        },
        setPaneEntries(
            state,
            action: PayloadAction<{ paneIndex: 0 | 1; entries: FileEntry[] }>
        ) {
            state.panes[action.payload.paneIndex].entries =
                action.payload.entries;
        },
        /** 设置活动窗格索引 */
        setActivePaneIndex(state, action: PayloadAction<0 | 1>) {
            state.activePaneIndex = action.payload;
        },
        /** 切换活动窗格（左↔右） */
        toggleActivePane(state) {
            state.activePaneIndex = state.activePaneIndex === 0 ? 1 : 0;
        },
    },
});

export const {
    setPanePath,
    setPaneEntries,
    setActivePaneIndex,
    toggleActivePane,
} = fileManagerSlice.actions;
export default fileManagerSlice.reducer;
