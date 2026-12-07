"""A cluster whose connection dropped (the laptop slept, the Wi-Fi changed) connects again by itself once the
network is back, as if you pressed Reconnect: the job you had is used again, and terminals and chats attach to their
tmux sessions, which ran on while you were away. It tries once per drop, so Duo asks at most once; when that try
fails the card says why and Reconnect is yours. A VPN that signs in on a web page is left for you (no window opens
by itself). Always on (2026-12-02, owner: "it can be enabled always"; Disconnect still stops it): the old switch's
auto_reconnect in app.toml is read no more.

On the phone, while HPC Hub is out of sight (api/away.py), the try is a quiet one: it only waits for the login from
before the drop to answer again (session._login_still_open). A sign-in that would ask for Duo waits until you open
HPC Hub (again), rather than sending a push you didn't ask for to the phone in your pocket. Android's network
callback wakes the wait (kick) instead of it looking every 10 s, and out of sight it looks only every 5 minutes."""

import threading
import time
import traceback
from collections.abc import Callable
from urllib.parse import urlsplit

from ..connect.network import reachable
from ..connect.session import LOST, say
from ..connect.state import State
from ..core import applog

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
          quiet: Callable[[], bool] = _away) -> bool:
    """s was just marked lost: wait for the network on a thread, then connect once. False: not started (turned
    off, or already waiting)."""
    if not on():
        return False
    with _lock:
        if s.cfg.id in _waiting:
            return False
        _waiting.add(s.cfg.id)
    s.set_waiting(True)
    threading.Thread(target=_run, args=(s, logins, blocker, back, wait, poll, quiet), name=f"reconnect-{s.cfg.id}",
                     daemon=True).start()
    return True


def _run(s, logins, blocker, back, wait, poll, quiet=lambda: False) -> None:
    try:
        deadline = time.monotonic() + wait
        while True:
            if not _still_lost(s):
                return
            if back(s.cfg):
                break
            if time.monotonic() >= deadline:
                say(s, f"The network didn't come back in {round(wait / 3600)} h, so HPC Hub stopped waiting to "
                       "connect again; press Reconnect")
                return
            with _kicked:
                _kicked.wait(max(poll, AWAY_POLL) if quiet() else poll)
        if not _still_lost(s):
            return
        try:
            ssh, vpn = logins(s.cfg)
        except ValueError as e:  # no saved login: nothing to connect with
            say(s, f"The network is back, but there is no saved login to connect again with ({e}); press Reconnect")
            return
        other = blocker(s)
        if other:  # another cluster's VPN is up now; switching is your call
            name = getattr(getattr(other, "cfg", None), "name", "") or "another cluster"
            say(s, f"The network is back, but {name}'s VPN is up, so it doesn't connect again by itself; press "
                   "Reconnect")
            return
        s.set_waiting(False)
        s.connect(ssh, vpn, s.vpn_only, auto=True, quiet=quiet())
    except Exception as e:  # noqa: BLE001 - Reconnect still works by hand
        say(s, f"Connecting again by itself broke ({type(e).__name__}: {e}); press Reconnect")
        applog.note(traceback.format_exc().rstrip())
    finally:
        with _lock:
            _waiting.discard(s.cfg.id)
        s.set_waiting(False)
