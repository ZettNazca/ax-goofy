import { createSlice, PayloadAction } from "@reduxjs/toolkit";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 单行输出（stdout 或 stderr） */
export interface OutputLine {
  stream: "stdout" | "stderr";
  text: string;
  timestamp: number;
}

export interface CommandBarState {
  /** 命令栏是否可见 */
  visible: boolean;
  /** 当前输入值 */
  inputValue: string;
  /** 是否有命令正在运行 */
  isRunning: boolean;
  /** 运行中命令的 PID */
  currentPid: number | null;
  /** 输出行列表 */
  outputLines: OutputLine[];
  /** 输出面板是否展开 */
  outputExpanded: boolean;
  /** 命令历史列表（最新在前） */
  history: string[];
  /** 当前历史浏览位置（-1 = 不在浏览） */
  historyIndex: number;
  /** 执行前暂存的原始输入（用于历史浏览回退） */
  savedInput: string;
  /** 错误信息 */
  error: string | null;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 输出缓冲区最大行数 */
const MAX_OUTPUT_LINES = 10_000;

/** 历史记录最大条数 */
const MAX_HISTORY = 1_000;

// ---------------------------------------------------------------------------
// 初始状态
// ---------------------------------------------------------------------------

const initialState: CommandBarState = {
  visible: true,
  inputValue: "",
  isRunning: false,
  currentPid: null,
  outputLines: [],
  outputExpanded: false,
  history: [],
  historyIndex: -1,
  savedInput: "",
  error: null,
};

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const commandBarSlice = createSlice({
  name: "commandBar",
  initialState,
  reducers: {
    /** 切换命令栏可见性 */
    toggleVisible(state) {
      state.visible = !state.visible;
    },

    /** 设置输入框内容 */
    setInputValue(state, action: PayloadAction<string>) {
      state.inputValue = action.payload;
      // 用户手动编辑时重置历史浏览位置
      state.historyIndex = -1;
    },

    /** 命令开始执行 */
    commandStarted(state, action: PayloadAction<number>) {
      state.isRunning = true;
      state.currentPid = action.payload;
      state.outputExpanded = true;
      state.error = null;
    },

    /** 追加一行输出 */
    appendOutput(
      state,
      action: PayloadAction<{ stream: "stdout" | "stderr"; data: string }>,
    ) {
      state.outputLines.push({
        stream: action.payload.stream,
        text: action.payload.data,
        timestamp: Date.now(),
      });
      // 超出上限时丢弃最早的行
      if (state.outputLines.length > MAX_OUTPUT_LINES) {
        state.outputLines = state.outputLines.slice(-MAX_OUTPUT_LINES);
      }
    },

    /** 命令执行完成 */
    commandCompleted(
      state,
      action: PayloadAction<{
        exitCode: number | null;
        durationMs: number;
      }>,
    ) {
      state.isRunning = false;
      state.currentPid = null;
      // 追加退出码摘要行
      const { exitCode, durationMs } = action.payload;
      const duration =
        durationMs < 1000
          ? `${durationMs}ms`
          : `${(durationMs / 1000).toFixed(1)}s`;
      const codeText = exitCode === null ? "信号终止" : `${exitCode}`;
      state.outputLines.push({
        stream: exitCode === 0 ? "stdout" : "stderr",
        text: `[退出码: ${codeText}, 耗时: ${duration}]`,
        timestamp: Date.now(),
      });
    },

    /** 命令执行出错（启动失败等） */
    commandError(state, action: PayloadAction<string>) {
      state.isRunning = false;
      state.currentPid = null;
      state.error = action.payload;
      state.outputLines.push({
        stream: "stderr",
        text: `[错误] ${action.payload}`,
        timestamp: Date.now(),
      });
    },

    /** 切换输出面板展开/折叠 */
    toggleOutputExpanded(state) {
      state.outputExpanded = !state.outputExpanded;
    },

    /** 清除输出 */
    clearOutput(state) {
      state.outputLines = [];
    },

    /** 添加命令到历史（去重：已有则移到最前） */
    addHistory(state, action: PayloadAction<string>) {
      const cmd = action.payload;
      const existing = state.history.indexOf(cmd);
      if (existing !== -1) {
        state.history.splice(existing, 1);
      }
      state.history.unshift(cmd);
      if (state.history.length > MAX_HISTORY) {
        state.history.pop();
      }
    },

    /** 浏览历史——上一条 */
    historyPrev(state) {
      if (state.history.length === 0) return;
      if (state.historyIndex === -1) {
        state.savedInput = state.inputValue;
      }
      const next = Math.min(state.historyIndex + 1, state.history.length - 1);
      state.historyIndex = next;
      state.inputValue = state.history[next];
    },

    /** 浏览历史——下一条 */
    historyNext(state) {
      if (state.historyIndex <= 0) {
        state.historyIndex = -1;
        state.inputValue = state.savedInput;
        return;
      }
      state.historyIndex -= 1;
      state.inputValue = state.history[state.historyIndex];
    },

    /** 加载持久化的历史（应用启动时调用） */
    loadHistory(state, action: PayloadAction<string[]>) {
      state.history = action.payload.slice(0, MAX_HISTORY);
    },
  },
});

export const {
  toggleVisible,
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
  loadHistory,
} = commandBarSlice.actions;

export default commandBarSlice.reducer;
