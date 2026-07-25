use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::Path;
use tokio::sync::RwLock;

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/// 计数器占位符
const COUNTER_PLACEHOLDER: &str = "[C]";

/// 原始文件名占位符（不含扩展名）
const NAME_PLACEHOLDER: &str = "[N]";

// ---------------------------------------------------------------------------
// 数据结构
// ---------------------------------------------------------------------------

/// 重命名模式参数（前端传入）
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenamePattern {
    /// 搜索字符串（应用于文件名的查找部分）
    pub search: String,
    /// 替换字符串（支持 [C] 计数器、[N] 原名占位符）
    pub replace: String,
    /// 搜索是否使用正则表达式
    pub use_regex: bool,
    /// 搜索是否区分大小写
    pub case_sensitive: bool,
    /// 计数器起始值
    pub counter_start: u32,
    /// 计数器步长
    pub counter_step: u32,
    /// 计数器位数（零填充宽度）
    pub counter_digits: u32,
    /// 扩展名处理方式："keep" | "remove" | 自定义扩展名
    pub extension_handling: String,
}

/// 重命名预览结果
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenamePreview {
    /// 原始文件名
    pub original_name: String,
    /// 计算得出的新文件名
    pub new_name: String,
    /// 是否存在命名冲突
    pub has_conflict: bool,
}

/// 重命名执行参数（单条）
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenamePair {
    /// 原始文件完整路径
    pub old_path: String,
    /// 目标新文件名（仅文件名，非完整路径）
    pub new_name: String,
}

/// 重命名执行结果（单条）
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameResult {
    /// 原始文件完整路径
    pub old_path: String,
    /// 目标新文件名
    pub new_name: String,
    /// 是否成功
    pub success: bool,
    /// 失败时的错误信息
    pub error: Option<String>,
}

/// 撤销日志存储（保存最近一次批量重命名的逆操作）
pub struct RenameUndoStore {
    last_log: RwLock<Option<Vec<RenamePair>>>,
}

impl RenameUndoStore {
    pub fn new() -> Self {
        Self {
            last_log: RwLock::new(None),
        }
    }
}

// ---------------------------------------------------------------------------
// 纯函数：文件名分割
// ---------------------------------------------------------------------------

/// 将文件名分割为主干名和扩展名
fn split_name_ext(filename: &str) -> (String, String) {
    let p = Path::new(filename);
    let stem = p
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let ext = p
        .extension()
        .map(|e| e.to_string_lossy().to_string())
        .unwrap_or_default();
    (stem, ext)
}

// ---------------------------------------------------------------------------
// 纯函数：大小写不敏感的字符串替换
// ---------------------------------------------------------------------------

/// 大小写不敏感地替换 haystack 中所有 needle 出现为 replacement
fn case_insensitive_replace(haystack: &str, needle: &str, replacement: &str) -> String {
    if needle.is_empty() {
        return haystack.to_string();
    }
    let lower_haystack = haystack.to_lowercase();
    let lower_needle = needle.to_lowercase();
    let mut result = String::with_capacity(haystack.len());
    let mut start = 0;
    while let Some(pos) = lower_haystack[start..].find(&lower_needle) {
        result.push_str(&haystack[start..start + pos]);
        result.push_str(replacement);
        start += pos + needle.len();
    }
    result.push_str(&haystack[start..]);
    result
}

// ---------------------------------------------------------------------------
// 纯函数：计算新文件名
// ---------------------------------------------------------------------------

