/** 与 src-tauri menu id 一一对应 */
export const MENU_ACTION = {
  NEW_TAB: "new-tab",
  OPEN: "open",
  SAVE: "save",
  CREATE_DIR: "create-dir",
  DELETE: "delete",
  DELETE_PERMANENT: "delete-permanent",
  RELOAD: "reload",
  TOGGLE_FULLSCREEN: "toggle-fullscreen",
  OPEN_SETTINGS: "open-settings",
  REMOTE_CONNECT: "remote-connect",
} as const;

export type MenuActionId = (typeof MENU_ACTION)[keyof typeof MENU_ACTION];

export const EMITTED_MENU_ACTIONS: readonly MenuActionId[] = [
  MENU_ACTION.NEW_TAB,
  MENU_ACTION.OPEN,
  MENU_ACTION.SAVE,
  MENU_ACTION.CREATE_DIR,
  MENU_ACTION.DELETE,
  MENU_ACTION.DELETE_PERMANENT,
  MENU_ACTION.RELOAD,
  MENU_ACTION.TOGGLE_FULLSCREEN,
  MENU_ACTION.OPEN_SETTINGS,
  MENU_ACTION.REMOTE_CONNECT,
] as const;

export function isEmittedMenuAction(action: string): action is MenuActionId {
  return (EMITTED_MENU_ACTIONS as readonly string[]).includes(action);
}

export interface MenuActionHandlers {
  onNewTab: () => void;
  onOpen: () => void;
  onSave: () => void;
  onReload: () => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onRemoteConnect: () => void;
  onCreateDir: (paneIndex: 0 | 1) => void;
  onDelete: (paneIndex: 0 | 1, useTrash: boolean) => void;
}

/** 处理 Tauri menu-action / 全局快捷键事件；未知 id 返回 false */
export function applyMenuAction(
  action: string,
  focusedPaneIndex: 0 | 1,
  handlers: MenuActionHandlers
): boolean {
  switch (action) {
    case MENU_ACTION.NEW_TAB:
      handlers.onNewTab();
      return true;
    case MENU_ACTION.OPEN:
      handlers.onOpen();
      return true;
    case MENU_ACTION.SAVE:
      handlers.onSave();
      return true;
    case MENU_ACTION.RELOAD:
      handlers.onReload();
      return true;
    case MENU_ACTION.TOGGLE_FULLSCREEN:
      handlers.onToggleFullscreen();
      return true;
    case MENU_ACTION.OPEN_SETTINGS:
      handlers.onOpenSettings();
      return true;
    case MENU_ACTION.REMOTE_CONNECT:
      handlers.onRemoteConnect();
      return true;
    case MENU_ACTION.CREATE_DIR:
      handlers.onCreateDir(focusedPaneIndex);
      return true;
    case MENU_ACTION.DELETE:
      handlers.onDelete(focusedPaneIndex, true);
      return true;
    case MENU_ACTION.DELETE_PERMANENT:
      handlers.onDelete(focusedPaneIndex, false);
      return true;
    default:
      return false;
  }
}
