//! TAR 及 gzip / bzip2 / xz 变体。

use std::collections::HashSet;
use std::fs::File;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use bzip2::read::BzDecoder;
use bzip2::write::BzEncoder;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use tar::{Archive, Builder, EntryType};
use xz2::read::XzDecoder;
use walkdir::WalkDir;
use xz2::write::XzEncoder;

use crate::detect::ArchiveFormat;
use crate::entry::ArchiveEntry;
use crate::error::ArchiveError;
use crate::path_util::{autorename_in_set, collect_compress_sources, entry_display_name, is_direct_child};
use crate::security::{safe_dest_path, validate_archive_entry_path};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum TarCompression {
    Plain,
    Gz,
    Bz2,
    Xz,
}

fn tar_compression_for(format: ArchiveFormat) -> Result<TarCompression, ArchiveError> {
    match format {
        ArchiveFormat::Tar => Ok(TarCompression::Plain),
        ArchiveFormat::TarGz => Ok(TarCompression::Gz),
        ArchiveFormat::TarBz2 => Ok(TarCompression::Bz2),
        ArchiveFormat::TarXz => Ok(TarCompression::Xz),
        _ => Err(ArchiveError::other("非 TAR 格式")),
    }
}

fn open_tar_reader(path: &Path, compression: TarCompression) -> Result<Box<dyn Read>, ArchiveError> {
    let file = File::open(path).map_err(ArchiveError::io)?;
    let reader: Box<dyn Read> = match compression {
        TarCompression::Plain => Box::new(file),
        TarCompression::Gz => Box::new(GzDecoder::new(file)),
        TarCompression::Bz2 => Box::new(BzDecoder::new(file)),
        TarCompression::Xz => Box::new(XzDecoder::new(file)),
    };
    Ok(reader)
}

fn reject_link_entry(entry_type: EntryType, clean_path: &str) -> Result<(), ArchiveError> {
    if entry_type.is_symlink() || entry_type.is_hard_link() {
        return Err(ArchiveError::SymlinkRejected {
            entry: clean_path.to_string(),
        });
    }
    Ok(())
}

