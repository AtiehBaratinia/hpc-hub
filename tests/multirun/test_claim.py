"""The claim protocol of a run on several clusters (multirun/bin/claim.sh, job-wrap.sh) with real git: a bare repo
stands in for GitHub and each cluster has its own clone."""

import shutil
import subprocess

import pytest

from tests.multirun.world import RUN, World, git

pytestmark = pytest.mark.skipif(not shutil.which("git"), reason="needs git")


@pytest.fixture
def w(tmp_path):
    return World(tmp_path)


def claim_of(w: World, job: str) -> list[str]:
    return w.shared(f"claims/{job}").split()


def test_the_first_to_start_wins_and_a_later_one_loses(w):
    a = w.claim("expanse", "g00", 1000)
    assert (a.returncode, a.stdout.strip()) == (0, "claimed"), a.stderr
    assert claim_of(w, "g00") == ["expanse", "1000", "2"]
    b = w.claim("bouchet", "g00", 1500)
    assert (b.returncode, b.stdout.strip()) == (3, "lost"), b.stderr
    assert claim_of(w, "g00") == ["expanse", "1000", "2"]
    [row] = w.events("claimed")
    assert row[1:4] == ["expanse", "claimed", "g00"] and row[4] == "first"


def test_a_later_start_loses_even_to_a_worse_rank(w):
    assert w.claim("bouchet", "g01", 1000).returncode == 0
    late = w.claim("wulver", "g01", 1121)  # 121 s later: over tie_seconds, so rank 1 doesn't help
    assert (late.returncode, late.stdout.strip()) == (3, "lost")
    assert claim_of(w, "g01")[0] == "bouchet"


def test_a_tie_within_120_s_goes_to_the_better_rank(w):
    assert w.claim("bouchet", "g02", 1000).stdout.strip() == "claimed"
    won = w.claim("wulver", "g02", 1120)  # 120 s: still a tie
    assert (won.returncode, won.stdout.strip()) == (0, "claimed")
    assert claim_of(w, "g02") == ["wulver", "1120", "1"]
    assert "tie won over bouchet" in w.shared("events.log")
    worse = w.claim("expanse", "g02", 1130)  # rank 2 within the tie of rank 1: loses
    assert (worse.returncode, worse.stdout.strip()) == (3, "lost")
    assert claim_of(w, "g02")[0] == "wulver"


def test_a_worse_rank_in_a_tie_loses(w):
    assert w.claim("wulver", "g00", 1000).returncode == 0
    assert w.claim("expanse", "g00", 1001).returncode == 3


def test_its_own_claim_is_taken_again(w):
    """A job sent again after a fix starts on the cluster that has it."""
    assert w.claim("expanse", "g00", 1000).returncode == 0
    again = w.claim("expanse", "g00", 9000)
    assert (again.returncode, again.stdout.strip()) == (0, "claimed")
    assert claim_of(w, "g00") == ["expanse", "9000", "2"]


def race(w: World, ranks: dict[str, int]) -> dict:
    """All three pull the same state, claim and push at once: every push waits a second in the hub, so two of them
    are turned down and must pull and look again."""
    hook = w.hub / "hooks" / "pre-receive"
    hook.write_text("#!/bin/sh\ncat >/dev/null\nsleep 1\n")
    hook.chmod(0o755)
    procs = {c: w.start(c, "claim.sh", RUN, "g00", c, str(rank), HPCHUB_NOW=1000) for c, rank in ranks.items()}
    out = {c: (p.wait(120), p.stdout.read().strip()) for c, p in procs.items()}
    for c in procs:  # every clone still pulls cleanly, with no rebase left half done and no lock left
        git("pull", "-q", "--rebase", cwd=w.sync(c))
        assert not (w.sync(c) / ".git" / "rebase-merge").exists()
        assert not (w.sync(c) / ".git" / "hpchub.lock").exists()
    return out


def test_a_push_race_is_tried_again_and_only_one_claim_stands(w):
    out = race(w, {"wulver": 1, "expanse": 1, "bouchet": 1})  # one rank: no tie can be won, the first push wins
    assert sorted(out.values()) == [(0, "claimed"), (3, "lost"), (3, "lost")], out
    [winner] = [c for c, o in out.items() if o[1] == "claimed"]
    assert claim_of(w, "g00")[0] == winner
    assert len(w.events("claimed")) == 1


def test_in_a_push_race_the_best_rank_keeps_the_job(w):
    out = race(w, {"wulver": 1, "expanse": 2, "bouchet": 3})
    assert out["wulver"] == (0, "claimed"), out  # first, or won the tie
    assert claim_of(w, "g00")[0] == "wulver"
    assert all(o[1] in ("claimed", "lost") for o in out.values()), out  # never unknown: the race was tried again


def test_concurrent_claims_of_different_jobs_all_win_and_keep_every_event(w):
    procs = [w.start(c, "claim.sh", RUN, job, c, str(rank), HPCHUB_NOW=1000)
             for c, rank, job in (("wulver", 1, "g00"), ("expanse", 2, "g01"), ("bouchet", 3, "g02"))]
    assert [(p.wait(120), p.stdout.read().strip()) for p in procs] == [(0, "claimed")] * 3
    assert sorted(r[3] for r in w.events("claimed")) == ["g00", "g01", "g02"]  # events.log merged, none lost


