import React, { useState, useCallback, useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

/** 重命名模式参数（与 rename-bridge RenamePattern 一致） */
export interface RenamePattern {
  search: string;
  replace: string;
  useRegex: boolean;
  caseSensitive: boolean;
  counterStart: number;
  counterStep: number;
  counterDigits: number;
  extensionHandling: string;
}

/** 重命名预览结果 */
export interface RenamePreview {
  originalName: string;
  newName: string;
  hasConflict: boolean;
}

/** 重命名执行参数 */
export interface RenamePair {
  oldPath: string;
  newName: string;
}

/** 重命名执行结果 */
export interface RenameResult {
  oldPath: string;
  newName: string;
  success: boolean;
  error: string | null;
}

export interface MultiRenameDialogProps {
  /** 待重命名文件的完整路径列表 */
  files: string[];
  /** 调用后端预览接口 */
  onPreview: (files: string[], pattern: RenamePattern) => Promise<RenamePreview[]>;
  /** 调用后端执行接口 */
  onExecute: (renames: RenamePair[]) => Promise<RenameResult[]>;
  /** 调用后端撤销接口 */
  onUndo: () => Promise<RenameResult[]>;
  /** 是否存在可撤销的历史记录 */
  hasUndoLog: boolean;
  /** 关闭对话框 */
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 默认重命名模式 */
const DEFAULT_PATTERN: RenamePattern = {
  search: "",
  replace: "",
  useRegex: false,
  caseSensitive: false,
  counterStart: 1,
  counterStep: 1,
  counterDigits: 3,
  extensionHandling: "keep",
};

/** 扩展名处理选项 */
const EXT_OPTIONS = [
  { value: "keep", label: "保持原扩展名" },
  { value: "remove", label: "移除扩展名" },
] as const;

/** 预览请求的防抖延迟（毫秒） */
const DEBOUNCE_MS = 200;

// ---------------------------------------------------------------------------
// 辅助：提取文件名
// ---------------------------------------------------------------------------

function basename(filePath: string): string {
  const sep = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
  return sep >= 0 ? filePath.slice(sep + 1) : filePath;
}

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const MultiRenameDialog: React.FC<MultiRenameDialogProps> = ({
  files,
  onPreview,
  onExecute,
  onUndo,
  hasUndoLog,
  onClose,
}) => {
  const [pattern, setPattern] = useState<RenamePattern>(DEFAULT_PATTERN);
  const [previews, setPreviews] = useState<RenamePreview[]>([]);
  const [isExecuting, setIsExecuting] = useState(false);
  const [results, setResults] = useState<RenameResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [customExt, setCustomExt] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // 打开时聚焦搜索输入框
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  /** 更新 pattern 中单个字段 */
  const updateField = useCallback(
    <K extends keyof RenamePattern>(key: K, value: RenamePattern[K]) => {
      setPattern((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  // 防抖请求预览
  useEffect(() => {
    if (files.length === 0) return;

    const timer = setTimeout(async () => {
      try {
        setError(null);
        const result = await onPreview(files, pattern);
        setPreviews(result);
      } catch (err) {
        setError(String(err));
        setPreviews([]);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [files, pattern, onPreview]);

  /** 执行重命名 */
  const handleExecute = useCallback(async () => {
    if (previews.length === 0) return;

    const hasConflict = previews.some((p) => p.hasConflict);
    if (hasConflict) {
      const ok = window.confirm(
        "存在命名冲突，继续执行可能覆盖文件。是否确认？"
      );
      if (!ok) return;
    }

    setIsExecuting(true);
    setError(null);
    try {
      const renames: RenamePair[] = files.map((filePath, i) => ({
        oldPath: filePath,
        newName: previews[i]?.newName ?? basename(filePath),
      }));
      const res = await onExecute(renames);
      setResults(res);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsExecuting(false);
    }
  }, [files, previews, onExecute]);

  /** 撤销上次重命名 */
  const handleUndo = useCallback(async () => {
    setIsExecuting(true);
    setError(null);
    try {
      const res = await onUndo();
      setResults(res);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsExecuting(false);
    }
  }, [onUndo]);

  /** Escape 关闭 */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    [onClose]
  );

  /** 扩展名处理切换 */
  const handleExtChange = useCallback(
    (value: string) => {
      if (value === "custom") {
        updateField("extensionHandling", customExt || "keep");
      } else {
        updateField("extensionHandling", value);
      }
    },
    [customExt, updateField]
  );

  const hasAnyConflict = previews.some((p) => p.hasConflict);
  const successCount = results?.filter((r) => r.success).length ?? 0;
  const failCount = results?.filter((r) => !r.success).length ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="w-[800px] max-h-[90vh] flex flex-col rounded-lg bg-white shadow-2xl dark:bg-gray-800"
        onKeyDown={handleKeyDown}
      >
        {/* ---- 标题栏 ---- */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            批量重命名工具
            <span className="ml-2 text-sm font-normal text-gray-400">
              ({files.length} 个文件)
            </span>
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl leading-none"
            title="关闭 (Esc)"
          >
            &times;
          </button>
        </div>

        {/* ---- 参数区 ---- */}
        <div className="px-6 pb-4 space-y-3 flex-shrink-0">
          {/* 搜索/替换 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                搜索（留空则替换字段作为名称模板）
              </label>
              <input
                ref={searchRef}
                type="text"
                value={pattern.search}
                onChange={(e) => updateField("search", e.target.value)}
                placeholder="搜索文件名中的文本..."
                className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                替换（支持 [N] 原名、[C] 计数器）
              </label>
              <input
                type="text"
                value={pattern.replace}
                onChange={(e) => updateField("replace", e.target.value)}
                placeholder="替换为... 例: [N]-[C]"
                className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* 搜索选项 */}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <ToggleOption
              label="正则表达式"
              checked={pattern.useRegex}
              onChange={() => updateField("useRegex", !pattern.useRegex)}
            />
            <ToggleOption
              label="区分大小写"
              checked={pattern.caseSensitive}
              onChange={() => updateField("caseSensitive", !pattern.caseSensitive)}
            />
          </div>

          {/* 计数器设置 */}
          <div className="flex items-end gap-4">
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                计数器起始值
              </label>
              <input
                type="number"
                min={0}
                value={pattern.counterStart}
                onChange={(e) =>
                  updateField("counterStart", Math.max(0, parseInt(e.target.value) || 0))
                }
                className="w-24 px-2 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                步长
              </label>
              <input
                type="number"
                min={1}
                value={pattern.counterStep}
                onChange={(e) =>
                  updateField("counterStep", Math.max(1, parseInt(e.target.value) || 1))
                }
                className="w-20 px-2 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                位数
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={pattern.counterDigits}
                onChange={(e) =>
                  updateField(
                    "counterDigits",
                    Math.min(10, Math.max(1, parseInt(e.target.value) || 1))
                  )
                }
                className="w-20 px-2 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 tabular-nums"
              />
            </div>
          </div>

          {/* 扩展名处理 */}
          <div className="flex items-end gap-3">
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                扩展名处理
              </label>
              <select
                value={
                  pattern.extensionHandling === "keep" || pattern.extensionHandling === "remove"
                    ? pattern.extensionHandling
                    : "custom"
                }
                onChange={(e) => handleExtChange(e.target.value)}
                className="px-2 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {EXT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value="custom">自定义扩展名</option>
              </select>
            </div>
            {pattern.extensionHandling !== "keep" &&
              pattern.extensionHandling !== "remove" && (
                <input
                  type="text"
                  value={customExt}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomExt(val);
                    updateField("extensionHandling", val);
                  }}
                  placeholder="例: png"
                  className="w-28 px-2 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              )}
          </div>
        </div>

        {/* ---- 预览进度条（防抖期间） ---- */}
        {files.length > 0 && previews.length === 0 && !error && (
          <div className="h-0.5 mx-6 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden flex-shrink-0">
            <div className="h-full bg-teal-500 animate-pulse w-full" />
          </div>
        )}

        {/* ---- 错误信息 ---- */}
        {error && (
          <div className="mx-6 mb-2 text-xs text-red-500">{error}</div>
        )}

        {/* ---- 预览表格 ---- */}
        <div className="flex-1 min-h-0 overflow-y-auto border-t border-gray-200 dark:border-gray-700">
          {previews.length > 0 && !results && (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 dark:bg-gray-750 text-xs text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="text-center px-2 py-1.5 font-medium w-10">#</th>
                  <th className="text-left px-4 py-1.5 font-medium">原始文件名</th>
                  <th className="text-center px-2 py-1.5 font-medium w-8">→</th>
                  <th className="text-left px-4 py-1.5 font-medium">新文件名</th>
                </tr>
              </thead>
              <tbody>
                {previews.map((item, idx) => (
                  <tr
                    key={idx}
                    className={`border-b border-gray-100 dark:border-gray-700/50 ${
                      item.hasConflict
                        ? "bg-red-50 dark:bg-red-900/20"
                        : "hover:bg-teal-50 dark:hover:bg-teal-900/10"
                    }`}
                  >
                    <td className="text-center px-2 py-1 text-gray-400 tabular-nums text-xs">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-1 text-gray-600 dark:text-gray-400 font-mono text-xs truncate max-w-[260px]">
                      {item.originalName}
                    </td>
                    <td className="text-center px-2 py-1 text-gray-300 dark:text-gray-600">
                      →
                    </td>
                    <td
                      className={`px-4 py-1 font-mono text-xs truncate max-w-[260px] ${
                        item.hasConflict
                          ? "text-red-600 dark:text-red-400 font-semibold"
                          : item.newName !== item.originalName
                            ? "text-teal-700 dark:text-teal-300"
                            : "text-gray-500 dark:text-gray-400"
                      }`}
                    >
                      {item.newName}
                      {item.hasConflict && (
                        <span className="ml-1.5 text-red-500 text-[10px]">冲突</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* 执行结果 */}
          {results && (
            <div className="p-6 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                {successCount > 0 && (
                  <span className="text-green-600 dark:text-green-400">
                    成功 {successCount} 项
                  </span>
                )}
                {failCount > 0 && (
                  <span className="text-red-600 dark:text-red-400">
                    失败 {failCount} 项
                  </span>
                )}
              </div>
              {results
                .filter((r) => !r.success)
                .map((r, idx) => (
                  <div
                    key={idx}
                    className="text-xs text-red-500 dark:text-red-400 font-mono"
                  >
                    {basename(r.oldPath)}: {r.error}
                  </div>
                ))}
            </div>
          )}

          {/* 空状态 */}
          {files.length === 0 && (
            <div className="flex items-center justify-center h-32 text-sm text-gray-400">
              请先选中需要重命名的文件
            </div>
          )}
        </div>

        {/* ---- 底部操作栏 ---- */}
        <div className="flex items-center gap-2 px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
          {!results ? (
            <>
              <button
                onClick={handleExecute}
                disabled={
                  isExecuting || previews.length === 0 || previews.every(
                    (p) => p.newName === p.originalName
                  )
                }
                className="px-5 py-1.5 rounded bg-teal-500 hover:bg-teal-600 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
              >
                {isExecuting ? "执行中..." : "执行重命名"}
              </button>
              <button
                onClick={handleUndo}
                disabled={!hasUndoLog || isExecuting}
                className="px-5 py-1.5 rounded bg-amber-500 hover:bg-amber-600 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
                title="撤销上次批量重命名"
              >
                撤销上次
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setResults(null);
                setPreviews([]);
              }}
              className="px-5 py-1.5 rounded bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors"
            >
              继续重命名
            </button>
          )}
          <button
            onClick={onClose}
            className="px-5 py-1.5 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
          >
            关闭
          </button>

          {/* 冲突提示 */}
          {hasAnyConflict && !results && (
            <span className="ml-auto text-xs text-red-500">
              存在 {previews.filter((p) => p.hasConflict).length} 处命名冲突
            </span>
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

export default MultiRenameDialog;
