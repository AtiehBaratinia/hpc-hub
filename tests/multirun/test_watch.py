"""The watcher of a run on several clusters (multirun/bin/watch.sh), with send.sh and stop.sh: real git, fake
Slurm commands and a fake `claude` that keeps its prompts (tests/multirun/world.py)."""

import shutil
import subprocess

import pytest

from tests.multirun.world import RUN, World, git

pytestmark = pytest.mark.skipif(not shutil.which("git"), reason="needs git")
NAME = f"hpc-hub-run-{RUN}-"


@pytest.fixture
def w(tmp_path):
    return World(tmp_path)


def watch(w: World, c: str, **env) -> subprocess.CompletedProcess:
    res = w.sh(c, "watch.sh", RUN, c, **env)
    assert res.returncode == 0, res.stderr
    return res


def push_shared(w: World, path: str, text: str, append: bool = True) -> None:
    """Another cluster changed a file of the run on GitHub."""
    seed = w.tmp / "seed"
    git("pull", "-q", "--rebase", cwd=seed)
    f = seed / ".hpchub" / "runs" / RUN / path
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text((f.read_text() if append and f.exists() else "") + text)
    git("add", "-A", cwd=seed)
    git("commit", "-qm", f"change {path}", cwd=seed)
    git("push", "-q", cwd=seed)


def all_sent(w: World, c: str, start: int = 101) -> None:
    for i, job in enumerate(("g00", "g01", "g02")):
        w.mine(c, job, str(start + i))
    w.queue(c, *[f"{start + i}|{NAME}{job}|PENDING" for i, job in enumerate(("g00", "g01", "g02"))])


def test_cancels_its_own_waiting_copy_of_a_job_another_cluster_has_and_nothing_else(w):
    assert w.claim("wulver", "g00", 1000).returncode == 0
    all_sent(w, "bouchet")
    rows = (w.fake("bouchet") / "squeue.txt").read_text()
    (w.fake("bouchet") / "squeue.txt").write_text(rows + "55|bench|PENDING\n77|hpc-hub-run-rffffff-g00|PENDING\n"
                                                  "78|hpc-hub|RUNNING\n")
    (w.home("bouchet") / "genes" / "run.slurm").write_text("# your change, not committed\n")
    watch(w, "bouchet")
    assert w.log("bouchet", "scancel.log") == "101\n"  # only its copy of g00
    [row] = w.events("cancelled")
    assert row[1:4] == ["bouchet", "cancelled", "g00"] and "wulver has it" in row[4]
    assert not (w.base("bouchet") / "ids" / "g00").exists() and (w.base("bouchet") / "ids" / "g01").exists()
    assert (w.home("bouchet") / "genes" / "run.slurm").read_text() == "# your change, not committed\n"
    assert (w.base("bouchet") / "last-look").read_text().strip().isdigit()
    watch(w, "bouchet")
    assert w.log("bouchet", "scancel.log") == "101\n"  # once


def test_a_running_copy_is_cancelled_only_when_it_lost_a_tie(w):
    assert w.claim("bouchet", "g00", 1000).returncode == 0
    assert w.claim("wulver", "g00", 1060).stdout.strip() == "claimed"  # rank 1 within 120 s: takes it over
    all_sent(w, "bouchet")
    all_sent(w, "expanse", 201)
    for c, slurm_id in (("bouchet", "101"), ("expanse", "201")):
        w.queue(c, f"{slurm_id}|{NAME}g00|RUNNING")
    (w.base("bouchet") / "claimed").mkdir()
    (w.base("bouchet") / "claimed" / "g00").write_text("101\n")  # its job-wrap had claimed it
    watch(w, "bouchet")
    watch(w, "expanse")
    assert w.log("bouchet", "scancel.log") == "101\n"
    assert w.log("expanse", "scancel.log") == ""  # just started: its own claim.sh stops it
    [row] = w.events("tie-yield")
    assert row[1:4] == ["bouchet", "tie-yield", "g00"] and "wulver won the tie" in row[4]


