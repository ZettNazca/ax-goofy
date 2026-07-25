import { useCallback, useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import {
  replaceUserCommands,
  setUserCommands,
} from "../app/userCommandsSlice";
import {
  loadUserCommands,
  saveUserCommands,
  type UserCommand,
} from "../api/user-commands-bridge";
import { useCommandBar } from "./useCommandBar";

/** RFC-023：加载/保存用户命令，并通过 CommandBar 执行 */
export function useUserCommands() {
  const dispatch = useAppDispatch();
  const commands = useAppSelector((s) => s.userCommands.commands);
  const loaded = useAppSelector((s) => s.userCommands.loaded);
  const { runCommand, isRunning } = useCommandBar();

  useEffect(() => {
    if (loaded) return;
    void loadUserCommands()
      .then((data) => dispatch(setUserCommands(data.commands)))
      .catch((e) => console.error("加载用户命令失败:", e));
  }, [dispatch, loaded]);

  const persistCommands = useCallback(
    async (next: UserCommand[]) => {
      dispatch(replaceUserCommands(next));
      try {
        await saveUserCommands({ version: 1, commands: next });
      } catch (e) {
        console.error("保存用户命令失败:", e);
      }
    },
    [dispatch],
  );

  const runSavedCommand = useCallback(
    (command: string) => {
      void runCommand(command);
    },
    [runCommand],
  );

  return {
    commands,
    isRunning,
    persistCommands,
    runSavedCommand,
  };
}
