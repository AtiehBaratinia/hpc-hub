"""HPC Hub's own log file: what the backend writes to stderr (every error's traceback) and, if Python itself dies, its
last words (faulthandler), kept in <log_dir>/hpc-hub.log across runs. A bug report sends its end (report.py), so a
window that closed by itself still says why. 2026-12-06: the owner's window closed after 16 hours, and nothing
said why: after an update restart the app's output went nowhere (Linux), and on Windows and macOS it always does.

Each run starts with a line saying so, and ends with one saying how: closed (the window said bye first), or the
window went away without a word (it crashed or was killed; the backend then ends too). A start with no end before
it is a run whose backend itself died. The file stays small: past MAX it becomes hpc-hub.log.1 (the one before
goes) when HPC Hub starts. What goes in is what stderr gets: tracebacks and messages, never a password (those
never reach stderr)."""

import atexit
import faulthandler
import os
import sys
import threading
import time
from pathlib import Path

from .paths import log_dir

NAME = "hpc-hub.log"
MAX = 1_000_000  # bytes, before it is moved to .1 at the next start
STARTED = "HPC Hub started"
ENDED = "HPC Hub closed"
DIED = "HPC Hub's window went away without closing (it crashed, or was killed)"

_file = None
_lock = threading.Lock()
_bye = False


def path() -> Path:
    return log_dir() / NAME


def _stamp() -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S")


class _Both:
    """stderr and the log file: what is written goes to both (the file never stops the stderr write)."""

    def __init__(self, first, second):
        self._first, self._second = first, second

    def write(self, s: str) -> int:
        n = self._first.write(s) if self._first else len(s)
        with _lock:
            try:
                self._second.write(s)
                self._second.flush()
            except (OSError, ValueError):
                pass
        return n

    def flush(self) -> None:
        if self._first:
            self._first.flush()

    def __getattr__(self, name):
        return getattr(self._first, name)


def start(version: str = "") -> Path | None:
    """From the backend's start: stderr goes to the file as well, and so do Python's last words if it dies. None if
    the file can't be written (a full disk): HPC Hub runs on without it."""
    global _file
    if _file is not None:
        return path()
    p = path()
    try:
        if p.is_file() and p.stat().st_size > MAX:
            os.replace(p, p.with_name(NAME + ".1"))
        _file = open(p, "a", encoding="utf-8", errors="replace")  # noqa: SIM115 - open while HPC Hub runs
        if os.name != "nt":
            os.chmod(p, 0o600)
        _file.write(f"\n{_stamp()} {STARTED} {version} (pid {os.getpid()}, {sys.platform})\n")
        _file.flush()
    except OSError:
        _file = None
        return None
    sys.stderr = _Both(sys.stderr, _file)
    try:
        faulthandler.enable(file=_file, all_threads=True)
    except (OSError, ValueError, RuntimeError):
        pass
    atexit.register(_closed)
    return p


def note(line: str) -> None:
    """A line for HPC Hub's own log, when no cluster's log is at hand: stderr, which start() also sends to
    hpc-hub.log. 2026-12-06: a connection that failed without a word anywhere couldn't be looked into."""
    try:
        sys.stderr.write(f"{_stamp()} {line}\n")
        sys.stderr.flush()
    except (AttributeError, OSError, ValueError):  # no stderr at all (a windowed program): nowhere to say it
        pass


def bye() -> None:
    """The window said it is closing (app.bye): its end is a close, not a crash."""
    global _bye
    _bye = True


def _closed() -> None:
    with _lock:
        try:
            if _file:
                _file.write(f"{_stamp()} {ENDED if _bye else DIED}\n")
                _file.flush()
        except (OSError, ValueError):
            pass


WINDOW = "window.log"  # the window's own (app/src-tauri/src/applog.rs): its panics, and its output after an update


def tail(lines: int, name: str = NAME) -> list[str]:
    """The last lines of a log in the log folder (this one, or WINDOW), the file before included when it has fewer."""
    p = log_dir() / name
    out: list[str] = []
    for f in (p, p.with_name(name + ".1")):
        try:
            got = f.read_text(encoding="utf-8", errors="replace").splitlines()
        except OSError:
            continue
        out = got + out
        if len(out) >= lines:
            break
    return out[-lines:]
