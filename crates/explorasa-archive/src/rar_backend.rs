//! RAR 只读列表 / 解压（RFC-019 S4；纯 Rust `rars`）。

use std::collections::HashSet;
use std::fs::File;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use rars::{Archive, ArchiveReader, Error as RarsError, ExtractedEntryMeta};

use crate::entry::ArchiveEntry;
use crate::error::ArchiveError;
use crate::path_util::{collect_compress_sources, entry_display_name, is_direct_child};
use crate::security::{safe_dest_path, validate_archive_entry_path};

/// Windows `FILE_ATTRIBUTE_REPARSE_POINT`（符号链接等）。
const FILE_ATTRIBUTE_REPARSE_POINT: u64 = 0x400;

fn map_rars_err(err: RarsError) -> ArchiveError {
    match err {
        RarsError::NeedPassword | RarsError::WrongPasswordOrCorruptData => {
            ArchiveError::PasswordRequired
        }
        RarsError::Io(io) => ArchiveError::io(io.message),
        other => ArchiveError::parse(other.to_string()),
    }
}

fn read_archive(path: &Path) -> Result<Archive, ArchiveError> {
    ArchiveReader::read_path(path).map_err(map_rars_err)
}

fn normalize_entry_name(name: &str) -> String {
    name.replace('\\', "/").trim_end_matches('/').to_string()
}

fn push_list_entry(
    entries: &mut Vec<ArchiveEntry>,
    path: String,
    is_directory: bool,
    size: u64,
) {
    entries.push(ArchiveEntry {
        name: entry_display_name(&path),
        path: path.clone(),
        size,
        compressed_size: size,
        is_directory,
        mtime: None,
    });
}

