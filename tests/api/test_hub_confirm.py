"""A yes or no question from a sign-in names its own main button (2026-12-08: Send another Duo push? said Set up)."""
from hpc_hub.api.hub import Hub
from hpc_hub.core.config import ClusterConfig


class S:
    cfg = ClusterConfig(id="t", name="Test", host="login.example.edu")


def asked(monkeypatch, answer="yes"):
    got = {}

    def question(self, kind, data, future=None):
        got.update(kind=kind, **data)
        return answer
    monkeypatch.setattr(Hub, "question", question)
    return got


def test_confirm_sends_the_button_words(monkeypatch):
    got = asked(monkeypatch)
    assert Hub.__new__(Hub).confirm(S(), "Send another Duo push?", "2 went unanswered", yes="Send it")
    assert got["kind"] == "confirm" and got["yes"] == "Send it"


def test_confirm_without_words_leaves_the_usual_button(monkeypatch):
    got = asked(monkeypatch)
    Hub.__new__(Hub).confirm(S(), "Let HPC Hub start the VPN", "text")
    assert "yes" not in got


def test_not_now_is_no(monkeypatch):
    asked(monkeypatch, answer=None)
    assert not Hub.__new__(Hub).confirm(S(), "t", "x", yes="Send it")
