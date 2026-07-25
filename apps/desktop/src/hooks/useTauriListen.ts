import { useEffect, useRef } from "react";

/**
 * 安全订阅 Tauri 事件：避免 React StrictMode / 依赖变更时
 * 「旧 unlisten 晚到 → 卸掉新 listener」导致 F7/F8 等菜单动作失效。
 */
export function installTauriListener<T>(
  subscribe: (handler: (payload: T) => void) => Promise<() => void>,
  handler: (payload: T) => void,
): () => void {
  let cancelled = false;
  let unlisten: (() => void) | undefined;

  const subscribePromise = subscribe((payload) => {
    if (!cancelled) handler(payload);
  });

  void subscribePromise.then((fn) => {
    if (cancelled) {
      fn();
      return;
    }
    unlisten = fn;
  });

  return () => {
    cancelled = true;
    unlisten?.();
  };
}

/** 稳定订阅：handler 用 ref 保持最新，effect 只挂载一次 */
export function useTauriListen<T>(
  subscribe: (handler: (payload: T) => void) => Promise<() => void>,
  handler: (payload: T) => void,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(
    () => installTauriListener(subscribe, (payload) => handlerRef.current(payload)),
    [subscribe],
  );
}
