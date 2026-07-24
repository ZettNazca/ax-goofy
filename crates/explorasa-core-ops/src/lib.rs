//! Core file operation structures and utility types.

mod op_strategy;
mod symlink_guard;

pub use op_strategy::{split_conflict_choice, OpStrategyRegistry};
pub use symlink_guard::SymlinkCycleGuard;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum FileOpType {
    Copy,
    Move,
    Delete,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PendingOp {
    pub id: String,
    pub op_type: FileOpType,
    pub sources: Vec<String>,
    pub dest_dir: String,
}
