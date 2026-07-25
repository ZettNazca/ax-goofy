import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { UserCommand } from "../api/user-commands-bridge";

interface UserCommandsState {
  commands: UserCommand[];
  loaded: boolean;
}

const initialState: UserCommandsState = {
  commands: [],
  loaded: false,
};

const userCommandsSlice = createSlice({
  name: "userCommands",
  initialState,
  reducers: {
    setUserCommands(state, action: PayloadAction<UserCommand[]>) {
      state.commands = action.payload;
      state.loaded = true;
    },
    replaceUserCommands(state, action: PayloadAction<UserCommand[]>) {
      state.commands = action.payload.map((c, i) => ({
        ...c,
        sortOrder: i,
      }));
    },
  },
});

export const { setUserCommands, replaceUserCommands } = userCommandsSlice.actions;
export default userCommandsSlice.reducer;
