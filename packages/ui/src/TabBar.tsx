import React, { useState, useCallback, useRef, useEffect } from "react";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 单个标签展示信息 */
export interface TabInfo {
  id: string;
  label: string;
  path: string;
  isLocked: boolean;
}

/** 标签上下文菜单动作类型 */
export type TabContextAction =
  | "close"
  | "closeOthers"
  | "closeRight"
  | "toggleLock"
  | "copyPath";

export interface TabBarProps {
  /** 标签列表 */
  tabs: TabInfo[];
  /** 当前活动标签索引 */
  activeTabIndex: number;
  /** 点击标签切换 */
  onTabClick: (index: number) => void;
  /** 关闭标签 */
  onTabClose: (index: number) => void;
  /** 新建标签 */
  onTabAdd: () => void;
  /** 上下文菜单动作 */
  onTabContextAction?: (index: number, action: TabContextAction) => void;
}

// ---------------------------------------------------------------------------
// 上下文菜单内部状态
// ---------------------------------------------------------------------------

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  tabIndex: number;
}

const INITIAL_CONTEXT: ContextMenuState = {
  visible: false,
  x: 0,
  y: 0,
  tabIndex: -1,
};

// ---------------------------------------------------------------------------
// 上下文菜单项定义
// ---------------------------------------------------------------------------

interface MenuItem {
  action: TabContextAction;
  label: string;
  disabled?: boolean;
}

const buildMenuItems = (
  tabIndex: number,
  totalTabs: number,
  isLocked: boolean
): MenuItem[] => [
  { action: "close", label: "关闭标签", disabled: totalTabs <= 1 || isLocked },
  { action: "closeOthers", label: "关闭其他标签", disabled: totalTabs <= 1 },
  { action: "closeRight", label: "关闭右侧标签", disabled: tabIndex >= totalTabs - 1 },
  { action: "toggleLock", label: isLocked ? "解锁标签" : "锁定标签" },
  { action: "copyPath", label: "复制路径" },
];

// ---------------------------------------------------------------------------
// TabBar 组件
// ---------------------------------------------------------------------------

const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabIndex,
  onTabClick,
  onTabClose,
  onTabAdd,
  onTabContextAction,
}) => {
  const [context, setContext] = useState<ContextMenuState>(INITIAL_CONTEXT);
  const menuRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  /** 关闭上下文菜单 */
  const closeContextMenu = useCallback(() => {
    setContext(INITIAL_CONTEXT);
  }, []);

  /** 点击外部关闭上下文菜单 */
  useEffect(() => {
    if (!context.visible) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeContextMenu();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [context.visible, closeContextMenu]);

  /** 中键点击关闭标签 */
  const handleAuxClick = useCallback(
    (index: number, e: React.MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
        onTabClose(index);
      }
    },
    [onTabClose]
  );

  /** 右键打开上下文菜单 */
  const handleContextMenu = useCallback(
    (index: number, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setContext({ visible: true, x: e.clientX, y: e.clientY, tabIndex: index });
    },
    []
  );

  /** 上下文菜单项点击 */
  const handleMenuAction = useCallback(
    (action: TabContextAction) => {
      if (action === "copyPath") {
        const tab = tabs[context.tabIndex];
        if (tab) {
          navigator.clipboard.writeText(tab.path).catch(() => {});
        }
      }
      onTabContextAction?.(context.tabIndex, action);
      closeContextMenu();
    },
    [context.tabIndex, tabs, onTabContextAction, closeContextMenu]
  );

  const currentTab = context.tabIndex >= 0 ? tabs[context.tabIndex] : null;
  const menuItems = currentTab
    ? buildMenuItems(context.tabIndex, tabs.length, currentTab.isLocked)
    : [];

  return (
    <>
      <div className="flex items-center h-8 bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
        {/* 标签滚动容器 */}
        <div
          ref={scrollRef}
          className="flex items-center h-full overflow-x-auto flex-1 min-w-0"
          style={{ scrollbarWidth: "none" }}
        >
          {tabs.map((tab, index) => {
            const isActive = index === activeTabIndex;
            return (
              <div
                key={tab.id}
                className={[
                  "group flex items-center h-full px-3 text-xs cursor-pointer",
                  "border-r border-gray-200 dark:border-gray-700",
                  "select-none whitespace-nowrap max-w-[200px] min-w-[80px]",
                  isActive
                    ? "bg-white dark:bg-gray-900 text-teal-600 dark:text-teal-400 border-b-2 border-b-teal-500"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700",
                ].join(" ")}
                title={tab.path}
                onClick={() => onTabClick(index)}
                onAuxClick={(e) => handleAuxClick(index, e)}
                onContextMenu={(e) => handleContextMenu(index, e)}
              >
                {/* 锁定图标 */}
                {tab.isLocked && (
                  <svg
                    className="w-3 h-3 mr-1 flex-shrink-0 text-amber-500"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}

                <span className="truncate">{tab.label}</span>

                {/* 关闭按钮：锁定标签或唯一标签时隐藏 */}
                {!tab.isLocked && tabs.length > 1 && (
                  <button
                    className="ml-1.5 p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-gray-300 dark:hover:bg-gray-600 flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTabClose(index);
                    }}
                    title="关闭标签"
                  >
                    <svg
                      className="w-3 h-3"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 新建标签按钮 */}
        <button
          className="flex items-center justify-center w-8 h-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 flex-shrink-0 border-l border-gray-200 dark:border-gray-700"
          onClick={onTabAdd}
          title="新建标签 (Ctrl+T)"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
        </button>
      </div>

      {/* 右键上下文菜单 */}
      {context.visible && (
        <div
          ref={menuRef}
          className="fixed z-50 min-w-[160px] py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-md shadow-lg"
          style={{ left: context.x, top: context.y }}
        >
          {menuItems.map((item) => (
            <button
              key={item.action}
              className={[
                "w-full px-3 py-1.5 text-xs text-left",
                item.disabled
                  ? "text-gray-300 dark:text-gray-600 cursor-not-allowed"
                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700",
              ].join(" ")}
              disabled={item.disabled}
              onClick={() => handleMenuAction(item.action)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
};

export default TabBar;
