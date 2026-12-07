"""A password is saved only when you ask for it (2026-12-03, the owner: "some users don't feel safe saving their
password"). First-time setup asks for the username only; Connect asks for the password when the sign-in wants one,
with Remember my password unchecked at first: checked saves it in the keyring, unchecked keeps it in memory until HPC
Hub quits. A password saved before is used as before; Forget saved password removes it and keeps the username.
Made-up logins only, and a fake keyring: nothing here reads or writes the real one, or the real settings files."""

import json

import pytest

from hpc_hub.api import hub as hub_mod
from hpc_hub.api.hub import Hub
from hpc_hub.api.methods import logins, setup
from hpc_hub.api.methods import pairing as pairing_methods
from hpc_hub.core import config, credentials, pairing
from hpc_hub.core.credentials import Login

PW = "pw-not-real"


def typed(password: str, remember: bool) -> str:
    """What the password window answers: the password and its Remember my password box."""
    return json.dumps({"password": password, "remember": remember})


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
    h.answer_with = typed(PW, False)

    def question(kind, data):
        h.asked.append((kind, data))
        return h.answer_with
    h.question = question
    h.save_clusters = lambda: None

    def use(ids):
        h.clusters = [c for c in config.default_clusters() if c.id in ids]
        h.sessions = {c.id: type("S", (), {"cfg": c})() for c in h.clusters}
    h.use_clusters = use
    monkeypatch.setattr(hub_mod, "_hub", h)
    return h


def cfg(h, cid="delta"):  # Delta: no VPN, a password login
    return h.sessions[cid].cfg


def connect_asks(h, cid="delta", kind="ssh"):
    """The sign-in wants a password (session._password): what the window gives."""
    return h.password(h.sessions[cid], kind, "jdoe")


def test_setup_saves_the_username_only(hub, keyring):
    setup.choose(["wulver", "delta"])
    logins.set_login("delta", "ssh", "jdoe")  # setup's Continue: no password box
    assert keyring == {("delta", "ssh"): Login("jdoe", "")}
    assert logins.login("delta") == {"ssh": {"username": "jdoe", "password": False},
                                     "vpn": {"username": "", "password": False}}


