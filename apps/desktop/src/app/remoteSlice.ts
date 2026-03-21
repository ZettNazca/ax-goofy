import { createSlice, PayloadAction } from "@reduxjs/toolkit";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 单个远程会话的前端状态 */
export interface RemoteSession {
  /** 唯一会话标识（Rust 端分配的 UUID） */
  id: string;
  /** 协议类型 */
  protocol: "ftp" | "sftp";
  /** 主机地址 */
  host: string;
  /** 端口号 */
  port: number;
  /** 用户名 */
  username: string;
  /** 是否已连接 */
  connected: boolean;
  /** 当前浏览的远程目录路径 */
  currentPath: string;
}

/** 远程连接模块的 Redux 状态 */
interface RemoteState {
  /** 活跃会话映射: sessionId → RemoteSession */
  sessions: Record<string, RemoteSession>;
  /** 连接对话框是否打开 */
  connectDialogOpen: boolean;
  /** 连接中标志 */
  connecting: boolean;
  /** 最近一次错误信息 */
  error: string | null;
}

// ---------------------------------------------------------------------------
// 初始状态
// ---------------------------------------------------------------------------

const initialState: RemoteState = {
  sessions: {},
  connectDialogOpen: false,
  connecting: false,
  error: null,
};

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const remoteSlice = createSlice({
  name: "remote",
  initialState,
  reducers: {
    /** 打开/关闭连接对话框 */
    setConnectDialogOpen(state, action: PayloadAction<boolean>) {
      state.connectDialogOpen = action.payload;
      if (action.payload) {
        state.error = null;
      }
    },

    /** 设置连接中状态 */
    setConnecting(state, action: PayloadAction<boolean>) {
      state.connecting = action.payload;
    },

    /** 添加已建立的远程会话 */
    addSession(state, action: PayloadAction<RemoteSession>) {
      state.sessions[action.payload.id] = action.payload;
      state.connecting = false;
      state.error = null;
    },

    /** 移除远程会话 */
    removeSession(state, action: PayloadAction<string>) {
      delete state.sessions[action.payload];
    },

    /** 更新会话的当前浏览路径 */
    updateSessionPath(
      state,
      action: PayloadAction<{ sessionId: string; path: string }>
    ) {
      const session = state.sessions[action.payload.sessionId];
      if (session) {
        session.currentPath = action.payload.path;
      }
    },

    /** 设置错误信息 */
    setRemoteError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
      state.connecting = false;
    },
  },
});

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export const {
  setConnectDialogOpen,
  setConnecting,
  addSession,
  removeSession,
  updateSessionPath,
  setRemoteError,
} = remoteSlice.actions;

export default remoteSlice.reducer;
