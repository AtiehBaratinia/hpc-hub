//! The Python backend as a child process: JSON-RPC lines go to its stdin, and every line it prints comes back to
//! the UI as an "rpc" event. Debug builds run `python3 -m hpc_hub.api` from the repository; release builds run
//! the frozen backend that ships next to the app (packaging/build_backend.py). See docs/design/tauri.md.

use std::io::{BufRead, BufReader, ErrorKind, Read, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager, State};

use crate::applog;

pub struct Backend {
    stdin: Arc<Mutex<Option<ChildStdin>>>,
    child: Arc<Mutex<Child>>,
    /// stop() was called: the backend's end is expected, not a crash
    stopping: Arc<AtomicBool>,
}

/// One JSON-RPC message from the UI to the backend.
#[tauri::command]
pub fn rpc_send(line: String, backend: State<Backend>) -> Result<(), String> {
    let mut stdin = applog::lock(&backend.stdin, "the backend's input");
    let stdin = stdin.as_mut().ok_or("The backend has stopped")?;
    writeln!(stdin, "{}", line.trim()).and_then(|_| stdin.flush()).map_err(|e| e.to_string())
}

#[cfg(debug_assertions)]
fn command() -> std::io::Result<Command> {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let python = std::env::var("HPC_HUB_PYTHON")
        .unwrap_or_else(|_| if cfg!(windows) { "python".into() } else { "python3".into() });
    let mut cmd = Command::new(python);
    cmd.args(["-m", "hpc_hub.api"]).current_dir(root);
    Ok(cmd)
}

#[cfg(not(debug_assertions))]
fn command() -> std::io::Result<Command> {
    // Tauri installs bundle.externalBin next to the app's own executable, without the target triple
    let name = format!("hpc-hub-backend{}", std::env::consts::EXE_SUFFIX);
    Ok(Command::new(std::env::current_exe()?.with_file_name(name)))
}

fn override_backend(exe: Option<std::ffi::OsString>) -> Option<std::ffi::OsString> {
    exe.filter(|_| cfg!(debug_assertions))
}

pub fn start(app: &AppHandle) -> std::io::Result<Backend> {
    // HPC_HUB_BACKEND: run a frozen backend from a debug build too. Never in a release build: anything that can
    // set your environment could otherwise have HPC Hub start its program with your logins.
    let mut cmd = match override_backend(std::env::var_os("HPC_HUB_BACKEND")) {
        Some(exe) => Command::new(exe),
        None => command()?,
    };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: no console flashing up next to the app
    }
    // where openconnect and the VPN helper ship (hpc_hub/core/paths.py resources_dir)
    if let Ok(dir) = app.path().resource_dir() {
        cmd.env("HPC_HUB_RESOURCES", dir);
    }
    // quick fixes: where they're kept, and the one in use (quickfix.rs)
    if let Some(fix) = app.try_state::<Option<crate::quickfix::QuickFix>>() {
        for (key, value) in fix.inner().iter().flat_map(|f| f.backend_env()) {
            cmd.env(key, value);
        }
    }
    // the program's file name only: its folder has your user name in it
    let program = std::path::Path::new(cmd.get_program()).file_name().map(|n| n.to_string_lossy().into_owned());
    let program = program.unwrap_or_default();
    let mut child = cmd.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::inherit()).spawn().map_err(|e| {
        applog::note(&format!("the backend ({program}) couldn't start: {e}"));
        e
    })?;
    let (Some(stdout), Some(stdin)) = (child.stdout.take(), child.stdin.take()) else {
        let _ = child.kill(); // quiet: it is useless without its pipes; the error below says why
        return Err(std::io::Error::other("the backend started without its pipes"));
    };
    applog::note(&format!("the backend ({program}) started, process {}", child.id()));
    let backend = Backend {
        stdin: Arc::new(Mutex::new(Some(stdin))),
        child: Arc::new(Mutex::new(child)),
        stopping: Arc::new(AtomicBool::new(false)),
    };
    let (child, stdin, stopping) = (backend.child.clone(), backend.stdin.clone(), backend.stopping.clone());
    let handle = app.clone();
    std::thread::spawn(move || {
        let mut told = false;
        read_until_end(stdout, &child, &stdin, &stopping, |line| {
            // an argv the backend made for a terminal: the window may start it (pty.rs); the page needn't see it
            if let Some(argv) = crate::pty::made_argv(&line) {
                if let Some(ptys) = handle.try_state::<crate::pty::Ptys>() {
                    ptys.allow(argv);
                }
                return;
            }
            if let Err(e) = handle.emit("rpc", line)
                && !std::mem::replace(&mut told, true)
            {
                applog::note(&format!("a message from the backend couldn't reach the page: {e}"));
            }
        });
        if let Err(e) = handle.emit("rpc-closed", ()) {
            applog::note(&format!("the page couldn't be told the backend stopped: {e}"));
        }
    });
    Ok(backend)
}

