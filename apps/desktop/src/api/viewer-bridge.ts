/**
 * viewer-bridge.ts — Tauri invoke 封装层，对应 Rust viewer_commands.rs
 *
 * 提供文件查看器所需的后端调用：文本分块读取、十六进制分块读取、
 * 文件元数据获取、以及使用系统默认应用打开文件。
 */
import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// 类型定义（与 Rust viewer_commands.rs serde camelCase 输出对应）
// ---------------------------------------------------------------------------

/** 文本分块读取结果 */
export interface FileTextChunk {
  /** 解码后的文本内容 */
  text: string;
  /** 读取的起始字节偏移 */
  offset: number;
  /** 实际读取的字节数 */
  bytesRead: number;
  /** 文件总大小 */
  totalSize: number;
  /** 是否已到达文件末尾 */
  isEof: boolean;
}

/** 十六进制行数据 */
export interface HexLine {
  /** 地址偏移量（如 "00000000"） */
  address: string;
  /** 十六进制字节值 */
  hex: string;
  /** ASCII 侧边栏 */
  ascii: string;
}

/** 十六进制分块读取结果 */
export interface FileHexChunk {
  /** 格式化后的十六进制行列表 */
  lines: HexLine[];
  /** 读取的起始字节偏移 */
  offset: number;
  /** 实际读取的字节数 */
  bytesRead: number;
  /** 文件总大小 */
  totalSize: number;
  /** 是否已到达文件末尾 */
  isEof: boolean;
}

/** 文件元数据 */
export interface FileMetadata {
  /** 文件完整路径 */
  path: string;
  /** 文件名 */
  name: string;
  /** 文件大小（字节） */
  size: number;
  /** MIME 类型 */
  mimeType: string;
  /** 是否为文本文件 */
  isText: boolean;
  /** 是否为图片文件 */
  isImage: boolean;
  /** 最后修改时间（ISO 8601） */
  modified: string | null;
  /** 创建时间（ISO 8601） */
  created: string | null;
  /** 权限信息 */
  permissions: string;
}

// ---------------------------------------------------------------------------
// 命令调用
// ---------------------------------------------------------------------------

/** 分块读取文件文本内容 */
export const readFileText = (
  path: string,
  offset: number,
  limit: number
): Promise<FileTextChunk> =>
  invoke<FileTextChunk>("read_file_text", { path, offset, limit });

/** 分块读取文件十六进制表示 */
export const readFileHex = (
  path: string,
  offset: number,
  limit: number
): Promise<FileHexChunk> =>
  invoke<FileHexChunk>("read_file_hex", { path, offset, limit });

/** 获取文件元数据 */
export const getFileMetadata = (path: string): Promise<FileMetadata> =>
  invoke<FileMetadata>("get_file_metadata", { path });

/** 使用系统默认应用打开文件 */
export const openWithDefault = (path: string): Promise<void> =>
  invoke<void>("open_with_default", { path });
