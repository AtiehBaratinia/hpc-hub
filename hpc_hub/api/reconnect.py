"""A cluster whose connection dropped (the laptop slept, the Wi-Fi changed) connects again by itself once the
network is back, as if you pressed Reconnect: the job you had is used again, and terminals and chats attach to their
tmux sessions, which ran on while you were away. It tries once per drop, so Duo asks at most once; when that try
fails the card says why and Reconnect is yours. A VPN that signs in on a web page is left for you (no window opens
by itself). Settings > Connections turns it off (auto_reconnect)."""

import threading
import time
from collections.abc import Callable
from urllib.parse import urlsplit

from ..connect.network import reachable
from ..connect.session import LOST
from ..connect.state import State
from ..core import config

WAIT = 12 * 3600.0  # stop waiting for the network after this long
POLL = 10.0  # seconds between looks at the network

_lock = threading.Lock()
_waiting: set[str] = set()  # cluster ids with a thread waiting to connect again


def enabled() -> bool:
    try:
        return bool(config.load_app(config.APP_FILE).auto_reconnect)
    except Exception:  # noqa: BLE001 - an unreadable app.toml keeps the default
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
          back: Callable = network_back, wait: float = WAIT, poll: float = POLL) -> bool:
    """s was just marked lost: wait for the network on a thread, then connect once. False: not started (turned
    off, or already waiting)."""
    if not on():
        return False
    with _lock:
        if s.cfg.id in _waiting:
            return False
        _waiting.add(s.cfg.id)
    s.set_waiting(True)
    threading.Thread(target=_run, args=(s, logins, blocker, back, wait, poll), name=f"reconnect-{s.cfg.id}",
                     daemon=True).start()
    return True


def _run(s, logins, blocker, back, wait, poll) -> None:
    try:
        deadline = time.monotonic() + wait
        while True:
            if not _still_lost(s):
                return
            if back(s.cfg):
                break
            if time.monotonic() >= deadline:
                return
            time.sleep(poll)
        if not _still_lost(s):
            return
        try:
            ssh, vpn = logins(s.cfg)
        except ValueError:  # no saved login: nothing to connect with
            return
        if blocker(s):  # another cluster's VPN is up now; switching is your call
            return
        s.set_waiting(False)
        s.connect(ssh, vpn, s.vpn_only, auto=True)
    except Exception:  # noqa: BLE001 - Reconnect still works by hand
        pass
    finally:
        with _lock:
            _waiting.discard(s.cfg.id)
        s.set_waiting(False)
