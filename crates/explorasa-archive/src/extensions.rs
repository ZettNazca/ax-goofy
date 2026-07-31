//! 支持的归档扩展名 SSOT（长后缀优先匹配）。

/// 支持的归档扩展名（小写、含点；长后缀须排在短后缀前）。
pub const SUPPORTED_ARCHIVE_EXTENSIONS: &[&str] = &[
    ".tar.gz",
    ".tar.bz2",
    ".tar.xz",
    ".tgz",
    ".tar",
    ".zip",
    ".7z",
    ".rar",
];

/// 按 RFC 长后缀优先规则，从文件名解析扩展名。
pub fn extension_from_name(name: &str) -> Option<&'static str> {
    let lower = name.to_lowercase();
    SUPPORTED_ARCHIVE_EXTENSIONS
        .iter()
        .find(|ext| lower.ends_with(*ext))
        .copied()
}
