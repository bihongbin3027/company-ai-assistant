use tauri::image::Image;
use tauri::Manager;

// 编译期把 icon.ico 嵌进二进制, 启动时用 image crate 解码成 RGBA
// 这样 dev 和 prod 窗口都能看到自定义图标, 不依赖打包
const WINDOW_ICON: &[u8] = include_bytes!("../icons/icon.ico");

/// 解码 .ico 并 set 到主窗口。失败只打日志, 不阻塞启动。
fn apply_window_icon(window: &tauri::WebviewWindow) {
    match image::load_from_memory(WINDOW_ICON) {
        Ok(img) => {
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let icon = Image::new_owned(rgba.into_raw(), w, h);
            if let Err(e) = window.set_icon(icon) {
                eprintln!("[tauri] set_icon 失败: {e}");
            }
        }
        Err(e) => eprintln!("[tauri] 解析 icon.ico 失败: {e}"),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                apply_window_icon(&window);

                #[cfg(debug_assertions)]
                window.open_devtools();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
