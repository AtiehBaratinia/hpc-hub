"""Run on several clusters (hpc_hub/multirun): the mailbox the clusters' hpchub writes to, the runs' board on the
Jobs page, and the chat a run starts in."""

import threading
import time
from concurrent.futures import ThreadPoolExecutor

from ...core import applog
from ...core.text import message, t
from ...multirun import handlers, install, mailbox
from ...projects import store
from ..hub import CONNECTED, hub
from ..server import method
from . import tools

_poller: mailbox.Poller | None = None
_lock = threading.Lock()


def _up() -> dict:
    """The connected clusters' sessions. None before the backend started or while another HPC Hub holds them."""
    try:
        h = hub()
    except RuntimeError:  # quiet: not started yet: nothing to read
        return {}
    return {} if h.blocked else {i: s for i, s in list(h.sessions.items()) if s.connected}


def _ask(cid: str, title: str, text: str, yes: str) -> bool:
    s = hub().sessions.get(cid)
    return hub().yes_no(title, text, yes, cid, s.cfg.name if s else cid)


def _say(cid: str, line: str) -> None:
    s = hub().sessions.get(cid)
    if s:
        hub().log(s, line)
    else:
        applog.note(f"{cid}: {line}")


def context() -> handlers.Context:
    return handlers.Context(_up, _ask, _say)


def poller() -> mailbox.Poller:
    """The one mailbox reader, started with the first cluster that connects."""
    global _poller
    with _lock:
        if _poller is None:
            ctx = context()
            _poller = mailbox.Poller(_up, lambda req, cid: handlers.handle(req, cid, ctx))
        _poller.start()
        return _poller


CONNECTED.append(lambda cluster: poller())


@method("multirun.chats")
def chats(clusters: list[str]) -> None:
    """The clusters with a Claude or Codex chat open in the app: their mailbox is read every 3 s."""
    poller().chats([c for c in clusters if isinstance(c, str)])


def _summary(p: store.Project, run: dict, names: dict) -> dict:
    return {"id": run.get("id", ""), "project": run.get("project") or p.name, "cluster": p.cluster,
            "cluster_name": names.get(p.cluster, p.cluster), "folder": p.path, "created": run.get("created") or 0,
            "jobs": len(run.get("jobs") or []),
            "clusters": [{"id": c.get("id", ""), "name": c.get("name") or names.get(c.get("id"), c.get("id", "")),
                          "rank": c.get("rank"), "agent": c.get("agent", "")} for c in run.get("clusters") or []]}


@method("multirun.runs")
def runs() -> dict:
    """The runs found in your projects on the connected clusters, newest first. A run whose project is on two
    clusters is listed once."""
    up = _up()
    names = {i: s.cfg.name for i, s in up.items()}
    projects = [p for p in store.load(store.PROJECTS_FILE) if p.cluster in up]

    def read(p: store.Project) -> tuple[list[dict], str]:
        try:
            return [_summary(p, r, names) for r in handlers.runs_in(up[p.cluster].ssh, p.path)], ""
        except Exception as e:  # noqa: BLE001 - the other projects still show; this one says why
            applog.note(f"Runs: the runs in {p.path} on {p.cluster} couldn't be read: {type(e).__name__}: {e}")
            return [], t("backend.multirun.couldNotRead", project=p.name, error=message(e))

    with ThreadPoolExecutor(max_workers=8) as pool:
        found = list(pool.map(read, projects))
    out, seen = [], set()
    for got, _ in found:
        for r in got:
            if r["id"] and r["id"] not in seen:
                seen.add(r["id"])
                out.append(r)
    return {"runs": sorted(out, key=lambda r: -r["created"]), "errors": [e for _, e in found if e]}


def _run(cluster: str, folder: str, run: str) -> dict:
    return handlers.find_run(hub().connected(cluster).ssh, folder, run)


@method("multirun.status")
def status(cluster: str, folder: str, run: str) -> dict:
    """The run's board (jobs x clusters, watchers, notes, events), read now. missing: its clusters not connected,
    which the board can't read."""
    found = _run(cluster, folder, run)
    up = _up()
    return {"board": handlers.board(found, up), "checked": int(time.time()),
            "missing": [c.get("name") or c["id"] for c in found.get("clusters", []) if c["id"] not in up]}


@method("multirun.stop", slow=True)
def stop(cluster: str, folder: str, run: str) -> dict:
    """Stop all: asks you first. stopped is false when you said no."""
    done = handlers.stop_from_app(_run(cluster, folder, run), context(), cluster)
    return {"stopped": done is not None, "result": done}


@method("multirun.start", slow=True)
def start(cluster: str, folder: str, agent: str = "claude") -> dict:
    """A chat in the project's folder that runs its jobs on several clusters: hpchub and its skill go on the
    cluster first, then the agent starts as from the Agents page, with the run as its first task."""
    if agent not in install.SKILL_FOR:
        raise ValueError(t("backend.multirun.agentNotHere", agent=agent))
    s = hub().connected(cluster)
    tools.progress(cluster, t("backend.multirun.installing", cluster=s.cfg.name))
    res = s.ssh.run(install.install_line(), timeout=60)
    if res.returncode != 0:
        said = res.stderr.strip().splitlines()
        raise RuntimeError(t("backend.multirun.couldNotInstall", cluster=s.cfg.name,
                             error=said[-1] if said else f"exit code {res.returncode}"))
    poller().lively(cluster)  # its first request comes soon: read fast at once
    return tools.agent_start(cluster, agent, folder, label=t("backend.multirun.mailbox.chatLabel"),
                             task=t("backend.multirun.mailbox.task"))
