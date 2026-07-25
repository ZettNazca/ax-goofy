use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use similar::{ChangeTag, TextDiff};
use std::collections::BTreeMap;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;
use walkdir::WalkDir;

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/// 分块哈希的块大小（64 KB）
const HASH_CHUNK_SIZE: usize = 64 * 1024;

// ---------------------------------------------------------------------------
// 数据结构 —— 目录对比
// ---------------------------------------------------------------------------

/// 对比选项（前端传入）
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareOptions {
    /// 按文件内容（SHA-256 分块哈希）对比
    pub by_content: bool,
    /// 按文件大小对比
    pub by_size: bool,
    /// 按修改日期对比
    pub by_date: bool,
    /// 是否忽略隐藏文件（以 . 开头）
    pub ignore_hidden: bool,
}

/// 文件对比状态
const STATUS_LEFT_ONLY: &str = "left_only";
const STATUS_RIGHT_ONLY: &str = "right_only";
const STATUS_IDENTICAL: &str = "identical";
const STATUS_DIFFERENT: &str = "different";
const STATUS_NEWER_LEFT: &str = "newer_left";
const STATUS_NEWER_RIGHT: &str = "newer_right";

/// 单条对比结果
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareEntry {
    pub name: String,
    pub relative_path: String,
    pub left_size: Option<u64>,
    pub right_size: Option<u64>,
    pub left_mtime: Option<f64>,
    pub right_mtime: Option<f64>,
    pub status: String,
}

// ---------------------------------------------------------------------------
// 数据结构 —— 同步操作
// ---------------------------------------------------------------------------

/// 同步动作类型常量
const ACTION_COPY_TO_RIGHT: &str = "copy_to_right";
const ACTION_COPY_TO_LEFT: &str = "copy_to_left";
const ACTION_DELETE_LEFT: &str = "delete_left";
const ACTION_DELETE_RIGHT: &str = "delete_right";
const ACTION_SKIP: &str = "skip";

/// 单条同步动作（前端传入）
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncAction {
    pub relative_path: String,
    pub action: String,
}

/// 同步结果
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncResult {
    /// 成功操作数
    pub success_count: u32,
    /// 失败操作数
    pub fail_count: u32,
    /// 各条失败的详细信息
    pub errors: Vec<String>,
}

// ---------------------------------------------------------------------------
// 数据结构 —— 文件对比 (Diff)
// ---------------------------------------------------------------------------

/// diff 行类型常量
const DIFF_EQUAL: &str = "equal";
const DIFF_ADDED: &str = "added";
const DIFF_REMOVED: &str = "removed";

/// 单行 diff 结果
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffLine {
    pub line_number: u32,
    pub left_content: Option<String>,
    pub right_content: Option<String>,
    pub diff_type: String,
}

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/// 计算文件的 SHA-256 分块哈希
fn file_sha256(path: &Path) -> Result<Vec<u8>, String> {
    let mut file =
        fs::File::open(path).map_err(|e| format!("无法打开文件 {}: {}", path.display(), e))?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; HASH_CHUNK_SIZE];
    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| format!("读取文件失败 {}: {}", path.display(), e))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hasher.finalize().to_vec())
}

/// 递归收集目录下所有文件相对路径 → (大小, 修改时间)
fn collect_entries(
    base: &Path,
    ignore_hidden: bool,
) -> Result<BTreeMap<String, (u64, f64)>, String> {
    let mut map = BTreeMap::new();
    for entry in WalkDir::new(base)
        .min_depth(1)
        .into_iter()
        .filter_entry(|e| {
            if ignore_hidden {
                !e.file_name().to_string_lossy().starts_with('.')
            } else {
                true
            }
        })
    {
        let entry = entry.map_err(|e| format!("遍历目录失败: {}", e))?;
        if entry.file_type().is_dir() {
            continue;
        }
        let rel = entry
            .path()
            .strip_prefix(base)
            .map_err(|e| format!("计算相对路径失败: {}", e))?
            .to_string_lossy()
            .replace('\\', "/");
        let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
        let mtime = entry
            .metadata()
            .ok()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs_f64() * 1000.0)
            .unwrap_or(0.0);
        map.insert(rel, (size, mtime));
    }
    Ok(map)
}

