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
  setActiveTabVfsError,
} from "../app/tabsSlice";
import {
  copyFiles,
  moveFiles,
  deleteFiles,
  renameFile,
  createDir,
  cancelOp,
  resolveConflict,
  restoreFromTrash,
  onFileOpStarted,
  onFileOpProgress,
  onFileOpConflict,
  onFileOpComplete,
  waitForFileOpResult,
} from "../api/file-ops-bridge";
import type { FileOpType } from "../app/fileOpsSlice";
import type { ConflictChoice } from "../api/file-ops-bridge";
import { dirnamePath } from "../common/path";
import { fileOpUndoPendingBeforeStartRef } from "./fileOpUndoPendingRef";
import {
  executeExtractPlan,
  executeVfsOperation,
  planVfsOperation,
  type OperationPlanDto,
} from "../api/vfs-bridge";

function isFileOpsBusy(
  activeOps: Record<string, unknown>,
  conflict: unknown,
): boolean {
  return Object.keys(activeOps).length > 0 || conflict != null;
}

function isFileOpType(v: string): v is FileOpType {
  return v === "copy" || v === "move" || v === "delete";
}

/** Tauri 事件载荷可能是 camelCase 或 snake_case，统一解析 */
function normalizeFileOpStartedPayload(raw: unknown): {
  opId: string;
  type: FileOpType;
} | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const opId =
    (typeof o.opId === "string" && o.opId) ||
    (typeof o.op_id === "string" && o.op_id) ||
    "";
  const typeRaw =
    (typeof o.type === "string" && o.type) ||
    (typeof o.opType === "string" && o.opType) ||
    (typeof o.op_type === "string" && o.op_type) ||
    "";
  if (!opId || !isFileOpType(typeRaw)) return null;
  return { opId, type: typeRaw };
}

/**
 * 文件操作生命周期管理 hook
 * 绑定 Tauri 事件到 Redux，提供操作触发函数
 * RFC-013：传输队列 + 复制/移动成功后可 Ctrl+Z 撤销（复制→回收站删除副本；移动→移回）
 *
 * @param options.subscribeFileOpEvents 仅应在 `App` 为 true；`FilePane` 多次调用时若为 true 会重复订阅 Tauri 事件。
 */
