//! ZIP 列表 / 解压 / 创建。

use std::collections::HashSet;
use std::fs::File;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::entry::ArchiveEntry;
use crate::error::ArchiveError;
use crate::path_util::{autorename_in_set, collect_compress_sources, entry_display_name, is_direct_child};
use crate::security::{safe_dest_path, validate_archive_entry_path};

fn zip_mtime(entry: &zip::read::ZipFile<'_>) -> Option<f64> {
    entry.last_modified().and_then(|dt| {
        let date = NaiveDate::from_ymd_opt(dt.year() as i32, dt.month() as u32, dt.day() as u32)?;
        let time = NaiveTime::from_hms_opt(
            dt.hour() as u32,
            dt.minute() as u32,
            dt.second() as u32,
        )?;
        let naive = NaiveDateTime::new(date, time);
        Some(naive.and_utc().timestamp_millis() as f64)
    })
}

fn is_zip_symlink(entry: &zip::read::ZipFile<'_>) -> bool {
    entry.is_symlink()
}

/// 列出 ZIP 指定子目录。
pub fn list_zip(archive_path: &Path, inner_dir: &str) -> Result<Vec<ArchiveEntry>, ArchiveError> {
    let file = File::open(archive_path).map_err(ArchiveError::io)?;
    let mut archive = ZipArchive::new(file).map_err(|e| ArchiveError::parse(e.to_string()))?;

    let mut entries = Vec::new();
    let mut seen_dirs: HashSet<String> = HashSet::new();

    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| ArchiveError::parse(e.to_string()))?;
        let raw_name = entry.name().to_string();

        if is_direct_child(&raw_name, inner_dir) {
            entries.push(ArchiveEntry {
                name: entry_display_name(&raw_name),
                path: raw_name.trim_end_matches('/').to_string(),
                size: entry.size(),
                compressed_size: entry.compressed_size(),
                is_directory: entry.is_dir(),
                mtime: zip_mtime(&entry),
            });
            continue;
        }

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

    entries.sort_by(|a, b| {
        b.is_directory
            .cmp(&a.is_directory)
            .then(a.name.cmp(&b.name))
    });
    Ok(entries)
}

/// 解压 ZIP（全量或选择性）；G1/G2 在写入前校验。
pub fn extract_zip(
    archive_path: &Path,
    dest: &Path,
    entries: Option<&[String]>,
) -> Result<(), ArchiveError> {
    let file = File::open(archive_path).map_err(ArchiveError::io)?;
    let mut archive = ZipArchive::new(file).map_err(|e| ArchiveError::parse(e.to_string()))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| ArchiveError::parse(e.to_string()))?;
        let name = entry.name().to_string();

        if let Some(selected) = entries {
            let trimmed = name.trim_end_matches('/');
            let matches = selected.iter().any(|s| {
                let s_trimmed = s.trim_end_matches('/');
                trimmed == s_trimmed || trimmed.starts_with(&format!("{}/", s_trimmed))
            });
            if !matches {
                continue;
            }
        }

        if is_zip_symlink(&entry) {
            return Err(ArchiveError::SymlinkRejected { entry: name });
        }

        let relative = validate_archive_entry_path(&name)?;
        let out_path = safe_dest_path(dest, &relative)?;

        if entry.is_dir() {
            std::fs::create_dir_all(&out_path).map_err(ArchiveError::io)?;
        } else {
            if let Some(parent) = out_path.parent() {
                std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;
            }
            let mut out_file = File::create(&out_path).map_err(ArchiveError::io)?;
            std::io::copy(&mut entry, &mut out_file).map_err(ArchiveError::io)?;
        }
    }

    Ok(())
}

fn zip_options() -> SimpleFileOptions {
    SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .unix_permissions(0o755)
}

fn add_file_to_zip<W: Write + std::io::Seek>(
    zip_writer: &mut ZipWriter<W>,
    file: &Path,
    archive_name: &str,
    options: SimpleFileOptions,
) -> Result<(), ArchiveError> {
    zip_writer
        .start_file(archive_name, options)
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    let mut f = File::open(file).map_err(ArchiveError::io)?;
    let mut buf = Vec::new();
    f.read_to_end(&mut buf).map_err(ArchiveError::io)?;
    zip_writer
        .write_all(&buf)
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    Ok(())
}

