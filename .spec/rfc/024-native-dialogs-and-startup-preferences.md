# RFC-024: Native Dialogs & Startup Preferences

| 字段         | 值                                      |
| ------------ | --------------------------------------- |
| **编号**     | RFC-024                                 |
| **标题**     | Native Dialogs & Startup Preferences    |
| **状态**     | Draft · ⏳ 待开始                       |
| **阶段**     | Phase 6 — TC Parity Closure             |
| **作者**     | Explorasa Core Team                     |
| **创建日期** | 2026-07-24                              |
| **最后更新** | 2026-07-24                              |
| **依赖**     | RFC-014、RFC-012                        |

---

## Summary

关闭 **RFC-014** P1/P2：**Tauri 原生选目录** `defaultPath`、**用户可配置首选启动目录**（覆盖 home）。

---

## Goals

### P0

1. 菜单/工具栏 **打开文件夹**、**另存为** 等使用 `tauri-plugin-dialog`，`defaultPath = effectiveDir(焦点窗格, home)`。
2. IPC 与前端 `effectiveDir()` 对齐（RFC-014）。

### P1

3. 设置项：**启动时打开目录**（home / 上次路径 / 自定义路径）。
4. 与 RFC-002 持久化不冲突（自定义仅作空路径 fallback）。

---

## Implementation Details（检查清单）

- [ ] `tauri-plugin-dialog` 依赖与 capability
- [ ] `open_directory` / `save_file` 命令封装
- [ ] `SettingsDialog` 启动目录选项
- [ ] Jest：`effectiveDir` 与启动 bootstrap 用例

---

## Dependencies

- RFC-014、RFC-012、Tauri dialog plugin
