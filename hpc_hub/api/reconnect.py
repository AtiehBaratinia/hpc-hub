"""A cluster whose connection dropped (the laptop slept, the Wi-Fi changed) connects again by itself once the
network is back, when that takes nothing from you: the login from before the drop answers again, the job you had is
used again, and terminals and chats attach to their tmux sessions, which ran on while you were away. It tries once
per drop. A new sign-in is never started for you on a computer: it sends a Duo push, and one that comes when you
open the laptop, with nothing on screen asking for it, is one you can't tell from somebody else signing in as you
(2026-12-06 report: "never send duo push out of the blue"). The card then says the connection was lost, and
Reconnect is yours. A VPN that signs in on a web page is left for you too (no window opens by itself). Always
on (2026-12-02, owner: "it can be enabled always"; Disconnect still stops it): the old switch's
auto_reconnect in app.toml is read no more.

On the phone, while HPC Hub is out of sight (api/away.py), the try is a quiet one: it only waits for the login from
before the drop to answer again (session._login_still_open). A sign-in that would ask for Duo waits until you open
HPC Hub (again), rather than sending a push you didn't ask for to the phone in your pocket. Android's network
callback wakes the wait (kick) instead of it looking every 10 s, and out of sight it looks only every 5 minutes."""

import sys
import threading
import time
from collections.abc import Callable
from urllib.parse import urlsplit

from ..connect.network import reachable
from ..connect.session import LOST
from ..connect.state import State

WAIT = 12 * 3600.0  # stop waiting for the network after this long
POLL = 10.0  # seconds between looks at the network
AWAY_POLL = 300.0  # the same while the phone app is out of sight: a network change kicks the wait anyway

_lock = threading.Lock()
_waiting: set[str] = set()  # cluster ids with a thread waiting to connect again
_kicked = threading.Condition()  # the phone moved to another network: every wait looks at once


def kick() -> None:
    """The network changed (Android's network callback, api/away.py): the waits look now."""
    with _kicked:
        _kicked.notify_all()


def _away() -> bool:
    from . import away
    return away.is_away()


def _may_sign_in() -> bool:
    """May a try start a new sign-in (Duo) when the old login is gone? Only on the phone with HPC Hub in front: you
    just opened it. Never on a computer."""
    return sys.platform == "android"


def enabled() -> bool:
    return True


def network_back(cfg) -> bool:
    """The login host answers, or (with a VPN) its gateway does."""
    if cfg.host and reachable(cfg.host, cfg.port):
        return True
    if cfg.vpn.enabled and cfg.vpn.gateway:
        gw = urlsplit(cfg.vpn.gateway if "//" in cfg.vpn.gateway else "//" + cfg.vpn.gateway)
        return bool(gw.hostname) and reachable(gw.hostname, gw.port or 443)
    return False


def _still_lost(s) -> bool:
    """Nobody pressed Reconnect or Disconnect meanwhile."""
    return s.state == State.ERROR and s.detail == LOST


def start(s, logins: Callable, blocker: Callable, on: Callable[[], bool] = enabled,
          back: Callable = network_back, wait: float = WAIT, poll: float = POLL,
          quiet: Callable[[], bool] = _away, may_sign_in: Callable[[], bool] = _may_sign_in) -> bool:
    """s was just marked lost: wait for the network on a thread, then connect once. False: not started (turned
    off, or already waiting)."""
    if not on():
        return False
    with _lock:
        if s.cfg.id in _waiting:
            return False
        _waiting.add(s.cfg.id)
    s.set_waiting(True)
    threading.Thread(target=_run, args=(s, logins, blocker, back, wait, poll, quiet, may_sign_in),
                     name=f"reconnect-{s.cfg.id}", daemon=True).start()
    return True


def _run(s, logins, blocker, back, wait, poll, quiet=lambda: False, may_sign_in=lambda: False) -> None:
    try:
        deadline = time.monotonic() + wait
        while True:
            if not _still_lost(s):
                return
            if back(s.cfg):
                break
            if time.monotonic() >= deadline:
                return
            with _kicked:
                _kicked.wait(max(poll, AWAY_POLL) if quiet() else poll)
        if not _still_lost(s):
            return
        try:
            ssh, vpn = logins(s.cfg)
        except ValueError:  # no saved login: nothing to connect with
            return
        if blocker(s):  # another cluster's VPN is up now; switching is your call
            return
        s.set_waiting(False)
        s.connect(ssh, vpn, s.vpn_only, auto=True, quiet=quiet() or not may_sign_in())
    except Exception:  # noqa: BLE001 - Reconnect still works by hand
        pass
    finally:
        with _lock:
            _waiting.discard(s.cfg.id)
        s.set_waiting(False)
