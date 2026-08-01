import {
  executeVfsOperation,
  getVfsCapsSync,
  listVfs,
  parentDisplayPath,
  planVfsOperation,
} from "../../api/vfs-bridge";

jest.mock("@tauri-apps/api/core", () => ({
  invoke: jest.fn(),
}));

const { invoke } = jest.requireMock("@tauri-apps/api/core");

describe("vfs-bridge", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("listVfs invokes list_vfs with path", async () => {
    invoke.mockResolvedValue([]);
    await listVfs("/tmp");
    expect(invoke).toHaveBeenCalledWith("list_vfs", { path: "/tmp" });
  });

  it("planVfsOperation forwards op to plan_vfs_operation", async () => {
    invoke.mockResolvedValue({ kind: "unsupported", reason: "x" });
    await planVfsOperation(["/a"], "/b", "copy");
    expect(invoke).toHaveBeenCalledWith("plan_vfs_operation", {
      sources: ["/a"],
      dest: "/b",
      op: "copy",
    });
  });

  it("executeVfsOperation forwards plan to execute_vfs_operation", async () => {
    invoke.mockResolvedValue(undefined);
    await executeVfsOperation({
      kind: "appendArchive",
      sources: ["/a.txt"],
      destArchive: "/b.zip",
      format: "zip",
    });
    expect(invoke).toHaveBeenCalledWith("execute_vfs_operation", {
      plan: {
        kind: "appendArchive",
        sources: ["/a.txt"],
        destArchive: "/b.zip",
        format: "zip",
      },
    });
  });

  it("parentDisplayPath strips archive inner segment", () => {
    expect(parentDisplayPath("/tmp/a.zip/docs/readme.txt")).toBe(
      "/tmp/a.zip/docs",
    );
    expect(parentDisplayPath("/tmp/a.zip/docs")).toBe("/tmp/a.zip");
  });

  it("archive inner caps disable drag", () => {
    const caps = getVfsCapsSync("/tmp/a.zip/inner");
    expect(caps.dragSource).toBe(false);
    expect(caps.dragTarget).toBe(false);
    expect(caps.extractToLocal).toBe(true);
  });
});
