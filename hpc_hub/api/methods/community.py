"""The community site from the app: sign in with a university email and its code, see who you are there, sign
out, and open your page (core/community.py does the work)."""

from ...core import community
from ..server import method


@method("community.status", slow=True)
def status() -> dict:
    return community.status()


@method("community.join", slow=True)
def join(email: str) -> dict:
    return community.join(email)


@method("community.resend", slow=True)
def resend() -> dict:
    return community.resend()


@method("community.verify", slow=True)
def verify(code: str) -> dict:
    return community.verify(code)


@method("community.sign_out", slow=True)
def sign_out() -> dict:
    community.sign_out()
    return {"signed_in": False}


@method("community.page")
def page() -> dict:
    return {"url": community.page_url()}
