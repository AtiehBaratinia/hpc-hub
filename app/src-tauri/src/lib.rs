//! HPC Hub's window. The Python backend runs as a child process (backend.rs) and talks JSON-RPC with the UI;
//! terminals run in PTYs (pty.rs). See docs/design/tauri.md.

mod links;
mod app_menu;
mod hostenv;
mod backend;
pub mod fonts;
mod pty;
mod quickfix;
mod screen_fit;
mod sso;
mod window_crash;

use tauri::{Manager, RunEvent};

/// Before an update is installed: stop the backend, so the installer can replace its program (Windows can't replace
/// a running .exe). Connections on the cluster (tmux, jobs) keep running; the new version picks them up.
#[tauri::command]
fn update_ready(app: tauri::AppHandle) {
    backend::stop(&app);
}

/// The beta channel's update file: a rolling pre-release, which the normal check (releases/latest) never sees.
const BETA_UPDATES: &str = "https://github.com/bavanDA/hpc-hub/releases/download/beta/latest.json";

/// With Beta updates on, the newest beta, if newer than this version. Answers what the updater plugin's own check
/// answers (the update kept in the resources table under rid), so the window downloads and installs it the same way.
#[tauri::command]
async fn check_beta_update(webview: tauri::Webview) -> Result<Option<serde_json::Value>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let url = tauri::Url::parse(BETA_UPDATES).map_err(|e| e.to_string())?;
    let updater = webview.updater_builder().endpoints(vec![url]).map_err(|e| e.to_string())?
        .build().map_err(|e| e.to_string())?;
    let update = updater.check().await.map_err(|e| e.to_string())?;
    Ok(update.map(|u| offer(&webview, u)))
}

/// Install again: this very version (or a newer one) over itself, when an update didn't finish and left an older
/// backend next to this window (app/src/components/app/unfinishedUpdate.ts). The plugin's own check offers only a
/// newer version, so this one also takes the same one. With Beta updates on the beta's file first, then the
/// release's; the first that has this version or a newer one.
#[tauri::command]
async fn check_reinstall(webview: tauri::Webview, beta: bool) -> Result<Option<serde_json::Value>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let mut files = vec![];
    if beta {
        files.push(Some(tauri::Url::parse(BETA_UPDATES).map_err(|e| e.to_string())?));
    }
    files.push(None); // the release's file, from tauri.conf.json
    let mut last = Ok(None);
    for file in files {
        let mut builder = webview.updater_builder().version_comparator(|current, remote| remote.version >= current);
        if let Some(url) = file {
            builder = builder.endpoints(vec![url]).map_err(|e| e.to_string())?;
        }
        let updater = builder.build().map_err(|e| e.to_string())?;
        match updater.check().await {
            Ok(Some(u)) => return Ok(Some(offer(&webview, u))),
            Ok(None) => last = Ok(None),
            Err(e) => last = Err(e.to_string()),
        }
    }
    last
}

/// An update, as the window's Update class takes it: kept in the resources table, the window gets its rid.
fn offer(webview: &tauri::Webview, update: tauri_plugin_updater::Update) -> serde_json::Value {
    let mut found = serde_json::json!({
        "currentVersion": update.current_version, "version": update.version, "date": null,
        "body": update.body, "rawJson": update.raw_json,
    });
    found["rid"] = webview.resources_table().add(update).into();
    found
}

/// HPC Hub's window, back in front: not minimized, shown, focused. Opening HPC Hub again while it runs does this
/// instead of starting a second copy (which could only say "already open": two would fight over the clusters).
fn bring_back(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut context = tauri::generate_context!();
    let fix = quickfix::apply(&mut context);
    tauri::Builder::default()
        // first, so a second copy hands over to this one and quits before it starts anything of its own
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| bring_back(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        // macOS: a click in the app's menu bar goes to the page, which runs the command (app_menu.rs)
        .on_menu_event(|app, event| app_menu::clicked(app, event.id().as_ref()))
        .manage(pty::Ptys::default())
        .manage(fix)
        .setup(|app| {
            if let Some(fix) = app.state::<Option<quickfix::QuickFix>>().inner() {
                fix.begin(); // this copy runs: a second one has handed over and quit before setup
            }
            screen_fit::fit_main(app.handle()); // before it shows: never taller than the room above the taskbar
            window_crash::watch(app); // the window comes back when the process drawing it dies
            let backend = backend::start(app.handle())?;
            app.manage(backend);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            backend::rpc_send,
            pty::pty_open,
            pty::pty_write,
            pty::pty_resize,
            pty::pty_close,
            sso::sso_open,
            sso::sso_show,
            sso::sso_close,
            app_menu::set_app_menu,
            links::open_url,
            update_ready,
            check_beta_update,
            check_reinstall,
            quickfix::quick_fix_started,
            window_crash::window_restarted
        ])
        .build(context)
        .expect("error while building HPC Hub")
        .run(|app, event| match event {
            RunEvent::Exit => backend::stop(app),
            // macOS: clicking the Dock icon of the running app
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => bring_back(app),
            _ => {}
        });
}