def test_the_question_has_remember_my_password_unchecked_at_first(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    ssh, vpn = logins.for_connect(cfg(hub))
    assert (ssh, vpn, hub.asked) == (Login("jdoe", ""), None, [])  # Connect itself never waits on a question
    assert connect_asks(hub) == PW
    kind, data = hub.asked[0]
    assert kind == "ask" and data["remember"] is False and "jdoe" in data["prompt"]


def test_unchecked_keeps_it_in_memory_only_and_reconnect_reuses_it(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    assert connect_asks(hub) == PW
    assert keyring == {("delta", "ssh"): Login("jdoe", "")}  # never in the keyring
    # reconnecting after a sleep, and the next Connect in this run: from memory, nothing asked
    assert logins.for_connect(cfg(hub))[0] == Login("jdoe", PW)
    assert hub.password(hub.sessions["delta"], "ssh", "jdoe", ask=False) == PW
    assert connect_asks(hub) == PW and len(hub.asked) == 1


def test_checked_saves_it_for_this_cluster(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    hub.answer_with = typed(PW, True)
    assert connect_asks(hub) == PW
    assert keyring == {("delta", "ssh"): Login("jdoe", PW)}  # only this cluster
    hub.__dict__["passwords"] = {}  # HPC Hub quit and started again
    assert logins.for_connect(cfg(hub))[0] == Login("jdoe", PW) and len(hub.asked) == 1


def test_one_question_covers_a_vpn_with_the_clusters_login(hub, keyring):
    """Wulver's VPN signs in with the cluster's login (same_login_as_ssh): asked once, saved as that one login."""
    wulver = cfg(hub, "wulver")
    assert wulver.vpn.enabled and wulver.vpn.same_login_as_ssh
    keyring["wulver", "ssh"] = Login("jdoe", "")
    hub.answer_with = typed(PW, True)
    assert connect_asks(hub, "wulver", "ssh") == PW  # the VPN asks first
    assert connect_asks(hub, "wulver", "ssh") == PW and len(hub.asked) == 1  # then the cluster: not again
    assert keyring == {("wulver", "ssh"): Login("jdoe", PW)}
    hub.__dict__["passwords"] = {}
    assert logins.for_connect(wulver) == (Login("jdoe", PW), Login("jdoe", PW))


def test_the_phones_window_without_the_box_keeps_it_in_memory(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    hub.answer_with = PW  # a password alone
    assert connect_asks(hub) == PW and keyring == {("delta", "ssh"): Login("jdoe", "")}


def test_a_saved_password_is_used_and_never_asked(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", PW)  # an install from before
    assert logins.for_connect(cfg(hub))[0] == Login("jdoe", PW) and hub.asked == []


def test_reconnecting_by_itself_finds_no_password_and_asks_nobody(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    assert hub.password(hub.sessions["delta"], "ssh", "jdoe", ask=False) is None and hub.asked == []


def test_a_closed_password_window_keeps_nothing(hub, keyring):
    hub.answer_with = None
    assert connect_asks(hub) is None
    assert hub.__dict__.get("passwords", {}) == {} and keyring == {}


def test_a_refused_password_is_asked_again_and_not_kept_saved(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    hub.answer_with = typed(PW, True)
    assert connect_asks(hub) == PW and keyring["delta", "ssh"] == Login("jdoe", PW)
    hub.password_refused(hub.sessions["delta"], "ssh")
    assert keyring["delta", "ssh"] == Login("jdoe", "") and logins.for_connect(cfg(hub))[0].password == ""
    assert connect_asks(hub) == PW and len(hub.asked) == 2


def test_forget_saved_password_keeps_the_username_and_forgets_this_run_too(hub, keyring):
    keyring.update({("wulver", "ssh"): Login("jdoe", PW), ("delta", "ssh"): Login("jdoe", "")})
    connect_asks(hub)  # Delta's typed in this run
    for cid in ("wulver", "delta"):
        logins.forget_logins(cid, keep_username=True)
    assert keyring == {("wulver", "ssh"): Login("jdoe", ""), ("delta", "ssh"): Login("jdoe", "")}
    assert hub.__dict__["passwords"] == {}
    assert logins.for_connect(cfg(hub, "wulver"))[0].password == ""  # the next Connect asks


def test_the_wrong_password_window_saves_only_when_checked(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", PW)
    logins.set_login("delta", "ssh", "jdoe", "new-pw-not-real", remember=False)  # unchecked
    assert keyring["delta", "ssh"] == Login("jdoe", "")
    assert logins.for_connect(cfg(hub))[0] == Login("jdoe", "new-pw-not-real")
    logins.set_login("delta", "ssh", "jdoe", "new-pw-not-real")  # checked
    assert keyring["delta", "ssh"] == Login("jdoe", "new-pw-not-real")


def test_settings_have_no_remember_password_switch_and_an_old_one_is_harmless(hub, tmp_path):
    assert not any(name.startswith("remember") for name in config.AppSettings.__dataclass_fields__)
    assert not hasattr(config.default_clusters()[0], "remember_password")
    config.APP_FILE.write_text('[app]\nremember_passwords = "on"\nclusters = "delta"\n')
    assert config.load_app(config.APP_FILE).clusters == "delta"
    path = tmp_path / "old.toml"
    path.write_text('[clusters.delta]\nremember_password = false\nhost = "login.example.edu"\n')
    assert next(c for c in config.load(path) if c.id == "delta").host == "login.example.edu"
    from hpc_hub.api.server import METHODS
    assert "logins.remember" not in METHODS and "logins.set_remember" not in METHODS


def test_the_phone_gets_the_username_only_when_no_password_is_saved(hub, keyring):
    keyring["delta", "ssh"] = Login("jdoe", "")
    hub.__dict__["passwords"] = {("delta", "ssh"): PW}  # typed in this run: stays on this computer
    entries = pairing.saved(["delta"])
    assert entries == [pairing.Entry("delta", "jdoe", "")]
    got = pairing.parse(pairing.code(pairing.Code(entries), "ABCDE-FGHJK"), "ABCDE-FGHJK")
    assert got.entries[0].username == "jdoe" and got.entries[0].password == ""


def test_the_phone_saves_a_scanned_login_as_it_came(hub, keyring, monkeypatch):
    """On the phone: a username alone is saved alone (Connect asks there); a password sent along is saved."""
    monkeypatch.setattr(pairing_methods.pairing, "parse", lambda code, held: pairing.Code(
        [pairing.Entry("delta", "jdoe", ""), pairing.Entry("sdsc", "jdoe", PW)]))
    pairing_methods._held.update(code="ABCDE-FGHJK", at=0)
    pairing_methods.apply("scanned")
    assert keyring == {("delta", "ssh"): Login("jdoe", ""), ("sdsc", "ssh"): Login("jdoe", PW)}


def test_a_cluster_that_takes_keys_only_is_never_asked_for_a_password(hub, keyring):
    """Yale signs in with a key: the cluster asking for a password means the key isn't on it yet, said as before."""
    yale = cfg(hub, "yale")
    assert yale.key_page and not yale.password_too
    assert logins.password_for(yale, "ssh", "jdoe") == "" and hub.asked == []


def test_auto_reconnect_uses_the_logins_for_connect(hub, monkeypatch):
    """hub.lost hands reconnect the logins for_connect gives (it named a function that no longer existed)."""
    from hpc_hub.api import reconnect
    got = {}
    monkeypatch.setattr(reconnect, "start", lambda s, logins_fn, blocker: got.update(fn=logins_fn) or False)
    Hub.lost(hub, hub.sessions["delta"])
    assert got["fn"] is logins.for_connect


@pytest.mark.parametrize(("platform", "desktop", "store"), [
    ("linux", "GNOME", "gnome-keyring"),
    ("linux", "", "gnome-keyring"),  # no desktop named: GNOME Keyring, the common one
    ("linux", "KDE", "kwallet"),
    ("linux", "ubuntu:KDE", "kwallet"),
    ("darwin", "KDE", "keychain"),  # only Linux looks at the desktop
    ("win32", "", "windows"),
    ("android", "", "phone"),
])
def test_the_note_by_remember_my_password_names_this_systems_store(monkeypatch, platform, desktop, store):
    monkeypatch.setattr(credentials.sys, "platform", platform)
    monkeypatch.setenv("XDG_CURRENT_DESKTOP", desktop)
    assert logins.password_store() == {"store": store}
