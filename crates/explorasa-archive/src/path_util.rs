//! 虚拟路径内条目名与子目录判定。

/// 从归档内完整路径取最后一级显示名。
pub fn entry_display_name(full_path: &str) -> String {
    let trimmed = full_path.trim_end_matches('/');
    trimmed.rsplit('/').next().unwrap_or(trimmed).to_string()
}

/// 判断条目是否为 `inner_dir` 的直接子项（一级）。
pub fn is_direct_child(entry_path: &str, inner_dir: &str) -> bool {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn entry_display_name_cases() {
        assert_eq!(entry_display_name("folder/file.txt"), "file.txt");
        assert_eq!(entry_display_name("folder/sub/"), "sub");
        assert_eq!(entry_display_name("root.txt"), "root.txt");
    }

    #[test]
    fn is_direct_child_cases() {
        assert!(is_direct_child("file.txt", ""));
        assert!(is_direct_child("dir/", ""));
        assert!(!is_direct_child("dir/file.txt", ""));
        assert!(is_direct_child("dir/file.txt", "dir"));
        assert!(is_direct_child("dir/sub/", "dir"));
        assert!(!is_direct_child("dir/sub/file.txt", "dir"));
    }
}
