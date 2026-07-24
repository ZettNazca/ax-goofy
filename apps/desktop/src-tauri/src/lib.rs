mod commands;

use commands::drive_commands::list_drives;
use commands::file_ops::{
    cancel_op, copy_files, create_dir, delete_files, move_files, rename_file, resolve_conflict,
    CancelRegistry, ConflictWaiter,
};
use commands::fs_commands::{get_home_dir, list_dir};
use commands::shell_commands::{execute_command, kill_process, open_terminal, ProcessTable};
use commands::rename_commands::{execute_rename, preview_rename, undo_last_rename, RenameUndoStore};
use commands::search_commands::{cancel_search, search_files, SearchCancelRegistry};
use commands::bookmark_commands::{
    export_bookmarks, import_bookmarks, load_bookmarks, save_bookmarks, validate_bookmark_path,
};
use commands::viewer_commands::{
    get_file_metadata, open_with_default, read_file_hex, read_file_text,
};
use commands::archive_commands::{compress_files, extract_archive, list_archive};
use commands::sync_commands::{compare_directories, compare_files, sync_directories};
use commands::config_commands::{load_config, reset_config, save_config};
use commands::remote_commands::{
    connect_remote, disconnect_remote, list_remote_dir, remote_download, remote_upload,
    RemoteSessionStore,
};
use explorasa_core_ops::OpStrategyRegistry;
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::Emitter;

/// 构建原生应用菜单（多语言菜单内容未来可通过前端事件动态切换）
fn build_menu(app: &tauri::AppHandle) -> Result<tauri::menu::Menu<tauri::Wry>, tauri::Error> {
    let file_new_tab = MenuItemBuilder::with_id("new-tab", "New Tab")
        .accelerator("CmdOrCtrl+N")
        .build(app)?;
    let file_open = MenuItemBuilder::with_id("open", "Open...")
        .accelerator("CmdOrCtrl+O")
        .build(app)?;
    let file_save = MenuItemBuilder::with_id("save", "Save")
        .accelerator("CmdOrCtrl+S")
        .build(app)?;

    let file_menu = SubmenuBuilder::new(app, "File")
        .items(&[
            &file_new_tab,
            &file_open,
            &file_save,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::quit(app, Some("Quit"))?,
        ])
        .build()?;

    let edit_menu = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .separator()
        .select_all()
        .build()?;

    let view_reload = MenuItemBuilder::with_id("reload", "Reload")
        .accelerator("CmdOrCtrl+R")
        .build(app)?;
    let view_fullscreen = MenuItemBuilder::with_id("toggle-fullscreen", "Toggle Full Screen")
        .accelerator("F11")
        .build(app)?;

    let view_menu = SubmenuBuilder::new(app, "View")
        .items(&[&view_reload, &view_fullscreen])
        .build()?;

    let tools_settings = MenuItemBuilder::with_id("open-settings", "Settings…")
        .accelerator("CmdOrCtrl+,")
        .build(app)?;

    let tools_menu = SubmenuBuilder::new(app, "Tools")
        .items(&[&tools_settings])
        .build()?;

    let net_connect = MenuItemBuilder::with_id("remote-connect", "连接远程...")
        .accelerator("CmdOrCtrl+Shift+F")
        .build(app)?;

    let net_menu = SubmenuBuilder::new(app, "网络")
        .items(&[&net_connect])
        .build()?;

    let menu = MenuBuilder::new(app)
        .items(&[&file_menu, &edit_menu, &view_menu, &tools_menu, &net_menu])
        .build()?;

    Ok(menu)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_os::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let menu = build_menu(app.handle())?;
            app.set_menu(menu)?;

            let handle = app.handle().clone();
            app.on_menu_event(move |_app, event| {
                let action = event.id().0.as_str();
                match action {
                    "reload" | "toggle-fullscreen" | "new-tab" | "open" | "save" | "open-settings" | "remote-connect" => {
                        let _ = handle.emit("menu-action", action);
                    }
                    _ => {}
                }
            });

            Ok(())
        })
        .manage(CancelRegistry::new())
        .manage(ConflictWaiter::new())
        .manage(OpStrategyRegistry::new())
        .manage(SearchCancelRegistry::new())
        .manage(ProcessTable::new())
        .manage(RenameUndoStore::new())
        .manage(RemoteSessionStore::new())
        .invoke_handler(tauri::generate_handler![
            list_dir,
            list_drives,
            get_home_dir,
            copy_files,
            move_files,
            delete_files,
            rename_file,
            create_dir,
            cancel_op,
            resolve_conflict,
            search_files,
            cancel_search,
            execute_command,
            kill_process,
            open_terminal,
            load_bookmarks,
            save_bookmarks,
            validate_bookmark_path,
            export_bookmarks,
            import_bookmarks,
            read_file_text,
            read_file_hex,
            get_file_metadata,
            open_with_default,
            list_archive,
            extract_archive,
            compress_files,
            preview_rename,
            execute_rename,
            undo_last_rename,
            load_config,
            save_config,
            reset_config,
            compare_directories,
            sync_directories,
            compare_files,
            connect_remote,
            disconnect_remote,
            list_remote_dir,
            remote_upload,
            remote_download,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
