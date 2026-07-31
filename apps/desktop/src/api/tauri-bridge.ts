import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

/** 目录条目（与 Rust DirEntry / VfsEntryDto 对应） */
export interface FileEntry {
    name: string;
    isDirectory: boolean;
    size?: number;
    mtime?: number;
    /** VFS 导航：进入子目录时传给 `list_vfs` */
    childPath?: string;
    /** 归档内逻辑路径（extract / plan_operation） */
    archiveInner?: string;
}

/** 挂载点 */
export interface MountPoint {
    path: string;
}

/** 驱动器信息（与 Rust DriveInfo 对应） */
export interface DriveInfo {
    device: string;
    description: string;
    size: number;
    mountpoints: MountPoint[];
    isSystem: boolean;
    isRemovable: boolean;
}

/** 列出指定目录下的文件和子目录 */
export const listDir = (path: string): Promise<FileEntry[]> =>
    invoke<FileEntry[]>("list_dir", { path });

/** 获取当前用户主目录路径 */
export const getHomeDir = (): Promise<string> =>
    invoke<string>("get_home_dir");

/** 列出系统中所有已挂载的磁盘驱动器 */
export const listDrives = (): Promise<DriveInfo[]> =>
    invoke<DriveInfo[]>("list_drives");

/** 监听原生菜单操作事件，返回取消监听函数 */
export const onMenuAction = (
    callback: (action: string) => void
): Promise<UnlistenFn> =>
    listen<string>("menu-action", (event) => {
        callback(event.payload);
    });
