"""Linux: hear from logind just before the laptop sleeps, and hold the sleep a moment (a "delay" inhibitor, at most
a few seconds) while the terminals stop showing their sessions.

Why (2026-12-01): while the laptop sleeps, Claude keeps writing to its terminal on the cluster, so the cluster keeps
sending that output down the SSH login and nothing answers. After about 15 minutes of that it gives up on the login,
and waking up means a new login and Duo. With nothing to send, it only checks now and then whether the laptop is
there and keeps the login twice as long or more. The sessions run on in tmux; their tabs attach again after waking.

Through jeepney (pure Python, already there for keyring's Secret Service), because the frozen backend has no
PyGObject (packaging/backend.spec). No logind, no D-Bus, or not Linux: start() says False and nothing changes."""

import os
import sys
import threading
from collections.abc import Callable

WHY = "Pausing terminal output so the cluster keeps your login"
HOLD = 3.0  # seconds the window gets to close its terminals before the laptop sleeps


def _inhibit(conn, new_method_call, address) -> int | None:
    """A delay inhibitor: logind waits for this fd to close (or its own InhibitDelayMaxSec) before sleeping."""
    msg = new_method_call(address, "Inhibit", "ssss", ("sleep", "HPC Hub", WHY, "delay"))
    try:
        reply = conn.send_and_get_reply(msg, timeout=10)
        return reply.body[0].to_raw_fd()
    except Exception:  # noqa: BLE001 - not allowed here (a locked-down system): just no pause
        return None


def _release(fd: int | None) -> None:
    if fd is not None:
        try:
            os.close(fd)
        except OSError:
            pass


def start(before: Callable[[], None], after: Callable[[], None]) -> bool:
    """before: the laptop is about to sleep (called on this module's thread; it may take up to HOLD seconds).
    after: it woke up. False: this computer can't tell (then health.py's clock check notices waking)."""
    if not sys.platform.startswith("linux"):
        return False
    try:
        from jeepney import DBusAddress, MatchRule, message_bus, new_method_call
        from jeepney.io.blocking import Proxy, open_dbus_connection
        conn = open_dbus_connection(bus="SYSTEM", enable_fds=True)
        rule = MatchRule(type="signal", interface="org.freedesktop.login1.Manager", member="PrepareForSleep",
                         path="/org/freedesktop/login1")
        Proxy(message_bus, conn).AddMatch(rule)
    except Exception:  # noqa: BLE001 - no jeepney, no system bus
        return False
    login1 = DBusAddress("/org/freedesktop/login1", bus_name="org.freedesktop.login1",
                         interface="org.freedesktop.login1.Manager")

    def run() -> None:
        fd = _inhibit(conn, new_method_call, login1)
        with conn.filter(rule) as queue:
            while True:
                try:
                    going = bool(conn.recv_until_filtered(queue).body[0])
                except Exception:  # noqa: BLE001 - the bus went away
                    _release(fd)
                    return
                if going:
                    try:
                        before()
                    except Exception:  # noqa: BLE001 - sleeping must never wait on a mistake here
                        pass
                    _release(fd)
                    fd = None
                else:
                    fd = fd if fd is not None else _inhibit(conn, new_method_call, login1)
                    try:
                        after()
                    except Exception:  # noqa: BLE001
                        pass

    threading.Thread(target=run, name="sleep-watch", daemon=True).start()
    return True
