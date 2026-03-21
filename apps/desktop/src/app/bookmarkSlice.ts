import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import type {
  BookmarksData,
  BookmarkCategory,
  Bookmark,
} from "../api/bookmark-bridge";
import { loadBookmarks, saveBookmarks } from "../api/bookmark-bridge";

// ---------------------------------------------------------------------------
// 状态接口
// ---------------------------------------------------------------------------

interface BookmarkState {
  /** 书签分类列表（含嵌套书签） */
  categories: BookmarkCategory[];
  /** 是否显示书签工具栏 */
  showBar: boolean;
  /** 书签管理对话框是否打开 */
  dialogOpen: boolean;
  /** 当前选中的书签 ID（用于编辑高亮） */
  selectedBookmarkId: string | null;
  /** 数据是否已完成初始加载 */
  loaded: boolean;
  /** 错误信息 */
  error: string | null;
}

const initialState: BookmarkState = {
  categories: [],
  showBar: false,
  dialogOpen: false,
  selectedBookmarkId: null,
  loaded: false,
  error: null,
};

// ---------------------------------------------------------------------------
// 辅助：生成完整的持久化数据对象
// ---------------------------------------------------------------------------

const toData = (state: BookmarkState): BookmarksData => ({
  version: 1,
  categories: state.categories,
  showBar: state.showBar,
});

// ---------------------------------------------------------------------------
// 异步 Thunks
// ---------------------------------------------------------------------------

/** 初始化：从配置文件加载书签 */
export const fetchBookmarks = createAsyncThunk(
  "bookmarks/fetch",
  async () => {
    const data = await loadBookmarks();
    return data;
  }
);

/** 持久化保存当前书签状态（由 reducer 在变更后触发） */
export const persistBookmarks = createAsyncThunk(
  "bookmarks/persist",
  async (data: BookmarksData) => {
    await saveBookmarks(data);
  }
);

// ---------------------------------------------------------------------------
// Slice
// ---------------------------------------------------------------------------

const bookmarkSlice = createSlice({
  name: "bookmarks",
  initialState,
  reducers: {
    /** 打开/关闭书签管理对话框 */
    setBookmarkDialogOpen(state, action: PayloadAction<boolean>) {
      state.dialogOpen = action.payload;
    },

    /** 设置选中的书签 ID */
    setSelectedBookmark(state, action: PayloadAction<string | null>) {
      state.selectedBookmarkId = action.payload;
    },

    /** 切换书签工具栏可见性 */
    toggleBookmarkBar(state) {
      state.showBar = !state.showBar;
    },

    /** 批量设置书签数据（用于导入等场景） */
    setBookmarksData(state, action: PayloadAction<BookmarksData>) {
      state.categories = action.payload.categories;
      state.showBar = action.payload.showBar;
    },

    /** 添加新分类 */
    addCategory(state, action: PayloadAction<{ id: string; name: string }>) {
      const maxOrder = state.categories.reduce(
        (max, c) => Math.max(max, c.sortOrder),
        -1
      );
      state.categories.push({
        id: action.payload.id,
        name: action.payload.name,
        bookmarks: [],
        sortOrder: maxOrder + 1,
      });
    },

    /** 更新分类名称 */
    updateCategory(
      state,
      action: PayloadAction<{ id: string; name: string }>
    ) {
      const cat = state.categories.find((c) => c.id === action.payload.id);
      if (cat) {
        cat.name = action.payload.name;
      }
    },

    /** 删除分类（连带移除下属书签） */
    removeCategory(state, action: PayloadAction<string>) {
      state.categories = state.categories.filter(
        (c) => c.id !== action.payload
      );
    },

    /** 在指定分类中添加书签 */
    addBookmark(
      state,
      action: PayloadAction<{ categoryId: string; bookmark: Bookmark }>
    ) {
      const cat = state.categories.find(
        (c) => c.id === action.payload.categoryId
      );
      if (cat) {
        const maxOrder = cat.bookmarks.reduce(
          (max, b) => Math.max(max, b.sortOrder),
          -1
        );
        cat.bookmarks.push({
          ...action.payload.bookmark,
          sortOrder: maxOrder + 1,
        });
      }
    },

    /** 更新书签属性 */
    updateBookmark(
      state,
      action: PayloadAction<{
        categoryId: string;
        bookmarkId: string;
        name: string;
        path: string;
      }>
    ) {
      const cat = state.categories.find(
        (c) => c.id === action.payload.categoryId
      );
      if (cat) {
        const bm = cat.bookmarks.find(
          (b) => b.id === action.payload.bookmarkId
        );
        if (bm) {
          bm.name = action.payload.name;
          bm.path = action.payload.path;
        }
      }
    },

    /** 删除书签 */
    removeBookmark(
      state,
      action: PayloadAction<{ categoryId: string; bookmarkId: string }>
    ) {
      const cat = state.categories.find(
        (c) => c.id === action.payload.categoryId
      );
      if (cat) {
        cat.bookmarks = cat.bookmarks.filter(
          (b) => b.id !== action.payload.bookmarkId
        );
      }
    },

    /** 分类内书签重排序 */
    reorderBookmarks(
      state,
      action: PayloadAction<{
        categoryId: string;
        fromIndex: number;
        toIndex: number;
      }>
    ) {
      const cat = state.categories.find(
        (c) => c.id === action.payload.categoryId
      );
      if (cat) {
        const { fromIndex, toIndex } = action.payload;
        const [removed] = cat.bookmarks.splice(fromIndex, 1);
        cat.bookmarks.splice(toIndex, 0, removed);
        cat.bookmarks.forEach((b, i) => {
          b.sortOrder = i;
        });
      }
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchBookmarks.fulfilled, (state, action) => {
      state.categories = action.payload.categories;
      state.showBar = action.payload.showBar;
      state.loaded = true;
      state.error = null;
    });
    builder.addCase(fetchBookmarks.rejected, (state, action) => {
      state.error = action.error.message ?? "加载书签失败";
      state.loaded = true;
    });
  },
});

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

type RootStateWithBookmarks = { bookmarks: BookmarkState };

/** 获取所有书签（扁平列表） */
export const selectAllBookmarks = (
  state: RootStateWithBookmarks
): Bookmark[] => state.bookmarks.categories.flatMap((c) => c.bookmarks);

/** 获取书签工具栏是否可见 */
export const selectShowBar = (state: RootStateWithBookmarks): boolean =>
  state.bookmarks.showBar;

/** 获取书签管理对话框是否打开 */
export const selectDialogOpen = (state: RootStateWithBookmarks): boolean =>
  state.bookmarks.dialogOpen;

// ---------------------------------------------------------------------------
// 持久化辅助：外部调用此方法触发保存（在 dispatch action 后调用）
// ---------------------------------------------------------------------------

export { toData as bookmarkStateToData };

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export const {
  setBookmarkDialogOpen,
  setSelectedBookmark,
  toggleBookmarkBar,
  setBookmarksData,
  addCategory,
  updateCategory,
  removeCategory,
  addBookmark,
  updateBookmark,
  removeBookmark,
  reorderBookmarks,
} = bookmarkSlice.actions;

export default bookmarkSlice.reducer;
