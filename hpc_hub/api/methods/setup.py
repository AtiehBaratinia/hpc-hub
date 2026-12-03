"""Which clusters you use: asked on the first start, changed later in Settings."""

from ...core import config
from ...core.text import t
from ..hub import hub
from ..server import method
from .logins import follow, new_install


@method("setup.status")
def status() -> dict:
    app = config.load_app(config.APP_FILE)
    return {"first_run": config.first_run(app, config.CONFIG_FILE), "chosen": [c.id for c in hub().clusters],
            "choices": [{"id": c.id, "name": c.name, "short": c.short_name, "org": c.who, "host": c.host,
                         "vpn": c.vpn.enabled, "second_factor": c.second_factor} for c in config.default_clusters()]}


@method("setup.choose")
def choose(ids: list[str]) -> dict:
    """Use these clusters (in the order given). At least one."""
    known = [c.id for c in config.default_clusters()]
    ids = [i for i in dict.fromkeys(ids) if i in known]
    if not ids:
        raise ValueError(t("backend.connect.pickCluster"))
    first = config.first_run(config.load_app(config.APP_FILE), config.CONFIG_FILE)
    before = {c.id for c in hub().clusters}
    hub().use_clusters(ids)
    added = [c for c in hub().clusters if first or c.id not in before]
    if added:  # Remember password: off on a new install (setup asks for the username only), else as the others
        (new_install if first else follow)(added)
        hub().save_clusters()
    app = config.load_app(config.APP_FILE)
    app.clusters = ",".join(ids)
    config.save_app(app, config.APP_FILE)
    return status()
