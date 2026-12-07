"""One HPC Hub at a time: two logging in at once fight over Duo and the clusters answer "Permission denied"."""

import time

from .paths import runtime_dir
from .text import t

try:
    import fcntl
except ImportError:  # quiet: Windows, which locks with msvcrt
    import msvcrt
    fcntl = None

MESSAGE = t("backend.core.anotherOpen")
_held = None  # the open lock file; the lock lasts as long as this process


def _lock(f) -> None:
    """OSError if another process holds it."""
    if fcntl:
        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    else:
        f.seek(0)
        msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)  # the first byte, even past the end of the file


def take(wait: float = 0.0) -> bool:
    """True if this process is now the only HPC Hub. The lock goes away by itself when the process ends. wait:
    keep trying this long (the HPC Hub you just closed may still be finishing)."""
    deadline = time.monotonic() + wait
    while not _try():
        if time.monotonic() >= deadline:
            return False
        time.sleep(0.25)
    return True


def _try() -> bool:
    global _held
    if _held is not None:
        return True
    f = open(runtime_dir() / "app.lock", "a")  # not "w": that would empty a file someone else holds
    try:
        _lock(f)
    except OSError:  # quiet: another HPC Hub holds it, which is the answer asked for
        f.close()
        return False
    _held = f
    return True


def release() -> None:
    """This HPC Hub's window closed: the next one may take over now, not only once this process has ended."""
    global _held
    f, _held = _held, None
    if f is None:
        return
    try:
        if fcntl:
            fcntl.flock(f, fcntl.LOCK_UN)
        else:
            f.seek(0)
            msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
    except OSError:  # quiet: closing the file below lets go of the lock too
        pass
    f.close()
