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
