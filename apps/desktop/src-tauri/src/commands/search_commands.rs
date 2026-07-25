use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::BufRead;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::UNIX_EPOCH;
use tauri::{AppHandle, Emitter};
use tokio::sync::RwLock;
use walkdir::WalkDir;

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/// 内容搜索时跳过大于此阈值的文件（100MB）
const MAX_CONTENT_SEARCH_SIZE: u64 = 100 * 1024 * 1024;

// ---------------------------------------------------------------------------
// 数据结构
// ---------------------------------------------------------------------------

/// 搜索选项，由前端传入
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchOptions {
    /// 是否递归搜索子目录
    pub recursive: bool,
    /// 是否区分大小写
    pub case_sensitive: bool,
    /// 是否将 pattern 视为正则表达式
    pub use_regex: bool,
    /// 是否进行文件内容搜索
    pub content_search: bool,
}

/// 搜索进度事件载荷
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchProgress {
    /// 本次搜索的唯一标识
    pub search_id: String,
    /// 搜索结果条目（批量推送）
    pub results: Vec<SearchResult>,
    /// 已扫描的条目数
    pub scanned_count: u64,
    /// 搜索是否已完成
    pub finished: bool,
}

/// 单条搜索结果
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    /// 完整路径
    pub path: String,
    /// 文件/目录名
    pub name: String,
    /// 文件大小（字节）
    pub size: u64,
    /// 修改时间戳（毫秒）
    pub mtime: u64,
    /// 是否为目录
    pub is_directory: bool,
    /// 内容搜索时匹配的行文本
    pub match_line: Option<String>,
}

/// 搜索取消注册表：每个搜索 ID 关联一个 AtomicBool 标志位
pub struct SearchCancelRegistry {
    flags: RwLock<HashMap<String, Arc<AtomicBool>>>,
}

impl SearchCancelRegistry {
    pub fn new() -> Self {
        Self {
            flags: RwLock::new(HashMap::new()),
        }
    }

    /// 注册新搜索，返回 (search_id, cancel_flag)
    async fn register(&self, search_id: &str) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        self.flags
            .write()
            .await
            .insert(search_id.to_string(), flag.clone());
        flag
    }

    /// 设置取消标志
    async fn cancel(&self, search_id: &str) -> bool {
        if let Some(flag) = self.flags.read().await.get(search_id) {
            flag.store(true, Ordering::Relaxed);
            return true;
        }
        false
    }

    /// 移除已完成的搜索
    async fn remove(&self, search_id: &str) {
        self.flags.write().await.remove(search_id);
    }
}

// ---------------------------------------------------------------------------
// 辅助：模式匹配器构建
// ---------------------------------------------------------------------------

type NameMatcher = Box<dyn Fn(&str) -> bool + Send + Sync>;

/// 根据选项构建文件名匹配函数
fn build_name_matcher(
    pattern: &str,
    use_regex: bool,
    case_sensitive: bool,
) -> Result<NameMatcher, String> {
    if use_regex {
        let mut builder = regex::RegexBuilder::new(pattern);
        builder.case_insensitive(!case_sensitive);
        let re = builder.build().map_err(|e| format!("无效正则: {}", e))?;
        Ok(Box::new(move |name: &str| re.is_match(name)))
    } else {
        // 通配符模式：使用 glob::Pattern
        let pat_str = if case_sensitive {
            pattern.to_string()
        } else {
            pattern.to_lowercase()
        };
        let glob_pat = glob::Pattern::new(&pat_str).map_err(|e| format!("无效通配符: {}", e))?;
        let ci = !case_sensitive;
        Ok(Box::new(move |name: &str| {
            let target = if ci {
                name.to_lowercase()
            } else {
                name.to_string()
            };
            glob_pat.matches(&target)
        }))
    }
}

