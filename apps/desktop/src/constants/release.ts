/** GitHub 仓库（与 site 下载链接一致） */
export const GITHUB_REPO = "systembugtj/explorasa-react" as const;

/** Tauri updater 静态清单 URL（GitHub Releases latest） */
export const UPDATER_MANIFEST_URL =
  `https://github.com/${GITHUB_REPO}/releases/latest/download/latest.json` as const;

/** 启动时重复检查更新的最小间隔（24h） */
export const UPDATER_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** 与 package.json / tauri.conf.json 对齐的应用版本 */
export const APP_VERSION = "2.1.0" as const;
