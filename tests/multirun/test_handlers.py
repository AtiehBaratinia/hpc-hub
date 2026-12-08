"""What HPC Hub answers each hpchub op: the read-only ops answer at once, setup, submit and stop only after your yes
in the app (and while hpchub still waits), and every failure becomes an error answer. Part A's plan and ops are
stand-ins here."""

from types import SimpleNamespace

import pytest

from hpc_hub.compute.limits import Limits
from hpc_hub.multirun import handlers
from hpc_hub.multirun.mailbox import Request

RUN = {"id": "r3fa91c", "project": "proj", "created": 1700000000,
       "clusters": [{"id": "wulver", "name": "Wulver", "rank": 1, "agent": "claude", "folder": "/home/jdoe/proj"},
                    {"id": "yale", "name": "Yale", "rank": 2, "agent": "codex", "folder": "/home/jdoe/proj"}],
       "jobs": [{"name": "g07", "cores": 32, "time": "12:00:00"}, {"name": "g08", "cores": 8, "time": "1-00:00:00"}]}


def _session(cid, name, lim=None):
    return SimpleNamespace(cfg=SimpleNamespace(id=cid, name=name), ssh=SimpleNamespace(name=cid), limits=lim)


class World:
    """Two connected clusters, part A's stand-ins that record their calls, and your answer to questions."""

    def __init__(self, yes=True):
        lim = Limits(partitions={"general": 4320, "bigmem": 2880, "gpu": 4320}, default_partition="general",
                     cores={"general": 128, "bigmem": 64, "gpu": 32}, memory_gb={"general": 512, "bigmem": 2000,
                                                                                 "gpu": 1000},
                     gpu_only=["gpu"], default_qos="standard", default_account="ab12",
                     qos_jobs={"standard": {"running": 32, "submitted": 64}}, account_jobs={"ab12": {"submitted": 40}})
        self.up = {"wulver": _session("wulver", "Wulver", lim), "yale": _session("yale", "Yale")}
        self.yes, self.asked, self.calls, self.said = yes, [], [], []
        self.runs = [dict(RUN)]
        world = self

        class Plan:
            @staticmethod
            def make_plan(jobs, clusters, limits):
                world.calls.append(("plan", jobs, clusters, limits))
                return {"clusters": [], "checks": [{"ok": True, "text": "fits"}], "jobs": jobs}

        class Ops:
            @staticmethod
            def runs(ssh, folder):
                world.calls.append(("runs", ssh.name, folder))
                return world.runs

            @staticmethod
            def setup(sessions, run, source, data, copy_chats, say):
                say("cloned")
                world.calls.append(("setup", sorted(sessions), run, source, data, copy_chats))
                return {"repo": "github.com/jdoe/proj-run"}

            @staticmethod
            def submit(sessions, run, say):
                world.calls.append(("submit", sorted(sessions), run["id"]))
                return {"wulver": {"jobs": {"g07": "101"}, "watcher": "scrontab"}}

            @staticmethod
            def status(sessions, run_id, folders):
                world.calls.append(("status", sorted(sessions), run_id, folders))
                return {"jobs": [], "watchers": {}, "notes": [{"time": "t", "who": "claude", "text": "more mem"}],
                        "events": []}

            @staticmethod
            def stop(sessions, run, say):
                world.calls.append(("stop", sorted(sessions), run["id"]))
                return {"stopped": 3}
        self.modules = {"plan": Plan, "ops": Ops}
        self.ctx = handlers.Context(lambda: dict(self.up), self.ask, lambda cid, line: self.said.append((cid, line)))

    def ask(self, cid, title, text, yes):
        self.asked.append((cid, title, text, yes))
        return self.yes

    def did(self, kind):
        return [c for c in self.calls if c[0] == kind]


@pytest.fixture
def world(monkeypatch):
    w = World()
    monkeypatch.setattr(handlers, "_a", lambda name: w.modules[name])
    monkeypatch.setattr(handlers, "still_waiting", lambda ssh, rid: True)
    return w