/// 根据重命名模式和计数器值，计算单个文件的新名称
///
/// 逻辑流程：
/// 1. 分割原始文件名为主干和扩展名
/// 2. 若 search 非空 → 在主干中执行查找替换，然后展开 [C]
/// 3. 若 search 为空且 replace 非空 → 用 replace 作为模板，展开 [N] 和 [C]
/// 4. 否则保持原名
/// 5. 根据 extension_handling 处理扩展名
fn compute_new_name(
    original_name: &str,
    pattern: &RenamePattern,
    counter_value: u32,
) -> Result<String, String> {
    let (stem, ext) = split_name_ext(original_name);

    let counter_str = format!(
        "{:0>width$}",
        counter_value,
        width = pattern.counter_digits.max(1) as usize
    );

    let new_stem = if !pattern.search.is_empty() {
        // 查找替换模式
        let replaced = if pattern.use_regex {
            let mut builder = regex::RegexBuilder::new(&pattern.search);
            builder.case_insensitive(!pattern.case_sensitive);
            let re = builder
                .build()
                .map_err(|e| format!("无效正则表达式: {}", e))?;
            re.replace_all(&stem, pattern.replace.as_str()).to_string()
        } else if pattern.case_sensitive {
            stem.replace(&pattern.search, &pattern.replace)
        } else {
            case_insensitive_replace(&stem, &pattern.search, &pattern.replace)
        };
        // 展开计数器和原名占位符
        replaced
            .replace(COUNTER_PLACEHOLDER, &counter_str)
            .replace(NAME_PLACEHOLDER, &stem)
    } else if !pattern.replace.is_empty() {
        // 模板模式：replace 作为完整名称模板
        pattern
            .replace
            .replace(NAME_PLACEHOLDER, &stem)
            .replace(COUNTER_PLACEHOLDER, &counter_str)
    } else {
        stem
    };

    // 组装扩展名
    let new_name = match pattern.extension_handling.as_str() {
        "remove" => new_stem,
        "keep" | "" => {
            if ext.is_empty() {
                new_stem
            } else {
                format!("{}.{}", new_stem, ext)
            }
        }
        custom_ext => {
            let trimmed = custom_ext.trim_start_matches('.');
            if trimmed.is_empty() {
                new_stem
            } else {
                format!("{}.{}", new_stem, trimmed)
            }
        }
    };

    Ok(new_name)
}

// ---------------------------------------------------------------------------
// Tauri Commands
// ---------------------------------------------------------------------------

/// 预览批量重命名结果（不执行实际文件操作）
///
/// 返回每个文件的原始名与预计新名，以及冲突检测结果。
/// 冲突条件：批次内重复新名称 或 目标名称已存在于目录中（且非自身）。
#[tauri::command]
pub async fn preview_rename(
    files: Vec<String>,
    pattern: RenamePattern,
) -> Result<Vec<RenamePreview>, String> {
    let mut previews = Vec::with_capacity(files.len());
    let mut seen_names: HashSet<String> = HashSet::new();

    for (i, file_path) in files.iter().enumerate() {
        let original_name = Path::new(file_path)
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();

        let counter_value = pattern
            .counter_start
            .saturating_add((i as u32).saturating_mul(pattern.counter_step));
        let new_name = compute_new_name(&original_name, &pattern, counter_value)?;

        let lower_new = new_name.to_lowercase();
        let parent = Path::new(file_path)
            .parent()
            .unwrap_or_else(|| Path::new(""));
        let target_path = parent.join(&new_name);

        // 冲突：批次内重复 或 目标路径已存在（排除自身重命名为相同名字的情况）
        let has_conflict =
            seen_names.contains(&lower_new) || (target_path.exists() && new_name != original_name);

        seen_names.insert(lower_new);

        previews.push(RenamePreview {
            original_name,
            new_name,
            has_conflict,
        });
    }

    Ok(previews)
}

/// 执行批量重命名，同时记录撤销日志
#[tauri::command]
pub async fn execute_rename(
    renames: Vec<RenamePair>,
    undo_store: tauri::State<'_, RenameUndoStore>,
) -> Result<Vec<RenameResult>, String> {
    let mut results = Vec::with_capacity(renames.len());
    let mut undo_pairs: Vec<RenamePair> = Vec::new();

    for pair in &renames {
        let old_path = Path::new(&pair.old_path);
        let parent = old_path.parent().unwrap_or_else(|| Path::new(""));
        let new_path = parent.join(&pair.new_name);

        match std::fs::rename(old_path, &new_path) {
            Ok(()) => {
                // 构建逆向操作对（用于撤销）
                undo_pairs.push(RenamePair {
                    old_path: new_path.to_string_lossy().to_string(),
                    new_name: old_path
                        .file_name()
                        .map(|n| n.to_string_lossy().to_string())
                        .unwrap_or_default(),
                });
                results.push(RenameResult {
                    old_path: pair.old_path.clone(),
                    new_name: pair.new_name.clone(),
                    success: true,
                    error: None,
                });
            }
            Err(e) => {
                results.push(RenameResult {
                    old_path: pair.old_path.clone(),
                    new_name: pair.new_name.clone(),
                    success: false,
                    error: Some(format!("重命名失败: {}", e)),
                });
            }
        }
    }

    if !undo_pairs.is_empty() {
        *undo_store.last_log.write().await = Some(undo_pairs);
    }

    Ok(results)
}

