# RFC-023: Extended Parity P1 Closure

| 字段         | 值                                      |
| ------------ | --------------------------------------- |
| **编号**     | RFC-023                                 |
| **标题**     | Extended Parity P1 Closure              |
| **状态**     | Draft · ⏳ 待开始                       |
| **阶段**     | Phase 6 — TC Parity Closure             |
| **作者**     | Explorasa Core Team                     |
| **创建日期** | 2026-07-24                              |
| **最后更新** | 2026-07-24                              |
| **依赖**     | RFC-013、RFC-001                        |

---

## Summary

关闭 **RFC-013** 剩余 P1：**Tauri WebView E2E**（tauri-driver）、**用户命令条**（保存命名 shell 片段）、**删除撤销**（回收站级，方案 B）。

---

## Goals

### P0

1. `pnpm e2e:tauri`（或等价）文档 + 脚本：启动、切窗格、F5/F7 fixture 目录。
2. **用户命令条**：底部/工具栏执行预置一行命令（与 RFC-007 交互终端互补）。

### P1

3. **删除撤销**：从回收站恢复（平台 `trash` crate 能力边界内）。
4. 可选 CI job（`workflow_dispatch` / nightly）跑 Playwright 或 tauri-driver。

---

## Implementation Details（检查清单）

- [ ] `e2e-tauri/` 或 Playwright second project
- [ ] `UserCommandsPanel` + 持久化 JSON
- [ ] 删除撤销 Rust 路径设计与 RFC-013 栈合并
- [ ] README / AGENTS 更新

---

## Dependencies

- RFC-013、RFC-001、RFC-007、tauri-driver（可选）
