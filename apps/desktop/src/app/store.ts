import { configureStore } from "@reduxjs/toolkit";
import fileManagerReducer from "./fileManagerSlice";
import fileOpsReducer from "./fileOpsSlice";
import searchReducer from "./searchSlice";
import tabsReducer from "./tabsSlice";
import commandBarReducer from "./commandBarSlice";
import bookmarkReducer from "./bookmarkSlice";
import viewerReducer from "./viewerSlice";
import renameReducer from "./renameSlice";
import configReducer from "./configSlice";
import syncReducer from "./syncSlice";
import remoteReducer from "./remoteSlice";
import userCommandsReducer from "./userCommandsSlice";

const store = configureStore({
    reducer: {
        fileManager: fileManagerReducer,
        fileOps: fileOpsReducer,
        search: searchReducer,
        tabs: tabsReducer,
        commandBar: commandBarReducer,
        bookmarks: bookmarkReducer,
        viewer: viewerReducer,
        rename: renameReducer,
        config: configReducer,
        sync: syncReducer,
        remote: remoteReducer,
        userCommands: userCommandsReducer,
    },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export default store;
