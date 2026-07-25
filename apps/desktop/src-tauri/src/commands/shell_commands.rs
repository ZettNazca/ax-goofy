use serde::Serialize;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Instant;
use tauri::{AppHandle, Emitter};
use tokio::io::AsyncBufReadExt;

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/// 输出缓冲区每行最大字节数，超出截断
const MAX_LINE_BYTES: usize = 1_048_576; // 1 MB

// ---------------------------------------------------------------------------
// 数据结构
// ---------------------------------------------------------------------------

/// 命令输出事件载荷（流式推送给前端）
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandOutput {
    pub pid: u32,
    /// "stdout" | "stderr"
    pub stream: String,
    pub data: String,
}

/// 命令完成事件载荷
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandComplete {
    pub pid: u32,
    pub exit_code: Option<i32>,
    /// 执行耗时（毫秒）
    pub duration_ms: u64,
}

/// 进程注册表——跟踪运行中的子进程 PID，用于终止操作
///
/// 内部使用 `oneshot::Sender` 作为终止信号通道：
/// - `execute_command` 注册 PID 和发送端
/// - `kill_process` 取出发送端并发送终止信号
/// - 完成任务自动清理条目
pub struct ProcessTable {
    senders: std::sync::Arc<Mutex<HashMap<u32, tokio::sync::oneshot::Sender<()>>>>,
}

impl ProcessTable {
    pub fn new() -> Self {
        Self {
            senders: std::sync::Arc::new(Mutex::new(HashMap::new())),
        }
    }

    /// 注册进程，返回终止信号接收端
    fn register(&self, pid: u32) -> tokio::sync::oneshot::Receiver<()> {
        let (tx, rx) = tokio::sync::oneshot::channel();
        self.senders.lock().unwrap().insert(pid, tx);
        rx
    }

    /// 发送终止信号
    fn signal_kill(&self, pid: u32) -> Result<(), String> {
        let mut map = self.senders.lock().unwrap();
        if let Some(tx) = map.remove(&pid) {
            tx.send(()).map_err(|_| "进程已退出".to_string())
        } else {
            Err(format!("进程 {} 不存在或已完成", pid))
        }
    }

    /// 移除已完成进程的记录（由 tokio::spawn 任务通过 handle() 调用）
    #[allow(dead_code)]
    fn remove(&self, pid: u32) {
        self.senders.lock().unwrap().remove(&pid);
    }

    /// 获取可克隆的内部句柄（安全传入 tokio::spawn）
    fn handle(&self) -> std::sync::Arc<Mutex<HashMap<u32, tokio::sync::oneshot::Sender<()>>>> {
        self.senders.clone()
    }
}

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/// 返回当前平台的 shell 程序路径
fn shell_program() -> String {
    #[cfg(unix)]
    {
        std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".to_string())
    }
    #[cfg(windows)]
    {
        std::env::var("COMSPEC").unwrap_or_else(|_| "cmd.exe".to_string())
    }
}

/// 生成 shell 执行参数：将命令字符串交给平台 shell 解析
fn shell_args(command: &str) -> Vec<String> {
    #[cfg(unix)]
    {
        vec!["-c".to_string(), command.to_string()]
    }
    #[cfg(windows)]
    {
        vec!["/C".to_string(), command.to_string()]
    }
}

// ---------------------------------------------------------------------------
// Tauri 命令
// ---------------------------------------------------------------------------

