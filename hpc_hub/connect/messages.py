"""What a failed connect says on the card: the raw ssh or VPN error goes to the log, the card gets a sentence a
person can act on."""

from ..core.config import ClusterConfig
from ..core.text import t

CANCELLED = t("backend.connect.cancelled")


def wrong_password(cfg: ClusterConfig, username: str) -> str:
    """The cluster asked for the password a second time: the one we sent was refused."""
    label = cfg.username_label or t("backend.connect.usernameWord")
    return t("backend.connect.wrongPassword", name=cfg.name, username=username, label=label)


# Duo's own words when it has turned an account off or locked it (2026-12-08, Wulver): the password was right
DUO_OFF = ("your account is disabled", "your account has been locked", "account has been locked out")


def duo_account_off(line: str) -> bool:
    """A line of the cluster's sign-in that says Duo turned the account off: not a wrong password."""
    low = line.lower()
    return any(words in low for words in DUO_OFF)


def duo_account_off_message(cfg: ClusterConfig) -> str:
    return t("backend.connect.duoAccountOff", name=cfg.name)


def plain(err: str, cfg: ClusterConfig, duo_asked: bool = True) -> str:
    """A sentence for the card. Unknown errors pass through as they are (a Text keeps its key). duo_asked: Duo
    asked during this sign-in. A login that timed out before it did is not Duo's: "Duo wasn't approved in time" sent
    you to your phone for a push that never came (2026-12-06)."""
    low = err.lower()
    if "ssh login timed out" in low:
        if cfg.second_factor == "duo" and duo_asked:
            return t("backend.connect.duoTooSlow")
        return t("backend.connect.signInTooSlow")
    if "vpn login timed out" in low:
        return t("backend.connect.vpnTooSlow")
    if "permission denied" in low and not cfg.key_page:
        if cfg.second_factor == "code":
            return t("backend.connect.codeRefused", name=cfg.name)
        label = cfg.username_label or t("backend.connect.usernameWord")
        return t("backend.connect.loginRefused", name=cfg.name, label=label)
    if "connection timed out" in low or "no route to host" in low or "could not resolve" in low:
        if cfg.vpn.enabled:
            return t("backend.connect.cantReachVpn", name=cfg.name)
        return t("backend.connect.cantReach", name=cfg.name)
    return err