def sent_and_gone(w: World, c: str, *jobs: str) -> None:
    """These went from this cluster earlier and have left its queue."""
    for job in jobs:
        w.mine(c, job, "9")
        (w.base(c) / "ids" / job).unlink()


def failed_here(w: World, c: str, slurm_id: str, state: str = "OUT_OF_MEMORY", tail: str = "") -> None:
    sent_and_gone(w, c, "g01", "g02")
    w.mine(c, "g00", slurm_id)
    w.queue(c)
    w.ended(c, slurm_id, state)
    (w.base(c) / "logs").mkdir(exist_ok=True)
    (w.base(c) / "logs" / f"g00-{slurm_id}.out").write_text(tail or f"slurmstepd: error: job {slurm_id} oom-kill\n")


def test_a_failed_job_gets_the_agent_a_note_and_goes_again_at_most_twice(w):
    assert w.claim("bouchet", "g00", 1000).returncode == 0
    for name, text in (("agent-note", "g00 ran out of memory at 64G: now 600G\n"), ("agent-opts", "--mem=600G\n"),
                       ("agent-fixes", "")):
        (w.fake("bouchet") / name).write_text(text)
    failed_here(w, "bouchet", "101", tail="loading genes\nslurmstepd: error: Detected 1 oom-kill event\n")
    watch(w, "bouchet")
    [prompt] = w.prompts("bouchet")
    assert "Job g00 failed here (Slurm job 101, OUT_OF_MEMORY). Fix try 1 of 2." in prompt
    assert "Detected 1 oom-kill event" in prompt and '"tie_seconds": 120' in prompt and "Shared notes" in prompt
    args = (w.fake("bouchet") / "prompts" / "1.args").read_text().splitlines()
    assert "-p" in args and "acceptEdits" in args and any("scontrol update" in a for a in args)
    assert (w.fake("bouchet") / "prompts" / "1.cwd").read_text().strip() == str(w.home("bouchet") / "genes")
    assert (w.fake("bouchet") / "prompts" / "1.out").read_text().strip() == str(w.base("bouchet"))
    sbatch = w.log("bouchet", "sbatch.log").splitlines()
    assert len(sbatch) == 1 and sbatch[0].endswith(" --mem=600G " + str(w.base("bouchet") / "job.sh") + " g00")
    assert f"--job-name={NAME}g00" in sbatch[0] and "--account=ab12" in sbatch[0]
    assert (w.base("bouchet") / "ids" / "g00").read_text().strip() == "500"
    assert [r[2] for r in w.events() if r[3] == "g00"] == ["claimed", "failed", "fixed", "resubmitted"]
    notes = w.shared("notes.md")
    assert " Claude on bouchet\n\ng00 ran out of memory at 64G: now 600G" in notes
    assert "fixed 1" in git("--git-dir", str(w.hub), "show", "main:fix.txt")  # the fix reached GitHub

    failed_here(w, "bouchet", "500", "FAILED")
    watch(w, "bouchet")
    assert len(w.prompts("bouchet")) == 2 and "Fix try 2 of 2" in w.prompts("bouchet")[1]
    assert (w.base("bouchet") / "ids" / "g00").read_text().strip() == "501"

    failed_here(w, "bouchet", "501", "TIMEOUT")
    watch(w, "bouchet")
    watch(w, "bouchet")
    assert len(w.prompts("bouchet")) == 2  # no third try
    assert len(w.log("bouchet", "sbatch.log").splitlines()) == 2
    assert w.events("failed")[-1][4] == "gave up after 2 fixes"
    assert not (w.base("bouchet") / "ids" / "g00").exists()


def test_an_agent_that_fails_is_not_asked_again_every_look(w):
    assert w.claim("bouchet", "g00", 1000).returncode == 0
    (w.fake("bouchet") / "agent-exit").write_text("1\n")
    failed_here(w, "bouchet", "101", "FAILED")
    watch(w, "bouchet")
    watch(w, "bouchet")
    assert len(w.prompts("bouchet")) == 1 and w.log("bouchet", "sbatch.log") == ""
    assert w.events("failed")[-1][4] == "gave up: the agent stopped with exit 1"


