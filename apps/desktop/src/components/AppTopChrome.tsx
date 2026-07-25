import React from "react";
import {
  BookmarkBar,
  DeviceBar,
  HeaderToolbar,
  HEADER_TOOLBAR_RESERVED_WIDTH,
} from "@explorasa/ui";
import type { BookmarkBarProps } from "@explorasa/ui";
import type { DeviceInfo } from "@explorasa/ui";

export interface AppTopChromeProps {
  showBookmarkBar: boolean;
  bookmarkBarProps: BookmarkBarProps;
  showDriveButtons: boolean;
  devices: DeviceInfo[];
  focusedPanePath: string;
  onDeviceClick: (mountPath: string) => void;
  themeAppearance: "light" | "dark";
  onThemeToggle: () => void;
  onOpenSettings: () => void;
}

/** RFC-032：应用级顶栏（书签 + 单条 DeviceBar + HeaderToolbar） */
const AppTopChrome: React.FC<AppTopChromeProps> = ({
  showBookmarkBar,
  bookmarkBarProps,
  showDriveButtons,
  devices,
  focusedPanePath,
  onDeviceClick,
  themeAppearance,
  onThemeToggle,
  onOpenSettings,
}) => (
  <header
    data-testid="app-top-chrome"
    className="relative z-10 flex flex-col shrink-0 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
  >
    {showBookmarkBar && <BookmarkBar {...bookmarkBarProps} />}
    <div className="flex items-center h-8 min-h-8 w-full">
      {showDriveButtons ? (
        <DeviceBar
          embedded
          devices={devices}
          currentPath={focusedPanePath}
          onDeviceClick={onDeviceClick}
          reservedEndWidth={HEADER_TOOLBAR_RESERVED_WIDTH}
        />
      ) : (
        <div className="flex-1 min-w-0" />
      )}
      <HeaderToolbar
        appearance={themeAppearance}
        onThemeToggle={onThemeToggle}
        onOpenSettings={onOpenSettings}
      />
    </div>
  </header>
);

export default AppTopChrome;
