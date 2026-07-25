/**
 * F7/F8 回归：Tauri menu-action → applyMenuAction → triggerFilePaneCommand → 窗格 handler
 * 纯 Jest 模拟 listen 异步；不依赖 Tauri 壳。
 */
import { renderHook } from "@testing-library/react";
import { applyMenuAction, MENU_ACTION } from "../menuActions";
import { triggerFilePaneCommand } from "../filePaneCommandBridge";
import { useFilePaneCommands } from "../../hooks/useFilePaneCommands";
import { installTauriListener } from "../../hooks/useTauriListen";

function createMenuActionSubscribe() {
  const listeners = new Set<(action: string) => void>();

  const subscribe = async (handler: (action: string) => void) => {
    const wrapped = (action: string) => handler(action);
    listeners.add(wrapped);
    return () => listeners.delete(wrapped);
  };

  const emit = (action: string) => {
    listeners.forEach((listener) => listener(action));
  };

  return { subscribe, emit, listeners };
}

function createAppMenuHandler(focusedPaneIndex: 0 | 1) {
  return (action: string) => {
    applyMenuAction(action, focusedPaneIndex, {
      onNewTab: jest.fn(),
      onOpen: jest.fn(),
      onSave: jest.fn(),
      onReload: jest.fn(),
      onToggleFullscreen: jest.fn(),
      onOpenSettings: jest.fn(),
      onRemoteConnect: jest.fn(),
      onCreateDir: (pane) => triggerFilePaneCommand(pane, "create-dir"),
      onDelete: (pane, useTrash) =>
        triggerFilePaneCommand(pane, "delete", { useTrash }),
    });
  };
}

describe("menu-action integration (F7/F8)", () => {
  it("full chain: menu-action create-dir opens pane create handler", async () => {
    const onCreateDir = jest.fn();
    const onDelete = jest.fn();

    renderHook(() =>
      useFilePaneCommands({
        paneIndex: 0,
        onCreateDir,
        onDelete,
      }),
    );

    const bus = createMenuActionSubscribe();
    installTauriListener(bus.subscribe, createAppMenuHandler(0));
    await Promise.resolve();

    bus.emit(MENU_ACTION.CREATE_DIR);
    expect(onCreateDir).toHaveBeenCalledTimes(1);

    bus.emit(MENU_ACTION.DELETE);
    expect(onDelete).toHaveBeenCalledWith(true);
  });

  it("REGRESSION: stale async unlisten does not kill active menu-action listener", async () => {
    const bus = createMenuActionSubscribe();
    let resolveOldListen: ((unlisten: () => void) => void) | null = null;

    const delayedSubscribe = async (handler: (action: string) => void) =>
      new Promise<() => void>((resolve) => {
        const wrapped = (action: string) => handler(action);
        bus.listeners.add(wrapped);
        resolveOldListen = () =>
          resolve(() => {
            bus.listeners.delete(wrapped);
          });
      });

    const staleHandler = jest.fn();
    const cleanupOld = installTauriListener(delayedSubscribe, staleHandler);
    cleanupOld();

    const activeHandler = jest.fn();
    installTauriListener(bus.subscribe, activeHandler);
    await Promise.resolve();

    resolveOldListen!(() => {});
    await Promise.resolve();

    bus.emit("create-dir");
    expect(staleHandler).not.toHaveBeenCalled();
    expect(activeHandler).toHaveBeenCalledWith("create-dir");
  });
});