def test_git_failure_runs_the_job_anyway_and_logs_unknown(w):
    git("remote", "set-url", "origin", str(w.tmp / "gone.git"), cwd=w.sync("wulver"))
    res = w.claim("wulver", "g00", 1000)
    assert (res.returncode, res.stdout.strip()) == (0, "unknown"), res.stderr
    events = (w.runs("wulver") / "events.log").read_text()
    assert "wulver claimed g00 unknown: git pull failed" in events  # kept here, pushed later by the watcher
    assert not (w.runs("wulver") / "claims" / "g00").exists()  # never a claim that could conflict later
    assert not (w.sync("wulver") / ".git" / "hpchub.lock").exists()


def test_a_busy_sync_clone_runs_the_job_anyway(w):
    (w.sync("wulver") / ".git" / "hpchub.lock").mkdir()
    res = w.claim("wulver", "g00", 1000, HPCHUB_LOCK_WAIT=2)
    assert (res.returncode, res.stdout.strip()) == (0, "unknown")


def test_a_lock_left_by_a_dead_job_is_taken_over(w):
    lock = w.sync("wulver") / ".git" / "hpchub.lock"
    lock.mkdir()
    subprocess.run(["touch", "-d", "20 minutes ago", str(lock)], check=True)
    assert w.claim("wulver", "g00", 1000).stdout.strip() == "claimed"


def test_a_damaged_claim_file_is_claimed_over(w):
    seed = w.tmp / "seed"
    (seed / ".hpchub" / "runs" / RUN / "claims").mkdir(parents=True)
    (seed / ".hpchub" / "runs" / RUN / "claims" / "g00").write_text("garbage\n")
    git("add", "-A", cwd=seed)
    git("commit", "-qm", "x", cwd=seed)
    git("push", "-q", cwd=seed)
    assert w.claim("expanse", "g00", 1000).stdout.strip() == "claimed"


def job_wrap(w: World, c: str, job: str, now: int, *command: str, **env) -> subprocess.CompletedProcess:
    rank = next(x["rank"] for x in w.run["clusters"] if x["id"] == c)
    return w.sh(c, "job-wrap.sh", RUN, job, c, str(rank), *command, HPCHUB_NOW=now, SLURM_JOB_ID="4242",
                SLURMD_NODENAME="n0042", **env)


def test_job_wrap_runs_the_command_when_it_wins_and_logs_how_it_ended(w):
    marker = w.tmp / "ran"
    res = job_wrap(w, "expanse", "g00", 1000, "sh", "-c", f"echo ran > {marker}; exit 7")
    assert res.returncode == 7 and marker.read_text() == "ran\n"  # Slurm sees the failure
    kinds = [(r[1], r[2], r[3]) for r in w.events()]
    assert kinds == [("expanse", "claimed", "g00"), ("expanse", "started", "g00"), ("expanse", "failed", "g00")]
    assert w.events("failed")[0][4] == "job 4242 exit 7" and "n0042" in w.events("started")[0][4]
    assert (w.base("expanse") / "claimed" / "g00").read_text().strip() == "4242"
    ok = job_wrap(w, "expanse", "g01", 1000, "true")
    assert ok.returncode == 0 and w.events("finished")[0][3] == "g01"


def test_job_wrap_stops_without_running_when_another_cluster_has_the_job(w):
    assert w.claim("wulver", "g00", 1000).returncode == 0
    marker = w.tmp / "ran"
    res = job_wrap(w, "bouchet", "g00", 2000, "sh", "-c", f"touch {marker}")
    assert res.returncode == 0 and not marker.exists()
    [lost] = w.events("lost")
    assert lost[1:4] == ["bouchet", "lost", "g00"]
    assert not (w.base("bouchet") / "claimed" / "g00").exists()


@pytest.mark.parametrize("script", ["common.sh", "claim.sh", "job-wrap.sh", "watch.sh", "send.sh", "stop.sh"])
def test_scripts_are_posix_sh(script):
    from hpc_hub.multirun.run_files import BIN
    assert subprocess.run(["sh", "-n", str(BIN / script)]).returncode == 0
    checker = shutil.which("shellcheck")
    if checker:
        res = subprocess.run([checker, "-s", "sh", "-x", "-P", "SCRIPTDIR", str(BIN / script)], capture_output=True,
                             text=True)
        assert res.returncode == 0, res.stdout


def test_the_tie_window_comes_from_run_json(tmp_path):
    w = World(tmp_path, tie_seconds=30)
    assert w.claim("bouchet", "g00", 1000).returncode == 0
    assert w.claim("wulver", "g00", 1031).returncode == 3  # 31 s: no tie any more
    assert w.claim("bouchet", "g01", 1000).returncode == 0
    assert w.claim("wulver", "g01", 1030).returncode == 0
