import React from "react";
import { createPortal } from "react-dom";
import {
  buildConflictSummary,
  conflictFileName,
  formatConflictBytes,
  formatConflictDate,
  middleEllipsis,
  splitPathParentBase,
  type ConflictSummaryChip,
  CONFLICT_COPY_DEST_NEWER,
  CONFLICT_COPY_PARTIAL_MTIME,
  CONFLICT_COPY_SAME_MTIME,
  CONFLICT_COPY_SOURCE_NEWER,
} from "./conflictDialogUtils";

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
  onAutoRenameAll: () => void;
}

// ---------------------------------------------------------------------------
// 图标（Heroicons 风格三角警示，禁止用 emoji 作图标）
// ---------------------------------------------------------------------------

function IconWarning({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// 样式片段（统一过渡、指针、焦点，尊重减弱动效）
// ---------------------------------------------------------------------------

const MOTION =
  "transition-colors duration-200 motion-reduce:transition-none cursor-pointer";

/** 横向一排：flex-1 均分，避免全局 CSS 把按钮拉成整行竖排观感 */
const BTN_ROW =
  `inline-flex min-h-[2.75rem] min-w-0 flex-1 basis-0 items-center justify-center rounded-lg border-2 px-2 py-2 text-sm font-medium whitespace-nowrap sm:px-3 ${MOTION} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2`;

const BTN_ROW_SMALL =
  `inline-flex min-h-[2.5rem] min-w-0 flex-1 basis-0 items-center justify-center rounded-lg border px-2 py-2 text-xs font-medium whitespace-nowrap sm:px-3 ${MOTION} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2`;

function chipClassFor(key: ConflictSummaryChip, label: string): string {
  const base =
    "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium leading-tight";
  if (key === "mtime_partial") {
    return `${base} border-amber-500/45 bg-amber-500/10 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100`;
  }
  if (key === "mtime") {
    if (label === CONFLICT_COPY_SOURCE_NEWER) {
      return `${base} border-teal-500/45 bg-teal-500/10 text-teal-950 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-100`;
    }
    if (label === CONFLICT_COPY_DEST_NEWER) {
      return `${base} border-orange-500/45 bg-orange-500/10 text-orange-950 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-100`;
    }
    if (label === CONFLICT_COPY_SAME_MTIME) {
      return `${base} border-zinc-300 bg-zinc-100 text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200`;
    }
  }
  if (key === "size_same") {
    return `${base} border-zinc-300 bg-zinc-50 text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800/90 dark:text-zinc-200`;
  }
  return `${base} border-amber-500/40 bg-amber-500/5 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/40 dark:text-amber-100`;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        {children}
      </span>
      <span
        className="h-px min-w-[1.5rem] flex-1 bg-zinc-200 dark:bg-zinc-700"
        aria-hidden
      />
    </div>
  );
}

function PathBlock({
  fullPath,
  accentClass,
  title,
}: {
  fullPath: string;
  accentClass: string;
  title: string;
}) {
  const { parent, base } = splitPathParentBase(fullPath);
  const parentShown =
    parent.length > 52 ? middleEllipsis(parent, 52) : parent;

  return (
    <div
      className={`min-w-0 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-950/40 ${accentClass}`}
    >
      <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        {title}
      </p>
      <div className="mt-3 min-w-0 space-y-1.5 rounded-lg bg-white/90 px-3 py-2.5 dark:bg-zinc-900/80">
        <p
          className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50"
          title={base}
        >
          {base}
        </p>
        <p
          className="break-all font-mono text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400"
          title={parent || fullPath}
        >
          {parentShown || "—"}
        </p>
      </div>
    </div>
  );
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
  onAutoRenameAll,
}) => {
  const summary = buildConflictSummary(
    sourceMtime,
    destMtime,
    sourceSize,
    destSize,
  );
  const name = conflictFileName(destPath);

  const overlay = (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-[2px] motion-reduce:backdrop-blur-none"
      role="presentation"
    >
      <div
        className="my-auto w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 text-left shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-dialog-title"
        aria-describedby="conflict-dialog-desc conflict-summary-list"
      >
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
            <IconWarning className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="conflict-dialog-title"
              className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
            >
              文件冲突
            </h2>
            <p
              id="conflict-dialog-desc"
              className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300"
            >
              目标位置已有同名文件
              <span className="mx-1 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {name}
              </span>
              。请选择处理方式；若选择「覆盖」，将用来源处的副本覆盖目标路径中的现有文件。
            </p>
          </div>
        </div>

        <ul
          id="conflict-summary-list"
          className="mt-4 flex flex-wrap gap-2"
          aria-label="对比摘要"
        >
          {summary.map((item) => (
            <li key={`${item.key}-${item.label}`}>
              <span className={chipClassFor(item.key, item.label)}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-2 gap-3 max-sm:grid-cols-1">
          <PathBlock
            fullPath={sourcePath}
            title="源文件"
            accentClass="border-l-4 border-l-teal-500 dark:border-l-teal-400"
          />
          <PathBlock
            fullPath={destPath}
            title="目标文件"
            accentClass="border-l-4 border-l-orange-400 dark:border-l-orange-500"
          />
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 text-xs max-sm:grid-cols-1">
          <div className="rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-700">
            <dt className="font-medium text-zinc-500 dark:text-zinc-400">
              源 · 大小 / 修改时间
            </dt>
            <dd className="mt-1 font-mono text-zinc-800 dark:text-zinc-200">
              {formatConflictBytes(sourceSize)} ·{" "}
              {formatConflictDate(sourceMtime)}
            </dd>
          </div>
          <div className="rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-700">
            <dt className="font-medium text-zinc-500 dark:text-zinc-400">
              目标 · 大小 / 修改时间
            </dt>
            <dd className="mt-1 font-mono text-zinc-800 dark:text-zinc-200">
              {formatConflictBytes(destSize)} ·{" "}
              {formatConflictDate(destMtime)}
            </dd>
          </div>
        </dl>

        <div className="mt-6">
          <SectionLabel>本次操作</SectionLabel>
          <div className="flex flex-row flex-wrap gap-2">
            <button
              type="button"
              onClick={onOverwrite}
              className={`${BTN_ROW} border-red-500/45 bg-red-500/5 text-red-800 hover:bg-red-500/15 focus-visible:outline-red-600 dark:border-red-500/35 dark:bg-red-500/10 dark:text-red-200 dark:hover:bg-red-500/20`}
            >
              覆盖
            </button>
            <button
              type="button"
              onClick={onSkip}
              className={`${BTN_ROW} border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 focus-visible:outline-zinc-400 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800`}
            >
              跳过
            </button>
            <button
              type="button"
              onClick={onAutoRename}
              className={`${BTN_ROW} border-teal-500/40 bg-teal-500/5 text-teal-900 hover:bg-teal-500/12 focus-visible:outline-teal-600 dark:border-teal-500/35 dark:bg-teal-500/10 dark:text-teal-100 dark:hover:bg-teal-500/15`}
            >
              自动重命名
            </button>
          </div>
        </div>

        <div className="mt-5 border-t border-zinc-200 pt-5 dark:border-zinc-700">
          <SectionLabel>对后续冲突同样生效</SectionLabel>
          <div className="flex flex-row flex-wrap gap-2">
            <button
              type="button"
              onClick={onOverwriteAll}
              className={`${BTN_ROW_SMALL} border-red-400/50 text-red-700 hover:bg-red-500/10 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/50`}
            >
              全部覆盖
            </button>
            <button
              type="button"
              onClick={onSkipAll}
              className={`${BTN_ROW_SMALL} border-zinc-300 text-zinc-800 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-800`}
            >
              全部跳过
            </button>
            <button
              type="button"
              onClick={onAutoRenameAll}
              className={`${BTN_ROW_SMALL} border-teal-500/40 text-teal-900 hover:bg-teal-500/12 dark:border-teal-500/35 dark:text-teal-100 dark:hover:bg-teal-500/15`}
            >
              全部自动重命名
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(overlay, document.body);
};

export default ConflictDialog;
