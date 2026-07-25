# RFC-032: Top Header & Device Bar Layout Refactoring

| 字段         | 值                                                |
| ------------ | ------------------------------------------------- |
| **编号**     | RFC-032                                           |
| **标题**     | Top Header & Device Bar Layout Refactoring        |
| **状态**     | 🔨 进行中（**实现未达标**；曾误标 ✅，见 §验收回归） |
| **阶段**     | Phase 6 — TC Parity & Layout Closure              |
| **作者**     | Explorasa Core Team                               |
| **创建日期** | 2026-07-25                                        |
| **最后更新** | 2026-07-25（**范围纠正**：仅自定义系统标题栏；032a 布局重构已撤销） |
| **依赖**     | RFC-012, RFC-022                                  |

---

## Summary

**用户真实需求**：用 Tauri **自定义系统标题栏**（macOS `titleBarStyle: Overlay` + `data-tauri-drag-region`），**保留**现有双窗格布局、每窗格 DeviceBar、右上角主题/设置按钮。

**本 RFC 曾错误扩大为**「AppTopChrome / 单条 DeviceBar / 去 fixed」——该方向 **已撤销**，不得再实现。

**当前 P0**：

1. `tauri.conf.json`：`titleBarStyle: Overlay`、`hiddenTitle: true`、`acceptFirstMouse: true`
2. `core:window:allow-start-dragging` capability
3. `CustomTitleBar`：顶行拖窗区，**不**移动 DeviceBar / BookmarkBar / ThemeSwitcher
4. 真壳手测：拖标题栏移窗；交通灯可点；窗格内文件拖放（RFC-022）无冲突

**非本 RFC（勿做）**：改 DeviceBar 位置、删 `ThemeSwitcher` fixed、合并顶栏工具区。

---

## 验收回归（2026-07-25 截图）

> 记录用户反馈截图 #1（macOS Tauri 真壳，双窗格 + 设备栏可见）。用于回归对照，**非**已修复状态。

### 截图现象

| # | 现象 | 严重性 | 归属阶段 |
|---|------|--------|----------|
| 1 | 右上 **太阳（主题）** 与 **齿轮（设置）** 为独立灰底方块，`fixed` 悬浮，与左侧 `/`、`/Volumes/...` 设备 pill **垂直未对齐** | P0 | 032a |
| 2 | 齿轮按钮略高于太阳按钮（同一 `flex` 行内仍视觉不齐） | P1 | 032a |
| 3 | 太阳按钮下方透出 **绿色「执行」** 类控件（与底层 CommandBar / 用户命令条 z-index 或 `fixed` 叠层有关） | P0 | 032a |
| 4 | 顶区整体像 **系统默认窗口 + 临时贴上去的 Web 按钮**，无统一 Explorasa 顶栏样式 | P1 | 032a / 032b |
| 5 | 设备栏占满宽度，右侧无预留 **工具区槽位** → 主题/设置只能 `fixed` 压在设备按钮上 | P0 | 032a |

### 代码现状（与 RFC 目标不符）

```115:136:packages/ui/src/ThemeSwitcher.tsx
      <div className="fixed top-2 right-2 z-50 flex items-center gap-1">
        <button ... aria-label="切换主题">...</button>
        {onOpenSettings && (
          <button ... aria-label="打开设置">...</button>
        )}
      </div>
```

- `DeviceBar` 仍在 **每个 `FilePane` 内**（`layoutConfig.showDriveButtons`），非应用级单条顶栏（见 §DeviceBar 策略，已定稿 **策略 A**）。
- `App.tsx` 结构：`ThemeSwitcher` 包裹全书签栏 + 分屏 + 底栏；**无** `AppTopChrome` 组件。
- Tauri `tauri.conf.json` 使用 **默认原生标题栏**（`decorations` 未关），Web 层未提供自定义 titlebar → 用户感知「header 是系统的，不是我们的」（032b 项）。

---

## 为何看起来像「系统默认、未定制」

