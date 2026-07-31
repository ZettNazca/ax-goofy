use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::Read as IoRead;
use std::net::TcpStream;
use std::net::ToSocketAddrs;
use std::path::Path;
use std::sync::Mutex;
use uuid::Uuid;

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/// 连接超时时间（秒）
const CONNECT_TIMEOUT_SECS: u64 = 10;

// ---------------------------------------------------------------------------
// 数据结构
// ---------------------------------------------------------------------------

/// 远程连接配置——前端通过 IPC 传入
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteConfig {
    /// 协议类型: "ftp" | "sftp"
    pub protocol: String,
    /// 主机地址
    pub host: String,
    /// 端口号
    pub port: u16,
    /// 用户名
    pub username: String,
    /// 密码
    pub password: String,
    /// SSH 密钥路径（仅 SFTP 有效）
    pub key_path: Option<String>,
}

/// 远程目录条目——与前端 RemoteEntry 类型对应
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteEntry {
    /// 文件/目录名称
    pub name: String,
    /// 文件大小（字节）
    pub size: u64,
    /// 修改时间戳（毫秒）
    pub mtime: Option<f64>,
    /// 是否为目录
    pub is_directory: bool,
    /// 权限字符串（如 "drwxr-xr-x"）
    pub permissions: Option<String>,
}

// ---------------------------------------------------------------------------
// Session 存储
// ---------------------------------------------------------------------------

/// 远程会话内部类型——封装 FTP 和 SFTP 两种协议的连接对象
pub(crate) enum RemoteSessionInner {
    /// FTP 连接（suppaftp 同步流）
    Ftp(suppaftp::FtpStream),
    /// SFTP 连接（仅存储 ssh2::Session，SFTP 子系统按需创建）
    Sftp(ssh2::Session),
}

/// 远程会话管理器——线程安全的会话 HashMap，由 Tauri 管理生命周期
pub struct RemoteSessionStore(pub Mutex<HashMap<String, RemoteSessionInner>>);

impl RemoteSessionStore {
    /// 创建空的会话存储
    pub fn new() -> Self {
        Self(Mutex::new(HashMap::new()))
    }
}

// ---------------------------------------------------------------------------
// Tauri Commands
// ---------------------------------------------------------------------------

/// 连接到远程服务器——根据协议类型建立 FTP 或 SFTP 连接，返回会话 ID
#[tauri::command]
pub fn connect_remote(
    config: RemoteConfig,
    store: tauri::State<'_, RemoteSessionStore>,
) -> Result<String, String> {
    let session_id = Uuid::new_v4().to_string();

    let inner = match config.protocol.to_lowercase().as_str() {
        "ftp" => connect_ftp(&config)?,
        "sftp" => connect_sftp(&config)?,
        other => return Err(format!("不支持的协议: {}", other)),
    };

    let mut sessions = store
        .0
        .lock()
        .map_err(|e| format!("锁定会话存储失败: {}", e))?;
    sessions.insert(session_id.clone(), inner);

    Ok(session_id)
}

/// 断开远程连接——清理资源并移除会话
#[tauri::command]
pub fn disconnect_remote(
    session_id: String,
    store: tauri::State<'_, RemoteSessionStore>,
) -> Result<(), String> {
    let mut sessions = store
        .0
        .lock()
        .map_err(|e| format!("锁定会话存储失败: {}", e))?;

    match sessions.remove(&session_id) {
        Some(RemoteSessionInner::Ftp(mut ftp)) => {
            let _ = ftp.quit();
        }
        Some(RemoteSessionInner::Sftp(sess)) => {
            let _ = sess.disconnect(None, "用户断开连接", None);
        }
        None => return Err(format!("会话不存在: {}", session_id)),
    }

    Ok(())
}

