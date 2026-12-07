"""The nginx site for hpchub.staylazy.app: the public bugs page and its files must not share the key check's
strict limit (6 a minute), or a visitor who reloads twice gets a page without its script and style."""
import re
from pathlib import Path

CONF = (Path(__file__).parents[2] / "server" / "report" / "nginx-hpchub.conf").read_text()


def block(path: str) -> str:
    """The body of `location = <path> { ... }` (blocks here never nest)."""
    m = re.search(r"location = " + re.escape(path) + r" \{(.*?)\n    \}", CONF, re.S)
    assert m, f"no exact location for {path}"
    return m.group(1)


def test_the_public_page_and_its_files_use_the_community_limit():
    for name in ("bugs", "board.js", "board.css"):
        body = block(f"/report/{name}")
        assert "zone=hpchub_community" in body and "zone=hpchub_report" not in body
        assert f"proxy_pass http://127.0.0.1:8098/v1/{name};" in body


def test_the_key_check_keeps_the_strict_limit_and_stays_out_of_the_log():
    body = block("/report/board")
    assert "zone=hpchub_report" in body and "access_log off;" in body
    assert "proxy_pass http://127.0.0.1:8098/v1/board;" in body


def test_every_report_location_passes_the_real_address():
    """The lockout counts wrong keys per address, so each one must forward it."""
    for path in ("/report/bugs", "/report/board.js", "/report/board.css", "/report/board"):
        assert "proxy_set_header X-Real-IP $remote_addr;" in block(path)

