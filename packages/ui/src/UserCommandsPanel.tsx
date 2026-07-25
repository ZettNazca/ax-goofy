import React, { useState } from "react";

/** 用户保存的一行命令 */
export interface UserCommandItem {
  id: string;
  name: string;
  command: string;
  sortOrder: number;
}

export interface UserCommandsPanelProps {
  commands: UserCommandItem[];
  isRunning: boolean;
  onRun: (command: string) => void;
  onSaveCommands: (commands: UserCommandItem[]) => void;
}

const UserCommandsPanel: React.FC<UserCommandsPanelProps> = ({
  commands,
  isRunning,
  onRun,
  onSaveCommands,
}) => {
  const [managerOpen, setManagerOpen] = useState(false);
  const [draft, setDraft] = useState<UserCommandItem[]>([]);
  const [newName, setNewName] = useState("");
  const [newCommand, setNewCommand] = useState("");

  const sorted = [...commands].sort((a, b) => a.sortOrder - b.sortOrder);

  const openManager = () => {
    setDraft(sorted.map((c) => ({ ...c })));
    setNewName("");
    setNewCommand("");
    setManagerOpen(true);
  };

  const persistDraft = () => {
    onSaveCommands(draft);
    setManagerOpen(false);
  };

  const addDraft = () => {
    const name = newName.trim();
    const command = newCommand.trim();
    if (!name || !command) return;
    setDraft((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name,
        command,
        sortOrder: prev.length,
      },
    ]);
    setNewName("");
    setNewCommand("");
  };

  const removeDraft = (id: string) => {
    setDraft((prev) =>
      prev
        .filter((c) => c.id !== id)
        .map((c, i) => ({ ...c, sortOrder: i })),
    );
  };

  return (
    <>
      <div
        className="flex items-center gap-1 px-2 py-1 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs shrink-0"
        data-testid="user-commands-panel"
      >
        <span className="text-gray-500 dark:text-gray-400 mr-1 shrink-0">
          用户命令
        </span>
        <div className="flex flex-wrap gap-1 flex-1 min-w-0">
          {sorted.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isRunning}
              title={item.command}
              data-testid={`user-command-${item.id}`}
              className="px-2 py-0.5 rounded bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 truncate max-w-[10rem]"
              onClick={() => onRun(item.command)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="px-2 py-0.5 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 shrink-0"
          onClick={openManager}
          data-testid="user-commands-manage"
        >
          管理…
        </button>
      </div>

      {managerOpen && (
        <div
          className="fixed inset-0 z-[180] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="管理用户命令"
        >
          <div className="w-full max-w-lg rounded-lg bg-white dark:bg-gray-900 shadow-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              用户命令（一行 shell）
            </h2>
            <ul className="max-h-48 overflow-y-auto space-y-1 text-sm">
              {draft.length === 0 && (
                <li className="text-gray-500">暂无命令，在下方添加。</li>
              )}
              {draft.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-1 border-b border-gray-100 dark:border-gray-800"
                >
                  <span className="font-medium truncate">{item.name}</span>
                  <code className="text-xs text-gray-600 dark:text-gray-400 truncate flex-1">
                    {item.command}
                  </code>
                  <button
                    type="button"
                    className="text-red-600 hover:underline shrink-0"
                    onClick={() => removeDraft(item.id)}
                  >
                    删除
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input
                className="flex-1 px-2 py-1 text-sm border rounded dark:bg-gray-800 dark:border-gray-600"
                placeholder="显示名称"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                data-testid="user-command-new-name"
              />
              <input
                className="flex-[2] px-2 py-1 text-sm border rounded dark:bg-gray-800 dark:border-gray-600 font-mono"
                placeholder="shell 命令，如 ls -la"
                value={newCommand}
                onChange={(e) => setNewCommand(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addDraft();
                }}
                data-testid="user-command-new-cmd"
              />
              <button
                type="button"
                className="px-3 py-1 text-sm rounded bg-teal-600 text-white"
                onClick={addDraft}
              >
                添加
              </button>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="px-3 py-1 text-sm rounded border dark:border-gray-600"
                onClick={() => setManagerOpen(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="px-3 py-1 text-sm rounded bg-teal-600 text-white"
                onClick={persistDraft}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UserCommandsPanel;