| 层 | 现状 | 用户感知 |
|----|------|----------|
| **OS / Tauri** | 原生 macOS 标题栏 + 交通灯 | 系统窗口 |
| **Web 顶区** | 每窗格 `DeviceBar`（灰条 + pill） | 像 TC 设备按钮，但与右侧工具脱节 |
| **全局操作** | `ThemeSwitcher` `fixed top-2 right-2 z-50` | 像调试浮层，非产品顶栏 |
| **书签/标签** | `BookmarkBar` 在 `App` 顶；`TabBar` **未**进顶栏（见 §与 RFC-012 边界） | 层次割裂 |

**结论**：不是缺皮肤，而是 **缺少一层统一的 App Chrome（顶栏契约）**；主题/设置应作为顶栏 `toolbar-end` 槽位，而不是 Radix Theme 包装器里的 `fixed` 补丁。

---

## 架构边界

```
Tauri Window（decorations：032a 保留系统栏；032b 按平台矩阵）
  └─ AppTopChrome（apps/desktop）     ← 唯一 window drag + 全局 tools + 应用级 DeviceBar
       ├─ TitleBarRow（032b）         ← data-tauri-drag-region：仅标题文字 + 行内空白
       ├─ BookmarkBar（可选，RFC-012） ← 全为 button；**不**参与 drag-region
       └─ ToolbarRow
            ├─ DeviceBar（策略 A）
            └─ HeaderToolbar（主题 / 设置）
  └─ SplitterLayout
       └─ FilePane ×2                 ← RFC-022 HTML5 文件拖放 **仅** 在此
            └─ TabBar（RFC-012，按窗格，**不**进 AppTopChrome）
```

| 包 | 组件 | 说明 |
|----|------|------|
| `packages/ui` | `ThemeProvider`、`HeaderToolbar`、`DeviceBar` | 无 Tauri 依赖；可复用 |
| `apps/desktop` | `AppTopChrome`、`TitleBarRow` | `data-tauri-drag-region`、窗口控制钮 |

---

## DeviceBar 策略（已定稿）

**采用策略 A**（评审共识，不再二选一）：

- **应用级单条** `DeviceBar`，置于 `AppTopChrome` / `ToolbarRow`。
- 路径与设备列表绑定 **当前焦点窗格**（`filePaneSlice.focusedPaneIndex` + 对应 pane 的 `currentPath` / `devices`）。
- `FilePane` **移除** 内嵌 `DeviceBar`；`layout.showDriveButtons` 改由 `App.tsx` / `AppTopChrome` 读取（仍来自 `configSlice.layout`）。
- 设置对话框「磁盘按钮栏」开关继续写 `configSlice`；`AppTopChrome` 据此显隐整条 DeviceBar。

策略 B（每窗格一条 DeviceBar）**废弃**，不实现。

---

## 与 RFC-012 边界（BookmarkBar / TabBar）

| 组件 | 位置 | 本 RFC 范围 |
|------|------|-------------|
| **BookmarkBar** | `AppTopChrome` 内、`ToolbarRow` 之上（或 `ToolbarRow` 上一行） | 纳入顶栏网格；**全部交互控件**，不可作为 drag-region |
| **TabBar** | **各 `FilePane` 顶部**（RFC-012；`layout.showTabs`） | **不**迁入 `AppTopChrome` / `TitleBarRow`；避免与全局顶栏争抢高度 |

---

## 实施阶段

| 阶段 | 范围 | 可标 ✅ 条件 |
|------|------|-------------|
| **032a** | 文档流顶栏：去 `fixed`、`AppTopChrome`、`HeaderToolbar`、策略 A DeviceBar、`ResizeObserver`、z-index 修复；**保留** `decorations: true` | 截图 #1 的 P0 项（1、3、5）+ Jest/E2E 032a 用例全绿 |
| **032b** | `decorations: false`（按平台矩阵）、`TitleBarRow`、`data-tauri-drag-region`、窗口控制钮、真壳拖窗手测 | 三平台手测清单 + drag-region DOM 测试全绿；**macOS 须有可用交通灯方案** |

**禁止**：在 032a 未交付前修改 `tauri.conf.json` 关 `decorations`。

---

## Goals

### P0 — 阶段 032a（必须先行）

