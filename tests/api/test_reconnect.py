"""Owner, 2026-12-01: "can you make connection more persistent, even when I turn my laptop off it would be still
connected". Nothing on a sleeping laptop can hold a connection open, so a dropped cluster now connects again by
itself once the network is back (one try, so Duo asks at most once), using the same job."""

import threading
import time
from types import SimpleNamespace

import pytest

from hpc_hub.api import reconnect
from hpc_hub.api.methods import preferences
from hpc_hub.connect import session as session_mod
from hpc_hub.connect import vpn_sso
from hpc_hub.connect.session import LOST, ClusterSession, State
from hpc_hub.connect.vpn import VpnError
from hpc_hub.core import config
from hpc_hub.core.config import ClusterConfig
from hpc_hub.core.credentials import Login


class Fake:
    """A session as reconnect.py sees it."""

    def __init__(self, cid="wulver", state=State.ERROR, detail=LOST, vpn_only=False):
        self.cfg = SimpleNamespace(id=cid, host="login.example.edu", port=22,
                                   vpn=SimpleNamespace(enabled=False, gateway=""))
        self.state, self.detail, self.vpn_only = state, detail, vpn_only
        self.waiting, self.waits, self.connects = False, [], []
        self.connected = threading.Event()

    def set_waiting(self, on):
        self.waiting = on
        self.waits.append(on)

    def connect(self, ssh, vpn, vpn_only=False, auto=False):
        self.connects.append((ssh, vpn, vpn_only, auto))
        self.state, self.detail = State.SIGNING_IN, ""
        self.connected.set()


def logins(cfg):
    return Login("jdoe", "pw"), None


def no_blocker(s):
    return None


def go(s, back=lambda cfg: True, on=lambda: True, logins=logins, blocker=no_blocker, wait=5.0, poll=0.01):
    return reconnect.start(s, logins, blocker, on=on, back=back, wait=wait, poll=poll)


def finished(s, timeout=5.0):
    end = time.monotonic() + timeout
    while s.cfg.id in reconnect._waiting and time.monotonic() < end:
        time.sleep(0.01)
    assert s.cfg.id not in reconnect._waiting


def test_waits_for_the_network_then_connects_once_by_itself():
    s, looks = Fake(), []

    def back(cfg):
        looks.append(1)
        return len(looks) >= 3  # the Wi-Fi comes back on the third look

    assert go(s, back=back)
    assert s.connected.wait(5)
    finished(s)
    assert s.connects == [(Login("jdoe", "pw"), None, False, True)]  # auto: one try, then Reconnect is yours
    assert len(looks) == 3
    assert s.waits[0] is True and s.waiting is False  # the card said it was waiting, and no longer does


def test_a_vpn_only_connection_comes_back_as_vpn_only():
    s = Fake(vpn_only=True)
    go(s)
    assert s.connected.wait(5)
    assert s.connects[0][2] is True


def test_pressing_reconnect_or_disconnect_meanwhile_stops_the_wait():
    for state, detail in ((State.SIGNING_IN, ""), (State.DISCONNECTED, "")):
        s = Fake()
        go(s, back=lambda cfg: False)
        s.state, s.detail = state, detail
        finished(s)
        assert s.connects == [] and s.waiting is False


def test_another_error_is_not_a_drop():
    s = Fake(detail="Permission denied (publickey)")
    go(s)
    finished(s)
    assert s.connects == []


def test_turned_off_in_settings_does_nothing():
    s = Fake()
    assert go(s, on=lambda: False) is False
    assert s.waits == [] and s.connects == []


def test_a_second_drop_while_waiting_starts_no_second_wait():
    s = Fake()
    assert go(s, back=lambda cfg: False)
    assert go(s) is False
    s.state = State.DISCONNECTED
    finished(s)


def test_no_saved_login_or_another_vpn_in_the_way_leaves_it_to_you():
    def none(cfg):
        raise ValueError("Add your Wulver username in the cluster's settings first")

    for kw in ({"logins": none}, {"blocker": lambda s: object()}):
        s = Fake()
        go(s, **kw)
        finished(s)
        assert s.connects == [] and s.waiting is False