fn collect_tar_listing(
    mut archive: Archive<Box<dyn Read>>,
    inner_dir: &str,
) -> Result<Vec<ArchiveEntry>, ArchiveError> {
    let tar_entries = archive
        .entries()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;

    let mut entries = Vec::new();
    let mut seen_dirs = HashSet::new();

    for tar_entry in tar_entries {
        let tar_entry = tar_entry.map_err(|e| ArchiveError::parse(e.to_string()))?;
        let raw_path = tar_entry
            .path()
            .map_err(|e| ArchiveError::parse(e.to_string()))?
            .to_string_lossy()
            .to_string();
        let clean_path = raw_path.strip_prefix("./").unwrap_or(&raw_path).to_string();

        if clean_path.is_empty() {
            continue;
        }

        let entry_type = tar_entry.header().entry_type();
        reject_link_entry(entry_type, &clean_path)?;

        let is_dir = entry_type.is_dir();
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

    entries.sort_by(|a, b| {
        b.is_directory
            .cmp(&a.is_directory)
            .then(a.name.cmp(&b.name))
    });
    Ok(entries)
}

/// 列出 TAR 系列归档。
pub fn list_tar(
    archive_path: &Path,
    inner_dir: &str,
    format: ArchiveFormat,
) -> Result<Vec<ArchiveEntry>, ArchiveError> {
    let compression = tar_compression_for(format)?;
    let reader = open_tar_reader(archive_path, compression)?;
    collect_tar_listing(Archive::new(reader), inner_dir)
}

fn extract_tar_entry(
    mut tar_entry: tar::Entry<Box<dyn Read>>,
    dest: &Path,
    clean_path: &str,
) -> Result<(), ArchiveError> {
    let entry_type = tar_entry.header().entry_type();
    reject_link_entry(entry_type, clean_path)?;

    let relative = validate_archive_entry_path(clean_path)?;
    let out_path = safe_dest_path(dest, &relative)?;

    if entry_type.is_dir() {
        std::fs::create_dir_all(&out_path).map_err(ArchiveError::io)?;
        return Ok(());
    }

    if let Some(parent) = out_path.parent() {
        std::fs::create_dir_all(parent).map_err(ArchiveError::io)?;
    }
    let mut out_file = File::create(&out_path).map_err(ArchiveError::io)?;
    std::io::copy(&mut tar_entry, &mut out_file).map_err(ArchiveError::io)?;
    Ok(())
}

/// 解压 TAR 系列（G1/G2）。
pub fn extract_tar(
    archive_path: &Path,
    dest: &Path,
    entries: Option<&[String]>,
    format: ArchiveFormat,
) -> Result<(), ArchiveError> {
    std::fs::create_dir_all(dest).map_err(ArchiveError::io)?;

    let compression = tar_compression_for(format)?;
    let reader = open_tar_reader(archive_path, compression)?;
    let mut archive = Archive::new(reader);

    let tar_entries = archive
        .entries()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;

    for tar_entry in tar_entries {
        let tar_entry = tar_entry.map_err(|e| ArchiveError::parse(e.to_string()))?;
        let raw_path = tar_entry
            .path()
            .map_err(|e| ArchiveError::parse(e.to_string()))?
            .to_string_lossy()
            .to_string();
        let clean_path = raw_path.strip_prefix("./").unwrap_or(&raw_path).to_string();
        let trimmed = clean_path.trim_end_matches('/');

        if let Some(selected) = entries {
            let matches = selected.iter().any(|s| {
                let s_trimmed = s.trim_end_matches('/');
                trimmed == s_trimmed || trimmed.starts_with(&format!("{}/", s_trimmed))
            });
            if !matches {
                continue;
            }
        }

        extract_tar_entry(tar_entry, dest, &clean_path)?;
    }

    Ok(())
}

fn append_sources<W: Write>(
    mut builder: Builder<W>,
    sources: &[PathBuf],
) -> Result<Builder<W>, ArchiveError> {
    for source in sources {
        let name = source
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string();

        if source.is_dir() {
            builder
                .append_dir_all(&name, source)
                .map_err(|e| ArchiveError::parse(e.to_string()))?;
        } else {
            let mut f = File::open(source).map_err(ArchiveError::io)?;
            builder
                .append_file(&name, &mut f)
                .map_err(|e| ArchiveError::parse(e.to_string()))?;
        }
    }
    Ok(builder)
}

/// 创建 plain `.tar`。
pub fn create_tar(sources: &[PathBuf], archive_path: &Path) -> Result<(), ArchiveError> {
    let file = File::create(archive_path).map_err(ArchiveError::io)?;
    let builder = append_sources(Builder::new(file), sources)?;
    builder
        .into_inner()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    Ok(())
}

/// 创建 `.tar.gz` / `.tgz`。
pub fn create_tar_gz(sources: &[PathBuf], archive_path: &Path) -> Result<(), ArchiveError> {
    let file = File::create(archive_path).map_err(ArchiveError::io)?;
    let gz_encoder = GzEncoder::new(file, Compression::default());
    let builder = append_sources(Builder::new(gz_encoder), sources)?;
    let gz_encoder = builder
        .into_inner()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    gz_encoder.finish().map_err(ArchiveError::io)?;
    Ok(())
}

/// 创建 `.tar.bz2`。
pub fn create_tar_bz2(sources: &[PathBuf], archive_path: &Path) -> Result<(), ArchiveError> {
    let file = File::create(archive_path).map_err(ArchiveError::io)?;
    let bz_encoder = BzEncoder::new(file, bzip2::Compression::default());
    let builder = append_sources(Builder::new(bz_encoder), sources)?;
    let bz_encoder = builder
        .into_inner()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    bz_encoder.finish().map_err(ArchiveError::io)?;
    Ok(())
}

/// 创建 `.tar.xz`。
pub fn create_tar_xz(sources: &[PathBuf], archive_path: &Path) -> Result<(), ArchiveError> {
    let file = File::create(archive_path).map_err(ArchiveError::io)?;
    let xz_encoder = XzEncoder::new(file, 6);
    let builder = append_sources(Builder::new(xz_encoder), sources)?;
    let xz_encoder = builder
        .into_inner()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;
    xz_encoder.finish().map_err(ArchiveError::io)?;
    Ok(())
}

/// 按格式创建 TAR 系列归档。
pub fn create_tar_format(
    sources: &[PathBuf],
    archive_path: &Path,
    format: ArchiveFormat,
) -> Result<(), ArchiveError> {
    match format {
        ArchiveFormat::Tar => create_tar(sources, archive_path),
        ArchiveFormat::TarGz => create_tar_gz(sources, archive_path),
        ArchiveFormat::TarBz2 => create_tar_bz2(sources, archive_path),
        ArchiveFormat::TarXz => create_tar_xz(sources, archive_path),
        _ => Err(ArchiveError::other("非 TAR 可写格式")),
    }
}

fn existing_tar_entry_names(
    archive_path: &Path,
    format: ArchiveFormat,
) -> Result<HashSet<String>, ArchiveError> {
    let listed = list_tar(archive_path, "", format)?;
    Ok(listed
        .into_iter()
        .map(|e| e.path.trim_end_matches('/').to_string())
        .collect())
}

fn copy_tar_archive_to_builder<W: Write>(
    archive_path: &Path,
    format: ArchiveFormat,
    builder: &mut Builder<W>,
) -> Result<(), ArchiveError> {
    let compression = tar_compression_for(format)?;
    let reader = open_tar_reader(archive_path, compression)?;
    let mut archive = Archive::new(reader);
    let tar_entries = archive
        .entries()
        .map_err(|e| ArchiveError::parse(e.to_string()))?;

    for tar_entry in tar_entries {
        let mut tar_entry = tar_entry.map_err(|e| ArchiveError::parse(e.to_string()))?;
        let raw_path = tar_entry
            .path()
            .map_err(|e| ArchiveError::parse(e.to_string()))?
            .to_string_lossy()
            .to_string();
        let clean_path = raw_path.strip_prefix("./").unwrap_or(&raw_path).to_string();
        reject_link_entry(tar_entry.header().entry_type(), &clean_path)?;
        let header = tar_entry.header().clone();
        builder
            .append(&header, &mut tar_entry)
            .map_err(|e| ArchiveError::parse(e.to_string()))?;
    }
    Ok(())
}

fn add_named_sources_to_tar<W: Write>(
    builder: &mut Builder<W>,
    entries: &[(String, PathBuf)],
    existing: &mut HashSet<String>,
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
                    builder
                        .append_dir_all(&final_name, path)
                        .map_err(|e| ArchiveError::parse(e.to_string()))?;
                } else {
                    let mut f = File::open(path).map_err(ArchiveError::io)?;
                    builder
                        .append_file(&final_name, &mut f)
                        .map_err(|e| ArchiveError::parse(e.to_string()))?;
                }
            }
            continue;
        }

        let final_name = autorename_in_set(archive_name, existing);
        existing.insert(final_name.clone());
        let mut f = File::open(disk_path).map_err(ArchiveError::io)?;
        builder
            .append_file(&final_name, &mut f)
            .map_err(|e| ArchiveError::parse(e.to_string()))?;
    }
    Ok(())
}

