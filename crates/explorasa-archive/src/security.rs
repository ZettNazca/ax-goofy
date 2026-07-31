//! 解压路径安全校验（G1 zip slip / 绝对路径；G2 在 backend 层拒绝 symlink）。

use std::path::{Component, Path, PathBuf};

use crate::error::ArchiveError;

/// 校验归档内相对路径，拒绝绝对路径与 `..` 分量（G1）。
pub fn validate_archive_entry_path(name: &str) -> Result<PathBuf, ArchiveError> {
    let normalized = name.replace('\\', "/");
    if normalized.starts_with('/') || normalized.starts_with("//") {
        return Err(ArchiveError::AbsolutePathRejected {
            entry: name.to_string(),
        });
    }

    // Windows 绝对路径如 `C:/...`
    if normalized.len() >= 2 {
        let bytes = normalized.as_bytes();
        if bytes[1] == b':' && bytes[0].is_ascii_alphabetic() {
            return Err(ArchiveError::AbsolutePathRejected {
                entry: name.to_string(),
            });
        }
    }

    let path = Path::new(&normalized);
    for component in path.components() {
        match component {
            Component::ParentDir => {
                return Err(ArchiveError::ZipSlip {
                    entry: name.to_string(),
                });
            }
            Component::RootDir | Component::Prefix(_) => {
                return Err(ArchiveError::AbsolutePathRejected {
                    entry: name.to_string(),
                });
            }
            _ => {}
        }
    }

    Ok(path.to_path_buf())
}

/// 将已通过 `validate_archive_entry_path` 的相对路径拼到 `dest` 下（G1）。
pub fn safe_dest_path(dest: &Path, relative: &Path) -> Result<PathBuf, ArchiveError> {
    let mut out = dest.to_path_buf();
    for component in relative.components() {
        match component {
            std::path::Component::Normal(part) => out.push(part),
            std::path::Component::CurDir => {}
            std::path::Component::ParentDir
            | std::path::Component::RootDir
            | std::path::Component::Prefix(_) => {
                return Err(ArchiveError::ZipSlip {
                    entry: relative.display().to_string(),
                });
            }
        }
    }

    // 若目标已存在，再做 canonical 前缀校验（防 symlink 目标逃逸）
    if let (Ok(dest_canon), Ok(out_canon)) = (dest.canonicalize(), out.canonicalize()) {
        if !out_canon.starts_with(&dest_canon) {
            return Err(ArchiveError::ZipSlip {
                entry: relative.display().to_string(),
            });
        }
    }

    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn rejects_parent_dir_component() {
        assert!(matches!(
            validate_archive_entry_path("../etc/passwd"),
            Err(ArchiveError::ZipSlip { .. })
        ));
    }

    #[test]
    fn rejects_absolute_unix_path() {
        assert!(matches!(
            validate_archive_entry_path("/etc/passwd"),
            Err(ArchiveError::AbsolutePathRejected { .. })
        ));
    }

    #[test]
    fn accepts_normal_relative_path() {
        let p = validate_archive_entry_path("subdir/file.txt").unwrap();
        assert_eq!(p, Path::new("subdir/file.txt"));
    }

    #[test]
    fn safe_dest_rejects_escape() {
        let tmp = TempDir::new().unwrap();
        let dest = tmp.path().join("out");
        std::fs::create_dir_all(&dest).unwrap();
        let bad = Path::new("../outside.txt");
        assert!(safe_dest_path(&dest, bad).is_err());
    }
}
