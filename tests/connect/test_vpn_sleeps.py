"""Measuring how long the VPN's gateway keeps a session through a sleep (connect/vpn_sleeps.py). The owner chose to
measure NJIT's limit first (2026-12-02): past it, every wake means a new sign-in and Duo."""

from types import SimpleNamespace

import pytest

from hpc_hub.connect import vpn_android, vpn_local, vpn_sleeps
from hpc_hub.core.config import ClusterConfig


@pytest.fixture
def here(tmp_path, monkeypatch):
    monkeypatch.setattr(vpn_sleeps, "log_dir", lambda: tmp_path)
    monkeypatch.setenv("XDG_RUNTIME_DIR", str(tmp_path / "run"))
    (tmp_path / "run").mkdir()
    return tmp_path


class Fake(vpn_local.LocalVpn):
    def __init__(self, cfg, alive):
        super().__init__(cfg, print)
        self.alive = alive

    def _running(self, pid):
        return pid in self.alive


def session(alive: set[int], own=True):
    cfg = ClusterConfig(id="wulver", name="Wulver", host="login.example.edu")
    cfg.vpn.enabled = True
    logs: list[str] = []
    vpn = Fake(cfg, alive) if own else SimpleNamespace()
    return SimpleNamespace(cfg=cfg, vpn_used=True, vpn=vpn, _log=logs.append, logs=logs)


def state(pid: int, port: int = 40000):
    vpn_android._state_file("wulver").write_text(f'{{"pid": {pid}, "port": {port}}}')


def wake(s, slept, monkeypatch, answers=True, between=lambda: None):
    monkeypatch.setattr(vpn_android, "ssh_answers", lambda port, timeout=5: answers)
    later = []
    n = vpn_sleeps.after_wake([s], slept, later=lambda wait, fn: later.append(fn))
    between()  # what happened in the 90 s after waking
    for fn in later:
        fn()
    return n


def test_the_same_vpn_still_up_after_a_sleep_means_the_gateway_kept_it(here, monkeypatch):
    s = session({111})
    state(111)
    assert wake(s, 25 * 60, monkeypatch) == 1
    assert vpn_sleeps.entries()[-1] | {"at": ""} == {"at": "", "cluster": "wulver", "slept_min": 25, "kept": True,
                                                      "why": ""}
    assert "kept the session" in s.logs[-1] and "25 min" in s.logs[-1]


def test_a_vpn_gone_after_a_long_sleep_means_the_session_had_ended(here, monkeypatch):
    s = session(set())  # openconnect had ended
    state(111)
    s.vpn.messages_file().write_text("Reconnecting\nCookie was rejected by server; exiting.\n")
    wake(s, 9 * 3600, monkeypatch)
    last = vpn_sleeps.entries()[-1]
    assert last["kept"] is False and last["slept_min"] == 540 and "Cookie was rejected" in last["why"]
    assert vpn_sleeps.limit("wulver") == (None, 540)


def test_a_new_sign_in_after_waking_is_not_a_kept_session(here, monkeypatch):
    s = session({111, 222})
    state(111)
    wake(s, 3600, monkeypatch, between=lambda: state(222))  # Reconnect signed in again meanwhile
    assert vpn_sleeps.entries()[-1]["kept"] is False


def test_up_but_not_reaching_the_cluster_is_not_kept(here, monkeypatch):
    s = session({111})
    state(111)
    wake(s, 3600, monkeypatch, answers=False)
    assert vpn_sleeps.entries()[-1]["kept"] is False


def test_the_limit_is_between_the_longest_kept_and_the_shortest_ended(here):
    for slept, kept in ((10, True), (40, True), (600, False), (95, False)):
        vpn_sleeps.note("wulver", slept * 60, kept)
    vpn_sleeps.note("yale", 5 * 60, False)
    assert vpn_sleeps.limit("wulver") == (40, 95)


def test_short_sleeps_and_other_vpns_are_not_measured(here, monkeypatch):
    s = session({111})
    state(111)
    assert wake(s, 30, monkeypatch) == 0  # half a minute tells nothing
    assert wake(session({111}, own=False), 3600, monkeypatch) == 0  # NetworkManager's VPN: not ours to watch
    assert vpn_sleeps.entries() == []


def test_nothing_about_you_is_kept(here, monkeypatch):
    s = session({111})
    state(111)
    wake(s, 3600, monkeypatch)
    assert set(vpn_sleeps.entries()[-1]) == {"at", "cluster", "slept_min", "kept", "why"}
