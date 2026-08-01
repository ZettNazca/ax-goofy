//! `ArchiveBackend` 枚举与 trait 门面。

use std::path::{Path, PathBuf};

use crate::detect::{detect_format, ArchiveFormat};
use crate::entry::ArchiveEntry;
use crate::error::ArchiveError;
use crate::rar_backend::{create_rar, extract_rar, list_rar};
use crate::sevenz_backend::{create_7z, extract_7z, list_7z};
use crate::tar_backend::{append_to_tar_format, create_tar_format, extract_tar, list_tar};
use crate::zip_backend::{append_to_zip, create_zip, extract_zip, list_zip};

/// P0 归档后端（V0：`enum` 而非 `Box<dyn>`）。
#[derive(Debug, Clone)]
pub enum ArchiveBackend {
    Zip { path: PathBuf },
    Tar {
        path: PathBuf,
        format: ArchiveFormat,
    },
    /// S3：7z（可新建；不可追加）。
    SevenZ { path: PathBuf },
    /// S4：RAR（可新建；不可追加）。
    Rar { path: PathBuf },
}

/// 只读：列表 + 解压。
pub trait ArchiveReader {
    fn list(&self, inner_dir: &str) -> Result<Vec<ArchiveEntry>, ArchiveError>;
    fn extract(&self, dest: &Path, entries: Option<&[String]>) -> Result<(), ArchiveError>;
}

/// 可写：创建归档。
pub trait ArchiveWriter {
    fn create(&self, sources: &[PathBuf], dest: &Path) -> Result<(), ArchiveError>;
}

impl ArchiveReader for ArchiveBackend {
    fn list(&self, inner_dir: &str) -> Result<Vec<ArchiveEntry>, ArchiveError> {
        match self {
            Self::Zip { path } => list_zip(path, inner_dir),
            Self::Tar { path, format } => list_tar(path, inner_dir, *format),
            Self::SevenZ { path } => list_7z(path, inner_dir),
            Self::Rar { path } => list_rar(path, inner_dir),
        }
    }

    fn extract(&self, dest: &Path, entries: Option<&[String]>) -> Result<(), ArchiveError> {
        match self {
            Self::Zip { path } => extract_zip(path, dest, entries),
            Self::Tar { path, format } => extract_tar(path, dest, entries, *format),
            Self::SevenZ { path } => extract_7z(path, dest, entries),
            Self::Rar { path } => extract_rar(path, dest, entries),
        }
    }
}

impl ArchiveWriter for ArchiveBackend {
    fn create(&self, sources: &[PathBuf], dest: &Path) -> Result<(), ArchiveError> {
        match self {
            Self::Zip { .. } => create_zip(sources, dest),
            Self::Tar { format, .. } => create_tar_format(sources, dest, *format),
            Self::SevenZ { .. } => create_7z(sources, dest),
            Self::Rar { .. } => create_rar(sources, dest),
        }
    }
}

/// 检测格式并打开后端（单次 command 生命周期内使用）。
pub fn open_backend(path: &Path) -> Result<ArchiveBackend, ArchiveError> {
    let format = detect_format(path)?;
    let path_buf = path.to_path_buf();
    Ok(match format {
        ArchiveFormat::Zip => ArchiveBackend::Zip { path: path_buf },
        ArchiveFormat::SevenZ => ArchiveBackend::SevenZ { path: path_buf },
        ArchiveFormat::Rar => ArchiveBackend::Rar { path: path_buf },
        ArchiveFormat::TarGz
        | ArchiveFormat::TarBz2
        | ArchiveFormat::TarXz
        | ArchiveFormat::Tar => ArchiveBackend::Tar {
            path: path_buf,
            format,
        },
    })
}

/// 按压缩格式标签创建新归档（目标路径决定扩展名）。
pub fn create_backend_for_format(
    format: ArchiveFormat,
    dest: &Path,
) -> Result<ArchiveBackend, ArchiveError> {
    let path_buf = dest.to_path_buf();
    match format {
        ArchiveFormat::Zip => Ok(ArchiveBackend::Zip { path: path_buf }),
        ArchiveFormat::SevenZ => Ok(ArchiveBackend::SevenZ { path: path_buf }),
        ArchiveFormat::Rar => Ok(ArchiveBackend::Rar { path: path_buf }),
        f @ (ArchiveFormat::TarGz
        | ArchiveFormat::TarBz2
        | ArchiveFormat::TarXz
        | ArchiveFormat::Tar) => Ok(ArchiveBackend::Tar {
            path: path_buf,
            format: f,
        }),
    }
}

/// 向已有归档追加本地文件（P1；7z/rar 不支持）。
pub fn append_to_archive(
    format: ArchiveFormat,
    existing: &Path,
    sources: &[PathBuf],
) -> Result<(), ArchiveError> {
    if !format.supports_append() {
        return Err(ArchiveError::other("该归档格式不支持追加"));
    }
    match format {
        ArchiveFormat::Zip => append_to_zip(existing, sources),
        ArchiveFormat::TarGz
        | ArchiveFormat::TarBz2
        | ArchiveFormat::TarXz
        | ArchiveFormat::Tar => append_to_tar_format(existing, sources, format),
        ArchiveFormat::SevenZ | ArchiveFormat::Rar => {
            Err(ArchiveError::other("该归档格式不支持追加"))
        }
    }
}

/// 向已有归档追加指定归档内路径名的条目（归档互拷）。
pub fn append_named_to_archive(
    format: ArchiveFormat,
    existing: &Path,
    entries: &[(String, PathBuf)],
) -> Result<(), ArchiveError> {
    if !format.supports_append() {
        return Err(ArchiveError::other("该归档格式不支持追加"));
    }
    match format {
        ArchiveFormat::Zip => crate::zip_backend::append_named_to_zip(existing, entries),
        ArchiveFormat::TarGz
        | ArchiveFormat::TarBz2
        | ArchiveFormat::TarXz
        | ArchiveFormat::Tar => {
            crate::tar_backend::append_named_to_tar_format(existing, entries, format)
        }
        ArchiveFormat::SevenZ | ArchiveFormat::Rar => {
            Err(ArchiveError::other("该归档格式不支持追加"))
        }
    }
}

