"""The app's side of Run on several clusters: the runs in your projects, a run's board, Stop all (asks first), and
the chat that starts a run (hpchub and its skill on the cluster first). Part A's ops are a stand-in."""

import os
from types import SimpleNamespace

import pytest

from hpc_hub.api import hub as hub_mod
from hpc_hub.api.methods import multirun as api
from hpc_hub.api.methods import tools
from hpc_hub.core.config import ClusterConfig
from hpc_hub.multirun import handlers
from hpc_hub.projects import store
from hpc_hub.projects.store import Project
from tests.helpers import LocalShell

pytestmark = pytest.mark.skipif(os.name != "posix", reason="the local bash stands in for the cluster")

RUN = {"id": "r3fa91c", "project": "proj", "created": 1700000100,
       "clusters": [{"id": "wulver", "name": "Wulver", "rank": 1, "agent": "claude", "folder": "/home/jdoe/proj"},
                    {"id": "yale", "name": "Yale", "rank": 2, "agent": "codex", "folder": "/home/jdoe/proj"}],
       "jobs": [{"name": "g07"}, {"name": "g08"}]}


class Session:
    def __init__(self, cid, name, connected=True):
        self.cfg = ClusterConfig(cid, name)
        self.ssh, self.connected, self.limits = LocalShell(), connected, None


class FakeHub:
    blocked = False

    def __init__(self, *sessions):
        self.sessions = {s.cfg.id: s for s in sessions}
        self.events, self.asked, self.lines, self.yes = [], [], [], True

    def emit(self, name, data):
        self.events.append((name, data))

    def connected(self, cluster):
        s = self.sessions[cluster]
        if not s.connected:
            raise RuntimeError(f"Connect to {s.cfg.name} first")
        return s

    def yes_no(self, title, text, yes="", cluster="", name=""):
        self.asked.append((title, text, yes, cluster, name))
        return self.yes

    def log(self, s, line):
        self.lines.append((s.cfg.id, line))