def _ask(world, op, args=None, cwd="/home/jdoe/proj"):
    return handlers.handle(Request("a1", op, args or {}, cwd, 1700000000.0), "wulver", world.ctx)


def test_an_op_not_in_the_list_is_refused(world):
    got = _ask(world, "shell", {"cmd": "rm -rf ~"})
    assert not got["ok"] and "no op shell" in got["error"] and world.calls == []


def test_clusters_gives_each_connected_cluster_with_its_limits(world):
    got = _ask(world, "clusters")["result"]["clusters"]
    wulver, yale = got
    assert wulver["id"] == "wulver" and wulver["here"] and not yale["here"]
    # the biggest node that is yours and not GPU only; the tighter of the two waiting-job caps
    assert wulver["limits"] == {"max_node_mem_gb": 2000, "max_node_cores": 128, "max_waiting_jobs": 40,
                                "scrontab": None}
    assert {q["name"] for q in wulver["queues"]} == {"general", "bigmem", "gpu"}
    assert yale["limits"] == {"max_node_mem_gb": None, "max_node_cores": None, "max_waiting_jobs": None,
                              "scrontab": None}  # Slurm not read yet there
    assert world.asked == []


def test_plan_ranks_names_and_sizes_the_clusters_without_asking(world):
    args = {"jobs": [{"name": "g07", "mem": "500G"}], "clusters": [{"id": "yale", "rank": 2, "agent": "codex"},
                                                                  {"id": "wulver", "rank": 1}]}
    got = _ask(world, "plan", args)
    assert got["ok"] and got["result"]["checks"] == [{"ok": True, "text": "fits"}]
    (_, jobs, clusters, limits), = world.did("plan")
    assert [(c["id"], c["name"], c["rank"], c["agent"]) for c in clusters] == [
        ("wulver", "Wulver", 1, "claude"), ("yale", "Yale", 2, "codex")]
    assert limits["wulver"]["max_node_mem_gb"] == 2000 and set(limits) == {"wulver", "yale"}
    assert world.asked == []


@pytest.mark.parametrize("args, said", [
    ({"clusters": [{"id": "wulver"}]}, "Give the jobs"),
    ({"jobs": [{"name": "g07"}]}, "Give the clusters"),
    ({"jobs": [{"name": "g07"}], "clusters": [{"id": "sdsc"}]}, "not connected to sdsc"),
    ({"jobs": [{"name": "g07"}], "clusters": [{"id": "wulver", "agent": "cursor"}]}, "claude or codex"),
])
def test_a_plan_with_missing_parts_says_what_to_give(world, args, said):
    got = _ask(world, "plan", args)
    assert not got["ok"] and said in got["error"] and world.did("plan") == []


SETUP = {"jobs": [{"name": "g07"}], "clusters": [{"id": "wulver", "rank": 1}, {"id": "yale", "rank": 2}],
         "data": "globus", "copy_chats": True}


def test_setup_asks_first_and_says_what_will_happen(world):
    got = _ask(world, "setup", SETUP)
    (cid, title, text, yes), = world.asked
    assert cid == "wulver" and yes == "Set up"
    assert "proj" in text and "Wulver, Yale" in text and "private GitHub repository" in text
    assert "copied with Globus" in text
    (_, sessions, run, source, data, chats), = world.did("setup")
    assert sessions == ["wulver", "yale"] and source == "wulver" and data == "globus" and chats is True
    assert run["id"].startswith("r") and len(run["id"]) == 7 and int(run["id"][1:], 16) >= 0
    assert run["clusters"][0]["folder"] == "/home/jdoe/proj" and run["tie_seconds"] == 120 and run["fix_tries"] == 2
    assert got == {"ok": True, "result": {"run": run["id"], "setup": {"repo": "github.com/jdoe/proj-run"}}}
    assert world.said == [("wulver", "cloned")]


