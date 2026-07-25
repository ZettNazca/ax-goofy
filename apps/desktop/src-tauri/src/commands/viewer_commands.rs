use serde::Serialize;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;
use std::time::UNIX_EPOCH;

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/// 默认每次读取的文本块大小 (64KB)
const DEFAULT_TEXT_CHUNK_SIZE: u64 = 65536;
/// 默认每次读取的十六进制块大小 (4KB = 256 行 × 16 字节)
const DEFAULT_HEX_CHUNK_SIZE: u64 = 4096;
/// 每行十六进制显示的字节数
const HEX_BYTES_PER_LINE: usize = 16;

/// 已知文本类型的文件扩展名列表
const TEXT_EXTENSIONS: &[&str] = &[
    "txt",
    "md",
    "rs",
    "ts",
    "tsx",
    "js",
    "jsx",
    "json",
    "toml",
    "yaml",
    "yml",
    "xml",
    "html",
    "htm",
    "css",
    "scss",
    "sass",
    "less",
    "py",
    "rb",
    "go",
    "java",
    "c",
    "h",
    "cpp",
    "hpp",
    "cs",
    "swift",
    "kt",
    "sh",
    "bash",
    "zsh",
    "fish",
    "ps1",
    "bat",
    "cmd",
    "sql",
    "graphql",
    "vue",
    "svelte",
    "conf",
    "cfg",
    "ini",
    "env",
    "log",
    "csv",
    "tsv",
    "makefile",
    "dockerfile",
    "gitignore",
    "editorconfig",
    "lock",
];

/// 已知图片类型的文件扩展名列表
const IMAGE_EXTENSIONS: &[&str] = &[
    "png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "tiff", "tif",
];

// ---------------------------------------------------------------------------
// 返回类型
// ---------------------------------------------------------------------------

/// 文本分块读取结果
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileTextChunk {
    /// 解码后的文本内容
    pub text: String,
    /// 读取的起始字节偏移
    pub offset: u64,
    /// 实际读取的字节数
    pub bytes_read: u64,
    /// 文件总大小
    pub total_size: u64,
    /// 是否已到达文件末尾
    pub is_eof: bool,
}

/// 十六进制分块读取结果
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileHexChunk {
    /// 格式化后的十六进制行列表，每行包含 [地址, 十六进制值, ASCII]
    pub lines: Vec<HexLine>,
    /// 读取的起始字节偏移
    pub offset: u64,
    /// 实际读取的字节数
    pub bytes_read: u64,
    /// 文件总大小
    pub total_size: u64,
    /// 是否已到达文件末尾
    pub is_eof: bool,
}

/// 单行十六进制显示数据
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HexLine {
    /// 地址偏移量（如 "00000000"）
    pub address: String,
    /// 十六进制字节值（如 "48 65 6C 6C 6F 20 57 6F  72 6C 64 21 0A"）
    pub hex: String,
    /// ASCII 侧边栏（不可打印字符用 '.' 替代）
    pub ascii: String,
}

/// 文件元数据
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileMetadata {
    /// 文件完整路径
    pub path: String,
    /// 文件名（不含目录部分）
    pub name: String,
    /// 文件大小（字节）
    pub size: u64,
    /// MIME 类型字符串
    pub mime_type: String,
    /// 是否为文本文件
    pub is_text: bool,
    /// 是否为图片文件
    pub is_image: bool,
    /// 最后修改时间（ISO 8601 格式字符串）
    pub modified: Option<String>,
    /// 创建时间（ISO 8601 格式字符串）
    pub created: Option<String>,
    /// Unix 权限信息（八进制，如 "755"）
    pub permissions: String,
}

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/// 根据 magic bytes（通过 infer crate）和扩展名推断 MIME 类型
fn detect_mime(path: &Path) -> String {
    // 先尝试通过 magic bytes 检测
    if let Ok(Some(t)) = infer::get_from_path(path) {
        return t.mime_type().to_string();
    }

    // 回退到扩展名推断
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "txt" | "log" | "csv" | "tsv" => "text/plain".into(),
        "md" => "text/markdown".into(),
        "html" | "htm" => "text/html".into(),
        "css" => "text/css".into(),
        "js" | "mjs" | "cjs" => "application/javascript".into(),
        "ts" | "tsx" => "application/typescript".into(),
        "json" => "application/json".into(),
        "xml" => "application/xml".into(),
        "yaml" | "yml" => "application/yaml".into(),
        "toml" => "application/toml".into(),
        "rs" => "text/x-rust".into(),
        "py" => "text/x-python".into(),
        "go" => "text/x-go".into(),
        "java" => "text/x-java".into(),
        "svg" => "image/svg+xml".into(),
        "png" => "image/png".into(),
        "jpg" | "jpeg" => "image/jpeg".into(),
        "gif" => "image/gif".into(),
        "webp" => "image/webp".into(),
        "bmp" => "image/bmp".into(),
        _ => "application/octet-stream".into(),
    }
}

