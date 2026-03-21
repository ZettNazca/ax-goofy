use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use serde::{Deserialize, Serialize};
use std::fs::File;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/// 识别为归档文件的扩展名集合（格式检测参见 detect_format）
#[allow(dead_code)]
const ARCHIVE_EXTENSIONS: &[&str] = &[".zip", ".tar.gz", ".tgz", ".tar"];

// ---------------------------------------------------------------------------
// 数据结构
// ---------------------------------------------------------------------------

/// 归档内条目信息，与前端 ArchiveEntry 类型对应
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveEntry {
    /// 条目文件名（不含路径前缀）
    pub name: String,
    /// 归档内完整路径
    pub path: String,
    /// 解压后大小
    pub size: u64,
    /// 压缩后大小（ZIP 格式有效，TAR 格式等于 size）
    pub compressed_size: u64,
    /// 是否为目录
    pub is_directory: bool,
    /// 修改时间戳（毫秒），某些格式可能无时间信息
    pub mtime: Option<f64>,
}

/// 归档格式枚举
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ArchiveFormat {
    Zip,
    TarGz,
    Tar,
}

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------

/// 根据文件扩展名判断归档格式
fn detect_format(path: &Path) -> Result<ArchiveFormat, String> {
    let name = path
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();

    if name.ends_with(".tar.gz") || name.ends_with(".tgz") {
        Ok(ArchiveFormat::TarGz)
    } else if name.ends_with(".tar") {
        Ok(ArchiveFormat::Tar)
    } else if name.ends_with(".zip") {
        Ok(ArchiveFormat::Zip)
    } else {
        Err(format!("不支持的归档格式: {}", name))
    }
}

/// 从归档内完整路径中提取最后一级名称
fn entry_display_name(full_path: &str) -> String {
    let trimmed = full_path.trim_end_matches('/');
    trimmed
        .rsplit('/')
        .next()
        .unwrap_or(trimmed)
        .to_string()
}

/// 判断给定条目是否属于指定内部子目录（仅一级子条目）
fn is_direct_child(entry_path: &str, inner_dir: &str) -> bool {
    let normalized = entry_path.trim_end_matches('/');
    let prefix = if inner_dir.is_empty() {
        String::new()
    } else {
        let mut p = inner_dir.trim_end_matches('/').to_string();
        p.push('/');
        p
    };

    if !normalized.starts_with(&prefix) {
        return false;
    }

    let relative = &normalized[prefix.len()..];
    !relative.is_empty() && !relative.contains('/')
}

// ---------------------------------------------------------------------------
// ZIP 操作
// ---------------------------------------------------------------------------

/// 列出 ZIP 归档指定子目录的内容
fn list_zip(archive_path: &Path, inner_dir: &str) -> Result<Vec<ArchiveEntry>, String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("无法打开归档 {}: {}", archive_path.display(), e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("解析 ZIP 失败: {}", e))?;

    let mut entries = Vec::new();
    let mut seen_dirs: std::collections::HashSet<String> = std::collections::HashSet::new();

    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| format!("读取 ZIP 条目失败: {}", e))?;
        let raw_name = entry.name().to_string();

        // 收集直接子条目
        if is_direct_child(&raw_name, inner_dir) {
            let is_dir = entry.is_dir();
            let display = entry_display_name(&raw_name);

            entries.push(ArchiveEntry {
                name: display,
                path: raw_name.trim_end_matches('/').to_string(),
                size: entry.size(),
                compressed_size: entry.compressed_size(),
                is_directory: is_dir,
                mtime: entry.last_modified().and_then(|dt| {
                    let date = NaiveDate::from_ymd_opt(
                        dt.year() as i32,
                        dt.month() as u32,
                        dt.day() as u32,
                    )?;
                    let time = NaiveTime::from_hms_opt(
                        dt.hour() as u32,
                        dt.minute() as u32,
                        dt.second() as u32,
                    )?;
                    let naive = NaiveDateTime::new(date, time);
                    Some(naive.and_utc().timestamp_millis() as f64)
                }),
            });
            continue;
        }

        // 对于深层条目，推断出中间目录
        let prefix = if inner_dir.is_empty() {
            String::new()
        } else {
            format!("{}/", inner_dir.trim_end_matches('/'))
        };

        if raw_name.starts_with(&prefix) {
            let relative = &raw_name[prefix.len()..];
            if let Some(slash_pos) = relative.find('/') {
                let dir_name = &relative[..slash_pos];
                let dir_path = format!("{}{}", prefix, dir_name);
                if !dir_name.is_empty() && seen_dirs.insert(dir_path.clone()) {
                    entries.push(ArchiveEntry {
                        name: dir_name.to_string(),
                        path: dir_path,
                        size: 0,
                        compressed_size: 0,
                        is_directory: true,
                        mtime: None,
                    });
                }
            }
        }
    }

    entries.sort_by(|a, b| b.is_directory.cmp(&a.is_directory).then(a.name.cmp(&b.name)));
    Ok(entries)
}