export function useFileOps(options?: { subscribeFileOpEvents?: boolean }) {
  const subscribeFileOpEvents = options?.subscribeFileOpEvents ?? false;
  const dispatch = useAppDispatch();
  const activeOps = useAppSelector((s) => s.fileOps.activeOperations);
  const conflict = useAppSelector((s) => s.fileOps.conflictPending);
  const pendingQueue = useAppSelector((s) => s.fileOps.pendingQueue);

  const pane0Path = useAppSelector((s) => selectActiveTabPath(s, 0));
  const pane1Path = useAppSelector((s) => selectActiveTabPath(s, 1));

  const drainingRef = useRef(false);
  const undoRunningRef = useRef(false);

  useEffect(() => {
    if (!subscribeFileOpEvents) return;

    const unlisteners: Array<() => void> = [];

    onFileOpStarted((raw) => {
      const p = normalizeFileOpStartedPayload(raw);
      if (!p) return;
      dispatch(startOperation({ id: p.opId, type: p.type }));
      const pending = fileOpUndoPendingBeforeStartRef.current;
      if (
        pending &&
        (p.type === "copy" || p.type === "move" || p.type === "delete") &&
        pending.kind === p.type
      ) {
        if (pending.kind === "delete") {
          dispatch(
            registerFileOpUndoMeta({
              opId: p.opId,
              kind: "delete",
              paths: pending.paths,
            }),
          );
        } else {
          dispatch(
            registerFileOpUndoMeta({
              opId: p.opId,
              kind: pending.kind,
              sources: pending.sources,
              destDir: pending.destDir,
            }),
          );
        }
        fileOpUndoPendingBeforeStartRef.current = null;
      }
    }).then((u) => unlisteners.push(u));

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
  }, [dispatch, subscribeFileOpEvents]);

  const runMoveWithUndoTracking = useCallback(
    async (sources: string[], dest: string) => {
      fileOpUndoPendingBeforeStartRef.current = {
        kind: "move",
        sources,
        destDir: dest,
      };
      try {
        await moveFiles(sources, dest);
      } catch (e) {
        fileOpUndoPendingBeforeStartRef.current = null;
        throw e;
      }
    },
    [],
  );

  const runDeleteWithUndoTracking = useCallback(
    async (paths: string[], useTrash: boolean) => {
      if (useTrash) {
        fileOpUndoPendingBeforeStartRef.current = {
          kind: "delete",
          paths,
        };
      }
      try {
        await deleteFiles(paths, useTrash);
      } catch (e) {
        if (useTrash) {
          fileOpUndoPendingBeforeStartRef.current = null;
        }
        throw e;
      }
    },
    [],
  );

  const runCopyWithUndoTracking = useCallback(
    async (sources: string[], dest: string) => {
      fileOpUndoPendingBeforeStartRef.current = {
        kind: "copy",
        sources,
        destDir: dest,
      };
      try {
        await copyFiles(sources, dest);
      } catch (e) {
        fileOpUndoPendingBeforeStartRef.current = null;
        throw e;
      }
    },
    [],
  );

  /** 空闲时依次启动队首任务（与后端单活跃 op 一致）；仅 App 订阅，避免双 FilePane 各跑一遍 */
  useEffect(() => {
    if (!subscribeFileOpEvents) return;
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
          await runDeleteWithUndoTracking(
            next.sources,
            next.useTrash ?? true,
          );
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
    runDeleteWithUndoTracking,
    subscribeFileOpEvents,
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

  const oppositePane = (pane: 0 | 1): 0 | 1 => (pane === 0 ? 1 : 0);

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

  /** G11：plan → extract / append / 归档互拷 / fileOps */
  const dispatchVfsPlan = useCallback(
    async (
      plan: OperationPlanDto,
      sourcePane: 0 | 1,
    ): Promise<"handled" | "fileOps" | "busy"> => {
      switch (plan.kind) {
        case "extractArchive":
          await executeExtractPlan(plan);
          refreshPane(oppositePane(sourcePane));
          return "handled";
        case "appendArchive":
        case "archiveInterCopy":
          await executeVfsOperation(plan);
          refreshPane(oppositePane(sourcePane));
          refreshPane(sourcePane);
          return "handled";
        case "unsupported":
          dispatch(
            setActiveTabVfsError({ paneIndex: sourcePane, message: plan.reason }),
          );
          return "handled";
        case "compress":
          dispatch(
            setActiveTabVfsError({
              paneIndex: sourcePane,
              message: "请使用「压缩」对话框创建新归档",
            }),
          );
          return "handled";
        case "fileOps":
          return "fileOps";
        default:
          return "fileOps";
      }
    },
    [refreshPane, dispatch],
  );

  const runPlannedFileOps = useCallback(
    async (
      plan: Extract<OperationPlanDto, { kind: "fileOps" }>,
      op: "copy" | "move",
      sourcePane: 0 | 1,
    ) => {
      if (isFileOpsBusy(activeOps, conflict)) {
        tryEnqueue({
          kind: op,
          sources: plan.sources,
          destDir: plan.dest,
        });
        return;
      }
      if (op === "copy") {
        await runCopyWithUndoTracking(plan.sources, plan.dest);
      } else {
        await runMoveWithUndoTracking(plan.sources, plan.dest);
      }
    },
    [
      activeOps,
      conflict,
      tryEnqueue,
      runCopyWithUndoTracking,
      runMoveWithUndoTracking,
    ],
  );

  const refreshBothPanes = useCallback(() => {
    refreshPane(0);
    refreshPane(1);
  }, [refreshPane]);

  const doCopy = useCallback(
    async (activePaneIndex: 0 | 1, selectedPaths: string[]) => {
      if (selectedPaths.length === 0) return;
      const dest = activePaneIndex === 0 ? pane1Path : pane0Path;
      if (!dest) return;

      try {
        const plan = await planVfsOperation(selectedPaths, dest, "copy");
        const routed = await dispatchVfsPlan(plan, activePaneIndex);
        if (routed === "handled") return;
        if (plan.kind === "fileOps") {
          await runPlannedFileOps(plan, "copy", activePaneIndex);
        }
      } catch (e) {
        console.error("复制失败:", e);
      }
    },
    [
      activeOps,
      conflict,
      pane0Path,
      pane1Path,
      dispatchVfsPlan,
      runPlannedFileOps,
    ],
  );

  const doMove = useCallback(
    async (activePaneIndex: 0 | 1, selectedPaths: string[]) => {
      if (selectedPaths.length === 0) return;
      const dest = activePaneIndex === 0 ? pane1Path : pane0Path;
      if (!dest) return;

      try {
        const plan = await planVfsOperation(selectedPaths, dest, "move");
        const routed = await dispatchVfsPlan(plan, activePaneIndex);
        if (routed === "handled") return;
        if (plan.kind === "fileOps") {
          await runPlannedFileOps(plan, "move", activePaneIndex);
        }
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
      dispatchVfsPlan,
      runPlannedFileOps,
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
        await runDeleteWithUndoTracking(selectedPaths, useTrash);
      } catch (e) {
        console.error("删除失败:", e);
      }
    },
    [activeOps, conflict, tryEnqueue, runDeleteWithUndoTracking],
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
   * 撤销栈顶：移动逆移动；复制删副本；删除从回收站恢复（RFC-023）。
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
          const result = await waitForFileOpResult(opId);
          if (!result.success) {
            console.error("撤销移动失败:", result.error);
            return;
          }
        }
      } else if (frame.kind === "copy") {
        if (!frame.destPaths.length) return;
        const opId = await deleteFiles(frame.destPaths, true);
        const result = await waitForFileOpResult(opId);
        if (!result.success) {
          console.error("撤销复制失败:", result.error);
          return;
        }
      } else if (frame.kind === "delete") {
        if (!frame.paths.length) return;
        await restoreFromTrash(frame.paths);
      } else {
        return;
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
