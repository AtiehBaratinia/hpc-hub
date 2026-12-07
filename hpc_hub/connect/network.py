"""Network probes: can we reach a host, over which interface and network, does the SSH link work."""

import socket
import subprocess
import threading

from ..core.ssh import SshMaster

_why = threading.local()  # why the last reachable() or link_works() on this thread said no (last_failure)


def last_failure() -> str:
    """Why the last reachable() or link_works() on this thread said no ("" if it didn't), once: for the log, so a
    VPN started "because the cluster can't be reached" says what the network answered (2026-12-06)."""
    why, _why.text = getattr(_why, "text", ""), ""
    return why


def _failed(text: str) -> bool:
    _why.text = text
    return False


def reachable(host: str, port: int, timeout: float = 3.0) -> bool:
    _why.text = ""
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except TimeoutError:
        return _failed(f"no answer from {host}:{port} in {timeout:g} s")
    except OSError as e:
        return _failed(f"{host}:{port}: {e.strerror or e}")


def ssh_greets(host: str, port: int, timeout: float = 5.0) -> bool:
    """An SSH server at host:port says hello ("SSH-2.0-..."). An open port alone isn't one: off campus a firewall
    or a Wi-Fi's sign-in page can take the connection with nothing behind it (2026-12-06)."""
    _why.text = ""
    try:
        with socket.create_connection((host, port), timeout=timeout) as s:
            s.settimeout(timeout)
            hello = s.recv(64)
    except OSError as e:
        return _failed(f"{host}:{port} took the connection, but no SSH server said hello ({e.strerror or e})")
    if not hello.startswith(b"SSH-"):
        return _failed(f"{host}:{port} took the connection, but what answered isn't an SSH server")
    return True


def route_device(host: str) -> str:
    """Network interface the laptop uses to reach host (vpn0, wlp3s0…), or "". Only the log's words depend on it
    (which network you are on): "" just says less, so its failures stay quiet (no ip on Windows and macOS)."""
    try:
        ip = socket.gethostbyname(host)
        out = subprocess.run(["ip", "route", "get", ip], capture_output=True, text=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError):  # quiet: only the log's wording depends on it (see above)
        return ""
    words = out.split()
    return words[words.index("dev") + 1] if "dev" in words[:-1] else ""


def network_name(dev: str) -> str:
    """NetworkManager connection on that interface, e.g. NJITsecure."""
    try:
        out = subprocess.run(["nmcli", "-t", "-f", "NAME,DEVICE", "connection", "show", "--active"],
                             capture_output=True, text=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError):  # quiet: only the log's wording; no nmcli off Linux
        return ""
    for line in out.splitlines():
        name, _, device = line.rpartition(":")
        if dev and device == dev:
            return name.replace("\\:", ":")
    return ""


def link_works(ssh: SshMaster) -> bool:
    """The login is alive and a command really gets through (not just a stale socket). No: last_failure says why."""
    _why.text = ""
    try:
        if not ssh.alive():
            return _failed("the SSH login is gone")
        res = ssh.on_login("true", timeout=15)
    except subprocess.TimeoutExpired:
        return _failed("the cluster didn't answer in 15 s")
    except (OSError, subprocess.SubprocessError) as e:
        return _failed(f"{type(e).__name__}: {e}")
    if res.returncode != 0:
        return _failed(f"a test command failed (exit code {res.returncode}): {(res.stderr or '').strip()[:200]}")
    return True
