import React, { useState } from "react";
import type { PendingQueuedOp } from "../app/fileOpsSlice";

const KIND_LABEL: Record<PendingQueuedOp["kind"], string> = {
  copy: "复制",
  move: "移动",
  delete: "删除",
};

export interface TransferQueuePanelProps {
  pending: PendingQueuedOp[];
  activeLabel: string | null;
  conflictPaused: boolean;
  onRemovePending: (queueId: string) => void;
}

/**
 * RFC-013：展示等待中的传输任务；当前进行中的任务仍由 ProgressDialog 显示。
 */
const TransferQueuePanel: React.FC<TransferQueuePanelProps> = ({
  pending,
  activeLabel,
  conflictPaused,
  onRemovePending,
}) => {
  const [open, setOpen] = useState(false);

  const segments: string[] = [];
  if (pending.length > 0) segments.push(`排队 ${pending.length}`);
  if (activeLabel) segments.push(activeLabel);
  if (conflictPaused) segments.push("冲突暂停");
  if (segments.length === 0) return null;

  const summary = segments.join(" · ");

  return (
    <div className="fixed bottom-8 right-4 z-40 max-w-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full text-left px-3 py-2 rounded-lg shadow-lg bg-gray-900/90 text-white text-xs font-medium hover:bg-gray-800 transition-colors"
      >
        {summary}
        {open ? " ▲" : " ▼"}
      </button>
      {open && (
        <div className="mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-xl max-h-64 overflow-y-auto">
          {conflictPaused && (
            <div className="px-3 py-2 text-xs text-amber-700 dark:text-amber-300 border-b border-gray-100 dark:border-gray-700">
              请在冲突对话框中选择处理方式，完成后将继续队列。
            </div>
          )}
          {activeLabel && (
            <div className="px-3 py-2 text-xs text-teal-700 dark:text-teal-300 border-b border-gray-100 dark:border-gray-700">
              进行中：{activeLabel}
            </div>
          )}
          {pending.length === 0 && (
            <div className="px-3 py-2 text-xs text-gray-500">无排队任务</div>
          )}
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {pending.map((q) => (
              <li
                key={q.queueId}
                className="px-3 py-2 flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-gray-800 dark:text-gray-100">
                    {KIND_LABEL[q.kind]}
                  </span>
                  <span className="text-gray-500 dark:text-gray-400 ml-1">
                    {q.sources.length} 项
                  </span>
                  {q.destDir && (
                    <p className="text-gray-400 dark:text-gray-500 truncate mt-0.5 font-mono">
                      → {q.destDir}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemovePending(q.queueId)}
                  className="shrink-0 text-red-500 hover:text-red-600 text-xs"
                >
                  移除
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default TransferQueuePanel;
