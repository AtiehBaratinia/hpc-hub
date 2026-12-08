"""Plain card messages for failed connects."""

import pytest

from hpc_hub.connect import messages
from hpc_hub.core import config

WULVER, YALE, SDSC = (next(c for c in config.default_clusters() if c.id == i) for i in ("wulver", "yale", "sdsc"))


def test_duo_timeout_says_what_to_do():
    assert messages.plain("SSH login timed out", WULVER).startswith("Duo wasn't approved in time")
    assert messages.plain("SSH login timed out", SDSC) == "The sign-in took too long. Click Try again."


def test_refused_login_names_the_cluster_and_its_label():
    msg = messages.plain("jdoe@wulver.njit.edu: Permission denied (keyboard-interactive).", WULVER)
    assert msg == "Wulver (NJIT) didn't accept your UCID or password. Check them in Settings, then try again."
    assert "code" in messages.plain("Permission denied", SDSC)
    assert messages.plain("Permission denied (publickey)", YALE) == "Permission denied (publickey)"  # key flow says


def test_wrong_password_names_the_username():
    assert messages.wrong_password(WULVER, "ab123") == (
        "Wulver (NJIT) didn't accept the password for ab123. Type it again, or check your UCID.")


def test_unreachable_and_unknown():
    assert messages.plain("ssh: connect to host x port 22: Connection timed out", WULVER).endswith("Is the VPN on?")
    assert messages.plain("something new", WULVER) == "something new"


def test_messages_follow_the_house_rules():
    said = [messages.CANCELLED]
    for c in (WULVER, YALE, SDSC):
        for err in ("SSH login timed out", "VPN login timed out", "Permission denied", "Connection timed out"):
            said.append(messages.plain(err, c))
    for text in said:
        assert " if " not in f" {text.lower()} " and "\u2014" not in text and "\u2013" not in text, text
        assert "Log in" not in text and "Login" not in text, text


# 2026-12-08: Duo's own words when it has turned an account off or locked it
@pytest.mark.parametrize("line", [
    "ssh: Your account is disabled and cannot access this application. Please contact your administrator.",
    "Your account has been locked out due to excessive authentication failures.",
    "ssh: Your account has been locked. Please contact your administrator.",
])
def test_duo_account_off_is_recognized(line):
    from hpc_hub.connect.messages import duo_account_off
    assert duo_account_off(line)


@pytest.mark.parametrize("line", [
    "ssh: Permission denied (gssapi-keyex,gssapi-with-mic,keyboard-interactive).",
    "ssh: | Use Policy (AUP) at                                                         |",
    "Duo two-factor login for u",
    "ssh: Success. Logging you in...",
])
def test_other_lines_are_not_a_duo_account_off(line):
    from hpc_hub.connect.messages import duo_account_off
    assert not duo_account_off(line)


def test_the_duo_account_off_message_names_the_cluster_and_no_dashes():
    from hpc_hub.connect.messages import duo_account_off_message
    from hpc_hub.core.config import ClusterConfig
    said = duo_account_off_message(ClusterConfig(id="t", name="Test", host="login.example.edu"))
    assert "Test" in said and "Duo" in said and "password" in said
    assert "—" not in said and "–" not in said


# 2026-12-08: Wulver's banner during its maintenance
@pytest.mark.parametrize("line,said", [
    ("ssh: | Wulver is out service for scheduled maintenance from 8:00 to 21:00 today.   |",
     "Wulver is out service for scheduled maintenance from 8:00 to 21:00 today."),
    ("The cluster is unavailable due to maintenance.", "The cluster is unavailable due to maintenance."),
    ("ssh: Login nodes are down for maintenance until noon", "Login nodes are down for maintenance until noon"),
])
def test_a_maintenance_notice_is_recognized(line, said):
    from hpc_hub.connect.messages import maintenance_notice
    assert maintenance_notice(line) == said


@pytest.mark.parametrize("line", [
    "ssh: | Please see https://hpc.example.edu/Policies/maintenance for details.           |",
    "ssh: | Next maintenance window: first Tuesday of the month |",
    "ssh: Permission denied (gssapi-keyex,gssapi-with-mic,keyboard-interactive).",
    "ssh: | For assistance, please wait until 21:00 today.                  |",
])
def test_other_lines_are_not_a_maintenance_notice(line):
    from hpc_hub.connect.messages import maintenance_notice
    assert maintenance_notice(line) == ""


def test_the_maintenance_message_quotes_the_cluster_and_has_no_dashes():
    from types import SimpleNamespace

    from hpc_hub.connect.messages import maintenance_message
    said = maintenance_message(SimpleNamespace(name="Example HPC"), "It is out of service today.")
    assert said.startswith("Example HPC showed this notice") and '"It is out of service today."' in said
    assert "\u2014" not in said and "\u2013" not in said
