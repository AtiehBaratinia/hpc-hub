"""The VPN without administrator (connect/vpn_local.py), end to end with the real programs: openconnect signs in
to a make-believe AnyConnect server (TLS, then CSTP packets) with --script-tun, hands the tunnel to
hpc-hub-vpn-tunnel, and SSH's local port reaches a make-believe cluster behind the server (the far_side example
of app/vpn-helper: a TCP/IP stack with an SSH-like server and DNS). No real VPN, no administrator.

Needs openconnect (on PATH, or HPC_HUB_TEST_OPENCONNECT) and the two Rust programs built
(`cargo build --bin hpc-hub-vpn-tunnel --example far_side` in app/vpn-helper); skipped without them. On Windows,
HPC_HUB_TEST_OPENCONNECT is the patched openconnect.exe, in its folder of DLLs."""

import base64
import datetime
import hashlib
import json
import os
import shutil
import socket
import ssl
import struct
import subprocess
import sys
import threading
import time
from pathlib import Path
from types import SimpleNamespace

import pytest

from hpc_hub.connect import vpn_android, vpn_helper, vpn_local
from hpc_hub.core import config, tunnels
from hpc_hub.core.config import ClusterConfig

ROOT = Path(__file__).resolve().parents[2]
EXE = ".exe" if sys.platform == "win32" else ""
COOKIE = "abc123-not-a-real-cookie"


def _built(name: str) -> Path | None:
    for kind in ("debug", "release"):
        p = ROOT / "app" / "vpn-helper" / "target" / kind / name
        if p.is_file():
            return p
    return None


OPENCONNECT = os.environ.get("HPC_HUB_TEST_OPENCONNECT") or shutil.which("openconnect")
TUNNEL = _built(f"hpc-hub-vpn-tunnel{EXE}")
FAR_SIDE = _built(f"examples/far_side{EXE}")
HAVE = bool(OPENCONNECT and TUNNEL and FAR_SIDE)
if os.environ.get("HPC_HUB_TEST_OPENCONNECT") and not HAVE:  # CI asked for it: missing programs are a failure
    raise RuntimeError(f"test_vpn_local needs the tunnel and far_side built (found {TUNNEL}, {FAR_SIDE})")
real = pytest.mark.skipif(not HAVE, reason="needs openconnect and app/vpn-helper's tunnel and far_side built")


# -- a make-believe AnyConnect server --------------------------------------------------------------------

def _certificate(folder: Path) -> tuple[Path, Path, str]:
    """A self-signed certificate for vpn.example.edu, and openconnect's pin for it."""
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID

    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "vpn.example.edu")])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(1).not_valid_before(now - datetime.timedelta(days=1))
            .not_valid_after(now + datetime.timedelta(days=1))
            .add_extension(x509.SubjectAlternativeName([x509.DNSName("vpn.example.edu")]), critical=False)
            .sign(key, hashes.SHA256()))
    cert_file, key_file = folder / "cert.pem", folder / "key.pem"
    cert_file.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    key_file.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                           serialization.NoEncryption()))
    spki = cert.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    return cert_file, key_file, "pin-sha256:" + base64.b64encode(hashlib.sha256(spki).digest()).decode()


CONNECTED = ("HTTP/1.1 200 CONNECTED\r\nX-CSTP-Version: 1\r\nX-CSTP-Address: 10.9.0.10\r\n"
             "X-CSTP-Netmask: 255.255.255.0\r\nX-CSTP-DNS: 10.9.0.53\r\nX-CSTP-Default-Domain: example.edu\r\n"
             "X-CSTP-MTU: 1300\r\nX-CSTP-Base-MTU: 1400\r\nX-CSTP-Keepalive: 20\r\nX-CSTP-DPD: 30\r\n"
             "X-CSTP-Lease-Duration: 1209600\r\nX-CSTP-Session-Timeout: none\r\nX-CSTP-Idle-Timeout: none\r\n"
             "X-CSTP-Disconnected-Timeout: none\r\nX-CSTP-Keep: true\r\nX-CSTP-Rekey-Method: none\r\n\r\n")


