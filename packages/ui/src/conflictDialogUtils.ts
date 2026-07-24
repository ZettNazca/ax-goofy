/** 冲突弹窗：纯函数与文案常量（便于测试与复用） */

export const CONFLICT_COPY_SOURCE_NEWER = "源文件较新";
export const CONFLICT_COPY_DEST_NEWER = "目标较新";
export const CONFLICT_COPY_SAME_MTIME = "修改时间相同";
export const CONFLICT_COPY_PARTIAL_MTIME = "一方修改时间未知";
export const CONFLICT_COPY_SAME_SIZE = "大小相同";
export const CONFLICT_COPY_DIFF_SIZE = "大小不同";

export function formatConflictBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatConflictDate(epochSeconds: number): string {
  if (epochSeconds === 0) return "未知";
  return new Date(epochSeconds * 1000).toLocaleString();
}

export function conflictFileName(path: string): string {
  const n = path.replace(/\\/g, "/");
  const i = n.lastIndexOf("/");
  return i < 0 ? path : n.slice(i + 1);
}

/** 拆出父路径与文件名（统一为正斜杠展示） */
export function splitPathParentBase(fullPath: string): { parent: string; base: string } {
  const n = fullPath.replace(/\\/g, "/");
  const idx = n.lastIndexOf("/");
  if (idx < 0) return { parent: "", base: fullPath };
  return { parent: n.slice(0, idx), base: n.slice(idx + 1) };
}

/** 中间省略，便于窄宽展示长目录 */
export function middleEllipsis(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  const edge = Math.max(2, Math.floor((maxLen - 1) / 2));
  return `${str.slice(0, edge)}…${str.slice(-edge)}`;
}

export type ConflictSummaryChip =
  | "mtime"
  | "size_same"
  | "size_diff"
  | "mtime_partial";

/** 生成对比摘要标签（文案不单靠颜色传达含义） */
export function buildConflictSummary(
  sourceMtime: number,
  destMtime: number,
  sourceSize: number,
  destSize: number,
): { key: ConflictSummaryChip; label: string }[] {
  const out: { key: ConflictSummaryChip; label: string }[] = [];
  const srcUnknown = sourceMtime === 0;
  const destUnknown = destMtime === 0;

  if (srcUnknown || destUnknown) {
    if (srcUnknown !== destUnknown) {
      out.push({ key: "mtime_partial", label: CONFLICT_COPY_PARTIAL_MTIME });
    }
  } else {
    if (sourceMtime > destMtime)
      out.push({ key: "mtime", label: CONFLICT_COPY_SOURCE_NEWER });
    else if (destMtime > sourceMtime)
      out.push({ key: "mtime", label: CONFLICT_COPY_DEST_NEWER });
    else out.push({ key: "mtime", label: CONFLICT_COPY_SAME_MTIME });
  }

  if (sourceSize === destSize)
    out.push({ key: "size_same", label: CONFLICT_COPY_SAME_SIZE });
  else out.push({ key: "size_diff", label: CONFLICT_COPY_DIFF_SIZE });

  return out;
}