@pytest.fixture
def world(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    monkeypatch.setattr(store, "PROJECTS_FILE", tmp_path / "projects.toml")
    h = FakeHub(Session("wulver", "Wulver"), Session("yale", "Yale"), Session("sdsc", "Expanse", False))
    monkeypatch.setattr(hub_mod, "_hub", h)
    monkeypatch.setattr(api, "_poller", None)
    calls = []

    class Ops:
        @staticmethod
        def runs(ssh, folder):
            calls.append(("runs", folder))
            if folder.endswith("broken"):
                raise RuntimeError("git is not installed")
            return [RUN] if folder.endswith("proj") else [{**RUN, "id": "r000001", "created": 1700000200}]

        @staticmethod
        def status(sessions, run_id, folders):
            calls.append(("status", sorted(sessions), run_id, folders))
            return {"jobs": [{"name": "g07", "cells": {"wulver": "running", "yale": "cancelled"}}], "watchers": {},
                    "notes": [], "events": []}

        @staticmethod
        def stop(sessions, run, say):
            calls.append(("stop", sorted(sessions), run["id"]))
            say("cancelled 3 jobs")
            return {"cancelled": 3}
    monkeypatch.setattr(handlers, "_a", lambda name: Ops)
    store.save([Project("proj", "wulver", "/home/jdoe/proj"), Project("proj", "yale", "/home/jdoe/proj"),
                Project("other", "wulver", "/home/jdoe/other"), Project("old", "sdsc", "/home/jdoe/old"),
                Project("bad", "yale", "/home/jdoe/broken")], store.PROJECTS_FILE)
    return SimpleNamespace(hub=h, calls=calls, home=tmp_path / "home")


def test_runs_lists_each_run_once_newest_first_from_connected_clusters(world):
    got = api.runs()
    assert [r["id"] for r in got["runs"]] == ["r000001", "r3fa91c"]
    r = got["runs"][1]
    assert r["project"] == "proj" and r["cluster"] == "wulver" and r["folder"] == "/home/jdoe/proj" and r["jobs"] == 2
    assert [(c["id"], c["name"], c["rank"], c["agent"]) for c in r["clusters"]] == [
        ("wulver", "Wulver", 1, "claude"), ("yale", "Yale", 2, "codex")]
    assert "/home/jdoe/old" not in [c[1] for c in world.calls]  # Expanse isn't connected
    assert got["errors"] == ["Could not read the runs in bad: git is not installed"]


def test_status_reads_the_board_now_and_names_clusters_it_cant_read(world):
    world.hub.sessions["yale"].connected = False
    got = api.status("wulver", "/home/jdoe/proj", "r3fa91c")
    assert got["board"]["jobs"][0]["cells"]["wulver"] == "running" and got["missing"] == ["Yale"]
    assert world.calls[-1] == ("status", ["wulver"], "r3fa91c", {"wulver": "/home/jdoe/proj",
                                                                 "yale": "/home/jdoe/proj"})
    with pytest.raises(ValueError):
        api.status("wulver", "/home/jdoe/proj", "r999999")


def test_stop_all_asks_first(world):
    world.hub.yes = False
    assert api.stop("wulver", "/home/jdoe/proj", "r3fa91c") == {"stopped": False, "result": None}
    assert not [c for c in world.calls if c[0] == "stop"]
    title, text, yes, cluster, name = world.hub.asked[0]
    assert yes == "Stop" and "r3fa91c" in text and "Wulver, Yale" in text and (cluster, name) == ("wulver", "Wulver")
    world.hub.yes = True
    assert api.stop("wulver", "/home/jdoe/proj", "r3fa91c") == {"stopped": True, "result": {"cancelled": 3}}
    assert world.hub.lines == [("wulver", "cancelled 3 jobs")]


def test_start_puts_hpchub_and_the_skill_there_then_opens_the_chat(world, monkeypatch):
    started = []
    monkeypatch.setattr(tools, "agent_start", lambda *a, **k: started.append((a, k)) or {"name": "hpchub-claude-1"})
    got = api.start("wulver", "/home/jdoe/proj")
    assert got == {"name": "hpchub-claude-1"}
    assert os.access(world.home / ".local/bin/hpchub", os.X_OK)
    assert (world.home / ".claude/skills/hpchub/SKILL.md").exists()
    assert (world.home / ".codex/skills/hpchub/SKILL.md").exists()
    (args, kwargs), = started
    assert args == ("wulver", "claude", "/home/jdoe/proj") and "hpchub skill" in kwargs["task"]
    assert kwargs["label"] == "Several clusters"
    assert api._poller.every("wulver", __import__("time").monotonic()) == api.mailbox.FAST  # its first ask soon
    api._poller.stop.set()


def test_start_only_with_claude_or_codex_and_a_connected_cluster(world):
    with pytest.raises(ValueError):
        api.start("wulver", "/home/jdoe/proj", "agy")
    with pytest.raises(RuntimeError):
        api.start("sdsc", "/home/jdoe/old")


def test_the_mailbox_reads_only_connected_clusters_and_nothing_before_the_backend_starts(world, monkeypatch):
    assert sorted(api._up()) == ["wulver", "yale"]
    world.hub.blocked = True
    assert api._up() == {}
    monkeypatch.setattr(hub_mod, "_hub", None)
    assert api._up() == {}


def test_a_question_from_a_request_names_its_cluster(world):
    ctx = api.context()
    assert ctx.ask("yale", "Submit the run's jobs?", "text", "Submit")
    assert world.hub.asked == [("Submit the run's jobs?", "text", "Submit", "yale", "Yale")]


def test_chats_open_make_their_clusters_fast(world):
    api.chats(["yale", 3])
    p = api._poller
    assert p.every("yale", 0) == api.mailbox.FAST and p.every("wulver", 0) == api.mailbox.SLOW
    p.stop.set()
