import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { isTauriRuntime } from "./tauri-runtime";

export type { Update };

/** 查询是否有可用更新；非 Tauri 环境返回 null */
export const checkForUpdate = async (): Promise<Update | null> => {
  if (!isTauriRuntime()) {
    return null;
  }
  return check();
};

/** 下载并安装更新包 */
export const downloadAndInstallUpdate = async (update: Update): Promise<void> => {
  await update.downloadAndInstall();
};

/** 安装后重启应用 */
export const relaunchApp = async (): Promise<void> => {
  await relaunch();
};