def test_a_failed_copy_of_a_job_another_cluster_has_is_left_alone(w):
    assert w.claim("wulver", "g00", 1000).returncode == 0
    failed_here(w, "bouchet", "101", "FAILED")
    watch(w, "bouchet")
    assert w.prompts("bouchet") == [] and not (w.base("bouchet") / "ids" / "g00").exists()


def test_sacct_not_knowing_yet_waits_for_the_next_look(w):
    assert w.claim("bouchet", "g00", 1000).returncode == 0
    failed_here(w, "bouchet", "101", "")
    watch(w, "bouchet")
    assert w.prompts("bouchet") == [] and (w.base("bouchet") / "ids" / "g00").exists()


NOTE = "\n## 2026-12-08T10:00:00Z Claude on expanse\n\ng01 needs 600G: raised --mem\n"


def test_new_notes_from_another_cluster_go_to_the_waiting_jobs_once(w):
    all_sent(w, "bouchet")
    push_shared(w, "notes.md", NOTE)
    watch(w, "bouchet")
    [prompt] = w.prompts("bouchet")
    assert "g01 needs 600G" in prompt and "scontrol update" in prompt
    assert "g02:103 g00:101 g01:102" in prompt  # in its order
    assert any(r[1:3] == ["bouchet", "note"] for r in w.events())
    watch(w, "bouchet")
    assert len(w.prompts("bouchet")) == 1  # seen
    push_shared(w, "notes.md", "\n## 2026-12-08T11:00:00Z Claude on bouchet\n\nits own note\n")
    watch(w, "bouchet")
    assert len(w.prompts("bouchet")) == 1  # its own


def test_notes_are_not_applied_when_the_run_says_no(tmp_path):
    w = World(tmp_path, apply_fixes_to_waiting=False)
    all_sent(w, "bouchet")
    push_shared(w, "notes.md", NOTE)
    watch(w, "bouchet")
    assert w.prompts("bouchet") == []


def test_notes_with_no_job_waiting_here_need_no_agent(w):
    push_shared(w, "notes.md", NOTE)
    sent_and_gone(w, "bouchet", "g00", "g01", "g02")
    watch(w, "bouchet")
    assert w.prompts("bouchet") == []


def test_a_job_that_never_went_here_goes_when_nobody_has_it(w):
    w.mine("bouchet", "g00", "101")
    w.queue("bouchet", f"101|{NAME}g00|PENDING")
    assert w.claim("wulver", "g01", 1000).returncode == 0
    watch(w, "bouchet")
    sent = w.log("bouchet", "sbatch.log").splitlines()
    assert len(sent) == 1 and sent[0].endswith("job.sh") is False and sent[0].endswith(" g02")
    assert "--nice=" in sent[0]
    assert [r[3] for r in w.events("submitted")] == ["g02"]


def test_nothing_is_cancelled_when_squeue_fails(w):
    assert w.claim("wulver", "g00", 1000).returncode == 0
    all_sent(w, "bouchet")
    (w.fake("bouchet") / "squeue-fails").write_text("")
    watch(w, "bouchet")
    assert w.log("bouchet", "scancel.log") == ""


SCRON = "0 3 * * * echo mine\n"


def test_the_watcher_stops_itself_when_every_job_is_done(w):
    block = f"# hpc-hub-run-{RUN} begin\n#SCRON --job-name={NAME}watch\n*/5 * * * * sh watch.sh\n" \
            f"# hpc-hub-run-{RUN} end\n"
    (w.fake("bouchet") / "scrontab.txt").write_text(SCRON + block)
    push_shared(w, "events.log", "1000 wulver finished g00 job 1\n1000 expanse finished g01 job 2\n")
    sent_and_gone(w, "bouchet", "g00", "g01", "g02")
    watch(w, "bouchet")
    assert not (w.base("bouchet") / "stopped").exists()  # g02 isn't done
    push_shared(w, "events.log", "1001 expanse failed g02 gave up after 2 fixes\n")
    watch(w, "bouchet")
    assert (w.base("bouchet") / "stopped").exists()
    assert (w.fake("bouchet") / "scrontab.txt").read_text() == SCRON  # yours stays
    assert "watcher on bouchet stopped" in w.shared("events.log")
    commits = git("--git-dir", str(w.hub), "rev-list", "--count", "--all")
    watch(w, "bouchet")
    assert git("--git-dir", str(w.hub), "rev-list", "--count", "--all") == commits


