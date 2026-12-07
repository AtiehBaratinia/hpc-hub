//! The window's own log file, window.log beside the backend's hpc-hub.log (hpc_hub/core/applog.py, the same folder
//! as hpc_hub/core/paths.py log_dir): a panic here, and on Linux everything the app prints after it restarted for an
//! update. 2026-12-06: the owner's window closed by itself after 16 hours and nothing said why, because the copy
//! started after the update had its output thrown away. A bug report sends the end of it (report.py).

use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::PathBuf;

pub const NAME: &str = "window.log";
/// Bytes, before it is moved to window.log.1 when opened.
pub const MAX: u64 = 1_000_000;

/// The log folder, as the backend's log_dir: %APPDATA%\HPC Hub\logs on Windows, else $XDG_CACHE_HOME/hpc-hub.
pub fn dir() -> Option<PathBuf> {
    dir_from(|k| std::env::var_os(k), cfg!(windows))
}

fn dir_from(var: impl Fn(&str) -> Option<std::ffi::OsString>, windows: bool) -> Option<PathBuf> {
    if windows {
        return var("APPDATA").map(|a| PathBuf::from(a).join("HPC Hub").join("logs"));
    }
    let base = var("XDG_CACHE_HOME").map(PathBuf::from).or_else(|| var("HOME").map(|h| PathBuf::from(h).join(".cache")))?;
    Some(base.join("hpc-hub"))
}

/// window.log to add to (moved to .1 first once past MAX), private to you; None if it can't be written.
pub fn open() -> Option<File> {
    let dir = dir()?;
    std::fs::create_dir_all(&dir).ok()?;
    let path = dir.join(NAME);
    if std::fs::metadata(&path).map(|m| m.len() > MAX).unwrap_or(false) {
        let _ = std::fs::rename(&path, dir.join(format!("{NAME}.1")));
    }
    let mut options = OpenOptions::new();
    options.create(true).append(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options.open(path).ok()
}

fn now() -> String {
    let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    format!("unix time {secs}")
}

/// One line in the log, with the time.
pub fn note(line: &str) {
    if let Some(mut f) = open() {
        let _ = writeln!(f, "{} {line}", now());
    }
}

/// A panic goes in the log (with where it happened) before it does what it did before.
pub fn catch_panics() {
    let before = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        note(&format!("HPC Hub's window panicked: {info}\n{}", std::backtrace::Backtrace::force_capture()));
        before(info);
    }));
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::ffi::OsString;

    #[test]
    fn the_folder_is_the_backends() {
        let env = |k: &str| match k {
            "HOME" => Some(OsString::from("/home/jdoe")),
            "APPDATA" => Some(OsString::from("C:\\Users\\jdoe\\AppData\\Roaming")),
            _ => None,
        };
        assert_eq!(dir_from(env, false), Some(PathBuf::from("/home/jdoe/.cache/hpc-hub")));
        assert_eq!(dir_from(env, true), Some(PathBuf::from("C:\\Users\\jdoe\\AppData\\Roaming").join("HPC Hub").join("logs")));
        let xdg = |k: &str| (k == "XDG_CACHE_HOME").then(|| OsString::from("/tmp/c"));
        assert_eq!(dir_from(xdg, false), Some(PathBuf::from("/tmp/c/hpc-hub")));
    }
}
