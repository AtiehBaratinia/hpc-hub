"""Logins kept in the keyring: usernames come out, passwords only go in.

Remember password (Settings > Advanced, 2026-12-03, the owner: "some users don't feel safe saving their password")
is the cluster's remember_password, set for every cluster at once by set_remember. Off, the keyring keeps only the
username: a password is asked when a sign-in needs it (session._password, so a key login asks nothing) and kept in
this process's memory until HPC Hub quits, never on disk, in the keyring or in a log."""

import sys
import threading

from ...connect import login_check
from ...core import config, credentials
from ...core.credentials import Login
from ...core.text import t
from ..hub import hub
from ..server import method

KINDS = (credentials.SSH, credentials.VPN)
_lock = threading.Lock()  # one change of Remember password at a time


def _memory() -> dict:
    """Passwords typed while they aren't remembered: (cluster, kind) -> password, until the app quits."""
    return hub().__dict__.setdefault("passwords", {})


def for_connect(cfg, vpn_only: bool = False) -> tuple[Login, Login | None]:
    """The SSH and VPN logins to connect with: the VPN uses the SSH login or its own. A VPN with a login of its own
    that has none saved starts with none: a web sign-in (Yale's Microsoft page) asks for it there, and remembers
    you (2026-11-22, owner: "why do you ask for username when you don't need that"); one that wants it typed
    first says so (vpn.py). vpn_only with such a VPN needs no SSH username either: setup brings it up for Yale's
    key page before the NetID is saved. A password neither saved nor typed earlier in this run is "": the session
    asks for it only if the sign-in wants one (password_for), so this never asks and never waits."""
    ssh = credentials.load(cfg.id, credentials.SSH)
    own_vpn = cfg.vpn.enabled and not cfg.vpn.same_login_as_ssh
    if not ssh or not ssh.username:
        if not (vpn_only and own_vpn):
            raise ValueError(t("backend.logins.addUsername", name=cfg.name))
        ssh = Login("", "")
    else:
        ssh = Login(credentials.cluster_username(cfg.host, ssh.username),
                    ssh.password or _memory().get((cfg.id, credentials.SSH), ""))
    if not cfg.vpn.enabled:
        return ssh, None
    if not own_vpn:
        return ssh, Login(ssh.username, ssh.password)
    vpn = credentials.load(cfg.id, credentials.VPN)
    if not vpn or not vpn.username:
        return ssh, Login("", "")  # signed in on the VPN's own page
    password = vpn.password or _memory().get((cfg.id, credentials.VPN), "")
    if password or not cfg.remember_password:
        return ssh, Login(vpn.username, password)
    return ssh, Login(vpn.username, ssh.password)


def password_for(cfg, kind: str, username: str, ask: bool = True) -> str | None:
    """The password a sign-in asks for when none was given: the one typed earlier in this run, else (ask) asked
    now and kept in memory; a remembered cluster saves it too, so it isn't asked again. None: none typed, or the
    question was closed. "": not asked, a cluster that signs in with a key only (Yale's), where the cluster asking
    means the key isn't on it yet."""
    key = (cfg.id, kind)
    if key in _memory():
        return _memory()[key]
    if kind == credentials.SSH and cfg.key_page and not cfg.password_too:
        return ""
    if not ask:
        return None
    if kind == credentials.VPN:
        prompt = t("backend.logins.vpnPasswordFor", username=username, name=cfg.name)
    else:
        prompt = t("backend.logins.passwordFor", username=username, name=cfg.name)
    note = t("backend.logins.keptNote" if cfg.remember_password else "backend.logins.notKeptNote")
    typed = hub().question("ask", {"cluster": cfg.id, "name": cfg.name, "prompt": prompt, "note": note})
    if not typed:
        return None
    _memory()[key] = typed
    if cfg.remember_password:
        saved = credentials.load(cfg.id, kind)
        credentials.save(cfg.id, kind, Login(saved.username if saved and saved.username else username, typed))
    return typed


def password_refused(cfg, kind: str) -> None:
    """The cluster or the VPN refused the password typed in this run: the next Connect asks again, and a
    remembered cluster doesn't keep it saved."""
    typed = _memory().pop((cfg.id, kind), None)
    saved = credentials.load(cfg.id, kind) if typed else None
    if saved and saved.password == typed:
        credentials.save(cfg.id, kind, Login(saved.username, ""))


def _has_password(cluster: str) -> bool:
    for kind in KINDS:
        try:
            saved = credentials.load(cluster, kind)
        except Exception:  # noqa: BLE001 - a keyring that can't answer: maybe there is one, so nothing changes
            return True
        if saved and saved.password:
            return True
    return False


def remembered(app: config.AppSettings | None = None) -> bool:
    """Remember password, as Settings shows it: what you chose, else on when a password is saved (an install from
    before the switch, where nothing changes), else off."""
    app = app or config.load_app(config.APP_FILE)
    if app.remember_passwords in ("on", "off"):
        return app.remember_passwords == "on"
    return any(_has_password(c.id) for c in hub().clusters)


@method("logins.remember")
def remember() -> dict:
    """{on}: Settings > Advanced > Remember password."""
    return {"on": remembered()}


