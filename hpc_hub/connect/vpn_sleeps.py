"""How long a VPN gateway keeps a session through a sleep. NJIT doesn't say, and past it every wake means a new
sign-in and Duo, whatever the VPN program (2026-12-02: the owner chose to measure it before deciding anything).

After each wake (api/health.py), for every cluster on HPC Hub's own VPN: the openconnect running when the computer
woke is noted, and a while later it is looked at again. The same one still up and reaching the cluster: the gateway
kept the session through that sleep. Gone, or another one (a new sign-in): it ended. Each result is a line in the
cluster's log and an entry in vpn-sleeps.json (the cluster, how long it slept, kept or not, openconnect's last
words; nothing about you), so the longest sleep kept and the shortest one ended tell the gateway's limit."""

import json
import threading
import time
from collections.abc import Callable, Iterable

from ..core.paths import log_dir
from . import vpn_android, vpn_local

WAIT = 90.0  # seconds after waking before looking: openconnect needs a moment to get back in
LEAST = 60.0  # shorter sleeps tell nothing
KEEP = 200  # entries kept in the file
_lock = threading.Lock()


def file():
    return log_dir() / "vpn-sleeps.json"


def entries() -> list[dict]:
    try:
        found = json.loads(file().read_text(encoding="utf-8"))
        return found if isinstance(found, list) else []
    except (OSError, ValueError):  # quiet: none yet (or unreadable): measuring starts over, nothing depends on it
        return []


def note(cluster: str, slept: float, kept: bool, why: str = "") -> dict:
    entry = {"at": time.strftime("%Y-%m-%d %H:%M"), "cluster": cluster, "slept_min": round(slept / 60),
             "kept": kept, "why": why[:200]}
    with _lock:
        all_ = [*entries(), entry][-KEEP:]
        file().write_text(json.dumps(all_, indent=1) + "\n", encoding="utf-8")
    return entry


def limit(cluster: str) -> tuple[int | None, int | None]:
    """(the longest sleep, in minutes, the session was kept through; the shortest one it ended in)."""
    mine = [e for e in entries() if e.get("cluster") == cluster]
    kept = [e["slept_min"] for e in mine if e.get("kept")]
    ended = [e["slept_min"] for e in mine if not e.get("kept")]
    return (max(kept) if kept else None, min(ended) if ended else None)


def _last_words(vpn) -> str:
    try:
        lines = [x.strip() for x in vpn.messages_file().read_text(errors="replace").splitlines() if x.strip()]
        return lines[-1] if lines else ""
    except OSError:  # quiet: none; the log line says "no reason given"
        return ""


def after_wake(sessions: Iterable, slept: float, wait: float = WAIT,
               later: Callable[[float, Callable[[], None]], None] | None = None) -> int:
    """The computer woke after sleeping `slept` seconds: look at each own VPN now, and again after `wait`. How many
    are being watched."""
    if slept < LEAST:
        return 0
    watched = []
    for s in list(sessions):
        if not (s.cfg.vpn.enabled and getattr(s, "vpn_used", False)):
            continue
        vpn = s.vpn
        if not vpn_local.is_local(vpn):
            continue
        state = vpn_android._read_state(s.cfg.id)
        if state:
            watched.append((s, vpn, state["pid"]))
    if not watched:
        return 0

    def look_at(s, vpn, pid) -> None:
        state = vpn_android._read_state(s.cfg.id)
        kept = bool(state and state["pid"] == pid and vpn._running(pid) and vpn_android.ssh_answers(state["port"]))
        why = "" if kept else _last_words(vpn)
        note(s.cfg.id, slept, kept, why)
        limit_kept, limit_ended = limit(s.cfg.id)
        s._log(f"VPN after a sleep of {round(slept / 60)} min: "
               + ("the gateway kept the session" if kept else f"the session had ended ({why or 'no reason given'})")
               + f". Longest kept so far: {limit_kept} min, shortest ended: {limit_ended} min")

    def look() -> None:
        for s, vpn, pid in watched:
            try:  # 2026-12-06: a file that couldn't be written ended the timer: the rest went unmeasured
                look_at(s, vpn, pid)
            except Exception as e:  # noqa: BLE001 - measuring is a nicety: say why, and go on with the next one
                s._log(f"Measuring the VPN after a sleep failed: {type(e).__name__}: {e}")

    (later or _later)(wait, look)
    return len(watched)


def _later(wait: float, fn: Callable[[], None]) -> None:
    t = threading.Timer(wait, fn)
    t.daemon = True
    t.start()