def test_gives_up_waiting_after_a_while():
    s = Fake()
    go(s, back=lambda cfg: False, wait=0.05)
    finished(s)
    assert s.connects == [] and s.waiting is False


def test_the_network_is_back_when_the_host_or_the_vpn_gateway_answers(monkeypatch):
    answers = {("login.example.edu", 22): False, ("vpn.example.edu", 443): True, ("vpn.example.edu", 8443): False}
    monkeypatch.setattr(reconnect, "reachable", lambda host, port: answers.get((host, port), False))
    cfg = SimpleNamespace(host="login.example.edu", port=22, vpn=SimpleNamespace(enabled=False, gateway=""))
    assert not reconnect.network_back(cfg)
    cfg.vpn = SimpleNamespace(enabled=True, gateway="https://vpn.example.edu")
    assert reconnect.network_back(cfg)
    cfg.vpn = SimpleNamespace(enabled=True, gateway="vpn.example.edu:8443")
    assert not reconnect.network_back(cfg)
    answers[("login.example.edu", 22)] = True  # on campus: no VPN needed
    assert reconnect.network_back(cfg)


# -- the session's side ----------------------------------------------------------------------------------------

class Listener:
    def __init__(self):
        self.states, self.lines, self.drops = [], [], []
        self.browser_asked = False

    def state_changed(self, s):
        self.states.append((s.state, s.detail, s.waiting))

    def log(self, s, line):
        self.lines.append(line)

    def lost(self, s):
        self.drops.append(s.state)

    def pick_browser(self, s):
        self.browser_asked = True
        return ""


def session(listener):
    return ClusterSession(ClusterConfig(id="t", name="Test", host="fake"), None, listener)


def test_a_drop_tells_the_listener_once():
    rec = Listener()
    s = session(rec)
    s.state = State.CONNECTED
    s.mark_lost()
    s.mark_lost()  # the health check and a failed job list both noticed
    assert rec.drops == [State.ERROR] and s.detail == LOST


def test_waiting_shows_on_the_card():
    rec = Listener()
    s = session(rec)
    s.set_waiting(True)
    s.set_waiting(True)
    s.set_waiting(False)
    assert [w for _, _, w in rec.states] == [True, False]


def test_signing_in_again_by_itself_opens_no_vpn_web_page(monkeypatch):
    rec = Listener()
    s = session(rec)
    s.auto = True
    monkeypatch.setattr(vpn_sso, "start", lambda gateway, ua: object())
    with pytest.raises(VpnError) as e:
        s._web_vpn_login(Login("jdoe", "pw"))
    assert str(e.value) == LOST  # the card still says dropped, with Reconnect
    assert not rec.browser_asked
    assert any("press Reconnect" in line for line in rec.lines)


def test_a_reconnect_you_press_is_not_automatic(monkeypatch):
    rec = Listener()
    s = session(rec)
    monkeypatch.setattr(threading.Thread, "start", lambda self: None)  # only the flag matters here
    s.connect(Login("jdoe", "pw"), None, auto=True)
    assert s.auto and any("by itself" in line for line in rec.lines)
    s.state = State.ERROR
    s.connect(Login("jdoe", "pw"), None)
    assert not s.auto


def test_the_session_module_names_the_drop():
    assert session_mod.LOST == "Connection lost"  # NotConnected.tsx and ClusterCard.tsx match this text


# -- the setting -------------------------------------------------------------------------------------------------

@pytest.fixture
def app_file(tmp_path, monkeypatch):
    path = tmp_path / "app.toml"
    monkeypatch.setattr(config, "APP_FILE", path)
    return path


def test_connecting_again_is_on_until_you_turn_it_off(app_file):
    assert preferences.get()["auto_reconnect"] is True
    assert reconnect.enabled()
    assert preferences.set_(auto_reconnect=False)["auto_reconnect"] is False
    assert not reconnect.enabled() and not config.load_app(app_file).auto_reconnect
    assert preferences.set_(monitor_bar=False)["auto_reconnect"] is False  # other changes keep it
