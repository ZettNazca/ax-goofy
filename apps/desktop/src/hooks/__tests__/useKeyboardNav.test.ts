import React from "react";
import { renderHook, act } from "@testing-library/react";
import { useKeyboardNav } from "../../hooks/useKeyboardNav";
import type { FileEntry } from "../../api/tauri-bridge";

const mockDispatch = jest.fn();

jest.mock("../../app/hooks", () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (selector: (state: { tabs: { focusedPaneIndex: 0 | 1 } }) => unknown) =>
    selector({ tabs: { focusedPaneIndex: 0 } }),
}));

const ENTRIES: FileEntry[] = [
  { name: "file.txt", isDirectory: false, size: 10 },
];

function makeKeyEvent(
  key: string,
  opts: { shiftKey?: boolean } = {}
): React.KeyboardEvent {
  return {
    key,
    shiftKey: opts.shiftKey ?? false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    preventDefault: jest.fn(),
    target: { tagName: "DIV", isContentEditable: false } as HTMLElement,
    nativeEvent: { isComposing: false },
  } as unknown as React.KeyboardEvent;
}

describe("useKeyboardNav file operation keys", () => {
  const onCopy = jest.fn();
  const onMove = jest.fn();
  const onDelete = jest.fn();
  const onCreateDir = jest.fn();
  const onSelectionChange = jest.fn();
  const onNavigateToDir = jest.fn();
  const onNavigateToParent = jest.fn();
  const onStartRename = jest.fn();
  const containerRef = { current: document.createElement("div") };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function renderNav() {
    return renderHook(() =>
      useKeyboardNav({
        paneIndex: 0,
        entries: ENTRIES,
        currentPath: "/tmp",
        selectedRowKeys: [],
        onSelectionChange,
        onNavigateToDir,
        onNavigateToParent,
        renamingIndex: null,
        onStartRename,
        onCopy,
        onMove,
        onDelete,
        onCreateDir,
        containerRef,
      })
    );
  }

  it("F5 triggers onCopy", () => {
    const { result } = renderNav();
    act(() => {
      result.current.handleKeyDown(makeKeyEvent("F5"));
    });
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it("F6 triggers onMove", () => {
    const { result } = renderNav();
    act(() => {
      result.current.handleKeyDown(makeKeyEvent("F6"));
    });
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it("F7 triggers onCreateDir", () => {
    const { result } = renderNav();
    act(() => {
      result.current.handleKeyDown(makeKeyEvent("F7"));
    });
    expect(onCreateDir).toHaveBeenCalledTimes(1);
  });

  it("F8 triggers onDelete with useTrash=true", () => {
    const { result } = renderNav();
    act(() => {
      result.current.handleKeyDown(makeKeyEvent("F8"));
    });
    expect(onDelete).toHaveBeenCalledWith(true);
  });

  it("Shift+F8 triggers onDelete with useTrash=false (permanent)", () => {
    const { result } = renderNav();
    act(() => {
      result.current.handleKeyDown(makeKeyEvent("F8", { shiftKey: true }));
    });
    expect(onDelete).toHaveBeenCalledWith(false);
  });

  it("Delete key triggers trash preference", () => {
    const { result } = renderNav();
    act(() => {
      result.current.handleKeyDown(makeKeyEvent("Delete"));
    });
    expect(onDelete).toHaveBeenCalledWith(true);
  });

  it("window keydown triggers F7 when pane is focused", () => {
    renderNav();
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "F7", bubbles: true })
      );
    });
    expect(onCreateDir).toHaveBeenCalledTimes(1);
  });
});
