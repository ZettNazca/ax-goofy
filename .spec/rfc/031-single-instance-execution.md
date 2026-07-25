# RFC-031: Single Instance Execution & Argument Forwarding

| 字段         | 值                                                |
| ------------ | ------------------------------------------------- |
| **编号**     | RFC-031                                           |
| **标题**     | Single Instance Execution & Argument Forwarding   |
| **状态**     | ✅ 完成                                         |
| **阶段**     | Phase 8 — Desktop Parity & System Integration     |
| **作者**     | Explorasa Core Team                               |
| **创建日期** | 2026-07-25                                        |
| **最后更新** | 2026-07-25                                        |
| **依赖**     | RFC-002 (Multi-Tab), Tauri Single Instance Plugin |

---

## Summary

实现 **Total Commander 级单实例运行限制（Single Instance Enforcement）**：在重复启动 Explorasa 时阻止开启多个桌面进程，自动将已存在的极速主窗口置顶置焦点，并把命令行传入的文件/目录路径转发给活动窗口打开。

---

## Goals

### P0 (必须)

1. **单实例锁**: 运行期间注册系统互斥锁（Single Instance Lock），重复启动时关闭新进程。
2. **窗口置顶焦点**: 唤醒已有 Explorasa 窗口并置于前端。
3. **参数转发**: 将新进程的命令行参数（如目标文件夹路径）传递给主进程。

---

## Implementation Details

- [x] `apps/desktop/src-tauri` 增加 `tauri-plugin-single-instance` 依赖与初始化。
- [x] 主窗口 unminimize/show/focus 恢复焦点事件处理。
- [x] 校验并更新 `ROADMAP.md` 与 `TASK_TRACKING.md`。