/// 列出远程目录（内部 API，供 `list_vfs` G15 分支）。
pub fn list_remote_entries(
    store: &RemoteSessionStore,
    session_id: &str,
    path: &str,
) -> Result<Vec<RemoteEntry>, String> {
    let mut sessions = store
        .0
        .lock()
        .map_err(|e| format!("锁定会话存储失败: {}", e))?;

    let session = sessions
        .get_mut(session_id)
        .ok_or_else(|| format!("会话不存在: {}", session_id))?;

    match session {
        RemoteSessionInner::Ftp(ftp) => list_ftp_dir(ftp, path),
        RemoteSessionInner::Sftp(ssh) => list_sftp_dir(ssh, path),
    }
}

/// 列出远程目录内容——自动分发到 FTP 或 SFTP 实现
#[tauri::command]
pub fn list_remote_dir(
    session_id: String,
    path: String,
    store: tauri::State<'_, RemoteSessionStore>,
) -> Result<Vec<RemoteEntry>, String> {
    list_remote_entries(store.inner(), &session_id, &path)
}

/// 上传本地文件到远程服务器
#[tauri::command]
pub fn remote_upload(
    session_id: String,
    local_paths: Vec<String>,
    remote_dest: String,
    store: tauri::State<'_, RemoteSessionStore>,
) -> Result<(), String> {
    let mut sessions = store
        .0
        .lock()
        .map_err(|e| format!("锁定会话存储失败: {}", e))?;

    let session = sessions
        .get_mut(&session_id)
        .ok_or_else(|| format!("会话不存在: {}", session_id))?;

    for local_path in &local_paths {
        let file_name = Path::new(local_path)
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string();
        let remote_path = format!("{}/{}", remote_dest.trim_end_matches('/'), file_name);

        match session {
            RemoteSessionInner::Ftp(ftp) => upload_ftp(ftp, local_path, &remote_path)?,
            RemoteSessionInner::Sftp(ssh) => upload_sftp(ssh, local_path, &remote_path)?,
        }
    }

    Ok(())
}

/// 从远程服务器下载文件到本地
#[tauri::command]
pub fn remote_download(
    session_id: String,
    remote_paths: Vec<String>,
    local_dest: String,
    store: tauri::State<'_, RemoteSessionStore>,
) -> Result<(), String> {
    let mut sessions = store
        .0
        .lock()
        .map_err(|e| format!("锁定会话存储失败: {}", e))?;

    let session = sessions
        .get_mut(&session_id)
        .ok_or_else(|| format!("会话不存在: {}", session_id))?;

    for remote_path in &remote_paths {
        let file_name = Path::new(remote_path)
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string();
        let local_path = Path::new(&local_dest).join(&file_name);

        match session {
            RemoteSessionInner::Ftp(ftp) => download_ftp(ftp, remote_path, &local_path)?,
            RemoteSessionInner::Sftp(ssh) => download_sftp(ssh, remote_path, &local_path)?,
        }
    }

    Ok(())
}

// ---------------------------------------------------------------------------
// FTP 内部实现
// ---------------------------------------------------------------------------

/// 建立 FTP 连接并登录
fn connect_ftp(config: &RemoteConfig) -> Result<RemoteSessionInner, String> {
    let addr = format!("{}:{}", config.host, config.port);

    let mut ftp =
        suppaftp::FtpStream::connect(&addr).map_err(|e| format!("FTP 连接失败 {}: {}", addr, e))?;

    ftp.login(&config.username, &config.password)
        .map_err(|e| format!("FTP 登录失败: {}", e))?;

    // 设置二进制传输模式（适用于所有文件类型）
    ftp.transfer_type(suppaftp::types::FileType::Binary)
        .map_err(|e| format!("设置传输类型失败: {}", e))?;

    Ok(RemoteSessionInner::Ftp(ftp))
}

