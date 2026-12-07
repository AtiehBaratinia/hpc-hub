"""A cluster whose connection dropped (the laptop slept, the Wi-Fi changed) is picked up again by itself once the
network is back, but only when that needs no Duo: the login from before the drop still answers (the cluster kept it
through a short sleep), so the job you had is used again, and terminals and chats attach to their tmux sessions,
which ran on while you were away. A new sign-in would send a Duo push (or ask for a code), so it never starts by
itself: the card says the connection dropped and Reconnect is yours (session._hold). A Windows tester, 2026-12-07,
after hibernating: "Out of the blue, it asked for Duo push. It shouldn't ask for Duo push unless I ask for it!"; the
owner chose this then. Before, the computer signed in again once per drop. Always on (2026-12-02, owner: "it can be
enabled always"; Disconnect still stops it): the old switch's auto_reconnect in app.toml is read no more.

On the phone the same holds while HPC Hub is out of sight (api/away.py). Opening the app again signs a held cluster
in once, while you are there to approve Duo (hub.come_back); in sight, a drop signs in again at once. Android's
network callback wakes the wait (kick) instead of it looking every 10 s, and out of sight it looks only every 5
minutes."""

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


def _quiet() -> bool:
    """The try asks nothing (no Duo push, no code, no VPN page): on the computer always, on the phone while it is out
    of sight."""
    from . import away
    return not away.on_phone() or away.is_away()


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
          quiet: Callable[[], bool] = _quiet) -> bool:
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
                _kicked.wait(max(poll, AWAY_POLL) if _away() else poll)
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
