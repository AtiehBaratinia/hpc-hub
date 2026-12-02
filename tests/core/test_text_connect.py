"""Connecting's messages (the VPN, SSH, a cluster card's line, the settings dialog) come from the words file by key
and reach the app as keys, so it can say them in its own language (core/text.py)."""

import json

import pytest

from hpc_hub.api import server as server_module
from hpc_hub.api.methods import cluster_settings
from hpc_hub.api.server import Server
from hpc_hub.connect import messages, vpn
from hpc_hub.connect.session import LOST, ClusterSession, State
from hpc_hub.connect.vpn import Vpn, VpnError
from hpc_hub.core import pairing, text
from hpc_hub.core.config import ClusterConfig
from hpc_hub.core.credentials import Login
from hpc_hub.core.ssh import SshError
from hpc_hub.core.text import Text


class Out:
    def __init__(self):
        self.lines: list[str] = []

    def write(self, line):
        self.lines.append(line)

    def flush(self):
        pass


class Recorder:
    def __init__(self):
        self.details = []

    def state_changed(self, s):
        self.details.append(s.detail)

    def log(self, s, line):
        pass


def answer(fails) -> dict:
    """What the app gets when a method fails like fails() does."""
    out = Out()
    server_module.METHODS["test.fails"] = fails
    try:
        Server(out=out)._call({"id": 1, "method": "test.fails"})
    finally:
        del server_module.METHODS["test.fails"]
    return json.loads(out.lines[-1])["error"]["message"]


def cfg(**kw) -> ClusterConfig:
    return ClusterConfig(id="hpc", name="Made-up HPC", host="login.example.edu", **kw)


def test_a_vpn_error_is_a_text_and_reaches_the_app_as_its_key():
    c = cfg()
    c.vpn.gateway = ""
    with pytest.raises(VpnError) as e:
        Vpn(c, lambda line: None).ensure_profile()
    said = text.message(e.value)
    assert isinstance(said, Text) and said.key == "backend.vpn.addressEmpty"
    assert said == "The VPN address is empty. Set it in this cluster's Settings, under Advanced."

    def fails():
        Vpn(c, lambda line: None).ensure_profile()
    assert answer(fails) == {"$t": "backend.vpn.addressEmpty", "en": str(said)}


def test_several_vpn_errors_keep_each_key():
    c = cfg()
    c.vpn.routes, c.vpn.domains = "nonsense 10.0.0.0/8", "bad!domain"
    said = vpn.joined(vpn.split_errors(c))
    assert said == "Not a network: nonsense; Not a domain: bad!domain"  # the English as before
    assert text.wire(said) == {"$t": "backend.vpn.errors", "en": str(said),
                               "v": {"first": {"$t": "backend.vpn.notNetwork", "en": "Not a network: nonsense",
                                               "v": {"net": "nonsense"}},
                                     "rest": {"$t": "backend.vpn.notDomain", "en": "Not a domain: bad!domain",
                                              "v": {"domain": "bad!domain"}}}}


def test_an_ssh_error_on_the_card_keeps_its_key():
    rec = Recorder()
    s = ClusterSession(ClusterConfig(id="hpc", name="Made-up HPC", host=""), None, rec)
    s.askpass = type("Askpass", (), {"register": lambda self, fn: "tok", "unregister": lambda self, tok: None,
                                     "env": lambda self, tok: {}})()
    s._connect(Login("jdoe", "pw"), None)
    assert s.state == State.ERROR
    assert isinstance(s.detail, Text) and s.detail.key == "backend.connect.loginAddressEmpty"
    assert SshError(s.detail).args[0].key == "backend.connect.loginAddressEmpty"


def test_the_card_says_lost_and_cancelled_by_key():
    rec = Recorder()
    s = ClusterSession(cfg(), None, rec)
    s.state = State.CONNECTED
    s.mark_lost()
    assert s.detail is LOST and s.detail.key == "backend.connect.lost" and s.detail == "Connection lost"
    assert text.wire({"detail": s.detail}) == {"detail": {"$t": "backend.connect.lost", "en": "Connection lost"}}

    s._cancel.set()
    s._fail("ssh: something")
    assert s.state == State.DISCONNECTED and s.detail.key == "backend.connect.cancelled"


def test_a_failed_sign_in_says_a_sentence_with_values():
    said = messages.plain("jdoe@login.example.edu: Permission denied (keyboard-interactive).", cfg())
    assert said.key == "backend.connect.loginRefused" and said.values["name"] == "Made-up HPC"
    assert messages.plain("ssh: something new", cfg()) == "ssh: something new"  # raw errors pass through


def test_a_settings_error_is_one_sentence_with_its_label_inside():
    with pytest.raises(ValueError) as e:
        cluster_settings.apply(cfg(), {"port": 0}, [])
    said = text.message(e.value)
    assert said == "SSH port must be a whole number from 1 to 65535"
    assert said.key == "backend.settings.mustBeNumber" and said.values["label"].key == "backend.settings.labels.sshPort"

    def fails():
        cluster_settings.apply(cfg(), {"port": 0}, [])
    assert answer(fails) == {"$t": "backend.settings.mustBeNumber", "en": str(said),
                             "v": {"label": {"$t": "backend.settings.labels.sshPort", "en": "SSH port"},
                                   "low": 1, "high": 65535}}


def test_a_pairing_error_reaches_the_app_as_its_key():
    def fails():
        pairing.parse("not a code", "7K2QM-X9D4R")
    assert answer(fails)["$t"] == "backend.pairing.notOurs"
