"""The HPC Hub community site (hpchub.staylazy.app/community, hpc-hub-report-bot), signed in to from the app, so the
reports the app sends count for you on its leaderboard.

Signing in is the site's own: a university email gets a 6-digit code (join), and the code signs the app in
(app/verify, which also tells the site that reports sent with this token are yours). The token is kept only in the
system keyring (credentials, KEY), with the masked email the site gave as its username; between the two steps it is
only in memory. It goes to the bug report inbox beside each report (report.send, HEADER), which keeps only a hash of
it. The token never goes into a log, an error or a report's text. No browser data is read: the site's page is only
opened as a link (page_url)."""

import json
import socket
import threading
import urllib.error
import urllib.parse
import urllib.request

from . import applog, credentials, quickfix
from .text import t

SITE = "https://hpchub.staylazy.app/community"
KEY = ("community", "site")
HEADER = "X-HPC-Hub-Account"  # the bug report inbox's (server/report/inbox.py)
TIMEOUT = 20

_pending: dict = {}  # between join and verify: {"token", "masked"}, in memory only
_lock = threading.Lock()


class SiteError(RuntimeError):
    """The site said no or couldn't be reached. status: its HTTP status, 0 when there was no answer."""

    def __init__(self, message: str, status: int = 0):
        super().__init__(message)
        self.status = status


def _call(path: str, body: dict | None = None, query: dict | None = None) -> dict:
    url = f"{SITE}/api/{path}" + (f"?{urllib.parse.urlencode(query)}" if query else "")
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method="POST" if body is not None else "GET", headers={
        "Content-Type": "application/json", "User-Agent": f"HPC Hub/{quickfix.app_version()}"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            answer = json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            said = json.loads(e.read() or b"{}").get("error", "")
        except (ValueError, AttributeError, OSError):  # quiet: not the site's JSON (a proxy's page): the code says it
            said = ""
        if e.code == 429 and not said:
            raise SiteError(t("backend.community.tooMany"), 429) from None
        if 400 <= e.code < 500 and isinstance(said, str) and said:
            raise SiteError(said, e.code) from None  # the site's own sentence for people
        raise SiteError(t("backend.community.serverProblem", code=e.code), e.code) from None
    except (TimeoutError, socket.timeout):
        raise SiteError(t("backend.community.noAnswer", seconds=TIMEOUT)) from None
    except urllib.error.URLError as e:
        if isinstance(e.reason, TimeoutError):
            raise SiteError(t("backend.community.noAnswer", seconds=TIMEOUT)) from None
        raise SiteError(t("backend.community.unreachable")) from None
    except (OSError, ValueError):
        raise SiteError(t("backend.community.unreadable")) from None
    if not isinstance(answer, dict):
        raise SiteError(t("backend.community.unreadable"))
    return answer


def _saved() -> credentials.Login | None:
    try:
        login = credentials.load(*KEY)
    except Exception as e:  # noqa: BLE001 - a locked or missing keyring: signed out, and said in the log
        applog.note(f"community: the keyring couldn't be read, so reports go without the sign-in: {type(e).__name__}")
        return None
    return login if login and login.password else None


def token() -> str:
    """The saved token, or "" when not signed in (or the keyring can't be read)."""
    login = _saved()
    return login.password if login else ""


def _profile(answer: dict, masked: str = "") -> dict:
    credit = answer.get("credit")
    return {"signed_in": True, "masked": str(answer.get("masked") or masked), "state": str(answer.get("state") or ""),
            "name": answer.get("name") if isinstance(answer.get("name"), str) else None,
            "credit": credit if isinstance(credit, bool) else None}


def join(email: str) -> dict:
    """Sends a code to the email (the site checks it is a university one and how many codes it sent today)."""
    if not isinstance(email, str) or not email.strip():
        raise ValueError(t("backend.community.noEmail"))
    answer = _call("join", {"email": email.strip()})
    tok, masked = answer.get("token"), answer.get("masked")
    if not isinstance(tok, str) or not tok:
        raise SiteError(t("backend.community.unreadable"))
    with _lock:
        _pending.clear()
        _pending.update(token=tok, masked=str(masked or ""))
    return {"masked": str(masked or "")}


def resend() -> dict:
    with _lock:
        tok, masked = _pending.get("token"), _pending.get("masked", "")
    if not tok:
        raise ValueError(t("backend.community.noCode"))
    _call("resend", {"token": tok})
    return {"masked": masked}


def verify(code: str) -> dict:
    """The code from the email signs the app in: the token goes to the keyring, and what the site says about you
    comes back."""
    with _lock:
        tok, masked = _pending.get("token"), _pending.get("masked", "")
    if not tok:
        raise ValueError(t("backend.community.noCode"))
    answer = _call("app/verify", {"token": tok, "code": str(code or "").strip()})
    out = _profile(answer, masked)
    credentials.save(*KEY, credentials.Login(out["masked"], tok))
    with _lock:
        _pending.clear()
    return out


def status() -> dict:
    """{"signed_in": False}, or who you are on the site: masked email, state (verified: on the waitlist, approved,
    declined; "" when the site couldn't be asked), name and credit (on the leaderboard). A token the site no longer
    knows is forgotten here too."""
    login = _saved()
    if not login:
        return {"signed_in": False}
    try:
        answer = _call("me", query={"token": login.password})
    except SiteError as e:
        if e.status == 404:  # signed out elsewhere, or the site started over
            forget()
            return {"signed_in": False}
        return {"signed_in": True, "masked": login.username, "state": "", "name": None, "credit": None}
    return _profile(answer, login.username)


def forget() -> None:
    with _lock:
        _pending.clear()
    credentials.clear(*KEY)


def sign_out() -> None:
    """The site ends the token (so reports sent with it count for no one), then the keyring forgets it. Offline, it
    is forgotten here anyway."""
    tok = token()
    if tok:
        try:
            _call("app/signout", {"token": tok})
        except SiteError as e:
            applog.note(f"community: the site didn't hear the sign out ({e.status or 'no answer'}); forgotten here")
    forget()


def page_url() -> str:
    """Your page on the site, opened in the browser as a link with the token after # (never sent to the server by
    the browser; the page reads it)."""
    tok = token()
    return f"{SITE}/mine#{tok}" if tok else f"{SITE}/mine"
