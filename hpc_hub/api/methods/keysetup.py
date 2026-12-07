"""Sign in on the cluster's web portal (SDSC Expanse) in a window HPC Hub controls, then add this computer's SSH
key there and save the username. No password is stored. The UI polls keysetup.status."""

import threading
import traceback
from dataclasses import dataclass, field

from ...connect import chrome_window
from ...connect.ood import PortalError, add_key_signed_in
from ...core import applog, credentials, my_key
from ...core.text import message, t
from ..hub import hub
from ..server import method

NOTE = t("backend.keys.portalNote")


def public_key() -> str:
    key = my_key.find()
    return key.public if key else ""


@dataclass
class Job:
    state: str = "waiting"  # waiting (for you to sign in), working, done, failed, stopped
    title: str = t("backend.keys.portalTitle")
    text: str = t("backend.keys.portalText")
    user: str = ""
    stop: threading.Event = field(default_factory=threading.Event)

    def say(self, state: str, title: str, text: str = "", user: str = "") -> None:
        if not self.stop.is_set() or state == "stopped":
            self.state, self.title, self.text, self.user = state, title, text, user

    def json(self) -> dict:
        return {"state": self.state, "title": self.title, "text": self.text, "user": self.user}


_jobs: dict[str, Job] = {}
_lock = threading.Lock()


def _portal(cluster: str) -> str:
    cfg = hub().session(cluster).cfg
    if not cfg.portal.startswith("https://"):
        raise ValueError(t("backend.keys.noPortal", name=cfg.name))
    return cfg.portal


def _work(job: Job, cluster: str, url: str) -> None:
    key = public_key()
    if not key:
        job.say("failed", t("backend.keys.noKey"), t("backend.keys.makeOne"))
        return
    s = hub().session(cluster)
    where = chrome_window.CHOICE if chrome_window.available() else ""

    def sign_in(start) -> tuple[str, str]:
        if job.stop.is_set():
            return "", t("backend.keys.stopped")
        title = t("backend.keys.portalSignIn", name=s.cfg.name)
        return hub().web_login(s, start, credentials.Login("", ""), where, title, NOTE)

    def signed_in(user: str) -> None:
        job.say("working", t("backend.keys.signedInAs", user=user), t("backend.keys.adding"))

    try:
        user, added = add_key_signed_in(url, sign_in, key, signed_in)
    except (PortalError, OSError, ValueError) as e:  # quiet: shown in the dialog, with what to do
        job.say("failed", t("backend.keys.couldNotFinish"), message(e))
        return
    if job.stop.is_set():
        return
    saved = credentials.load(cluster, credentials.SSH)
    password = saved.password if saved and saved.username == user else ""  # a key login needs none
    credentials.save(cluster, credentials.SSH, credentials.Login(user, password))
    job.say("done", t("backend.keys.signedInAs", user=user),
            t("backend.keys.added") if added else t("backend.keys.wasThere"), user)


def _work_safely(job: Job, cluster: str, url: str) -> None:
    """_work on its own thread. An error nobody expected (a keyring that won't save, say) ends the job as failed,
    with why, instead of ending the thread and leaving the dialog working for good (2026-12-06)."""
    try:
        _work(job, cluster, url)
    except Exception as e:  # noqa: BLE001 - last resort: the traceback goes to HPC Hub's log
        applog.note(f"keysetup: {cluster}: adding the key broke:\n{traceback.format_exc().rstrip()}")
        job.say("failed", t("backend.keys.couldNotFinish"), message(e))


@method("keysetup.start")
def start(cluster: str) -> dict:
    """Start (or keep) the portal sign-in; answers the status."""
    url = _portal(cluster)
    with _lock:
        job = _jobs.get(cluster)
        if job and job.state in ("waiting", "working"):
            return job.json()
        job = _jobs[cluster] = Job()
    threading.Thread(target=_work_safely, args=(job, cluster, url), daemon=True).start()
    return job.json()


@method("keysetup.status")
def status(cluster: str) -> dict:
    job = _jobs.get(cluster)
    return job.json() if job else Job(state="stopped", title="", text="").json()


@method("keysetup.stop")
def stop(cluster: str) -> None:
    job = _jobs.get(cluster)
    if job:
        job.stop.set()
        if job.state in ("waiting", "working"):
            job.say("stopped", t("backend.keys.stopped"))
