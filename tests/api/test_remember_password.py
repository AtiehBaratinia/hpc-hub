"""Settings > Advanced > Remember password (2026-12-03, the owner: "some users don't feel safe saving their password,
so we want to make it optional"). Off on a new install: setup asks for the username only, Connect asks for the
password and keeps it in memory until HPC Hub quits. On: saved in the keyring as before. Made-up logins only, and a
fake keyring: nothing here reads or writes the real one, or the real settings files."""

import pytest

from hpc_hub.api import hub as hub_mod
from hpc_hub.api.hub import Hub
from hpc_hub.api.methods import logins, setup
from hpc_hub.core import config, credentials, pairing
from hpc_hub.core.credentials import Login

PW = "pw-not-real"


@pytest.fixture
def keyring(monkeypatch):
    store: dict[tuple[str, str], Login] = {}
    monkeypatch.setattr(credentials, "load", lambda c, k: store.get((c, k)))
    monkeypatch.setattr(credentials, "save", lambda c, k, login: store.__setitem__((c, k), login))
    monkeypatch.setattr(credentials, "clear", lambda c, k: store.pop((c, k), None))
    return store


@pytest.fixture
def hub(tmp_path, monkeypatch, keyring):
    monkeypatch.setattr(config, "APP_FILE", tmp_path / "app.toml")
    monkeypatch.setattr(config, "CONFIG_FILE", tmp_path / "clusters.toml")
    h = Hub.__new__(Hub)  # no askpass socket, no config from disk
    h.clusters = config.default_clusters()
    h.sessions = {c.id: type("S", (), {"cfg": c})() for c in h.clusters}
    h.asked = []

    def question(kind, data):
        h.asked.append((kind, data))
        return h.answer_with
    h.answer_with = PW
    h.question = question
    h.saves = 0

    def save():
        h.saves += 1
    h.save_clusters = save

    def use(ids):
        h.clusters = [c for c in config.default_clusters() if c.id in ids]
        h.sessions = {c.id: type("S", (), {"cfg": c})() for c in h.clusters}
    h.use_clusters = use
    monkeypatch.setattr(hub_mod, "_hub", h)
    return h


def cfg(h, cid="delta"):  # Delta: no VPN, a password login
    return h.sessions[cid].cfg


def test_a_new_install_starts_off_and_setup_asks_for_the_username_only(hub, keyring):
    assert config.first_run(config.load_app(config.APP_FILE), config.CONFIG_FILE)
    setup.choose(["wulver", "delta"])
    assert logins.remember() == {"on": False}
    assert config.load_app(config.APP_FILE).remember_passwords == "off"
    assert [c.remember_password for c in hub.clusters] == [False, False]
    assert logins.login("delta")["remember"] is False  # setup's sign-in step shows no password box
    logins.set_login("delta", "ssh", "jdoe", None, remember=False)  # its Continue: the username only
    assert keyring == {("delta", "ssh"): Login("jdoe", "")}


def test_a_cluster_turned_on_later_remembers_as_the_others(hub, keyring):
    hub.clusters = [cfg(hub, "delta")]
    config.save_app(config.AppSettings(clusters="delta", remember_passwords="off"), config.APP_FILE)
    setup.choose(["delta", "sdsc"])
    assert next(c for c in hub.clusters if c.id == "sdsc").remember_password is False


def test_connect_with_no_saved_password_asks_once_keeps_it_in_memory_and_reconnect_reuses_it(hub, keyring):
    c = cfg(hub)
    c.remember_password = False
    keyring["delta", "ssh"] = Login("jdoe", "")
    ssh, vpn = logins.for_connect(c)
    assert (ssh, vpn, hub.asked) == (Login("jdoe", ""), None, [])  # Connect itself never waits on a question
    assert hub.password(hub.sessions["delta"], "ssh", "jdoe") == PW  # the cluster asked: the window asks you
    assert len(hub.asked) == 1 and hub.asked[0][0] == "ask" and "jdoe" in hub.asked[0][1]["prompt"]
    assert hub.asked[0][1]["note"] == "HPC Hub keeps it only until you quit."
    # reconnecting after a sleep, and the next Connect in this run: from memory, nothing asked
    assert logins.for_connect(c)[0] == Login("jdoe", PW)
    assert hub.password(hub.sessions["delta"], "ssh", "jdoe", ask=False) == PW
    assert len(hub.asked) == 1
    assert keyring == {("delta", "ssh"): Login("jdoe", "")}  # never in the keyring


