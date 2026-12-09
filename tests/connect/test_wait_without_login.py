"""The look for an earlier node request finds the login already gone: no crash, nothing to wait for.

2026-12-08 owner, Wulver: after "Sign-in cancelled" the card picked up the running login, its login ended at that
moment, and the toast said "Unexpected error: 'NoneType' object has no attribute 'run'"."""

from hpc_hub.connect import nodes
from hpc_hub.connect.session import ClusterSession, State
from hpc_hub.core.config import ClusterConfig


class Listener:
    def __getattr__(self, name):
        return lambda *a, **k: None


def session() -> ClusterSession:
    s = ClusterSession(ClusterConfig(id="t", name="Test", host="login.example.edu"), None, Listener())
    s.state = State.CONNECTED
    return s


def test_no_login_nothing_to_wait_for(monkeypatch):
    asked = []
    monkeypatch.setattr(nodes.slurm, "waiting_job", lambda ssh: asked.append(ssh))
    s = session()
    s.ssh = None
    assert s._wait_for_earlier_request() is False
    assert asked == []


def test_the_thread_says_no_error_on_the_card(monkeypatch):
    shown = []
    s = session()
    s.ssh = None
    monkeypatch.setattr(s, "_set", lambda *a, **k: shown.append(a))
    monkeypatch.setattr(nodes.slurm, "waiting_job", lambda ssh: ssh.run("squeue"))
    s._guarded(s._wait_for_earlier_request)
    assert not any("Unexpected error" in str(a) for a in shown)


def test_the_login_ending_mid_look_is_read_once(monkeypatch):
    """The login is read once: it going away after the check still gives the look a login, not None."""
    class Ssh:
        def __init__(self):
            self.ran = []

    s = session()
    ssh = Ssh()
    s.ssh = ssh
    seen = []

    def look(got):
        s.ssh = None  # the login ends while the look runs
        seen.append(got)
        return None
    monkeypatch.setattr(nodes.slurm, "waiting_job", look)
    assert s._wait_for_earlier_request() is False
    assert seen == [ssh]
