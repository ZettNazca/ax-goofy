import React, { useState, useCallback } from "react";
import type { BookmarkItem, BookmarkCategoryItem } from "./BookmarkDialog";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

export interface BookmarkBarProps {
  /** 是否可见 */
  visible: boolean;
  /** 书签分类列表（含嵌套书签） */
  categories: BookmarkCategoryItem[];
  /** 点击书签时导航到对应路径 */
  onNavigate: (path: string) => void;
  /** 打开书签管理对话框 */
  onOpenManager: () => void;
  /** 切换工具栏可见性 */
  onToggleBar: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

const TOOLBAR_LABEL = "书签";
const BTN_MANAGE = "管理";

// ---------------------------------------------------------------------------
// 子组件：单个书签按钮
// ---------------------------------------------------------------------------

interface BookmarkBtnProps {
  bookmark: BookmarkItem;
  onClick: (path: string) => void;
}

const BookmarkBtn: React.FC<BookmarkBtnProps> = ({ bookmark, onClick }) => (
  <button
    onClick={() => onClick(bookmark.path)}
    className="flex items-center gap-1 px-2 py-0.5 rounded text-xs text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-teal-100 dark:hover:bg-teal-900/30 hover:text-teal-700 dark:hover:text-teal-300 transition-colors truncate max-w-[160px]"
    title={`${bookmark.name}\n${bookmark.path}`}
  >
    <span className="text-[10px]">📁</span>
    <span className="truncate">{bookmark.name}</span>
  </button>
);

// ---------------------------------------------------------------------------
// 子组件：分类下拉
// ---------------------------------------------------------------------------

interface CategoryDropdownProps {
  category: BookmarkCategoryItem;
  onNavigate: (path: string) => void;
}

const CategoryDropdown: React.FC<CategoryDropdownProps> = ({
  category,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
      >
        <span className="text-[10px]">📂</span>
        {category.name}
        <span className="text-[8px] ml-0.5">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <>
          {/* 点击外部关闭 */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute left-0 top-full mt-1 z-50 min-w-[200px] max-h-[300px] overflow-y-auto bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-600 py-1">
            {category.bookmarks.length === 0 && (
              <div className="px-3 py-2 text-xs text-gray-400">
                该分类暂无书签
              </div>
            )}
            {category.bookmarks.map((bm) => (
              <button
                key={bm.id}
                onClick={() => {
                  onNavigate(bm.path);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-sm text-gray-800 dark:text-gray-200 hover:bg-teal-50 dark:hover:bg-teal-900/20 flex items-center gap-2"
                title={bm.path}
              >
                <span className="text-xs">📁</span>
                <span className="truncate">{bm.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 主组件：BookmarkBar
// ---------------------------------------------------------------------------

const BookmarkBar: React.FC<BookmarkBarProps> = ({
  visible,
  categories,
  onNavigate,
  onOpenManager,
}) => {
  if (!visible) return null;

  const allBookmarks = categories.flatMap((c) => c.bookmarks);
  const hasMultipleCategories = categories.length > 1;

  return (
    <div className="flex items-center gap-1 px-3 py-1 bg-gray-50 dark:bg-gray-850 border-b border-gray-200 dark:border-gray-700 flex-shrink-0 overflow-x-auto">
      <span className="text-xs font-semibold text-teal-600 dark:text-teal-400 select-none mr-1">
        {TOOLBAR_LABEL}
      </span>

      {/* 多分类模式：以下拉菜单形式展示各分类 */}
      {hasMultipleCategories &&
        categories.map((cat) => (
          <CategoryDropdown
            key={cat.id}
            category={cat}
            onNavigate={onNavigate}
          />
        ))}

      {/* 单分类模式：直接展示所有书签按钮 */}
      {!hasMultipleCategories &&
        allBookmarks.map((bm) => (
          <BookmarkBtn key={bm.id} bookmark={bm} onClick={onNavigate} />
        ))}

      {/* 管理按钮 */}
      <button
        onClick={onOpenManager}
        className="ml-auto px-2 py-0.5 rounded text-xs text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
        title="管理书签 (Ctrl+B)"
      >
        {BTN_MANAGE}
      </button>
    </div>
  );
};

export default BookmarkBar;
