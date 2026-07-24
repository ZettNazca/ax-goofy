/**
 * Resolves the effective directory to use.
 * Hierarchy: activeTabPath (if non-empty string) -> homeDir -> "/"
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
