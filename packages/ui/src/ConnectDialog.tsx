import React, { useState, useCallback, useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 支持的远程协议 */
export type RemoteProtocol = "ftp" | "sftp";

/** 连接对话框提交时传出的连接配置 */
export interface ConnectDialogConfig {
  /** 协议类型 */
  protocol: RemoteProtocol;
  /** 主机地址 */
  host: string;
  /** 端口号 */
  port: number;
  /** 用户名 */
  username: string;
  /** 密码 */
  password: string;
  /** SSH 密钥路径（仅 SFTP） */
  keyPath: string | null;
}

export interface ConnectDialogProps {
  /** 是否显示对话框 */
  open: boolean;
  /** 是否正在连接中 */
  connecting: boolean;
  /** 错误信息 */
  error: string | null;
  /** 发起连接 */
  onConnect: (config: ConnectDialogConfig) => void;
  /** 关闭对话框 */
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

const DIALOG_TITLE = "连接远程服务器";
const BTN_CONNECT = "连接";
const BTN_CONNECTING = "连接中...";
const BTN_CANCEL = "取消";

const LABEL_PROTOCOL = "协议";
const LABEL_HOST = "主机地址";
const LABEL_PORT = "端口";
const LABEL_USERNAME = "用户名";
const LABEL_PASSWORD = "密码";
const LABEL_KEY_PATH = "SSH 密钥路径";

const PLACEHOLDER_HOST = "例: 192.168.1.100 或 ftp.example.com";
const PLACEHOLDER_USERNAME = "例: root";
const PLACEHOLDER_PASSWORD = "输入密码";
const PLACEHOLDER_KEY_PATH = "例: ~/.ssh/id_rsa（留空使用密码认证）";

/** 协议选项 */
const PROTOCOL_OPTIONS: { value: RemoteProtocol; label: string; defaultPort: number }[] = [
  { value: "ftp", label: "FTP", defaultPort: 21 },
  { value: "sftp", label: "SFTP (SSH)", defaultPort: 22 },
];

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/** 根据协议获取默认端口号 */
const getDefaultPort = (protocol: RemoteProtocol): number =>
  PROTOCOL_OPTIONS.find((p) => p.value === protocol)?.defaultPort ?? 21;

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

const ConnectDialog: React.FC<ConnectDialogProps> = ({
  open,
  connecting,
  error,
  onConnect,
  onClose,
}) => {
  const [protocol, setProtocol] = useState<RemoteProtocol>("sftp");
  const [host, setHost] = useState("");
  const [port, setPort] = useState(22);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [keyPath, setKeyPath] = useState("");
  /** 用户是否手动修改过端口（手动修改后切换协议不再自动填充） */
  const portTouchedRef = useRef(false);
  const hostInputRef = useRef<HTMLInputElement>(null);

  /** 打开对话框时聚焦主机输入框 */
  useEffect(() => {
    if (open) {
      setTimeout(() => hostInputRef.current?.focus(), 50);
    }
  }, [open]);

  /** 切换协议时自动更新默认端口（仅在用户未手动编辑端口时） */
  const handleProtocolChange = useCallback((p: RemoteProtocol) => {
    setProtocol(p);
    if (!portTouchedRef.current) {
      setPort(getDefaultPort(p));
    }
  }, []);

  /** 提交连接表单 */
  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!host.trim() || !username.trim()) return;
      onConnect({
        protocol,
        host: host.trim(),
        port,
        username: username.trim(),
        password,
        keyPath: keyPath.trim() || null,
      });
    },
    [protocol, host, port, username, password, keyPath, onConnect],
  );

  /** ESC 关闭 */
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const isSftp = protocol === "sftp";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <form
        onSubmit={handleSubmit}
        className="w-[480px] rounded-lg bg-white shadow-2xl dark:bg-gray-800 p-6"
      >
        {/* 标题 */}
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-5">
          {DIALOG_TITLE}
        </h2>

        {/* 协议选择 */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {LABEL_PROTOCOL}
          </label>
          <div className="flex gap-3">
            {PROTOCOL_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded cursor-pointer text-sm transition-colors select-none ${
                  protocol === opt.value
                    ? "bg-teal-500 text-white"
                    : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                }`}
              >
                <input
                  type="radio"
                  name="protocol"
                  value={opt.value}
                  checked={protocol === opt.value}
                  onChange={() => handleProtocolChange(opt.value)}
                  className="hidden"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>

        {/* 主机 + 端口（同行） */}
        <div className="flex gap-3 mb-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {LABEL_HOST}
            </label>
            <input
              ref={hostInputRef}
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              placeholder={PLACEHOLDER_HOST}
              required
            />
          </div>
          <div className="w-24">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {LABEL_PORT}
            </label>
            <input
              type="number"
              min={1}
              max={65535}
              value={port}
              onChange={(e) => {
                portTouchedRef.current = true;
                setPort(Number(e.target.value));
              }}
              className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        {/* 用户名 */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {LABEL_USERNAME}
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            placeholder={PLACEHOLDER_USERNAME}
            required
          />
        </div>

        {/* 密码 */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {LABEL_PASSWORD}
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            placeholder={PLACEHOLDER_PASSWORD}
          />
        </div>

        {/* SSH 密钥路径（仅 SFTP 显示） */}
        {isSftp && (
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {LABEL_KEY_PATH}
            </label>
            <input
              type="text"
              value={keyPath}
              onChange={(e) => setKeyPath(e.target.value)}
              className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              placeholder={PLACEHOLDER_KEY_PATH}
            />
          </div>
        )}

        {/* 错误提示 */}
        {error && (
          <div className="mb-4 px-3 py-2 rounded bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={connecting}
            className="px-4 py-1.5 rounded bg-gray-300 hover:bg-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-100 text-sm font-medium transition-colors disabled:opacity-50"
          >
            {BTN_CANCEL}
          </button>
          <button
            type="submit"
            disabled={connecting || !host.trim() || !username.trim()}
            className="px-4 py-1.5 rounded bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {connecting ? BTN_CONNECTING : BTN_CONNECT}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ConnectDialog;