/// 撤销最近一次批量重命名操作
#[tauri::command]
pub async fn undo_last_rename(
    undo_store: tauri::State<'_, RenameUndoStore>,
) -> Result<Vec<RenameResult>, String> {
    let log = undo_store
        .last_log
        .write()
        .await
        .take()
        .ok_or_else(|| "没有可撤销的重命名操作".to_string())?;

    let mut results = Vec::with_capacity(log.len());

    // 逆序撤销，避免依赖链问题
    for pair in log.iter().rev() {
        let old_path = Path::new(&pair.old_path);
        let parent = old_path.parent().unwrap_or_else(|| Path::new(""));
        let new_path = parent.join(&pair.new_name);

        match std::fs::rename(old_path, &new_path) {
            Ok(()) => {
                results.push(RenameResult {
                    old_path: pair.old_path.clone(),
                    new_name: pair.new_name.clone(),
                    success: true,
                    error: None,
                });
            }
            Err(e) => {
                results.push(RenameResult {
                    old_path: pair.old_path.clone(),
                    new_name: pair.new_name.clone(),
                    success: false,
                    error: Some(format!("撤销失败: {}", e)),
                });
            }
        }
    }

    Ok(results)
}

// ---------------------------------------------------------------------------
// 单元测试
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    // ----- split_name_ext -----

    #[test]
    fn test_split_name_ext_normal() {
        let (stem, ext) = split_name_ext("photo.jpg");
        assert_eq!(stem, "photo");
        assert_eq!(ext, "jpg");
    }

    #[test]
    fn test_split_name_ext_no_ext() {
        let (stem, ext) = split_name_ext("Makefile");
        assert_eq!(stem, "Makefile");
        assert_eq!(ext, "");
    }

    #[test]
    fn test_split_name_ext_dotfile() {
        let (stem, ext) = split_name_ext(".gitignore");
        assert_eq!(stem, ".gitignore");
        assert_eq!(ext, "");
    }

    #[test]
    fn test_split_name_ext_multiple_dots() {
        let (stem, ext) = split_name_ext("archive.tar.gz");
        assert_eq!(stem, "archive.tar");
        assert_eq!(ext, "gz");
    }

    // ----- case_insensitive_replace -----

    #[test]
    fn test_ci_replace_basic() {
        let result = case_insensitive_replace("Hello World", "hello", "Hi");
        assert_eq!(result, "Hi World");
    }

    #[test]
    fn test_ci_replace_multiple() {
        let result = case_insensitive_replace("foo FOO Foo", "foo", "bar");
        assert_eq!(result, "bar bar bar");
    }

    #[test]
    fn test_ci_replace_empty_needle() {
        let result = case_insensitive_replace("abc", "", "x");
        assert_eq!(result, "abc");
    }

    #[test]
    fn test_ci_replace_no_match() {
        let result = case_insensitive_replace("abc", "xyz", "123");
        assert_eq!(result, "abc");
    }

    // ----- compute_new_name -----

    fn make_pattern(search: &str, replace: &str) -> RenamePattern {
        RenamePattern {
            search: search.to_string(),
            replace: replace.to_string(),
            use_regex: false,
            case_sensitive: true,
            counter_start: 1,
            counter_step: 1,
            counter_digits: 3,
            extension_handling: "keep".to_string(),
        }
    }

    #[test]
    fn test_compute_search_replace() {
        let p = make_pattern("photo", "vacation");
        let result = compute_new_name("photo_001.jpg", &p, 1).unwrap();
        assert_eq!(result, "vacation_001.jpg");
    }

    #[test]
    fn test_compute_counter_placeholder() {
        let p = make_pattern("photo", "trip-[C]");
        let result = compute_new_name("photo.jpg", &p, 5).unwrap();
        assert_eq!(result, "trip-005.jpg");
    }

    #[test]
    fn test_compute_template_mode() {
        let p = RenamePattern {
            search: String::new(),
            replace: "[N]-[C]".to_string(),
            use_regex: false,
            case_sensitive: true,
            counter_start: 1,
            counter_step: 1,
            counter_digits: 3,
            extension_handling: "keep".to_string(),
        };
        let result = compute_new_name("holiday.png", &p, 1).unwrap();
        assert_eq!(result, "holiday-001.png");
    }

    #[test]
    fn test_compute_no_change() {
        let p = RenamePattern {
            search: String::new(),
            replace: String::new(),
            use_regex: false,
            case_sensitive: true,
            counter_start: 1,
            counter_step: 1,
            counter_digits: 3,
            extension_handling: "keep".to_string(),
        };
        let result = compute_new_name("file.txt", &p, 1).unwrap();
        assert_eq!(result, "file.txt");
    }

    #[test]
    fn test_compute_extension_remove() {
        let mut p = make_pattern("", "backup-[C]");
        p.extension_handling = "remove".to_string();
        let result = compute_new_name("data.csv", &p, 10).unwrap();
        assert_eq!(result, "backup-010");
    }

    #[test]
    fn test_compute_extension_custom() {
        let mut p = make_pattern("", "[N]");
        p.extension_handling = "png".to_string();
        let result = compute_new_name("image.jpg", &p, 1).unwrap();
        assert_eq!(result, "image.png");
    }

    #[test]
    fn test_compute_regex_replace() {
        let p = RenamePattern {
            search: r"(\d+)".to_string(),
            replace: "[C]".to_string(),
            use_regex: true,
            case_sensitive: true,
            counter_start: 100,
            counter_step: 10,
            counter_digits: 4,
            extension_handling: "keep".to_string(),
        };
        let result = compute_new_name("img_001.jpg", &p, 100).unwrap();
        assert_eq!(result, "img_0100.jpg");
    }

    #[test]
    fn test_compute_case_insensitive_search() {
        let mut p = make_pattern("PHOTO", "pic");
        p.case_sensitive = false;
        let result = compute_new_name("photo_001.jpg", &p, 1).unwrap();
        assert_eq!(result, "pic_001.jpg");
    }

    #[test]
    fn test_compute_counter_padding() {
        let p = RenamePattern {
            search: String::new(),
            replace: "[C]".to_string(),
            use_regex: false,
            case_sensitive: true,
            counter_start: 1,
            counter_step: 1,
            counter_digits: 5,
            extension_handling: "keep".to_string(),
        };
        let result = compute_new_name("file.txt", &p, 42).unwrap();
        assert_eq!(result, "00042.txt");
    }

    // ----- 集成：preview 逻辑 -----

    #[test]
    fn test_conflict_detection_duplicate_names() {
        // 两个不同文件经过重命名后得到相同名称
        let p = RenamePattern {
            search: String::new(),
            replace: "same_name".to_string(),
            use_regex: false,
            case_sensitive: true,
            counter_start: 1,
            counter_step: 1,
            counter_digits: 1,
            extension_handling: "keep".to_string(),
        };
        let files = vec!["a.txt".to_string(), "b.txt".to_string()];

        let mut seen: HashSet<String> = HashSet::new();
        let mut has_dup = false;
        for file_path in &files {
            let name = Path::new(file_path)
                .file_name()
                .unwrap()
                .to_string_lossy()
                .to_string();
            let new_name = compute_new_name(&name, &p, 1).unwrap();
            if seen.contains(&new_name.to_lowercase()) {
                has_dup = true;
            }
            seen.insert(new_name.to_lowercase());
        }
        assert!(has_dup, "应检测到重复命名冲突");
    }

    // ----- 文件系统级别测试 -----

    #[test]
    fn test_rename_and_undo_on_disk() {
        let tmp = tempfile::TempDir::new().unwrap();
        let file_a = tmp.path().join("old_name.txt");
        std::fs::write(&file_a, "content").unwrap();

        // 执行重命名
        let new_name = "new_name.txt".to_string();
        let new_path = tmp.path().join(&new_name);

        std::fs::rename(&file_a, &new_path).unwrap();
        assert!(new_path.exists());
        assert!(!file_a.exists());

        // 撤销
        std::fs::rename(&new_path, &file_a).unwrap();
        assert!(file_a.exists());
        assert!(!new_path.exists());
    }
}
