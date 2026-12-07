import re
import shlex

from ...core import applog
from ...core.ssh import SshMaster


def sections(text: str) -> dict[str, list[str]]:
    """Lines under each @NAME marker of a script's output."""
    out: dict[str, list[str]] = {}
    cur = ""
    for line in text.splitlines():
        if re.fullmatch(r"@[A-Z]+", line.strip()):
            cur = line.strip()[1:]
            out[cur] = []
        elif cur:
            out[cur].append(line)
    return out


def qos_factors(lines: list[str]) -> dict[str, float]:
    """sacctmgr's name|usagefactor lines."""
    out = {}
    for line in lines:
        p = line.split("|")
        try:
            out[p[0]] = float(p[1])
        except (IndexError, ValueError):  # quiet: a QOS without a number counts as 1
            pass
    return out


def run_script(ssh: SshMaster, script: str, *args: str) -> str:
    """fast: through a kept shell, though sacct may take a while: a new ssh session for each added 0.5 to 0.9 s on
    Wulver, and the Usage page waits on two in a row (the groups, then their storage)."""
    line = f"bash -c {shlex.quote(script)} _ " + " ".join(shlex.quote(a) for a in args)
    return answer(ssh, ssh.read(line, timeout=120, fast=True), "Usage")


def answer(ssh: SshMaster, res, what: str) -> str:
    """A command's output. One that failed with nothing to show is said in the cluster's log: the page shows
    nothing then, and nothing said why (2026-12-06)."""
    if res.returncode != 0 and not res.stdout.strip():
        said = res.stderr.strip()
        getattr(ssh, "log", applog.note)(f"{what}: the cluster gave no answer (exit code {res.returncode})"
                                         + (f": {said.splitlines()[-1]}" if said else ""))
    return res.stdout
