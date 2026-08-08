import { ask, message } from "@tauri-apps/plugin-dialog";
import { APP_VERSION, UPDATER_CHECK_INTERVAL_MS } from "../constants/release";
import { APP_DISPLAY_NAME } from "../constants/brand";
import {
  checkForUpdate,
  downloadAndInstallUpdate,
  relaunchApp,
  type Update,
} from "../api/updater-bridge";
import { isTauriRuntime } from "../api/tauri-runtime";

export type UpdaterCheckResult =
  | { status: "skipped" }
  | { status: "up_to_date" }
  | { status: "update_installed" }
  | { status: "user_declined" }
  | { status: "error"; message: string };

const formatReleaseNotes = (update: Update): string => {
  const body = update.body?.trim();
  return body && body.length > 0 ? body : "（无发行说明）";
};

/** 用户确认后下载安装并重启 */
export const promptAndInstallUpdate = async (
  update: Update
): Promise<UpdaterCheckResult> => {
  const yes = await ask(
    `发现新版本 ${update.version}（当前 ${APP_VERSION}）。\n\n${formatReleaseNotes(update)}\n\n是否现在更新？`,
    {
      title: `${APP_DISPLAY_NAME} 更新`,
      kind: "info",
      okLabel: "更新",
      cancelLabel: "稍后",
    }
  );

  if (!yes) {
    return { status: "user_declined" };
  }

  try {
    await downloadAndInstallUpdate(update);
    await relaunchApp();
    return { status: "update_installed" };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    await message(`更新安装失败：${detail}`, {
      title: "更新失败",
      kind: "error",
    });
    return { status: "error", message: detail };
  }
};

/**
 * 检查更新；`silent` 为 true 时仅在有新版本且用户确认后安装。
 * 浏览器模式或检查失败时返回 skipped / error。
 */
export const checkForAppUpdates = async (
  options: { silent?: boolean } = {}
): Promise<UpdaterCheckResult> => {
  if (!isTauriRuntime()) {
    return { status: "skipped" };
  }

  try {
    const update = await checkForUpdate();
    if (!update) {
      if (!options.silent) {
        await message(`当前已是最新版本（${APP_VERSION}）。`, {
          title: "检查更新",
          kind: "info",
        });
      }
      return { status: "up_to_date" };
    }

    return promptAndInstallUpdate(update);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    if (!options.silent) {
      await message(`检查更新失败：${detail}`, {
        title: "检查更新",
        kind: "error",
      });
    }
    return { status: "error", message: detail };
  }
};

/** 是否应在启动时检查更新 */
export const shouldCheckOnStartup = (
  checkOnStartup: boolean,
  lastCheckTimestamp: number | undefined,
  nowMs: number = Date.now()
): boolean => {
  if (!checkOnStartup || !isTauriRuntime()) {
    return false;
  }
  if (lastCheckTimestamp === undefined) {
    return true;
  }
  return nowMs - lastCheckTimestamp >= UPDATER_CHECK_INTERVAL_MS;
};