/// 从 ZIP 归档提取条目到目标目录
fn extract_zip(
    archive_path: &Path,
    dest: &Path,
    entries: &Option<Vec<String>>,
) -> Result<(), String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("无法打开归档: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("解析 ZIP 失败: {}", e))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("读取 ZIP 条目失败: {}", e))?;
        let name = entry.name().to_string();

        // 如果指定了条目列表则只提取匹配项
        if let Some(ref selected) = entries {
            let trimmed = name.trim_end_matches('/');
            let matches = selected.iter().any(|s| {
                trimmed == s.trim_end_matches('/')
                    || trimmed.starts_with(&format!("{}/", s.trim_end_matches('/')))
            });
            if !matches {
                continue;
            }
        }

        let out_path = dest.join(&name);

        if entry.is_dir() {
            std::fs::create_dir_all(&out_path)
                .map_err(|e| format!("创建目录失败 {}: {}", out_path.display(), e))?;
        } else {
            if let Some(parent) = out_path.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|e| format!("创建父目录失败: {}", e))?;
            }
            let mut out_file = File::create(&out_path)
                .map_err(|e| format!("创建文件失败 {}: {}", out_path.display(), e))?;
            std::io::copy(&mut entry, &mut out_file)
                .map_err(|e| format!("写入文件失败: {}", e))?;
        }
    }

    Ok(())
}

/// 创建 ZIP 归档
fn create_zip(sources: &[String], archive_path: &Path) -> Result<(), String> {
    let file = File::create(archive_path)
        .map_err(|e| format!("创建归档文件失败: {}", e))?;
    let mut zip_writer = zip::ZipWriter::new(file);

    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .unix_permissions(0o755);

    for source in sources {
        let src_path = PathBuf::from(source);
        if src_path.is_dir() {
            add_dir_to_zip(&mut zip_writer, &src_path, &src_path, options)?;
        } else {
            add_file_to_zip(&mut zip_writer, &src_path, &src_path, options)?;
        }
    }

    zip_writer
        .finish()
        .map_err(|e| format!("完成 ZIP 写入失败: {}", e))?;
    Ok(())
}

/// 递归将目录添加到 ZIP
fn add_dir_to_zip<W: Write + std::io::Seek>(
    zip_writer: &mut zip::ZipWriter<W>,
    base: &Path,
    dir: &Path,
    options: zip::write::SimpleFileOptions,
) -> Result<(), String> {
    for entry in WalkDir::new(dir).min_depth(1) {
        let entry = entry.map_err(|e| format!("遍历目录失败: {}", e))?;
        let path = entry.path();
        let relative = path
            .strip_prefix(base.parent().unwrap_or(base))
            .map_err(|e| format!("计算相对路径失败: {}", e))?;
        let archive_name = relative.to_string_lossy().replace('\\', "/");

        if path.is_dir() {
            zip_writer
                .add_directory(format!("{}/", archive_name), options)
                .map_err(|e| format!("添加目录失败: {}", e))?;
        } else {
            add_file_to_zip_with_name(zip_writer, path, &archive_name, options)?;
        }
    }
    Ok(())
}

/// 将单个文件添加到 ZIP（使用文件自身名称作为归档名）
fn add_file_to_zip<W: Write + std::io::Seek>(
    zip_writer: &mut zip::ZipWriter<W>,
    _base: &Path,
    file: &Path,
    options: zip::write::SimpleFileOptions,
) -> Result<(), String> {
    let name = file
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .to_string();
    add_file_to_zip_with_name(zip_writer, file, &name, options)
}

