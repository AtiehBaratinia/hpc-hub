"""The cluster's side of Run on several clusters: the hpchub command in ~/.local/bin, which agents use to reach the
other clusters through HPC Hub (mailbox.py), and the skill that tells Claude and Codex how to use it."""

import base64
from pathlib import Path

from ..agents.skills import TARGETS

HERE = Path(__file__).parent
COMMAND = HERE / "hpchub"
SKILL = HERE / "skill" / "SKILL.md"
BIN = ".local/bin/hpchub"
SKILL_FOR = ("claude", "codex")  # the agents a run's chat and its watchers use


def _put(path: str, text: str, mode: str = "") -> str:
    """Write the file only when it differs, so a second start changes nothing (as job_size does)."""
    data = base64.b64encode(text.encode()).decode()
    f = f'"$HOME"/{path}'
    keep = f"chmod {mode} {f}.new && " if mode else ""
    return (f"echo {data} | base64 -d > {f}.new && "
            f"{{ cmp -s {f}.new {f} && rm -f {f}.new || {{ {keep}mv {f}.new {f}; }}; }}")


def command_line() -> str:
    """Puts hpchub (or a newer copy) in ~/.local/bin."""
    return " && ".join(['mkdir -p "$HOME/.local/bin"', _put(BIN, COMMAND.read_text(encoding="utf-8"), "+x")])


def skill_line() -> str:
    """Puts the hpchub skill in Claude's and Codex's skills folders (agents/skills.py TARGETS)."""
    text = SKILL.read_text(encoding="utf-8")
    steps = []
    for agent in SKILL_FOR:
        folder = f"{TARGETS[agent][1]}/hpchub"
        steps += [f'mkdir -p "$HOME"/{folder}', _put(f"{folder}/SKILL.md", text)]
    return " && ".join(steps)


def install_line() -> str:
    return f"{command_line()} && {skill_line()}"
