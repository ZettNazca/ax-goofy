import React from "react";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

export interface ConflictDialogProps {
  sourcePath: string;
  destPath: string;
  sourceSize: number;
  destSize: number;
  sourceMtime: number;
  destMtime: number;
  onOverwrite: () => void;
  onSkip: () => void;
  onAutoRename: () => void;
  onOverwriteAll: () => void;
  onSkipAll: () => void;
}

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(epochSeconds: number): string {
  if (epochSeconds === 0) return "未知";
  return new Date(epochSeconds * 1000).toLocaleString();
}

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() || path;
}

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const ConflictDialog: React.FC<ConflictDialogProps> = ({
  sourcePath,
  destPath,
  sourceSize,
  destSize,
  sourceMtime,
  destMtime,
  onOverwrite,
  onSkip,
  onAutoRename,
  onOverwriteAll,
  onSkipAll,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-[520px] rounded-lg bg-white shadow-2xl dark:bg-gray-800 p-6">
        {/* 标题 */}
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
          ⚠️ 文件冲突
        </h2>

        <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
          目标位置已存在同名文件{" "}
          <span className="font-mono font-semibold">{fileName(destPath)}</span>
          ，请选择处理方式：
        </p>

        {/* 文件对比 */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          {/* 源文件 */}
          <div className="rounded border border-gray-200 dark:border-gray-700 p-3">
            <p className="text-xs font-semibold text-teal-600 dark:text-teal-400 mb-2">
              源文件
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate" title={sourcePath}>
              {sourcePath}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              大小: {formatBytes(sourceSize)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              修改: {formatDate(sourceMtime)}
            </p>
          </div>
          {/* 目标文件 */}
          <div className="rounded border border-gray-200 dark:border-gray-700 p-3">
            <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 mb-2">
              目标文件
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate" title={destPath}>
              {destPath}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              大小: {formatBytes(destSize)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              修改: {formatDate(destMtime)}
            </p>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="flex flex-wrap gap-2 justify-end">
          <button
            onClick={onOverwrite}
            className="px-3 py-1.5 rounded bg-red-500 hover:bg-red-600 text-white text-sm font-medium transition-colors"
          >
            覆盖
          </button>
          <button
            onClick={onSkip}
            className="px-3 py-1.5 rounded bg-gray-300 hover:bg-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
          >
            跳过
          </button>
          <button
            onClick={onAutoRename}
            className="px-3 py-1.5 rounded bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors"
          >
            自动重命名
          </button>
          <div className="w-full border-t border-gray-200 dark:border-gray-700 my-1" />
          <button
            onClick={onOverwriteAll}
            className="px-3 py-1.5 rounded border border-red-400 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs font-medium transition-colors"
          >
            全部覆盖
          </button>
          <button
            onClick={onSkipAll}
            className="px-3 py-1.5 rounded border border-gray-400 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-medium transition-colors"
          >
            全部跳过
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConflictDialog;
