//! 仅监听两窗格「当前目录」的直接子项变化（非递归整盘），外部改动时通知前端刷新列表。

use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

const DIR_CHANGED_EVENT: &str = "current-dir-changed";
const DEBOUNCE: Duration = Duration::from_millis(300);
const LOOP_SLEEP: Duration = Duration::from_millis(50);

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct DirChangedPayload {
    path: String,
}

enum WatchCommand {
    Sync {
        pane0: Option<String>,
        pane1: Option<String>,
    },
}

/// 后台目录监听句柄；通过 `sync_current_dir_watches` 更新目标路径。
pub struct DirWatchHandle {
    tx: Mutex<Sender<WatchCommand>>,
}

impl DirWatchHandle {
    pub fn spawn(app: AppHandle) -> Self {
        let (tx, rx) = mpsc::channel();
        thread::spawn(move || run_watch_loop(app, rx));
        Self {
            tx: Mutex::new(tx),
        }
    }

    pub fn sync(
        &self,
        pane0: Option<String>,
        pane1: Option<String>,
    ) -> Result<(), String> {
        self.tx
            .lock()
            .map_err(|_| "dir watch channel poisoned".to_string())?
            .send(WatchCommand::Sync { pane0, pane1 })
            .map_err(|e| format!("dir watch channel closed: {e}"))
    }
}

#[tauri::command]
pub fn sync_current_dir_watches(
    handle: State<'_, DirWatchHandle>,
    pane0: Option<String>,
    pane1: Option<String>,
) -> Result<(), String> {
    handle.sync(pane0, pane1)
}

fn run_watch_loop(app: AppHandle, cmd_rx: Receiver<WatchCommand>) {
    let (fs_tx, fs_rx) = mpsc::channel();
    let mut pane_paths: [Option<PathBuf>; 2] = [None, None];
    let mut watchers: [Option<RecommendedWatcher>; 2] = [None, None];
    let mut last_emit: HashMap<String, Instant> = HashMap::new();

    loop {
        while let Ok(cmd) = cmd_rx.try_recv() {
            let WatchCommand::Sync { pane0, pane1 } = cmd;
            update_pane_watch(0, pane0, &fs_tx, &mut pane_paths, &mut watchers);
            update_pane_watch(1, pane1, &fs_tx, &mut pane_paths, &mut watchers);
        }

        while let Ok(res) = fs_rx.try_recv() {
            match res {
                Ok(event) => emit_if_listing_changed(&app, &event, &pane_paths, &mut last_emit),
                Err(err) => log::warn!("dir watch error: {err}"),
            }
        }

        thread::sleep(LOOP_SLEEP);
    }
}

fn update_pane_watch(
    pane: usize,
    path: Option<String>,
    fs_tx: &Sender<notify::Result<Event>>,
    pane_paths: &mut [Option<PathBuf>; 2],
    watchers: &mut [Option<RecommendedWatcher>; 2],
) {
    watchers[pane] = None;
    pane_paths[pane] = None;

    let Some(raw) = path else {
        return;
    };
    if !is_local_watch_target(&raw) {
        return;
    }

    let dir = PathBuf::from(&raw);
    if !dir.is_dir() {
        log::debug!("skip dir watch (not a directory): {raw}");
        return;
    }

    let tx = fs_tx.clone();
    let watcher = match RecommendedWatcher::new(
        move |res| {
            let _ = tx.send(res);
        },
        Config::default(),
    ) {
        Ok(w) => w,
        Err(err) => {
            log::warn!("dir watch init failed for {raw}: {err}");
            return;
        }
    };

    let mut active = watcher;
    if let Err(err) = active.watch(&dir, RecursiveMode::Recursive) {
        log::warn!("dir watch failed for {raw}: {err}");
        return;
    }

    watchers[pane] = Some(active);
    pane_paths[pane] = Some(dir);
}

fn is_local_watch_target(path: &str) -> bool {
    !path.starts_with("remote://")
}

/// 当前目录列表只关心 watched 目录本身及其直接子项（不递归子目录内改动）。
pub(crate) fn is_listing_change_for_dir(watched: &Path, event_path: &Path) -> bool {
    if event_path == watched {
        return true;
    }
    event_path.parent() == Some(watched)
}

fn emit_if_listing_changed(
    app: &AppHandle,
    event: &Event,
    pane_paths: &[Option<PathBuf>; 2],
    last_emit: &mut HashMap<String, Instant>,
) {
    for event_path in &event.paths {
        for watched in pane_paths.iter().flatten() {
            if !is_listing_change_for_dir(watched, event_path) {
                continue;
            }
            let key = watched.to_string_lossy().to_string();
            let now = Instant::now();
            if let Some(prev) = last_emit.get(&key) {
                if now.duration_since(*prev) < DEBOUNCE {
                    continue;
                }
            }
            last_emit.insert(key.clone(), now);
            let payload = DirChangedPayload { path: key };
            let _ = app.emit(DIR_CHANGED_EVENT, &payload);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    #[test]
    fn listing_change_matches_direct_child() {
        let watched = Path::new("/tmp/demo");
        assert!(is_listing_change_for_dir(
            watched,
            Path::new("/tmp/demo/new.txt")
        ));
    }

    #[test]
    fn listing_change_ignores_nested_grandchild() {
        let watched = Path::new("/tmp/demo");
        assert!(!is_listing_change_for_dir(
            watched,
            Path::new("/tmp/demo/sub/file.txt")
        ));
    }

    #[test]
    fn remote_paths_are_not_watch_targets() {
        assert!(!is_local_watch_target("remote://sess/home"));
        assert!(is_local_watch_target("/Users/me/Documents"));
    }
}
