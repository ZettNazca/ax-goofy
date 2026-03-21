import React, { useRef, useEffect } from "react";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 单行输出 */
export interface OutputLine {
  stream: "stdout" | "stderr";
  text: string;
  timestamp: number;
}

/** CommandBar 组件属性 */
export interface CommandBarProps {
  /** 当前工作目录 */
  cwd: string;
  /** 是否可见 */
  visible?: boolean;
  /** 当前输入值 */
  inputValue: string;
  /** 输入值变更回调 */
  onInputChange: (value: string) => void;
  /** 执行命令回调 */
  onExecute: () => void;
  /** 终止运行中命令回调 */
  onKill: () => void;
  /** 打开外部终端回调 */
  onOpenTerminal: () => void;
  /** 是否有命令正在运行 */
  isRunning: boolean;
  /** 输出行列表 */
  outputLines: OutputLine[];
  /** 输出面板是否展开 */
  outputExpanded: boolean;
  /** 切换输出面板回调 */
  onToggleOutput: () => void;
  /** 清除输出回调 */
  onClearOutput: () => void;
  /** 键盘事件回调（历史导航、Ctrl+C 等） */
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  /** 输入框 ref（供外部聚焦） */
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/** 缩短路径显示：替换 home 目录为 ~ */
const shortenPath = (path: string): string => {
  if (!path) return "";
  const home =
    typeof window !== "undefined"
      ? (window as unknown as Record<string, string>).__HOME_DIR__
      : undefined;
  if (home && path.startsWith(home)) {
    return "~" + path.slice(home.length);
  }
  const parts = path.split("/").filter(Boolean);
  if (parts.length <= 3) return path;
  return "…/" + parts.slice(-2).join("/");
};

// ---------------------------------------------------------------------------
// 输出面板子组件
// ---------------------------------------------------------------------------

const OutputPanel: React.FC<{
  lines: OutputLine[];
  expanded: boolean;
  onToggle: () => void;
  onClear: () => void;
}> = ({ lines, expanded, onToggle, onClear }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  // 自动滚动到最新输出
  useEffect(() => {
    if (expanded && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines.length, expanded]);

  if (!expanded || lines.length === 0) return null;

  return (
    <div className="border-t border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 flex flex-col">
      {/* 工具栏 */}
      <div className="flex items-center justify-between px-2 py-0.5 border-b border-gray-200 dark:border-gray-700">
        <span className="text-[10px] text-gray-400 dark:text-gray-500 select-none">
          输出 ({lines.length} 行)
        </span>
        <div className="flex gap-1">
          <button
            onClick={onClear}
            className="text-[10px] px-1.5 py-0 rounded text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700"
            title="清除输出"
          >
            清除
          </button>
          <button
            onClick={onToggle}
            className="text-[10px] px-1.5 py-0 rounded text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700"
            title="折叠面板"
          >
            收起
          </button>
        </div>
      </div>
      {/* 输出内容 */}
      <div
        ref={scrollRef}
        className="overflow-y-auto max-h-48 min-h-[4rem] px-2 py-1 font-mono text-xs leading-relaxed select-text"
      >
        {lines.map((line, idx) => (
          <div
            key={idx}
            className={
              line.stream === "stderr"
                ? "text-red-500 dark:text-red-400 whitespace-pre-wrap break-all"
                : "text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-all"
            }
          >
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// CommandBar 主组件
// ---------------------------------------------------------------------------

const CommandBar: React.FC<CommandBarProps> = ({
  cwd,
  visible = true,
  inputValue,
  onInputChange,
  onExecute,
  onKill,
  onOpenTerminal,
  isRunning,
  outputLines,
  outputExpanded,
  onToggleOutput,
  onClearOutput,
  onKeyDown,
  inputRef: externalRef,
}) => {
  const internalRef = useRef<HTMLInputElement>(null);
  const inputRefToUse = (externalRef ?? internalRef) as React.RefObject<HTMLInputElement>;

  if (!visible) return null;

  return (
    <div className="flex flex-col border-t border-gray-300 dark:border-gray-600">
      {/* 输出面板 */}
      <OutputPanel
        lines={outputLines}
        expanded={outputExpanded}
        onToggle={onToggleOutput}
        onClear={onClearOutput}
      />

      {/* 命令输入栏 */}
      <div className="flex items-center gap-1 px-2 py-1 bg-gray-100 dark:bg-gray-850 dark:bg-opacity-90">
        {/* CWD 标签 */}
        <span
          className="text-[11px] text-teal-700 dark:text-teal-400 font-mono shrink-0 max-w-[200px] truncate cursor-default select-none"
          title={cwd}
        >
          {shortenPath(cwd)}
        </span>

        <span className="text-gray-400 dark:text-gray-500 text-xs select-none">
          $
        </span>

        {/* 输入框 */}
        <input
          ref={inputRefToUse}
          type="text"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
              e.preventDefault();
              onExecute();
            }
            onKeyDown?.(e);
          }}
          placeholder="输入命令..."
          disabled={isRunning}
          className="flex-1 min-w-0 px-2 py-0.5 text-xs font-mono bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:border-teal-500 dark:focus:border-teal-400 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 disabled:opacity-50"
        />

        {/* 执行 / 终止 按钮 */}
        {isRunning ? (
          <button
            onClick={onKill}
            className="shrink-0 px-2 py-0.5 text-[11px] rounded bg-red-500 hover:bg-red-600 text-white transition-colors"
            title="终止命令 (Ctrl+C)"
          >
            停止
          </button>
        ) : (
          <button
            onClick={onExecute}
            disabled={!inputValue.trim()}
            className="shrink-0 px-2 py-0.5 text-[11px] rounded bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="执行命令 (Enter)"
          >
            执行
          </button>
        )}

        {/* 输出面板展开/折叠按钮 */}
        {outputLines.length > 0 && (
          <button
            onClick={onToggleOutput}
            className="shrink-0 px-1.5 py-0.5 text-[11px] rounded text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            title={outputExpanded ? "折叠输出" : "展开输出"}
          >
            {outputExpanded ? "▼" : "▲"}
          </button>
        )}

        {/* 打开终端按钮 */}
        <button
          onClick={onOpenTerminal}
          className="shrink-0 px-1.5 py-0.5 text-[11px] rounded text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          title="在终端中打开当前目录"
        >
          终端
        </button>
      </div>
    </div>
  );
};

export default CommandBar;
