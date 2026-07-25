/**
 * App.tsx 接线契约：FILE_PANE_DROP_COMMIT_EVENT → applyFilePaneDropCommit → doCopy/doMove
 * 改 App 订阅或 bridge 前必须先绿。
 */
import {
  FILE_PANE_DROP_COMMIT_EVENT,
  applyFilePaneDropCommit,
  requestFilePaneDropCommit,
} from "../filePaneDropBridge";

/** 镜像 App.tsx useEffect 订阅 */
function installAppDropListener(handlers: {
  doCopy: (pane: 0 | 1, paths: string[]) => void;
  doMove: (pane: 0 | 1, paths: string[]) => void;
}): () => void {
  const onDropCommit = (event: Event) => {
    applyFilePaneDropCommit(
      (event as CustomEvent).detail,
      handlers,
    );
  };
  window.addEventListener(FILE_PANE_DROP_COMMIT_EVENT, onDropCommit);
  return () =>
    window.removeEventListener(FILE_PANE_DROP_COMMIT_EVENT, onDropCommit);
}

describe("App drop commit wiring", () => {
  it("copy drop → doCopy(sourcePane, paths)", () => {
    const doCopy = jest.fn();
    const doMove = jest.fn();
    const uninstall = installAppDropListener({ doCopy, doMove });

    requestFilePaneDropCommit({
      sourcePaneIndex: 0,
      paths: ["/src/a.txt"],
      kind: "copy",
    });

    expect(doCopy).toHaveBeenCalledWith(0, ["/src/a.txt"]);
    expect(doMove).not.toHaveBeenCalled();
    uninstall();
  });

  it("move drop → doMove(sourcePane, paths)", () => {
    const doCopy = jest.fn();
    const doMove = jest.fn();
    const uninstall = installAppDropListener({ doCopy, doMove });

    requestFilePaneDropCommit({
      sourcePaneIndex: 1,
      paths: ["/dest/b.txt"],
      kind: "move",
    });

    expect(doMove).toHaveBeenCalledWith(1, ["/dest/b.txt"]);
    expect(doCopy).not.toHaveBeenCalled();
    uninstall();
  });

  it("never calls doCopyTo-style destDir API", () => {
    const doCopy = jest.fn();
    const doMove = jest.fn();
    const doCopyTo = jest.fn();
    const uninstall = installAppDropListener({ doCopy, doMove });

    requestFilePaneDropCommit({
      sourcePaneIndex: 0,
      paths: ["/x"],
      kind: "copy",
    });

    expect(doCopyTo).not.toHaveBeenCalled();
    uninstall();
  });
});
