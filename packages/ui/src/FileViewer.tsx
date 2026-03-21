/**
 * FileViewer.tsx — 文件查看器组件 (RFC-005)
 *
 * 模态文件查看器，支持三种模式：
 * - 文本模式：等宽字体 + 行号 + 语法高亮占位
 * - 十六进制模式：地址 | 十六进制值 | ASCII 视图
 * - 图片模式：内联渲染图片（jpg/png/gif/webp）
 *
 * 通过 Esc 关闭，Tab 切换模式。大文件通过分页加载。
 */
import React, { useCallback, useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 查看模式 */
export type ViewerMode = "text" | "hex" | "image";

/** 十六进制行数据 */
export interface HexLineData {
  address: string;
  hex: string;
  ascii: string;
}

/** 文件元信息（展示用） */
export interface ViewerFileInfo {
  name: string;
  size: number;
  mimeType: string;
  isText: boolean;
  isImage: boolean;
  modified: string | null;
  permissions: string;
}

export interface FileViewerProps {
  /** 查看器是否打开 */
  isOpen: boolean;
  /** 当前查看模式 */
  mode: ViewerMode;
  /** 文件完整路径 */
  filePath: string | null;
  /** 文件元信息 */
  fileInfo: ViewerFileInfo | null;
  /** 文本内容 */
  textContent: string;
  /** 文本是否已加载完整 */
  textIsEof: boolean;
  /** 十六进制行数据 */
  hexLines: HexLineData[];
  /** 十六进制是否已加载完整 */
  hexIsEof: boolean;
  /** 是否正在加载 */
  loading: boolean;
  /** 错误信息 */
  error: string | null;
  /** 关闭查看器 */
  onClose: () => void;
  /** 切换查看模式 */
  onSwitchMode: (mode: ViewerMode) => void;
  /** 加载更多文本内容 */
  onLoadMoreText: () => void;
  /** 加载更多十六进制内容 */
  onLoadMoreHex: () => void;
  /** 使用外部编辑器打开 (F4) */
  onOpenExternal: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 模式标签（中文） */
const MODE_LABELS: Record<ViewerMode, string> = {
  text: "文本",
  hex: "十六进制",
  image: "图片",
};

/** 所有可用模式 */
const ALL_MODES: ViewerMode[] = ["text", "hex", "image"];

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/** 格式化文件大小为人类可读字符串 */
const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

/** 格式化 ISO 时间为本地化显示 */
const formatTime = (iso: string | null): string => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
};

// ---------------------------------------------------------------------------
// 子组件：工具栏
// ---------------------------------------------------------------------------

interface ToolbarProps {
  mode: ViewerMode;
  fileInfo: ViewerFileInfo | null;
  filePath: string | null;
  onSwitchMode: (mode: ViewerMode) => void;
  onClose: () => void;
  onOpenExternal: () => void;
}

const ViewerToolbar: React.FC<ToolbarProps> = ({
  mode,
  fileInfo,
  filePath,
  onSwitchMode,
  onClose,
  onOpenExternal,
}) => (
  <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-800 border-b border-gray-300 dark:border-gray-600 flex-shrink-0">
    {/* 模式切换按钮 */}
    <div className="flex gap-1">
      {ALL_MODES.map((m) => (
        <button
          key={m}
          onClick={() => onSwitchMode(m)}
          className={`px-3 py-1 text-xs rounded transition-colors ${
            mode === m
              ? "bg-teal-600 text-white"
              : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600"
          }`}
        >
          {MODE_LABELS[m]}
        </button>
      ))}
    </div>

    {/* 文件信息 */}
    <div className="flex-1 flex items-center gap-3 text-xs text-gray-600 dark:text-gray-400 truncate ml-3">
      <span className="font-semibold text-gray-800 dark:text-gray-200 truncate max-w-[300px]" title={filePath ?? ""}>
        {fileInfo?.name ?? ""}
      </span>
      {fileInfo && (
        <>
          <span>{formatFileSize(fileInfo.size)}</span>
          <span>{formatTime(fileInfo.modified)}</span>
          <span className="text-gray-500">{fileInfo.mimeType}</span>
        </>
      )}
    </div>

    {/* 操作按钮 */}
    <button
      onClick={onOpenExternal}
      className="px-2 py-1 text-xs bg-gray-200 dark:bg-gray-700 rounded hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300"
      title="使用外部编辑器打开 (F4)"
    >
      F4 外部打开
    </button>
    <button
      onClick={onClose}
      className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
      title="关闭 (Esc)"
    >
      关闭
    </button>
  </div>
);

// ---------------------------------------------------------------------------
// 子组件：文本查看器
// ---------------------------------------------------------------------------

interface TextViewerProps {
  content: string;
  isEof: boolean;
  loading: boolean;
  onLoadMore: () => void;
}

const TextViewer: React.FC<TextViewerProps> = ({
  content,
  isEof,
  loading,
  onLoadMore,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const lines = content.split("\n");

  /** 滚动到底部时自动加载更多 */
  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el || isEof || loading) return;
    const threshold = 200;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < threshold) {
      onLoadMore();
    }
  }, [isEof, loading, onLoadMore]);

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto font-mono text-sm bg-white dark:bg-gray-950"
      onScroll={handleScroll}
    >
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, idx) => (
            <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
              {/* 行号 */}
              <td className="select-none text-right pr-3 pl-2 text-gray-400 dark:text-gray-600 border-r border-gray-200 dark:border-gray-700 w-14 align-top text-xs leading-5">
                {idx + 1}
              </td>
              {/* 内容 */}
              <td className="pl-3 pr-4 whitespace-pre-wrap break-all text-gray-800 dark:text-gray-200 leading-5 text-xs">
                {line}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 加载更多指示 */}
      {!isEof && (
        <div className="py-2 text-center text-xs text-gray-500">
          {loading ? "加载中..." : "向下滚动加载更多"}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 子组件：十六进制查看器
// ---------------------------------------------------------------------------

interface HexViewerProps {
  lines: HexLineData[];
  isEof: boolean;
  loading: boolean;
  onLoadMore: () => void;
}

const HexViewer: React.FC<HexViewerProps> = ({
  lines,
  isEof,
  loading,
  onLoadMore,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el || isEof || loading) return;
    const threshold = 200;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < threshold) {
      onLoadMore();
    }
  }, [isEof, loading, onLoadMore]);

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto font-mono text-xs bg-white dark:bg-gray-950"
      onScroll={handleScroll}
    >
      {/* 表头 */}
      <div className="sticky top-0 flex gap-0 bg-gray-100 dark:bg-gray-800 border-b border-gray-300 dark:border-gray-600 px-2 py-1 text-gray-500 dark:text-gray-400 select-none z-10">
        <span className="w-20 flex-shrink-0">地址</span>
        <span className="flex-1">十六进制</span>
        <span className="w-36 flex-shrink-0 text-right pr-2">ASCII</span>
      </div>

      {/* 数据行 */}
      {lines.map((line, idx) => (
        <div
          key={idx}
          className="flex gap-0 px-2 py-px hover:bg-teal-50 dark:hover:bg-teal-900/20 leading-5"
        >
          <span className="w-20 flex-shrink-0 text-teal-600 dark:text-teal-400 select-none">
            {line.address}
          </span>
          <span className="flex-1 text-gray-700 dark:text-gray-300 tracking-wider">
            {line.hex}
          </span>
          <span className="w-36 flex-shrink-0 text-right pr-2 text-amber-700 dark:text-amber-400">
            {line.ascii}
          </span>
        </div>
      ))}

      {!isEof && (
        <div className="py-2 text-center text-xs text-gray-500">
          {loading ? "加载中..." : "向下滚动加载更多"}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 子组件：图片查看器
// ---------------------------------------------------------------------------

interface ImageViewerProps {
  filePath: string;
  fileInfo: ViewerFileInfo | null;
}

const ImageViewer: React.FC<ImageViewerProps> = ({ filePath, fileInfo }) => {
  /**
   * Tauri v2 asset protocol: convertFileSrc 将本地路径转为可在 webview 中访问的 URL。
   * 格式为 https://asset.localhost/{encoded_path}
   */
  const assetUrl = `https://asset.localhost/${encodeURIComponent(filePath)}`;

  return (
    <div className="flex-1 flex flex-col items-center justify-center overflow-auto bg-gray-100 dark:bg-gray-900 p-4">
      <img
        src={assetUrl}
        alt={fileInfo?.name ?? ""}
        className="max-w-full max-h-[calc(100vh-200px)] object-contain rounded shadow-lg"
        draggable={false}
      />
      {fileInfo && (
        <div className="mt-3 text-xs text-gray-500 dark:text-gray-400 flex gap-4">
          <span>{fileInfo.name}</span>
          <span>{formatFileSize(fileInfo.size)}</span>
          <span>{fileInfo.mimeType}</span>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 主组件：FileViewer
// ---------------------------------------------------------------------------

const FileViewer: React.FC<FileViewerProps> = ({
  isOpen,
  mode,
  filePath,
  fileInfo,
  textContent,
  textIsEof,
  hexLines,
  hexIsEof,
  loading,
  error,
  onClose,
  onSwitchMode,
  onLoadMoreText,
  onLoadMoreHex,
  onOpenExternal,
}) => {
  /** 全局键盘快捷键 */
  useEffect(() => {
    if (!isOpen) return;

    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
      if (e.key === "F4") {
        e.preventDefault();
        onOpenExternal();
      }
    };

    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [isOpen, onClose, onOpenExternal]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-gray-900">
      {/* 工具栏 */}
      <ViewerToolbar
        mode={mode}
        fileInfo={fileInfo}
        filePath={filePath}
        onSwitchMode={onSwitchMode}
        onClose={onClose}
        onOpenExternal={onOpenExternal}
      />

      {/* 错误提示 */}
      {error && (
        <div className="px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-sm flex-shrink-0">
          {error}
        </div>
      )}

      {/* 加载中骨架 */}
      {loading && !textContent && hexLines.length === 0 && (
        <div className="flex-1 flex items-center justify-center text-gray-500">
          <div className="flex flex-col items-center gap-2">
            <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm">加载中...</span>
          </div>
        </div>
      )}

      {/* 内容区域 */}
      {mode === "text" && (
        <TextViewer
          content={textContent}
          isEof={textIsEof}
          loading={loading}
          onLoadMore={onLoadMoreText}
        />
      )}

      {mode === "hex" && (
        <HexViewer
          lines={hexLines}
          isEof={hexIsEof}
          loading={loading}
          onLoadMore={onLoadMoreHex}
        />
      )}

      {mode === "image" && filePath && (
        <ImageViewer filePath={filePath} fileInfo={fileInfo} />
      )}
    </div>
  );
};

export default FileViewer;