/// 提取文件名（相对路径最后一段）
fn extract_name(relative_path: &str) -> String {
    relative_path
        .rsplit('/')
        .next()
        .unwrap_or(relative_path)
        .to_string()
}

/// 比较两侧都存在的文件，返回 status 字符串
fn compare_file_status(
    left_path: &Path,
    right_path: &Path,
    left_size: u64,
    right_size: u64,
    left_mtime: f64,
    right_mtime: f64,
    options: &CompareOptions,
) -> Result<String, String> {
    // 短路：大小不同且开启了 by_size 对比
    if options.by_size && left_size != right_size {
        return Ok(STATUS_DIFFERENT.to_string());
    }

    // 内容对比（最精确但最耗时）
    if options.by_content {
        // 大小不同则内容一定不同
        if left_size != right_size {
            return Ok(STATUS_DIFFERENT.to_string());
        }
        let left_hash = file_sha256(left_path)?;
        let right_hash = file_sha256(right_path)?;
        if left_hash != right_hash {
            return Ok(STATUS_DIFFERENT.to_string());
        }
        return Ok(STATUS_IDENTICAL.to_string());
    }

    // 日期对比
    if options.by_date {
        let delta = (left_mtime - right_mtime).abs();
        // 允许 2 秒误差（跨文件系统复制可能有精度差异）
        if delta > 2000.0 {
            return if left_mtime > right_mtime {
                Ok(STATUS_NEWER_LEFT.to_string())
            } else {
                Ok(STATUS_NEWER_RIGHT.to_string())
            };
        }
    }

    // 大小 + 日期均匹配（或未开启对应选项）→ 视为相同
    Ok(STATUS_IDENTICAL.to_string())
}

// ---------------------------------------------------------------------------
// Tauri Command: compare_directories
// ---------------------------------------------------------------------------

/// 对比两个目录，返回所有文件的对比结果列表
#[tauri::command]
pub async fn compare_directories(
    left: String,
    right: String,
    options: CompareOptions,
) -> Result<Vec<CompareEntry>, String> {
    let left_base = PathBuf::from(&left);
    let right_base = PathBuf::from(&right);

    if !left_base.is_dir() {
        return Err(format!("左侧路径不是目录: {}", left));
    }
    if !right_base.is_dir() {
        return Err(format!("右侧路径不是目录: {}", right));
    }

    let left_map = collect_entries(&left_base, options.ignore_hidden)?;
    let right_map = collect_entries(&right_base, options.ignore_hidden)?;

    let mut results = Vec::new();

    // 遍历左侧条目
    for (rel, (l_size, l_mtime)) in &left_map {
        match right_map.get(rel) {
            Some((r_size, r_mtime)) => {
                let status = compare_file_status(
                    &left_base.join(rel),
                    &right_base.join(rel),
                    *l_size,
                    *r_size,
                    *l_mtime,
                    *r_mtime,
                    &options,
                )?;
                results.push(CompareEntry {
                    name: extract_name(rel),
                    relative_path: rel.clone(),
                    left_size: Some(*l_size),
                    right_size: Some(*r_size),
                    left_mtime: Some(*l_mtime),
                    right_mtime: Some(*r_mtime),
                    status,
                });
            }
            None => {
                results.push(CompareEntry {
                    name: extract_name(rel),
                    relative_path: rel.clone(),
                    left_size: Some(*l_size),
                    right_size: None,
                    left_mtime: Some(*l_mtime),
                    right_mtime: None,
                    status: STATUS_LEFT_ONLY.to_string(),
                });
            }
        }
    }

    // 遍历右侧独有条目
    for (rel, (r_size, r_mtime)) in &right_map {
        if !left_map.contains_key(rel) {
            results.push(CompareEntry {
                name: extract_name(rel),
                relative_path: rel.clone(),
                left_size: None,
                right_size: Some(*r_size),
                left_mtime: None,
                right_mtime: Some(*r_mtime),
                status: STATUS_RIGHT_ONLY.to_string(),
            });
        }
    }

    // 按状态优先级排序：不同 > 仅左 > 仅右 > 相同；同状态按路径字母序
    results.sort_by(|a, b| {
        let priority = |s: &str| -> u8 {
            match s {
                STATUS_DIFFERENT => 0,
                STATUS_NEWER_LEFT => 1,
                STATUS_NEWER_RIGHT => 2,
                STATUS_LEFT_ONLY => 3,
                STATUS_RIGHT_ONLY => 4,
                STATUS_IDENTICAL => 5,
                _ => 6,
            }
        };
        priority(&a.status)
            .cmp(&priority(&b.status))
            .then(a.relative_path.cmp(&b.relative_path))
    });

    Ok(results)
}

