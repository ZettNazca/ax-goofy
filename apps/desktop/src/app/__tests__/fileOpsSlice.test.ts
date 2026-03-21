import fileOpsReducer, {
  startOperation,
  updateProgress,
  setConflict,
  clearConflict,
  completeOperation,
  cancelOperation,
} from "../fileOpsSlice";

describe("fileOpsSlice", () => {
  const opId = "test-op-1";

  it("startOperation 注册活跃操作", () => {
    const state = fileOpsReducer(undefined, startOperation({ id: opId, type: "copy" }));
    expect(state.activeOperations[opId]).toBeDefined();
    expect(state.activeOperations[opId].type).toBe("copy");
    expect(state.activeOperations[opId].status).toBe("running");
    expect(state.activeOperations[opId].progress.opId).toBe(opId);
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
});
