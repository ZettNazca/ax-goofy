import React, { useCallback } from "react";

/** 删除方式 */
export const DELETE_TO_TRASH = "trash" as const;
export const DELETE_PERMANENT = "permanent" as const;

export type DeleteConfirmChoice =
  | typeof DELETE_TO_TRASH
  | typeof DELETE_PERMANENT;

export interface DeleteConfirmDialogProps {
  /** 待删除项的完整路径（用于展示） */
  paths: string[];
  /** 默认高亮：false = 回收站，true = 永久删除（如 Shift+F8） */
  preferPermanent?: boolean;
  onConfirm: (choice: DeleteConfirmChoice) => void;
  onCancel: () => void;
}

/** 从路径取展示用文件名 */
const basename = (filePath: string): string => {
  const norm = filePath.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/");
  return idx >= 0 ? norm.slice(idx + 1) : filePath;
};

const DeleteConfirmDialog: React.FC<DeleteConfirmDialogProps> = ({
  paths,
  preferPermanent = false,
  onConfirm,
  onCancel,
}) => {
  const count = paths.length;
  const preview = paths.slice(0, 5).map(basename);
  const more = count > preview.length ? count - preview.length : 0;

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    },
    [onCancel]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
      data-testid="delete-confirm-dialog"
      onKeyDown={handleKeyDown}
    >
      <div className="w-[440px] max-w-[92vw] rounded-lg bg-white shadow-2xl dark:bg-gray-800 p-6">
        <h2
          id="delete-confirm-title"
          className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2"
        >
          确认删除
        </h2>

        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
          将删除 <strong>{count}</strong> 个项目，请选择方式：
        </p>

        <ul className="text-xs text-gray-500 dark:text-gray-400 mb-4 max-h-28 overflow-y-auto list-disc pl-4 space-y-0.5">
          {preview.map((name) => (
            <li key={name} className="truncate" title={name}>
              {name}
            </li>
          ))}
          {more > 0 && <li>… 另有 {more} 项</li>}
        </ul>

        <div className="flex flex-col sm:flex-row gap-2 justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors order-3 sm:order-1 sm:mr-auto"
          >
            取消
          </button>
          <button
            type="button"
            autoFocus={!preferPermanent}
            onClick={() => onConfirm(DELETE_TO_TRASH)}
            className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium transition-colors order-1"
          >
            移到回收站
          </button>
          <button
            type="button"
            autoFocus={preferPermanent}
            onClick={() => onConfirm(DELETE_PERMANENT)}
            className="px-4 py-2 rounded bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors order-2"
          >
            永久删除
          </button>
        </div>

        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-3">
          快捷键：F8 / Del → 回收站；Shift+F8 / Shift+Del → 永久删除（仍须确认）
        </p>
      </div>
    </div>
  );
};

export default DeleteConfirmDialog;