/// 内容搜索：在文件中查找匹配行，返回第一个匹配行
fn search_file_content(
    path: &Path,
    pattern: &str,
    use_regex: bool,
    case_sensitive: bool,
) -> Option<String> {
    // 跳过过大的文件
    if let Ok(meta) = std::fs::metadata(path) {
        if meta.len() > MAX_CONTENT_SEARCH_SIZE {
            return None;
        }
    }

    let file = std::fs::File::open(path).ok()?;
    let reader = std::io::BufReader::new(file);

    if use_regex {
        let mut builder = regex::RegexBuilder::new(pattern);
        builder.case_insensitive(!case_sensitive);
        let re = builder.build().ok()?;
        for line_result in reader.lines() {
            let line = match line_result {
                Ok(l) => l,
                Err(_) => return None, // 非 UTF-8 文件，中止
            };
            if re.is_match(&line) {
                return Some(line);
            }
        }
    } else {
        let needle = if case_sensitive {
            pattern.to_string()
        } else {
            pattern.to_lowercase()
        };
        for line_result in reader.lines() {
            let line = match line_result {
                Ok(l) => l,
                Err(_) => return None,
            };
            let haystack = if case_sensitive {
                line.clone()
            } else {
                line.to_lowercase()
            };
            if haystack.contains(&needle) {
                return Some(line);
            }
        }
    }

    None
}

// ---------------------------------------------------------------------------
// Tauri Commands
// ---------------------------------------------------------------------------

/// 执行文件搜索，通过事件流式推送结果
///
/// 前端通过 `listen("search-progress", ...)` 接收实时搜索结果，
/// 搜索结束后会发送一个 `finished: true` 的事件。
#[tauri::command]
pub async fn search_files(
    app: AppHandle,
    root: String,
    pattern: String,
    options: SearchOptions,
    cancel_registry: tauri::State<'_, SearchCancelRegistry>,
) -> Result<String, String> {
    let search_id = uuid::Uuid::new_v4().to_string();
    let cancel_flag = cancel_registry.register(&search_id).await;
    let sid = search_id.clone();

    // 构建文件名匹配器
    let name_matcher = build_name_matcher(&pattern, options.use_regex, options.case_sensitive)?;

    // 在阻塞线程中执行 walkdir（walkdir 是同步 API）
    let root_clone = root.clone();
    let pattern_clone = pattern.clone();
    let opts = options.clone();

    tokio::task::spawn_blocking(move || {
        let max_depth = if opts.recursive { usize::MAX } else { 1 };
        let walker = WalkDir::new(&root_clone)
            .max_depth(max_depth)
            .follow_links(false);

        let mut scanned: u64 = 0;
        let mut batch: Vec<SearchResult> = Vec::new();
        const BATCH_SIZE: usize = 50;

        for entry_result in walker {
            // 检查取消标志
            if cancel_flag.load(Ordering::Relaxed) {
                break;
            }

            let entry = match entry_result {
                Ok(e) => e,
                Err(_) => continue,
            };

            scanned += 1;

            // 跳过根目录本身
            if entry.path() == Path::new(&root_clone) {
                continue;
            }

            let file_name = entry.file_name().to_string_lossy().to_string();
            let is_dir = entry.file_type().is_dir();

            // 文件名匹配
            let name_matched = name_matcher(&file_name);

            if !name_matched {
                continue;
            }

            let metadata = entry.metadata();
            let (size, mtime) = match &metadata {
                Ok(meta) => {
                    let sz = if is_dir { 0 } else { meta.len() };
                    let mt = meta
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                        .map(|d| d.as_millis() as u64)
                        .unwrap_or(0);
                    (sz, mt)
                }
                Err(_) => (0u64, 0u64),
            };

            // 内容搜索（仅对普通文件）
            let match_line = if opts.content_search && !is_dir {
                search_file_content(
                    entry.path(),
                    &pattern_clone,
                    opts.use_regex,
                    opts.case_sensitive,
                )
            } else {
                None
            };

            // 内容搜索模式下，文件名匹配但内容不匹配则跳过
            if opts.content_search && !is_dir && match_line.is_none() {
                continue;
            }

            batch.push(SearchResult {
                path: entry.path().to_string_lossy().to_string(),
                name: file_name,
                size,
                mtime,
                is_directory: is_dir,
                match_line,
            });

            // 批量发送结果以减少 IPC 开销
            if batch.len() >= BATCH_SIZE {
                let _ = app.emit(
                    "search-progress",
                    SearchProgress {
                        search_id: sid.clone(),
                        results: std::mem::take(&mut batch),
                        scanned_count: scanned,
                        finished: false,
                    },
                );
            }
        }

        // 发送剩余结果 + 完成信号
        let _ = app.emit(
            "search-progress",
            SearchProgress {
                search_id: sid.clone(),
                results: batch,
                scanned_count: scanned,
                finished: true,
            },
        );
    })
    .await
    .map_err(|e| format!("搜索任务异常: {}", e))?;

    cancel_registry.remove(&search_id).await;
    Ok(search_id)
}