1. **移除 `fixed` 悬浮**：主题、设置进入 `HeaderToolbar` 文档流；`ThemeSwitcher` 内 **禁止** `position: fixed` / 顶栏滥用 `z-50`。
2. **`AppTopChrome` + `ToolbarRow` 槽位**（系统标题栏可保留）：
   ```
   ┌─ AppTopChrome ─────────────────────────────────────────┐
   │ （032a：系统原生标题栏仍可见）                            │
   │ [BookmarkBar 可选]                                      │
   │ [DeviceBar …]              [spacer]  [主题] [设置]       │  ← ToolbarRow
   └────────────────────────────────────────────────────────┘
   │ 双窗格 FilePane（RFC-022 HTML5 拖放，与拖窗无关）         │
   ```
3. **DeviceBar 策略 A**：自 `FilePane` 迁至 `AppTopChrome`；焦点窗格驱动路径。
4. **设备栏响应式**：`ResizeObserver` 测量可用宽度；右侧 **工具区 min-width**（`theme+settings` ≈ 80px）。
5. **z-index 契约**（见 §z-index 契约）：消除主题区与 CommandBar「执行」叠层透出。
6. **TDD（032a）**：见 §TDD 垂直切片。

### P0 — 阶段 032b（032a 完成后）

7. **自定义顶栏 + 拖窗**：
   - 按 §平台矩阵 配置 `decorations` / 交通灯。
   - **拖窗区域**（**仅**）：`TitleBarRow` 内 **应用标题文字** 与 **行内空白** 挂载 `data-tauri-drag-region`。
   - **非拖窗区域**：主题、设置、设备 pill、书签 **全部** button、`BookmarkBar`、窗口控制钮 — **不得**在 drag-region 内。
   - **与 RFC-022 区分**：文件 HTML5 DnD 仅在 `FilePane` 内容区；窗口拖移仅在 `AppTopChrome` / `TitleBarRow`。
8. **TDD（032b）**：`TitleBarRow` drag-region DOM 断言；真壳拖窗手测（§手测 6–7）。

### P1（应做）

9. **视觉统一**：顶栏 `bg-gray-50 dark:bg-gray-900 border-b`，按钮 `h-8`，与 DeviceBar pill 一致。
10. **窗口控制钮**：自定义顶栏最小化 / 最大化 / 关闭（`@tauri-apps/api/window`）；与 drag-region 右缘布局一并设计 wireframe。
11. **双击顶栏最大化**（可升至 P2）：`TitleBarRow` 双击切换 maximized。

### P2（可选）

12. Playwright 扩展：顶栏无 `fixed`、设置钮可点（见 §E2E）。

---

## z-index 契约

顶栏与浮层分层（与现有 `packages/ui` 对齐）：

| 层级 | 值 | 用途 |
|------|-----|------|
| App chrome | `z-10` | `AppTopChrome`、sticky 表头 |
| 一般 dialog / dropdown | `z-50` | `SettingsDialog`、DeviceBar 溢出菜单等 |
| 文件对比等 | `z-[60]` | `FileCompareView` |
| 用户命令面板 | `z-[180]` | `UserCommandsPanel`（含绿色「执行」） |
| 冲突对话框 | `z-[200]` | `ConflictDialog` |

**规则**：

- `AppTopChrome` / `HeaderToolbar`：**不用** `fixed`；使用 `relative` + `z-10`。
- **禁止**在 chrome 上使用 `z-50`（当前 `ThemeSwitcher` 违规源）。
- Modal / overlay 保持 `fixed` + 上表数值；chrome 不得盖住 `UserCommandsPanel`。

---

## 平台矩阵（032b）

| 平台 | `decorations` | 交通灯 / 标题栏 | drag-region | 兜底 |
|------|---------------|-----------------|-------------|------|
| **macOS** | `false` 仅当已实现交通灯方案 | **优先**：`titleBarStyle: Overlay` 或 Tauri 文档等价项，保留系统交通灯；**禁止**无交通灯标 032b 完成 | `data-tauri-drag-region` on `TitleBarRow` 空白 | `startDragging()` 仅 TitleBarRow 非交互目标 |
| **Windows** | `false` | Web 自绘 `─ □ ✕`（P1） | 同上 | 同上 |
| **Linux** | `false` | Web 自绘窗口钮 | 同上 | 同上 |

