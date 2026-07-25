import { invoke } from "@tauri-apps/api/core";

export interface UserCommand {
  id: string;
  name: string;
  command: string;
  sortOrder: number;
}

export interface UserCommandsData {
  version: number;
  commands: UserCommand[];
}

export const loadUserCommands = (): Promise<UserCommandsData> =>
  invoke<UserCommandsData>("load_user_commands");

export const saveUserCommands = (data: UserCommandsData): Promise<void> =>
  invoke<void>("save_user_commands", { data });