/// 取消正在进行的搜索
#[tauri::command]
pub async fn cancel_search(
    search_id: String,
    cancel_registry: tauri::State<'_, SearchCancelRegistry>,
) -> Result<(), String> {
    if cancel_registry.cancel(&search_id).await {
        Ok(())
    } else {
        Err(format!("搜索 {} 不存在或已完成", search_id))
    }
}

// ---------------------------------------------------------------------------
// 测试
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn test_build_name_matcher_glob_case_insensitive() {
        let matcher = build_name_matcher("*.txt", false, false).unwrap();
        assert!(matcher("README.TXT"));
        assert!(matcher("readme.txt"));
        assert!(!matcher("readme.md"));
    }

    #[test]
    fn test_build_name_matcher_glob_case_sensitive() {
        let matcher = build_name_matcher("*.txt", false, true).unwrap();
        assert!(matcher("readme.txt"));
        assert!(!matcher("README.TXT"));
    }

    #[test]
    fn test_build_name_matcher_regex() {
        let matcher = build_name_matcher(r"^test_\d+\.rs$", true, true).unwrap();
        assert!(matcher("test_001.rs"));
        assert!(!matcher("test_abc.rs"));
    }

    #[test]
    fn test_build_name_matcher_regex_case_insensitive() {
        let matcher = build_name_matcher(r"readme", true, false).unwrap();
        assert!(matcher("README"));
        assert!(matcher("readme"));
        assert!(matcher("Readme"));
    }

    #[test]
    fn test_search_file_content_plain() {
        let tmp = TempDir::new().unwrap();
        let file = tmp.path().join("test.txt");
        std::fs::write(&file, "first line\nhello world\nthird line\n").unwrap();

        let result = search_file_content(&file, "hello", false, false);
        assert_eq!(result, Some("hello world".to_string()));
    }

    #[test]
    fn test_search_file_content_case_insensitive() {
        let tmp = TempDir::new().unwrap();
        let file = tmp.path().join("test.txt");
        std::fs::write(&file, "Hello World\n").unwrap();

        let result = search_file_content(&file, "hello", false, false);
        assert_eq!(result, Some("Hello World".to_string()));

        // case_sensitive 下不匹配
        let result_cs = search_file_content(&file, "hello", false, true);
        assert!(result_cs.is_none());
    }

    #[test]
    fn test_search_file_content_regex() {
        let tmp = TempDir::new().unwrap();
        let file = tmp.path().join("test.txt");
        std::fs::write(&file, "error code: 404\ninfo: ok\n").unwrap();

        let result = search_file_content(&file, r"code:\s*\d+", true, true);
        assert_eq!(result, Some("error code: 404".to_string()));
    }

    #[test]
    fn test_search_file_content_no_match() {
        let tmp = TempDir::new().unwrap();
        let file = tmp.path().join("test.txt");
        std::fs::write(&file, "nothing here\n").unwrap();

        let result = search_file_content(&file, "missing", false, false);
        assert!(result.is_none());
    }
}