// ---------------------------------------------------------------------------
// Tauri Command: sync_directories
// ---------------------------------------------------------------------------

/// 执行选定的同步操作
#[tauri::command]
pub async fn sync_directories(
    entries: Vec<SyncAction>,
    left_base: String,
    right_base: String,
) -> Result<SyncResult, String> {
    let left = PathBuf::from(&left_base);
    let right = PathBuf::from(&right_base);
    let mut success_count: u32 = 0;
    let mut fail_count: u32 = 0;
    let mut errors = Vec::new();

    for entry in &entries {
        let rel = &entry.relative_path;
        let result = match entry.action.as_str() {
            ACTION_COPY_TO_RIGHT => copy_file_with_parents(&left.join(rel), &right.join(rel)),
            ACTION_COPY_TO_LEFT => copy_file_with_parents(&right.join(rel), &left.join(rel)),
            ACTION_DELETE_LEFT => remove_file_safe(&left.join(rel)),
            ACTION_DELETE_RIGHT => remove_file_safe(&right.join(rel)),
            ACTION_SKIP => Ok(()),
            other => Err(format!("未知同步动作: {}", other)),
        };

        match result {
            Ok(()) => success_count += 1,
            Err(e) => {
                fail_count += 1;
                errors.push(format!("{}: {}", rel, e));
            }
        }
    }

    Ok(SyncResult {
        success_count,
        fail_count,
        errors,
    })
}

/// 复制文件并自动创建父目录
fn copy_file_with_parents(src: &Path, dst: &Path) -> Result<(), String> {
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目标目录失败: {}", e))?;
    }
    fs::copy(src, dst)
        .map_err(|e| format!("复制失败 {} → {}: {}", src.display(), dst.display(), e))?;
    Ok(())
}

