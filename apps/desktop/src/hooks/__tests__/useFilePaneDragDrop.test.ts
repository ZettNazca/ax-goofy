import { renderHook, act } from "@testing-library/react";
import {
  clearActiveFilePaneDragSession,
  getActiveFilePaneDragPayload,
  writeFilePaneDragData,
} from "../../app/filePaneDragDrop";
import { FILE_PANE_DROP_COMMIT_EVENT } from "../../app/filePaneDropBridge";
import { resetFilePaneDropActionState, ensureFilePaneHtml5DropListeners } from "../../app/filePaneDropAction";
import { useFilePaneDragDrop } from "../useFilePaneDragDrop";

jest.mock("../../api/archive-bridge", () => ({
  parseVirtualPath: jest.fn(() => ({ isArchive: false })),
}));

jest.mock("../../api/remote-bridge", () => ({
  isRemotePath: jest.fn(() => false),
}));

jest.mock("../../app/store", () => {
  const { configureStore } = jest.requireActual("@reduxjs/toolkit");
  const tabsReducer = jest.requireActual("../../app/tabsSlice").default;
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

describe("useFilePaneDragDrop", () => {
  const getSelectedPaths = jest.fn((idx?: number) =>
    idx != null ? [`/tmp/file-${idx}.txt`] : [],
  );

  beforeEach(() => {
    jest.clearAllMocks();
    resetFilePaneDropActionState();
    clearActiveFilePaneDragSession();
  });

  function renderDragDrop(
    overrides: Partial<Parameters<typeof useFilePaneDragDrop>[0]> = {},
  ) {
    return renderHook(() =>
      useFilePaneDragDrop({
        paneIndex: 0,
        dragDropEnabled: true,
        getSelectedPaths,
        ...overrides,
      }),
    );
  }

  it("handleRowDragStart writes payload when enabled", () => {
    const { result } = renderDragDrop();
    const preventDefault = jest.fn();
    const dataTransfer = {
      types: [] as string[],
      effectAllowed: "",
      setData: jest.fn(),
      getData: () => "",
    };

    act(() => {
      result.current.handleRowDragStart(2, {
        preventDefault,
        dataTransfer,
      } as unknown as React.DragEvent);
    });

    expect(preventDefault).not.toHaveBeenCalled();
    expect(getSelectedPaths).toHaveBeenCalledWith(2);
    expect(getActiveFilePaneDragPayload()).toEqual({
      sourcePaneIndex: 0,
      paths: ["/tmp/file-2.txt"],
    });
  });

  it("handleRowDragStart prevented when dragDropEnabled false", () => {
    const { result } = renderDragDrop({ dragDropEnabled: false });
    const preventDefault = jest.fn();

    act(() => {
      result.current.handleRowDragStart(0, {
        preventDefault,
        dataTransfer: { setData: jest.fn() },
      } as unknown as React.DragEvent);
    });

    expect(preventDefault).toHaveBeenCalled();
    expect(getActiveFilePaneDragPayload()).toBeNull();
  });

  it("handleRowDragStart prevented when no paths", () => {
    const { result } = renderDragDrop({
      getSelectedPaths: () => [],
    });
    const preventDefault = jest.fn();

    act(() => {
      result.current.handleRowDragStart(0, {
        preventDefault,
        dataTransfer: { setData: jest.fn() },
      } as unknown as React.DragEvent);
    });

    expect(preventDefault).toHaveBeenCalled();
  });

  it("handleDrop dispatches commit event on target pane", async () => {
    const handler = jest.fn();
    window.addEventListener(FILE_PANE_DROP_COMMIT_EVENT, handler);

    const { result } = renderDragDrop({ paneIndex: 1 });
    writeFilePaneDragData(
      {
        types: [],
        setData: () => {},
        getData: () => "",
      } as unknown as DataTransfer,
      { sourcePaneIndex: 0, paths: ["/src/a.txt"] },
    );

    const dropEvent = {
      dataTransfer: { getData: () => "", types: [] },
      shiftKey: false,
      preventDefault: jest.fn(),
      stopPropagation: jest.fn(),
    };

    act(() => {
      result.current.handleDrop(dropEvent as unknown as React.DragEvent);
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(
      (handler.mock.calls[0][0] as CustomEvent).detail,
    ).toMatchObject({
      sourcePaneIndex: 0,
      paths: ["/src/a.txt"],
      kind: "copy",
    });

    window.removeEventListener(FILE_PANE_DROP_COMMIT_EVENT, handler);
  });

  it("handleRowDragStart works when shiftKey true (drag always starts)", () => {
    const { result } = renderDragDrop();
    const preventDefault = jest.fn();

    act(() => {
      result.current.handleRowDragStart(0, {
        preventDefault,
        shiftKey: true,
        dataTransfer: {
          types: [],
          effectAllowed: "",
          setData: jest.fn(),
          getData: () => "",
        },
      } as unknown as React.DragEvent);
    });

    expect(preventDefault).not.toHaveBeenCalled();
    expect(getActiveFilePaneDragPayload()).not.toBeNull();
  });

  it("handleDrop dispatches move commit when shift at drop", async () => {
    const handler = jest.fn();
    window.addEventListener(FILE_PANE_DROP_COMMIT_EVENT, handler);

    ensureFilePaneHtml5DropListeners();
    const { result } = renderDragDrop({ paneIndex: 1 });
    writeFilePaneDragData(
      {
        types: [],
        setData: () => {},
        getData: () => "",
      } as unknown as DataTransfer,
      { sourcePaneIndex: 0, paths: ["/src/a.txt"] },
    );
    window.dispatchEvent(
      new MouseEvent("mouseup", { shiftKey: true, bubbles: true }),
    );

    await act(async () => {
      result.current.handleDrop({
        dataTransfer: { getData: () => "", types: [] },
        shiftKey: false,
        getModifierState: () => false,
        preventDefault: jest.fn(),
        stopPropagation: jest.fn(),
        nativeEvent: { shiftKey: false, getModifierState: () => false },
      } as unknown as React.DragEvent);
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(
      (handler.mock.calls[0][0] as CustomEvent).detail,
    ).toMatchObject({ kind: "move" });

    window.removeEventListener(FILE_PANE_DROP_COMMIT_EVENT, handler);
  });

  it("handleDragOver preventDefault when session active", () => {
    const { result } = renderDragDrop();
    act(() => {
      result.current.handleRowDragStart(0, {
        preventDefault: jest.fn(),
        dataTransfer: {
          types: [],
          effectAllowed: "",
          setData: jest.fn(),
          getData: () => "",
        },
      } as unknown as React.DragEvent);
    });

    const preventDefault = jest.fn();
    act(() => {
      result.current.handleDragOver({
        preventDefault,
        dataTransfer: { dropEffect: "" },
        nativeEvent: { getModifierState: () => false },
      } as unknown as React.DragEvent);
    });

    expect(preventDefault).toHaveBeenCalled();
  });
});