def test_reconnecting_by_itself_finds_no_password_and_asks_nobody(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    cfg(hub).remember_password = False
    assert hub.password(hub.sessions["delta"], "ssh", "jdoe", ask=False) is None and hub.asked == []


def test_a_closed_password_window_keeps_nothing(hub, keyring):
    hub.answer_with = None
    cfg(hub).remember_password = False
    assert logins.password_for(cfg(hub), "ssh", "jdoe") is None
    assert hub.__dict__.get("passwords", {}) == {}


def test_a_refused_password_is_asked_again_next_time(hub, keyring):
    c = cfg(hub)
    keyring["delta", "ssh"] = Login("jdoe", "")
    assert logins.password_for(c, "ssh", "jdoe") == PW  # remembered: saved too, as before
    assert keyring["delta", "ssh"] == Login("jdoe", PW)
    hub.password_refused(hub.sessions["delta"], "ssh")
    assert keyring["delta", "ssh"] == Login("jdoe", "") and logins.for_connect(c)[0].password == ""
    assert logins.password_for(c, "ssh", "jdoe") == PW and len(hub.asked) == 2


def test_switched_on_saves_as_before(hub, keyring):
    logins.set_remember(True)
    assert config.load_app(config.APP_FILE).remember_passwords == "on" and logins.remember() == {"on": True}
    assert all(c.remember_password for c in hub.clusters) and hub.saves == 1
    logins.set_login("delta", "ssh", "jdoe", PW, remember=True)
    assert keyring["delta", "ssh"] == Login("jdoe", PW)
    assert logins.for_connect(cfg(hub))[0] == Login("jdoe", PW) and hub.asked == []


def test_switched_on_saves_the_password_typed_in_this_run(hub, keyring):
    logins.set_remember(False)
    logins.set_login("delta", "ssh", "jdoe", PW, remember=False)
    assert keyring["delta", "ssh"] == Login("jdoe", "")
    logins.set_remember(True)
    assert keyring["delta", "ssh"] == Login("jdoe", PW)


def test_an_install_with_a_saved_password_is_on_and_one_without_is_off(hub, keyring):
    assert config.load_app(config.APP_FILE).remember_passwords == ""  # never chosen
    assert logins.remember() == {"on": False}
    keyring["wulver", "ssh"] = Login("jdoe", "")
    assert logins.remember() == {"on": False}  # a username alone
    keyring["delta", "ssh"] = Login("jdoe", PW)
    assert logins.remember() == {"on": True}
    hub.clusters = [cfg(hub, "wulver"), cfg(hub, "delta")]
    logins.new_install(hub.clusters)  # setup run again on it: nothing changes
    assert config.load_app(config.APP_FILE).remember_passwords == "" and cfg(hub).remember_password


def test_switched_off_removes_the_saved_passwords_and_keeps_the_usernames(hub, keyring):
    keyring.update({("wulver", "ssh"): Login("jdoe", PW), ("yale", "vpn"): Login("jdoe@example.edu", PW),
                    ("sdsc", "ssh"): Login("jdoe", ""), ("globus", "tokens"): Login("globus", "{}")})
    logins.set_remember(False)
    assert keyring == {("wulver", "ssh"): Login("jdoe", ""), ("yale", "vpn"): Login("jdoe@example.edu", ""),
                       ("sdsc", "ssh"): Login("jdoe", ""), ("globus", "tokens"): Login("globus", "{}")}
    assert not any(c.remember_password for c in hub.clusters) and logins.remember() == {"on": False}
    # this run still knows them (a dropped connection connects again by itself); never on disk
    assert logins.for_connect(cfg(hub, "wulver"))[0] == Login("jdoe", PW) and hub.asked == []
    assert PW not in config.APP_FILE.read_text()


def test_the_phone_gets_the_username_only_when_no_password_is_saved(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    hub.__dict__["passwords"] = {("delta", "ssh"): PW}  # typed in this run: stays on this computer
    entries = pairing.saved(["delta"])
    assert entries == [pairing.Entry("delta", "jdoe", "")]
    code = pairing.code(pairing.Code(entries), "ABCDE-FGHJK")
    got = pairing.parse(code, "ABCDE-FGHJK")
    assert got.entries[0].username == "jdoe" and got.entries[0].password == ""


def test_the_phone_saves_a_username_without_a_password(hub, keyring):
    """On the phone, a code with the username only: saved as it is, and the password is asked there on Connect."""
    logins.set_login("delta", "ssh", "jdoe", None, cfg(hub).remember_password)
    assert keyring["delta", "ssh"] == Login("jdoe", "")
    assert logins.for_connect(cfg(hub))[0] == Login("jdoe", "")


def test_auto_reconnect_uses_the_logins_for_connect(hub, monkeypatch):
    """hub.lost hands reconnect the logins for_connect gives (it named a function that no longer existed)."""
    from hpc_hub.api import reconnect
    got = {}
    monkeypatch.setattr(reconnect, "start", lambda s, logins_fn, blocker: got.update(fn=logins_fn) or False)
    Hub.lost(hub, hub.sessions["delta"])
    assert got["fn"] is logins.for_connect


def test_the_phones_first_start_keeps_its_own_switch_on(hub, keyring, monkeypatch):
    """The phone has no Advanced page: its sign-in form has a Remember password switch per cluster, on at first."""
    monkeypatch.setattr(logins.sys, "platform", "android")
    setup.choose(["delta"])
    assert config.load_app(config.APP_FILE).remember_passwords == "" and cfg(hub).remember_password


def test_a_cluster_that_takes_keys_only_is_never_asked_for_a_password(hub, keyring):
    """Yale signs in with a key: the cluster asking for a password means the key isn't on it yet, said as before."""
    yale = cfg(hub, "yale")
    yale.remember_password = False
    assert yale.key_page and not yale.password_too
    assert logins.password_for(yale, "ssh", "jdoe") == "" and hub.asked == []
