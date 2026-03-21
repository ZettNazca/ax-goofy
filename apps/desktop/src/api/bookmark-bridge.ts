import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// 类型定义（与 Rust bookmark_commands.rs 保持一致）
// ---------------------------------------------------------------------------

/** 单个书签条目 */
export interface Bookmark {
  /** 唯一标识（UUID v4） */
  id: string;
  /** 显示名称 */
  name: string;
  /** 绝对路径 */
  path: string;
  /** 自定义图标标识 */
  icon: string | null;
  /** 排序权重 */
  sortOrder: number;
}

/** 书签分类（含嵌套书签列表） */
export interface BookmarkCategory {
  /** 唯一标识（UUID v4） */
  id: string;
  /** 分类名称 */
  name: string;
  /** 该分类下的书签列表 */
  bookmarks: Bookmark[];
  /** 分类排序权重 */
  sortOrder: number;
}

/** 完整书签持久化数据 */
export interface BookmarksData {
  /** 数据格式版本号 */
  version: number;
  /** 分类列表（含嵌套书签） */
  categories: BookmarkCategory[];
  /** 是否显示书签工具栏 */
  showBar: boolean;
}

// ---------------------------------------------------------------------------
// 命令调用
// ---------------------------------------------------------------------------

/** 加载全部书签数据（文件不存在时返回默认数据） */
export const loadBookmarks = (): Promise<BookmarksData> =>
  invoke<BookmarksData>("load_bookmarks");

/** 保存全部书签数据到配置文件 */
export const saveBookmarks = (data: BookmarksData): Promise<void> =>
  invoke<void>("save_bookmarks", { data });

/** 验证书签路径是否存在 */
export const validateBookmarkPath = (path: string): Promise<boolean> =>
  invoke<boolean>("validate_bookmark_path", { path });

/** 导出书签到指定文件 */
export const exportBookmarks = (
  data: BookmarksData,
  dest: string
): Promise<void> => invoke<void>("export_bookmarks", { data, dest });

/** 从指定文件导入书签数据 */
export const importBookmarks = (src: string): Promise<BookmarksData> =>
  invoke<BookmarksData>("import_bookmarks", { src });
