"""What HPC Hub answers to each hpchub op (mailbox.py reads them). Ops that spend compute time or copy data
(setup, submit, stop) ask you first in the app and say what will happen; the others only read.

Part A's modules do the work: plan.make_plan, ops.setup/submit/status/stop/runs (see their docstrings)."""

import importlib
import posixpath
import secrets
import time
from collections.abc import Callable
from dataclasses import dataclass

from ..compute import limits as slurm_limits
from ..core.text import message, t, tn
from .mailbox import Request, still_waiting

ASKS = ("setup", "submit", "stop")
OPS = ("clusters", "plan", *ASKS, "status", "notes")
DATA = ("none", "globus", "laptop")
TIE_SECONDS, FIX_TRIES = 120, 2


@dataclass
class Context:
    sessions: Callable[[], dict]  # cluster id -> session (.cfg, .ssh, .limits), the connected ones
    ask: Callable[[str, str, str, str], bool]  # (cluster id, title, text, button words) -> you said yes
    say: Callable[[str, str], None]  # (cluster id, line) into that cluster's log


class Declined(Exception):
    pass


def _a(name: str):
    """Part A's plan or ops module, imported when used, so a test can put a stand-in in its place."""
    return importlib.import_module(f"{__package__}.{name}")


def handle(req: Request, cid: str, ctx: Context) -> dict:
    """The answer hpchub prints: {"ok": True, "result": ...}, or {"ok": False, "error": why}."""
    if req.op not in OPS:
        return {"ok": False, "error": str(t("backend.multirun.mailbox.noOp", op=req.op, ops=", ".join(OPS)))}
    try:
        return {"ok": True, "result": HANDLERS[req.op](req, cid, ctx)}
    except Declined as e:
        return {"ok": False, "error": str(e)}
    except (ValueError, RuntimeError, KeyError, OSError) as e:
        return {"ok": False, "error": str(message(e))}


# -- what the clusters allow -----------------------------------------------------------------------------------

def limits_of(s) -> dict:
    """The contract's limits for plan.make_plan: the biggest node one job may have on a queue that is yours (not a
    GPU-only one), and how many jobs may wait at once. None where Slurm wasn't read yet."""
    lim = getattr(s, "limits", None) or slurm_limits.cached(s.cfg.id)
    out = {"max_node_mem_gb": None, "max_node_cores": None, "max_waiting_jobs": None, "scrontab": None}
    if not lim or not lim.partitions:
        return out
    sizes = [lim.biggest(p) for p in lim.partitions if lim.yours(p) and p not in lim.gpu_only]
    cores = [c for c, _ in sizes if c]
    mem = [m for _, m in sizes if m]
    qos = lim.default_qos or lim.qos_to_name(lim.default_partition, lim.default_account)
    caps = [x.get("submitted") for x in (lim.qos_jobs.get(qos, {}), lim.account_jobs.get(lim.default_account, {}))]
    caps = [c for c in caps if c]
    return {**out, "max_node_mem_gb": max(mem) if mem else None, "max_node_cores": max(cores) if cores else None,
            "max_waiting_jobs": min(caps) if caps else None}


def _queues(s) -> list[dict]:
    lim = getattr(s, "limits", None) or slurm_limits.cached(s.cfg.id)
    if not lim:
        return []
    out = []
    for p in lim.partitions:
        if lim.yours(p):
            cores, mem = lim.biggest(p)
            out.append({"name": p, "cores": cores, "memory_gb": mem, "gpu_only": p in lim.gpu_only,
                        "max_minutes": lim.longest(p, "")[0]})
    return out


def clusters(req: Request, cid: str, ctx: Context) -> dict:
    return {"clusters": [{"id": i, "name": s.cfg.name, "here": i == cid, "limits": limits_of(s), "queues": _queues(s)}
                         for i, s in ctx.sessions().items()]}


# -- the run ---------------------------------------------------------------------------------------------------

def connected(ctx: Context, ids: list[str]) -> dict:
    up = ctx.sessions()
    missing = [i for i in ids if i not in up]
    if missing:
        raise RuntimeError(t("backend.multirun.mailbox.notConnected", clusters=", ".join(missing)))
    return {i: up[i] for i in ids}


