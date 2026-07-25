import fileOpsReducer, {
  startOperation,
  updateProgress,
  setConflict,
  clearConflict,
  completeOperation,
  cancelOperation,
  enqueuePendingOp,
  dequeueFirstPending,
  removePendingOp,
  requeuePendingAtFront,
  registerFileOpUndoMeta,
  popFileOpUndo,
} from "../fileOpsSlice";
import type { PendingQueuedOp } from "../fileOpsSlice";

describe("fileOpsSlice", () => {
  const opId = "test-op-1";

  it("startOperation 注册活跃操作", () => {
    const state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    expect(state.activeOperations[opId]).toBeDefined();
    expect(state.activeOperations[opId].type).toBe("copy");
    expect(state.activeOperations[opId].status).toBe("running");
    expect(state.activeOperations[opId].progress.opId).toBe(opId);
  });

  it("重复 startOperation 同 id 不覆盖已有进度（多处订阅 file-op-started 时）", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    state = fileOpsReducer(
      state,
      updateProgress({
        opId,
        currentFile: "/tmp/x",
        bytesDone: 50,
        bytesTotal: 100,
        filesDone: 1,
        filesTotal: 2,
        speedBps: 10,
        etaSeconds: 5,
      }),
    );
    state = fileOpsReducer(state, startOperation({ id: opId, type: "copy" }));
    expect(state.activeOperations[opId].progress.bytesDone).toBe(50);
    expect(state.activeOperations[opId].progress.filesTotal).toBe(2);
  });

  it("updateProgress 更新进度", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "move" }));
    state = fileOpsReducer(
      state,
      updateProgress({
        opId,
        currentFile: "/tmp/a.txt",
        bytesDone: 100,
        bytesTotal: 200,
        filesDone: 1,
        filesTotal: 3,
        speedBps: 50,
        etaSeconds: 2,
      })
    );
    expect(state.activeOperations[opId].progress.currentFile).toBe("/tmp/a.txt");
    expect(state.activeOperations[opId].progress.bytesDone).toBe(100);
  });

  it("setConflict 暂停操作并记录冲突", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    const conflict = {
      opId,
      sourcePath: "/a/x",
      destPath: "/b/x",
      sourceSize: 1,
      destSize: 2,
      sourceMtime: 0,
      destMtime: 0,
    };
    state = fileOpsReducer(state, setConflict(conflict));
    expect(state.conflictPending).toEqual(conflict);
    expect(state.activeOperations[opId].status).toBe("paused");
  });

  it("clearConflict 恢复运行并清空冲突", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    state = fileOpsReducer(
      state,
      setConflict({
        opId,
        sourcePath: "/a",
        destPath: "/b",
        sourceSize: 0,
        destSize: 0,
        sourceMtime: 0,
        destMtime: 0,
      })
    );
    state = fileOpsReducer(state, clearConflict());
    expect(state.conflictPending).toBeNull();
    expect(state.activeOperations[opId].status).toBe("running");
  });

  it("completeOperation 移入历史并删除活跃项", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "delete" }));
    state = fileOpsReducer(
      state,
      completeOperation({
        opId,
        success: true,
        filesProcessed: 5,
      })
    );
    expect(state.activeOperations[opId]).toBeUndefined();
    expect(state.history[0].id).toBe(opId);
    expect(state.history[0].filesProcessed).toBe(5);
    expect(state.history[0].type).toBe("delete");
  });

  it("cancelOperation 删除活跃操作", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    state = fileOpsReducer(state, cancelOperation(opId));
    expect(state.activeOperations[opId]).toBeUndefined();
  });

  const sampleQueued = (id: string): PendingQueuedOp => ({
    queueId: id,
    kind: "copy",
    sources: ["/tmp/a.txt"],
    destDir: "/tmp/dest",
  });

  it("enqueuePendingOp / dequeueFirstPending 维护等待队列", () => {
    let state = fileOpsReducer(undefined, enqueuePendingOp(sampleQueued("q1")));
    state = fileOpsReducer(state, enqueuePendingOp(sampleQueued("q2")));
    expect(state.pendingQueue).toHaveLength(2);
    state = fileOpsReducer(state, dequeueFirstPending());
    expect(state.pendingQueue).toHaveLength(1);
    expect(state.pendingQueue[0].queueId).toBe("q2");
  });

  it("removePendingOp 按 queueId 移除排队项", () => {
    let state = fileOpsReducer(undefined, enqueuePendingOp(sampleQueued("q1")));
    state = fileOpsReducer(state, enqueuePendingOp(sampleQueued("q2")));
    state = fileOpsReducer(state, removePendingOp("q1"));
    expect(state.pendingQueue).toHaveLength(1);
    expect(state.pendingQueue[0].queueId).toBe("q2");
  });

  it("requeuePendingAtFront 将项插回队首", () => {
    let state = fileOpsReducer(undefined, enqueuePendingOp(sampleQueued("q2")));
    const q1 = sampleQueued("q1");
    state = fileOpsReducer(state, requeuePendingAtFront(q1));
    expect(state.pendingQueue[0].queueId).toBe("q1");
    expect(state.pendingQueue[1].queueId).toBe("q2");
  });

  it("registerFileOpUndoMeta(move) + 成功完成 入撤销栈", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "move" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "move",
        sources: ["/src/a.txt"],
        destDir: "/dst",
      }),
    );
    state = fileOpsReducer(
      state,
      completeOperation({ opId, success: true, filesProcessed: 1 }),
    );
    expect(state.fileOpUndoStack).toHaveLength(1);
    expect(state.fileOpUndoStack[0]).toEqual({
      kind: "move",
      pairs: [{ from: "/src/a.txt", to: "/dst/a.txt" }],
    });
  });

  it("registerFileOpUndoMeta(copy) + 成功完成 入撤销栈", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "copy",
        sources: ["/src/b.txt"],
        destDir: "/out",
      }),
    );
    state = fileOpsReducer(
      state,
      completeOperation({ opId, success: true, filesProcessed: 1 }),
    );
    expect(state.fileOpUndoStack).toHaveLength(1);
    expect(state.fileOpUndoStack[0]).toEqual({
      kind: "copy",
      destPaths: ["/out/b.txt"],
    });
  });

  it("registerFileOpUndoMeta(copy) + transfers 覆盖 autorename 路径", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "copy",
        sources: ["/src/b.txt"],
        destDir: "/out",
      }),
    );
    state = fileOpsReducer(
      state,
      completeOperation({
        opId,
        success: true,
        filesProcessed: 1,
        transfers: [{ from: "/src/b.txt", to: "/out/b (1).txt" }],
      }),
    );
    expect(state.fileOpUndoStack[0]).toEqual({
      kind: "copy",
      destPaths: ["/out/b (1).txt"],
    });
  });

  it("move 失败完成 不入撤销栈", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "move" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "move",
        sources: ["/a"],
        destDir: "/b",
      }),
    );
    state = fileOpsReducer(
      state,
      completeOperation({
        opId,
        success: false,
        filesProcessed: 0,
        error: "fail",
      }),
    );
    expect(state.fileOpUndoStack).toHaveLength(0);
  });

  it("copy 元数据在 move 完成时 不入栈", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "move" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "copy",
        sources: ["/a"],
        destDir: "/b",
      }),
    );
    state = fileOpsReducer(
      state,
      completeOperation({ opId, success: true, filesProcessed: 1 }),
    );
    expect(state.fileOpUndoStack).toHaveLength(0);
  });

  it("cancelOperation 清除待完成的撤销元数据", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "move" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "move",
        sources: ["/a"],
        destDir: "/b",
      }),
    );
    state = fileOpsReducer(state, cancelOperation(opId));
    expect(state.pendingUndoByOpId[opId]).toBeUndefined();
  });

  it("registerFileOpUndoMeta(delete) + 成功完成 入撤销栈", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "delete" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "delete",
        paths: ["/tmp/gone.txt"],
      }),
    );
    state = fileOpsReducer(
      state,
      completeOperation({ opId, success: true, filesProcessed: 1 }),
    );
    expect(state.fileOpUndoStack[0]).toEqual({
      kind: "delete",
      paths: ["/tmp/gone.txt"],
    });
  });

  it("popFileOpUndo 移除栈顶", () => {
    let state = fileOpsReducer(undefined, startOperation({ id: opId, type: "move" }));
    state = fileOpsReducer(
      state,
      registerFileOpUndoMeta({
        opId,
        kind: "move",
        sources: ["/a"],
        destDir: "/b",
      }),
    );
    state = fileOpsReducer(
      state,
      completeOperation({ opId, success: true, filesProcessed: 1 }),
    );
    state = fileOpsReducer(state, popFileOpUndo());
    expect(state.fileOpUndoStack).toHaveLength(0);
  });
});