/// 判断文件是否为文本类型（基于 MIME 和扩展名）
fn is_text_file(path: &Path, mime: &str) -> bool {
    if mime.starts_with("text/") {
        return true;
    }
    // 常见代码文件的 MIME 可能非 text/ 开头，通过扩展名补充判断
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    TEXT_EXTENSIONS.contains(&ext.as_str())
}

/// 判断文件是否为图片类型
fn is_image_file(path: &Path, mime: &str) -> bool {
    if mime.starts_with("image/") {
        return true;
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    IMAGE_EXTENSIONS.contains(&ext.as_str())
}

/// 将 SystemTime 转为 ISO 8601 字符串（秒级精度）
fn system_time_to_iso(t: std::time::SystemTime) -> Option<String> {
    t.duration_since(UNIX_EPOCH).ok().map(|d| {
        let secs = d.as_secs();
        // 简易 UTC 格式化
        let s = secs % 60;
        let m = (secs / 60) % 60;
        let h = (secs / 3600) % 24;
        let total_days = secs / 86400;
        // 从 1970-01-01 计算日期
        let (year, month, day) = days_to_ymd(total_days);
        format!(
            "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
            year, month, day, h, m, s
        )
    })
}

/// 将天数（从 1970-01-01 起）转为 (year, month, day)
fn days_to_ymd(total_days: u64) -> (u64, u64, u64) {
    let mut y = 1970;
    let mut remaining = total_days;
    loop {
        let days_in_year = if is_leap(y) { 366 } else { 365 };
        if remaining < days_in_year {
            break;
        }
        remaining -= days_in_year;
        y += 1;
    }
    let month_days: [u64; 12] = if is_leap(y) {
        [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    } else {
        [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    };
    let mut m = 0;
    for md in month_days.iter() {
        if remaining < *md {
            break;
        }
        remaining -= *md;
        m += 1;
    }
    (y, m + 1, remaining + 1)
}

fn is_leap(y: u64) -> bool {
    (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0)
}

/// 获取 Unix 权限的八进制表示
#[cfg(unix)]
fn get_permissions(meta: &fs::Metadata) -> String {
    use std::os::unix::fs::PermissionsExt;
    format!("{:o}", meta.permissions().mode() & 0o7777)
}

#[cfg(not(unix))]
fn get_permissions(meta: &fs::Metadata) -> String {
    if meta.permissions().readonly() {
        "readonly".into()
    } else {
        "readwrite".into()
    }
}

// ---------------------------------------------------------------------------
// Tauri 命令
// ---------------------------------------------------------------------------

/// 分块读取文件文本内容。在 chunk 边界向后扩展到最近的换行符，确保返回完整行。
#[tauri::command]
pub fn read_file_text(path: String, offset: u64, limit: u64) -> Result<FileTextChunk, String> {
    let file_path = Path::new(&path);
    let mut file = File::open(file_path).map_err(|e| format!("打开文件失败: {}", e))?;
    let file_size = file
        .metadata()
        .map_err(|e| format!("读取文件元数据失败: {}", e))?
        .len();

    // 计算实际读取大小
    let chunk_size = if limit == 0 {
        DEFAULT_TEXT_CHUNK_SIZE
    } else {
        limit
    };
    let actual_offset = offset.min(file_size);
    let max_readable = file_size.saturating_sub(actual_offset);
    let read_size = chunk_size.min(max_readable) as usize;

    if read_size == 0 {
        return Ok(FileTextChunk {
            text: String::new(),
            offset: actual_offset,
            bytes_read: 0,
            total_size: file_size,
            is_eof: true,
        });
    }

    // 定位并读取
    file.seek(SeekFrom::Start(actual_offset))
        .map_err(|e| format!("文件定位失败: {}", e))?;
    let mut buf = vec![0u8; read_size];
    let n = file
        .read(&mut buf)
        .map_err(|e| format!("读取文件失败: {}", e))?;
    buf.truncate(n);

    // 如果未到达 EOF，向后扩展到最近的换行符以确保完整行
    let is_eof = actual_offset + n as u64 >= file_size;
    if !is_eof {
        if let Some(last_nl) = buf.iter().rposition(|&b| b == b'\n') {
            buf.truncate(last_nl + 1);
        }
    }

    let bytes_read = buf.len() as u64;
    // 尝试 UTF-8 解码，失败时使用有损转换
    let text = String::from_utf8(buf)
        .unwrap_or_else(|e| String::from_utf8_lossy(e.as_bytes()).into_owned());

    Ok(FileTextChunk {
        text,
        offset: actual_offset,
        bytes_read,
        total_size: file_size,
        is_eof: actual_offset + bytes_read >= file_size,
    })
}

/// 分块读取文件的十六进制表示，每行 16 字节
#[tauri::command]
pub fn read_file_hex(path: String, offset: u64, limit: u64) -> Result<FileHexChunk, String> {
    let file_path = Path::new(&path);
    let mut file = File::open(file_path).map_err(|e| format!("打开文件失败: {}", e))?;
    let file_size = file
        .metadata()
        .map_err(|e| format!("读取文件元数据失败: {}", e))?
        .len();

    // 将 offset 对齐到 16 字节边界
    let aligned_offset = (offset / HEX_BYTES_PER_LINE as u64) * HEX_BYTES_PER_LINE as u64;
    let chunk_size = if limit == 0 {
        DEFAULT_HEX_CHUNK_SIZE
    } else {
        limit
    };
    let actual_offset = aligned_offset.min(file_size);
    let max_readable = file_size.saturating_sub(actual_offset);
    let read_size = chunk_size.min(max_readable) as usize;

    if read_size == 0 {
        return Ok(FileHexChunk {
            lines: vec![],
            offset: actual_offset,
            bytes_read: 0,
            total_size: file_size,
            is_eof: true,
        });
    }

    file.seek(SeekFrom::Start(actual_offset))
        .map_err(|e| format!("文件定位失败: {}", e))?;
    let mut buf = vec![0u8; read_size];
    let n = file
        .read(&mut buf)
        .map_err(|e| format!("读取文件失败: {}", e))?;
    buf.truncate(n);

    // 按 16 字节一行格式化
    let mut lines = Vec::with_capacity(n / HEX_BYTES_PER_LINE + 1);
    for (i, chunk) in buf.chunks(HEX_BYTES_PER_LINE).enumerate() {
        let addr = actual_offset + (i * HEX_BYTES_PER_LINE) as u64;

        // 十六进制值，8+8 分组（中间多一个空格分隔）
        let hex_parts: Vec<String> = chunk.iter().map(|b| format!("{:02X}", b)).collect();
        let hex = if hex_parts.len() > 8 {
            format!("{} {}", hex_parts[..8].join(" "), hex_parts[8..].join(" "))
        } else {
            hex_parts.join(" ")
        };

        // ASCII 侧边栏，不可打印字符用 '.' 替代
        let ascii: String = chunk
            .iter()
            .map(|&b| {
                if b.is_ascii_graphic() || b == b' ' {
                    b as char
                } else {
                    '.'
                }
            })
            .collect();

        lines.push(HexLine {
            address: format!("{:08X}", addr),
            hex,
            ascii,
        });
    }

    let bytes_read = n as u64;
    Ok(FileHexChunk {
        lines,
        offset: actual_offset,
        bytes_read,
        total_size: file_size,
        is_eof: actual_offset + bytes_read >= file_size,
    })
}

/// 获取文件元数据（大小、时间戳、MIME 类型、权限等）
#[tauri::command]
pub fn get_file_metadata(path: String) -> Result<FileMetadata, String> {
    let file_path = Path::new(&path);
    let meta = fs::metadata(file_path).map_err(|e| format!("读取文件元数据失败: {}", e))?;

    let name = file_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();

    let mime = detect_mime(file_path);
    let text = is_text_file(file_path, &mime);
    let image = is_image_file(file_path, &mime);
    let modified = meta.modified().ok().and_then(system_time_to_iso);
    let created = meta.created().ok().and_then(system_time_to_iso);
    let permissions = get_permissions(&meta);

    Ok(FileMetadata {
        path: path.clone(),
        name,
        size: meta.len(),
        mime_type: mime,
        is_text: text,
        is_image: image,
        modified,
        created,
        permissions,
    })
}

/// 使用系统默认应用打开指定文件
#[tauri::command]
pub async fn open_with_default(path: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &path])
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// 测试
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn test_read_file_text_basic() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("test.txt");
        fs::write(&file_path, "Hello, World!\nLine 2\nLine 3\n").unwrap();

        let result = read_file_text(file_path.to_string_lossy().to_string(), 0, 0).unwrap();
        assert!(result.text.contains("Hello, World!"));
        assert!(result.text.contains("Line 2"));
        assert!(result.is_eof);
    }

    #[test]
    fn test_read_file_text_with_offset() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("test.txt");
        fs::write(&file_path, "Line 1\nLine 2\nLine 3\n").unwrap();

        let result = read_file_text(file_path.to_string_lossy().to_string(), 7, 0).unwrap();
        assert!(result.text.starts_with("Line 2"));
        assert_eq!(result.offset, 7);
    }

    #[test]
    fn test_read_file_text_empty() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("empty.txt");
        fs::write(&file_path, "").unwrap();

        let result = read_file_text(file_path.to_string_lossy().to_string(), 0, 0).unwrap();
        assert_eq!(result.text, "");
        assert!(result.is_eof);
        assert_eq!(result.total_size, 0);
    }

    #[test]
    fn test_read_file_hex_basic() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("test.bin");
        let data: Vec<u8> = (0..32).collect();
        fs::write(&file_path, &data).unwrap();

        let result = read_file_hex(file_path.to_string_lossy().to_string(), 0, 0).unwrap();
        assert_eq!(result.lines.len(), 2);
        assert_eq!(result.lines[0].address, "00000000");
        assert_eq!(result.lines[1].address, "00000010");
        assert!(result.is_eof);
    }

    #[test]
    fn test_read_file_hex_offset_alignment() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("test.bin");
        let data: Vec<u8> = (0..64).collect();
        fs::write(&file_path, &data).unwrap();

        // offset=5 应对齐到 0
        let result = read_file_hex(file_path.to_string_lossy().to_string(), 5, 32).unwrap();
        assert_eq!(result.offset, 0);
        assert_eq!(result.lines[0].address, "00000000");
    }

    #[test]
    fn test_get_file_metadata_text_file() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("code.rs");
        fs::write(&file_path, "fn main() {}").unwrap();

        let result = get_file_metadata(file_path.to_string_lossy().to_string()).unwrap();
        assert_eq!(result.name, "code.rs");
        assert!(result.is_text);
        assert!(!result.is_image);
        assert!(result.size > 0);
    }

    #[test]
    fn test_get_file_metadata_binary_file() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("data.bin");
        let mut f = File::create(&file_path).unwrap();
        f.write_all(&[0x00, 0x01, 0x02, 0xFF]).unwrap();

        let result = get_file_metadata(file_path.to_string_lossy().to_string()).unwrap();
        assert!(!result.is_image);
        assert_eq!(result.size, 4);
    }

    #[test]
    fn test_hex_line_ascii_non_printable() {
        let dir = tempfile::tempdir().unwrap();
        let file_path = dir.path().join("ctrl.bin");
        let data: Vec<u8> = vec![0x00, 0x01, 0x41, 0x42, 0x7F, 0x20, 0x43];
        fs::write(&file_path, &data).unwrap();

        let result = read_file_hex(file_path.to_string_lossy().to_string(), 0, 16).unwrap();
        assert_eq!(result.lines.len(), 1);
        // 0x00->'.', 0x01->'.', 0x41->'A', 0x42->'B', 0x7F->'.', 0x20->' ', 0x43->'C'
        assert_eq!(result.lines[0].ascii, "..AB. C");
    }
}
