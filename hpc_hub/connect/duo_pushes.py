"""The Duo pushes and calls HPC Hub sent for each cluster, and whether a sign-in followed. 2026-12-08: Wulver's Duo
turned the owner's account off after several sign-ins were cancelled or ran out while a push waited. Now, after
LIMIT pushes with no sign-in in the last WINDOW seconds, the next one is asked first (the owner picked this)."""

import json
import time

from ..core.paths import log_dir

LIMIT = 2
WINDOW = 3600.0


def _path(cluster: str):
    return log_dir() / f"duo-pushes-{cluster}.json"


def _read(cluster: str) -> list[float]:
    try:
        sent = json.loads(_path(cluster).read_text(encoding="utf-8")).get("unanswered", [])
        return [float(x) for x in sent if isinstance(x, (int, float))]
    except (OSError, ValueError, AttributeError):  # quiet: none yet, or unreadable: start over
        return []


def _write(cluster: str, sent: list[float]) -> None:
    try:
        _path(cluster).write_text(json.dumps({"unanswered": sent}), encoding="utf-8")
    except OSError:  # quiet: a full disk only means the next push isn't asked first
        pass


def unanswered(cluster: str, now: float | None = None) -> int:
    """Pushes sent in the last hour with no sign-in after them."""
    now = time.time() if now is None else now
    return sum(1 for at in _read(cluster) if now - at < WINDOW)


def ask_first(cluster: str, now: float | None = None) -> bool:
    return unanswered(cluster, now) >= LIMIT


def sent(cluster: str, now: float | None = None) -> None:
    """A push or call went out: it counts as unanswered until a sign-in gets through."""
    now = time.time() if now is None else now
    _write(cluster, [at for at in _read(cluster) if now - at < WINDOW] + [now])


def answered(cluster: str) -> None:
    """A sign-in got through (the VPN or SSH): the pushes before it were approved."""
    if _read(cluster):
        _write(cluster, [])
