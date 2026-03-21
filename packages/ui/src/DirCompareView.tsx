import React, { useState, useCallback, useMemo } from "react";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

/** 对比状态值（与 sync-bridge COMPARE_STATUS 对应） */
const STATUS_LEFT_ONLY = "left_only";
const STATUS_RIGHT_ONLY = "right_only";
const STATUS_IDENTICAL = "identical";
const STATUS_DIFFERENT = "different";
const STATUS_NEWER_LEFT = "newer_left";
const STATUS_NEWER_RIGHT = "newer_right";

type CompareStatus =
  | typeof STATUS_LEFT_ONLY
  | typeof STATUS_RIGHT_ONLY
  | typeof STATUS_IDENTICAL
  | typeof STATUS_DIFFERENT
  | typeof STATUS_NEWER_LEFT
  | typeof STATUS_NEWER_RIGHT;

/** 同步动作值 */
const ACTION_COPY_TO_RIGHT = "copy_to_right";
const ACTION_COPY_TO_LEFT = "copy_to_left";
const ACTION_DELETE_LEFT = "delete_left";
const ACTION_DELETE_RIGHT = "delete_right";
const ACTION_SKIP = "skip";

type SyncActionType =
  | typeof ACTION_COPY_TO_RIGHT
  | typeof ACTION_COPY_TO_LEFT
  | typeof ACTION_DELETE_LEFT
  | typeof ACTION_DELETE_RIGHT
  | typeof ACTION_SKIP;

/** 单条对比结果 */
export interface DirCompareEntry {
  name: string;
  relativePath: string;
  leftSize: number | null;
  rightSize: number | null;
  leftMtime: number | null;
  rightMtime: number | null;
  status: CompareStatus;
}

/** 对比选项 */
export interface DirCompareOptions {
  byContent: boolean;
  bySize: boolean;
  byDate: boolean;
  ignoreHidden: boolean;
}

