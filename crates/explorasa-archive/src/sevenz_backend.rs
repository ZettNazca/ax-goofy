//! 7z 只读列表 / 解压（RFC-019 S3；`sevenz-rust2`）。

use std::borrow::Cow;
use std::collections::HashSet;
use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

use sevenz_rust2::decompress_file_with_extract_fn;
use sevenz_rust2::{compress_to_path, Archive, ArchiveEntry as SevenZEntry, ArchiveWriter, Error as SevenZError, Password};

use crate::entry::ArchiveEntry;
use crate::error::ArchiveError;
use crate::path_util::{entry_display_name, is_direct_child};
use crate::security::{safe_dest_path, validate_archive_entry_path};

/// Windows `FILE_ATTRIBUTE_REPARSE_POINT`（符号链接等）。
const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;

fn map_sevenz_err(err: SevenZError) -> ArchiveError {
    match err {
        SevenZError::PasswordRequired | SevenZError::MaybeBadPassword(_) => {
            ArchiveError::PasswordRequired
        }
        SevenZError::Io(e, _) => ArchiveError::io(e),
        other => ArchiveError::parse(other.to_string()),
    }
}

fn read_archive(path: &Path) -> Result<Archive, ArchiveError> {
    let mut file = File::open(path).map_err(ArchiveError::io)?;
    Archive::read(&mut file, &Password::empty()).map_err(map_sevenz_err)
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

/// 列出 7z 指定子目录（只读）。
pub fn list_7z(archive_path: &Path, inner_dir: &str) -> Result<Vec<ArchiveEntry>, ArchiveError> {
    let archive = read_archive(archive_path)?;
    let mut entries = Vec::new();
    let mut seen_dirs: HashSet<String> = HashSet::new();

    for file in &archive.files {
        if file.is_anti_item() {
            continue;
        }
        let raw_name = normalize_entry_name(file.name());
        if raw_name.is_empty() {
            continue;
        }

        if is_direct_child(&raw_name, inner_dir) {
            push_list_entry(
                &mut entries,
                raw_name,
                file.is_directory(),
                file.size(),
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

fn reject_symlink_entry(entry: &SevenZEntry) -> Result<(), ArchiveError> {
    if entry.windows_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
        return Err(ArchiveError::SymlinkRejected {
            entry: entry.name().to_string(),
        });
    }
    Ok(())
}

fn archive_err_to_sevenz(err: ArchiveError) -> SevenZError {
    SevenZError::Other(Cow::Owned(err.to_string()))
}

fn extract_one_entry(
    entry: &SevenZEntry,
    reader: &mut dyn Read,
    dest: &Path,
) -> Result<bool, ArchiveError> {
    let name = normalize_entry_name(entry.name());
    reject_symlink_entry(entry)?;

    let relative = validate_archive_entry_path(&name)?;
    let safe = safe_dest_path(dest, &relative)?;

    if entry.is_directory() {
        std::fs::create_dir_all(&safe).map_err(ArchiveError::io)?;
        return Ok(true);
    }

    if let Some(parent) = safe.parent() {
        std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;
    }
    let mut out_file = File::create(&safe).map_err(ArchiveError::io)?;
    if entry.size() > 0 {
        io::copy(reader, &mut out_file).map_err(ArchiveError::io)?;
    }
    Ok(true)
}

/// 解压 7z（全量或选择性）；路径校验 G1。
pub fn extract_7z(
    archive_path: &Path,
    dest: &Path,
    entries: Option<&[String]>,
) -> Result<(), ArchiveError> {
    let dest_buf = dest.to_path_buf();
    let selected = entries.map(|list| list.to_vec());

    decompress_file_with_extract_fn(archive_path, dest, move |entry, reader, _out_path| {
        let name = normalize_entry_name(entry.name());

        if let Some(ref sel) = selected {
            if !entry_selected(&name, sel) {
                return Ok(false);
            }
        }

        extract_one_entry(entry, reader, &dest_buf).map_err(archive_err_to_sevenz)
    })
    .map_err(map_sevenz_err)
}

/// 创建 7z 归档（单源或多源）。
pub fn create_7z(sources: &[std::path::PathBuf], archive_path: &Path) -> Result<(), ArchiveError> {
    use std::fs::File;

    if sources.is_empty() {
        return Err(ArchiveError::other("未指定要压缩的文件"));
    }
    if let Some(parent) = archive_path.parent() {
        std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;
    }

    if sources.len() == 1 {
        return compress_to_path(&sources[0], archive_path).map_err(map_sevenz_err);
    }

    let file = File::create(archive_path).map_err(ArchiveError::io)?;
    let mut writer = ArchiveWriter::new(file).map_err(map_sevenz_err)?;
    for source in sources {
        writer
            .push_source_path_non_solid(source, |_| true)
            .map_err(map_sevenz_err)?;
    }
    writer.finish().map_err(ArchiveError::io)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use tempfile::TempDir;

    fn write_fixture_7z(tmp: &TempDir) -> PathBuf {
        let src = tmp.path().join("src");
        std::fs::create_dir_all(src.join("docs")).unwrap();
        std::fs::write(src.join("docs/readme.txt"), "Hello 7z").unwrap();
        std::fs::write(src.join("docs/notes.txt"), "Notes").unwrap();
        let archive = tmp.path().join("fixture.7z");
        sevenz_rust2::compress_to_path(&src, &archive).expect("create 7z fixture");
        archive
    }

    #[test]
    fn list_7z_root_and_inner() {
        let tmp = TempDir::new().unwrap();
        let archive = write_fixture_7z(&tmp);

        let root = list_7z(&archive, "").unwrap();
        assert!(root.iter().any(|e| e.name == "docs" && e.is_directory));

        let inner = list_7z(&archive, "docs").unwrap();
        let names: Vec<_> = inner.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"readme.txt"));
        assert!(names.contains(&"notes.txt"));
    }

    #[test]
    fn extract_7z_full_and_selective() {
        let tmp = TempDir::new().unwrap();
        let archive = write_fixture_7z(&tmp);

        let out = tmp.path().join("out-full");
        extract_7z(&archive, &out, None).unwrap();
        assert_eq!(
            std::fs::read_to_string(out.join("docs/readme.txt")).unwrap(),
            "Hello 7z"
        );

        let out_sel = tmp.path().join("out-sel");
        extract_7z(&archive, &out_sel, Some(&["docs/notes.txt".to_string()])).unwrap();
        assert!(!out_sel.join("docs/readme.txt").exists());
        assert_eq!(
            std::fs::read_to_string(out_sel.join("docs/notes.txt")).unwrap(),
            "Notes"
        );
    }

    #[test]
    fn create_7z_round_trip() {
        let tmp = TempDir::new().unwrap();
        let src = tmp.path().join("hello.txt");
        std::fs::write(&src, "7z create").unwrap();
        let archive = tmp.path().join("created.7z");
        create_7z(&[src], &archive).unwrap();
        let listed = list_7z(&archive, "").unwrap();
        assert!(listed.iter().any(|e| e.name == "hello.txt"));
    }
}