/// 列出 FTP 目录内容——解析 Unix 格式的 LIST 输出
fn list_ftp_dir(ftp: &mut suppaftp::FtpStream, path: &str) -> Result<Vec<RemoteEntry>, String> {
    let list = ftp
        .list(Some(path))
        .map_err(|e| format!("FTP 列目录失败 {}: {}", path, e))?;

    let mut entries: Vec<RemoteEntry> = list
        .iter()
        .filter_map(|line| parse_ftp_list_line(line))
        .filter(|e| e.name != "." && e.name != "..")
        .collect();

    // 目录优先，同类型按名称升序
    entries.sort_by(|a, b| {
        b.is_directory
            .cmp(&a.is_directory)
            .then(a.name.cmp(&b.name))
    });

    Ok(entries)
}

/// 解析 FTP LIST 命令的一行输出（Unix ls -l 格式）
/// 示例: "drwxr-xr-x 2 user group 4096 Mar 15 10:30 dirname"
fn parse_ftp_list_line(line: &str) -> Option<RemoteEntry> {
    let parts: Vec<&str> = line.split_whitespace().collect();
    // Unix ls -l 格式至少有 9 列（权限 链接数 用户 组 大小 月 日 时间/年 名称）
    if parts.len() < 9 {
        return None;
    }

    let perms = parts[0];
    let is_directory = perms.starts_with('d');
    let size: u64 = parts[4].parse().unwrap_or(0);
    // 文件名可能包含空格，取第 9 列及以后所有内容
    let name = parts[8..].join(" ");
    let permissions = Some(perms.to_string());

    Some(RemoteEntry {
        name,
        size,
        mtime: None,
        is_directory,
        permissions,
    })
}

/// FTP 文件上传——读取本地文件后通过 PUT 命令发送
fn upload_ftp(
    ftp: &mut suppaftp::FtpStream,
    local_path: &str,
    remote_path: &str,
) -> Result<(), String> {
    let data =
        std::fs::read(local_path).map_err(|e| format!("读取本地文件失败 {}: {}", local_path, e))?;
    let mut reader = std::io::Cursor::new(data);

    ftp.put_file(remote_path, &mut reader)
        .map_err(|e| format!("FTP 上传失败 {}: {}", remote_path, e))?;

    Ok(())
}

/// FTP 文件下载——通过 RETR 命令获取数据后写入本地
fn download_ftp(
    ftp: &mut suppaftp::FtpStream,
    remote_path: &str,
    local_path: &Path,
) -> Result<(), String> {
    let data = ftp
        .retr(remote_path, |reader| {
            let mut buf = Vec::new();
            reader
                .read_to_end(&mut buf)
                .map(|_| buf)
                .map_err(suppaftp::FtpError::ConnectionError)
        })
        .map_err(|e| format!("FTP 下载失败 {}: {}", remote_path, e))?;

    if let Some(parent) = local_path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("创建本地目录失败: {}", e))?;
    }

    std::fs::write(local_path, &data)
        .map_err(|e| format!("写入本地文件失败 {}: {}", local_path.display(), e))?;

    Ok(())
}

// ---------------------------------------------------------------------------
// SFTP 内部实现
// ---------------------------------------------------------------------------

/// 建立 SFTP 连接（SSH 握手 + 认证）
fn connect_sftp(config: &RemoteConfig) -> Result<RemoteSessionInner, String> {
    let addr_str = format!("{}:{}", config.host, config.port);
    let socket_addr = addr_str
        .to_socket_addrs()
        .map_err(|e| format!("地址解析失败 {}: {}", addr_str, e))?
        .next()
        .ok_or_else(|| format!("无法解析地址: {}", addr_str))?;

    let tcp = TcpStream::connect_timeout(
        &socket_addr,
        std::time::Duration::from_secs(CONNECT_TIMEOUT_SECS),
    )
    .map_err(|e| format!("TCP 连接失败 {}: {}", addr_str, e))?;

    let mut session = ssh2::Session::new().map_err(|e| format!("创建 SSH 会话失败: {}", e))?;
    session.set_tcp_stream(tcp);
    session
        .handshake()
        .map_err(|e| format!("SSH 握手失败: {}", e))?;

    // 优先密钥认证，回退到密码认证
    if let Some(ref key_path) = config.key_path {
        let passphrase = if config.password.is_empty() {
            None
        } else {
            Some(config.password.as_str())
        };
        session
            .userauth_pubkey_file(&config.username, None, Path::new(key_path), passphrase)
            .map_err(|e| format!("SSH 密钥认证失败: {}", e))?;
    } else {
        session
            .userauth_password(&config.username, &config.password)
            .map_err(|e| format!("SSH 密码认证失败: {}", e))?;
    }

    if !session.authenticated() {
        return Err("SSH 认证失败：未通过身份验证".to_string());
    }

    Ok(RemoteSessionInner::Sftp(session))
}

