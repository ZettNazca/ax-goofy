import React from "react";
import CustomTitleBar from "./CustomTitleBar";

interface AppShellProps {
  children: React.ReactNode;
}

/**
 * 应用壳：自定义标题栏占文档流首行，保证 macOS Overlay 下内容不会被交通灯压住。
 */
const AppShell: React.FC<AppShellProps> = ({ children }) => (
  <div className="flex h-full w-full min-h-0 flex-col bg-white dark:bg-gray-900">
    <CustomTitleBar />
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
  </div>
);

export default AppShell;
