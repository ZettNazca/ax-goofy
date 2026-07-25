/**
 * 解析有效目录：活动标签路径 → home → `/`
 * @see RFC-014
 */
export function effectiveDir(
  activeTabPath?: string | null,
  homeDir?: string | null
): string {
  if (activeTabPath && activeTabPath.trim().length > 0) {
    return activeTabPath.trim();
  }
  if (homeDir && homeDir.trim().length > 0) {
    return homeDir.trim();
  }
  return "/";
}