/// 列出 SFTP 目录内容——通过 SSH SFTP 子系统读取
fn list_sftp_dir(session: &ssh2::Session, path: &str) -> Result<Vec<RemoteEntry>, String> {
    let sftp = session
        .sftp()
        .map_err(|e| format!("SFTP 子系统打开失败: {}", e))?;

    let entries_raw = sftp
        .readdir(Path::new(path))
        .map_err(|e| format!("SFTP 读取目录失败 {}: {}", path, e))?;

    let mut entries: Vec<RemoteEntry> = entries_raw
        .into_iter()
        .filter_map(|(pathbuf, stat)| {
            let name = pathbuf.file_name()?.to_string_lossy().to_string();

            if name == "." || name == ".." {
                return None;
            }

            let is_directory = stat.is_dir();
            let size = stat.size.unwrap_or(0);
            let mtime = stat.mtime.map(|t| (t as f64) * 1000.0);
            let permissions = stat.perm.map(format_unix_permissions);

            Some(RemoteEntry {
                name,
                size,
                mtime,
                is_directory,
                permissions,
            })
        })
        .collect();

    entries.sort_by(|a, b| {
        b.is_directory
            .cmp(&a.is_directory)
            .then(a.name.cmp(&b.name))
    });

    Ok(entries)
}

/// 将 Unix 权限位（u32）转换为 rwx 字符串（如 "drwxr-xr-x"）
fn format_unix_permissions(perm: u32) -> String {
    let mut s = String::with_capacity(10);

    let file_type = perm & 0o170000;
    s.push(match file_type {
        0o040000 => 'd',
        0o120000 => 'l',
        _ => '-',
    });

    // Owner
    s.push(if perm & 0o400 != 0 { 'r' } else { '-' });
    s.push(if perm & 0o200 != 0 { 'w' } else { '-' });
    s.push(if perm & 0o100 != 0 { 'x' } else { '-' });
    // Group
    s.push(if perm & 0o040 != 0 { 'r' } else { '-' });
    s.push(if perm & 0o020 != 0 { 'w' } else { '-' });
    s.push(if perm & 0o010 != 0 { 'x' } else { '-' });
    // Others
    s.push(if perm & 0o004 != 0 { 'r' } else { '-' });
    s.push(if perm & 0o002 != 0 { 'w' } else { '-' });
    s.push(if perm & 0o001 != 0 { 'x' } else { '-' });

    s
}

/// SFTP 文件上传——通过 SSH SFTP 子系统创建远程文件并写入
fn upload_sftp(session: &ssh2::Session, local_path: &str, remote_path: &str) -> Result<(), String> {
    let sftp = session
        .sftp()
        .map_err(|e| format!("SFTP 子系统打开失败: {}", e))?;

    let data =
        std::fs::read(local_path).map_err(|e| format!("读取本地文件失败 {}: {}", local_path, e))?;

    let mut remote_file = sftp
        .create(Path::new(remote_path))
        .map_err(|e| format!("创建远程文件失败 {}: {}", remote_path, e))?;

    std::io::Write::write_all(&mut remote_file, &data)
        .map_err(|e| format!("写入远程文件失败: {}", e))?;

    Ok(())
}

