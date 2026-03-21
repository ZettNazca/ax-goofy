# Task Tracking

当前活跃任务的详细进度跟踪。

---

## RFC-001: Core File Operations

**状态**: 🔨 进行中
**开始时间**: 2026-03-15

### 检查清单

#### Rust 后端

- [x] 1. 添加 Cargo 依赖（`trash`, `uuid`, `tokio` features, `tempfile`）
- [x] 2. 创建 `file_ops.rs` — 定义数据结构（`FileOpProgress`, `ConflictInfo`, `FileOpResult`）
- [x] 3. 实现 `copy_files` 命令（分块进度报告、递归目录复制）
- [x] 4. 实现 `move_files` 命令（同分区 rename、跨分区 copy+delete）
- [x] 5. 实现 `delete_files` 命令（集成 trash crate、支持永久删除）
- [x] 6. 实现 `rename_file` 和 `create_dir` 命令
- [x] 7. 实现 `cancel_op` 命令（watch channel 中断机制）
- [x] 8. 实现冲突检测 + `resolve_conflict` 命令
- [x] 9. 在 `mod.rs` + `lib.rs` 注册所有新命令 + manage CancelRegistry/ConflictWaiter

#### 前端 — API 层

- [x] 10. 创建 `file-ops-bridge.ts` — 所有文件操作 invoke 封装
- [x] 11. 添加 `file-op-progress`、`file-op-conflict`、`file-op-complete` 事件监听

#### 前端 — 状态管理

- [x] 12. 创建 `fileOpsSlice.ts` — activeOperations、conflictPending、history
- [x] 13. 在 `store.ts` 中注册 fileOps reducer

#### 前端 — UI 组件

- [x] 14. 实现 `ProgressDialog` 组件（双进度条、速度、ETA、取消按钮）
- [x] 15. 实现 `ConflictDialog` 组件（覆盖/跳过/自动重命名/全部覆盖/全部跳过）
- [x] 16. 实现 `CreateDirDialog` 组件（F7 新建文件夹）
- [x] 17. 实现就地重命名（inline rename input in FilePane name column）

#### 集成

- [x] 18. 创建 `useFileOps` hook — 绑定 Tauri 事件到 Redux + 提供操作函数
- [x] 19. FilePane 绑定 F5/F6/F7/F8/Delete/Shift+F6 键盘事件
- [x] 20. App.tsx 集成 ProgressDialog + ConflictDialog overlay
- [x] 21. 操作完成后自动刷新两个窗格文件列表
- [x] 22. 底部状态栏显示活跃操作计数

#### 测试

- [x] 23. Rust 单元测试 — auto_rename (3 cases) + calc_dir_size (4 pass)
- [ ] 24. React 组件测试（ProgressDialog, ConflictDialog；✅ fileOpsSlice、✅ FilePane 已通过 Jest）
- [ ] 25. E2E 测试（Playwright: F5 复制、F7 新建、F8 删除）

### 任务进度

* 2026-03-15 — Rust 后端全部实现，cargo check + cargo test 通过（4/4 tests pass）
* 2026-03-15 — 前端 API 层、Redux、UI 组件、FilePane 集成全部完成，Vite 编译通过
* 2026-03-15 — FilePane Jest：`@explorasa/ui` 部分 mock + 真实 `ResizableTable`/`path`；完整 RootState；移除已废弃的 DnD 用例；`ResizableTable` 增加 `manualPagination` 消除 act 噪声

---
