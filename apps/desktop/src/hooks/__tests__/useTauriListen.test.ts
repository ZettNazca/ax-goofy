import { installTauriListener } from "../useTauriListen";

describe("useTauriListen", () => {
  it("installTauriListener ignores stale subscribe after cancel", async () => {
    let active = 0;

    const subscribe = jest.fn(async () => {
      active += 1;
      return () => {
        active -= 1;
      };
    });

    const cleanup1 = installTauriListener(subscribe, () => {});
    cleanup1();
    await Promise.resolve();
    expect(active).toBe(0);

    const cleanup2 = installTauriListener(subscribe, () => {});
    await Promise.resolve();
    expect(active).toBe(1);

    cleanup2();
    expect(active).toBe(0);
  });

  it("REGRESSION: cleanup before listen resolve still unregisters (F7/F8 menu-action)", async () => {
    const listeners = new Set<(payload: string) => void>();
    let pendingResolve: ((fn: () => void) => void) | null = null;

    const subscribe = jest.fn(
      (handler: (payload: string) => void) =>
        new Promise<() => void>((resolve) => {
          listeners.add(handler);
          pendingResolve = () => {
            resolve(() => {
              listeners.delete(handler);
            });
          };
        }),
    );

    const handler = jest.fn();
    const cleanup = installTauriListener(subscribe, handler);
    cleanup();

    expect(pendingResolve).not.toBeNull();
    pendingResolve!(() => {});
    await Promise.resolve();

    listeners.forEach((h) => h("create-dir"));
    expect(handler).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
  });

  it("installTauriListener delivers events after async resolve", async () => {
    const listeners = new Set<(payload: string) => void>();

    const subscribe = async (handler: (payload: string) => void) => {
      listeners.add(handler);
      return () => listeners.delete(handler);
    };

    const handler = jest.fn();
    installTauriListener(subscribe, handler);
    await Promise.resolve();

    listeners.forEach((h) => h("delete"));
    expect(handler).toHaveBeenCalledWith("delete");
  });
});
