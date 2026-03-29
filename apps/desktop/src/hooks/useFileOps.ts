import { useEffect, useCallback, useRef } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import store from "../app/store";
import {
  startOperation,
  updateProgress,
  setConflict,
  clearConflict,
  completeOperation,
  cancelOperation,
  enqueuePendingOp,
  dequeueFirstPending,
  requeuePendingAtFront,
  removePendingOp,
  registerFileOpUndoMeta,
  popFileOpUndo,
  MAX_PENDING_FILE_OP_QUEUE,
} from "../app/fileOpsSlice";
import type { PendingQueuedOp } from "../app/fileOpsSlice";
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
  waitForFileOpResult,
} from "../api/file-ops-bridge";
import type { ConflictChoice } from "../api/file-ops-bridge";
import { dirnamePath } from "../common/path";

function isFileOpsBusy(
  activeOps: Record<string, unknown>,
  conflict: unknown,
): boolean {
  return Object.keys(activeOps).length > 0 || conflict != null;
}

/**
 * 文件操作生命周期管理 hook
 * 绑定 Tauri 事件到 Redux，提供操作触发函数
 * RFC-013：传输队列 + 复制/移动成功后可 Ctrl+Z 撤销（复制→回收站删除副本；移动→移回）
 */
export function useFileOps() {
  const dispatch = useAppDispatch();
  const activeOps = useAppSelector((s) => s.fileOps.activeOperations);
  const conflict = useAppSelector((s) => s.fileOps.conflictPending);
  const pendingQueue = useAppSelector((s) => s.fileOps.pendingQueue);

  const pane0Path = useAppSelector((s) => selectActiveTabPath(s, 0));
  const pane1Path = useAppSelector((s) => selectActiveTabPath(s, 1));

  const drainingRef = useRef(false);
  const undoRunningRef = useRef(false);

  useEffect(() => {
    const unlisteners: Array<() => void> = [];

    onFileOpProgress((p) => dispatch(updateProgress(p))).then((u) =>
      unlisteners.push(u),
    );
    onFileOpConflict((c) => dispatch(setConflict(c))).then((u) =>
      unlisteners.push(u),
    );
    onFileOpComplete((r) => dispatch(completeOperation(r))).then((u) =>
      unlisteners.push(u),
    );

    return () => {
      unlisteners.forEach((u) => u());
    };
  }, [dispatch]);

  const runMoveWithUndoTracking = useCallback(
    async (sources: string[], dest: string) => {
      const opId = await moveFiles(sources, dest);
      dispatch(
        registerFileOpUndoMeta({
          opId,
          kind: "move",
          sources,
          destDir: dest,
        }),
      );
      dispatch(startOperation({ id: opId, type: "move" }));
    },
    [dispatch],
  );

  const runCopyWithUndoTracking = useCallback(
    async (sources: string[], dest: string) => {
      const opId = await copyFiles(sources, dest);
      dispatch(
        registerFileOpUndoMeta({
          opId,
          kind: "copy",
          sources,
          destDir: dest,
        }),
      );
      dispatch(startOperation({ id: opId, type: "copy" }));
    },
    [dispatch],
  );

  /** 空闲时依次启动队首任务（与后端单活跃 op 一致） */
  useEffect(() => {
    if (drainingRef.current) return;
    if (isFileOpsBusy(activeOps, conflict)) return;
    if (pendingQueue.length === 0) return;

    const next = pendingQueue[0];
    drainingRef.current = true;
    dispatch(dequeueFirstPending());

    void (async () => {
      try {
        if (next.kind === "copy") {
          if (!next.destDir) throw new Error("copy 缺少目标目录");
          await runCopyWithUndoTracking(next.sources, next.destDir);
        } else if (next.kind === "move") {
          if (!next.destDir) throw new Error("move 缺少目标目录");
          await runMoveWithUndoTracking(next.sources, next.destDir);
        } else {
          const opId = await deleteFiles(next.sources, next.useTrash ?? true);
          dispatch(startOperation({ id: opId, type: "delete" }));
        }
      } catch (e) {
        console.error("队列任务启动失败:", e);
        dispatch(requeuePendingAtFront(next));
      } finally {
        drainingRef.current = false;
      }
    })();
  }, [
    activeOps,
    conflict,
    pendingQueue,
    dispatch,
    runMoveWithUndoTracking,
    runCopyWithUndoTracking,
  ]);

  const refreshPane = useCallback(
    (paneIndex: 0 | 1) => {
      const path = paneIndex === 0 ? pane0Path : pane1Path;
      if (path) {
        dispatch(fetchDirectoryForTab({ paneIndex, path }));
      }
    },
    [dispatch, pane0Path, pane1Path],
  );

  const refreshBothPanes = useCallback(() => {
    refreshPane(0);
    refreshPane(1);
  }, [refreshPane]);

  const tryEnqueue = useCallback(
    (payload: Omit<PendingQueuedOp, "queueId">) => {
      if (pendingQueue.length >= MAX_PENDING_FILE_OP_QUEUE) {
        console.warn("传输队列已满（50），已忽略本次操作");
        return false;
      }
      dispatch(
        enqueuePendingOp({
          ...payload,
          queueId: crypto.randomUUID(),
        }),
      );
      return true;
    },
    [dispatch, pendingQueue.length],
  );

  const doCopy = useCallback(
    async (activePaneIndex: 0 | 1, selectedPaths: string[]) => {
      if (selectedPaths.length === 0) return;
      const dest = activePaneIndex === 0 ? pane1Path : pane0Path;
      if (!dest) return;

      if (isFileOpsBusy(activeOps, conflict)) {
        tryEnqueue({
          kind: "copy",
          sources: selectedPaths,
          destDir: dest,
        });
        return;
      }

      try {
        await runCopyWithUndoTracking(selectedPaths, dest);
      } catch (e) {
        console.error("复制失败:", e);
      }
    },
    [
      activeOps,
      conflict,
      pane0Path,
      pane1Path,
      tryEnqueue,
      runCopyWithUndoTracking,
    ],
  );

  const doMove = useCallback(
    async (activePaneIndex: 0 | 1, selectedPaths: string[]) => {
      if (selectedPaths.length === 0) return;
      const dest = activePaneIndex === 0 ? pane1Path : pane0Path;
      if (!dest) return;

      if (isFileOpsBusy(activeOps, conflict)) {
        tryEnqueue({
          kind: "move",
          sources: selectedPaths,
          destDir: dest,
        });
        return;
      }

      try {
        await runMoveWithUndoTracking(selectedPaths, dest);
      } catch (e) {
        console.error("移动失败:", e);
      }
    },
    [
      activeOps,
      conflict,
      tryEnqueue,
      pane0Path,
      pane1Path,
      runMoveWithUndoTracking,
    ],
  );

  const doDelete = useCallback(
    async (selectedPaths: string[], useTrash: boolean = true) => {
      if (selectedPaths.length === 0) return;

      if (isFileOpsBusy(activeOps, conflict)) {
        tryEnqueue({
          kind: "delete",
          sources: selectedPaths,
          destDir: null,
          useTrash,
        });
        return;
      }

      try {
        const opId = await deleteFiles(selectedPaths, useTrash);
        dispatch(startOperation({ id: opId, type: "delete" }));
      } catch (e) {
        console.error("删除失败:", e);
      }
    },
    [activeOps, conflict, dispatch, tryEnqueue],
  );

  const doRename = useCallback(
    async (oldPath: string, newName: string, paneIndex: 0 | 1) => {
      try {
        await renameFile(oldPath, newName);
        refreshPane(paneIndex);
      } catch (e) {
        console.error("重命名失败:", e);
      }
    },
    [refreshPane],
  );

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
    [refreshPane],
  );

  const doCancel = useCallback(
    async (opId: string) => {
      try {
        await cancelOp(opId);
        dispatch(cancelOperation(opId));
      } catch (e) {
        console.error("取消操作失败:", e);
      }
    },
    [dispatch],
  );

  const doResolveConflict = useCallback(
    async (opId: string, choice: ConflictChoice) => {
      try {
        await resolveConflict(opId, choice);
        dispatch(clearConflict());
      } catch (e) {
        console.error("回复冲突失败:", e);
      }
    },
    [dispatch],
  );

  const cancelPendingQueued = useCallback(
    (queueId: string) => {
      dispatch(removePendingOp(queueId));
    },
    [dispatch],
  );

  /**
   * 撤销栈顶：移动则逆移动；复制则删除推算出的目标路径（进回收站）。
   * 逆操作不再写入撤销栈。
   */
  const performFileOpUndo = useCallback(async () => {
    if (undoRunningRef.current) return;
    const frame = store.getState().fileOps.fileOpUndoStack[0];
    if (!frame) return;

    undoRunningRef.current = true;
    try {
      if (frame.kind === "move") {
        if (!frame.pairs.length) return;
        for (const { from, to } of frame.pairs) {
          const destParent = dirnamePath(from);
          const opId = await moveFiles([to], destParent, "overwrite");
          dispatch(startOperation({ id: opId, type: "move" }));
          const result = await waitForFileOpResult(opId);
          if (!result.success) {
            console.error("撤销移动失败:", result.error);
            return;
          }
        }
      } else {
        if (!frame.destPaths.length) return;
        const opId = await deleteFiles(frame.destPaths, true);
        dispatch(startOperation({ id: opId, type: "delete" }));
        const result = await waitForFileOpResult(opId);
        if (!result.success) {
          console.error("撤销复制失败:", result.error);
          return;
        }
      }
      dispatch(popFileOpUndo());
      refreshBothPanes();
    } catch (e) {
      console.error("撤销文件操作异常:", e);
    } finally {
      undoRunningRef.current = false;
    }
  }, [dispatch, refreshBothPanes]);

  return {
    activeOps,
    conflict,
    pendingQueue,
    doCopy,
    doMove,
    doDelete,
    doRename,
    doCreateDir,
    doCancel,
    doResolveConflict,
    cancelPendingQueued,
    performFileOpUndo,
    refreshBothPanes,
  };
}
