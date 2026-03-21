import { useEffect, useCallback } from "react";
import { useAppSelector, useAppDispatch } from "../app/hooks";
import { restoreTabs } from "../app/tabsSlice";
import type { PaneTabState } from "../app/tabsSlice";

// ---------------------------------------------------------------------------
// 持久化数据结构
// ---------------------------------------------------------------------------

const TAB_STORAGE_KEY = "explorasa-tabs-v1";

interface PersistedTabData {
  path: string;
  sortColumn: string;
  sortDirection: "asc" | "desc";
  isLocked: boolean;
}

interface PersistedPaneData {
  tabs: PersistedTabData[];
  activeTabIndex: number;
}

interface PersistedState {
  version: 1;
  leftPane: PersistedPaneData;
  rightPane: PersistedPaneData;
}

// ---------------------------------------------------------------------------
// 序列化 / 反序列化
// ---------------------------------------------------------------------------

/** 将窗格标签状态序列化为可持久化的最小数据 */
const serializePane = (pane: PaneTabState): PersistedPaneData => ({
  tabs: pane.tabs.map((tab) => ({
    path: tab.path,
    sortColumn: tab.sortColumn,
    sortDirection: tab.sortDirection,
    isLocked: tab.isLocked,
  })),
  activeTabIndex: pane.activeTabIndex,
});

/** 从 localStorage 读取持久化数据，返回 null 表示无有效数据 */
const loadPersistedTabs = (): PersistedState | null => {
  try {
    const raw = localStorage.getItem(TAB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedState;
    if (
      parsed.version !== 1 ||
      !parsed.leftPane?.tabs?.length ||
      !parsed.rightPane?.tabs?.length
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * 标签持久化 hook
 * - 启动时从 localStorage 恢复标签
 * - 窗口关闭前自动保存标签
 * 返回 restored: boolean 指示是否成功恢复了标签
 */
export function useTabPersistence(): { restored: boolean } {
  const dispatch = useAppDispatch();
  const panes = useAppSelector((s) => s.tabs.panes);

  /** 保存当前标签到 localStorage */
  const saveTabs = useCallback(() => {
    const data: PersistedState = {
      version: 1,
      leftPane: serializePane(panes[0]),
      rightPane: serializePane(panes[1]),
    };
    try {
      localStorage.setItem(TAB_STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* quota exceeded or security restriction — silently ignore */
    }
  }, [panes]);

  /** 应用启动时恢复标签 */
  useEffect(() => {
    const persisted = loadPersistedTabs();
    if (persisted) {
      dispatch(
        restoreTabs({
          leftPaneTabs: persisted.leftPane.tabs,
          leftPaneActiveIndex: persisted.leftPane.activeTabIndex,
          rightPaneTabs: persisted.rightPane.tabs,
          rightPaneActiveIndex: persisted.rightPane.activeTabIndex,
        })
      );
    }
    // 仅在挂载时执行一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 窗口关闭前保存标签 */
  useEffect(() => {
    const handleBeforeUnload = () => saveTabs();
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saveTabs]);

  const hasRestored = loadPersistedTabs() !== null;
  return { restored: hasRestored };
}