export interface DirCompareViewProps {
  /** 左侧目录路径 */
  leftDir: string;
  /** 右侧目录路径 */
  rightDir: string;
  /** 是否正在对比 */
  isComparing: boolean;
  /** 对比结果列表 */
  entries: DirCompareEntry[];
  /** 每条条目的同步动作映射 */
  actions: Record<string, SyncActionType>;
  /** 当前状态筛选器 */
  statusFilter: CompareStatus | null;
  /** 是否正在同步 */
  isSyncing: boolean;
  /** 同步结果 */
  syncResult: { successCount: number; failCount: number; errors: string[] } | null;
  /** 错误信息 */
  error: string | null;
  /** 执行目录对比 */
  onCompare: (left: string, right: string, options: DirCompareOptions) => void;
  /** 设置单条同步动作 */
  onSetAction: (relativePath: string, action: SyncActionType) => void;
  /** 设置状态筛选器 */
  onSetFilter: (filter: CompareStatus | null) => void;
  /** 执行同步 */
  onSync: () => void;
  /** 双击文件行打开 diff */
  onOpenDiff: (relativePath: string) => void;
  /** 关闭对话框 */
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 默认对比选项 */
const DEFAULT_OPTIONS: DirCompareOptions = {
  byContent: false,
  bySize: true,
  byDate: true,
  ignoreHidden: false,
};

/** 状态 → 显示标签 */
const STATUS_LABELS: Record<CompareStatus, string> = {
  [STATUS_IDENTICAL]: "相同",
  [STATUS_DIFFERENT]: "不同",
  [STATUS_NEWER_LEFT]: "左侧较新",
  [STATUS_NEWER_RIGHT]: "右侧较新",
  [STATUS_LEFT_ONLY]: "仅左侧",
  [STATUS_RIGHT_ONLY]: "仅右侧",
};

/** 状态 → 行背景色 */
const STATUS_ROW_CLASSES: Record<CompareStatus, string> = {
  [STATUS_IDENTICAL]: "bg-emerald-50 dark:bg-emerald-900/20",
  [STATUS_DIFFERENT]: "bg-amber-50 dark:bg-amber-900/20",
  [STATUS_NEWER_LEFT]: "bg-blue-50 dark:bg-blue-900/20",
  [STATUS_NEWER_RIGHT]: "bg-orange-50 dark:bg-orange-900/20",
  [STATUS_LEFT_ONLY]: "bg-red-50 dark:bg-red-900/20",
  [STATUS_RIGHT_ONLY]: "bg-red-50 dark:bg-red-900/20",
};

/** 状态 → 标签色 */
const STATUS_BADGE_CLASSES: Record<CompareStatus, string> = {
  [STATUS_IDENTICAL]: "bg-emerald-200 text-emerald-800 dark:bg-emerald-800 dark:text-emerald-200",
  [STATUS_DIFFERENT]: "bg-amber-200 text-amber-800 dark:bg-amber-800 dark:text-amber-200",
  [STATUS_NEWER_LEFT]: "bg-blue-200 text-blue-800 dark:bg-blue-800 dark:text-blue-200",
  [STATUS_NEWER_RIGHT]: "bg-orange-200 text-orange-800 dark:bg-orange-800 dark:text-orange-200",
  [STATUS_LEFT_ONLY]: "bg-red-200 text-red-800 dark:bg-red-800 dark:text-red-200",
  [STATUS_RIGHT_ONLY]: "bg-red-200 text-red-800 dark:bg-red-800 dark:text-red-200",
};

/** 同步动作选项 */
const SYNC_ACTION_OPTIONS: { value: SyncActionType; label: string }[] = [
  { value: ACTION_COPY_TO_RIGHT, label: "→ 复制到右侧" },
  { value: ACTION_COPY_TO_LEFT, label: "← 复制到左侧" },
  { value: ACTION_DELETE_LEFT, label: "✕ 删除左侧" },
  { value: ACTION_DELETE_RIGHT, label: "✕ 删除右侧" },
  { value: ACTION_SKIP, label: "⊘ 跳过" },
];

/** 筛选器按钮列表 */
const FILTER_BUTTONS: { value: CompareStatus | null; label: string }[] = [
  { value: null, label: "全部" },
  { value: STATUS_DIFFERENT, label: "不同" },
  { value: STATUS_NEWER_LEFT, label: "左新" },
  { value: STATUS_NEWER_RIGHT, label: "右新" },
  { value: STATUS_LEFT_ONLY, label: "仅左" },
  { value: STATUS_RIGHT_ONLY, label: "仅右" },
  { value: STATUS_IDENTICAL, label: "相同" },
];

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/** 格式化文件大小 */
function fmtSize(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** 格式化时间戳 */
function fmtTime(ms: number | null): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString();
}

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const DirCompareView: React.FC<DirCompareViewProps> = ({
  leftDir,
  rightDir,
  isComparing,
  entries,
  actions,
  statusFilter,
  isSyncing,
  syncResult,
  error,
  onCompare,
  onSetAction,
  onSetFilter,
  onSync,
  onOpenDiff,
  onClose,
}) => {
  const [localLeft, setLocalLeft] = useState(leftDir);
  const [localRight, setLocalRight] = useState(rightDir);
  const [options, setOptions] = useState<DirCompareOptions>(DEFAULT_OPTIONS);

  /** 按筛选条件过滤条目 */
  const filteredEntries = useMemo(
    () =>
      statusFilter
        ? entries.filter((e) => e.status === statusFilter)
        : entries,
    [entries, statusFilter],
  );

  /** 统计各状态数量 */
  const stats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of entries) {
      counts[e.status] = (counts[e.status] || 0) + 1;
    }
    return counts;
  }, [entries]);

  /** 有待执行的同步动作数量 */
  const pendingActions = useMemo(
    () => Object.values(actions).filter((a) => a !== ACTION_SKIP).length,
    [actions],
  );

  const handleCompare = useCallback(() => {
    if (!localLeft.trim() || !localRight.trim()) return;
    onCompare(localLeft.trim(), localRight.trim(), options);
  }, [localLeft, localRight, options, onCompare]);

  const handleToggle = useCallback(
    (key: keyof DirCompareOptions) => {
      setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    [],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "Enter" && !isComparing) {
        handleCompare();
      }
    },
    [onClose, isComparing, handleCompare],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="w-[960px] max-h-[90vh] flex flex-col rounded-lg bg-white shadow-2xl dark:bg-gray-800"
        onKeyDown={handleKeyDown}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            目录同步与对比
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl leading-none"
            title="关闭"
          >
            &times;
          </button>
        </div>

        {/* 目录输入区 */}
        <div className="px-6 pb-3 space-y-2 flex-shrink-0">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                左侧目录
              </label>
              <input
                type="text"
                value={localLeft}
                onChange={(e) => setLocalLeft(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                右侧目录
              </label>
              <input
                type="text"
                value={localRight}
                onChange={(e) => setLocalRight(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
              />
            </div>
          </div>

          {/* 对比选项 */}
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <ToggleOption label="按内容对比" checked={options.byContent} onChange={() => handleToggle("byContent")} />
            <ToggleOption label="按大小对比" checked={options.bySize} onChange={() => handleToggle("bySize")} />
            <ToggleOption label="按日期对比" checked={options.byDate} onChange={() => handleToggle("byDate")} />
            <ToggleOption label="忽略隐藏文件" checked={options.ignoreHidden} onChange={() => handleToggle("ignoreHidden")} />
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleCompare}
              disabled={isComparing || !localLeft.trim() || !localRight.trim()}
              className="px-5 py-1.5 rounded bg-teal-500 hover:bg-teal-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
            >
              {isComparing ? "对比中..." : "开始对比"}
            </button>

            {entries.length > 0 && (
              <button
                onClick={onSync}
                disabled={isSyncing || pendingActions === 0}
                className="px-5 py-1.5 rounded bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
              >
                {isSyncing ? "同步中..." : `同步 (${pendingActions})`}
              </button>
            )}

            <button
              onClick={onClose}
              className="px-5 py-1.5 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
            >
              关闭
            </button>

            {/* 统计信息 */}
            {entries.length > 0 && (
              <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">
                共 {entries.length} 项
                {stats[STATUS_DIFFERENT] ? ` · ${stats[STATUS_DIFFERENT]} 不同` : ""}
                {stats[STATUS_LEFT_ONLY] ? ` · ${stats[STATUS_LEFT_ONLY]} 仅左` : ""}
                {stats[STATUS_RIGHT_ONLY] ? ` · ${stats[STATUS_RIGHT_ONLY]} 仅右` : ""}
              </span>
            )}
          </div>

          {/* 错误提示 */}
          {error && <p className="text-xs text-red-500">{error}</p>}

          {/* 同步结果提示 */}
          {syncResult && (
            <div className={`text-xs px-3 py-2 rounded ${syncResult.failCount > 0 ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"}`}>
              同步完成：成功 {syncResult.successCount} 项
              {syncResult.failCount > 0 && `，失败 ${syncResult.failCount} 项`}
              {syncResult.errors.length > 0 && (
                <ul className="mt-1 list-disc list-inside">
                  {syncResult.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* 对比进度条 */}
        {isComparing && (
          <div className="h-1 mx-6 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden flex-shrink-0">
            <div className="h-full bg-teal-500 animate-pulse w-full" />
          </div>
        )}

        {/* 筛选工具栏 */}
        {entries.length > 0 && (
          <div className="px-6 py-2 flex gap-1.5 flex-shrink-0 border-t border-gray-200 dark:border-gray-700">
            {FILTER_BUTTONS.map((btn) => (
              <button
                key={btn.label}
                onClick={() => onSetFilter(btn.value)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                  statusFilter === btn.value
                    ? "bg-teal-500 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-600 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-300"
                }`}
              >
                {btn.label}
                {btn.value && stats[btn.value] ? ` (${stats[btn.value]})` : ""}
              </button>
            ))}
          </div>
        )}

        {/* 结果表格 */}
        <div className="flex-1 min-h-0 overflow-y-auto border-t border-gray-200 dark:border-gray-700">
          {entries.length === 0 && !isComparing && !error && (
            <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
              输入左右目录路径，点击"开始对比"
            </div>
          )}

          {filteredEntries.length > 0 && (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 dark:bg-gray-750 text-xs text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="text-left px-3 py-1.5 font-medium w-[180px]">文件名</th>
                  <th className="text-left px-2 py-1.5 font-medium">相对路径</th>
                  <th className="text-right px-2 py-1.5 font-medium w-[80px]">左大小</th>
                  <th className="text-right px-2 py-1.5 font-medium w-[80px]">右大小</th>
                  <th className="text-center px-2 py-1.5 font-medium w-[70px]">状态</th>
                  <th className="text-center px-2 py-1.5 font-medium w-[140px]">同步动作</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.relativePath}
                    className={`${STATUS_ROW_CLASSES[entry.status] || ""} hover:brightness-95 dark:hover:brightness-110 cursor-pointer border-b border-gray-100 dark:border-gray-700/50`}
                    onDoubleClick={() => onOpenDiff(entry.relativePath)}
                    title={`双击查看文件 diff: ${entry.relativePath}`}
                  >
                    <td className="px-3 py-1 text-gray-900 dark:text-gray-100 truncate max-w-[180px]">
                      {entry.name}
                    </td>
                    <td className="px-2 py-1 text-xs text-gray-500 dark:text-gray-400 truncate font-mono">
                      {entry.relativePath}
                    </td>
                    <td className="px-2 py-1 text-right text-gray-500 dark:text-gray-400 tabular-nums">
                      {fmtSize(entry.leftSize)}
                    </td>
                    <td className="px-2 py-1 text-right text-gray-500 dark:text-gray-400 tabular-nums">
                      {fmtSize(entry.rightSize)}
                    </td>
                    <td className="px-2 py-1 text-center">
                      <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${STATUS_BADGE_CLASSES[entry.status] || ""}`}>
                        {STATUS_LABELS[entry.status] || entry.status}
                      </span>
                    </td>
                    <td className="px-2 py-1 text-center">
                      <select
                        value={actions[entry.relativePath] || ACTION_SKIP}
                        onChange={(e) => onSetAction(entry.relativePath, e.target.value as SyncActionType)}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs px-1 py-0.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        {SYNC_ACTION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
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

export default DirCompareView;
