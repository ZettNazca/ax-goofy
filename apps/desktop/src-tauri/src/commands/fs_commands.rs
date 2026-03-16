use serde::Serialize;
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;

/// 目录条目，对应前端 FileEntry 接口
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirEntry {
    pub name: String,
    pub is_directory: bool,
    pub size: Option<u64>,
    /// 修改时间戳（毫秒），与前端 mtime 字段对应
    pub mtime: Option<f64>,
}

/// 列出指定目录下的文件和子目录
#[tauri::command]
pub fn list_dir(path: String) -> Result<Vec<DirEntry>, String> {
    let dir_path = Path::new(&path);
    let read_dir = fs::read_dir(dir_path).map_err(|e| e.to_string())?;

    let mut entries = Vec::new();
    for entry_result in read_dir {
        let entry = match entry_result {
            Ok(e) => e,
            Err(_) => continue,
        };

        let name = entry.file_name().to_string_lossy().to_string();
        let metadata = entry.metadata();

        let (is_directory, size, mtime) = match metadata {
            Ok(meta) => {
                let is_dir = meta.is_dir();
                let file_size = if is_dir { None } else { Some(meta.len()) };
                let modified = meta
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as f64);
                (is_dir, file_size, modified)
            }
            Err(_) => (false, None, None),
        };

        entries.push(DirEntry {
            name,
            is_directory,
            size,
            mtime,
        });
    }

    Ok(entries)
}

/// 获取当前用户主目录路径
#[tauri::command]
pub fn get_home_dir() -> Result<String, String> {
    dirs::home_dir()
        .map(|p| p.to_string_lossy().to_string())
        .ok_or_else(|| "Unable to determine home directory".to_string())
}
