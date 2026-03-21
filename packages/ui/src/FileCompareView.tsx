import React, { useCallback, useMemo, useRef, useEffect, useState } from "react";

// ---------------------------------------------------------------------------
// 类型
// ---------------------------------------------------------------------------

/** diff 行类型常量 */
const DIFF_EQUAL = "equal";
const DIFF_MODIFIED = "modified";
const DIFF_ADDED = "added";
const DIFF_REMOVED = "removed";

type DiffType =
  | typeof DIFF_EQUAL
  | typeof DIFF_MODIFIED
  | typeof DIFF_ADDED
  | typeof DIFF_REMOVED;

/** 单行 diff 结果 */
export interface FileDiffLine {
  lineNumber: number;
  leftContent: string | null;
  rightContent: string | null;
  diffType: DiffType;
}

export interface FileCompareViewProps {
  /** 左侧文件路径 */
  leftPath: string;
  /** 右侧文件路径 */
  rightPath: string;
  /** diff 行数据 */
  lines: FileDiffLine[];
  /** 是否加载中 */
  loading: boolean;
  /** 关闭 diff 视图 */
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** diff 类型 → 行背景色 */
const DIFF_BG_CLASSES: Record<DiffType, { left: string; right: string }> = {
  [DIFF_EQUAL]: {
    left: "",
    right: "",
  },
  [DIFF_MODIFIED]: {
    left: "bg-amber-100 dark:bg-amber-900/30",
    right: "bg-amber-100 dark:bg-amber-900/30",
  },
  [DIFF_ADDED]: {
    left: "bg-gray-100 dark:bg-gray-800",
    right: "bg-emerald-100 dark:bg-emerald-900/30",
  },
  [DIFF_REMOVED]: {
    left: "bg-red-100 dark:bg-red-900/30",
    right: "bg-gray-100 dark:bg-gray-800",
  },
};

/** diff 类型 → 左侧前缀标记 */
const DIFF_PREFIX: Record<DiffType, string> = {
  [DIFF_EQUAL]: " ",
  [DIFF_MODIFIED]: "~",
  [DIFF_ADDED]: " ",
  [DIFF_REMOVED]: "-",
};

/** diff 类型 → 右侧前缀标记 */
const DIFF_PREFIX_RIGHT: Record<DiffType, string> = {
  [DIFF_EQUAL]: " ",
  [DIFF_MODIFIED]: "~",
  [DIFF_ADDED]: "+",
  [DIFF_REMOVED]: " ",
};

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/** 提取文件名（路径最后一段） */
function basename(path: string): string {
  const sep = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return sep >= 0 ? path.slice(sep + 1) : path;
}

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const FileCompareView: React.FC<FileCompareViewProps> = ({
  leftPath,
  rightPath,
  lines,
  loading,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [currentDiffIdx, setCurrentDiffIdx] = useState(-1);

  /** 所有 diff 行的索引（非 equal 行） */
  const diffIndices = useMemo(
    () =>
      lines.reduce<number[]>((acc, line, idx) => {
        if (line.diffType !== DIFF_EQUAL) acc.push(idx);
        return acc;
      }, []),
    [lines],
  );

  /** diff 统计 */
  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let modified = 0;
    for (const line of lines) {
      if (line.diffType === DIFF_ADDED) added++;
      else if (line.diffType === DIFF_REMOVED) removed++;
      else if (line.diffType === DIFF_MODIFIED) modified++;
    }
    return { added, removed, modified, total: lines.length };
  }, [lines]);

