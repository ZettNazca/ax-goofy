/**
 * viewerSlice.ts — 文件查看器 Redux 状态管理 (RFC-005)
 *
 * 管理文件查看器的打开/关闭、当前查看模式、文件内容缓存、
 * 分页偏移量等状态。
 */
import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import type {
  FileTextChunk,
  FileHexChunk,
  FileMetadata,
  HexLine,
} from "../api/viewer-bridge";
import {
  readFileText,
  readFileHex,
  getFileMetadata,
} from "../api/viewer-bridge";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 查看模式 */
export type ViewerMode = "text" | "hex" | "image";

/** 默认文本分块大小 (64KB) */
const DEFAULT_TEXT_CHUNK = 65536;
/** 默认十六进制分块大小 (4KB) */
const DEFAULT_HEX_CHUNK = 4096;

// ---------------------------------------------------------------------------
// 状态接口
// ---------------------------------------------------------------------------

interface ViewerState {
  /** 查看器是否打开 */
  isOpen: boolean;
  /** 当前查看模式 */
  mode: ViewerMode;
  /** 当前查看的文件路径 */
  filePath: string | null;
  /** 文件元数据 */
  fileInfo: FileMetadata | null;
  /** 当前文本内容 */
  textContent: string;
  /** 文本当前偏移量 */
  textOffset: number;
  /** 文本块的文件总大小 */
  textTotalSize: number;
  /** 文本是否已到达 EOF */
  textIsEof: boolean;
  /** 十六进制行数据 */
  hexLines: HexLine[];
  /** 十六进制当前偏移量 */
  hexOffset: number;
  /** 十六进制块的文件总大小 */
  hexTotalSize: number;
  /** 十六进制是否已到达 EOF */
  hexIsEof: boolean;
  /** 是否正在加载 */
  loading: boolean;
  /** 错误信息 */
  error: string | null;
}

const initialState: ViewerState = {
  isOpen: false,
  mode: "text",
  filePath: null,
  fileInfo: null,
  textContent: "",
  textOffset: 0,
  textTotalSize: 0,
  textIsEof: true,
  hexLines: [],
  hexOffset: 0,
  hexTotalSize: 0,
  hexIsEof: true,
  loading: false,
  error: null,
};

// ---------------------------------------------------------------------------
// 异步 Thunks
// ---------------------------------------------------------------------------

/** 打开文件查看器：获取元数据并根据文件类型自动选择查看模式 */
export const openViewer = createAsyncThunk<
  { info: FileMetadata; text?: FileTextChunk; hex?: FileHexChunk },
  string
>("viewer/open", async (filePath) => {
  const info = await getFileMetadata(filePath);

  // 根据文件类型自动选择模式并预加载首块内容
  if (info.isImage) {
    return { info };
  }

  if (info.isText) {
    const text = await readFileText(filePath, 0, DEFAULT_TEXT_CHUNK);
    return { info, text };
  }

  // 默认以十六进制模式打开
  const hex = await readFileHex(filePath, 0, DEFAULT_HEX_CHUNK);
  return { info, hex };
});

/** 加载文本下一块 */
export const loadTextChunk = createAsyncThunk<
  FileTextChunk,
  { path: string; offset: number }
>("viewer/loadTextChunk", async ({ path, offset }) => {
  return readFileText(path, offset, DEFAULT_TEXT_CHUNK);
});

/** 加载十六进制下一块 */
export const loadHexChunk = createAsyncThunk<
  FileHexChunk,
  { path: string; offset: number }
>("viewer/loadHexChunk", async ({ path, offset }) => {
  return readFileHex(path, offset, DEFAULT_HEX_CHUNK);
});

/** 切换模式时按需加载对应数据 */
export const switchMode = createAsyncThunk<
  { mode: ViewerMode; text?: FileTextChunk; hex?: FileHexChunk },
  { path: string; mode: ViewerMode }
>("viewer/switchMode", async ({ path, mode }) => {
  if (mode === "text") {
    const text = await readFileText(path, 0, DEFAULT_TEXT_CHUNK);
    return { mode, text };
  }
  if (mode === "hex") {
    const hex = await readFileHex(path, 0, DEFAULT_HEX_CHUNK);
    return { mode, hex };
  }
  return { mode };
});

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const viewerSlice = createSlice({
  name: "viewer",
  initialState,
  reducers: {
    /** 关闭查看器并重置状态 */
    closeViewer(state) {
      Object.assign(state, initialState);
    },
  },
  extraReducers: (builder) => {
    // -- openViewer --
    builder.addCase(openViewer.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(openViewer.fulfilled, (state, action) => {
      const { info, text, hex } = action.payload;
      state.isOpen = true;
      state.loading = false;
      state.filePath = info.path;
      state.fileInfo = info;

      if (info.isImage) {
        state.mode = "image";
      } else if (text) {
        state.mode = "text";
        state.textContent = text.text;
        state.textOffset = text.offset + text.bytesRead;
        state.textTotalSize = text.totalSize;
        state.textIsEof = text.isEof;
      } else if (hex) {
        state.mode = "hex";
        state.hexLines = hex.lines;
        state.hexOffset = hex.offset + hex.bytesRead;
        state.hexTotalSize = hex.totalSize;
        state.hexIsEof = hex.isEof;
      }
    });
    builder.addCase(openViewer.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message ?? "打开文件失败";
    });

    // -- loadTextChunk --
    builder.addCase(loadTextChunk.fulfilled, (state, action) => {
      const chunk = action.payload;
      state.textContent += chunk.text;
      state.textOffset = chunk.offset + chunk.bytesRead;
      state.textIsEof = chunk.isEof;
    });

    // -- loadHexChunk --
    builder.addCase(loadHexChunk.fulfilled, (state, action) => {
      const chunk = action.payload;
      state.hexLines = [...state.hexLines, ...chunk.lines];
      state.hexOffset = chunk.offset + chunk.bytesRead;
      state.hexIsEof = chunk.isEof;
    });

    // -- switchMode --
    builder.addCase(switchMode.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(switchMode.fulfilled, (state, action) => {
      const { mode, text, hex } = action.payload;
      state.mode = mode;
      state.loading = false;

      if (text) {
        state.textContent = text.text;
        state.textOffset = text.offset + text.bytesRead;
        state.textTotalSize = text.totalSize;
        state.textIsEof = text.isEof;
      }
      if (hex) {
        state.hexLines = hex.lines;
        state.hexOffset = hex.offset + hex.bytesRead;
        state.hexTotalSize = hex.totalSize;
        state.hexIsEof = hex.isEof;
      }
    });
    builder.addCase(switchMode.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message ?? "切换模式失败";
    });
  },
});

export const { closeViewer } = viewerSlice.actions;
export default viewerSlice.reducer;
