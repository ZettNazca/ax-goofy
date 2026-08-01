import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** P0 扩展名（与 `crates/explorasa-archive/src/extensions.rs` P0 子集对齐；7z/rar 见 S3/S4） */
export const ARCHIVE_EXTENSIONS = [
  ".tar.bz2",
  ".tar.xz",
  ".tar.gz",
  ".tgz",
  ".zip",
  ".7z",
  ".rar",
  ".tar",
] as const;

export const P0_ARCHIVE_EXTENSIONS = ARCHIVE_EXTENSIONS;

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 归档条目（与 Rust ArchiveEntry 对应） */
export interface ArchiveEntry {
  name: string;
  path: string;
  size: number;
  compressedSize: number;
  isDirectory: boolean;
  mtime: number | null;
}

/** 虚拟路径解析结果 */
export interface VirtualPathInfo {
  isArchive: boolean;
  archivePath: string;
  innerDir: string;
}

// ---------------------------------------------------------------------------
// 路径解析
// ---------------------------------------------------------------------------

/**
 * 解析路径字符串，判断是否包含归档路径。
 * 约定：路径中第一个归档扩展名之后的部分为归档内路径。
 * 例如 "/home/user/docs/test.zip/folder/file.txt"
 *   → { isArchive: true, archivePath: "/home/user/docs/test.zip", innerDir: "folder/file.txt" }
 */
export const parseVirtualPath = (fullPath: string): VirtualPathInfo => {
  const lower = fullPath.toLowerCase();

  for (const ext of ARCHIVE_EXTENSIONS) {
    const idx = lower.indexOf(ext);
    if (idx === -1) continue;

    const afterExt = idx + ext.length;
    const charAfter = fullPath[afterExt];

    // 扩展名后面必须是路径分隔符或字符串结尾
    if (charAfter !== undefined && charAfter !== "/" && charAfter !== "\\") {
      continue;
    }

    const archivePath = fullPath.slice(0, afterExt);
    const innerDir = fullPath.slice(afterExt + 1); // 跳过分隔符

    return {
      isArchive: true,
      archivePath,
      innerDir: innerDir || "",
    };
  }

  return { isArchive: false, archivePath: "", innerDir: "" };
};

/**
 * 判断文件名是否为归档文件
 */
export const isArchiveFile = (filename: string): boolean => {
  const lower = filename.toLowerCase();
  return ARCHIVE_EXTENSIONS.some((ext) => lower.endsWith(ext));
};

// ---------------------------------------------------------------------------
// Tauri 命令调用
// ---------------------------------------------------------------------------

/** 列出归档内容 */
export const listArchive = (
  archivePath: string,
  innerDir: string = ""
): Promise<ArchiveEntry[]> =>
  invoke<ArchiveEntry[]>("list_archive", { archivePath, innerDir });

/** 解压归档（全部或选择性提取） */
export const extractArchive = (
  archivePath: string,
  dest: string,
  entries?: string[]
): Promise<void> =>
  invoke<void>("extract_archive", {
    archivePath: archivePath,
    dest,
    entries: entries ?? null,
  });

/** 创建归档 */
export const compressFiles = (
  sources: string[],
  archivePath: string,
  format: string
): Promise<void> =>
  invoke<void>("compress_files", { sources, archivePath, format });
