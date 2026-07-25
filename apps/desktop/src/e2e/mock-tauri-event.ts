import type { UnlistenFn } from "@tauri-apps/api/event";

type MenuActionListener = (payload: string) => void;

const menuActionListeners = new Set<MenuActionListener>();

/** E2E：模拟 Tauri emit menu-action */
export function e2eEmitMenuAction(action: string): void {
  menuActionListeners.forEach((listener) => listener(action));
}

if (import.meta.env.VITE_E2E_MOCK === "true") {
  (window as unknown as { __e2eEmitMenuAction?: (a: string) => void }).__e2eEmitMenuAction =
    e2eEmitMenuAction;
}

export async function listen<T>(
  event: string,
  handler: (event: { payload: T }) => void
): Promise<UnlistenFn> {
  if (event === "menu-action") {
    const listener = (payload: string) => handler({ payload: payload as T });
    menuActionListeners.add(listener);
    return () => {
      menuActionListeners.delete(listener);
    };
  }

  return () => {};
}
