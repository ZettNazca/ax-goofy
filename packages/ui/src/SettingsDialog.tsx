import React, { useState, useCallback } from "react";

// ---------------------------------------------------------------------------
// 类型定义（纯 UI 组件，与 configSlice 类型保持一致但独立声明）
// ---------------------------------------------------------------------------

/** 单列配置 */
export interface SettingsColumnConfig {
  id: string;
  label: string;
  accessor: string;
  width: number;
  minWidth: number;
  visible: boolean;
  sortable: boolean;
  align: "left" | "center" | "right";
}

/** 列预设 */
export interface SettingsColumnPreset {
  id: string;
  name: string;
  columns: SettingsColumnConfig[];
  isBuiltIn: boolean;
}

/** 颜色规则 */
export interface SettingsColorRule {
  id: string;
  name: string;
  pattern: string;
  matchType: "extension" | "pattern" | "attribute";
  attribute?: "hidden" | "system" | "readonly" | "directory" | "symlink";
  foreground: string;
  background?: string;
  bold: boolean;
  italic: boolean;
  priority: number;
}

/** 主题 */
export interface SettingsTheme {
  id: string;
  name: string;
  isBuiltIn: boolean;
  colors: Record<string, string>;
}

/** 启动目录模式（RFC-024） */
export type SettingsStartupMode = "home" | "last" | "custom";

export interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;

  /** 启动目录（RFC-024） */
  startupMode: SettingsStartupMode;
  customStartupPath: string;
  onStartupModeChange: (mode: SettingsStartupMode) => void;
  onCustomStartupPathChange: (path: string) => void;
  onBrowseCustomStartupPath: () => void;

  /** 文件操作审计（RFC-016 P1） */
  fileOpsAuditLogEnabled: boolean;
  onFileOpsAuditLogEnabledChange: (enabled: boolean) => void;

  /** 应用版本与更新（RFC-033） */
  appVersion: string;
  onCheckForUpdates: () => void;
  updaterCheckOnStartup: boolean;
  onUpdaterCheckOnStartupChange: (enabled: boolean) => void;

  /** 主题相关 */
  activeThemeId: string;
  themes: SettingsTheme[];
  onThemeChange: (themeId: string) => void;
  onAddTheme: (theme: SettingsTheme) => void;
  onRemoveTheme: (themeId: string) => void;

  /** 列相关 */
  activePresetId: string;
  presets: SettingsColumnPreset[];
  onPresetChange: (presetId: string) => void;
  onToggleColumn: (columnId: string) => void;
  onReorderColumns: (presetId: string, fromIndex: number, toIndex: number) => void;

  /** 颜色规则 */
  colorRules: SettingsColorRule[];
  onAddColorRule: (rule: SettingsColorRule) => void;
  onUpdateColorRule: (rule: SettingsColorRule) => void;
  onRemoveColorRule: (ruleId: string) => void;

  /** 字体 */
  fontFamily: string;
  fontSize: number;
  onFontFamilyChange: (family: string) => void;
  onFontSizeChange: (size: number) => void;

  /** 行高 */
  rowHeight: number;
  onRowHeightChange: (height: number) => void;

  /** 布局 */
  showToolbar: boolean;
  showCommandBar: boolean;
  showStatusBar: boolean;
  showDriveButtons: boolean;
  showTabs: boolean;
  onToggleToolbar: () => void;
  onToggleCommandBar: () => void;
  onToggleStatusBar: () => void;
  onToggleDriveButtons: () => void;
  onToggleTabs: () => void;

  /** 重置 */
  onResetAll: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 设置分类 Tab ID */
const TAB_GENERAL = "general" as const;
const TAB_COLUMNS = "columns" as const;
const TAB_COLORS = "colors" as const;
const TAB_FONT = "font" as const;
const TAB_THEME = "theme" as const;
const TAB_LAYOUT = "layout" as const;

type TabId =
  | typeof TAB_GENERAL
  | typeof TAB_COLUMNS
  | typeof TAB_COLORS
  | typeof TAB_FONT
  | typeof TAB_THEME
  | typeof TAB_LAYOUT;

const TABS: { id: TabId; label: string }[] = [
  { id: TAB_GENERAL, label: "常规" },
  { id: TAB_COLUMNS, label: "列配置" },
  { id: TAB_COLORS, label: "颜色规则" },
  { id: TAB_FONT, label: "字体" },
  { id: TAB_THEME, label: "主题" },
  { id: TAB_LAYOUT, label: "布局" },
];