**Web 开发 / Playwright**：`decorations` 与真壳一致；E2E 不模拟 OS 拖窗，只测 DOM。

---

## 自定义顶栏 · 拖窗移动（032b 技术说明）

| 项 | 约定 |
|----|------|
| Tauri 配置 | `app.windows[].decorations` 按平台矩阵；`tauri.conf.json` dev/prod 一致 |
| 拖窗标记 | **仅** `TitleBarRow` 标题 + 行内空白：`data-tauri-drag-region` |
| 排除交互 | `button`、`a`、`input`、设备 pill、`BookmarkBar` 全部节点：**无** drag-region |
| 程序化兜底 | 某平台 `data-tauri-drag-region` 不稳时，`TitleBarRow` 空白区 `onPointerDown` → `getCurrentWindow().startDragging()`（**非**默认双路径） |
| 测试 | 真壳手测拖窗；Jest 断言 drag-region 范围 |
| 勿混淆 | `filePaneDropAction` / HTML5 文件拖放 **不** 用于移窗 |

**参考实现位置**：

| 文件 | 变更 |
|------|------|
| `apps/desktop/src-tauri/tauri.conf.json` | 032b：按平台矩阵 |
| `packages/ui/src/ThemeProvider.tsx`（新） | 自 `ThemeSwitcher` 拆出 |
| `packages/ui/src/HeaderToolbar.tsx`（新） | 主题、设置 |
| `apps/desktop/src/components/AppTopChrome.tsx`（新） | TitleBarRow + ToolbarRow |
| `apps/desktop/src/App.tsx` | `ThemeProvider` + `AppTopChrome`；移除裸 `BookmarkBar` 顶栏拼装 |
| `apps/desktop/src/components/FilePane.tsx` | 移除 `DeviceBar` |

---

## `ThemeSwitcher` 迁移与废弃

| 项 | 约定 |
|----|------|
| 导出名 | 保留 `ThemeSwitcher` 为 **deprecated** 别名 → 内部 `ThemeProvider` |
| JSDoc | `@deprecated` 指向 `ThemeProvider` + `HeaderToolbar` |
| 新代码 | **禁止**新 import `ThemeSwitcher` 取按钮 DOM；`ThemeSwitcher.test.tsx` 断言无 `fixed` / `z-50` |
| `App.tsx` | 显式 `<ThemeProvider><AppTopChrome … /></ThemeProvider>` |

---

## TDD 垂直切片（Kent 顺序）

### 032a

1. 🔴 `ThemeSwitcher.test`：`fixed`、`z-50` 不存在（或迁移后仅 `ThemeProvider` 无工具 DOM）。
2. 🟢 `HeaderToolbar` + `AppTopChrome` 渲染；主题/设置在文档流。
3. 🔴 `DeviceBar.test`：`ResizeObserver`、右侧 `reservedEndWidth` / 工具区预留。
4. 🟢 `FilePane` 无 `DeviceBar`；焦点切换后应用级 DeviceBar 路径更新。
5. 🔴 E2E：`e2e/app-top-chrome.spec.ts` — 无 `[class*="fixed"][class*="top-2"]` 于顶栏工具区；设置 `aria-label` 可点。

### 032b

6. 🔴 `TitleBarRow.test`：交互 `button` 祖先链无 `data-tauri-drag-region`；空白区有。
7. 🟢 `tauri.conf` + 真壳手测 §手测 6–7。

---

## E2E（032a 最小）

| 用例 | 断言 |
|------|------|
| 顶栏无悬浮补丁 | 主题/设置容器无 `fixed top-2 right-2` |
| 设置可点 | `getByRole('button', { name: /设置|打开设置/ })` 可见且 clickable |
| 与 RFC-022 共存 | 现有 `e2e-file-ops` 14 条仍绿（4176 mock 端口） |

---

## 建议实现拆分