/// 将单个文件以指定名称添加到 ZIP
fn add_file_to_zip_with_name<W: Write + std::io::Seek>(
    zip_writer: &mut zip::ZipWriter<W>,
    file: &Path,
    archive_name: &str,
    options: zip::write::SimpleFileOptions,
) -> Result<(), String> {
    zip_writer
        .start_file(archive_name, options)
        .map_err(|e| format!("开始文件写入失败: {}", e))?;

    let mut f = File::open(file)
        .map_err(|e| format!("无法读取 {}: {}", file.display(), e))?;
    let mut buf = Vec::new();
    f.read_to_end(&mut buf)
        .map_err(|e| format!("读取文件失败: {}", e))?;
    zip_writer
        .write_all(&buf)
        .map_err(|e| format!("写入 ZIP 失败: {}", e))?;
    Ok(())
}

// ---------------------------------------------------------------------------
// TAR / TAR.GZ 操作
// ---------------------------------------------------------------------------

/// 列出 TAR 归档指定子目录的内容（支持 .tar 和 .tar.gz/.tgz）
fn list_tar(archive_path: &Path, inner_dir: &str) -> Result<Vec<ArchiveEntry>, String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("无法打开归档 {}: {}", archive_path.display(), e))?;

    let format = detect_format(archive_path)?;
    let reader: Box<dyn Read> = match format {
        ArchiveFormat::TarGz => Box::new(GzDecoder::new(file)),
        ArchiveFormat::Tar => Box::new(file),
        _ => return Err("非 TAR 格式".to_string()),
    };

    let mut archive = tar::Archive::new(reader);
    let tar_entries = archive
        .entries()
        .map_err(|e| format!("读取 TAR 条目失败: {}", e))?;

    let mut entries = Vec::new();
    let mut seen_dirs: std::collections::HashSet<String> = std::collections::HashSet::new();

    for tar_entry in tar_entries {
        let tar_entry = tar_entry.map_err(|e| format!("TAR 条目错误: {}", e))?;
        let raw_path = tar_entry
            .path()
            .map_err(|e| format!("TAR 路径错误: {}", e))?
            .to_string_lossy()
            .to_string();
        // 去除 ./ 前缀
        let clean_path = raw_path
            .strip_prefix("./")
            .unwrap_or(&raw_path)
            .to_string();

        if clean_path.is_empty() {
            continue;
        }

        let is_dir = tar_entry.header().entry_type().is_dir();
        let size = tar_entry.header().size().unwrap_or(0);
        let mtime_secs = tar_entry.header().mtime().unwrap_or(0);
        let mtime = if mtime_secs > 0 {
            Some((mtime_secs * 1000) as f64)
        } else {
            None
        };

        if is_direct_child(&clean_path, inner_dir) {
            entries.push(ArchiveEntry {
                name: entry_display_name(&clean_path),
                path: clean_path.trim_end_matches('/').to_string(),
                size,
                compressed_size: size,
                is_directory: is_dir,
                mtime,
            });
            continue;
        }

        // 推断中间目录
        let prefix = if inner_dir.is_empty() {
            String::new()
        } else {
            format!("{}/", inner_dir.trim_end_matches('/'))
        };

        if clean_path.starts_with(&prefix) {
            let relative = &clean_path[prefix.len()..];
            if let Some(slash_pos) = relative.find('/') {
                let dir_name = &relative[..slash_pos];
                let dir_path = format!("{}{}", prefix, dir_name);
                if !dir_name.is_empty() && seen_dirs.insert(dir_path.clone()) {
                    entries.push(ArchiveEntry {
                        name: dir_name.to_string(),
                        path: dir_path,
                        size: 0,
                        compressed_size: 0,
                        is_directory: true,
                        mtime: None,
                    });
                }
            }
        }
    }

    entries.sort_by(|a, b| b.is_directory.cmp(&a.is_directory).then(a.name.cmp(&b.name)));
    Ok(entries)
}

