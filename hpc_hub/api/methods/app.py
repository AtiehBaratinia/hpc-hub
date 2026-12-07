"""The app's version, its clusters and whether another HPC Hub holds the lock."""

from dataclasses import asdict

from ...clusters import site
from ...core.config import ClusterConfig
from ..server import method


def cluster_json(c: ClusterConfig) -> dict:
    """A cluster as the app gets it: its settings, and what it does its own way (hpc_hub/clusters), so the app
    never names a cluster."""
    s = site(c.id)
    return {**asdict(c), "help_email": s.help_email, "code_sign_in": s.code_sign_in}


@method("app.version")
def version() -> dict:
    """The installed version (a quick fix's own package keeps the version it was made for, so the window's wins), and
    the quick fix this start runs with. build: the version the backend program itself was built as ("" when not
    frozen); another one than version means an update left an older program in place."""
    from ...core.quickfix import app_version, built_as, running
    return {"version": app_version(), "fix": running(), "build": built_as()}


@method("app.bye")
def bye() -> None:
    """The window is closing (app/src-tauri/src/backend.rs stop): the log says it closed, not that it died."""
    from ...core import applog
    applog.bye()


@method("clusters.list")
def clusters() -> list[dict]:
    """The clusters you use (setup.choose) and their settings (no secrets live there)."""
    from ..hub import hub
    return [cluster_json(c) for c in hub().clusters]


@method("app.status")
def status() -> dict:
    """blocked: another HPC Hub is open, so this one leaves the clusters alone."""
    from ...core import single
    from ..hub import hub
    return {"blocked": hub().blocked, "message": single.MESSAGE if hub().blocked else ""}


@method("app.ready_to_sleep")
def ready_to_sleep() -> None:
    """The window closed its terminals' views for the laptop's sleep (hub.before_sleep)."""
    from ..hub import hub
    hub().ready_to_sleep()


@method("app.away")
def away(away: bool) -> None:
    """The phone app went out of sight (another app, the screen off) or came back (api/away.py)."""
    from .. import away as phone
    phone.set_away(bool(away))


@method("app.network")
def network(network: str = "") -> None:
    """The phone's default network, from Android's network callback ("" none; api/away.py)."""
    from .. import away as phone
    phone.network(str(network or ""))
