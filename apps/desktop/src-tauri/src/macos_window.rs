//! macOS 窗口标题栏：强制 Overlay + 隐藏原生标题文字，让前端 CustomTitleBar 绘制顶栏。

use tauri::{App, Manager, TitleBarStyle};

/// 配置主窗口标题栏样式（仅 macOS 生效）。
pub fn configure_main_window_title_bar(app: &App) {
    #[cfg(target_os = "macos")]
    {
        if let Some(window) = app.get_webview_window("main") {
            if let Err(err) = window.set_title_bar_style(TitleBarStyle::Overlay) {
                log::warn!("set_title_bar_style(Overlay) failed: {err}");
            }
            // hiddenTitle 在部分系统版本仍显示居中标题，清空窗口标题兜底。
            if let Err(err) = window.set_title("") {
                log::warn!("set_title(\"\") failed: {err}");
            }
        }
    }

    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
    }
}
