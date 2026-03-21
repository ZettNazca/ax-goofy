import React, { useState, useCallback, useRef, useEffect } from "react";

// ---------------------------------------------------------------------------
// 类型（与 bookmark-bridge.ts 和 bookmarkSlice.ts 保持一致）
// ---------------------------------------------------------------------------

/** 单个书签 */
export interface BookmarkItem {
  id: string;
  name: string;
  path: string;
  icon: string | null;
  sortOrder: number;
}

/** 书签分类 */
export interface BookmarkCategoryItem {
  id: string;
  name: string;
  bookmarks: BookmarkItem[];
  sortOrder: number;
}

export interface BookmarkDialogProps {
  /** 是否显示对话框 */
  open: boolean;
  /** 书签分类列表 */
  categories: BookmarkCategoryItem[];
  /** 当前面板路径（用于"添加当前目录"） */
  currentPath: string;
  /** 关闭对话框 */
  onClose: () => void;
  /** 导航到指定路径 */
  onNavigate: (path: string) => void;
  /** 添加书签到指定分类 */
  onAddBookmark: (categoryId: string, bookmark: BookmarkItem) => void;
  /** 更新书签 */
  onUpdateBookmark: (
    categoryId: string,
    bookmarkId: string,
    name: string,
    path: string
  ) => void;
  /** 删除书签 */
  onRemoveBookmark: (categoryId: string, bookmarkId: string) => void;
  /** 添加分类 */
  onAddCategory: (id: string, name: string) => void;
  /** 删除分类 */
  onRemoveCategory: (categoryId: string) => void;
  /** 重排书签 */
  onReorderBookmark: (
    categoryId: string,
    fromIndex: number,
    toIndex: number
  ) => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

const DIALOG_TITLE = "书签管理";
const BTN_ADD_CURRENT = "添加当前目录";
const BTN_ADD_CATEGORY = "新建分类";
const BTN_CLOSE = "关闭";
const LABEL_NAME = "名称";
const LABEL_PATH = "路径";
const LABEL_CATEGORY = "分类";
const EMPTY_HINT = "暂无书签，点击「添加当前目录」收藏常用目录";
const CONFIRM_DELETE_BOOKMARK = "确定删除该书签？";
const CONFIRM_DELETE_CATEGORY = "确定删除该分类及其下所有书签？";

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/** 从路径中提取目录名称 */
const pathToName = (p: string): string => {
  const parts = p.split(/[\\/]/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : p || "根目录";
};

/** 生成简易 UUID */
const genId = (): string =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

// ---------------------------------------------------------------------------
// 子组件：添加/编辑书签表单
// ---------------------------------------------------------------------------

interface BookmarkFormProps {
  initialName: string;
  initialPath: string;
  categories: BookmarkCategoryItem[];
  initialCategoryId: string;
  submitLabel: string;
  onSubmit: (name: string, path: string, categoryId: string) => void;
  onCancel: () => void;
}

const BookmarkForm: React.FC<BookmarkFormProps> = ({
  initialName,
  initialPath,
  categories,
  initialCategoryId,
  submitLabel,
  onSubmit,
  onCancel,
}) => {
  const [name, setName] = useState(initialName);
  const [path, setPath] = useState(initialPath);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(() => {
    const trimmedName = name.trim();
    const trimmedPath = path.trim();
    if (!trimmedName || !trimmedPath) return;
    onSubmit(trimmedName, trimmedPath, categoryId);
  }, [name, path, categoryId, onSubmit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === "Escape") {
        onCancel();
      }
    },
    [handleSubmit, onCancel]
  );

  return (
    <div
      className="bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-600 rounded-lg p-4 space-y-3"
      onKeyDown={handleKeyDown}
    >
      <div>
        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
          {LABEL_NAME}
        </label>
        <input
          ref={inputRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
          {LABEL_PATH}
        </label>
        <input
          type="text"
          value={path}
          onChange={(e) => setPath(e.target.value)}
          className="w-full px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
          {LABEL_CATEGORY}
        </label>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="w-full px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2 pt-1">
        <button
          onClick={handleSubmit}
          disabled={!name.trim() || !path.trim()}
          className="px-4 py-1.5 rounded bg-teal-500 hover:bg-teal-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
        >
          {submitLabel}
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-1.5 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
        >
          取消
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 子组件：单条书签行
// ---------------------------------------------------------------------------

interface BookmarkRowProps {
  bookmark: BookmarkItem;
  categoryId: string;
  onNavigate: (path: string) => void;
  onEdit: (categoryId: string, bookmark: BookmarkItem) => void;
  onRemove: (categoryId: string, bookmarkId: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}

const BookmarkRow: React.FC<BookmarkRowProps> = ({
  bookmark,
  categoryId,
  onNavigate,
  onEdit,
  onRemove,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) => (
  <div className="group flex items-center gap-2 px-3 py-1.5 hover:bg-teal-50 dark:hover:bg-teal-900/20 rounded transition-colors">
    <span className="text-base select-none">📁</span>
    <button
      onClick={() => onNavigate(bookmark.path)}
      className="flex-1 text-left text-sm text-gray-900 dark:text-gray-100 hover:text-teal-600 dark:hover:text-teal-400 truncate"
      title={bookmark.path}
    >
      {bookmark.name}
    </button>
    <span className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[200px] font-mono hidden group-hover:inline">
      {bookmark.path}
    </span>
    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
      <button
        onClick={onMoveUp}
        disabled={isFirst}
        className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-30"
        title="上移"
      >
        ▲
      </button>
      <button
        onClick={onMoveDown}
        disabled={isLast}
        className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-30"
        title="下移"
      >
        ▼
      </button>
      <button
        onClick={() => onEdit(categoryId, bookmark)}
        className="p-0.5 text-gray-400 hover:text-teal-600 dark:hover:text-teal-400"
        title="编辑"
      >
        ✏️
      </button>
      <button
        onClick={() => {
          if (window.confirm(CONFIRM_DELETE_BOOKMARK)) {
            onRemove(categoryId, bookmark.id);
          }
        }}
        className="p-0.5 text-gray-400 hover:text-red-500"
        title="删除"
      >
        🗑️
      </button>
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// 主组件：BookmarkDialog
// ---------------------------------------------------------------------------

const BookmarkDialog: React.FC<BookmarkDialogProps> = ({
  open,
  categories,
  currentPath,
  onClose,
  onNavigate,
  onAddBookmark,
  onUpdateBookmark,
  onRemoveBookmark,
  onAddCategory,
  onRemoveCategory,
  onReorderBookmark,
}) => {
  /** 表单模式：null=关闭, "add"=新增, "edit"=编辑 */
  const [formMode, setFormMode] = useState<"add" | "edit" | null>(null);
  /** 编辑中的书签信息 */
  const [editingTarget, setEditingTarget] = useState<{
    categoryId: string;
    bookmark: BookmarkItem;
  } | null>(null);
  /** 分类折叠状态 */
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());
  /** 搜索过滤关键词 */
  const [filter, setFilter] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);

  // 打开时重置状态并聚焦搜索框
  useEffect(() => {
    if (open) {
      setFormMode(null);
      setEditingTarget(null);
      setFilter("");
      setTimeout(() => filterRef.current?.focus(), 50);
    }
  }, [open]);

  // Escape 关闭对话框
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        if (formMode) {
          setFormMode(null);
        } else {
          onClose();
        }
      }
    },
    [formMode, onClose]
  );

  /** 添加当前目录 */
  const handleAddCurrent = useCallback(() => {
    setFormMode("add");
    setEditingTarget(null);
  }, []);

  /** 进入编辑模式 */
  const handleEdit = useCallback(
    (categoryId: string, bookmark: BookmarkItem) => {
      setFormMode("edit");
      setEditingTarget({ categoryId, bookmark });
    },
    []
  );

  /** 表单提交（新增） */
  const handleFormAdd = useCallback(
    (name: string, path: string, categoryId: string) => {
      onAddBookmark(categoryId, {
        id: genId(),
        name,
        path,
        icon: null,
        sortOrder: 0,
      });
      setFormMode(null);
    },
    [onAddBookmark]
  );

  /** 表单提交（编辑） */
  const handleFormEdit = useCallback(
    (name: string, path: string, categoryId: string) => {
      if (!editingTarget) return;
      if (categoryId === editingTarget.categoryId) {
        onUpdateBookmark(categoryId, editingTarget.bookmark.id, name, path);
      } else {
        onRemoveBookmark(
          editingTarget.categoryId,
          editingTarget.bookmark.id
        );
        onAddBookmark(categoryId, {
          id: editingTarget.bookmark.id,
          name,
          path,
          icon: null,
          sortOrder: 0,
        });
      }
      setFormMode(null);
      setEditingTarget(null);
    },
    [editingTarget, onUpdateBookmark, onRemoveBookmark, onAddBookmark]
  );

  /** 双击导航并关闭 */
  const handleNavigate = useCallback(
    (path: string) => {
      onNavigate(path);
      onClose();
    },
    [onNavigate, onClose]
  );

  /** 新建分类 */
  const handleAddCategory = useCallback(() => {
    const name = window.prompt("请输入分类名称：");
    if (name?.trim()) {
      onAddCategory(genId(), name.trim());
    }
  }, [onAddCategory]);

  /** 切换分类折叠 */
  const toggleCollapse = useCallback((catId: string) => {
    setCollapsedCats((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) {
        next.delete(catId);
      } else {
        next.add(catId);
      }
      return next;
    });
  }, []);

  /** 过滤后的分类和书签 */
  const filteredCategories = categories
    .map((cat) => ({
      ...cat,
      bookmarks: filter
        ? cat.bookmarks.filter(
            (b) =>
              b.name.toLowerCase().includes(filter.toLowerCase()) ||
              b.path.toLowerCase().includes(filter.toLowerCase())
          )
        : cat.bookmarks,
    }))
    .filter((cat) => !filter || cat.bookmarks.length > 0);

  const totalBookmarks = categories.reduce(
    (sum, c) => sum + c.bookmarks.length,
    0
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="w-[640px] max-h-[80vh] flex flex-col rounded-lg bg-white shadow-2xl dark:bg-gray-800"
        onKeyDown={handleKeyDown}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            {DIALOG_TITLE}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl leading-none"
            title="关闭 (Esc)"
          >
            &times;
          </button>
        </div>

        {/* 操作栏 */}
        <div className="px-6 pb-3 flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleAddCurrent}
            className="px-4 py-1.5 rounded bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors"
          >
            {BTN_ADD_CURRENT}
          </button>
          <button
            onClick={handleAddCategory}
            className="px-4 py-1.5 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
          >
            {BTN_ADD_CATEGORY}
          </button>
          <div className="flex-1" />
          {/* 搜索过滤 */}
          <input
            ref={filterRef}
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="筛选书签..."
            className="w-40 px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <span className="text-xs text-gray-400 dark:text-gray-500">
            共 {totalBookmarks} 个书签
          </span>
        </div>

        {/* 添加/编辑表单 */}
        {formMode && (
          <div className="px-6 pb-3 flex-shrink-0">
            <BookmarkForm
              initialName={
                formMode === "edit" && editingTarget
                  ? editingTarget.bookmark.name
                  : pathToName(currentPath)
              }
              initialPath={
                formMode === "edit" && editingTarget
                  ? editingTarget.bookmark.path
                  : currentPath
              }
              categories={categories}
              initialCategoryId={
                formMode === "edit" && editingTarget
                  ? editingTarget.categoryId
                  : categories[0]?.id ?? ""
              }
              submitLabel={formMode === "add" ? "添加" : "保存"}
              onSubmit={formMode === "add" ? handleFormAdd : handleFormEdit}
              onCancel={() => {
                setFormMode(null);
                setEditingTarget(null);
              }}
            />
          </div>
        )}

        {/* 书签列表 */}
        <div className="flex-1 min-h-0 overflow-y-auto border-t border-gray-200 dark:border-gray-700 px-3 py-2">
          {filteredCategories.length === 0 && (
            <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
              {filter ? "无匹配书签" : EMPTY_HINT}
            </div>
          )}

          {filteredCategories.map((cat) => {
            const isCollapsed = collapsedCats.has(cat.id);
            return (
              <div key={cat.id} className="mb-2">
                {/* 分类标题 */}
                <div className="flex items-center gap-1 px-2 py-1">
                  <button
                    onClick={() => toggleCollapse(cat.id)}
                    className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 w-4"
                  >
                    {isCollapsed ? "▶" : "▼"}
                  </button>
                  <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                    {cat.name}
                  </span>
                  <span className="text-xs text-gray-400">
                    ({cat.bookmarks.length})
                  </span>
                  {categories.length > 1 && (
                    <button
                      onClick={() => {
                        if (window.confirm(CONFIRM_DELETE_CATEGORY)) {
                          onRemoveCategory(cat.id);
                        }
                      }}
                      className="ml-auto text-xs text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100"
                      title="删除分类"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* 分类下的书签 */}
                {!isCollapsed && (
                  <div className="ml-3">
                    {cat.bookmarks.map((bm, idx) => (
                      <BookmarkRow
                        key={bm.id}
                        bookmark={bm}
                        categoryId={cat.id}
                        onNavigate={handleNavigate}
                        onEdit={handleEdit}
                        onRemove={onRemoveBookmark}
                        onMoveUp={() => {
                          if (idx > 0)
                            onReorderBookmark(cat.id, idx, idx - 1);
                        }}
                        onMoveDown={() => {
                          if (idx < cat.bookmarks.length - 1)
                            onReorderBookmark(cat.id, idx, idx + 1);
                        }}
                        isFirst={idx === 0}
                        isLast={idx === cat.bookmarks.length - 1}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 底部按钮 */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-1.5 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
          >
            {BTN_CLOSE}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BookmarkDialog;
