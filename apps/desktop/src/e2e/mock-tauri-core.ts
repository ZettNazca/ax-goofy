import { e2eInvoke } from "./tauriInvokeMock";

/** E2E mock：Tauri Resource 句柄（updater 等插件依赖） */
export class Resource {
  rid: number;

  constructor(rid: number) {
    this.rid = rid;
  }

  async close(): Promise<void> {}
}

/** E2E mock：global-shortcut 插件依赖 Channel */
export class Channel<T = unknown> {
  onmessage: ((message: T) => void) | undefined;

  constructor(_onmessage?: (message: T) => void) {
    this.onmessage = _onmessage;
  }

  send(_message: T): void {}
}

export async function invoke<T>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<T> {
  return e2eInvoke<T>(cmd, args);
}
