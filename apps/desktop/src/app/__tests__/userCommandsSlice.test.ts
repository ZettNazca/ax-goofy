import userCommandsReducer, {
  replaceUserCommands,
  setUserCommands,
} from "../userCommandsSlice";

describe("userCommandsSlice", () => {
  it("setUserCommands 标记 loaded", () => {
    const state = userCommandsReducer(
      undefined,
      setUserCommands([
        { id: "1", name: "ls", command: "ls", sortOrder: 0 },
      ]),
    );
    expect(state.loaded).toBe(true);
    expect(state.commands).toHaveLength(1);
  });

  it("replaceUserCommands 重排 sortOrder", () => {
    let state = userCommandsReducer(undefined, setUserCommands([]));
    state = userCommandsReducer(
      state,
      replaceUserCommands([
        { id: "b", name: "B", command: "echo b", sortOrder: 9 },
        { id: "a", name: "A", command: "echo a", sortOrder: 1 },
      ]),
    );
    expect(state.commands[0].sortOrder).toBe(0);
    expect(state.commands[1].sortOrder).toBe(1);
  });
});