/// 列出 RAR 指定子目录（只读）。
pub fn list_rar(archive_path: &Path, inner_dir: &str) -> Result<Vec<ArchiveEntry>, ArchiveError> {
    let archive = read_archive(archive_path)?;
    let mut entries = Vec::new();
    let mut seen_dirs: HashSet<String> = HashSet::new();

    for member in archive.members() {
        let meta = member.meta;
        if meta.is_split_before || meta.is_split_after {
            continue;
        }
        let raw_name = normalize_entry_name(&meta.name_lossy());
        if raw_name.is_empty() {
            continue;
        }

        if is_direct_child(&raw_name, inner_dir) {
            push_list_entry(
                &mut entries,
                raw_name,
                meta.is_directory,
                meta.unpacked_size,
            );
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
                let dir_path = format!("{prefix}{dir_name}");
                if !dir_name.is_empty() && seen_dirs.insert(dir_path.clone()) {
                    push_list_entry(&mut entries, dir_path, true, 0);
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

fn entry_selected(name: &str, selected: &[String]) -> bool {
    let trimmed = name.trim_end_matches('/');
    selected.iter().any(|s| {
        let s_trimmed = s.trim_end_matches('/');
        trimmed == s_trimmed || trimmed.starts_with(&format!("{s_trimmed}/"))
    })
}

fn reject_symlink_entry(meta: &ExtractedEntryMeta) -> Result<(), ArchiveError> {
    if meta.file_attr & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
        return Err(ArchiveError::SymlinkRejected {
            entry: meta.name_lossy(),
        });
    }
    Ok(())
}

/// 解压 RAR（全量或选择性）；路径校验 G1。
pub fn extract_rar(
    archive_path: &Path,
    dest: &Path,
    entries: Option<&[String]>,
) -> Result<(), ArchiveError> {
    use std::cell::RefCell;

    let archive = read_archive(archive_path)?;
    let dest_buf = dest.to_path_buf();
    let selected = entries.map(|list| list.to_vec());
    let archive_err: RefCell<Option<ArchiveError>> = RefCell::new(None);

    let extract_result = archive.extract_to(None, |meta| {
        if archive_err.borrow().is_some() {
            return Err(archive_err_to_rars(
                archive_err.borrow().clone().expect("set above"),
            ));
        }

        let name = normalize_entry_name(&meta.name_lossy());
        if let Some(ref sel) = selected {
            if !entry_selected(&name, sel) {
                return Ok(Box::new(io::sink()) as Box<dyn Write>);
            }
        }

        match open_extract_writer(meta, &dest_buf) {
            Ok(writer) => Ok(writer),
            Err(err) => {
                *archive_err.borrow_mut() = Some(err.clone());
                Err(archive_err_to_rars(err))
            }
        }
    });

    if let Some(err) = archive_err.into_inner() {
        return Err(err);
    }

    extract_result.map_err(map_rars_err)
}

fn archive_err_to_rars(err: ArchiveError) -> RarsError {
    use std::io::Error as IoError;

    RarsError::from(IoError::other(err.to_string()))
}

fn open_extract_writer(
    meta: &ExtractedEntryMeta,
    dest: &Path,
) -> Result<Box<dyn Write>, ArchiveError> {
    let name = normalize_entry_name(&meta.name_lossy());
    reject_symlink_entry(meta)?;
    let relative = validate_archive_entry_path(&name)?;
    let safe = safe_dest_path(dest, &relative)?;

    if meta.is_directory {
        std::fs::create_dir_all(&safe).map_err(ArchiveError::io)?;
        return Ok(Box::new(io::sink()) as Box<dyn Write>);
    }

    if let Some(parent) = safe.parent() {
        std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;
    }
    let file = File::create(&safe).map_err(ArchiveError::io)?;
    Ok(Box::new(file) as Box<dyn Write>)
}

/// 创建 RAR 归档（压缩存储；不可追加到已有文件）。
pub fn create_rar(sources: &[PathBuf], archive_path: &Path) -> Result<(), ArchiveError> {
    use rars::rar15_40::{write_compressed_archive, FileEntry, WriterOptions};

    let files = collect_compress_sources(sources)?;
    if files.is_empty() {
        return Err(ArchiveError::other("未指定要压缩的文件"));
    }

    let payloads: Vec<(Vec<u8>, Vec<u8>)> = files
        .iter()
        .map(|(name, path)| {
            let data = std::fs::read(path).map_err(ArchiveError::io)?;
            Ok((name.as_bytes().to_vec(), data))
        })
        .collect::<Result<_, ArchiveError>>()?;

    let entries: Vec<FileEntry<'_>> = payloads
        .iter()
        .map(|(name, data)| FileEntry {
            name: name.as_slice(),
            data: data.as_slice(),
            file_time: 0x5a21_0000,
            file_attr: 0x20,
            host_os: 3,
            password: None,
            file_comment: None,
        })
        .collect();

    let bytes = write_compressed_archive(&entries, WriterOptions::default()).map_err(map_rars_err)?;
    if let Some(parent) = archive_path.parent() {
        std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;
    }
    std::fs::write(archive_path, bytes).map_err(ArchiveError::io)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use rars::rar15_40::{write_stored_archive, StoredEntry, WriterOptions};
    use tempfile::TempDir;

    fn write_fixture_rar(tmp: &TempDir) -> std::path::PathBuf {
        let entries = [
            StoredEntry {
                name: b"docs/readme.txt",
                data: b"Hello rar",
                file_time: 0x5a21_0000,
                file_attr: 0x20,
                host_os: 3,
                password: None,
                file_comment: None,
            },
            StoredEntry {
                name: b"docs/notes.txt",
                data: b"Notes",
                file_time: 0x5a21_0000,
                file_attr: 0x20,
                host_os: 3,
                password: None,
                file_comment: None,
            },
        ];
        let bytes = write_stored_archive(&entries, WriterOptions::default()).expect("create rar");
        let archive = tmp.path().join("fixture.rar");
        std::fs::write(&archive, bytes).unwrap();
        archive
    }

    #[test]
    fn list_rar_root_and_inner() {
        let tmp = TempDir::new().unwrap();
        let archive = write_fixture_rar(&tmp);

        let root = list_rar(&archive, "").unwrap();
        assert!(root.iter().any(|e| e.name == "docs" && e.is_directory));

        let inner = list_rar(&archive, "docs").unwrap();
        let names: Vec<_> = inner.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"readme.txt"));
        assert!(names.contains(&"notes.txt"));
    }

    #[test]
    fn extract_rar_full_and_selective() {
        let tmp = TempDir::new().unwrap();
        let archive = write_fixture_rar(&tmp);

        let out = tmp.path().join("out-full");
        extract_rar(&archive, &out, None).unwrap();
        assert_eq!(
            std::fs::read_to_string(out.join("docs/readme.txt")).unwrap(),
            "Hello rar"
        );

        let out_sel = tmp.path().join("out-sel");
        extract_rar(&archive, &out_sel, Some(&["docs/notes.txt".to_string()])).unwrap();
        assert!(!out_sel.join("docs/readme.txt").exists());
        assert_eq!(
            std::fs::read_to_string(out_sel.join("docs/notes.txt")).unwrap(),
            "Notes"
        );
    }

    #[test]
    fn create_rar_round_trip() {
        let tmp = TempDir::new().unwrap();
        let src = tmp.path().join("hello.txt");
        std::fs::write(&src, "rar create").unwrap();
        let archive = tmp.path().join("created.rar");
        create_rar(&[src], &archive).unwrap();
        let listed = list_rar(&archive, "").unwrap();
        assert!(listed.iter().any(|e| e.name == "hello.txt"));
    }
}