class FakeVpnServer:
    """TLS on a local port. CONNECT /CSCOSSLC/tunnel with the right cookie: CSTP, its data packets to and from the
    far side. Anything else (the logout page): 200, nothing."""

    def __init__(self, folder: Path):
        cert, key, self.pin = _certificate(folder)
        self.ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        self.ctx.load_cert_chain(cert, key)
        self.listener = socket.create_server(("127.0.0.1", 0))
        self.port = self.listener.getsockname()[1]
        self.seen: list[str] = []  # "tunnel", "bye" (CSTP disconnect), "GET /path"
        self.far: list[subprocess.Popen] = []
        self.keep_far = False  # one far side for every tunnel, as a cluster outlives the VPN's connections
        self.conns: list[ssl.SSLSocket] = []
        self._to_tunnel = None
        threading.Thread(target=self._serve, daemon=True).start()

    def drop(self) -> None:
        """The network goes away under the tunnel (the laptop slept, the Wi-Fi changed)."""
        for c in self.conns:
            try:
                c.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass

    def _serve(self) -> None:
        while True:
            try:
                raw, _ = self.listener.accept()
            except OSError:
                return
            threading.Thread(target=self._client, args=(raw,), daemon=True).start()

    def _client(self, raw: socket.socket) -> None:
        try:
            conn = self.ctx.wrap_socket(raw, server_side=True)
            head = b""
            while b"\r\n\r\n" not in head:
                chunk = conn.recv(4096)
                if not chunk:
                    return
                head += chunk
            request = head.decode(errors="replace")
            first = request.split("\r\n", 1)[0]
            if first.startswith("CONNECT /CSCOSSLC/tunnel") and f"webvpn={COOKIE}" in request:
                self.seen.append("tunnel")
                conn.sendall(CONNECTED.encode())
                self._tunnel(conn, head.split(b"\r\n\r\n", 1)[1])
            else:
                self.seen.append(" ".join(first.split()[:2]))
                conn.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                conn.close()
        except (OSError, ssl.SSLError):
            pass

    def _tunnel(self, conn: ssl.SSLSocket, rest: bytes) -> None:
        self.conns.append(conn)
        lock = threading.Lock()  # one TLS call at a time

        def send(kind: int, payload: bytes = b"") -> None:
            with lock:
                conn.sendall(b"STF\x01" + struct.pack(">H", len(payload)) + bytes([kind, 0]) + payload)

        if self.keep_far and self.far:  # the same cluster behind a new connection: its packets come here now
            far = self.far[0]
            self._to_tunnel = send
        else:
            far = subprocess.Popen([str(FAR_SIDE)], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            self.far.append(far)
            self._to_tunnel = send
            if self.keep_far:
                threading.Thread(target=self._from_far, args=(far, lambda: self._to_tunnel), daemon=True).start()
            else:
                threading.Thread(target=self._from_far, args=(far, lambda: send), daemon=True).start()
        conn.settimeout(0.02)
        buf = rest
        try:
            while True:
                while len(buf) >= 8 and buf.startswith(b"STF\x01"):
                    size, kind = struct.unpack(">H", buf[4:6])[0], buf[6]
                    if len(buf) < 8 + size:
                        break
                    payload, buf = buf[8:8 + size], buf[8 + size:]
                    if kind == 0:  # data: an IP packet for the far side
                        far.stdin.write(struct.pack(">H", len(payload)) + payload)
                        far.stdin.flush()
                    elif kind == 3:  # dead peer detection request
                        send(4)
                    elif kind == 5:  # disconnect: openconnect logged out
                        self.seen.append("bye")
                        return
                try:
                    with lock:
                        chunk = conn.recv(65536)
                except (TimeoutError, socket.timeout, ssl.SSLWantReadError):
                    continue
                if not chunk:
                    return
                buf += chunk
        except (OSError, ssl.SSLError):
            pass
        finally:
            if not self.keep_far:
                far.kill()
            conn.close()

    @staticmethod
    def _from_far(far: subprocess.Popen, sender) -> None:
        """The far side's packets, to whichever connection carries the tunnel now (one dropped: lost, as on a
        real network)."""
        while len(head := far.stdout.read(2)) == 2:
            packet = far.stdout.read(struct.unpack(">H", head)[0])
            try:
                sender()(0, packet)
            except (OSError, ssl.SSLError):
                pass

    def close(self) -> None:
        self.listener.close()
        for p in self.far:
            p.kill()


@pytest.fixture
def server(tmp_path, monkeypatch):
    folder = tmp_path / "vpn"
    if sys.platform in ("win32", "darwin"):  # the shipped openconnect with its libraries, and the tunnel beside it
        shutil.copytree(Path(OPENCONNECT).parent, folder)
        shutil.copy(TUNNEL, folder / vpn_local.TUNNEL)
    else:
        folder.mkdir()
        (folder / vpn_local.OPENCONNECT).symlink_to(OPENCONNECT)
        (folder / vpn_local.TUNNEL).symlink_to(TUNNEL)
    monkeypatch.setenv("HPC_HUB_VPN_DIR", str(folder))
    monkeypatch.setenv("XDG_RUNTIME_DIR", str(tmp_path / "run"))
    (tmp_path / "run").mkdir()
    s = FakeVpnServer(tmp_path)
    yield s
    vpn_android._stop_all(everywhere=True)
    s.close()


def cluster(gateway: str) -> ClusterConfig:
    cfg = ClusterConfig(id="wulver", name="Wulver", host="login.example.edu")
    cfg.vpn.enabled = True
    cfg.vpn.gateway = gateway
    return cfg


@real
def test_ssh_reaches_the_cluster_through_hpc_hubs_own_vpn(server):
    lines: list[str] = []
    gateway = f"vpn.example.edu:{server.port}"
    vpn = vpn_local.LocalVpn(cluster(gateway), lines.append)
    vpn.ensure_profile()
    assert not vpn.is_active()
    vpn.up({"COOKIE": COOKIE, "HOST": gateway, "FINGERPRINT": server.pin,
            "RESOLVE": "vpn.example.edu:127.0.0.1"})
    port = tunnels.local_port("login.example.edu", 22)
    assert port and vpn.is_active()
    assert server.seen == ["tunnel"]

    with socket.create_connection(("127.0.0.1", port), timeout=10) as c:
        f = c.makefile("rwb")
        assert f.readline() == b"SSH-2.0-far-side\r\n"
        f.write(b"hello through the tunnel\n")
        f.flush()
        assert f.readline() == b"hello through the tunnel\n"
    assert not any(COOKIE in line for line in lines)

    vpn.down()
    deadline = time.monotonic() + 10
    while "bye" not in server.seen and time.monotonic() < deadline:
        time.sleep(0.1)
    assert "bye" in server.seen, f"openconnect didn't log out: {server.seen} {lines[-5:]}"
    assert not vpn.is_active() and tunnels.local_port("login.example.edu", 22) is None


# -- choosing it (no real programs needed) ---------------------------------------------------------------

@pytest.fixture
def windows(tmp_path, monkeypatch):
    """A Windows of make-believe: the two programs in a folder, app.toml in tmp_path."""
    folder = tmp_path / "vpn"
    folder.mkdir()
    for name in ("openconnect.exe", "hpc-hub-vpn-tunnel.exe"):
        (folder / name).write_text("")
    monkeypatch.setattr(vpn_local, "WINDOWS", True)
    monkeypatch.setattr(vpn_local, "MAC", False)
    monkeypatch.setattr(vpn_local, "LINUX", False)
    monkeypatch.setattr(vpn_local, "OPENCONNECT", "openconnect.exe")
    monkeypatch.setattr(vpn_local, "TUNNEL", "hpc-hub-vpn-tunnel.exe")
    monkeypatch.setenv("HPC_HUB_VPN_DIR", str(folder))
    monkeypatch.setattr(config, "APP_FILE", tmp_path / "app.toml")
    monkeypatch.setattr(vpn_helper, "installed_version", lambda address=None: None)
    return folder


def test_a_standard_windows_account_gets_hpc_hubs_own_vpn(windows, monkeypatch):
    cfg = cluster("vpn.example.edu")
    monkeypatch.setattr(vpn_helper, "standard_user", lambda: True)
    assert vpn_local.used(cfg)
    monkeypatch.setattr(vpn_helper, "installed_version", lambda address=None: vpn_helper.VERSION)
    assert not vpn_local.used(cfg)  # IT installed the helper for it: the full VPN


def test_an_administrator_gets_it_after_saying_not_now(windows, monkeypatch):
    cfg = cluster("vpn.example.edu")
    monkeypatch.setattr(vpn_helper, "standard_user", lambda: False)
    assert not vpn_local.used(cfg)
    vpn_local.choose()
    assert vpn_local.used(cfg) and config.load_app(config.APP_FILE).vpn_mode == "own"


def test_never_without_its_programs_or_off_windows(windows, monkeypatch):
    cfg = cluster("vpn.example.edu")
    monkeypatch.setattr(vpn_helper, "standard_user", lambda: True)
    (windows / "hpc-hub-vpn-tunnel.exe").unlink()
    assert not vpn_local.used(cfg)
    (windows / "hpc-hub-vpn-tunnel.exe").write_text("")
    monkeypatch.setattr(vpn_local, "WINDOWS", False)
    assert not vpn_local.used(cfg)


def test_the_helpers_prompt_offers_it_and_not_now_chooses_it(windows, monkeypatch):
    monkeypatch.setattr(vpn_helper, "WINDOWS", True)
    monkeypatch.setattr(vpn_helper, "standard_user", lambda: False)
    asked: list[str] = []
    vpn = vpn_helper.HelperVpn(cluster("vpn.example.edu"), print,
                               lambda title, text: asked.append(text) or False)
    with pytest.raises(vpn_helper.UseOwnVpn):
        vpn.ensure_profile()
    assert "Not now: HPC Hub uses its own VPN" in asked[0]


def test_the_forwarder_is_quoted_for_windows(windows, tmp_path, monkeypatch):
    monkeypatch.setattr(vpn_local, "WINDOWS", True)
    monkeypatch.setenv("XDG_RUNTIME_DIR", str(tmp_path / "run"))
    (tmp_path / "run").mkdir()
    vpn = vpn_local.LocalVpn(cluster("vpn.example.edu"), print)
    vpn.ocproxy = r"C:\Users\jdoe\AppData\Local\HPC Hub\vpn\hpc-hub-vpn-tunnel.exe"
    script = vpn.script(52011)
    assert script.startswith('"C:\\Users\\jdoe\\AppData\\Local\\HPC Hub\\vpn\\hpc-hub-vpn-tunnel.exe" -L '
                             "52011:login.example.edu:22 -k 30 --pid-file ")


def test_a_mac_uses_hpc_hubs_own_vpn_unless_you_chose_the_helper(windows, monkeypatch):
    monkeypatch.setattr(vpn_local, "WINDOWS", False)
    monkeypatch.setattr(vpn_local, "MAC", True)
    monkeypatch.setattr(vpn_helper, "standard_user", lambda: False)  # an administrator, even
    cfg = cluster("vpn.example.edu")
    assert vpn_local.used(cfg)  # nothing to install, so nothing asks for a password
    monkeypatch.setattr(vpn_helper, "installed_version", lambda address=None: vpn_helper.VERSION)
    assert not vpn_local.used(cfg)  # set up before: the full VPN, and it asks nothing more
    monkeypatch.setattr(vpn_helper, "installed_version", lambda address=None: "1")
    assert vpn_local.used(cfg)  # an older helper would ask again to update: not that
    app = config.load_app(config.APP_FILE)
    app.vpn_mode = "helper"
    config.save_app(app, config.APP_FILE)
    assert not vpn_local.used(cfg)  # you chose the helper in Settings


def test_no_cluster_vpn_no_vpn(windows, monkeypatch):
    monkeypatch.setattr(vpn_helper, "standard_user", lambda: True)
    cfg = cluster("vpn.example.edu")
    cfg.vpn.enabled = False
    assert not vpn_local.used(cfg)


def _ended(windows, tmp_path, monkeypatch, logout: bool) -> list[int]:
    """Stop a make-believe Windows tunnel (openconnect 11, forwarder 22): which pids were ended, in order."""
    monkeypatch.setenv("XDG_RUNTIME_DIR", str(tmp_path / "run"))
    (tmp_path / "run").mkdir(exist_ok=True)
    vpn = vpn_local.LocalVpn(cluster("vpn.example.edu"), print)
    vpn._pid_file().write_text("22")
    alive = {11, 22}
    ended: list[int] = []

    def kill(pid, sig):
        ended.append(pid)
        alive.discard(pid)
        if pid == 22:
            alive.discard(11)  # its pipe closed: openconnect logs out and exits

    monkeypatch.setattr(vpn_local.os, "kill", kill)
    monkeypatch.setattr(vpn_local, "_ours", lambda pid, name: pid in alive)
    monkeypatch.setattr(vpn_local.LocalVpn, "_running", lambda self, pid: pid in alive)
    (vpn._stop if logout else vpn._drop)(11, None)
    assert not vpn._pid_file().exists()
    return ended


def test_on_windows_down_ends_the_forwarder_so_openconnect_logs_out(windows, tmp_path, monkeypatch):
    assert _ended(windows, tmp_path, monkeypatch, logout=True) == [22]


def test_on_windows_a_dead_tunnel_ends_openconnect_first_so_it_keeps_its_sign_in(windows, tmp_path, monkeypatch):
    assert _ended(windows, tmp_path, monkeypatch, logout=False) == [11, 22]


@real
def test_a_tunnel_started_again_keeps_its_sign_in(server):
    """resume (a tunnel up but carrying nothing): openconnect ends without logging out, and a new one connects
    with the same sign-in, so nothing is asked again."""
    lines: list[str] = []
    gateway = f"vpn.example.edu:{server.port}"
    vpn = vpn_local.LocalVpn(cluster(gateway), lines.append)
    vpn.up({"COOKIE": COOKIE, "HOST": gateway, "FINGERPRINT": server.pin, "RESOLVE": "vpn.example.edu:127.0.0.1"})
    assert vpn.resume(), lines[-5:]
    assert server.seen == ["tunnel", "tunnel"], "the first one logged out"
    port = tunnels.local_port("login.example.edu", 22)
    with socket.create_connection(("127.0.0.1", port), timeout=10) as c:
        assert c.makefile("rb").readline() == b"SSH-2.0-far-side\r\n"
    assert not any(COOKIE in line for line in lines)
    vpn.down()


# -- Linux (2026-12-01): NetworkManager's VPN signs out whenever the laptop sleeps, so Duo every morning --------

@pytest.fixture
def linux(tmp_path, monkeypatch):
    """A Linux of make-believe: HPC Hub ships only the tunnel; openconnect is the computer's."""
    resources = tmp_path / "res"
    (resources / "vpn").mkdir(parents=True)
    (resources / "vpn" / "hpc-hub-vpn-tunnel").write_text("")
    system = tmp_path / "usr-bin-openconnect"
    system.write_text("")
    monkeypatch.delenv("HPC_HUB_VPN_DIR", raising=False)
    monkeypatch.setenv("HPC_HUB_RESOURCES", str(resources))
    for name, on in (("WINDOWS", False), ("MAC", False), ("LINUX", True)):
        monkeypatch.setattr(vpn_local, name, on)
    monkeypatch.setattr(vpn_local, "OPENCONNECT", "openconnect")
    monkeypatch.setattr(vpn_local, "TUNNEL", "hpc-hub-vpn-tunnel")
    monkeypatch.setattr(vpn_local, "system_openconnect", lambda: system)
    monkeypatch.setattr(vpn_helper, "needs_helper", lambda: False)  # Linux has no VPN helper (tests run anywhere)
    monkeypatch.setattr(config, "APP_FILE", tmp_path / "app.toml")
    return resources, system


def test_linux_uses_hpc_hubs_own_vpn_with_the_computers_openconnect(linux):
    resources, system = linux
    assert vpn_local.programs() == (system, resources / "vpn" / "hpc-hub-vpn-tunnel")
    assert vpn_local.used(cluster("vpn.example.edu"))  # it stays signed in while the laptop sleeps


def test_linux_keeps_networkmanagers_vpn_if_you_chose_it_or_something_is_missing(linux, monkeypatch):
    resources, _ = linux
    cfg = cluster("vpn.example.edu")
    app = config.load_app(config.APP_FILE)
    app.vpn_mode = "helper"  # Settings: HPC Hub's own VPN off
    config.save_app(app, config.APP_FILE)
    assert not vpn_local.used(cfg)
    app.vpn_mode = ""
    config.save_app(app, config.APP_FILE)
    monkeypatch.setattr(vpn_local, "system_openconnect", lambda: None)
    assert not vpn_local.used(cfg)  # no openconnect on this computer
    monkeypatch.setattr(vpn_local, "system_openconnect", lambda: linux[1])
    (resources / "vpn" / "hpc-hub-vpn-tunnel").unlink()
    assert not vpn_local.used(cfg)  # an older HPC Hub without the tunnel


def test_linux_vpn_only_is_networkmanagers(linux):
    from hpc_hub.connect.session import ClusterSession
    from hpc_hub.connect.vpn import Vpn
    s = ClusterSession(cluster("vpn.example.edu"), None, SimpleNamespace(state_changed=print, log=print))
    assert vpn_local.is_local(s.vpn)
    s.vpn_only = True  # for the whole computer: the own VPN carries only HPC Hub's connections
    assert type(s.vpn) is Vpn


def test_openconnect_keeps_trying_to_get_back_in_after_the_laptop_wakes(linux):
    vpn = vpn_local.LocalVpn(cluster("vpn.example.edu"), print)
    i = vpn.extra_args.index("--reconnect-timeout")
    assert int(vpn.extra_args[i + 1]) >= 1800  # openconnect's default is 5 minutes


def test_closing_hpc_hub_leaves_the_vpn_up_for_the_next_one(monkeypatch):
    stopped = []
    monkeypatch.setattr(vpn_android, "_started", {"wulver": SimpleNamespace(poll=lambda: None, pid=11)})
    monkeypatch.setattr(vpn_android, "_stoppers", {"wulver": lambda pid, proc: stopped.append(pid)})
    monkeypatch.setattr(vpn_android.sys, "platform", "linux")
    vpn_android._stop_all()
    assert stopped == []  # picked up again when HPC Hub opens, with no new sign-in
    monkeypatch.setattr(vpn_android.sys, "platform", "android")
    vpn_android._stop_all()
    assert stopped == [11]  # the phone app takes its tunnels with it


@real
def test_after_the_network_drops_the_vpn_and_the_ssh_through_it_go_on_without_a_new_sign_in(server):
    """Owner, 2026-12-01: "when she connects again it won't ask Duo". The network goes away under the VPN (the
    laptop slept); openconnect gets back in with the sign-in it has, and the connection to the cluster that was
    open through it carries on: no new VPN sign-in, no new SSH login, so no Duo."""
    server.keep_far = True
    lines: list[str] = []
    gateway = f"vpn.example.edu:{server.port}"
    vpn = vpn_local.LocalVpn(cluster(gateway), lines.append)
    vpn.up({"COOKIE": COOKIE, "HOST": gateway, "FINGERPRINT": server.pin, "RESOLVE": "vpn.example.edu:127.0.0.1"})
    port = tunnels.local_port("login.example.edu", 22)
    with socket.create_connection(("127.0.0.1", port), timeout=30) as c:
        f = c.makefile("rwb")
        assert f.readline() == b"SSH-2.0-far-side\r\n"
        f.write(b"before\n")
        f.flush()
        assert f.readline() == b"before\n"

        server.drop()
        deadline = time.monotonic() + 30
        while server.seen.count("tunnel") < 2 and time.monotonic() < deadline:
            time.sleep(0.1)
        assert server.seen.count("tunnel") == 2, f"openconnect didn't get back in: {server.seen} {lines[-5:]}"
        assert "bye" not in server.seen and vpn.is_active()

        f.write(b"after\n")  # the same connection, as an SSH login would be
        f.flush()
        assert f.readline() == b"after\n"
    assert tunnels.local_port("login.example.edu", 22) == port
    vpn.down()


_START_AND_QUIT = """
import json, sys
from hpc_hub.connect import vpn_local
from hpc_hub.core.config import ClusterConfig
cfg = ClusterConfig(id="wulver", name="Wulver", host="login.example.edu")
cfg.vpn.enabled = True
cfg.vpn.gateway = sys.argv[1]
vpn_local.LocalVpn(cfg, print).up(json.loads(sys.argv[2]))
"""  # then HPC Hub quits, as closing its window does: the VPN stays for the next one


@real
@pytest.mark.skipif(sys.platform == "win32", reason="SIGPIPE: Linux and macOS")
def test_the_vpn_outlives_the_hpc_hub_that_started_it_when_the_network_drops(server):
    """Owner, 2026-12-02: "the vpn still not persistent, I want vpn work for days". HPC Hub started the VPN, then
    was closed and opened again (it was, three times that night); the laptop slept and on waking openconnect's
    first "reconnecting" line went down a pipe nobody read any more, and SIGPIPE ended it (and the tunnel, whose
    eprintln! panics on a closed stderr). Their messages go to a file now, which outlives HPC Hub."""
    server.keep_far = True
    gateway = f"vpn.example.edu:{server.port}"
    auth = {"COOKIE": COOKIE, "HOST": gateway, "FINGERPRINT": server.pin, "RESOLVE": "vpn.example.edu:127.0.0.1"}
    subprocess.run([sys.executable, "-c", _START_AND_QUIT, gateway, json.dumps(auth)], cwd=ROOT, check=True,
                   timeout=90, capture_output=True)
    state = vpn_android._read_state("wulver")
    assert state, "the VPN didn't come up"
    vpn = vpn_local.LocalVpn(cluster(gateway), print)
    try:
        assert vpn.is_active()
        server.drop()  # the laptop slept: openconnect has something to say now
        deadline = time.monotonic() + 30
        while server.seen.count("tunnel") < 2 and time.monotonic() < deadline:
            time.sleep(0.1)
        assert server.seen.count("tunnel") == 2, f"openconnect didn't get back in: {server.seen}"
        time.sleep(1)
        assert vpn.is_active(), "openconnect ended once HPC Hub was gone"
        with socket.create_connection(("127.0.0.1", state["port"]), timeout=30) as c:
            assert c.makefile("rb").readline() == b"SSH-2.0-far-side\r\n"  # and the tunnel still carries
        said = vpn.messages_file().read_text()
        assert said.strip() and COOKIE not in said
    finally:
        vpn.down()


@pytest.fixture
def messages(tmp_path, monkeypatch):
    """HPC Hub's own VPN with a stand-in for openconnect: a Python that says a few lines on stderr."""
    monkeypatch.setenv("XDG_RUNTIME_DIR", str(tmp_path / "run"))
    (tmp_path / "run").mkdir()
    lines: list[str] = []
    return vpn_local.LocalVpn(cluster("vpn.example.edu"), lines.append), lines


def _says(*words: str, code: int = 0) -> list[str]:
    return [sys.executable, "-c", f"import sys; sys.stderr.write({chr(10).join(words)!r} + '\\n'); sys.exit({code})"]


def test_the_vpns_messages_go_to_a_file_not_a_pipe_to_hpc_hub(messages):
    vpn, _ = messages
    proc = vpn._spawn(_says("Connected as 10.0.0.2"))
    proc.wait(30)
    assert proc.stderr is None  # nothing of HPC Hub's for openconnect to write into, so HPC Hub may close
    assert vpn.messages_file().read_text().strip() == "Connected as 10.0.0.2"
    if sys.platform != "win32":
        assert vpn.messages_file().stat().st_mode & 0o077 == 0  # yours alone


def test_hpc_hub_still_logs_them_and_knows_the_last_words(messages):
    vpn, lines = messages
    last: list[str] = []
    proc = vpn._spawn(_says("POST https://vpn.example.edu/", "Cookie was rejected by server", code=1))
    vpn._pump(proc, last)  # returns once openconnect has ended and every line is read
    assert lines == ["vpn: POST https://vpn.example.edu/", "vpn: Cookie was rejected by server"]
    assert last == ["Cookie was rejected by server"]  # what the card says when the VPN didn't come up


def test_each_start_has_a_fresh_file(messages):
    vpn, _ = messages
    vpn._spawn(_says("first")).wait(30)
    vpn._spawn(_says("second")).wait(30)
    assert vpn.messages_file().read_text().strip() == "second"


def test_the_phone_keeps_its_pipe(tmp_path, monkeypatch):
    """Android ends its tunnels with the app (_stop_all), so there the pipe can't outlive its reader."""
    monkeypatch.setenv("XDG_RUNTIME_DIR", str(tmp_path))
    vpn = vpn_android.AndroidVpn(cluster("vpn.example.edu"), print)
    proc = vpn._spawn(_says("hello"))
    assert proc.stderr is not None
    proc.communicate(timeout=30)
