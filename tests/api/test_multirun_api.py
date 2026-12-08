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


STEP = {"how": "globus", "from": "wulver", "to": ["yale"], "name": "proj", "into": {"yale": "~"},
        "same_name": {"yale": True}, "skip": [".git"], "chats": True}


@pytest.fixture
def copies(world, monkeypatch):
    """The Projects page's copy, recorded: the data a run's setup leaves to HPC Hub goes through it."""
    done = []

    def copy(id, to, into="~", how="laptop", skip=None, chats=None, size=0):
        if to == "sdsc":
            raise RuntimeError("Globus needs a collection for Expanse")
        done.append((id, to, into, how, skip, chats))
        return {"id": f"project-{len(done)}", "chats": "project-c" if chats else ""}
    monkeypatch.setattr(api.projects_copy, "copy", copy)
    monkeypatch.setattr(api.projects_copy, "copy_plan", lambda id: {"chats": [{"id": "c1"}, {"id": "c2"}]})
    monkeypatch.setattr(api.projects_copy, "_running", {})
    monkeypatch.setattr(api, "_copies", {})
    return done


def test_setups_data_goes_with_the_projects_copy_and_submit_waits_for_it(world, copies):
    got = api._copy("wulver", RUN, STEP)
    assert copies == [("wulver:/home/jdoe/proj", "yale", "~", "globus", [".git"], ["c1", "c2"])]
    assert got == {"started": {"yale": {"id": "project-1", "chats": "project-c"}}, "skipped": []}
    api.projects_copy._running.update({"project-1": object(), "project-c": object(), "project-9": object()})
    assert api._copying("r3fa91c") == 2 and api._copying("r000001") == 0
    del api.projects_copy._running["project-c"]
    assert api.context().copying("r3fa91c") == 1


def test_a_copy_that_cant_go_says_why_and_the_others_still_go(world, copies):
    step = {**STEP, "chats": False, "to": ["sdsc", "yale"], "into": {"sdsc": "~", "yale": "~/work"},
            "same_name": {"sdsc": True, "yale": False}}
    got = api._copy("wulver", RUN, step)
    assert copies == [] and got["started"] == {}
    assert got["skipped"] == [{"id": "sdsc", "why": "Globus needs a collection for Expanse"},
                              {"id": "yale", "why": "The folder there is not named proj, so the copy would land in "
                                                    "another folder. Copy the data yourself."}]


def test_a_folder_not_on_the_projects_page_is_not_copied(world, copies):
    run = {**RUN, "clusters": [{**RUN["clusters"][0], "folder": "/home/jdoe/elsewhere"}, RUN["clusters"][1]]}
    got = api._copy("wulver", run, STEP)
    assert copies == [] and "/home/jdoe/elsewhere is not on the Projects page" in got["skipped"][0]["why"]


def test_the_project_is_found_by_where_its_folder_really_is(world, copies, tmp_path):
    real = tmp_path / "mmfs1" / "proj"
    real.mkdir(parents=True)
    (tmp_path / "scratch").symlink_to(tmp_path / "mmfs1")
    store.save([Project("proj", "wulver", str(tmp_path / "scratch" / "proj"))], store.PROJECTS_FILE)
    run = {**RUN, "clusters": [{**RUN["clusters"][0], "folder": str(real)}, RUN["clusters"][1]]}
    api._copy("wulver", run, {**STEP, "chats": False})
    assert copies == [(f"wulver:{tmp_path / 'scratch' / 'proj'}", "yale", "~", "globus", [".git"], [])]


def test_status_says_why_a_connected_cluster_was_not_read(world, monkeypatch):
    ops = handlers._a("ops")
    board = {"jobs": [], "watchers": {}, "notes": [], "events": [],
             "clusters": {"wulver": {"answered": True, "error": ""},
                          "yale": {"answered": False, "error": "Yale didn't answer: connection reset"}}}
    monkeypatch.setattr(ops, "status", lambda sessions, run_id, folders: board)
    got = api.status("wulver", "/home/jdoe/proj", "r3fa91c")
    assert got["unread"] == ["Yale didn't answer: connection reset"] and got["missing"] == []