/// SFTP 文件下载——通过 SSH SFTP 子系统读取远程文件并写入本地
fn download_sftp(
    session: &ssh2::Session,
    remote_path: &str,
    local_path: &Path,
) -> Result<(), String> {
    let sftp = session
        .sftp()
        .map_err(|e| format!("SFTP 子系统打开失败: {}", e))?;

    let mut remote_file = sftp
        .open(Path::new(remote_path))
        .map_err(|e| format!("打开远程文件失败 {}: {}", remote_path, e))?;

    let mut data = Vec::new();
    remote_file
        .read_to_end(&mut data)
        .map_err(|e| format!("读取远程文件失败: {}", e))?;

    if let Some(parent) = local_path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("创建本地目录失败: {}", e))?;
    }

    std::fs::write(local_path, &data)
        .map_err(|e| format!("写入本地文件失败 {}: {}", local_path.display(), e))?;

    Ok(())
}

// ---------------------------------------------------------------------------
// 测试
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_ftp_list_line_directory() {
        let line = "drwxr-xr-x   2 user  group  4096 Mar 15 10:30 my_folder";
        let entry = parse_ftp_list_line(line).expect("应能解析目录行");
        assert_eq!(entry.name, "my_folder");
        assert!(entry.is_directory);
        assert_eq!(entry.size, 4096);
        assert_eq!(entry.permissions, Some("drwxr-xr-x".to_string()));
    }

    #[test]
    fn test_parse_ftp_list_line_file() {
        let line = "-rw-r--r--   1 user  group  12345 Jan  5 09:00 report.pdf";
        let entry = parse_ftp_list_line(line).expect("应能解析文件行");
        assert_eq!(entry.name, "report.pdf");
        assert!(!entry.is_directory);
        assert_eq!(entry.size, 12345);
    }

    #[test]
    fn test_parse_ftp_list_line_file_with_spaces() {
        let line = "-rw-r--r--   1 user  group  999 Feb 10 14:00 my document.txt";
        let entry = parse_ftp_list_line(line).expect("应能解析含空格文件名");
        assert_eq!(entry.name, "my document.txt");
        assert!(!entry.is_directory);
        assert_eq!(entry.size, 999);
    }

    #[test]
    fn test_parse_ftp_list_line_symlink() {
        let line = "lrwxrwxrwx   1 user  group  10 Mar  1 08:00 link -> target";
        let entry = parse_ftp_list_line(line).expect("应能解析符号链接行");
        assert_eq!(entry.name, "link -> target");
        assert!(!entry.is_directory);
    }

    #[test]
    fn test_parse_ftp_list_line_too_short() {
        let line = "total 42";
        assert!(parse_ftp_list_line(line).is_none());
    }

    #[test]
    fn test_format_unix_permissions_directory() {
        // drwxr-xr-x = 0o40755
        let result = format_unix_permissions(0o40755);
        assert_eq!(result, "drwxr-xr-x");
    }

    #[test]
    fn test_format_unix_permissions_file() {
        // -rw-r--r-- = 0o100644
        let result = format_unix_permissions(0o100644);
        assert_eq!(result, "-rw-r--r--");
    }

    #[test]
    fn test_format_unix_permissions_all() {
        // -rwxrwxrwx = 0o100777
        let result = format_unix_permissions(0o100777);
        assert_eq!(result, "-rwxrwxrwx");
    }

    #[test]
    fn test_format_unix_permissions_none() {
        // ---------- = 0o100000
        let result = format_unix_permissions(0o100000);
        assert_eq!(result, "----------");
    }

    #[test]
    fn test_format_unix_permissions_symlink() {
        // lrwxrwxrwx = 0o120777
        let result = format_unix_permissions(0o120777);
        assert_eq!(result, "lrwxrwxrwx");
    }

    #[test]
    fn test_remote_session_store_new() {
        let store = RemoteSessionStore::new();
        let sessions = store.0.lock().unwrap();
        assert!(sessions.is_empty());
    }
}
