"""remote-lock's log lines in words."""

import re

from ...compute.job_text import month_text
from ...core.text import t

# remote-lock's log line -> its words (backend.agents.lock.*), its numbers filled in as a, b
_EVENTS = ((r"ok \S+ \(open (\d+) min\)", "acceptedOpen"), (r"ok \S+", "accepted"),
           (r"wrong code (\d+) of (\d+) in \S+", "wrongCode"),
           (r"locked: stopping Claude", "lockedStopped"),
           (r"locked by hand", "locked"), (r"set up", "turnedOn"), (r"set .*", "settingsChanged"),
           (r"reset", "unlocked"), (r"unreadable (\S+) kept at (.+)", "badFileKept"))


def activity(line: str) -> str:
    """"2026-10-24 09:12:03 ok main (open 10 min)" -> "Oct 24, 09:12 · Code accepted, open for 10 min"."""
    m = re.match(r"(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)(?::\d\d)? (.*)", line)
    if not m:
        return line
    _, month, day, clock, what = m.groups()
    return t("backend.agents.lock.line", month=month_text(int(month)), day=int(day), clock=clock,
             what=_event(what))


def _event(what: str) -> str:
    for pattern, key in _EVENTS:
        e = re.fullmatch(pattern, what)
        if e:
            return t(f"backend.agents.lock.{key}", **dict(zip("ab", e.groups())))
    return what


def recent(log: list[str], n: int = 10) -> list[str]:
    """The last n lines in words, newest first."""
    return [activity(x) for x in reversed(log[-n:])]
