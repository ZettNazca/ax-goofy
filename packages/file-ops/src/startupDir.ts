/** 标签路径快照（与 desktop tabPersistence 结构兼容，无 Redux 依赖） */
export interface TabPathSnapshot {
  path: string;
}

export interface PaneTabsSnapshot {
  tabs: TabPathSnapshot[];
  activeTabIndex: number;
}

export interface SessionTabsSnapshot {
  leftPane: PaneTabsSnapshot;
  rightPane: PaneTabsSnapshot;
}

export const STARTUP_MODE_HOME = "home" as const;
export const STARTUP_MODE_LAST = "last" as const;
export const STARTUP_MODE_CUSTOM = "custom" as const;

export type StartupDirMode =
  | typeof STARTUP_MODE_HOME
  | typeof STARTUP_MODE_LAST
  | typeof STARTUP_MODE_CUSTOM;

export const STARTUP_DIR_MODES: StartupDirMode[] = [
  STARTUP_MODE_HOME,
  STARTUP_MODE_LAST,
  STARTUP_MODE_CUSTOM,
];

export interface ResolveBootstrapPathOptions {
  homeDir: string | null;
  startupMode: StartupDirMode;
  customStartupPath: string;
  lastSessionPath: string | null;
}

/** 冷启动：非空活动路径优先，否则按启动模式回退 */
export function resolveBootstrapPath(
  activeTabPath: string | null | undefined,
  options: ResolveBootstrapPathOptions
): string {
  const trimmed = activeTabPath?.trim() ?? "";
  if (trimmed.length > 0) return trimmed;

  const home = options.homeDir?.trim() || "/";

  switch (options.startupMode) {
    case STARTUP_MODE_CUSTOM: {
      const custom = options.customStartupPath?.trim();
      return custom || home;
    }
    case STARTUP_MODE_LAST: {
      const last = options.lastSessionPath?.trim();
      return last || home;
    }
    case STARTUP_MODE_HOME:
    default:
      return home;
  }
}

/** 从持久化标签快照提取「上次会话」目录 */
export function getLastSessionPath(
  persisted: SessionTabsSnapshot | null
): string | null {
  if (!persisted) return null;

  for (const pane of [persisted.leftPane, persisted.rightPane]) {
    const active = pane.tabs[pane.activeTabIndex];
    const activePath = active?.path?.trim();
    if (activePath) return activePath;
  }

  for (const pane of [persisted.leftPane, persisted.rightPane]) {
    for (const tab of pane.tabs) {
      const p = tab.path?.trim();
      if (p) return p;
    }
  }

  return null;
}