/// Each line the backend prints, without its line end, until its output ends. A byte that isn't UTF-8 is replaced:
/// it used to end the reading (lines() gives an error there), and the window then heard nothing more from a backend
/// that still ran (2026-12-06). Err only when reading itself failed.
fn pump(out: impl Read, mut line: impl FnMut(String)) -> std::io::Result<()> {
    let mut out = BufReader::new(out);
    let mut buf = Vec::new();
    loop {
        buf.clear();
        match out.read_until(b'\n', &mut buf) {
            Ok(0) => return Ok(()),
            Ok(_) => {
                if buf.last() == Some(&b'\n') {
                    buf.pop();
                    if buf.last() == Some(&b'\r') {
                        buf.pop();
                    }
                }
                line(String::from_utf8_lossy(&buf).into_owned());
            }
            Err(e) if e.kind() == ErrorKind::Interrupted => continue,
            Err(e) => return Err(e),
        }
    }
}

/// The backend's exit status once it has ended. Its output can close a moment before it is gone: waits up to most.
fn exit_status(child: &Mutex<Child>, most: Duration) -> String {
    let deadline = Instant::now() + most;
    loop {
        match applog::lock(child, "the backend process").try_wait() {
            Ok(Some(status)) => return status.to_string(),
            Ok(None) if Instant::now() < deadline => {}
            Ok(None) => return "still running, its output closed".into(),
            Err(e) => return format!("unknown ({e})"),
        }
        std::thread::sleep(Duration::from_millis(50));
    }
}

/// Hands each line of the backend's output to line, then says in window.log how the backend ended, with its exit
/// status: before 2026-12-06 a backend that died left no trace on the window's side. An end nobody asked for also
/// closes its input, so the page's next call hears "The backend has stopped" rather than a pipe error.
fn read_until_end(
    stdout: impl Read,
    child: &Mutex<Child>,
    stdin: &Mutex<Option<ChildStdin>>,
    stopping: &AtomicBool,
    line: impl FnMut(String),
) {
    let read = pump(stdout, line);
    let status = exit_status(child, Duration::from_secs(3));
    let why = read.err().map(|e| format!("; reading its output failed: {e}")).unwrap_or_default();
    if stopping.load(Ordering::SeqCst) {
        applog::note(&format!("the backend stopped as asked: {status}{why}"));
    } else {
        applog::note(&format!("the backend stopped unexpectedly: {status}{why}"));
        applog::lock(stdin, "the backend's input").take();
    }
}

/// The window is closing (or stops the backend for an update): a notification, no answer wanted.
pub const BYE: &str = "{\"jsonrpc\":\"2.0\",\"method\":\"app.bye\"}\n";

