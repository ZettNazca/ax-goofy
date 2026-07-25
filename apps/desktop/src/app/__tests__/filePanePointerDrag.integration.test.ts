import { copyFiles } from "../../api/file-ops-bridge";
import { writeFilePaneDragData } from "../filePaneDragDrop";
import {
  FILE_PANE_DROP_COMMIT_EVENT,
  type FilePaneDropCommitDetail,
} from "../filePaneDropBridge";
import {
  commitFilePaneDrop,
  ensureFilePaneHtml5DropListeners,
  handleFilePaneDropEvent,
  resetFilePaneDropActionState,
} from "../filePaneDropAction";

jest.mock("../../api/file-ops-bridge", () => ({
  copyFiles: jest.fn().mockResolvedValue("op-1"),
  moveFiles: jest.fn().mockResolvedValue("op-1"),
}));

jest.mock("../../api/archive-bridge", () => ({
  parseVirtualPath: jest.fn(() => ({ isArchive: false })),
}));

jest.mock("../../api/remote-bridge", () => ({
  isRemotePath: jest.fn(() => false),
}));

jest.mock("../store", () => {
  const { configureStore } = jest.requireActual("@reduxjs/toolkit");
  const tabsReducer = jest.requireActual("../tabsSlice").default;
  const testStore = configureStore({ reducer: { tabs: tabsReducer } });
  testStore.dispatch({
    type: "tabs/restoreTabs",
    payload: {
      leftPaneTabs: [
        {
          id: "l",
          path: "/src",
          label: "src",
          entries: [],
          scrollPosition: 0,
          sortColumn: "name",
          sortDirection: "asc",
          selectedItems: [],
          isLocked: false,
        },
      ],
      leftPaneActiveIndex: 0,
      rightPaneTabs: [
        {
          id: "r",
          path: "/dest",
          label: "dest",
          entries: [],
          scrollPosition: 0,
          sortColumn: "name",
          sortDirection: "asc",
          selectedItems: [],
          isLocked: false,
        },
      ],
      rightPaneActiveIndex: 0,
    },
  });
  return { __esModule: true, default: testStore };
});

describe("filePaneDropAction", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetFilePaneDropActionState();
    ensureFilePaneHtml5DropListeners();
    document.body.innerHTML = "";
  });

  it("commitFilePaneDrop dispatches drop commit event", () => {
    const handler = jest.fn();
    window.addEventListener(FILE_PANE_DROP_COMMIT_EVENT, handler);

    commitFilePaneDrop(
      { sourcePaneIndex: 0, paths: ["/src/a.txt"] },
      1,
      false,
    );

    expect(handler).toHaveBeenCalledTimes(1);
    const detail = (handler.mock.calls[0][0] as CustomEvent<FilePaneDropCommitDetail>).detail;
    expect(detail).toEqual({
      paths: ["/src/a.txt"],
      sourcePaneIndex: 0,
      kind: "copy",
    });
    expect(copyFiles).not.toHaveBeenCalled();

    window.removeEventListener(FILE_PANE_DROP_COMMIT_EVENT, handler);
  });

  it("handleFilePaneDropEvent commits from active drag session", () => {
    writeFilePaneDragData(
      {
        types: [],
        setData: () => {},
        getData: () => "",
      } as unknown as DataTransfer,
      { sourcePaneIndex: 0, paths: ["/src/a.txt"] },
    );

    const event = {
      dataTransfer: { getData: () => "", types: [] } as unknown as DataTransfer,
      shiftKey: false,
      preventDefault: jest.fn(),
      stopPropagation: jest.fn(),
    };

    expect(handleFilePaneDropEvent(1, event)).toBe(true);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it("second drop works after first (dropHandled reset on dragstart)", () => {
    const makeEvent = () => ({
      dataTransfer: { getData: () => "", types: [] } as unknown as DataTransfer,
      shiftKey: false,
      preventDefault: jest.fn(),
      stopPropagation: jest.fn(),
    });

    writeFilePaneDragData(
      {
        types: [],
        setData: () => {},
        getData: () => "",
      } as unknown as DataTransfer,
      { sourcePaneIndex: 0, paths: ["/src/a.txt"] },
    );
    expect(handleFilePaneDropEvent(1, makeEvent())).toBe(true);

    window.dispatchEvent(new Event("dragstart", { bubbles: true }));

    writeFilePaneDragData(
      {
        types: [],
        setData: () => {},
        getData: () => "",
      } as unknown as DataTransfer,
      { sourcePaneIndex: 0, paths: ["/src/a.txt"] },
    );
    expect(handleFilePaneDropEvent(1, makeEvent())).toBe(true);
  });
});
