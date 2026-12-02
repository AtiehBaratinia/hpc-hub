"""The VPN without administrator (Windows, macOS, and Linux, where it is the default because NetworkManager's VPN
signs out whenever the laptop sleeps), as on the phone (vpn_android): openconnect runs as you and
hands the tunnel to hpc-hub-vpn-tunnel (app/vpn-helper/src/tunnel_proxy), which forwards a local port to the
cluster's SSH port with a TCP/IP stack of its own. Nothing is installed and the computer's network is untouched, so
only HPC Hub's own connections use the VPN.

On Linux the computer's openconnect runs it (upstream has --script-tun), and VPN only uses NetworkManager's.
Used on macOS unless you chose the VPN helper (Settings: VPN without administrator off) or it is already set up;
on Windows when the account isn't an administrator (the helper's prompt would ask for an administrator's
password), or when you chose it: Settings, or Not now at the helper's prompt.

macOS's openconnect has --script-tun (the tunnel is a socket, VPNFD); stopping it with SIGTERM logs out and hangs
up on the forwarder. openconnect for Windows learned it from packaging/vpn/openconnect-windows-script-tun.patch:
the tunnel is a named pipe (VPNPIPE), and when the forwarder closes it, openconnect logs out and exits, so that is
how it is stopped there."""

import os
import shlex
import shutil
import signal
import subprocess
import sys
import time
from collections.abc import Callable
from pathlib import Path

from ..core import config
from ..core.config import ClusterConfig
from ..core.paths import WINDOWS, runtime_dir
from . import vpn_android, vpn_helper
from .vpn import VpnError

MAC = sys.platform == "darwin"
LINUX = sys.platform.startswith("linux")

TUNNEL = "hpc-hub-vpn-tunnel.exe" if WINDOWS else "hpc-hub-vpn-tunnel"
OPENCONNECT = "openconnect.exe" if WINDOWS else "openconnect"
NO_LOCAL = "This HPC Hub has no VPN without administrator yet. Update it, or set up the VPN helper."
ONLY_HPC_HUB = ("HPC Hub's own VPN only carries HPC Hub's connections, so VPN only has nothing to do. For your "
                "other programs, turn off VPN without administrator in Settings: HPC Hub then sets up its VPN "
                "helper, which asks for permission once.")
RECONNECT = vpn_android.RECONNECT  # seconds openconnect keeps trying to get back in after the network dropped
TAIL = 0.2  # seconds between looks at the VPN's messages while it comes up
TAIL_LATER = 2.0  # the same once it is up: it says little then, and the laptop's battery counts
CREATE_NEW_PROCESS_GROUP = 0x0000_0200
CREATE_NO_WINDOW = 0x0800_0000


def programs() -> tuple[Path, Path] | None:
    """The shipped openconnect and forwarder (HPC_HUB_VPN_DIR: tests), or None when this copy has none."""
    if os.environ.get("HPC_HUB_VPN_DIR"):
        here = Path(os.environ["HPC_HUB_VPN_DIR"])
        oc, tunnel = here / OPENCONNECT, here / TUNNEL
    else:
        try:
            folder = vpn_helper.bundle()
        except VpnError:
            return None
        oc, tunnel = folder / "openconnect" / OPENCONNECT, folder / TUNNEL
        if LINUX and not oc.is_file():  # Linux ships only the tunnel: the computer's openconnect does the rest
            oc = system_openconnect() or oc
    return (oc, tunnel) if oc.is_file() and tunnel.is_file() else None


def system_openconnect() -> Path | None:
    """Linux: the openconnect the computer has (NetworkManager's VPN needs it too); sbin may not be on PATH."""
    found = shutil.which("openconnect")
    for path in ([found] if found else []) + ["/usr/sbin/openconnect", "/usr/bin/openconnect"]:
        if Path(path).is_file():
            return Path(path)
    return None


