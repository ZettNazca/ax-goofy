# RFC-022: Customization & Tab Parity

| 字段         | 值                                      |
| ------------ | --------------------------------------- |
| **编号**     | RFC-022                                 |
| **标题**     | Customization & Tab Parity              |
| **状态**     | Draft · ⏳ 待开始                       |
| **阶段**     | Phase 6 — TC Parity Closure             |
| **作者**     | Explorasa Core Team                     |
| **创建日期** | 2026-07-24                              |
| **最后更新** | 2026-07-24                              |
| **依赖**     | RFC-002、RFC-012、RFC-003               |

---

## Summary

补齐 **RFC-012**（缩略图网格、Git 列、快捷键自定义 UI）与 **RFC-002** P1/P2（标签拖拽排序、标签颜色、标签间拖文件）。

---

## Goals

### P0

1. **缩略图/网格视图** 切换（图片/视频优先；列表 ↔ 网格）。
2. **标签拖拽排序**（`@dnd-kit/sortable` 用于 `TabBar`）。

### P1

3. 可选 **Git 状态列**（`git status --porcelain` 或 libgit2，性能可配置）。
4. **标签颜色标记**；右键菜单：关闭其他/关闭右侧（RFC-002 P1 剩余项核对）。
5. **设置 → 快捷键** 可编辑映射（与 RFC-003 联动）。

### P2

6. **标签间拖放文件**（移动/复制到另一标签路径）。

---

## Implementation Details（检查清单）

- [ ] `FilePane` view mode + `ThumbnailGrid`
- [ ] `TabBar` sortable 集成
- [ ] `configSlice` 扩展：git 列开关、快捷键 map
- [ ] 性能：大目录缩略图懒加载

---

## Dependencies

- RFC-002、RFC-012、RFC-003、`@dnd-kit/*`
