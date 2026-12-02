//! Links open in the browser in front, not behind HPC Hub (2026-12-02, owner: "the tab will be open in background").
//!
//! On Wayland (GNOME, KDE) a program may only take the focus with a token from the window the person is using. The
//! opener plugin starts the browser without one, so GNOME opened the tab behind HPC Hub and only said "Chrome is
//! ready". On Linux the link goes through GTK with HPC Hub's own window, which hands the browser that token (X11 gets
//! the same through the startup notification). Windows and macOS bring the browser forward already: the opener.

/// Only web links: this is not a way to start programs or open files.
pub fn is_web(url: &str) -> bool {
    let lower = url.trim_start().to_ascii_lowercase();
    lower.starts_with("https://") || lower.starts_with("http://")
}

#[tauri::command]
pub async fn open_url(app: tauri::AppHandle, url: String) -> Result<(), String> {
    if !is_web(&url) {
        return Err("only web links open this way".into());
    }
    #[cfg(target_os = "linux")]
    {
        use tauri::Manager;
        if let Some(w) = app.get_webview_window("main") {
            let (tx, rx) = std::sync::mpsc::channel();
            let link = url.clone();
            // GTK only on its own thread; this command runs elsewhere (async), so waiting here is fine
            app.run_on_main_thread(move || {
                let done = w.gtk_window().map_err(|e| e.to_string()).and_then(|win| {
                    gtk::show_uri_on_window(Some(&win), &link, gtk::current_event_time()).map_err(|e| e.to_string())
                });
                let _ = tx.send(done);
            })
            .map_err(|e| e.to_string())?;
            if let Ok(Ok(())) = rx.recv() {
                return Ok(());
            }
            // GTK couldn't (no browser registered with it): the opener, as before
        }
    }
    let _ = &app;
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::is_web;

    #[test]
    fn only_web_links() {
        assert!(is_web("https://github.com/login/device"));
        assert!(is_web("HTTP://127.0.0.1:8080/"));
        for bad in ["file:///etc/passwd", "/home/jdoe/a.html", "javascript:alert(1)", "smb://x", ""] {
            assert!(!is_web(bad), "{bad}");
        }
    }
}