def test_send_sends_in_order_and_stops_at_the_first_turned_down(w):
    res = w.sh("expanse", "send.sh", RUN, "expanse", "g02", "g00")
    assert res.stdout.splitlines() == ["ok g02 500", "ok g00 501"], res.stderr
    log = w.log("expanse", "sbatch.log").splitlines()
    nice = next(c for c in w.plan["clusters"] if c["id"] == "expanse")["nice"]  # its order: g01 g02 g00
    assert f"--nice={nice['g02']}" in log[0] and f"--nice={nice['g00']}" in log[1] and nice["g00"] == 2
    assert "--cpus-per-task=8" in log[0] and "--mem=64G" in log[0]
    assert [r[3] for r in w.events("submitted")] == ["g02", "g00"]
    (w.fake("expanse") / "sbatch-fails").write_text("sbatch: error: QOSMaxSubmitJobPerUserLimit\n")
    res = w.sh("expanse", "send.sh", RUN, "expanse", "g01")
    assert res.returncode == 1 and res.stdout.startswith("fail g01 ") and "QOSMaxSubmitJobPerUserLimit" in res.stdout
    assert not (w.base("expanse") / "sent" / "g01").exists()  # the watcher sends it later


def test_stop_cancels_waiting_copies_and_the_watcher_and_keeps_running_ones(w):
    w.queue("bouchet", f"101|{NAME}g00|PENDING", f"102|{NAME}g01|RUNNING", f"103|{NAME}watch|RUNNING",
            "55|bench|PENDING", "77|hpc-hub-run-rffffff-g00|PENDING")
    block = f"# hpc-hub-run-{RUN} begin\n*/5 * * * * sh watch.sh\n# hpc-hub-run-{RUN} end\n"
    (w.fake("bouchet") / "scrontab.txt").write_text(SCRON + block)
    res = w.sh("bouchet", "stop.sh", RUN, "bouchet")
    assert res.returncode == 0, res.stderr
    assert res.stdout.splitlines() == ["cancelled g00 101"]
    assert sorted(w.log("bouchet", "scancel.log").split()) == ["101", "103"]
    assert (w.fake("bouchet") / "scrontab.txt").read_text() == SCRON
    assert (w.base("bouchet") / "stopped").exists()
    assert [r[3] for r in w.events("cancelled")] == ["g00"]
    watch(w, "bouchet")
    assert w.prompts("bouchet") == [] and not (w.fake("bouchet") / "next-id").exists()


def test_a_sent_job_claims_and_runs_your_script_in_the_project(w):
    """From send.sh to the end of the job: Slurm would run job.sh; here the test does."""
    assert w.sh("wulver", "send.sh", RUN, "wulver", "g01").stdout.strip() == "ok g01 500"
    job = subprocess.run(["sh", str(w.base("wulver") / "job.sh"), "g01"], capture_output=True, text=True,
                         env=w.env("wulver", SLURM_JOB_ID="500", HPCHUB_NOW=1000))
    assert job.returncode == 0 and job.stdout == "gene 1\n", job.stderr
    assert [r[2] for r in w.events() if r[3] == "g01"] == ["submitted", "claimed", "started", "finished"]
    assert w.shared("claims/g01").split()[0] == "wulver"
    other = subprocess.run(["sh", str(w.base("bouchet") / "job.sh"), "g01"], capture_output=True, text=True,
                           env=w.env("bouchet", SLURM_JOB_ID="900", HPCHUB_NOW=5000))
    assert other.returncode == 0 and other.stdout == ""  # another cluster's copy stops without running it