def _jobs(args: dict) -> list[dict]:
    jobs = args.get("jobs")
    if not isinstance(jobs, list) or not jobs or not all(isinstance(j, dict) and j.get("name") for j in jobs):
        raise ValueError(t("backend.multirun.mailbox.needJobs",
                           example='"jobs": [{"name": "g07", "script": "run.slurm"}]'))
    return jobs


def _ranked(args: dict, ctx: Context) -> list[dict]:
    """The clusters as you ranked them (1 = best), each with its name and the agent that watches it."""
    given = args.get("clusters")
    if not isinstance(given, list) or not given or not all(isinstance(c, dict) and c.get("id") for c in given):
        raise ValueError(t("backend.multirun.mailbox.needClusters",
                           example='"clusters": [{"id": "wulver", "rank": 1, "agent": "claude"}]'))
    up = connected(ctx, [str(c["id"]) for c in given])
    out = []
    for n, c in enumerate(given, 1):
        rank = c.get("rank", n)
        agent = c.get("agent", "claude")
        if agent not in ("claude", "codex"):
            raise ValueError(t("backend.multirun.mailbox.badAgent", agent=agent))
        out.append({**c, "id": str(c["id"]), "name": up[str(c["id"])].cfg.name,
                    "rank": rank if isinstance(rank, int) else n, "agent": agent})
    return sorted(out, key=lambda c: c["rank"])


def plan(req: Request, cid: str, ctx: Context) -> dict:
    ranked = _ranked(req.args or {}, ctx)
    up = ctx.sessions()
    return _a("plan").make_plan(_jobs(req.args or {}), ranked, {c["id"]: limits_of(up[c["id"]]) for c in ranked})


def new_run(args: dict, cid: str, cwd: str, ctx: Context) -> dict:
    """run.json for a new run: the project's folder here is where hpchub ran, unless the cluster names its own."""
    folder = str(args.get("folder") or cwd)
    ranked = [{**c, "folder": c.get("folder") or (folder if c["id"] == cid else "")} for c in _ranked(args, ctx)]
    return {"id": "r" + secrets.token_hex(3), "project": str(args.get("project") or posixpath.basename(folder)),
            "created": int(time.time()), "clusters": ranked, "jobs": _jobs(args),
            "tie_seconds": int(args.get("tie_seconds", TIE_SECONDS)),
            "fix_tries": int(args.get("fix_tries", FIX_TRIES)),
            "apply_fixes_to_waiting": bool(args.get("apply_fixes_to_waiting", True))}


def _names(run: dict) -> str:
    return ", ".join(c.get("name") or c["id"] for c in run["clusters"])


def _asked(req: Request, cid: str, ctx: Context, title: str, text: str, yes: str) -> None:
    """Your yes in the app, while hpchub still waits for it (a late yes runs nothing)."""
    if not ctx.ask(cid, title, text, yes):
        raise Declined(t("backend.multirun.mailbox.declined"))
    if not still_waiting(ctx.sessions()[cid].ssh, req.id):
        raise Declined(t("backend.multirun.mailbox.gaveUp"))


def setup(req: Request, cid: str, ctx: Context) -> dict:
    args = req.args or {}
    data = args.get("data", "none")
    if data not in DATA:
        raise ValueError(t("backend.multirun.mailbox.badData", data=data))
    run = new_run(args, cid, req.cwd, ctx)
    sessions = connected(ctx, [c["id"] for c in run["clusters"]])
    chats = bool(args.get("copy_chats", False))
    text = t("backend.multirun.mailbox.setupText", project=run["project"], clusters=_names(run),
             data=t(f"backend.multirun.mailbox.data.{data}"),
             chats=t("backend.multirun.mailbox.chatsYes" if chats else "backend.multirun.mailbox.chatsNo"))
    _asked(req, cid, ctx, t("backend.multirun.mailbox.setupTitle"), text, t("backend.multirun.mailbox.setUp"))
    done = _a("ops").setup(sessions, run, cid, data, chats, lambda line: ctx.say(cid, line))
    return {"run": run["id"], "setup": done}


def runs_in(ssh, folder: str) -> list[dict]:
    """run.json of each run in the project folder."""
    return _a("ops").runs(ssh, folder)