fn repack_tar_with_new_entries(
    existing_archive: &Path,
    entries: &[(String, PathBuf)],
    format: ArchiveFormat,
    temp_path: &Path,
) -> Result<(), ArchiveError> {
    let compression = tar_compression_for(format)?;
    let mut existing_names = existing_tar_entry_names(existing_archive, format)?;

    match compression {
        TarCompression::Plain => {
            let file = File::create(temp_path).map_err(ArchiveError::io)?;
            let mut builder = Builder::new(file);
            copy_tar_archive_to_builder(existing_archive, format, &mut builder)?;
            add_named_sources_to_tar(&mut builder, entries, &mut existing_names)?;
            builder
                .into_inner()
                .map_err(|e| ArchiveError::parse(e.to_string()))?;
        }
        TarCompression::Gz => {
            let file = File::create(temp_path).map_err(ArchiveError::io)?;
            let gz_encoder = GzEncoder::new(file, Compression::default());
            let mut builder = Builder::new(gz_encoder);
            copy_tar_archive_to_builder(existing_archive, format, &mut builder)?;
            add_named_sources_to_tar(&mut builder, entries, &mut existing_names)?;
            let gz_encoder = builder
                .into_inner()
                .map_err(|e| ArchiveError::parse(e.to_string()))?;
            gz_encoder.finish().map_err(ArchiveError::io)?;
        }
        TarCompression::Bz2 => {
            let file = File::create(temp_path).map_err(ArchiveError::io)?;
            let bz_encoder = BzEncoder::new(file, bzip2::Compression::default());
            let mut builder = Builder::new(bz_encoder);
            copy_tar_archive_to_builder(existing_archive, format, &mut builder)?;
            add_named_sources_to_tar(&mut builder, entries, &mut existing_names)?;
            let bz_encoder = builder
                .into_inner()
                .map_err(|e| ArchiveError::parse(e.to_string()))?;
            bz_encoder.finish().map_err(ArchiveError::io)?;
        }
        TarCompression::Xz => {
            let file = File::create(temp_path).map_err(ArchiveError::io)?;
            let xz_encoder = XzEncoder::new(file, 6);
            let mut builder = Builder::new(xz_encoder);
            copy_tar_archive_to_builder(existing_archive, format, &mut builder)?;
            add_named_sources_to_tar(&mut builder, entries, &mut existing_names)?;
            let xz_encoder = builder
                .into_inner()
                .map_err(|e| ArchiveError::parse(e.to_string()))?;
            xz_encoder.finish().map_err(ArchiveError::io)?;
        }
    }
    Ok(())
}