/// 从 TAR 归档提取条目到目标目录
fn extract_tar(
    archive_path: &Path,
    dest: &Path,
    entries: &Option<Vec<String>>,
) -> Result<(), String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("无法打开归档: {}", e))?;

    let format = detect_format(archive_path)?;
    let reader: Box<dyn Read> = match format {
        ArchiveFormat::TarGz => Box::new(GzDecoder::new(file)),
        ArchiveFormat::Tar => Box::new(file),
        _ => return Err("非 TAR 格式".to_string()),
    };

    let mut archive = tar::Archive::new(reader);

    match entries {
        Some(selected) => {
            let tar_entries = archive
                .entries()
                .map_err(|e| format!("读取 TAR 条目失败: {}", e))?;

            for tar_entry in tar_entries {
                let mut tar_entry =
                    tar_entry.map_err(|e| format!("TAR 条目错误: {}", e))?;
                let raw_path = tar_entry
                    .path()
                    .map_err(|e| format!("TAR 路径错误: {}", e))?
                    .to_string_lossy()
                    .to_string();
                let clean_path = raw_path
                    .strip_prefix("./")
                    .unwrap_or(&raw_path)
                    .to_string();
                let trimmed = clean_path.trim_end_matches('/');

                let matches = selected.iter().any(|s| {
                    let s_trimmed = s.trim_end_matches('/');
                    trimmed == s_trimmed
                        || trimmed.starts_with(&format!("{}/", s_trimmed))
                });

                if matches {
                    tar_entry
                        .unpack_in(dest)
                        .map_err(|e| format!("提取 TAR 条目失败: {}", e))?;
                }
            }
        }
        None => {
            archive
                .unpack(dest)
                .map_err(|e| format!("解压 TAR 归档失败: {}", e))?;
        }
    }

    Ok(())
}

/// 创建 TAR.GZ 归档
fn create_tar_gz(sources: &[String], archive_path: &Path) -> Result<(), String> {
    let file = File::create(archive_path)
        .map_err(|e| format!("创建归档文件失败: {}", e))?;
    let gz_encoder = GzEncoder::new(file, Compression::default());
    let mut tar_builder = tar::Builder::new(gz_encoder);

    for source in sources {
        let src_path = PathBuf::from(source);
        let name = src_path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string();

        if src_path.is_dir() {
            tar_builder
                .append_dir_all(&name, &src_path)
                .map_err(|e| format!("添加目录到 TAR 失败: {}", e))?;
        } else {
            let mut f = File::open(&src_path)
                .map_err(|e| format!("无法读取 {}: {}", src_path.display(), e))?;
            tar_builder
                .append_file(&name, &mut f)
                .map_err(|e| format!("添加文件到 TAR 失败: {}", e))?;
        }
    }

    let gz_encoder = tar_builder
        .into_inner()
        .map_err(|e| format!("完成 TAR 写入失败: {}", e))?;
    gz_encoder
        .finish()
        .map_err(|e| format!("完成 GZ 压缩失败: {}", e))?;
    Ok(())
}

