import React from "react";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

export interface ProgressDialogProps {
  /** 操作类型 */
  type: "copy" | "move" | "delete";
  /** 当前正在处理的文件路径 */
  currentFile: string;
  /** 已完成字节 */
  bytesDone: number;
  /** 总字节 */
  bytesTotal: number;
  /** 已完成文件数 */
  filesDone: number;
  /** 总文件数 */
  filesTotal: number;
  /** 传输速度 bytes/s */
  speedBps: number;
  /** 预估剩余秒数 */
  etaSeconds: number;
  /** 取消回调 */
  onCancel: () => void;
}

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

const OP_LABELS: Record<string, string> = {
  copy: "复制",
  move: "移动",
  delete: "删除",
};

const OP_ICONS: Record<string, string> = {
  copy: "📋",
  move: "📦",
  delete: "🗑️",
};

/** 格式化字节为可读字符串 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** 格式化秒为 mm:ss */
function formatEta(seconds: number): string {
  if (seconds <= 0) return "--:--";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** 截断过长路径，保留首尾 */
function truncatePath(path: string, maxLen: number = 60): string {
  if (path.length <= maxLen) return path;
  const head = path.slice(0, 20);
  const tail = path.slice(-35);
  return `${head}...${tail}`;
}

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const ProgressDialog: React.FC<ProgressDialogProps> = ({
  type,
  currentFile,
  bytesDone,
  bytesTotal,
  filesDone,
  filesTotal,
  speedBps,
  etaSeconds,
  onCancel,
}) => {
  const percent =
    bytesTotal > 0 ? Math.min(100, Math.round((bytesDone / bytesTotal) * 100)) : 0;
  const filePercent =
    filesTotal > 0
      ? Math.min(100, Math.round((filesDone / filesTotal) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-[480px] rounded-lg bg-white shadow-2xl dark:bg-gray-800 p-6">
        {/* 标题 */}
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl">{OP_ICONS[type]}</span>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            正在{OP_LABELS[type]}...
          </h2>
        </div>

        {/* 当前文件 */}
        <p
          className="text-sm text-gray-500 dark:text-gray-400 mb-3 truncate font-mono"
          title={currentFile}
        >
          {truncatePath(currentFile)}
        </p>

        {/* 整体进度 */}
        <div className="mb-2">
          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
            <span>
              文件 {filesDone}/{filesTotal}
            </span>
            <span>{filePercent}%</span>
          </div>
          <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-500 transition-all duration-200"
              style={{ width: `${filePercent}%` }}
            />
          </div>
        </div>

        {/* 字节进度 */}
        {type !== "delete" && (
          <div className="mb-4">
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
              <span>
                {formatBytes(bytesDone)} / {formatBytes(bytesTotal)}
              </span>
              <span>{percent}%</span>
            </div>
            <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-200"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}

        {/* 速度和 ETA */}
        <div className="flex justify-between text-xs text-gray-400 dark:text-gray-500 mb-4">
          {type !== "delete" && <span>{formatBytes(speedBps)}/s</span>}
          <span>剩余 {formatEta(etaSeconds)}</span>
        </div>

        {/* 取消按钮 */}
        <div className="flex justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-1.5 rounded bg-red-500 hover:bg-red-600 text-white text-sm font-medium transition-colors"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProgressDialog;
