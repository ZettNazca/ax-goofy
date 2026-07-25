import { useEffect, useRef } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useAppSelector, useAppDispatch } from "../app/hooks";
import store from "../app/store";
import { restoreTabs } from "../app/tabsSlice";
import {
  buildTabsPersistenceFingerprint,
  loadPersistedTabs,
  saveTabsToLocalStorage,
} from "../app/tabPersistence";

/** 目录切换后防抖写入，避免每次按键都写 localStorage */
const PERSIST_DEBOUNCE_MS = 400;

const flushTabsToStorage = (): void => {
  saveTabsToLocalStorage(store.getState().tabs.panes);
};

/**
 * 标签持久化：启动恢复 + 路径变更防抖保存 + 关窗刷盘
 */
export function useTabPersistence(): { restored: boolean } {
  const dispatch = useAppDispatch();
  const panes = useAppSelector((s) => s.tabs.panes);
  const fingerprint = buildTabsPersistenceFingerprint(panes);
  const hydratedRef = useRef(false);
  const hadPersistedData = loadPersistedTabs() !== null;

  /** 启动时恢复上次各窗格路径 */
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
    hydratedRef.current = true;
  }, [dispatch]);

  /** 路径/活动标签变化后防抖保存 */
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = window.setTimeout(flushTabsToStorage, PERSIST_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [fingerprint]);

  /** 浏览器刷新 / 部分 WebView 关窗 */
  useEffect(() => {
    window.addEventListener("beforeunload", flushTabsToStorage);
    return () => window.removeEventListener("beforeunload", flushTabsToStorage);
  }, []);

  /** Tauri 原生关窗（beforeunload 在桌面壳上不可靠） */
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    try {
      void getCurrentWindow()
        .onCloseRequested(() => {
          flushTabsToStorage();
        })
        .then((fn) => {
          unlisten = fn;
        })
        .catch(() => {
          /* 纯 Vite 预览等非 Tauri 环境 */
        });
    } catch {
      /* getCurrentWindow 在浏览器 E2E 可能同步抛错 */
    }
    return () => {
      unlisten?.();
    };
  }, []);

  return { restored: hadPersistedData };
}
