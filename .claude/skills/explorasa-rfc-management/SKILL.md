---
name: explorasa-rfc-management
description: >-
  Operates Explorasa's RFC lifecycle: ROADMAP.md is the single source of truth for
  progress; specs live in docs/rfc/NNN-*.md; naming and duties in explorasa-rfc-workflow;
  TASK_TRACKING.md holds sprint checklists. Use when the user asks to manage RFCs,
  start or finish an RFC, sync roadmap or TASK_TRACKING, implement according to RFC,
  Phase 5 / RFC-013+, Total Commander feature specs, or wants Claude to drive work from RFCs.
---

# Explorasa RFC 管理（Claude / Cursor 操作手册）

本技能说明 **RFC 驱动开发时的接话顺序与自检**。细则见 **`explorasa-rfc-workflow`**。

## 与 `explorasa-rfc-workflow` 的分工

| 技能 | 侧重 |
|------|------|
| **explorasa-rfc-workflow** | 规范：各文件职责、何时更新 ROADMAP / TASK_TRACKING、新建 RFC 步骤 |
| **explorasa-rfc-management**（本文件） | 执行：用户意图 → 动作序列 → 自检 |

代理遇到 RFC 相关任务时：**先读本文件，再按需打开 `explorasa-rfc-workflow`**。

## 文件分工（**进度只看 `ROADMAP.md`**）

1. **`ROADMAP.md`（根目录）** — **唯一权威进度表**：✅ 🔨 ⏳ ❌、阶段、备注。
2. **`docs/rfc/NNN-kebab-title.md`** — 各 RFC 规格；**依赖**写在篇内，**不**再维护 `000-roadmap`；命名与正文结构见 **`explorasa-rfc-workflow`**。
3. **`TASK_TRACKING.md`** — 当前 1～2 个 RFC 的冲刺 `[ ]` 清单与日期。

资源：**`docs/rfc/assets/`**。

**归档 / 移动 RFC 文件**：须**同时**核对（1）`ROADMAP.md`、（2）该 RFC **Implementation 检查清单**、（3）用户是否明确要求改仓库结构。**禁止**仅因 ✅ 就批量移动 `docs/rfc/*.md`。

## 用户意图 → 代理动作（速查）

### A. 「新建 RFC / 加 Phase / 立项」

1. 打开 **`ROADMAP.md`** + 列出 `docs/rfc/*.md`，确定 **NNN** 与 **Phase**。
2. 新建 `docs/rfc/NNN-kebab-case-title.md`（与 **`ROADMAP.md`** 编号一致；结构见 **`explorasa-rfc-workflow`**）。
3. 在 **`ROADMAP.md`** 增加一行，状态 **⏳**。
4. **不要**在未开工时填满 **`TASK_TRACKING.md`** 长清单。

### B. 「开工实现某 RFC」

1. 读 **`docs/rfc/NNN-*.md`**、**`ROADMAP.md`**、**`TASK_TRACKING.md`**。
2. **`ROADMAP.md`**：**⏳ → 🔨**。
3. **`TASK_TRACKING.md`**：新建 `## RFC-NNN`，**开始时间**，复制 RFC 检查清单为 `[ ]`。

### C. 「推进 / 完工 / 取消」

| 事件 | `ROADMAP.md` | `TASK_TRACKING.md` | RFC 正文 |
|------|--------------|---------------------|----------|
| 推进 | 保持 🔨 | `[x]` + 日期进度 | 可选 **最后更新** |
| 主要交付完成 | **🔨 → ✅** | **✅** + 验证命令 | **最后更新** |
| 取消 / 延期 | **❌ 或 Deferred** | ⏸️ 或 ✅（注明） | 元数据或 Alternatives |
| 范围变大 / 拆 RFC | **先**更 `ROADMAP.md` | 调整清单 | **Proposed Solution**、篇内依赖 |

### D. 「只改文档」

- Draft 未开工：可只改 **`docs/rfc/NNN-*.md`**。**新建 RFC** 仍须 **`ROADMAP.md` ⏳**。
- 实现与规格不一致：优先 **更新 RFC** 正文。

### E. 「按 RFC 实现」

1. Implementation Details + **`TASK_TRACKING`**。
2. 偏离 RFC → 先改 RFC 再改代码或清单。
3. 做 **§ 会话收尾自检**。

## 会话收尾自检

- [ ] 开工/完工/取消/新增 RFC → **`ROADMAP.md`** 已更新？
- [ ] 改了阶段/依赖 → **`ROADMAP.md`** 与 RFC 元数据一致？
- [ ] **`TASK_TRACKING.md`** 与本次提交一致？
- [ ] 新图 → **`docs/rfc/assets/`** 并已引用？

## 短提示

**规格**在 `docs/rfc/`，**进度**在根目录 **`ROADMAP.md`**，**本周台账**在 **`TASK_TRACKING.md`**。

## 关联

- `.cursor/rules/explorasa-rfc-agent.mdc`
- `AGENTS.md`