@method("logins.set_remember")
def set_remember(on: bool) -> dict:
    """Remember passwords for every cluster, or not. On saves the ones typed in this run. Off removes the saved
    passwords from the keyring (the window asks first) and keeps the usernames; those passwords stay in memory
    until HPC Hub quits, so a connection that drops now still connects again by itself."""
    on = bool(on)
    with _lock:
        app = config.load_app(config.APP_FILE)
        app.remember_passwords = "on" if on else "off"
        config.save_app(app, config.APP_FILE)
        for cfg in hub().clusters:
            cfg.remember_password = on
            for kind in KINDS:
                saved = credentials.load(cfg.id, kind)
                if on:
                    typed = _memory().get((cfg.id, kind))
                    if typed and saved and saved.username and not saved.password:
                        credentials.save(cfg.id, kind, Login(saved.username, typed))
                elif saved and saved.password:
                    _memory()[(cfg.id, kind)] = saved.password
                    credentials.clear(cfg.id, kind)
                    if saved.username:
                        credentials.save(cfg.id, kind, Login(saved.username, ""))
        hub().save_clusters()
    return {"on": on}


def new_install(clusters) -> None:
    """First-time setup: Remember password starts off, so setup asks for the username only. Not when it was chosen
    before, or a password is saved already (HPC Hub installed again): then nothing changes. Not on the phone either,
    which has no Advanced page: its sign-in form keeps a Remember password switch per cluster, on at first."""
    if sys.platform == "android":
        return
    app = config.load_app(config.APP_FILE)
    if app.remember_passwords or any(_has_password(c.id) for c in clusters):
        return
    app.remember_passwords = "off"
    config.save_app(app, config.APP_FILE)
    for cfg in clusters:
        cfg.remember_password = False


def follow(clusters) -> None:
    """Clusters you just turned on in Settings remember passwords as the others do (Remember password)."""
    on = remembered()
    for cfg in clusters:
        cfg.remember_password = on


@method("clusters.login")
def login(cluster: str) -> dict:
    """The saved usernames, and whether a password is saved."""
    cfg = hub().session(cluster).cfg
    out = {}
    for kind in KINDS:
        saved = credentials.load(cfg.id, kind)
        out[kind] = {"username": saved.username if saved else "", "password": bool(saved and saved.password)}
    out["remember"] = cfg.remember_password
    return out


def _username(username: str) -> str:
    username = username.strip()
    if not username:
        raise ValueError(t("backend.logins.usernameEmpty"))
    return username


def _save_username_only(cluster: str, kind: str, username: str, password: str | None) -> None:
    """The keyring keeps the username; a password typed now stays in memory."""
    username = _username(username)
    if password:
        _memory()[(cluster, kind)] = password
    saved = credentials.load(cluster, kind)
    if saved != Login(username, ""):
        credentials.save(cluster, kind, Login(username, ""))


def _save_with_password(cluster: str, kind: str, username: str, password: str | None) -> None:
    """An empty password keeps the saved one."""
    if kind not in KINDS:
        raise ValueError(t("backend.logins.noKind", kind=str(kind)))
    username = _username(username)
    saved = credentials.load(cluster, kind)
    password = password or (saved.password if saved else "")
    if saved != Login(username, password):
        credentials.save(cluster, kind, Login(username, password))


@method("clusters.set_login")
def set_login(cluster: str, kind: str, username: str, password: str | None = None, remember: bool = True) -> None:
    """Save a login. remember False: the password is asked once per run and kept in memory."""
    cfg = hub().session(cluster).cfg
    if kind not in KINDS:
        raise ValueError(t("backend.logins.noKind", kind=str(kind)))
    if kind == credentials.SSH:  # a campus email typed for the cluster's own domain is the username
        username = credentials.cluster_username(cfg.host, username)
    if cfg.remember_password != remember:
        cfg.remember_password = remember
        hub().save_clusters()
    save = _save_with_password if remember else _save_username_only
    save(cfg.id, kind, username, password)


@method("clusters.check_login", slow=True)
def check_login(cluster: str, username: str, password: str = "") -> dict:
    """Whether this username and password work, before you connect (login_check.py: no Duo push). An empty
    password checks the saved one. {ok: True | False | None (can't tell from this network), text}."""
    cfg = hub().session(cluster).cfg
    username = credentials.cluster_username(cfg.host, username)
    if not username:
        raise ValueError(t("backend.logins.usernameEmpty"))
    saved = credentials.load(cfg.id, credentials.SSH)
    return login_check.check(cfg, hub().askpass, username, password or (saved.password if saved else ""))


@method("clusters.forget_logins")
def forget_logins(cluster: str, keep_username: bool = False) -> None:
    """Remove the saved passwords; keep_username leaves the usernames."""
    cfg = hub().session(cluster).cfg
    for kind in KINDS:
        saved = credentials.load(cfg.id, kind) if keep_username else None
        credentials.clear(cfg.id, kind)
        _memory().pop((cfg.id, kind), None)
        if saved and saved.username:
            credentials.save(cfg.id, kind, Login(saved.username, ""))