  /** 滚动到指定 diff 行 */
  const scrollToDiff = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= diffIndices.length) return;
      setCurrentDiffIdx(idx);
      const lineIdx = diffIndices[idx];
      const row = scrollRef.current?.querySelector(`[data-line-idx="${lineIdx}"]`);
      row?.scrollIntoView({ behavior: "smooth", block: "center" });
    },
    [diffIndices],
  );

  /** 上一个 diff */
  const gotoPrev = useCallback(() => {
    const next = currentDiffIdx <= 0 ? diffIndices.length - 1 : currentDiffIdx - 1;
    scrollToDiff(next);
  }, [currentDiffIdx, diffIndices.length, scrollToDiff]);

  /** 下一个 diff */
  const gotoNext = useCallback(() => {
    const next = currentDiffIdx >= diffIndices.length - 1 ? 0 : currentDiffIdx + 1;
    scrollToDiff(next);
  }, [currentDiffIdx, diffIndices.length, scrollToDiff]);

  /** 键盘快捷键 */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown" && e.altKey) {
        e.preventDefault();
        gotoNext();
      } else if (e.key === "ArrowUp" && e.altKey) {
        e.preventDefault();
        gotoPrev();
      }
    },
    [onClose, gotoNext, gotoPrev],
  );

  /** 首次加载完成后自动跳转到第一个 diff */
  useEffect(() => {
    if (!loading && diffIndices.length > 0 && currentDiffIdx === -1) {
      scrollToDiff(0);
    }
  }, [loading, diffIndices.length, currentDiffIdx, scrollToDiff]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40">
      <div
        className="w-[1100px] max-h-[92vh] flex flex-col rounded-lg bg-white shadow-2xl dark:bg-gray-800"
        onKeyDown={handleKeyDown}
        tabIndex={-1}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 pt-4 pb-2 flex-shrink-0">
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
              文件对比
            </h2>
            <div className="flex gap-6 text-xs text-gray-500 dark:text-gray-400 mt-1 font-mono truncate">
              <span title={leftPath}>左：{basename(leftPath)}</span>
              <span title={rightPath}>右：{basename(rightPath)}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl leading-none ml-4"
            title="关闭 (Esc)"
          >
            &times;
          </button>
        </div>

        {/* 导航栏 */}
        <div className="px-6 pb-2 flex items-center gap-3 flex-shrink-0 border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={gotoPrev}
            disabled={diffIndices.length === 0}
            className="px-3 py-1 rounded text-xs font-medium bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 disabled:opacity-40 transition-colors"
            title="上一个差异 (Alt+↑)"
          >
            ▲ 上一个
          </button>
          <button
            onClick={gotoNext}
            disabled={diffIndices.length === 0}
            className="px-3 py-1 rounded text-xs font-medium bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 disabled:opacity-40 transition-colors"
            title="下一个差异 (Alt+↓)"
          >
            ▼ 下一个
          </button>
          <span className="text-xs text-gray-400 dark:text-gray-500">
            {diffIndices.length > 0
              ? `差异 ${currentDiffIdx + 1} / ${diffIndices.length}`
              : "无差异"}
          </span>
          <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">
            +{stats.added} −{stats.removed} ~{stats.modified} · 共 {stats.total} 行
          </span>
        </div>

        {/* 加载状态 */}
        {loading && (
          <div className="h-1 mx-6 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden flex-shrink-0">
            <div className="h-full bg-teal-500 animate-pulse w-full" />
          </div>
        )}

        {/* diff 内容 */}
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto font-mono text-xs">
          {!loading && lines.length === 0 && (
            <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
              两个文件内容完全相同
            </div>
          )}

          {lines.length > 0 && (
            <table className="w-full border-collapse">
              <thead className="sticky top-0 bg-gray-50 dark:bg-gray-750 text-[10px] text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="w-[40px] text-right px-1 py-1 font-medium border-r border-gray-200 dark:border-gray-700">
                    #
                  </th>
                  <th className="w-[16px] text-center font-medium border-r border-gray-200 dark:border-gray-700" />
                  <th className="text-left px-2 py-1 font-medium border-r border-gray-300 dark:border-gray-600">
                    {basename(leftPath)}
                  </th>
                  <th className="w-[16px] text-center font-medium border-r border-gray-200 dark:border-gray-700" />
                  <th className="text-left px-2 py-1 font-medium">
                    {basename(rightPath)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, idx) => {
                  const bg = DIFF_BG_CLASSES[line.diffType] || DIFF_BG_CLASSES[DIFF_EQUAL];
                  const isHighlighted = diffIndices[currentDiffIdx] === idx;
                  return (
                    <tr
                      key={idx}
                      data-line-idx={idx}
                      className={`${isHighlighted ? "ring-2 ring-teal-400 dark:ring-teal-600" : ""}`}
                    >
                      <td className="text-right px-1 py-0 text-gray-400 dark:text-gray-600 border-r border-gray-200 dark:border-gray-700 select-none">
                        {line.lineNumber}
                      </td>
                      <td className={`text-center text-gray-500 dark:text-gray-400 border-r border-gray-200 dark:border-gray-700 select-none ${bg.left}`}>
                        {DIFF_PREFIX[line.diffType]}
                      </td>
                      <td className={`px-2 py-0 whitespace-pre-wrap break-all border-r border-gray-300 dark:border-gray-600 ${bg.left} ${line.leftContent === null ? "text-gray-300 dark:text-gray-600" : "text-gray-800 dark:text-gray-200"}`}>
                        {line.leftContent ?? ""}
                      </td>
                      <td className={`text-center text-gray-500 dark:text-gray-400 border-r border-gray-200 dark:border-gray-700 select-none ${bg.right}`}>
                        {DIFF_PREFIX_RIGHT[line.diffType]}
                      </td>
                      <td className={`px-2 py-0 whitespace-pre-wrap break-all ${bg.right} ${line.rightContent === null ? "text-gray-300 dark:text-gray-600" : "text-gray-800 dark:text-gray-200"}`}>
                        {line.rightContent ?? ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileCompareView;