def mode() -> str:
    """Settings: "own", "helper", or "" (the system's default)."""
    try:
        return config.load_app(config.APP_FILE).vpn_mode
    except (OSError, ValueError):
        return ""


def choose() -> None:
    """You said Not now to the helper: HPC Hub's own VPN from now on (Settings turns it off again)."""
    app = config.load_app(config.APP_FILE)
    app.vpn_mode = "own"
    config.save_app(app, config.APP_FILE)


def own_by_default(chosen: str) -> bool:
    """With this choice, does this computer use HPC Hub's own VPN? "" means: macOS always, unless the helper is
    already set up (it asks nothing more then); Windows when the account isn't an administrator, unless someone
    set the helper up for it."""
    if not (WINDOWS or MAC or LINUX) or programs() is None:
        return False
    if chosen:
        return chosen == "own"
    if LINUX:  # NetworkManager ends its VPN, signing it out, whenever the laptop sleeps; this one stays (2026-12-01)
        return True
    helper_ready = vpn_helper.installed_version() == vpn_helper.VERSION
    if MAC:
        return not helper_ready
    return vpn_helper.standard_user() and not helper_ready


def used(cfg: ClusterConfig) -> bool:
    """Is this the VPN for cfg?"""
    return cfg.vpn.enabled and own_by_default(mode())


# -- processes, on Windows by their program's name --------------------------------------------------------

def image(pid: int) -> str:
    """The file name of the program running as pid ("" if none, or it ended)."""
    if MAC:  # no /proc: ps names the program with its path
        try:
            out = subprocess.run(["ps", "-p", str(pid), "-o", "comm="], capture_output=True, text=True,
                                 timeout=5).stdout.strip()
        except (OSError, subprocess.SubprocessError):
            return ""
        return Path(out).name if out and "<defunct>" not in out else ""
    if not WINDOWS:
        try:
            return Path(os.readlink(f"/proc/{pid}/exe")).name
        except OSError:
            return ""
    import ctypes
    from ctypes import wintypes
    kernel = ctypes.windll.kernel32
    handle = kernel.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return ""
    try:
        code = wintypes.DWORD()
        if not kernel.GetExitCodeProcess(handle, ctypes.byref(code)) or code.value != 259:  # STILL_ACTIVE
            return ""
        size = wintypes.DWORD(1024)
        buf = ctypes.create_unicode_buffer(size.value)
        if not kernel.QueryFullProcessImageNameW(handle, 0, buf, ctypes.byref(size)):
            return ""
        return Path(buf.value).name
    finally:
        kernel.CloseHandle(handle)


def end(pid: int) -> None:
    """Stop pid now (TerminateProcess on Windows)."""
    try:
        os.kill(pid, signal.SIGTERM)
    except OSError:
        pass


def _ours(pid: int, name: str) -> bool:
    return image(pid).lower() == name.lower()