/// On exit: closing stdin lets the backend finish by itself (a frozen one then removes its unpacked files),
/// and it is killed if it takes too long.
pub fn stop(app: &AppHandle) {
    let Some(backend) = app.try_state::<Backend>() else { return };
    backend.stopping.store(true, Ordering::SeqCst);
    {
        let mut stdin = applog::lock(&backend.stdin, "the backend's input");
        // said first: the backend's log tells a window that closed from one that died (hpc_hub/core/applog.py)
        if let Some(s) = stdin.as_mut()
            && let Err(e) = s.write_all(BYE.as_bytes()).and_then(|_| s.flush())
        {
            applog::note(&format!("couldn't say bye to the backend (already gone?): {e}"));
        }
        stdin.take();
    }
    let mut child = applog::lock(&backend.child, "the backend process");
    let deadline = Instant::now() + Duration::from_secs(2);
    loop {
        match child.try_wait() {
            Ok(Some(_)) => return,
            Ok(None) if Instant::now() > deadline => {
                applog::note("the backend took over 2 s to stop: killed");
                if let Err(e) = child.kill() {
                    applog::note(&format!("the backend couldn't be killed: {e}"));
                }
                return;
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(50)),
            Err(e) => {
                applog::note(&format!("can't tell whether the backend stopped: {e}"));
                return;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hpc_hub_backend_is_for_debug_builds_only() {
        let exe = Some(std::ffi::OsString::from("/tmp/other-backend"));
        assert_eq!(override_backend(exe.clone()).is_some(), cfg!(debug_assertions));
        assert!(override_backend(None).is_none());
        let src = include_str!("backend.rs");
        assert!(src.contains("override_backend(std::env::var_os(\"HPC_HUB_BACKEND\"))"));
    }

    #[test]
    fn closing_says_bye_first_as_one_notification_line() {
        let msg: serde_json::Value = serde_json::from_str(BYE.trim_end()).unwrap();
        assert_eq!((msg["method"].as_str(), msg.get("id")), (Some("app.bye"), None));
        assert!(BYE.ends_with('\n') && BYE.matches('\n').count() == 1);
        let src = include_str!("backend.rs");
        let stop = &src[src.find("pub fn stop(").unwrap()..];
        assert!(stop.find("BYE.as_bytes()").unwrap() < stop.find("stdin.take()").unwrap());
    }

    /// 2026-12-06: a byte that isn't UTF-8 ended the reading for good (lines() then gives an error), and the window
    /// heard nothing more from a backend that still ran.
    #[test]
    fn a_line_that_isnt_utf8_doesnt_end_the_reading() {
        let out: &[u8] = b"{\"a\":1}\n\xff\xfe caf\xe9\r\n{\"b\":2}\nlast";
        let mut lines = vec![];
        pump(out, |l| lines.push(l)).unwrap();
        assert_eq!(lines.len(), 4, "{lines:?}");
        assert_eq!((lines[0].as_str(), lines[2].as_str(), lines[3].as_str()), ("{\"a\":1}", "{\"b\":2}", "last"));
        assert!(lines[1].ends_with(" caf\u{fffd}"));
    }

    struct Broken;
    impl Read for Broken {
        fn read(&mut self, _: &mut [u8]) -> std::io::Result<usize> {
            Err(std::io::Error::other("the pipe broke in a test"))
        }
    }

    #[test]
    fn a_read_that_fails_is_an_error_not_a_quiet_end() {
        assert!(pump(Broken, |_| {}).unwrap_err().to_string().contains("pipe broke in a test"));
    }

    fn exits(code: u32) -> Child {
        let mut cmd = if cfg!(windows) {
            let mut c = Command::new("cmd");
            c.args(["/C", &format!("echo hello& exit {code}")]);
            c
        } else {
            let mut c = Command::new("sh");
            c.args(["-c", &format!("echo hello; exit {code}")]);
            c
        };
        cmd.stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap()
    }

    #[test]
    fn a_backend_that_dies_leaves_its_exit_status_in_the_log() {
        let mut child = exits(43);
        let (out, input) = (child.stdout.take().unwrap(), child.stdin.take());
        let (child, stdin) = (Mutex::new(child), Mutex::new(input));
        let mut lines = vec![];
        read_until_end(out, &child, &stdin, &AtomicBool::new(false), |l| lines.push(l));
        assert_eq!(lines, vec!["hello".to_string()]);
        let log = applog::read();
        let said = log.lines().find(|l| l.contains("the backend stopped unexpectedly") && l.contains("43"));
        assert!(said.is_some(), "{log}");
        assert!(stdin.lock().unwrap().is_none(), "the page's next call hears the backend has stopped");
    }

    #[test]
    fn a_backend_stopped_on_purpose_is_logged_as_such() {
        let mut child = exits(44);
        let (out, input) = (child.stdout.take().unwrap(), child.stdin.take());
        let (child, stdin) = (Mutex::new(child), Mutex::new(input));
        read_until_end(out, &child, &stdin, &AtomicBool::new(true), |_| {});
        let log = applog::read();
        assert!(log.lines().any(|l| l.contains("the backend stopped as asked") && l.contains("44")), "{log}");
        assert!(!log.lines().any(|l| l.contains("unexpectedly") && l.contains("44")));
    }

    #[test]
    fn a_poisoned_input_lock_doesnt_break_every_later_call() {
        let src = include_str!("backend.rs");
        let send = &src[src.find("pub fn rpc_send(").unwrap()..];
        assert!(send[..send.find("\n}\n").unwrap_or(send.len())].contains("applog::lock(&backend.stdin"));
        assert!(!src.contains(&[".lock()", ".map_err("].concat()));
    }

    #[test]
    fn the_window_allows_no_plugins_base_or_form_posts() {
        let conf: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let csp = conf["app"]["security"]["csp"].as_str().unwrap();
        for rule in ["object-src 'none'", "base-uri 'none'", "form-action 'none'", "default-src 'self'"] {
            assert!(csp.split(';').any(|r| r.trim() == rule), "no {rule} in {csp}");
        }
    }
}
