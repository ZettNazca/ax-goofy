import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { listDir } from "../api/tauri-bridge";
import { parseVirtualPath, listArchive } from "../api/archive-bridge";
import type { ArchiveEntry } from "../api/archive-bridge";
import { isRemotePath, parseRemotePath, listRemoteDir } from "../api/remote-bridge";
import type { RemoteEntry } from "../api/remote-bridge";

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

/** 将归档条目映射为统一的 FileEntry 格式 */
const archiveEntryToFileEntry = (ae: ArchiveEntry): FileEntry => ({
    name: ae.name,
    isDirectory: ae.isDirectory,
    size: ae.size || undefined,
    compressedSize: ae.compressedSize || undefined,
});

/** 将远程条目映射为统一的 FileEntry 格式 */
const remoteEntryToFileEntry = (re: RemoteEntry): FileEntry => ({
    name: re.name,
    isDirectory: re.isDirectory,
    size: re.size || undefined,
});

export const fetchDirectory = createAsyncThunk(
    "fileManager/fetchDirectory",
    async (
        { paneIndex, path }: { paneIndex: 0 | 1; path: string },
        { dispatch }
    ) => {
        let entries: FileEntry[];

        // 优先判断远程路径（remote://sessionId/path）
        const remoteParsed = parseRemotePath(path);
        if (remoteParsed) {
            const remoteEntries = await listRemoteDir(
                remoteParsed.sessionId,
                remoteParsed.remotePath
            );
            entries = remoteEntries.map(remoteEntryToFileEntry);
        } else {
            const vp = parseVirtualPath(path);
            if (vp.isArchive) {
                const archiveEntries = await listArchive(vp.archivePath, vp.innerDir);
                entries = archiveEntries.map(archiveEntryToFileEntry);
            } else {
                entries = await listDir(path);
            }
        }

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
