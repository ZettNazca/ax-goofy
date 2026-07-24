# RFC-019: Archive Format Parity

| 字段         | 值                                      |
| ------------ | --------------------------------------- |
| **编号**     | RFC-019                                 |
| **标题**     | Archive Format Parity                   |
| **状态**     | Draft · ⏳ 待开始                       |
| **阶段**     | Phase 6 — TC Parity Closure             |
| **作者**     | Explorasa Core Team                     |
| **创建日期** | 2026-07-24                              |
| **最后更新** | 2026-07-24                              |
| **依赖**     | RFC-006、RFC-015                        |

---

## Summary

将归档能力从 **ZIP/TAR/TAR.GZ** 扩展到 TC 常见格式：**7Z/RAR 只读**、**TAR.BZ2/XZ**、**归档互拷/追加**、**嵌套归档**、**加密 ZIP**、**分卷**（后两项 P2）。

---

## Goals

### P0

1. **只读浏览**：7Z、RAR（列表 + 选择性提取）。
2. **读写**：TAR.BZ2、TAR.XZ（与现有 compress/extract 管线一致）。

### P1

3. **归档 → 归档** 复制（经临时目录中转，可队列）。
4. **向已有 ZIP/TAR 追加** 文件。

### P2

5. 嵌套归档（zip 内 zip）；加密 ZIP；分卷 ZIP/RAR。

---

## Implementation Details（检查清单）

- [ ] `crates/explorasa-archive`：格式 trait + 7z/rar 只读后端选型
- [ ] `detect_format` 扩展 + 单测
- [ ] 虚拟路径解析与 `fileManagerSlice` 联调
- [ ] 进度/取消与 RFC-001 队列一致

---

## Dependencies

- RFC-006、RFC-015、`crates/explorasa-archive`
