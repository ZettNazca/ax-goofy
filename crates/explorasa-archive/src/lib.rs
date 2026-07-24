//! Archive handling domain algorithms (ZIP/TAR).

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VirtualArchiveEntry {
    pub name: String,
    pub is_directory: bool,
    pub size: u64,
}