const FONT_OPTIONS = [
  "system-ui, sans-serif",
  "Menlo, monospace",
  "Consolas, monospace",
  "'SF Mono', monospace",
  "'Fira Code', monospace",
  "Arial, sans-serif",
  "'Segoe UI', sans-serif",
];

/** 用于生成唯一 ID 的简易计数器 */
let idCounter = 0;
const genId = (prefix: string) => `${prefix}-${Date.now()}-${++idCounter}`;

// ---------------------------------------------------------------------------
// 子面板：列配置
// ---------------------------------------------------------------------------

const ColumnsPanel: React.FC<{
  activePresetId: string;
  presets: SettingsColumnPreset[];
  onPresetChange: (id: string) => void;
  onToggleColumn: (columnId: string) => void;
  onReorderColumns: (presetId: string, from: number, to: number) => void;
}> = ({ activePresetId, presets, onPresetChange, onToggleColumn, onReorderColumns }) => {
  const currentPreset = presets.find((p) => p.id === activePresetId) ?? presets[0];
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const handleDragStart = useCallback((idx: number) => setDragIdx(idx), []);
  const handleDrop = useCallback(
    (targetIdx: number) => {
      if (dragIdx !== null && dragIdx !== targetIdx && currentPreset) {
        onReorderColumns(currentPreset.id, dragIdx, targetIdx);
      }
      setDragIdx(null);
    },
    [dragIdx, currentPreset, onReorderColumns]
  );

  return (
    <div className="space-y-4">
      {/* 预设选择器 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          列预设
        </label>
        <select
          className="w-full px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
          value={activePresetId}
          onChange={(e) => onPresetChange(e.target.value)}
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.isBuiltIn ? " (内置)" : ""}
            </option>
          ))}
        </select>
      </div>

      {/* 列列表（可拖拽排序 + 可见性切换） */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          列（拖拽排序 / 勾选显示）
        </label>
        <div className="border border-gray-200 dark:border-gray-600 rounded overflow-hidden">
          {currentPreset?.columns.map((col, idx) => (
            <div
              key={col.id}
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(idx)}
              className={`flex items-center gap-2 px-3 py-1.5 text-sm border-b border-gray-100 dark:border-gray-700 last:border-b-0 cursor-grab hover:bg-gray-50 dark:hover:bg-gray-700/50 ${
                dragIdx === idx ? "opacity-50" : ""
              }`}
            >
              <span className="text-gray-400 select-none">⠿</span>
              <input
                type="checkbox"
                checked={col.visible}
                onChange={() => onToggleColumn(col.id)}
                className="rounded border-gray-300 text-teal-600 focus:ring-teal-500"
              />
              <span className="text-gray-800 dark:text-gray-200">{col.label}</span>
              <span className="ml-auto text-xs text-gray-400">{col.width}px</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 子面板：颜色规则
// ---------------------------------------------------------------------------

const ColorsPanel: React.FC<{
  colorRules: SettingsColorRule[];
  onAdd: (rule: SettingsColorRule) => void;
  onUpdate: (rule: SettingsColorRule) => void;
  onRemove: (id: string) => void;
}> = ({ colorRules, onAdd, onUpdate, onRemove }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPattern, setEditPattern] = useState("");
  const [editFg, setEditFg] = useState("#ffffff");
  const [editBold, setEditBold] = useState(false);
  const [editItalic, setEditItalic] = useState(false);

  const startAdd = useCallback(() => {
    setEditingId("__new__");
    setEditName("");
    setEditPattern("*.txt");
    setEditFg("#ffffff");
    setEditBold(false);
    setEditItalic(false);
  }, []);

  const startEdit = useCallback((rule: SettingsColorRule) => {
    setEditingId(rule.id);
    setEditName(rule.name);
    setEditPattern(rule.pattern);
    setEditFg(rule.foreground);
    setEditBold(rule.bold);
    setEditItalic(rule.italic);
  }, []);

  const commitEdit = useCallback(() => {
    if (!editingId) return;
    const rule: SettingsColorRule = {
      id: editingId === "__new__" ? genId("rule") : editingId,
      name: editName || "新规则",
      pattern: editPattern,
      matchType: "extension",
      foreground: editFg,
      bold: editBold,
      italic: editItalic,
      priority: 10,
    };
    if (editingId === "__new__") {
      onAdd(rule);
    } else {
      onUpdate(rule);
    }
    setEditingId(null);
  }, [editingId, editName, editPattern, editFg, editBold, editItalic, onAdd, onUpdate]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
          颜色规则
        </label>
        <button
          onClick={startAdd}
          className="px-3 py-1 text-xs rounded bg-teal-600 hover:bg-teal-700 text-white transition-colors"
        >
          + 添加
        </button>
      </div>

      <div className="border border-gray-200 dark:border-gray-600 rounded divide-y divide-gray-100 dark:divide-gray-700 max-h-64 overflow-y-auto">
        {colorRules.map((rule) => (
          <div
            key={rule.id}
            className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700/50"
          >
            <span
              className="w-4 h-4 rounded-sm border border-gray-300 flex-shrink-0"
              style={{ backgroundColor: rule.foreground }}
            />
            <span className="text-gray-800 dark:text-gray-200 flex-1">
              {rule.name}
            </span>
            <span className="text-xs text-gray-400 font-mono">{rule.pattern}</span>
            <button
              onClick={() => startEdit(rule)}
              className="text-xs text-teal-500 hover:text-teal-400"
            >
              编辑
            </button>
            <button
              onClick={() => onRemove(rule.id)}
              className="text-xs text-red-400 hover:text-red-300"
            >
              删除
            </button>
          </div>
        ))}
        {colorRules.length === 0 && (
          <div className="px-3 py-4 text-center text-sm text-gray-400">
            暂无颜色规则
          </div>
        )}
      </div>

      {/* 内联编辑表单 */}
      {editingId && (
        <div className="p-3 border border-teal-500/30 rounded bg-teal-50/5 space-y-2">
          <div className="flex gap-2">
            <input
              className="flex-1 px-2 py-1 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100"
              placeholder="规则名称"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
            <input
              className="flex-1 px-2 py-1 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 font-mono"
              placeholder="匹配模式 (如 *.txt)"
              value={editPattern}
              onChange={(e) => setEditPattern(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-300">
              前景色
              <input
                type="color"
                value={editFg}
                onChange={(e) => setEditFg(e.target.value)}
                className="w-8 h-6 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-300">
              <input
                type="checkbox"
                checked={editBold}
                onChange={(e) => setEditBold(e.target.checked)}
              />
              粗体
            </label>
            <label className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-300">
              <input
                type="checkbox"
                checked={editItalic}
                onChange={(e) => setEditItalic(e.target.checked)}
              />
              斜体
            </label>
            <div className="ml-auto flex gap-1">
              <button
                onClick={commitEdit}
                className="px-2 py-1 text-xs rounded bg-teal-600 hover:bg-teal-700 text-white"
              >
                确定
              </button>
              <button
                onClick={() => setEditingId(null)}
                className="px-2 py-1 text-xs rounded bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-500"
              >
                取消
              </button>
            </div>
          </div>
          {/* 实时预览 */}
          <div className="text-sm mt-1">
            <span
              style={{ color: editFg }}
              className={`${editBold ? "font-bold" : ""} ${editItalic ? "italic" : ""}`}
            >
              预览：example{editPattern.replace("*", "")}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 子面板：字体
// ---------------------------------------------------------------------------

const FontPanel: React.FC<{
  fontFamily: string;
  fontSize: number;
  rowHeight: number;
  onFontFamilyChange: (f: string) => void;
  onFontSizeChange: (s: number) => void;
  onRowHeightChange: (h: number) => void;
}> = ({ fontFamily, fontSize, rowHeight, onFontFamilyChange, onFontSizeChange, onRowHeightChange }) => (
  <div className="space-y-5">
    {/* 字体族 */}
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        字体族
      </label>
      <select
        className="w-full px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
        value={fontFamily}
        onChange={(e) => onFontFamilyChange(e.target.value)}
      >
        {FONT_OPTIONS.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <p
        className="mt-2 p-2 rounded bg-gray-100 dark:bg-gray-700 text-sm"
        style={{ fontFamily }}
      >
        AaBbCcDd 1234 你好世界
      </p>
    </div>

    {/* 字号 */}
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        字号: {fontSize}px
      </label>
      <input
        type="range"
        min={10}
        max={24}
        value={fontSize}
        onChange={(e) => onFontSizeChange(Number(e.target.value))}
        className="w-full accent-teal-500"
      />
    </div>

    {/* 行高 */}
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        行高: {rowHeight}px
      </label>
      <input
        type="range"
        min={20}
        max={48}
        value={rowHeight}
        onChange={(e) => onRowHeightChange(Number(e.target.value))}
        className="w-full accent-teal-500"
      />
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// 子面板：主题
// ---------------------------------------------------------------------------

const ThemePanel: React.FC<{
  activeThemeId: string;
  themes: SettingsTheme[];
  onThemeChange: (id: string) => void;
  onAddTheme: (theme: SettingsTheme) => void;
  onRemoveTheme: (id: string) => void;
}> = ({ activeThemeId, themes, onThemeChange, onAddTheme, onRemoveTheme }) => {
  const [showImport, setShowImport] = useState(false);
  const [importJson, setImportJson] = useState("");

  const handleImport = useCallback(() => {
    try {
      const parsed = JSON.parse(importJson) as SettingsTheme;
      if (!parsed.id || !parsed.name || !parsed.colors) {
        alert("JSON 格式不正确：需要 id, name, colors 字段");
        return;
      }
      onAddTheme({ ...parsed, isBuiltIn: false });
      setImportJson("");
      setShowImport(false);
    } catch {
      alert("JSON 解析失败，请检查格式");
    }
  }, [importJson, onAddTheme]);

  const handleExport = useCallback(() => {
    const theme = themes.find((t) => t.id === activeThemeId);
    if (!theme) return;
    const json = JSON.stringify(theme, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `theme-${theme.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [activeThemeId, themes]);

  const activeTheme = themes.find((t) => t.id === activeThemeId);

  return (
    <div className="space-y-4">
      {/* 主题选择 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          当前主题
        </label>
        <div className="flex flex-wrap gap-2">
          {themes.map((t) => (
            <button
              key={t.id}
              onClick={() => onThemeChange(t.id)}
              className={`px-3 py-1.5 text-sm rounded border transition-colors ${
                t.id === activeThemeId
                  ? "border-teal-500 bg-teal-500/10 text-teal-600 dark:text-teal-400"
                  : "border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              {t.name}
              {!t.isBuiltIn && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveTheme(t.id);
                  }}
                  className="ml-1 text-red-400 hover:text-red-300 cursor-pointer"
                >
                  ×
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* CSS 变量预览 */}
      {activeTheme && (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            CSS 变量
          </label>
          <div className="border border-gray-200 dark:border-gray-600 rounded max-h-48 overflow-y-auto text-xs font-mono p-2 bg-gray-50 dark:bg-gray-800 space-y-0.5">
            {Object.entries(activeTheme.colors).map(([key, val]) => (
              <div key={key} className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-sm flex-shrink-0 border border-gray-300"
                  style={{ backgroundColor: val }}
                />
                <span className="text-gray-500">{key}:</span>
                <span className="text-gray-800 dark:text-gray-200">{val}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 导入/导出 */}
      <div className="flex gap-2">
        <button
          onClick={handleExport}
          className="px-3 py-1 text-xs rounded bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-500"
        >
          导出当前主题
        </button>
        <button
          onClick={() => setShowImport(!showImport)}
          className="px-3 py-1 text-xs rounded bg-teal-600 hover:bg-teal-700 text-white"
        >
          导入主题 JSON
        </button>
      </div>

      {showImport && (
        <div className="space-y-2">
          <textarea
            className="w-full h-32 px-2 py-1 text-xs font-mono rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 resize-none"
            placeholder='粘贴主题 JSON，如 {"id":"my","name":"我的主题","isBuiltIn":false,"colors":{...}}'
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
          />
          <button
            onClick={handleImport}
            className="px-3 py-1 text-xs rounded bg-teal-600 hover:bg-teal-700 text-white"
          >
            确认导入
          </button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 子面板：常规（启动目录）
// ---------------------------------------------------------------------------

const STARTUP_OPTIONS: { value: SettingsStartupMode; label: string; hint: string }[] = [
  { value: "home", label: "用户主目录 (~)", hint: "空标签时打开家目录" },
  { value: "last", label: "上次会话路径", hint: "空标签时尝试恢复上次目录" },
  { value: "custom", label: "自定义路径", hint: "空标签时打开下方指定目录" },
];

const GeneralPanel: React.FC<{
  startupMode: SettingsStartupMode;
  customStartupPath: string;
  onStartupModeChange: (mode: SettingsStartupMode) => void;
  onCustomStartupPathChange: (path: string) => void;
  onBrowseCustomStartupPath: () => void;
  fileOpsAuditLogEnabled: boolean;
  onFileOpsAuditLogEnabledChange: (enabled: boolean) => void;
  appVersion: string;
  onCheckForUpdates: () => void;
  updaterCheckOnStartup: boolean;
  onUpdaterCheckOnStartupChange: (enabled: boolean) => void;
}> = (props) => (
  <div className="space-y-6">
    <div className="space-y-4">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
      启动时打开目录（仅当活动标签路径为空时生效）
    </label>
    <div className="space-y-2">
      {STARTUP_OPTIONS.map((opt) => (
        <label
          key={opt.value}
          className="flex items-start gap-3 px-3 py-2 rounded hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer"
        >
          <input
            type="radio"
            name="startup-mode"
            checked={props.startupMode === opt.value}
            onChange={() => props.onStartupModeChange(opt.value)}
            className="mt-1"
          />
          <span>
            <span className="block text-sm text-gray-800 dark:text-gray-200">{opt.label}</span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">{opt.hint}</span>
          </span>
        </label>
      ))}
    </div>
    {props.startupMode === "custom" && (
      <div className="flex gap-2 items-center">
        <input
          type="text"
          value={props.customStartupPath}
          onChange={(e) => props.onCustomStartupPathChange(e.target.value)}
          placeholder="/path/to/folder"
          className="flex-1 px-3 py-2 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100"
        />
        <button
          type="button"
          onClick={props.onBrowseCustomStartupPath}
          className="px-3 py-2 text-sm rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
        >
          浏览…
        </button>
      </div>
    )}
    </div>

    <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-2">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        文件操作
      </label>
      <label className="flex items-start gap-3 px-3 py-2 rounded hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer">
        <input
          type="checkbox"
          checked={props.fileOpsAuditLogEnabled}
          onChange={(e) => props.onFileOpsAuditLogEnabledChange(e.target.checked)}
          className="mt-1"
        />
        <span>
          <span className="block text-sm text-gray-800 dark:text-gray-200">
            记录操作审计日志（JSONL）
          </span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">
            写入应用数据目录 audit/file-ops-audit.jsonl（复制/移动/删除）
          </span>
        </span>
      </label>
    </div>

    <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-3">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        应用更新
      </label>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        当前版本：{props.appVersion}
      </p>
      <button
        type="button"
        onClick={props.onCheckForUpdates}
        className="px-3 py-2 text-sm rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200"
      >
        检查更新…
      </button>
      <label className="flex items-start gap-3 px-3 py-2 rounded hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer">
        <input
          type="checkbox"
          checked={props.updaterCheckOnStartup}
          onChange={(e) => props.onUpdaterCheckOnStartupChange(e.target.checked)}
          className="mt-1"
        />
        <span>
          <span className="block text-sm text-gray-800 dark:text-gray-200">
            启动时检查更新
          </span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">
            每天最多检查一次；发现新版本时仍会询问是否安装
          </span>
        </span>
      </label>
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// 子面板：布局
// ---------------------------------------------------------------------------

const LayoutPanel: React.FC<{
  showToolbar: boolean;
  showCommandBar: boolean;
  showStatusBar: boolean;
  showDriveButtons: boolean;
  showTabs: boolean;
  onToggleToolbar: () => void;
  onToggleCommandBar: () => void;
  onToggleStatusBar: () => void;
  onToggleDriveButtons: () => void;
  onToggleTabs: () => void;
}> = (props) => {
  const switches: { label: string; checked: boolean; toggle: () => void }[] = [
    { label: "工具栏 (Toolbar)", checked: props.showToolbar, toggle: props.onToggleToolbar },
    { label: "命令栏 (CommandBar)", checked: props.showCommandBar, toggle: props.onToggleCommandBar },
    { label: "状态栏 (StatusBar)", checked: props.showStatusBar, toggle: props.onToggleStatusBar },
    { label: "磁盘按钮栏 (DeviceBar)", checked: props.showDriveButtons, toggle: props.onToggleDriveButtons },
    { label: "标签栏 (TabBar)", checked: props.showTabs, toggle: props.onToggleTabs },
  ];

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        显示/隐藏界面元素
      </label>
      {switches.map((s) => (
        <label
          key={s.label}
          className="flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer"
        >
          <div
            onClick={s.toggle}
            className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${
              s.checked ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
            }`}
          >
            <div
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                s.checked ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </div>
          <span className="text-sm text-gray-800 dark:text-gray-200">{s.label}</span>
        </label>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 主组件
// ---------------------------------------------------------------------------

const SettingsDialog: React.FC<SettingsDialogProps> = (props) => {
  const [activeTab, setActiveTab] = useState<TabId>(TAB_COLUMNS);

  if (!props.open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-[720px] max-h-[85vh] bg-white dark:bg-gray-800 rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* 顶部标题栏 */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
            设置
          </h2>
          <button
            onClick={props.onClose}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Tab + 内容区 */}
        <div className="flex flex-1 min-h-0">
          {/* 左侧 Tab 导航 */}
          <div className="w-32 border-r border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 py-2 flex-shrink-0">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                  activeTab === tab.id
                    ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-r-2 border-teal-500"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 右侧内容面板 */}
          <div className="flex-1 p-5 overflow-y-auto">
            {activeTab === TAB_GENERAL && (
              <GeneralPanel
                startupMode={props.startupMode}
                customStartupPath={props.customStartupPath}
                onStartupModeChange={props.onStartupModeChange}
                onCustomStartupPathChange={props.onCustomStartupPathChange}
                onBrowseCustomStartupPath={props.onBrowseCustomStartupPath}
                fileOpsAuditLogEnabled={props.fileOpsAuditLogEnabled}
                onFileOpsAuditLogEnabledChange={props.onFileOpsAuditLogEnabledChange}
                appVersion={props.appVersion}
                onCheckForUpdates={props.onCheckForUpdates}
                updaterCheckOnStartup={props.updaterCheckOnStartup}
                onUpdaterCheckOnStartupChange={props.onUpdaterCheckOnStartupChange}
              />
            )}
            {activeTab === TAB_COLUMNS && (
              <ColumnsPanel
                activePresetId={props.activePresetId}
                presets={props.presets}
                onPresetChange={props.onPresetChange}
                onToggleColumn={props.onToggleColumn}
                onReorderColumns={props.onReorderColumns}
              />
            )}
            {activeTab === TAB_COLORS && (
              <ColorsPanel
                colorRules={props.colorRules}
                onAdd={props.onAddColorRule}
                onUpdate={props.onUpdateColorRule}
                onRemove={props.onRemoveColorRule}
              />
            )}
            {activeTab === TAB_FONT && (
              <FontPanel
                fontFamily={props.fontFamily}
                fontSize={props.fontSize}
                rowHeight={props.rowHeight}
                onFontFamilyChange={props.onFontFamilyChange}
                onFontSizeChange={props.onFontSizeChange}
                onRowHeightChange={props.onRowHeightChange}
              />
            )}
            {activeTab === TAB_THEME && (
              <ThemePanel
                activeThemeId={props.activeThemeId}
                themes={props.themes}
                onThemeChange={props.onThemeChange}
                onAddTheme={props.onAddTheme}
                onRemoveTheme={props.onRemoveTheme}
              />
            )}
            {activeTab === TAB_LAYOUT && (
              <LayoutPanel
                showToolbar={props.showToolbar}
                showCommandBar={props.showCommandBar}
                showStatusBar={props.showStatusBar}
                showDriveButtons={props.showDriveButtons}
                showTabs={props.showTabs}
                onToggleToolbar={props.onToggleToolbar}
                onToggleCommandBar={props.onToggleCommandBar}
                onToggleStatusBar={props.onToggleStatusBar}
                onToggleDriveButtons={props.onToggleDriveButtons}
                onToggleTabs={props.onToggleTabs}
              />
            )}
          </div>
        </div>

        {/* 底部操作区 */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={props.onResetAll}
            className="px-3 py-1.5 text-xs rounded border border-red-300 text-red-500 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10 transition-colors"
          >
            恢复默认设置
          </button>
          <button
            onClick={props.onClose}
            className="px-4 py-1.5 text-sm rounded bg-teal-600 hover:bg-teal-700 text-white transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsDialog;
