import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 命令输出事件载荷（与 Rust CommandOutput 对应） */
export interface CommandOutput {
  pid: number;
  /** "stdout" | "stderr" */
  stream: "stdout" | "stderr";
  data: string;
}

/** 命令完成事件载荷（与 Rust CommandComplete 对应） */
export interface CommandComplete {
  pid: number;
  exitCode: number | null;
  /** 执行耗时（毫秒） */
  durationMs: number;
}

// ---------------------------------------------------------------------------
// 命令调用
// ---------------------------------------------------------------------------

/** 执行 shell 命令，返回子进程 PID */
export const executeCommand = (
  command: string,
  cwd: string,
): Promise<number> => invoke<number>("execute_command", { command, cwd });

/** 终止指定 PID 的子进程 */
export const killProcess = (pid: number): Promise<void> =>
  invoke<void>("kill_process", { pid });

/** 在系统终端中打开指定目录 */
export const openTerminal = (cwd: string): Promise<void> =>
  invoke<void>("open_terminal", { cwd });

// ---------------------------------------------------------------------------
// 事件监听
// ---------------------------------------------------------------------------

/** 监听命令输出事件（stdout / stderr 逐行流式推送） */
export const onCommandOutput = (
  callback: (output: CommandOutput) => void,
): Promise<UnlistenFn> =>
  listen<CommandOutput>("command-output", (event) => {
    callback(event.payload);
  });

/** 监听命令完成事件 */
export const onCommandComplete = (
  callback: (result: CommandComplete) => void,
): Promise<UnlistenFn> =>
  listen<CommandComplete>("command-complete", (event) => {
    callback(event.payload);
  });