class LocalVpn(vpn_android.AndroidVpn):
    """openconnect and hpc-hub-vpn-tunnel, both as you. Sign-in as with the helper: the shipped openconnect, the
    app's own page for web sign-in."""

    def __init__(self, cfg: ClusterConfig, log: Callable[[str], None]):
        super().__init__(cfg, log)
        found = programs()
        self.openconnect, self.ocproxy = (str(found[0]), str(found[1])) if found else ("openconnect", TUNNEL)
        self.external_browser = ""
        cafile = Path(self.openconnect).with_name("cert.pem")
        # macOS: the shipped openconnect knows no system certificates, so it gets a list (as with the helper)
        self.extra_args = ["--cafile", str(cafile)] if cafile.is_file() else []
        # after the laptop wakes, openconnect gets back in with the sign-in it has for this long (the default is 5
        # minutes), so the VPN, and the SSH login through it, go on without Duo
        self.extra_args += ["--reconnect-timeout", str(RECONNECT)]

    def ensure_profile(self) -> None:
        if not self.cfg.vpn.gateway:
            raise VpnError("The VPN address is empty. Set it in this cluster's Settings, under Advanced.")
        if programs() is None:
            raise VpnError(NO_LOCAL)

    def _pid_file(self) -> Path:
        return runtime_dir() / f"vpn-{self.cfg.id}.tunnel.pid"

    def script(self, port: int) -> str:
        """Windows: openconnect starts it as a program (no shell), so Windows quoting; elsewhere /bin/sh's."""
        argv = [self.ocproxy, *vpn_android.forward_args(self.cfg, port), "--pid-file", str(self._pid_file())]
        return subprocess.list2cmdline(argv) if WINDOWS else shlex.join(argv)

    def messages_file(self) -> Path:
        """openconnect's and the tunnel's messages (never the sign-in's cookie: that only goes in on stdin)."""
        return runtime_dir() / f"vpn-{self.cfg.id}.log"

    def _spawn(self, argv: list[str]) -> subprocess.Popen:
        """Their messages go to a file, not a pipe to this HPC Hub: closing HPC Hub leaves the VPN up, and a pipe
        that nobody reads any more ended openconnect (SIGPIPE) at its next message, the "reconnecting" after the
        laptop woke, and the tunnel too (Rust's eprintln! panics then). 2026-12-02, owner: "the vpn still not
        persistent". This HPC Hub follows the file while it runs (_pump)."""
        fd = os.open(self.messages_file(), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        try:
            if WINDOWS:
                return subprocess.Popen(argv, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=fd,
                                        creationflags=CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP)
            return subprocess.Popen(argv, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=fd,
                                    start_new_session=True)
        finally:
            os.close(fd)

    def _pump(self, proc: subprocess.Popen, last: list[str]) -> None:
        """The messages file to the log, line by line, until openconnect ends or this HPC Hub does."""
        try:
            f = open(self.messages_file(), "rb")  # noqa: SIM115 - read for as long as the VPN runs
        except OSError:
            return
        started, rest, done = time.monotonic(), b"", False
        with f:
            while True:
                chunk = f.read()
                if chunk:
                    *lines, rest = (rest + chunk).split(b"\n")
                    self._say(lines, last)
                    continue
                if done:
                    break
                done = proc.poll() is not None
                if not done:
                    time.sleep(TAIL if time.monotonic() - started < vpn_android.UP_TIMEOUT else TAIL_LATER)
        self._say([rest], last)

    def _say(self, lines: list[bytes], last: list[str]) -> None:
        for raw in lines:
            line = raw.decode(errors="replace").strip()
            if line:
                last[:] = [line]
                self.log(f"vpn: {line}")

    def _running(self, pid: int) -> bool:
        return _ours(pid, Path(self.openconnect).name)

    def _stop(self, pid: int, proc: subprocess.Popen | None) -> None:
        """Windows: end the forwarder, so openconnect logs out and exits by itself; end openconnect after 5 s if
        it hasn't. Elsewhere SIGTERM does the same (openconnect logs out, and hangs up on the forwarder)."""
        if not WINDOWS:
            vpn_android.stop(pid, proc)
        else:
            self._end_tunnel()
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline and (proc.poll() is None if proc else self._running(pid)):
                time.sleep(0.1)
            if proc.poll() is None if proc else self._running(pid):
                end(pid)
        self._end_tunnel()

    def _drop(self, pid: int, proc: subprocess.Popen | None) -> None:
        """openconnect first (ended, so it doesn't log out), then the forwarder: ending that first logs out."""
        super()._drop(pid, proc)
        self._end_tunnel()

    def _end_tunnel(self) -> None:
        pid_file = self._pid_file()
        try:
            tunnel = int(pid_file.read_text().strip())
        except (OSError, ValueError):
            tunnel = 0
        if tunnel and _ours(tunnel, TUNNEL):
            end(tunnel)
        try:
            pid_file.unlink()
        except OSError:
            pass


def is_local(vpn: object) -> bool:
    return isinstance(vpn, LocalVpn)