/// 创建纯 TAR 归档
fn create_tar(sources: &[String], archive_path: &Path) -> Result<(), String> {
    let file = File::create(archive_path)
        .map_err(|e| format!("创建归档文件失败: {}", e))?;
    let mut tar_builder = tar::Builder::new(file);

    for source in sources {
        let src_path = PathBuf::from(source);
        let name = src_path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string();

        if src_path.is_dir() {
            tar_builder
                .append_dir_all(&name, &src_path)
                .map_err(|e| format!("添加目录到 TAR 失败: {}", e))?;
        } else {
            let mut f = File::open(&src_path)
                .map_err(|e| format!("无法读取 {}: {}", src_path.display(), e))?;
            tar_builder
                .append_file(&name, &mut f)
                .map_err(|e| format!("添加文件到 TAR 失败: {}", e))?;
        }
    }

    tar_builder
        .into_inner()
        .map_err(|e| format!("完成 TAR 写入失败: {}", e))?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Tauri Commands
// ---------------------------------------------------------------------------

/// 列出归档内容——支持 ZIP, TAR, TAR.GZ 格式
/// 当 inner_dir 为空时列出归档根目录内容，否则列出对应子目录
#[tauri::command]
pub fn list_archive(archive_path: String, inner_dir: String) -> Result<Vec<ArchiveEntry>, String> {
    let path = Path::new(&archive_path);

    if !path.exists() {
        return Err(format!("归档文件不存在: {}", archive_path));
    }

    let format = detect_format(path)?;

    match format {
        ArchiveFormat::Zip => list_zip(path, &inner_dir),
        ArchiveFormat::TarGz | ArchiveFormat::Tar => list_tar(path, &inner_dir),
    }
}

/// 解压归档——全部提取或选择性提取
/// entries 为 None 时提取全部，否则仅提取指定条目及其子条目
#[tauri::command]
pub fn extract_archive(
    archive_path: String,
    dest: String,
    entries: Option<Vec<String>>,
) -> Result<(), String> {
    let path = Path::new(&archive_path);
    let dest_path = Path::new(&dest);

    if !path.exists() {
        return Err(format!("归档文件不存在: {}", archive_path));
    }

    std::fs::create_dir_all(dest_path)
        .map_err(|e| format!("创建目标目录失败: {}", e))?;

    let format = detect_format(path)?;

    match format {
        ArchiveFormat::Zip => extract_zip(path, dest_path, &entries),
        ArchiveFormat::TarGz | ArchiveFormat::Tar => extract_tar(path, dest_path, &entries),
    }
}

/// 创建归档——将指定文件/目录打包为 ZIP, TAR 或 TAR.GZ
/// format 接受 "zip" | "tar.gz" | "tar"
#[tauri::command]
pub fn compress_files(
    sources: Vec<String>,
    archive_path: String,
    format: String,
) -> Result<(), String> {
    let path = Path::new(&archive_path);

    if sources.is_empty() {
        return Err("未指定要压缩的文件".to_string());
    }

    // 确保目标目录存在
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("创建目标目录失败: {}", e))?;
    }

    match format.to_lowercase().as_str() {
        "zip" => create_zip(&sources, path),
        "tar.gz" | "tgz" => create_tar_gz(&sources, path),
        "tar" => create_tar(&sources, path),
        _ => Err(format!("不支持的归档格式: {}", format)),
    }
}