/// 向已有 TAR 系列归档追加条目（读全量重打包 + temp + rename）。
pub fn append_to_tar_format(
    existing_archive: &Path,
    sources: &[PathBuf],
    format: ArchiveFormat,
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
    append_named_to_tar_format(existing_archive, &named, format)
}

/// 向已有 TAR 系列归档追加指定归档内路径名的条目。
pub fn append_named_to_tar_format(
    existing_archive: &Path,
    entries: &[(String, PathBuf)],
    format: ArchiveFormat,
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
    tar_compression_for(format)?;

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

    repack_tar_with_new_entries(existing_archive, entries, format, &temp_path)?;
    std::fs::rename(&temp_path, existing_archive).map_err(ArchiveError::io)?;
    Ok(())
}


#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::setup_fixture_tree;
    use tempfile::TempDir;


    #[test]
    fn tar_append_preserves_existing_and_autorenames() {
        let tmp = TempDir::new().unwrap();
        setup_fixture_tree(&tmp);
        let archive = tmp.path().join("test.tar");
        let hello1 = tmp.path().join("hello.txt");
        create_tar(std::slice::from_ref(&hello1), &archive).unwrap();

        let hello2 = tmp.path().join("hello2.txt");
        std::fs::write(&hello2, "Second").unwrap();
        append_to_tar_format(&archive, &[hello2], ArchiveFormat::Tar).unwrap();

        let listed = list_tar(&archive, "", ArchiveFormat::Tar).unwrap();
        let names: Vec<_> = listed.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"hello2.txt"));

        append_to_tar_format(&archive, &[hello1], ArchiveFormat::Tar).unwrap();
        let listed = list_tar(&archive, "", ArchiveFormat::Tar).unwrap();
        let names: Vec<_> = listed.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"hello (2).txt"));
    }

    #[test]
    fn tar_bz2_round_trip() {
        let tmp = TempDir::new().unwrap();
        setup_fixture_tree(&tmp);
        let archive = tmp.path().join("test.tar.bz2");
        let sources = vec![tmp.path().join("hello.txt")];
        create_tar_bz2(&sources, &archive).unwrap();
        let entries = list_tar(&archive, "", ArchiveFormat::TarBz2).unwrap();
        assert!(entries.iter().any(|e| e.name == "hello.txt"));
    }

    #[test]
    fn tar_xz_round_trip_extract() {
        let tmp = TempDir::new().unwrap();
        setup_fixture_tree(&tmp);
        let archive = tmp.path().join("test.tar.xz");
        let out = tmp.path().join("out");
        let sources = vec![tmp.path().join("hello.txt")];
        create_tar_xz(&sources, &archive).unwrap();
        extract_tar(&archive, &out, None, ArchiveFormat::TarXz).unwrap();
        let content = std::fs::read_to_string(out.join("hello.txt")).unwrap();
        assert_eq!(content, "Hello World");
    }

    #[test]
    fn tar_gz_round_trip() {
        let tmp = TempDir::new().unwrap();
        setup_fixture_tree(&tmp);
        let archive = tmp.path().join("test.tar.gz");
        let sources = vec![tmp.path().join("hello.txt"), tmp.path().join("subdir")];
        create_tar_gz(&sources, &archive).unwrap();
        let entries = list_tar(&archive, "", ArchiveFormat::TarGz).unwrap();
        let names: Vec<_> = entries.iter().map(|e| e.name.as_str()).collect();
        assert!(names.contains(&"hello.txt"));
        assert!(names.contains(&"subdir"));
    }

    #[test]
    #[cfg(unix)]
    fn tar_symlink_rejected_on_list() {
        use std::os::unix::fs::symlink;

        let tmp = TempDir::new().unwrap();
        let target = tmp.path().join("target.txt");
        std::fs::write(&target, "x").unwrap();
        let link = tmp.path().join("the-link");
        symlink(&target, &link).unwrap();

        let archive = tmp.path().join("links.tar");
        let file = std::fs::File::create(&archive).unwrap();
        let mut builder = tar::Builder::new(file);
        let mut header = tar::Header::new_gnu();
        header.set_path("evil-link").unwrap();
        header.set_link_name("target.txt").unwrap();
        header.set_entry_type(tar::EntryType::Symlink);
        header.set_size(0);
        header.set_cksum();
        builder.append(&header, &[] as &[u8]).unwrap();
        builder.into_inner().unwrap();

        assert!(matches!(
            list_tar(&archive, "", ArchiveFormat::Tar),
            Err(ArchiveError::SymlinkRejected { .. })
        ));
    }
}