/// 安全删除文件
fn remove_file_safe(path: &Path) -> Result<(), String> {
    if path.exists() {
        fs::remove_file(path).map_err(|e| format!("删除失败 {}: {}", path.display(), e))?;
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Tauri Command: compare_files
// ---------------------------------------------------------------------------

/// 逐行对比两个文件内容，返回 diff 行列表
#[tauri::command]
pub async fn compare_files(left: String, right: String) -> Result<Vec<DiffLine>, String> {
    let left_path = PathBuf::from(&left);
    let right_path = PathBuf::from(&right);

    let left_text =
        fs::read_to_string(&left_path).map_err(|e| format!("读取左侧文件失败 {}: {}", left, e))?;
    let right_text = fs::read_to_string(&right_path)
        .map_err(|e| format!("读取右侧文件失败 {}: {}", right, e))?;

    let diff = TextDiff::from_lines(&left_text, &right_text);
    let mut lines = Vec::new();

    for (idx, change) in diff.iter_all_changes().enumerate() {
        let line_number = (idx + 1) as u32;
        let value = change.value().trim_end_matches('\n').to_string();
        match change.tag() {
            ChangeTag::Equal => {
                lines.push(DiffLine {
                    line_number,
                    left_content: Some(value.clone()),
                    right_content: Some(value),
                    diff_type: DIFF_EQUAL.to_string(),
                });
            }
            ChangeTag::Delete => {
                lines.push(DiffLine {
                    line_number,
                    left_content: Some(value),
                    right_content: None,
                    diff_type: DIFF_REMOVED.to_string(),
                });
            }
            ChangeTag::Insert => {
                lines.push(DiffLine {
                    line_number,
                    left_content: None,
                    right_content: Some(value),
                    diff_type: DIFF_ADDED.to_string(),
                });
            }
        }
    }

    Ok(lines)
}

// ---------------------------------------------------------------------------
// 测试
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    /// 创建测试目录结构：左右各有部分共同和独有文件
    fn setup_compare_dirs() -> (TempDir, TempDir) {
        let left = TempDir::new().unwrap();
        let right = TempDir::new().unwrap();

        // 两侧相同文件
        fs::write(left.path().join("same.txt"), "hello").unwrap();
        fs::write(right.path().join("same.txt"), "hello").unwrap();

        // 两侧内容不同的文件
        fs::write(left.path().join("diff.txt"), "left content").unwrap();
        fs::write(right.path().join("diff.txt"), "right content").unwrap();

        // 仅左侧有的文件
        fs::write(left.path().join("left_only.txt"), "only left").unwrap();

        // 仅右侧有的文件
        fs::write(right.path().join("right_only.txt"), "only right").unwrap();

        (left, right)
    }

    #[tokio::test]
    async fn test_compare_directories_basic() {
        let (left, right) = setup_compare_dirs();
        let options = CompareOptions {
            by_content: true,
            by_size: true,
            by_date: false,
            ignore_hidden: false,
        };

        let result = compare_directories(
            left.path().to_string_lossy().to_string(),
            right.path().to_string_lossy().to_string(),
            options,
        )
        .await
        .unwrap();

        assert_eq!(result.len(), 4);

        let same = result.iter().find(|e| e.name == "same.txt").unwrap();
        assert_eq!(same.status, STATUS_IDENTICAL);

        let diff = result.iter().find(|e| e.name == "diff.txt").unwrap();
        assert_eq!(diff.status, STATUS_DIFFERENT);

        let lo = result.iter().find(|e| e.name == "left_only.txt").unwrap();
        assert_eq!(lo.status, STATUS_LEFT_ONLY);

        let ro = result.iter().find(|e| e.name == "right_only.txt").unwrap();
        assert_eq!(ro.status, STATUS_RIGHT_ONLY);
    }

    #[tokio::test]
    async fn test_compare_directories_ignore_hidden() {
        let left = TempDir::new().unwrap();
        let right = TempDir::new().unwrap();
        fs::write(left.path().join(".hidden"), "secret").unwrap();
        fs::write(left.path().join("visible.txt"), "hi").unwrap();
        fs::write(right.path().join("visible.txt"), "hi").unwrap();

        let options = CompareOptions {
            by_content: true,
            by_size: false,
            by_date: false,
            ignore_hidden: true,
        };

        let result = compare_directories(
            left.path().to_string_lossy().to_string(),
            right.path().to_string_lossy().to_string(),
            options,
        )
        .await
        .unwrap();

        // 隐藏文件应被忽略
        assert!(result.iter().all(|e| !e.name.starts_with('.')));
        assert_eq!(result.len(), 1);
    }

    #[tokio::test]
    async fn test_compare_directories_invalid_path() {
        let options = CompareOptions {
            by_content: false,
            by_size: true,
            by_date: false,
            ignore_hidden: false,
        };

        let result = compare_directories(
            "/nonexistent/left".to_string(),
            "/nonexistent/right".to_string(),
            options,
        )
        .await;

        assert!(result.is_err());
    }

    #[tokio::test]
    async fn test_sync_directories_copy() {
        let (left, right) = setup_compare_dirs();
        let actions = vec![SyncAction {
            relative_path: "left_only.txt".to_string(),
            action: ACTION_COPY_TO_RIGHT.to_string(),
        }];

        let result = sync_directories(
            actions,
            left.path().to_string_lossy().to_string(),
            right.path().to_string_lossy().to_string(),
        )
        .await
        .unwrap();

        assert_eq!(result.success_count, 1);
        assert_eq!(result.fail_count, 0);
        assert!(right.path().join("left_only.txt").exists());
    }

    #[tokio::test]
    async fn test_sync_directories_delete() {
        let (left, right) = setup_compare_dirs();
        let actions = vec![SyncAction {
            relative_path: "right_only.txt".to_string(),
            action: ACTION_DELETE_RIGHT.to_string(),
        }];

        let result = sync_directories(
            actions,
            left.path().to_string_lossy().to_string(),
            right.path().to_string_lossy().to_string(),
        )
        .await
        .unwrap();

        assert_eq!(result.success_count, 1);
        assert!(!right.path().join("right_only.txt").exists());
    }

    #[tokio::test]
    async fn test_sync_directories_skip() {
        let (left, right) = setup_compare_dirs();
        let actions = vec![SyncAction {
            relative_path: "diff.txt".to_string(),
            action: ACTION_SKIP.to_string(),
        }];

        let result = sync_directories(
            actions,
            left.path().to_string_lossy().to_string(),
            right.path().to_string_lossy().to_string(),
        )
        .await
        .unwrap();

        assert_eq!(result.success_count, 1);
        assert_eq!(result.fail_count, 0);
    }

    #[tokio::test]
    async fn test_compare_files_identical() {
        let tmp = TempDir::new().unwrap();
        fs::write(tmp.path().join("a.txt"), "line1\nline2\n").unwrap();
        fs::write(tmp.path().join("b.txt"), "line1\nline2\n").unwrap();

        let result = compare_files(
            tmp.path().join("a.txt").to_string_lossy().to_string(),
            tmp.path().join("b.txt").to_string_lossy().to_string(),
        )
        .await
        .unwrap();

        assert!(result.iter().all(|l| l.diff_type == DIFF_EQUAL));
    }

    #[tokio::test]
    async fn test_compare_files_with_diff() {
        let tmp = TempDir::new().unwrap();
        fs::write(tmp.path().join("a.txt"), "line1\nline2\nline3\n").unwrap();
        fs::write(
            tmp.path().join("b.txt"),
            "line1\nmodified\nline3\nnew_line\n",
        )
        .unwrap();

        let result = compare_files(
            tmp.path().join("a.txt").to_string_lossy().to_string(),
            tmp.path().join("b.txt").to_string_lossy().to_string(),
        )
        .await
        .unwrap();

        assert!(!result.is_empty());
        let has_added = result.iter().any(|l| l.diff_type == DIFF_ADDED);
        let has_removed = result.iter().any(|l| l.diff_type == DIFF_REMOVED);
        assert!(has_added || has_removed);
    }

    #[tokio::test]
    async fn test_compare_files_nonexistent() {
        let result = compare_files(
            "/nonexistent/a.txt".to_string(),
            "/nonexistent/b.txt".to_string(),
        )
        .await;

        assert!(result.is_err());
    }

    #[test]
    fn test_extract_name() {
        assert_eq!(extract_name("dir/subdir/file.txt"), "file.txt");
        assert_eq!(extract_name("file.txt"), "file.txt");
        assert_eq!(extract_name("a/b/c"), "c");
    }

    #[test]
    fn test_file_sha256_consistency() {
        let tmp = TempDir::new().unwrap();
        let path = tmp.path().join("test.bin");
        fs::write(&path, "deterministic content").unwrap();

        let hash1 = file_sha256(&path).unwrap();
        let hash2 = file_sha256(&path).unwrap();
        assert_eq!(hash1, hash2);
    }
}
