import React from "react";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

export interface RemoteIndicatorProps {
  /** 是否已连接 */
  connected: boolean;
  /** 协议标签（如 "ftp" / "sftp"） */
  protocol?: string;
  /** 主机地址（如 "192.168.1.1"） */
  host?: string;
  /** 点击断开连接 */
  onDisconnect?: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

const LABEL_REMOTE = "远程";
const LABEL_DISCONNECT = "断开";

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

/**
 * RemoteIndicator —— 显示在面板头部的远程连接状态指示器。
 * 将协议类型转为大写标签（如 "SFTP"），配合绿/灰圆点呈现连接状态。
 */
const RemoteIndicator: React.FC<RemoteIndicatorProps> = ({
  connected,
  protocol,
  host,
  onDisconnect,
}) => {
  const dotClass = connected ? "bg-green-400" : "bg-gray-400";
  const protocolLabel = protocol ? protocol.toUpperCase() : "";
  const label = `${LABEL_REMOTE} ${protocolLabel}`.trim();

  return (
    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-700 text-xs select-none">
      {/* 状态指示灯 */}
      <span className={`inline-block w-2 h-2 rounded-full ${dotClass}`} />

      {/* 协议 + 主机 */}
      <span className="text-teal-700 dark:text-teal-300 font-medium">
        {label}
      </span>
      {host && connected && (
        <span className="text-teal-600/70 dark:text-teal-400/70 font-mono truncate max-w-[120px]">
          {host}
        </span>
      )}

      {/* 断开按钮 */}
      {connected && onDisconnect && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDisconnect();
          }}
          className="ml-1 text-teal-500 hover:text-red-500 dark:text-teal-400 dark:hover:text-red-400 transition-colors"
          title={LABEL_DISCONNECT}
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      )}
    </div>
  );
};

export default RemoteIndicator;
