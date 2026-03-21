import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 远程路径统一前缀——用于区分远程 vs 本地/归档路径 */
export const REMOTE_PREFIX = "remote://";

/** FTP 默认端口 */
export const DEFAULT_FTP_PORT = 21;
/** SFTP 默认端口 */
export const DEFAULT_SFTP_PORT = 22;

// ---------------------------------------------------------------------------
// 类型定义（与 Rust remote_commands.rs 对应）
// ---------------------------------------------------------------------------

/** 远程连接配置 */
export interface RemoteConfig {
  /** 协议类型 */
  protocol: "ftp" | "sftp";
  /** 主机地址 */
  host: string;
  /** 端口号 */
  port: number;
  /** 用户名 */
  username: string;
  /** 密码 */
  password: string;
  /** SSH 密钥路径（仅 SFTP） */
  keyPath: string | null;
}

/** 远程目录条目 */
export interface RemoteEntry {
  /** 文件/目录名称 */
  name: string;
  /** 文件大小（字节） */
  size: number;
  /** 修改时间戳（毫秒） */
  mtime: number | null;
  /** 是否为目录 */
  isDirectory: boolean;
  /** 权限字符串（如 "drwxr-xr-x"） */
  permissions: string | null;
}

// ---------------------------------------------------------------------------
// 远程路径工具函数
// ---------------------------------------------------------------------------

/** 判断路径是否为远程路径 */
export const isRemotePath = (path: string): boolean =>
  path.startsWith(REMOTE_PREFIX);

/** 解析远程路径为 sessionId 和远程目录路径 */
export const parseRemotePath = (
  path: string
): { sessionId: string; remotePath: string } | null => {
  if (!path.startsWith(REMOTE_PREFIX)) return null;
  const rest = path.slice(REMOTE_PREFIX.length);
  const slashIdx = rest.indexOf("/");
  if (slashIdx === -1) {
    return { sessionId: rest, remotePath: "/" };
  }
  return {
    sessionId: rest.slice(0, slashIdx),
    remotePath: rest.slice(slashIdx),
  };
};

/** 根据 sessionId 和远程路径拼接出 remote:// URL */
export const buildRemotePath = (
  sessionId: string,
  remotePath: string
): string => `${REMOTE_PREFIX}${sessionId}${remotePath}`;

// ---------------------------------------------------------------------------
// Tauri IPC 调用
// ---------------------------------------------------------------------------

/** 连接远程服务器，返回 sessionId */
export const connectRemote = (config: RemoteConfig): Promise<string> =>
  invoke<string>("connect_remote", { config });

/** 断开远程连接 */
export const disconnectRemote = (sessionId: string): Promise<void> =>
  invoke<void>("disconnect_remote", { sessionId });

/** 列出远程目录内容 */
export const listRemoteDir = (
  sessionId: string,
  path: string
): Promise<RemoteEntry[]> =>
  invoke<RemoteEntry[]>("list_remote_dir", { sessionId, path });

/** 上传本地文件到远程服务器 */
export const remoteUpload = (
  sessionId: string,
  localPaths: string[],
  remoteDest: string
): Promise<void> =>
  invoke<void>("remote_upload", { sessionId, localPaths, remoteDest });

/** 从远程服务器下载文件到本地 */
export const remoteDownload = (
  sessionId: string,
  remotePaths: string[],
  localDest: string
): Promise<void> =>
  invoke<void>("remote_download", { sessionId, remotePaths, localDest });