fn add_dir_to_zip<W: Write + std::io::Seek>(
    zip_writer: &mut ZipWriter<W>,
    base: &Path,
    dir: &Path,
    options: SimpleFileOptions,
) -> Result<(), ArchiveError> {
    for entry in WalkDir::new(dir).min_depth(1) {
        let entry = entry.map_err(|e| ArchiveError::io(e.to_string()))?;
        let path = entry.path();
        let relative = path
            .strip_prefix(base.parent().unwrap_or(base))
            .map_err(|e| ArchiveError::other(e.to_string()))?;
        let archive_name = relative.to_string_lossy().replace('\\', "/");

        if path.is_dir() {
            zip_writer
                .add_directory(format!("{}/", archive_name), options)
                .map_err(|e| ArchiveError::parse(e.to_string()))?;
        } else {
            add_file_to_zip(zip_writer, path, &archive_name, options)?;
        }
    }
    Ok(())
}

/// 创建 ZIP 归档。
pub fn create_zip(sources: &[PathBuf], archive_path: &Path) -> Result<(), ArchiveError> {
    if sources.is_empty() {
        return Err(ArchiveError::other("未指定要压缩的文件"));
    }

    if let Some(parent) = archive_path.parent() {
        std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;
    }

    let file = File::create(archive_path).map_err(ArchiveError::io)?;
    let mut zip_writer = ZipWriter::new(file);
    let options = zip_options();

    for source in sources {
        if source.is_dir() {
            add_dir_to_zip(&mut zip_writer, source, source, options)?;
        } else {
            let name = source
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .to_string();
            add_file_to_zip(&mut zip_writer, source, &name, options)?;
        }
    }

    zip_writer
        .finish()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    Ok(())
}

fn existing_zip_entry_names(archive_path: &Path) -> Result<HashSet<String>, ArchiveError> {
    let listed = list_zip(archive_path, "")?;
    Ok(listed
        .into_iter()
        .map(|e| e.path.trim_end_matches('/').to_string())
        .collect())
}

fn copy_zip_entry<W: Write + std::io::Seek>(
    zip_writer: &mut ZipWriter<W>,
    entry: &mut zip::read::ZipFile<'_>,
) -> Result<(), ArchiveError> {
    let name = entry.name().to_string();
    if entry.is_dir() {
        zip_writer
            .add_directory(name, zip_options())
            .map_err(|e| ArchiveError::parse(e.to_string()))?;
        return Ok(());
    }

    let options = zip_options();
    zip_writer
        .start_file(name, options)
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    std::io::copy(entry, zip_writer).map_err(|e| ArchiveError::parse(e.to_string()))?;
    Ok(())
}

fn add_named_sources_to_zip<W: Write + std::io::Seek>(
    zip_writer: &mut ZipWriter<W>,
    entries: &[(String, PathBuf)],
    existing: &mut HashSet<String>,
    options: SimpleFileOptions,
) -> Result<(), ArchiveError> {
    for (archive_name, disk_path) in entries {
        if disk_path.is_dir() {
            let base = disk_path.parent().unwrap_or(disk_path.as_path());
            for entry in WalkDir::new(disk_path).min_depth(1) {
                let entry = entry.map_err(|e| ArchiveError::io(e.to_string()))?;
                let path = entry.path();
                let relative = path
                    .strip_prefix(base)
                    .map_err(|e| ArchiveError::other(e.to_string()))?
                    .to_string_lossy()
                    .replace('\\', "/");
                let prefixed = if archive_name.is_empty() {
                    relative.clone()
                } else {
                    format!("{}/{}", archive_name.trim_end_matches('/'), relative)
                };
                let final_name = autorename_in_set(&prefixed, existing);
                existing.insert(final_name.clone());
                if path.is_dir() {
                    zip_writer
                        .add_directory(format!("{}/", final_name), options)
                        .map_err(|e| ArchiveError::parse(e.to_string()))?;
                } else {
                    add_file_to_zip(zip_writer, path, &final_name, options)?;
                }
            }
            continue;
        }

        let final_name = autorename_in_set(archive_name, existing);
        existing.insert(final_name.clone());
        add_file_to_zip(zip_writer, disk_path, &final_name, options)?;
    }
    Ok(())
}

/// 向已有 ZIP 追加条目（保留原有条目；同名 autorename；temp + rename）。
pub fn append_to_zip(
    existing_archive: &Path,
    sources: &[PathBuf],
) -> Result<(), ArchiveError> {
    if sources.is_empty() {
        return Err(ArchiveError::other("未指定要追加的文件"));
    }
    if !existing_archive.is_file() {
        return Err(ArchiveError::other(format!(
            "归档文件不存在: {}",
            existing_archive.display()
        )));
    }

    let named = collect_compress_sources(sources)?;
    append_named_to_zip(existing_archive, &named)
}