@pytest.mark.parametrize("op, args", [("setup", SETUP), ("submit", {"run": "r3fa91c"}), ("stop", {"run": "r3fa91c"})])
def test_nothing_runs_without_your_yes(world, op, args):
    world.yes = False
    got = _ask(world, op, args)
    assert not got["ok"] and "said no" in got["error"]
    assert len(world.asked) == 1 and world.did(op) == []


@pytest.mark.parametrize("op, args", [("setup", SETUP), ("submit", {"run": "r3fa91c"}), ("stop", {"run": "r3fa91c"})])
def test_a_yes_after_hpchub_gave_up_runs_nothing(world, monkeypatch, op, args):
    monkeypatch.setattr(handlers, "still_waiting", lambda ssh, rid: False)
    got = _ask(world, op, args)
    assert not got["ok"] and "stopped waiting" in got["error"] and world.did(op) == []


def test_submit_finds_the_run_in_the_project_and_says_its_size(world):
    got = _ask(world, "submit", {"run": "r3fa91c"})
    assert got["ok"] and world.did("runs") == [("runs", "wulver", "/home/jdoe/proj")]
    (_, title, text, yes), = world.asked
    assert yes == "Submit" and "2 jobs on each of Wulver, Yale (4 in all)" in text
    assert "At most 576 core hours" in text  # 32 x 12 h + 8 x 24 h: each job runs to its end on one cluster only
    assert world.did("submit") == [("submit", ["wulver", "yale"], "r3fa91c")]


def test_a_run_that_isnt_there_or_a_cluster_not_connected_is_an_error(world):
    got = _ask(world, "submit", {"run": "r000000"})
    assert not got["ok"] and "No run r000000 in /home/jdoe/proj" in got["error"]
    assert not _ask(world, "submit", {})["ok"]
    del world.up["yale"]
    got = _ask(world, "submit", {"run": "r3fa91c"})
    assert not got["ok"] and "not connected to yale" in got["error"] and world.asked == []


def test_status_and_notes_read_without_asking(world):
    got = _ask(world, "status", {"run": "r3fa91c"})
    assert got["ok"] and world.did("status") == [
        ("status", ["wulver", "yale"], "r3fa91c", {"wulver": "/home/jdoe/proj", "yale": "/home/jdoe/proj"})]
    assert _ask(world, "notes", {"run": "r3fa91c"})["result"] == {"notes": [{"time": "t", "who": "claude",
                                                                              "text": "more mem"}]}
    listed = _ask(world, "status")["result"]["runs"]
    assert listed == [{"id": "r3fa91c", "created": 1700000000, "jobs": 2, "clusters": ["Wulver", "Yale"]}]
    assert world.asked == []


def test_status_reads_the_clusters_that_are_connected(world):
    del world.up["yale"]
    assert _ask(world, "status", {"run": "r3fa91c"})["ok"]
    assert world.did("status")[0][1] == ["wulver"]


def test_stop_asks_then_stops(world):
    got = _ask(world, "stop", {"run": "r3fa91c"})
    (_, title, text, yes), = world.asked
    assert yes == "Stop" and "r3fa91c" in text and "watchers" in text
    assert got == {"ok": True, "result": {"stopped": 3}}


def test_a_failure_in_part_a_becomes_an_error_answer(world):
    def broken(*a):
        raise RuntimeError("git push was refused")
    world.modules["ops"].submit = staticmethod(broken)
    got = _ask(world, "submit", {"run": "r3fa91c"})
    assert got == {"ok": False, "error": "git push was refused"}


def test_bad_data_choice_is_refused_before_asking(world):
    got = _ask(world, "setup", {**SETUP, "data": "scp"})
    assert not got["ok"] and "none, globus or laptop" in got["error"] and world.asked == []


def test_stop_from_the_app_asks_too(world):
    world.yes = False
    assert handlers.stop_from_app(RUN, world.ctx, "wulver") is None and world.did("stop") == []
    world.yes = True
    assert handlers.stop_from_app(RUN, world.ctx, "wulver") == {"stopped": 3}
