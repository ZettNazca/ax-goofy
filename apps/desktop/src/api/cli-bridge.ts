import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { CLI_OPEN_PATHS_EVENT } from "../app/cliOpenPaths";

/** 监听二次启动传入的路径列表 */
export const onCliOpenPaths = (
  callback: (paths: string[]) => void
): Promise<UnlistenFn> =>
  listen<string[]>(CLI_OPEN_PATHS_EVENT, (event) => {
    callback(event.payload);
  });

/** 冷启动拉取暂存的 CLI 路径（调用后清空队列） */
export const takePendingCliPaths = (): Promise<string[]> =>
  invoke<string[]>("take_pending_cli_paths");
