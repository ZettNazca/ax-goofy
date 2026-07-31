/**
 * useKeyboardNav — 文件列表键盘导航 hook (RFC-003)
 *
 * 管理光标(cursor)、选择(selection)、快速搜索(quick search)，
 * 以及所有键盘快捷键的分发。每个 FilePane 实例化一个。
 */
import { useState, useCallback, useRef, useEffect } from "react";
import type React from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { setFocusedPane } from "../app/tabsSlice";
import { isArchiveFile } from "../api/archive-bridge";

/* ------------------------------------------------------------------ */
/*  类型定义                                                           */
/* ------------------------------------------------------------------ */

/** 快速搜索状态 */
export interface QuickSearchState {
  isActive: boolean;
  query: string;
  matchCount: number;
}

/** 文件条目（与 FilePane 的 visibleEntries 一致） */
interface FileEntry {
  name: string;
  isDirectory: boolean;
  size?: number;
  mtime?: number;
  childPath?: string;
  archiveInner?: string;
}

/** Hook 配置 */
export interface UseKeyboardNavOptions {
  paneIndex: 0 | 1;
  /** 当前目录的可见条目列表 */
  entries: FileEntry[];
  /** 当前目录路径（路径变化时重置光标） */
  currentPath: string;
  /** 选中项的 key 列表（索引） */
  selectedRowKeys: React.Key[];
  /** 更新选中项回调 */
  onSelectionChange: (keys: React.Key[]) => void;
  /** 进入子目录回调（优先 `childPath`） */
  onNavigateToDir: (dirName: string, childPath?: string) => void;
  /** 返回上级目录回调 */
  onNavigateToParent: () => void;
  /** 当前正在重命名的行索引（跳过键盘事件） */
  renamingIndex: number | null;
  /** 开始就地重命名回调 */
  onStartRename: (index: number) => void;
  /** F5 复制回调 */
  onCopy: () => void;
  /** F6 移动回调 */
  onMove: () => void;
  /** F8/Delete：useTrash=true 为回收站偏好，false 为永久删除偏好 */
  onDelete: (useTrash: boolean) => void;
  /** F7 新建文件夹回调 */
  onCreateDir: () => void;
  /** F3 查看文件回调（传入光标所在文件的完整路径） */
  onViewFile?: (filePath: string) => void;
  /** F4 外部编辑器打开回调（传入文件完整路径） */
  onOpenExternal?: (filePath: string) => void;
  /** Enter 进入归档文件回调（传入文件名） */
  onNavigateToArchive?: (fileName: string, childPath?: string) => void;
  /** Ctrl+M 批量重命名回调 */
  onMultiRename?: () => void;
  /** 窗格容器 DOM ref（用于 focus/scrollIntoView） */
  containerRef: React.RefObject<HTMLDivElement | null>;
}

/** Hook 返回值 */
export interface UseKeyboardNavReturn {
  /** 当前光标行索引 */
  cursorIndex: number;
  /** 手动设置光标位置（如点击行时） */
  setCursorIndex: (index: number) => void;
  /** 本窗格是否为活动焦点窗格 */
  isFocused: boolean;
  /** 快速搜索状态 */
  quickSearch: QuickSearchState;
  /** 绑定到容器 onKeyDown 的事件处理函数 */
  handleKeyDown: (e: React.KeyboardEvent) => void;
}

/* ------------------------------------------------------------------ */
/*  常量                                                               */
/* ------------------------------------------------------------------ */

/** PageUp / PageDown 跳跃行数 */
const PAGE_SIZE = 20;

/** 快速搜索超时（毫秒），超时后自动关闭 */
const QUICK_SEARCH_TIMEOUT_MS = 1000;

/** 初始快速搜索状态 */
const INITIAL_QUICK_SEARCH: QuickSearchState = {
  isActive: false,
  query: "",
  matchCount: 0,
};

/** 统一 F 键（部分 macOS/WebView 下 e.key 不可靠，回退 e.code） */
const normalizeKey = (
  key: string,
  code?: string
): string => {
  if (/^F\d{1,2}$/.test(key)) return key;
  if (code && /^F\d{1,2}$/.test(code)) return code;
  return key;
};

/** 是否应忽略快捷键（输入框 / 已打开对话框） */
const shouldIgnoreKeyboardShortcut = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  ) {
    return true;
  }
  return Boolean(
    target.closest(
      "[role='dialog'], [data-testid='create-dir-dialog'], [data-testid='delete-confirm-dialog']"
    )
  );
};

