# RFC-017: Search & Duplicate Finder

| 字段         | 值                                      |
| ------------ | --------------------------------------- |
| **编号**     | RFC-017                                 |
| **标题**     | Search & Duplicate Finder               |
| **状态**     | Draft · ⏳ 待开始                       |
| **阶段**     | Phase 6 — TC Parity Closure             |
| **作者**     | Explorasa Core Team                     |
| **创建日期** | 2026-07-24                              |
| **最后更新** | 2026-07-24                              |
| **依赖**     | RFC-004、RFC-006（归档内搜索 P2）       |

---

## Summary

补齐 **RFC-004** 未交付能力：**重复文件查找**（TC 按大小→哈希递进）、**保存搜索模板**、**归档内全文搜索**（依赖 RFC-019 归档虚拟路径）。

---

## Goals

### P0

1. `find_duplicates` Rust 命令：按目录递归，大小分组 → 部分哈希 → 完整哈希。
2. `DuplicateFinder` UI：分组展示，用户选择保留/删除其余。

### P1

3. **保存/加载搜索条件**（名称、路径、过滤器 JSON）。
4. **归档内搜索**：在虚拟归档路径上遍历条目并匹配（与 RFC-019 协调）。

---

## Implementation Details（检查清单）

- [ ] `crates/explorasa-search`：`find_duplicates` + 取消支持
- [ ] `DuplicateFinder.tsx` + `searchSlice` 状态
- [ ] 搜索模板持久化（`config_commands` 或独立 JSON）
- [ ] Jest reducer 测试；Rust 临时目录夹具

---

## Dependencies

- RFC-004、`crates/explorasa-search`、RFC-006 / RFC-019
