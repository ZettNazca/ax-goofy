import React, { useState, useCallback, useRef, useEffect } from "react";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

/** 搜索选项（与 search-bridge SearchOptions 保持一致） */
export interface SearchDialogOptions {
  recursive: boolean;
  caseSensitive: boolean;
  useRegex: boolean;
  contentSearch: boolean;
}

/** 搜索结果条目 */
export interface SearchResultItem {
  path: string;
  name: string;
  size: number;
  mtime: number;
  isDirectory: boolean;
  matchLine: string | null;
}

export interface SearchDialogProps {
  /** 初始搜索目录 */
  initialDir: string;
  /** 是否正在搜索 */
  isSearching: boolean;
  /** 搜索结果列表 */
  results: SearchResultItem[];
  /** 已扫描条目数 */
  scannedCount: number;
  /** 错误信息 */
  error: string | null;
  /** 发起搜索 */
  onSearch: (root: string, pattern: string, options: SearchDialogOptions) => void;
  /** 取消搜索 */
  onCancel: () => void;
  /** 关闭对话框 */
  onClose: () => void;
  /** 双击结果跳转 */
  onNavigate: (path: string) => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

const DEFAULT_OPTIONS: SearchDialogOptions = {
  recursive: true,
  caseSensitive: false,
  useRegex: false,
  contentSearch: false,
};

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/** 格式化文件大小 */
function fmtSize(bytes: number): string {
  if (bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** 格式化时间戳 */
function fmtTime(ms: number): string {
  if (!ms) return "";
  return new Date(ms).toLocaleString();
}

/** 截断路径 */
function truncPath(p: string, max: number = 80): string {
  if (p.length <= max) return p;
  return p.slice(0, 25) + "..." + p.slice(-(max - 28));
}

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const SearchDialog: React.FC<SearchDialogProps> = ({
  initialDir,
  isSearching,
  results,
  scannedCount,
  error,
  onSearch,
  onCancel,
  onClose,
  onNavigate,
}) => {
  const [pattern, setPattern] = useState("");
  const [rootDir, setRootDir] = useState(initialDir);
  const [options, setOptions] = useState<SearchDialogOptions>(DEFAULT_OPTIONS);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // 打开时自动聚焦搜索输入框
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // 同步 initialDir 变化
  useEffect(() => {
    setRootDir(initialDir);
  }, [initialDir]);

  const handleToggle = useCallback(
    (key: keyof SearchDialogOptions) => {
      setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    []
  );

  const handleSearch = useCallback(() => {
    const trimmed = pattern.trim();
    if (!trimmed) return;
    onSearch(rootDir, trimmed, options);
  }, [pattern, rootDir, options, onSearch]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !isSearching) {
        e.preventDefault();
        handleSearch();
      } else if (e.key === "Escape") {
        if (isSearching) {
          onCancel();
        } else {
          onClose();
        }
      }
    },
    [handleSearch, isSearching, onCancel, onClose]
  );

  /** 双击结果行跳转到文件所在目录 */
  const handleRowDoubleClick = useCallback(
    (item: SearchResultItem) => {
      // 如果是目录则直接跳转，否则跳转到其父目录
      if (item.isDirectory) {
        onNavigate(item.path);
      } else {
        const lastSep = Math.max(item.path.lastIndexOf("/"), item.path.lastIndexOf("\\"));
        const parentDir = lastSep > 0 ? item.path.slice(0, lastSep) : item.path;
        onNavigate(parentDir);
      }
    },
    [onNavigate]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="w-[720px] max-h-[85vh] flex flex-col rounded-lg bg-white shadow-2xl dark:bg-gray-800"
        onKeyDown={handleKeyDown}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            搜索文件
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl leading-none"
            title="关闭"
          >
            &times;
          </button>
        </div>

        {/* 搜索条件区 */}
        <div className="px-6 pb-4 space-y-3 flex-shrink-0">
          {/* 搜索关键词 */}
          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
              搜索模式
            </label>
            <input
              ref={inputRef}
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="文件名模式（如 *.txt）或内容关键词"
              className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* 搜索目录 */}
          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
              搜索目录
            </label>
            <input
              type="text"
              value={rootDir}
              onChange={(e) => setRootDir(e.target.value)}
              className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
            />
          </div>

          {/* 选项开关 */}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <ToggleOption
              label="递归子目录"
              checked={options.recursive}
              onChange={() => handleToggle("recursive")}
            />
            <ToggleOption
              label="区分大小写"
              checked={options.caseSensitive}
              onChange={() => handleToggle("caseSensitive")}
            />
            <ToggleOption
              label="正则表达式"
              checked={options.useRegex}
              onChange={() => handleToggle("useRegex")}
            />
            <ToggleOption
              label="搜索文件内容"
              checked={options.contentSearch}
              onChange={() => handleToggle("contentSearch")}
            />
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center gap-2 pt-1">
            {!isSearching ? (
              <button
                onClick={handleSearch}
                disabled={!pattern.trim()}
                className="px-5 py-1.5 rounded bg-teal-500 hover:bg-teal-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
              >
                搜索
              </button>
            ) : (
              <button
                onClick={onCancel}
                className="px-5 py-1.5 rounded bg-red-500 hover:bg-red-600 text-white text-sm font-medium transition-colors"
              >
                停止
              </button>
            )}
            <button
              onClick={onClose}
              className="px-5 py-1.5 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
            >
              关闭
            </button>

            {/* 状态信息 */}
            <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">
              {isSearching && `正在扫描... 已检查 ${scannedCount} 项`}
              {!isSearching && results.length > 0 && `找到 ${results.length} 项`}
            </span>
          </div>

          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}
        </div>

        {/* 搜索进度条 */}
        {isSearching && (
          <div className="h-1 mx-6 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden flex-shrink-0">
            <div className="h-full bg-teal-500 animate-pulse w-full" />
          </div>
        )}

        {/* 搜索结果列表 */}
        <div
          ref={resultsRef}
          className="flex-1 min-h-0 overflow-y-auto border-t border-gray-200 dark:border-gray-700"
        >
          {results.length === 0 && !isSearching && !error && (
            <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
              输入搜索模式并点击"搜索"开始
            </div>
          )}

          {results.length > 0 && (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 dark:bg-gray-750 text-xs text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="text-left px-4 py-1.5 font-medium">名称</th>
                  <th className="text-left px-2 py-1.5 font-medium w-[180px]">路径</th>
                  <th className="text-right px-2 py-1.5 font-medium w-[80px]">大小</th>
                  <th className="text-left px-2 py-1.5 font-medium w-[150px]">修改时间</th>
                </tr>
              </thead>
              <tbody>
                {results.map((item, idx) => (
                  <tr
                    key={idx}
                    onDoubleClick={() => handleRowDoubleClick(item)}
                    className="hover:bg-teal-50 dark:hover:bg-teal-900/20 cursor-pointer border-b border-gray-100 dark:border-gray-700/50"
                    title={item.path}
                  >
                    <td className="px-4 py-1 text-gray-900 dark:text-gray-100">
                      <span className="mr-1.5">{item.isDirectory ? "📁" : "📄"}</span>
                      {item.name}
                      {item.matchLine && (
                        <span className="block text-xs text-gray-400 dark:text-gray-500 truncate mt-0.5 font-mono">
                          {item.matchLine}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1 text-xs text-gray-400 dark:text-gray-500 truncate font-mono max-w-[180px]">
                      {truncPath(item.path)}
                    </td>
                    <td className="px-2 py-1 text-right text-gray-500 dark:text-gray-400 tabular-nums">
                      {item.isDirectory ? "" : fmtSize(item.size)}
                    </td>
                    <td className="px-2 py-1 text-xs text-gray-500 dark:text-gray-400">
                      {fmtTime(item.mtime)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 子组件：选项开关
// ---------------------------------------------------------------------------

interface ToggleOptionProps {
  label: string;
  checked: boolean;
  onChange: () => void;
}

const ToggleOption: React.FC<ToggleOptionProps> = ({ label, checked, onChange }) => (
  <label className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300 cursor-pointer select-none">
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className="rounded border-gray-300 dark:border-gray-600 text-teal-500 focus:ring-teal-500 h-3.5 w-3.5"
    />
    {label}
  </label>
);

export default SearchDialog;
