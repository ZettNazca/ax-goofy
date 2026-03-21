import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { listDir } from "../api/tauri-bridge";
import type { FileEntry } from "../api/tauri-bridge";
import { parseVirtualPath, listArchive } from "../api/archive-bridge";
import type { ArchiveEntry } from "../api/archive-bridge";
import { parseRemotePath, listRemoteDir } from "../api/remote-bridge";
import type { RemoteEntry } from "../api/remote-bridge";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 单个标签页状态 */
export interface Tab {
  id: string;
  path: string;
  label: string;
  entries: FileEntry[];
  scrollPosition: number;
  sortColumn: string;
  sortDirection: "asc" | "desc";
  selectedItems: string[];
  isLocked: boolean;
}

/** 单个窗格的标签页状态 */
export interface PaneTabState {
  tabs: Tab[];
  activeTabIndex: number;
}

/** 全局标签页状态 */
export interface TabsState {
  panes: [PaneTabState, PaneTabState];
  /** 当前获得焦点的窗格索引，用于全局快捷键判定 */
  focusedPaneIndex: 0 | 1;
}

// ---------------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------------

/** 生成唯一标签 ID */
const generateTabId = (): string =>
  `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** 从路径中提取目录名称作为标签显示文字 */
export const pathToLabel = (path: string): string => {
  if (!path) return "新标签";
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : "/";
};

/** 创建默认标签 */
export const createDefaultTab = (path: string = ""): Tab => ({
  id: generateTabId(),
  path,
  label: pathToLabel(path),
  entries: [],
  scrollPosition: 0,
  sortColumn: "name",
  sortDirection: "asc",
  selectedItems: [],
  isLocked: false,
});

// ---------------------------------------------------------------------------
// 初始状态
// ---------------------------------------------------------------------------

const initialState: TabsState = {
  panes: [
    { tabs: [createDefaultTab()], activeTabIndex: 0 },
    { tabs: [createDefaultTab()], activeTabIndex: 0 },
  ],
  focusedPaneIndex: 0,
};

// ---------------------------------------------------------------------------
// 异步 Thunks
// ---------------------------------------------------------------------------

/** 将归档条目映射为统一的 FileEntry 格式 */
const archiveEntryToFileEntry = (ae: ArchiveEntry): FileEntry => ({
  name: ae.name,
  isDirectory: ae.isDirectory,
  size: ae.size || undefined,
  mtime: ae.mtime ?? undefined,
});

/** 将远程条目映射为统一的 FileEntry 格式 */
const remoteEntryToFileEntry = (re: RemoteEntry): FileEntry => ({
  name: re.name,
  isDirectory: re.isDirectory,
  size: re.size || undefined,
  mtime: re.mtime ?? undefined,
});

/** 根据路径类型加载目录内容——透明处理远程、归档与普通目录 */
const loadEntries = async (path: string): Promise<FileEntry[]> => {
  // 优先判断远程路径
  const remoteParsed = parseRemotePath(path);
  if (remoteParsed) {
    const remoteEntries = await listRemoteDir(
      remoteParsed.sessionId,
      remoteParsed.remotePath
    );
    return remoteEntries.map(remoteEntryToFileEntry);
  }

  const vp = parseVirtualPath(path);
  if (vp.isArchive) {
    const archiveEntries = await listArchive(vp.archivePath, vp.innerDir);
    return archiveEntries.map(archiveEntryToFileEntry);
  }
  return listDir(path);
};

/** 为当前活动标签加载目录内容 */
export const fetchDirectoryForTab = createAsyncThunk(
  "tabs/fetchDirectoryForTab",
  async (
    { paneIndex, path }: { paneIndex: 0 | 1; path: string },
    { dispatch }
  ) => {
    const entries = await loadEntries(path);
    dispatch(setActiveTabPath({ paneIndex, path }));
    dispatch(setActiveTabEntries({ paneIndex, entries }));
    return entries;
  }
);

/** 为指定索引的标签加载目录内容 */
export const fetchDirectoryForTabIndex = createAsyncThunk(
  "tabs/fetchDirectoryForTabIndex",
  async (
    {
      paneIndex,
      tabIndex,
      path,
    }: { paneIndex: 0 | 1; tabIndex: number; path: string },
    { dispatch }
  ) => {
    const entries = await loadEntries(path);
    dispatch(updateTabPath({ paneIndex, tabIndex, path }));
    dispatch(updateTabEntries({ paneIndex, tabIndex, entries }));
    return entries;
  }
);

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const tabsSlice = createSlice({
  name: "tabs",
  initialState,
  reducers: {
    /** 设置当前获得焦点的窗格 */
    setFocusedPane(state, action: PayloadAction<0 | 1>) {
      state.focusedPaneIndex = action.payload;
    },

    /** 新建标签：默认继承当前活动标签的路径 */
    addTab(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; path?: string }>
    ) {
      const { paneIndex, path } = action.payload;
      const pane = state.panes[paneIndex];
      const currentPath =
        path || pane.tabs[pane.activeTabIndex]?.path || "";
      const newTab = createDefaultTab(currentPath);
      pane.tabs.push(newTab);
      pane.activeTabIndex = pane.tabs.length - 1;
    },

    /** 关闭指定标签（最后一个标签和锁定标签不可关闭） */
    closeTab(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; tabIndex: number }>
    ) {
      const { paneIndex, tabIndex } = action.payload;
      const pane = state.panes[paneIndex];
      if (pane.tabs.length <= 1) return;
      if (pane.tabs[tabIndex]?.isLocked) return;

      pane.tabs.splice(tabIndex, 1);
      if (pane.activeTabIndex >= pane.tabs.length) {
        pane.activeTabIndex = pane.tabs.length - 1;
      } else if (pane.activeTabIndex > tabIndex) {
        pane.activeTabIndex -= 1;
      }
    },

    /** 切换活动标签 */
    setActiveTab(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; tabIndex: number }>
    ) {
      const { paneIndex, tabIndex } = action.payload;
      const pane = state.panes[paneIndex];
      if (tabIndex >= 0 && tabIndex < pane.tabs.length) {
        pane.activeTabIndex = tabIndex;
      }
    },

    /** 切换到下一个标签（循环） */
    nextTab(state, action: PayloadAction<{ paneIndex: 0 | 1 }>) {
      const pane = state.panes[action.payload.paneIndex];
      pane.activeTabIndex =
        (pane.activeTabIndex + 1) % pane.tabs.length;
    },

    /** 切换到上一个标签（循环） */
    prevTab(state, action: PayloadAction<{ paneIndex: 0 | 1 }>) {
      const pane = state.panes[action.payload.paneIndex];
      pane.activeTabIndex =
        (pane.activeTabIndex - 1 + pane.tabs.length) % pane.tabs.length;
    },

    /** 拖拽重排标签顺序 */
    reorderTabs(
      state,
      action: PayloadAction<{
        paneIndex: 0 | 1;
        fromIndex: number;
        toIndex: number;
      }>
    ) {
      const { paneIndex, fromIndex, toIndex } = action.payload;
      const pane = state.panes[paneIndex];
      const [removed] = pane.tabs.splice(fromIndex, 1);
      pane.tabs.splice(toIndex, 0, removed);

      if (pane.activeTabIndex === fromIndex) {
        pane.activeTabIndex = toIndex;
      } else if (
        fromIndex < pane.activeTabIndex &&
        toIndex >= pane.activeTabIndex
      ) {
        pane.activeTabIndex -= 1;
      } else if (
        fromIndex > pane.activeTabIndex &&
        toIndex <= pane.activeTabIndex
      ) {
        pane.activeTabIndex += 1;
      }
    },

    /** 更新活动标签的路径 */
    setActiveTabPath(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; path: string }>
    ) {
      const { paneIndex, path } = action.payload;
      const pane = state.panes[paneIndex];
      const tab = pane.tabs[pane.activeTabIndex];
      if (tab && path) {
        tab.path = path;
        tab.label = pathToLabel(path);
      }
    },

    /** 更新活动标签的文件列表 */
    setActiveTabEntries(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; entries: FileEntry[] }>
    ) {
      const { paneIndex, entries } = action.payload;
      const pane = state.panes[paneIndex];
      const tab = pane.tabs[pane.activeTabIndex];
      if (tab) {
        tab.entries = entries;
      }
    },

    /** 更新指定标签路径 */
    updateTabPath(
      state,
      action: PayloadAction<{
        paneIndex: 0 | 1;
        tabIndex: number;
        path: string;
      }>
    ) {
      const { paneIndex, tabIndex, path } = action.payload;
      const tab = state.panes[paneIndex].tabs[tabIndex];
      if (tab && path) {
        tab.path = path;
        tab.label = pathToLabel(path);
      }
    },

    /** 更新指定标签文件列表 */
    updateTabEntries(
      state,
      action: PayloadAction<{
        paneIndex: 0 | 1;
        tabIndex: number;
        entries: FileEntry[];
      }>
    ) {
      const { paneIndex, tabIndex, entries } = action.payload;
      const tab = state.panes[paneIndex].tabs[tabIndex];
      if (tab) {
        tab.entries = entries;
      }
    },

    /** 更新标签滚动位置 */
    updateTabScroll(
      state,
      action: PayloadAction<{
        paneIndex: 0 | 1;
        tabIndex: number;
        position: number;
      }>
    ) {
      const { paneIndex, tabIndex, position } = action.payload;
      const tab = state.panes[paneIndex].tabs[tabIndex];
      if (tab) {
        tab.scrollPosition = position;
      }
    },

    /** 更新标签排序状态 */
    updateTabSort(
      state,
      action: PayloadAction<{
        paneIndex: 0 | 1;
        tabIndex: number;
        column: string;
        direction: "asc" | "desc";
      }>
    ) {
      const { paneIndex, tabIndex, column, direction } = action.payload;
      const tab = state.panes[paneIndex].tabs[tabIndex];
      if (tab) {
        tab.sortColumn = column;
        tab.sortDirection = direction;
      }
    },

    /** 切换锁定状态 */
    toggleTabLock(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; tabIndex: number }>
    ) {
      const { paneIndex, tabIndex } = action.payload;
      const tab = state.panes[paneIndex].tabs[tabIndex];
      if (tab) {
        tab.isLocked = !tab.isLocked;
      }
    },

    /** 关闭除指定标签外的所有标签（保留锁定的标签） */
    closeOtherTabs(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; tabIndex: number }>
    ) {
      const { paneIndex, tabIndex } = action.payload;
      const pane = state.panes[paneIndex];
      const keepTab = pane.tabs[tabIndex];
      const lockedTabs = pane.tabs.filter(
        (t, i) => i !== tabIndex && t.isLocked
      );
      pane.tabs = [keepTab, ...lockedTabs];
      pane.activeTabIndex = 0;
    },

    /** 关闭指定标签右侧的所有标签（保留锁定的） */
    closeTabsToRight(
      state,
      action: PayloadAction<{ paneIndex: 0 | 1; tabIndex: number }>
    ) {
      const { paneIndex, tabIndex } = action.payload;
      const pane = state.panes[paneIndex];
      const rightLocked = pane.tabs
        .slice(tabIndex + 1)
        .filter((t) => t.isLocked);
      pane.tabs = [...pane.tabs.slice(0, tabIndex + 1), ...rightLocked];
      if (pane.activeTabIndex >= pane.tabs.length) {
        pane.activeTabIndex = pane.tabs.length - 1;
      }
    },

    /** 从持久化存储恢复标签状态 */
    restoreTabs(
      state,
      action: PayloadAction<{
        leftPaneTabs: Array<{
          path: string;
          sortColumn: string;
          sortDirection: "asc" | "desc";
          isLocked: boolean;
        }>;
        leftPaneActiveIndex: number;
        rightPaneTabs: Array<{
          path: string;
          sortColumn: string;
          sortDirection: "asc" | "desc";
          isLocked: boolean;
        }>;
        rightPaneActiveIndex: number;
      }>
    ) {
      const {
        leftPaneTabs,
        leftPaneActiveIndex,
        rightPaneTabs,
        rightPaneActiveIndex,
      } = action.payload;

      if (leftPaneTabs.length > 0) {
        state.panes[0].tabs = leftPaneTabs.map((t) => ({
          ...createDefaultTab(t.path),
          sortColumn: t.sortColumn,
          sortDirection: t.sortDirection,
          isLocked: t.isLocked,
        }));
        state.panes[0].activeTabIndex = Math.min(
          leftPaneActiveIndex,
          leftPaneTabs.length - 1
        );
      }

      if (rightPaneTabs.length > 0) {
        state.panes[1].tabs = rightPaneTabs.map((t) => ({
          ...createDefaultTab(t.path),
          sortColumn: t.sortColumn,
          sortDirection: t.sortDirection,
          isLocked: t.isLocked,
        }));
        state.panes[1].activeTabIndex = Math.min(
          rightPaneActiveIndex,
          rightPaneTabs.length - 1
        );
      }
    },
  },
});

// ---------------------------------------------------------------------------
// Selectors (RootState typed inline to avoid circular import with store.ts)
// ---------------------------------------------------------------------------

type RootStateWithTabs = { tabs: TabsState };

/** 获取指定窗格的活动标签 */
export const selectActiveTab = (
  state: RootStateWithTabs,
  paneIndex: 0 | 1
): Tab | undefined => {
  const pane = state.tabs.panes[paneIndex];
  return pane.tabs[pane.activeTabIndex];
};

/** 获取指定窗格的标签数量 */
export const selectTabCount = (
  state: RootStateWithTabs,
  paneIndex: 0 | 1
): number => state.tabs.panes[paneIndex].tabs.length;

/** 获取指定窗格的活动标签路径 */
export const selectActiveTabPath = (
  state: RootStateWithTabs,
  paneIndex: 0 | 1
): string => {
  const tab = selectActiveTab(state, paneIndex);
  return tab?.path ?? "";
};

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export const {
  setFocusedPane,
  addTab,
  closeTab,
  setActiveTab,
  nextTab,
  prevTab,
  reorderTabs,
  setActiveTabPath,
  setActiveTabEntries,
  updateTabPath,
  updateTabEntries,
  updateTabScroll,
  updateTabSort,
  toggleTabLock,
  closeOtherTabs,
  closeTabsToRight,
  restoreTabs,
} = tabsSlice.actions;

export default tabsSlice.reducer;
