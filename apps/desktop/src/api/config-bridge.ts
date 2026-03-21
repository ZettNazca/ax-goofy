import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// 类型定义（与 Rust config_commands.rs 对应，JSON 透传）
// ---------------------------------------------------------------------------

/** 从配置文件加载用户配置 JSON（文件不存在时返回空对象） */
export const loadConfig = (): Promise<Record<string, unknown>> =>
  invoke<Record<string, unknown>>("load_config");

/** 将用户配置 JSON 持久化到磁盘 */
export const saveConfig = (config: Record<string, unknown>): Promise<void> =>
  invoke<void>("save_config", { config });

/** 删除配置文件并恢复默认设置 */
export const resetConfig = (): Promise<void> =>
  invoke<void>("reset_config");
