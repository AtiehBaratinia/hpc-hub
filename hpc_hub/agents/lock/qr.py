"""The authenticator app's QR code, drawn by qrencode."""

import base64
import shutil
import subprocess

from ...core import applog


def qr_png(text: str) -> str:
    """A data: URL of the QR code, or "" without qrencode (then the key is typed by hand)."""
    if not shutil.which("qrencode"):
        return ""
    # its input is the secret: only qrencode's own error goes in the log
    try:
        res = subprocess.run(["qrencode", "-t", "PNG", "-s", "6", "-m", "2", "-o", "-"], input=text.encode(),
                             capture_output=True, timeout=20)
    except (OSError, subprocess.TimeoutExpired) as e:
        applog.note(f"remote-lock: qrencode didn't run: {type(e).__name__}: {e}")
        return ""
    if res.returncode != 0:
        said = res.stderr.decode(errors="replace").strip()
        applog.note(f"remote-lock: qrencode failed (exit code {res.returncode})" + (f": {said[:200]}" if said else ""))
        return ""
    return "data:image/png;base64," + base64.b64encode(res.stdout).decode()


def grouped(secret: str) -> str:
    """"ABCD EFGH IJ": the key in fours, easier to type."""
    return " ".join(secret[i:i + 4] for i in range(0, len(secret), 4))
