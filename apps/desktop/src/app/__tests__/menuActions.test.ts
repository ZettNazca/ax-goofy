import {
  applyMenuAction,
  EMITTED_MENU_ACTIONS,
  isEmittedMenuAction,
  MENU_ACTION,
} from "../menuActions";

describe("menuActions", () => {
  const handlers = {
    onNewTab: jest.fn(),
    onOpen: jest.fn(),
    onSave: jest.fn(),
    onReload: jest.fn(),
    onToggleFullscreen: jest.fn(),
    onOpenSettings: jest.fn(),
    onRemoteConnect: jest.fn(),
    onCreateDir: jest.fn(),
    onDelete: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists every emitted menu id", () => {
    expect(EMITTED_MENU_ACTIONS).toHaveLength(10);
    expect(isEmittedMenuAction("create-dir")).toBe(true);
    expect(isEmittedMenuAction("bogus")).toBe(false);
  });

  it.each(EMITTED_MENU_ACTIONS)("handles %s", (action) => {
    expect(applyMenuAction(action, 1, handlers)).toBe(true);
  });

  it("routes file ops to focused pane", () => {
    applyMenuAction(MENU_ACTION.CREATE_DIR, 0, handlers);
    expect(handlers.onCreateDir).toHaveBeenCalledWith(0);

    applyMenuAction(MENU_ACTION.DELETE, 1, handlers);
    expect(handlers.onDelete).toHaveBeenCalledWith(1, true);

    applyMenuAction(MENU_ACTION.DELETE_PERMANENT, 1, handlers);
    expect(handlers.onDelete).toHaveBeenCalledWith(1, false);
  });

  it("returns false for unknown action", () => {
    expect(applyMenuAction("quit", 0, handlers)).toBe(false);
  });
});
