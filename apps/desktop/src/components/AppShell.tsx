import React, { useEffect } from "react";
import CustomTitleBar, { type CustomTitleBarProps } from "./CustomTitleBar";

interface AppShellProps {
  children: React.ReactNode;
  titleBar: CustomTitleBarProps;
}

/**
 * 应用壳：自定义标题栏占文档流首行，保证 macOS Overlay 下内容不会被交通灯压住。
 */
const AppShell: React.FC<AppShellProps> = ({ children, titleBar }) => {
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden surface-app">
      <CustomTitleBar {...titleBar} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
};

export default AppShell;