/// 向已有 ZIP 追加指定归档内路径名的条目。
pub fn append_named_to_zip(
    existing_archive: &Path,
    entries: &[(String, PathBuf)],
) -> Result<(), ArchiveError> {
    if entries.is_empty() {
        return Err(ArchiveError::other("未指定要追加的文件"));
    }
    if !existing_archive.is_file() {
        return Err(ArchiveError::other(format!(
            "归档文件不存在: {}",
            existing_archive.display()
        )));
    }

    let parent = existing_archive
        .parent()
        .ok_or_else(|| ArchiveError::other("无效归档路径"))?;
    std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;

    let temp_path = parent.join(format!(
        ".{}.append.tmp",
        existing_archive
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
    ));

    let mut existing_names = existing_zip_entry_names(existing_archive)?;

    let in_file = File::open(existing_archive).map_err(ArchiveError::io)?;
    let mut in_archive =
        ZipArchive::new(in_file).map_err(|e| ArchiveError::parse(e.to_string()))?;

    let out_file = File::create(&temp_path).map_err(ArchiveError::io)?;
    let mut zip_writer = ZipWriter::new(out_file);
    let options = zip_options();

    for i in 0..in_archive.len() {
        let mut entry = in_archive
            .by_index(i)
            .map_err(|e| ArchiveError::parse(e.to_string()))?;
        copy_zip_entry(&mut zip_writer, &mut entry)?;
    }

    add_named_sources_to_zip(&mut zip_writer, entries, &mut existing_names, options)?;

    zip_writer
        .finish()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;

    std::fs::rename(&temp_path, existing_archive).map_err(ArchiveError::io)?;
    Ok(())
}


#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::setup_fixture_tree;
    use tempfile::TempDir;

    #[test]
    fn zip_round_trip_list_extract() {
        let tmp = TempDir::new().unwrap();
        setup_fixture_tree(&tmp);
        let archive = tmp.path().join("test.zip");
        let sources = vec![
            tmp.path().join("hello.txt"),
            tmp.path().join("subdir"),
        ];
        create_zip(&sources, &archive).unwrap();

        let listed = list_zip(&archive, "").unwrap();
        let names: Vec<_> = listed.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"subdir"));

        let out = tmp.path().join("out");
        extract_zip(&archive, &out, None).unwrap();
        let content = std::fs::read_to_string(out.join("hello.txt")).unwrap();
        assert_eq!(content, "Hello World");
    }

    #[test]
    fn zip_slip_rejected_on_extract() {
        let tmp = TempDir::new().unwrap();
        let archive = tmp.path().join("evil.zip");
        let dest = tmp.path().join("dest");
        std::fs::create_dir_all(&dest).unwrap();

        let file = File::create(&archive).unwrap();
        let mut writer = ZipWriter::new(file);
        let options = zip_options();
        writer
            .start_file("../escape.txt", options)
            .unwrap();
        writer.write_all(b"pwned").unwrap();
        writer.finish().unwrap();

        assert!(matches!(
            extract_zip(&archive, &dest, None),
            Err(ArchiveError::ZipSlip { .. })
        ));
    }


    #[test]
    fn zip_append_preserves_existing_and_autorenames() {
        let tmp = TempDir::new().unwrap();
        setup_fixture_tree(&tmp);
        let archive = tmp.path().join("test.zip");
        let hello1 = tmp.path().join("hello.txt");
        create_zip(std::slice::from_ref(&hello1), &archive).unwrap();

        let hello2 = tmp.path().join("hello2.txt");
        std::fs::write(&hello2, "Second").unwrap();
        append_to_zip(&archive, &[hello2]).unwrap();

        let listed = list_zip(&archive, "").unwrap();
        let names: Vec<_> = listed.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"hello2.txt"));

        append_to_zip(&archive, &[hello1]).unwrap();
        let listed = list_zip(&archive, "").unwrap();
        let names: Vec<_> = listed.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"hello (2).txt"));
    }

    #[test]
    fn zip_symlink_rejected() {
        let tmp = TempDir::new().unwrap();
        let archive = tmp.path().join("link.zip");
        let dest = tmp.path().join("dest");
        std::fs::create_dir_all(&dest).unwrap();

        let file = File::create(&archive).unwrap();
        let mut writer = ZipWriter::new(file);
        let options = SimpleFileOptions::default();
        writer
            .add_symlink("link", "/etc/passwd", options)
            .unwrap();
        writer.finish().unwrap();

        assert!(matches!(
            extract_zip(&archive, &dest, None),
            Err(ArchiveError::SymlinkRejected { .. })
        ));
    }
}
