use serde::Serialize;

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

/// 列出指定目录下的文件和子目录（过渡 IPC；内部 `list_vfs` Local 分支）。
#[tauri::command]
pub fn list_dir(path: String) -> Result<Vec<DirEntry>, String> {
    use crate::commands::vfs_commands::list_vfs_impl;

    let rows = list_vfs_impl(&path, None)?;
    Ok(rows
        .into_iter()
        .map(|e| DirEntry {
            name: e.name,
            is_directory: e.is_directory,
            size: e.size,
            mtime: e.mtime,
        })
        .collect())
}

/// 获取当前用户主目录路径
#[tauri::command]
pub fn get_home_dir() -> Result<String, String> {
    dirs::home_dir()
        .map(|p| p.to_string_lossy().to_string())
        .ok_or_else(|| "Unable to determine home directory".to_string())
}
