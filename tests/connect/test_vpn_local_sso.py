"""Linux: HPC Hub's own VPN hands openconnect HPC Hub's sign-in window, never the computer's default browser.

2026-12-08 owner: Yale Bouchet stayed at "Connecting VPN": Fedora's openconnect, given no browser, opened the Microsoft
sign-in in a tab of the owner's own Chrome, and HPC Hub waited for a sign-in it never saw."""

from pathlib import Path

from hpc_hub.connect import vpn_local
from hpc_hub.core.cluster_settings import ClusterConfig, VpnSettings


def cluster() -> ClusterConfig:
    return ClusterConfig(id="demo", name="Demo", host="login.example.edu",
                         vpn=VpnSettings(enabled=True, gateway="vpn.example.edu"))


def window(tmp_path: Path) -> Path:
    sso = tmp_path / "hpc-hub-sso"
    sso.write_text("#!/bin/sh\n")
    return sso


def test_linux_gets_the_sign_in_window(tmp_path, monkeypatch):
    sso = window(tmp_path)
    monkeypatch.setattr(vpn_local, "LINUX", True)
    monkeypatch.setattr(vpn_local, "SSO_BIN", sso)
    monkeypatch.setattr(vpn_local, "programs", lambda: None)
    assert vpn_local.LocalVpn(cluster(), print).external_browser == str(sso)


def test_the_window_goes_to_openconnect(tmp_path, monkeypatch):
    sso = window(tmp_path)
    monkeypatch.setattr(vpn_local, "LINUX", True)
    monkeypatch.setattr(vpn_local, "SSO_BIN", sso)
    monkeypatch.setattr(vpn_local, "programs", lambda: None)
    vpn = vpn_local.LocalVpn(cluster(), print)
    seen: list[list[str]] = []

    def run(argv, *a, **k):
        seen.append(argv)
        return 1, [], ["stopped here"]
    monkeypatch.setattr("hpc_hub.connect.vpn.run_interactive", run)
    monkeypatch.setattr("hpc_hub.connect.vpn.end_stale_sign_ins", lambda: None)
    try:
        vpn.authenticate("jdoe", "pw", lambda p: None, lambda: None)
    except Exception:  # noqa: BLE001 - only the command line matters here
        pass
    argv = seen[0]
    assert argv[argv.index("--external-browser") + 1] == str(sso)


def test_no_window_on_the_computer_no_flag(tmp_path, monkeypatch):
    monkeypatch.setattr(vpn_local, "LINUX", True)
    monkeypatch.setattr(vpn_local, "SSO_BIN", tmp_path / "missing")
    monkeypatch.setattr(vpn_local, "programs", lambda: None)
    assert vpn_local.LocalVpn(cluster(), print).external_browser == ""


def test_windows_and_macos_keep_the_app_page(tmp_path, monkeypatch):
    monkeypatch.setattr(vpn_local, "LINUX", False)
    monkeypatch.setattr(vpn_local, "SSO_BIN", window(tmp_path))
    monkeypatch.setattr(vpn_local, "programs", lambda: None)
    assert vpn_local.LocalVpn(cluster(), print).external_browser == ""
