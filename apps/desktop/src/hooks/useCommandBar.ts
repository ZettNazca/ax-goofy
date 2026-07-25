import { useEffect, useCallback, useRef } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import {
  setInputValue,
  commandStarted,
  appendOutput,
  commandCompleted,
  commandError,
  toggleOutputExpanded,
  clearOutput,
  addHistory,
  historyPrev,
  historyNext,
  toggleVisible,
} from "../app/commandBarSlice";
import { selectActiveTabPath } from "../app/tabsSlice";
import {
  executeCommand,
  killProcess,
  openTerminal,
  onCommandOutput,
  onCommandComplete,
} from "../api/shell-bridge";

/**
 * 命令栏核心逻辑 hook
 *
 * 职责：
 * - 订阅 Tauri 命令输出/完成事件，映射到 Redux actions
 * - 提供命令执行、终止、历史导航等操作函数
 * - 从 Redux 读取焦点窗格活动标签路径作为 CWD
 */
export function useCommandBar() {
  const dispatch = useAppDispatch();
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    visible,
    inputValue,
    isRunning,
    currentPid,
    outputLines,
    outputExpanded,
    history,
    error,
  } = useAppSelector((s) => s.commandBar);

  const activePaneIndex = useAppSelector(
    (s) => s.tabs.focusedPaneIndex,
  );
  const cwd = useAppSelector(
    (s) => selectActiveTabPath(s, s.tabs.focusedPaneIndex),
  );

  // ----- 订阅 Tauri 事件 -----
  useEffect(() => {
    const unlisteners: Array<() => void> = [];

    onCommandOutput((output) => {
      dispatch(appendOutput({ stream: output.stream, data: output.data }));
    }).then((u) => unlisteners.push(u));

    onCommandComplete((result) => {
      dispatch(
        commandCompleted({
          exitCode: result.exitCode,
          durationMs: result.durationMs,
        }),
      );
    }).then((u) => unlisteners.push(u));

    return () => {
      unlisteners.forEach((u) => u());
    };
  }, [dispatch]);

  // ----- 执行命令 -----
  const doExecute = useCallback(async () => {
    const cmd = inputValue.trim();
    if (!cmd || isRunning) return;

    dispatch(addHistory(cmd));
    dispatch(setInputValue(""));

    // 在输出中显示执行的命令
    dispatch(
      appendOutput({ stream: "stdout", data: `$ ${cmd}` }),
    );

    try {
      const pid = await executeCommand(cmd, cwd);
      dispatch(commandStarted(pid));
    } catch (e) {
      dispatch(commandError(String(e)));
    }
  }, [dispatch, inputValue, isRunning, cwd]);

  /** 直接执行指定命令（用户命令条用，不依赖 inputValue 状态刷新） */
  const runCommand = useCallback(
    async (cmd: string) => {
      const trimmed = cmd.trim();
      if (!trimmed || isRunning) return;

      dispatch(addHistory(trimmed));
      dispatch(
        appendOutput({ stream: "stdout", data: `$ ${trimmed}` }),
      );

      try {
        const pid = await executeCommand(trimmed, cwd);
        dispatch(commandStarted(pid));
      } catch (e) {
        dispatch(commandError(String(e)));
      }
    },
    [dispatch, isRunning, cwd],
  );

  // ----- 终止命令 -----
  const doKill = useCallback(async () => {
    if (currentPid === null) return;
    try {
      await killProcess(currentPid);
    } catch (e) {
      console.error("终止命令失败:", e);
    }
  }, [currentPid]);

  // ----- 打开外部终端 -----
  const doOpenTerminal = useCallback(async () => {
    try {
      await openTerminal(cwd);
    } catch (e) {
      console.error("打开终端失败:", e);
    }
  }, [cwd]);

  // ----- 键盘事件处理（绑定到 CommandBar 的 input 元素） -----
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      switch (e.key) {
        case "Enter": {
          if (e.ctrlKey || e.metaKey) {
            // Ctrl+Enter / Ctrl+Shift+Enter → 插入文件名/路径（P1，暂不实现）
            break;
          }
          e.preventDefault();
          doExecute();
          break;
        }
        case "ArrowUp": {
          e.preventDefault();
          dispatch(historyPrev());
          break;
        }
        case "ArrowDown": {
          e.preventDefault();
          dispatch(historyNext());
          break;
        }
        case "c": {
          if (e.ctrlKey && isRunning) {
            e.preventDefault();
            doKill();
          }
          break;
        }
        case "Escape": {
          if (outputExpanded) {
            dispatch(toggleOutputExpanded());
          }
          break;
        }
        default:
          break;
      }
    },
    [dispatch, doExecute, doKill, isRunning, outputExpanded],
  );

  return {
    visible,
    inputValue,
    isRunning,
    currentPid,
    outputLines,
    outputExpanded,
    history,
    error,
    cwd,
    activePaneIndex,
    inputRef,

    // Actions
    setInputValue: (val: string) => dispatch(setInputValue(val)),
    doExecute,
    runCommand,
    doKill,
    doOpenTerminal,
    toggleOutput: () => dispatch(toggleOutputExpanded()),
    doClearOutput: () => dispatch(clearOutput()),
    toggleVisible: () => dispatch(toggleVisible()),
    handleKeyDown,
  };
}
