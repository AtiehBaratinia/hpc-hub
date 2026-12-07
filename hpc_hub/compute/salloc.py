"""An interactive node: salloc --no-shell, followed until Slurm grants it."""

import re
import shlex
import subprocess
import threading
import time
from collections.abc import Callable

from ..core.config import ComputeProfile
from ..core.ssh import SshMaster
from ..core.text import t
from .slurm import MAIN_JOB, Allocation, SlurmError, StopFailed, cancel, node_of
from .slurm_args import checked, resource_args

JOB_RE = re.compile(r"(Granted|Pending) job allocation (\d+)")
ERROR_RE = re.compile(r"^salloc: error: (.+)$")
REASONS_MAX = 3  # a site's own lines ahead of Slurm's refusal: enough to say why, short enough for the card


def refusal(last: str, errors: list[str]) -> str:
    """Slurm's refusal with the reasons the cluster gave before it. Its last line alone is often only "Job
    submit/allocate failed: Access/permission denied", and the lines ahead of it say what to change (2026-12-06,
    NCSA Delta: "Jobs requesting no GPU resources must be submitted under CPU type accounts")."""
    reasons = [e for e in dict.fromkeys(errors) if e not in last][-REASONS_MAX:]
    if not reasons or not ERROR_RE.match(last):
        return last
    return " ".join(x if x.endswith((".", "!", "?")) else x + "." for x in (last, *reasons))


def _cancel(ssh: SshMaster, job_id: str, log: Callable[[str], None]) -> StopFailed | None:
    """scancel of the job salloc asked for (ours, never one you started). A failure is said in the log and given
    back: after Stop waiting it is what you see (the job may still wait, or run), else the reason salloc stopped
    stays the one you see: the connection may be what is gone."""
    try:
        cancel(ssh, job_id)
    except Exception as e:  # noqa: BLE001 - ssh's errors, a timeout, a closed shell: each is said
        why = e.__cause__ or e  # the connection's own error, under StopFailed's words
        log(f"slurm: couldn't cancel job {job_id}: {type(why).__name__}: {why}")
        return e if isinstance(e, StopFailed) else StopFailed(job_id)
    return None


def salloc_command(p: ComputeProfile, job_name: str = MAIN_JOB) -> str:
    args = ["salloc", "--no-shell", f"--job-name={job_name}", *resource_args(p)]
    return " ".join(shlex.quote(a) for a in args)


def allocate(
    ssh: SshMaster,
    profile: ComputeProfile,
    log: Callable[[str], None],
    on_pending: Callable[[str], None] = lambda job_id: None,
    cancelled: Callable[[], bool] = lambda: False,
    job_name: str = MAIN_JOB,
    again: bool = True,
) -> Allocation:
    checked(profile)
    command = salloc_command(profile, job_name)
    ran = getattr(ssh, "wrap", str)(command)  # as it runs: with the PATH that has Slurm, if one was found
    proc = ssh.popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)

    job_id, granted, last = "", False, ""
    errors: list[str] = []
    stopped = threading.Event()
    unstopped: list[StopFailed] = []  # Stop waiting's scancel that didn't go through

    def stop() -> None:
        """Cancel the job itself: stopping the local ssh isn't enough. Over a shared OpenSSH connection salloc
        keeps running on the login node, its job stays in the queue and its output never ends."""
        try:
            if job_id and not stopped.is_set():
                stopped.set()
                if failed := _cancel(ssh, job_id, log):
                    unstopped.append(failed)
        finally:  # 2026-12-06: a scancel that raised left salloc running, and Connect waited on it for good
            proc.terminate()

    def watch():
        try:
            while proc.poll() is None:
                if cancelled():
                    stop()
                    return
                time.sleep(0.5)
        except Exception as e:  # noqa: BLE001 - a thread's last net: its end is said, never lost
            log(f"slurm: watching salloc for a stop failed: {type(e).__name__}: {e}")

    threading.Thread(target=watch, daemon=True).start()
    for line in proc.stdout:
        line = line.strip()
        if not line:
            continue
        last = line
        log(f"slurm: {line}")
        said = ERROR_RE.match(line)
        if said:
            errors.append(said.group(1))
        m = JOB_RE.search(line)
        if m:
            job_id = m.group(2)
            granted = granted or m.group(1) == "Granted"
            if cancelled():  # stopped before Slurm named the job
                stop()
            elif not granted:
                on_pending(job_id)
    code = proc.wait()

    late = getattr(ssh, "slurm_found_late", None)  # salloc not found: Slurm's PATH looked for again, then once more
    if again and code != 0 and not job_id and not cancelled() and late and \
            late(ran, subprocess.CompletedProcess(command, code, "", last)):
        return allocate(ssh, profile, log, on_pending, cancelled, job_name, again=False)
    if cancelled() or code != 0 or not granted:
        if job_id and not stopped.is_set() and (failed := _cancel(ssh, job_id, log)):
            unstopped.append(failed)
        if cancelled():
            raise unstopped[0] if unstopped else SlurmError(t("backend.compute.cancelled"))
        raise SlurmError(refusal(last, errors) or t("backend.compute.commandFailed", command="salloc"))
    return Allocation(job_id, node_of(ssh, job_id))
