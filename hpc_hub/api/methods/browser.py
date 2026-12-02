"""The Chrome profiles links may open in, and opening a link in one."""

from dataclasses import asdict

from ...core import browser, config
from ..server import method
from .preferences import profiles_on


@method("browser.profiles")
def profiles() -> dict:
    """Chrome profiles (none without Chrome) and the default from Preferences ("" is the system browser). With
    Settings > General > Links > "Choose a Chrome profile for links" off (the default) none: Chrome's files aren't
    even looked at."""
    app = config.load_app(config.APP_FILE)
    if not profiles_on(app):
        return {"profiles": [], "default": ""}
    found = browser.profiles() if browser.chrome() else []
    return {"profiles": [asdict(p) for p in found], "default": app.browser_profile}


@method("browser.open")
def open_link(url: str, profile: str = "") -> bool:
    """Open a web link in that Chrome profile. False: it can't (no Chrome, no such profile, not http), so the UI
    uses the system browser. Off (Settings > General > Links): never, and Chrome's files aren't looked at."""
    return bool(profile) and profiles_on(config.load_app(config.APP_FILE)) and browser.open_url(url, profile)
