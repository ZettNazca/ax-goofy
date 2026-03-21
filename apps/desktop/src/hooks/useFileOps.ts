import { useEffect, useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import {
  startOperation,
  updateProgress,
  setConflict,
  clearConflict,
  completeOperation,
  cancelOperation,
} from "../app/fileOpsSlice";
import {
  fetchDirectoryForTab,
  selectActiveTabPath,
} from "../app/tabsSlice";
import {
  copyFiles,
  moveFiles,
  deleteFiles,
  renameFile,
  createDir,
  cancelOp,
  resolveConflict,
  onFileOpProgress,
  onFileOpConflict,
  onFileOpComplete,
} from "../api/file-ops-bridge";
import type { ConflictChoice } from "../api/file-ops-bridge";

/**
 * 文件操作生命周期管理 hook
 * 绑定 Tauri 事件到 Redux，提供操作触发函数
 * 现已使用 tabsSlice 获取活动标签路径
 */
export function useFileOps() {
  const dispatch = useAppDispatch();
  const activeOps = useAppSelector((s) => s.fileOps.activeOperations);
  const conflict = useAppSelector((s) => s.fileOps.conflictPending);

  // 从 tabsSlice 获取两个窗格活动标签的路径
  const pane0Path = useAppSelector((s) => selectActiveTabPath(s, 0));
  const pane1Path = useAppSelector((s) => selectActiveTabPath(s, 1));

  // 订阅 Tauri 事件
  useEffect(() => {
    const unlisteners: Array<() => void> = [];

    onFileOpProgress((p) => dispatch(updateProgress(p))).then((u) =>
      unlisteners.push(u)
    );
    onFileOpConflict((c) => dispatch(setConflict(c))).then((u) =>
      unlisteners.push(u)
    );
    onFileOpComplete((r) => dispatch(completeOperation(r))).then((u) =>
      unlisteners.push(u)
    );

    return () => {
      unlisteners.forEach((u) => u());
    };
  }, [dispatch]);

  /** 刷新指定窗格的活动标签 */
  const refreshPane = useCallback(
    (paneIndex: 0 | 1) => {
      const path = paneIndex === 0 ? pane0Path : pane1Path;
      if (path) {
        dispatch(fetchDirectoryForTab({ paneIndex, path }));
      }
    },
    [dispatch, pane0Path, pane1Path]
  );

  /** 刷新两个窗格 */
  const refreshBothPanes = useCallback(() => {
    refreshPane(0);
    refreshPane(1);
  }, [refreshPane]);

  /** F5 复制：从 activePaneIndex 到另一个窗格 */
  const doCopy = useCallback(
    async (activePaneIndex: 0 | 1, selectedPaths: string[]) => {
      if (selectedPaths.length === 0) return;
      const dest = activePaneIndex === 0 ? pane1Path : pane0Path;
      try {
        const opId = await copyFiles(selectedPaths, dest);
        dispatch(startOperation({ id: opId, type: "copy" }));
      } catch (e) {
        console.error("复制失败:", e);
      }
    },
    [dispatch, pane0Path, pane1Path]
  );

  /** F6 移动 */
  const doMove = useCallback(
    async (activePaneIndex: 0 | 1, selectedPaths: string[]) => {
      if (selectedPaths.length === 0) return;
      const dest = activePaneIndex === 0 ? pane1Path : pane0Path;
      try {
        const opId = await moveFiles(selectedPaths, dest);
        dispatch(startOperation({ id: opId, type: "move" }));
      } catch (e) {
        console.error("移动失败:", e);
      }
    },
    [dispatch, pane0Path, pane1Path]
  );

  /** F8/Del 删除 */
  const doDelete = useCallback(
    async (selectedPaths: string[], useTrash: boolean = true) => {
      if (selectedPaths.length === 0) return;
      try {
        const opId = await deleteFiles(selectedPaths, useTrash);
        dispatch(startOperation({ id: opId, type: "delete" }));
      } catch (e) {
        console.error("删除失败:", e);
      }
    },
    [dispatch]
  );

  /** Shift+F6 重命名 */
  const doRename = useCallback(
    async (oldPath: string, newName: string, paneIndex: 0 | 1) => {
      try {
        await renameFile(oldPath, newName);
        refreshPane(paneIndex);
      } catch (e) {
        console.error("重命名失败:", e);
      }
    },
    [refreshPane]
  );

  /** F7 新建文件夹 */
  const doCreateDir = useCallback(
    async (parentPath: string, name: string, paneIndex: 0 | 1) => {
      const fullPath = `${parentPath}/${name}`;
      try {
        await createDir(fullPath);
        refreshPane(paneIndex);
      } catch (e) {
        console.error("新建文件夹失败:", e);
      }
    },
    [refreshPane]
  );

  /** 取消操作 */
  const doCancel = useCallback(
    async (opId: string) => {
      try {
        await cancelOp(opId);
        dispatch(cancelOperation(opId));
      } catch (e) {
        console.error("取消操作失败:", e);
      }
    },
    [dispatch]
  );

  /** 回复冲突 */
  const doResolveConflict = useCallback(
    async (opId: string, choice: ConflictChoice) => {
      try {
        await resolveConflict(opId, choice);
        dispatch(clearConflict());
      } catch (e) {
        console.error("回复冲突失败:", e);
      }
    },
    [dispatch]
  );

  return {
    activeOps,
    conflict,
    doCopy,
    doMove,
    doDelete,
    doRename,
    doCreateDir,
    doCancel,
    doResolveConflict,
    refreshBothPanes,
  };
}