def find_run(ssh, folder: str, rid: str) -> dict:
    """run.json of the run rid in the project folder."""
    rid = rid.strip()
    if not rid:
        raise ValueError(t("backend.multirun.mailbox.needRun", example='{"run": "r3fa91c"}'))
    for run in runs_in(ssh, folder):
        if run.get("id") == rid:
            return run
    raise ValueError(t("backend.multirun.mailbox.noRun", run=rid, folder=folder))


def _run(req: Request, cid: str, ctx: Context) -> dict:
    """The run named in the request, in the project where hpchub ran (or the folder it names)."""
    args = req.args or {}
    return find_run(ctx.sessions()[cid].ssh, str(args.get("folder") or req.cwd), str(args.get("run", "")))


def _hours(time_text: str) -> float:
    m = slurm_limits.minutes(str(time_text or ""))
    return (m or 0) / 60


def core_hours(run: dict) -> float:
    """Every job's cores times its time limit, once: the most the run uses, since each job runs on one cluster."""
    return sum(int(j.get("cores") or 1) * _hours(j.get("time", "")) for j in run.get("jobs", []))


def submit(req: Request, cid: str, ctx: Context) -> dict:
    run = _run(req, cid, ctx)
    sessions = connected(ctx, [c["id"] for c in run["clusters"]])
    jobs = len(run.get("jobs", []))
    hours = core_hours(run)
    text = t("backend.multirun.mailbox.submitText", run=run["id"], jobs=tn("backend.multirun.mailbox.jobs", jobs),
             clusters=_names(run), copies=jobs * len(run["clusters"]))
    if hours:
        text = t("backend.multirun.mailbox.withHours", text=text, hours=f"{hours:,.0f}")
    _asked(req, cid, ctx, t("backend.multirun.mailbox.submitTitle"), text, t("backend.multirun.mailbox.submit"))
    return _a("ops").submit(sessions, run, lambda line: ctx.say(cid, line))


def folders(run: dict) -> dict[str, str]:
    return {c["id"]: c.get("folder", "") for c in run.get("clusters", [])}


def sessions_of(run: dict, up: dict) -> dict:
    """The run's clusters that are connected now (up): the board can't read the others."""
    return {c["id"]: up[c["id"]] for c in run.get("clusters", []) if c["id"] in up}


def board(run: dict, up: dict) -> dict:
    return _a("ops").status(sessions_of(run, up), run["id"], folders(run))


def status(req: Request, cid: str, ctx: Context) -> dict:
    if not str((req.args or {}).get("run", "")).strip():  # no run named: the runs in this project
        found = runs_in(ctx.sessions()[cid].ssh, str((req.args or {}).get("folder") or req.cwd))
        return {"runs": [{"id": r.get("id"), "created": r.get("created"), "jobs": len(r.get("jobs", [])),
                          "clusters": [c.get("name") or c.get("id") for c in r.get("clusters", [])]} for r in found]}
    return board(_run(req, cid, ctx), ctx.sessions())


def notes(req: Request, cid: str, ctx: Context) -> dict:
    return {"notes": board(_run(req, cid, ctx), ctx.sessions()).get("notes", [])}


def stop_text(run: dict) -> str:
    return t("backend.multirun.mailbox.stopText", run=run["id"], clusters=_names(run))


def stop(req: Request, cid: str, ctx: Context) -> dict:
    run = _run(req, cid, ctx)
    sessions = connected(ctx, [c["id"] for c in run["clusters"]])
    _asked(req, cid, ctx, t("backend.multirun.mailbox.stopTitle"), stop_text(run), t("backend.multirun.mailbox.stop"))
    return _a("ops").stop(sessions, run, lambda line: ctx.say(cid, line))


def stop_from_app(run: dict, ctx: Context, cid: str) -> dict | None:
    """Stop all on the Jobs page: the same question, then the same stop. None: you said no."""
    sessions = connected(ctx, [c["id"] for c in run["clusters"]])
    if not ctx.ask(cid, t("backend.multirun.mailbox.stopTitle"), stop_text(run), t("backend.multirun.mailbox.stop")):
        return None
    return _a("ops").stop(sessions, run, lambda line: ctx.say(cid, line))


HANDLERS = {"clusters": clusters, "plan": plan, "setup": setup, "submit": submit, "status": status, "stop": stop,
            "notes": notes}
