import { invoke } from "@tauri-apps/api/core";
import { parseVirtualPath, P0_ARCHIVE_EXTENSIONS } from "./archive-bridge";
import { isRemotePath, parseRemotePath } from "./remote-bridge";
import type { FileEntry } from "./tauri-bridge";
import { extractArchive } from "./archive-bridge";

/** 与 Rust `VfsEntryDto` 对应 */
export interface VfsEntry {
  name: string;
  isDirectory: boolean;
  size: number | null;
  mtime: number | null;
  childPath: string;
  archiveInner: string | null;
}

/** 与 Rust `VfsCapsDto` 对应 */
export interface VfsCaps {
  list: boolean;
  read: boolean;
  write: boolean;
  delete: boolean;
  mkdir: boolean;
  dragSource: boolean;
  dragTarget: boolean;
  extractToLocal: boolean;
}

export type OperationPlanDto =
  | { kind: "fileOps"; type: string; sources: string[]; dest: string }
  | {
      kind: "extractArchive";
      archive: string;
      innerEntries: string[];
      dest: string;
    }
  | {
      kind: "compress";
      sources: string[];
      destArchive: string;
      format: string;
    }
  | {
      kind: "appendArchive";
      sources: string[];
      destArchive: string;
      format: string;
    }
  | {
      kind: "archiveInterCopy";
      sources: string[];
      destArchive: string;
    }
  | { kind: "unsupported"; reason: string };

const LOCAL_DIR_CAPS: VfsCaps = {
  list: true,
  read: true,
  write: true,
  delete: true,
  mkdir: true,
  dragSource: true,
  dragTarget: true,
  extractToLocal: false,
};

const ARCHIVE_INNER_CAPS: VfsCaps = {
  list: true,
  read: true,
  write: false,
  delete: false,
  mkdir: false,
  dragSource: false,
  dragTarget: false,
  extractToLocal: true,
};

const REMOTE_DIR_CAPS: VfsCaps = {
  list: true,
  read: true,
  write: true,
  delete: true,
  mkdir: true,
  dragSource: true,
  dragTarget: true,
  extractToLocal: false,
};

/** 同步能力位（与 Rust `capabilities` P0 表对齐；供 UI 灰显）。 */
export const getVfsCapsSync = (displayPath: string): VfsCaps => {
  if (isRemotePath(displayPath)) return REMOTE_DIR_CAPS;
  if (parseVirtualPath(displayPath).isArchive) return ARCHIVE_INNER_CAPS;
  return LOCAL_DIR_CAPS;
};

/** 父目录显示路径（面包屑 / Backspace）。 */
export const parentDisplayPath = (display: string): string | null => {
  if (isRemotePath(display)) {
    const parsed = parseRemotePath(display);
    if (!parsed) return null;
    const parts = parsed.remotePath.split("/").filter(Boolean);
    if (parts.length === 0) return null;
    const parentRemote =
      parts.length === 1 ? "/" : `/${parts.slice(0, -1).join("/")}`;
    return `remote://${parsed.sessionId}${parentRemote}`;
  }

  const vp = parseVirtualPath(display);
  if (vp.isArchive) {
    if (!vp.innerDir) {
      const parts = vp.archivePath.split(/[\\/]/).filter(Boolean);
      if (parts.length <= 1) return null;
      const isWin = /^[A-Za-z]:/.test(vp.archivePath);
      if (isWin) {
        return parts.slice(0, -1).join("\\");
      }
      return `/${parts.slice(0, -1).join("/")}`;
    }
    const innerParts = vp.innerDir.split("/").filter(Boolean);
    innerParts.pop();
    const parentInner = innerParts.join("/");
    return parentInner
      ? `${vp.archivePath}/${parentInner}`
      : vp.archivePath;
  }

  const parts = display.split(/[\\/]/).filter(Boolean);
  if (parts.length <= 1) return null;
  if (/^[A-Za-z]:$/.test(parts[0])) {
    return parts.slice(0, -1).join("\\");
  }
  return `/${parts.slice(0, -1).join("/")}`;
};

/** `VfsEntry` → 统一 `FileEntry`（含导航字段）。 */
export const vfsEntryToFileEntry = (entry: VfsEntry): FileEntry => ({
  name: entry.name,
  isDirectory: entry.isDirectory,
  size: entry.size ?? undefined,
  mtime: entry.mtime ?? undefined,
  childPath: entry.childPath,
  archiveInner: entry.archiveInner ?? undefined,
});

/** 统一列表（Local / Archive / Remote） */
export const listVfs = (path: string): Promise<VfsEntry[]> =>
  invoke<VfsEntry[]>("list_vfs", { path });

export const getVfsCapabilities = (path: string): Promise<VfsCaps> =>
  invoke<VfsCaps>("get_vfs_capabilities", { path });

export const planVfsOperation = (
  sources: string[],
  dest: string,
  op: "copy" | "move" | "compress",
): Promise<OperationPlanDto> =>
  invoke<OperationPlanDto>("plan_vfs_operation", { sources, dest, op });

/** 执行 `plan_vfs_operation` 返回的 VFS 计划（提取 / 追加 / 归档互拷）。 */
export const executeVfsOperation = (plan: OperationPlanDto): Promise<void> =>
  invoke<void>("execute_vfs_operation", { plan });

/** 执行 `extractArchive` 计划（F5/F6 归档→本地）。 */
export const executeExtractPlan = async (
  plan: Extract<OperationPlanDto, { kind: "extractArchive" }>,
): Promise<void> => {
  await extractArchive(
    plan.archive,
    plan.dest,
    plan.innerEntries.length > 0 ? plan.innerEntries : undefined,
  );
};

export const isArchiveDisplayPath = (path: string): boolean =>
  parseVirtualPath(path).isArchive;

export { P0_ARCHIVE_EXTENSIONS };