/* ------------------------------------------------------------------ */
/*  Hook 实现                                                          */
/* ------------------------------------------------------------------ */

export function useKeyboardNav({
  paneIndex,
  entries,
  currentPath,
  selectedRowKeys,
  onSelectionChange,
  onNavigateToDir,
  onNavigateToParent,
  renamingIndex,
  onStartRename,
  onCopy,
  onMove,
  onDelete,
  onCreateDir,
  onViewFile,
  onOpenExternal,
  onNavigateToArchive,
  onMultiRename,
  containerRef,
}: UseKeyboardNavOptions): UseKeyboardNavReturn {
  const dispatch = useAppDispatch();
  const focusedPaneIndex = useAppSelector(
    (s) => s.tabs.focusedPaneIndex
  );
  const isFocused = focusedPaneIndex === paneIndex;

  /* ---- 本地状态 ---- */
  const [cursorIndex, setCursorIndex] = useState(0);
  const [anchorIndex, setAnchorIndex] = useState<number | null>(null);
  const [quickSearch, setQuickSearch] =
    useState<QuickSearchState>(INITIAL_QUICK_SEARCH);
  const quickSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  /** 条目列表最大索引 */
  const maxIndex = Math.max(0, entries.length - 1);

  /* ---- 目录切换时重置光标、锚点、快速搜索 ---- */
  useEffect(() => {
    setCursorIndex(0);
    setAnchorIndex(null);
    if (quickSearchTimerRef.current !== null) {
      clearTimeout(quickSearchTimerRef.current);
      quickSearchTimerRef.current = null;
    }
    setQuickSearch(INITIAL_QUICK_SEARCH);
  }, [currentPath]);

  /* ---- 条目数量变化时 clamp 光标 ---- */
  useEffect(() => {
    setCursorIndex((prev) =>
      entries.length === 0 ? 0 : Math.min(prev, entries.length - 1)
    );
  }, [entries.length]);

  /* ---- 活动窗格切换时自动 focus 容器 ---- */
  useEffect(() => {
    if (isFocused && containerRef.current) {
      containerRef.current.focus();
    }
  }, [isFocused, containerRef]);

  /* ---- 光标变化时滚动到可见区域 ---- */
  useEffect(() => {
    requestAnimationFrame(() => {
      const el = containerRef.current?.querySelector(
        `[data-row-index="${cursorIndex}"]`
      );
      el?.scrollIntoView({ block: "nearest" });
    });
  }, [cursorIndex, containerRef]);

  /* ---- 组件卸载时清理快速搜索定时器 ---- */
  useEffect(() => {
    return () => {
      if (quickSearchTimerRef.current !== null) {
        clearTimeout(quickSearchTimerRef.current);
      }
    };
  }, []);

  /* ================================================================ */
  /*  辅助函数                                                         */
  /* ================================================================ */

  /** 关闭快速搜索 */
  const closeQuickSearch = useCallback(() => {
    if (quickSearchTimerRef.current !== null) {
      clearTimeout(quickSearchTimerRef.current);
      quickSearchTimerRef.current = null;
    }
    setQuickSearch(INITIAL_QUICK_SEARCH);
  }, []);

  /** 执行快速搜索前缀匹配，跳转光标到首个匹配项 */
  const performQuickSearch = useCallback(
    (query: string) => {
      const lowerQuery = query.toLowerCase();
      let matchCount = 0;
      let firstMatchIdx = -1;

      for (let i = 0; i < entries.length; i++) {
        if (entries[i].name.toLowerCase().startsWith(lowerQuery)) {
          matchCount++;
          if (firstMatchIdx === -1) firstMatchIdx = i;
        }
      }

      if (firstMatchIdx >= 0) {
        setCursorIndex(firstMatchIdx);
      }

      setQuickSearch({ isActive: true, query, matchCount });

      /* 重置超时 */
      if (quickSearchTimerRef.current !== null) {
        clearTimeout(quickSearchTimerRef.current);
      }
      quickSearchTimerRef.current = setTimeout(
        closeQuickSearch,
        QUICK_SEARCH_TIMEOUT_MS
      );
    },
    [entries, closeQuickSearch]
  );

  /** 切换指定索引项的选中状态 */
  const toggleSelection = useCallback(
    (index: number) => {
      const key = index as React.Key;
      const next = selectedRowKeys.includes(key)
        ? selectedRowKeys.filter((k) => k !== key)
        : [...selectedRowKeys, key];
      onSelectionChange(next);
    },
    [selectedRowKeys, onSelectionChange]
  );

  /** 范围选择：替换当前选择为 [anchor..target] 范围 */
  const rangeSelect = useCallback(
    (anchor: number, target: number) => {
      const lo = Math.min(anchor, target);
      const hi = Math.max(anchor, target);
      const keys: React.Key[] = [];
      for (let i = lo; i <= hi; i++) {
        keys.push(i);
      }
      onSelectionChange(keys);
    },
    [onSelectionChange]
  );

  /** 全选（排除 ".." 上级目录项） */
  const selectAll = useCallback(() => {
    const keys: React.Key[] = entries
      .map((entry, idx) => (entry.name !== ".." ? idx : -1))
      .filter((idx) => idx >= 0);
    onSelectionChange(keys);
  }, [entries, onSelectionChange]);

  /* ================================================================ */
  /*  键盘事件主处理                                                    */
  /* ================================================================ */

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      /* 点击非活动窗格时自动激活；功能键在同次按键继续处理 */
      if (!isFocused) {
        dispatch(setFocusedPane(paneIndex));
        containerRef.current?.focus({ preventScroll: true });
        const keyProbe = normalizeKey(e.key, e.nativeEvent.code);
        const isFileOpKey =
          keyProbe === "F5" ||
          keyProbe === "F6" ||
          keyProbe === "F7" ||
          keyProbe === "F8" ||
          keyProbe === "Delete";
        if (!isFileOpKey) return;
      }

      /* 跳过输入框 / 可编辑区域 / 模态框 */
      if (shouldIgnoreKeyboardShortcut(e.target)) return;

      /* 正在就地重命名时跳过 */
      if (renamingIndex !== null) return;

      /* 跳过 IME 组合输入 */
      if (e.nativeEvent.isComposing) return;

      const { shiftKey, ctrlKey, metaKey, altKey } = e;
      const key = normalizeKey(e.key, e.nativeEvent.code);
      const hasCtrl = ctrlKey || metaKey;

      /* ---- Tab: 切换活动窗格 ---- */
      if (key === "Tab" && !shiftKey && !hasCtrl && !altKey) {
        e.preventDefault();
        dispatch(setFocusedPane(focusedPaneIndex === 0 ? 1 : 0));
        return;
      }

      /* ---- Ctrl+A: 全选 ---- */
      if (key === "a" && hasCtrl && !shiftKey && !altKey) {
        e.preventDefault();
        selectAll();
        return;
      }

      /* ---- Ctrl+M: 批量重命名 ---- */
      if (key === "m" && hasCtrl && !shiftKey && !altKey) {
        e.preventDefault();
        onMultiRename?.();
        return;
      }

      /* ---- Escape: 关闭快速搜索 / 清空选择 ---- */
      if (key === "Escape") {
        e.preventDefault();
        if (quickSearch.isActive) {
          closeQuickSearch();
        } else {
          onSelectionChange([]);
        }
        return;
      }

      /* ---- 功能键 ---- */
      if (key === "F3" && !shiftKey && onViewFile) {
        e.preventDefault();
        const entry = entries[cursorIndex];
        if (entry && !entry.isDirectory && currentPath) {
          const sep = currentPath.endsWith("/") ? "" : "/";
          onViewFile(currentPath + sep + entry.name);
        }
        return;
      }
      if (key === "F4" && !shiftKey && onOpenExternal) {
        e.preventDefault();
        const entry = entries[cursorIndex];
        if (entry && !entry.isDirectory && currentPath) {
          const sep = currentPath.endsWith("/") ? "" : "/";
          onOpenExternal(currentPath + sep + entry.name);
        }
        return;
      }
      if (key === "F5" && !shiftKey) {
        e.preventDefault();
        onCopy();
        return;
      }
      if (key === "F6" && shiftKey) {
        e.preventDefault();
        /* 优先用单选项索引，否则用光标 */
        const idx =
          selectedRowKeys.length === 1
            ? (selectedRowKeys[0] as number)
            : cursorIndex;
        if (idx >= 0 && idx < entries.length) {
          onStartRename(idx);
        }
        return;
      }
      if (key === "F6" && !shiftKey) {
        e.preventDefault();
        onMove();
        return;
      }
      if (key === "F7") {
        e.preventDefault();
        onCreateDir();
        return;
      }
      if (key === "F8" || key === "Delete") {
        e.preventDefault();
        onDelete(!shiftKey);
        return;
      }

      /* ---- 空列表无需继续处理导航 ---- */
      if (entries.length === 0) return;

      /* ---- 导航 / 选择键 ---- */
      switch (key) {
        case "ArrowUp": {
          e.preventDefault();
          if (shiftKey) {
            const next = Math.max(0, cursorIndex - 1);
            const anchor = anchorIndex ?? cursorIndex;
            if (anchorIndex === null) setAnchorIndex(cursorIndex);
            setCursorIndex(next);
            rangeSelect(anchor, next);
          } else {
            setCursorIndex((prev) => Math.max(0, prev - 1));
            setAnchorIndex(null);
          }
          break;
        }

        case "ArrowDown": {
          e.preventDefault();
          if (shiftKey) {
            const next = Math.min(maxIndex, cursorIndex + 1);
            const anchor = anchorIndex ?? cursorIndex;
            if (anchorIndex === null) setAnchorIndex(cursorIndex);
            setCursorIndex(next);
            rangeSelect(anchor, next);
          } else {
            setCursorIndex((prev) => Math.min(maxIndex, prev + 1));
            setAnchorIndex(null);
          }
          break;
        }

        case "Home": {
          e.preventDefault();
          setCursorIndex(0);
          setAnchorIndex(null);
          break;
        }

        case "End": {
          e.preventDefault();
          setCursorIndex(maxIndex);
          setAnchorIndex(null);
          break;
        }

        case "PageUp": {
          e.preventDefault();
          setCursorIndex((prev) => Math.max(0, prev - PAGE_SIZE));
          setAnchorIndex(null);
          break;
        }

        case "PageDown": {
          e.preventDefault();
          setCursorIndex((prev) => Math.min(maxIndex, prev + PAGE_SIZE));
          setAnchorIndex(null);
          break;
        }

        case "Enter": {
          e.preventDefault();
          /* 快速搜索激活时，Enter 仅关闭搜索 */
          if (quickSearch.isActive) {
            closeQuickSearch();
            break;
          }
          const entry = entries[cursorIndex];
          if (entry?.isDirectory) {
            onNavigateToDir(entry.name, entry.childPath);
          } else if (entry && isArchiveFile(entry.name) && onNavigateToArchive) {
            onNavigateToArchive(entry.name, entry.childPath);
          }
          break;
        }

        case "Backspace": {
          e.preventDefault();
          onNavigateToParent();
          break;
        }

        /* Space / Insert: 切换选中并下移光标 */
        case " ":
        case "Insert": {
          e.preventDefault();
          toggleSelection(cursorIndex);
          setCursorIndex((prev) => Math.min(maxIndex, prev + 1));
          break;
        }

        default: {
          /*
           * 快速搜索：单字符键（字母/数字/常见符号），
           * 不含 Ctrl/Alt 修饰。允许 Shift（大写字母）。
           */
          if (key.length === 1 && !hasCtrl && !altKey) {
            e.preventDefault();
            const newQuery = quickSearch.isActive
              ? quickSearch.query + key
              : key;
            performQuickSearch(newQuery);
          }
          break;
        }
      }
    },
    [
      isFocused,
      paneIndex,
      focusedPaneIndex,
      entries,
      cursorIndex,
      maxIndex,
      anchorIndex,
      selectedRowKeys,
      quickSearch,
      renamingIndex,
      dispatch,
      selectAll,
      closeQuickSearch,
      toggleSelection,
      rangeSelect,
      performQuickSearch,
      onSelectionChange,
      onNavigateToDir,
      onNavigateToParent,
      onCopy,
      onMove,
      onDelete,
      onCreateDir,
      onViewFile,
      onOpenExternal,
      onNavigateToArchive,
      onMultiRename,
      onStartRename,
      containerRef,
    ]
  );

  /**
   * 活动窗格全局监听：点击列表后焦点常在子元素上，容器 onKeyDown 收不到 F 键。
   */
  useEffect(() => {
    if (!isFocused) return;

    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreKeyboardShortcut(e.target)) return;
      if (e.isComposing) return;

      handleKeyDown({
        key: e.key,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        preventDefault: () => e.preventDefault(),
        target: e.target,
        nativeEvent: e,
      } as React.KeyboardEvent);
    };

    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, [isFocused, handleKeyDown]);

  return {
    cursorIndex,
    setCursorIndex,
    isFocused,
    quickSearch,
    handleKeyDown,
  };
}