/// 在指定工作目录中执行 shell 命令
///
/// 通过 Tauri 事件流式推送 stdout/stderr（`command-output`），
/// 完成后发送 `command-complete` 事件。返回子进程 PID。
#[tauri::command]
pub async fn execute_command(
    app: AppHandle,
    command: String,
    cwd: String,
    process_table: tauri::State<'_, ProcessTable>,
) -> Result<u32, String> {
    let mut child = tokio::process::Command::new(shell_program())
        .args(shell_args(&command))
        .current_dir(&cwd)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .map_err(|e| format!("启动命令失败: {}", e))?;

    let pid = child.id().ok_or_else(|| "无法获取进程 PID".to_string())?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let mut kill_rx = process_table.register(pid);
    let table_handle = process_table.handle();

    // 读取 stdout——逐行推送事件
    if let Some(out) = stdout {
        let app_out = app.clone();
        tokio::spawn(async move {
            let reader = tokio::io::BufReader::with_capacity(8192, out);
            let mut lines = reader.lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let data = if line.len() > MAX_LINE_BYTES {
                    format!("{}... (截断)", &line[..MAX_LINE_BYTES])
                } else {
                    line
                };
                let _ = app_out.emit(
                    "command-output",
                    CommandOutput {
                        pid,
                        stream: "stdout".to_string(),
                        data,
                    },
                );
            }
        });
    }

    // 读取 stderr——逐行推送事件
    if let Some(err) = stderr {
        let app_err = app.clone();
        tokio::spawn(async move {
            let reader = tokio::io::BufReader::with_capacity(8192, err);
            let mut lines = reader.lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let data = if line.len() > MAX_LINE_BYTES {
                    format!("{}... (截断)", &line[..MAX_LINE_BYTES])
                } else {
                    line
                };
                let _ = app_err.emit(
                    "command-output",
                    CommandOutput {
                        pid,
                        stream: "stderr".to_string(),
                        data,
                    },
                );
            }
        });
    }

    // 等待进程退出或接收终止信号
    let app_done = app.clone();
    tokio::spawn(async move {
        let start = Instant::now();

        // 轮询 try_wait + 检查终止信号
        let exit_code: Option<i32> = loop {
            // 检查终止信号（非阻塞）
            if matches!(
                kill_rx.try_recv(),
                Err(tokio::sync::oneshot::error::TryRecvError::Closed)
            ) {
                // kill_process 已取出 sender，表示前端请求终止
                // 通过系统命令发送 SIGTERM
                let _ = force_kill_pid(pid);
                // 等待子进程实际退出
                let status = child.wait().await;
                break status.ok().and_then(|s| s.code());
            }

            match child.try_wait() {
                Ok(Some(status)) => break status.code(),
                Ok(None) => {
                    // 仍在运行，短暂让出
                    tokio::time::sleep(std::time::Duration::from_millis(50)).await;
                }
                Err(_) => break None,
            }
        };

        let duration_ms = start.elapsed().as_millis() as u64;
        let _ = app_done.emit(
            "command-complete",
            CommandComplete {
                pid,
                exit_code,
                duration_ms,
            },
        );

        // 清理进程表
        table_handle.lock().unwrap().remove(&pid);
    });

    Ok(pid)
}

/// 终止指定 PID 的子进程
#[tauri::command]
pub async fn kill_process(
    pid: u32,
    process_table: tauri::State<'_, ProcessTable>,
) -> Result<(), String> {
    // 先从注册表发信号（移除 sender 使 receiver 端 is_closed 为 true）
    let _ = process_table.signal_kill(pid);
    // 同时直接向 OS 发送终止信号，确保进程被杀死
    force_kill_pid(pid).map_err(|e| format!("终止进程失败: {}", e))
}

/// 跨平台强制终止进程
fn force_kill_pid(pid: u32) -> Result<(), String> {
    let pid_str = pid.to_string();

    #[cfg(unix)]
    {
        std::process::Command::new("kill")
            .args(["-TERM", &pid_str])
            .output()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(windows)]
    {
        std::process::Command::new("taskkill")
            .args(["/F", "/PID", &pid_str])
            .output()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

/// 在系统默认终端中打开指定目录（P1 功能）
#[tauri::command]
pub async fn open_terminal(cwd: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-a", "Terminal", &cwd])
            .spawn()
            .map_err(|e| format!("打开终端失败: {}", e))?;
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "wt", "-d", &cwd])
            .spawn()
            .or_else(|_| {
                std::process::Command::new("cmd")
                    .args(["/C", "start", "cmd", "/K", &format!("cd /d {}", cwd)])
                    .spawn()
            })
            .map_err(|e| format!("打开终端失败: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        let terminals = ["gnome-terminal", "konsole", "xfce4-terminal", "xterm"];
        for term in &terminals {
            if std::process::Command::new(term)
                .arg(format!("--working-directory={}", cwd))
                .spawn()
                .is_ok()
            {
                return Ok(());
            }
        }
        return Err("未找到可用的终端程序".to_string());
    }

    #[allow(unreachable_code)]
    Ok(())
}

// ---------------------------------------------------------------------------
// 测试
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_shell_program_returns_valid_path() {
        let prog = shell_program();
        assert!(!prog.is_empty(), "shell 程序路径不应为空");
    }

    #[test]
    fn test_shell_args_wraps_command() {
        let args = shell_args("echo hello");
        #[cfg(unix)]
        {
            assert_eq!(args, vec!["-c", "echo hello"]);
        }
        #[cfg(windows)]
        {
            assert_eq!(args, vec!["/C", "echo hello"]);
        }
    }

    #[test]
    fn test_process_table_register_and_signal() {
        let table = ProcessTable::new();
        let _rx = table.register(42);
        assert!(table.signal_kill(42).is_ok(), "应成功发送终止信号");
        assert!(table.signal_kill(42).is_err(), "重复终止应失败");
    }

    #[test]
    fn test_process_table_remove() {
        let table = ProcessTable::new();
        let _rx = table.register(100);
        table.remove(100);
        assert!(table.signal_kill(100).is_err(), "已移除的进程应终止失败");
    }
}