// ---------------------------------------------------------------------------
// 测试
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    /// 测试辅助：创建测试目录结构
    fn setup_test_files(tmp: &TempDir) {
        std::fs::write(tmp.path().join("hello.txt"), "Hello World").unwrap();
        std::fs::write(tmp.path().join("data.csv"), "a,b,c\n1,2,3").unwrap();
        std::fs::create_dir(tmp.path().join("subdir")).unwrap();
        std::fs::write(tmp.path().join("subdir/nested.txt"), "nested content").unwrap();
    }

    #[test]
    fn test_detect_format_zip() {
        assert!(matches!(
            detect_format(Path::new("test.zip")),
            Ok(ArchiveFormat::Zip)
        ));
    }

    #[test]
    fn test_detect_format_tar_gz() {
        assert!(matches!(
            detect_format(Path::new("test.tar.gz")),
            Ok(ArchiveFormat::TarGz)
        ));
        assert!(matches!(
            detect_format(Path::new("test.tgz")),
            Ok(ArchiveFormat::TarGz)
        ));
    }

    #[test]
    fn test_detect_format_tar() {
        assert!(matches!(
            detect_format(Path::new("test.tar")),
            Ok(ArchiveFormat::Tar)
        ));
    }

    #[test]
    fn test_detect_format_unsupported() {
        assert!(detect_format(Path::new("test.rar")).is_err());
    }

    #[test]
    fn test_entry_display_name() {
        assert_eq!(entry_display_name("folder/file.txt"), "file.txt");
        assert_eq!(entry_display_name("folder/sub/"), "sub");
        assert_eq!(entry_display_name("root.txt"), "root.txt");
    }

    #[test]
    fn test_is_direct_child() {
        assert!(is_direct_child("file.txt", ""));
        assert!(is_direct_child("dir/", ""));
        assert!(!is_direct_child("dir/file.txt", ""));
        assert!(is_direct_child("dir/file.txt", "dir"));
        assert!(is_direct_child("dir/sub/", "dir"));
        assert!(!is_direct_child("dir/sub/file.txt", "dir"));
    }

    #[test]
    fn test_create_and_list_zip() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("test.zip");
        let sources = vec![
            tmp.path().join("hello.txt").to_string_lossy().to_string(),
            tmp.path().join("data.csv").to_string_lossy().to_string(),
            tmp.path().join("subdir").to_string_lossy().to_string(),
        ];

        create_zip(&sources, &archive).unwrap();
        assert!(archive.exists());

        let entries = list_zip(&archive, "").unwrap();
        let names: Vec<&str> = entries.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"data.csv"));
        assert!(names.contains(&"subdir"));
    }

    #[test]
    fn test_extract_zip_all() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("test.zip");
        let extract_dir = tmp.path().join("extracted");
        let sources = vec![
            tmp.path().join("hello.txt").to_string_lossy().to_string(),
            tmp.path().join("data.csv").to_string_lossy().to_string(),
        ];

        create_zip(&sources, &archive).unwrap();
        extract_zip(&archive, &extract_dir, &None).unwrap();

        assert!(extract_dir.join("hello.txt").exists());
        assert!(extract_dir.join("data.csv").exists());

        let content = std::fs::read_to_string(extract_dir.join("hello.txt")).unwrap();
        assert_eq!(content, "Hello World");
    }

    #[test]
    fn test_extract_zip_selective() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("test.zip");
        let extract_dir = tmp.path().join("extracted");
        let sources = vec![
            tmp.path().join("hello.txt").to_string_lossy().to_string(),
            tmp.path().join("data.csv").to_string_lossy().to_string(),
        ];

        create_zip(&sources, &archive).unwrap();
        extract_zip(
            &archive,
            &extract_dir,
            &Some(vec!["hello.txt".to_string()]),
        )
        .unwrap();

        assert!(extract_dir.join("hello.txt").exists());
        assert!(!extract_dir.join("data.csv").exists());
    }

    #[test]
    fn test_create_and_list_tar_gz() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("test.tar.gz");
        let sources = vec![
            tmp.path().join("hello.txt").to_string_lossy().to_string(),
            tmp.path().join("subdir").to_string_lossy().to_string(),
        ];

        create_tar_gz(&sources, &archive).unwrap();
        assert!(archive.exists());

        let entries = list_tar(&archive, "").unwrap();
        let names: Vec<&str> = entries.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"subdir"));
    }

    #[test]
    fn test_extract_tar_gz_all() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("test.tar.gz");
        let extract_dir = tmp.path().join("extracted");
        let sources = vec![
            tmp.path().join("hello.txt").to_string_lossy().to_string(),
        ];

        create_tar_gz(&sources, &archive).unwrap();
        extract_tar(&archive, &extract_dir, &None).unwrap();

        assert!(extract_dir.join("hello.txt").exists());
    }

    #[test]
    fn test_create_plain_tar() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("test.tar");
        let sources = vec![
            tmp.path().join("hello.txt").to_string_lossy().to_string(),
        ];

        create_tar(&sources, &archive).unwrap();
        assert!(archive.exists());

        let entries = list_tar(&archive, "").unwrap();
        assert!(!entries.is_empty());
        assert_eq!(entries[0].name, "hello.txt");
    }

    #[test]
    fn test_compress_files_command_zip() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("output.zip");
        let sources = vec![
            tmp.path().join("hello.txt").to_string_lossy().to_string(),
        ];

        compress_files(
            sources,
            archive.to_string_lossy().to_string(),
            "zip".to_string(),
        )
        .unwrap();

        assert!(archive.exists());
    }

    #[test]
    fn test_list_archive_command_nonexistent() {
        let result = list_archive("/nonexistent/path.zip".to_string(), String::new());
        assert!(result.is_err());
    }

    #[test]
    fn test_compress_files_empty_sources() {
        let result = compress_files(
            vec![],
            "/tmp/test.zip".to_string(),
            "zip".to_string(),
        );
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("未指定"));
    }

    #[test]
    fn test_zip_nested_directory_listing() {
        let tmp = TempDir::new().unwrap();
        setup_test_files(&tmp);

        let archive = tmp.path().join("test.zip");
        let sources = vec![
            tmp.path().join("subdir").to_string_lossy().to_string(),
        ];

        create_zip(&sources, &archive).unwrap();

        // 列出根目录
        let root_entries = list_zip(&archive, "").unwrap();
        let has_subdir = root_entries.iter().any(|e| e.name == "subdir" && e.is_directory);
        assert!(has_subdir, "根目录应包含 subdir");

        // 列出 subdir 内容
        let sub_entries = list_zip(&archive, "subdir").unwrap();
        let has_nested = sub_entries.iter().any(|e| e.name == "nested.txt");
        assert!(has_nested, "subdir 应包含 nested.txt");
    }
}