| 模块 | 职责 |
|------|------|
| `ThemeProvider` | Radix `Theme`、`data-theme`、CSS 变量；**无**按钮 DOM |
| `TitleBarRow` | 032b：`data-tauri-drag-region`（仅标题+空白）；窗口控制钮 |
| `HeaderToolbar` | 主题、设置；非 drag-region |
| `AppTopChrome` | BookmarkBar + ToolbarRow（DeviceBar + HeaderToolbar） |
| `DeviceBar` | `reservedEndWidth` 或父级 `padding-right` |

---

## Implementation Details（检查清单）

### 已完成（部分）

- [x] `DeviceBar.test.tsx` 基础渲染与 `window.resize`（**缺** ResizeObserver、工具区预留）
- [x] ROADMAP / TASK_TRACKING 登记为进行中
- [x] 评审反馈写入本 RFC（阶段拆分、策略 A、平台矩阵、z-index、TDD 顺序）

### 032a 未完成

- [ ] 拆 `ThemeProvider` + `HeaderToolbar`；`ThemeSwitcher` 标 `@deprecated`
- [ ] 移除 `ThemeSwitcher` 内 `fixed top-2 right-2 z-50`
- [ ] 新增 `AppTopChrome` 并接入 `App.tsx`
- [ ] DeviceBar 策略 A：`FilePane` 移除 DeviceBar；焦点窗格接线
- [ ] `ResizeObserver` + 右侧工具区宽度预留
- [ ] z-index：chrome 不用 `fixed`/`z-50`；修复 CommandBar「执行」透出
- [ ] 主题/设置与 DeviceBar `items-center`、`h-8` 对齐
- [ ] `ThemeSwitcher.test` / `AppTopChrome.test` / 扩展 `DeviceBar.test`
- [ ] `e2e/app-top-chrome.spec.ts`
- [ ] `pnpm --filter @explorasa/desktop test` 全绿

### 032b 未完成（依赖 032a ✅）

- [ ] 平台矩阵落地 `tauri.conf.json`
- [ ] `TitleBarRow` + `data-tauri-drag-region`（仅标题+空白）
- [ ] 窗口控制钮（P1）与 macOS 交通灯方案
- [ ] 真壳手测：拖顶栏移窗；主题/设置/设备钮可点
- [ ] 文件拖放（RFC-022）与顶栏拖窗无冲突

---

## 手测

### 032a（对照截图 #1）

1. `pnpm desktop`，双窗格，显示驱动器按钮。
2. 主题、设置与设备 pill **同一基线**。
3. 缩窗：设备进 `…`，主题/设置仍可见可点。
4. CommandBar / 用户命令条：**无**绿色「执行」透过顶栏工具区。
5. 主题切换、设置对话框正常。

### 032b（拖窗 + RFC-022）

6. 顶栏 **标题/TitleBarRow 空白** 拖动 → 窗口移动；主题/设置/设备/书签上拖动 **不** 移窗。
7. 窗格内文件拖放仍 copy/move，与顶栏无冲突。

---

## 技术债

| 项 | 说明 |
|----|------|
| ~~双窗格各一条 DeviceBar~~ | **已决**：策略 A，单条应用级 |
| 自定义顶栏 vs 原生 decorations | 仅 032b；macOS 交通灯为阻塞项 |
| 拖窗 vs 文件 DnD | 顶栏 `TitleBarRow` vs `FilePane` HTML5，分区实现 |
| `ThemeSwitcher` 名实不符 | `ThemeProvider` + deprecated 别名 |
| `TabBar` 未接入 `FilePane` | RFC-012 独立；本 RFC 不阻塞 |

---

## 评审记录（2026-07-25）

| 评审 | 关键意见 | RFC 收束 |
|------|----------|----------|
| Kent | 垂直切片 TDD；勿无代码标 ✅ | §TDD 垂直切片、§E2E、阶段 gate |
| Linus | scope 过大；DeviceBar 定 A；书签不可拖窗 | §实施阶段、§DeviceBar 策略、drag-region 收窄 |
| Martin | 平台矩阵；模块边界；z-index；TabBar 位置 | §平台矩阵、§架构边界、§z-index、§RFC-012 |
