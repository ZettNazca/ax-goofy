import React, { useState, useCallback, useRef, useEffect } from "react";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

export interface CreateDirDialogProps {
  /** 当前目录路径（显示用） */
  currentPath: string;
  /** 确认创建回调 */
  onCreate: (name: string) => void;
  /** 取消回调 */
  onCancel: () => void;
}

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const CreateDirDialog: React.FC<CreateDirDialogProps> = ({
  currentPath,
  onCreate,
  onCancel,
}) => {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const INVALID_CHARS = /[<>:"/\\|?*\x00-\x1f]/;

  const handleSubmit = useCallback(() => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("文件夹名称不能为空");
      return;
    }
    if (INVALID_CHARS.test(trimmed)) {
      setError("名称包含非法字符");
      return;
    }
    onCreate(trimmed);
  }, [name, onCreate]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      data-testid="create-dir-dialog"
    >
      <div className="w-[420px] rounded-lg bg-white shadow-2xl dark:bg-gray-800 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
          📁 新建文件夹
        </h2>

        <p className="text-xs text-gray-400 dark:text-gray-500 mb-4 truncate" title={currentPath}>
          位置: {currentPath}
        </p>

        <input
          ref={inputRef}
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          onKeyDown={handleKeyDown}
          placeholder="输入文件夹名称"
          className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 mb-2"
        />

        {error && (
          <p className="text-xs text-red-500 mb-2">{error}</p>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onCancel}
            className="px-4 py-1.5 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            className="px-4 py-1.5 rounded bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors"
          >
            创建
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateDirDialog;
