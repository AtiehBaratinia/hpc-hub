"""The Chat view of a Claude or ChatGPT tab: the conversation read from the agent's own file, what waits on you read
from the screen, and answers sent as keys. Messages go in as one paste, like typing them. Which agent a tab has, and
the module that reads it, comes from its tmux name (agents/chat_agents.py says how to add one)."""

import time

from ...agents import chat_agents, chat_codex, chat_view, codex_where
from ...terminals import tmux
from ..hub import hub
from ..server import method

MODE_TRIES = 6  # Shift+Tab presses at most when switching the permission mode
CYCLE = ("ask", "edits", "plan", "auto")  # Shift+Tab's order; auto (or bypass) only when Claude offers it
MODE_WAIT = 4  # reads of the footer after a press before the next one (a node over ssh draws later)


@method("chat.read")
def read(cluster: str, session: str, file: str = "", offset: int = -1, since: float = 0, node: str = "") -> dict:
    """The conversation from offset on (-1: the end of it). since: after /clear or /resume, follow a newer file
    in the same folder. node: where the tab runs, for an agent read there (Antigravity's). {waiting: true} until
    the agent has written its file."""
    a = chat_agents.agent(session)
    ssh = hub().connected(cluster).ssh
    if a.on_node:
        return a.module.read(ssh, session, file, offset, since, node=node)
    return a.module.read(ssh, session, file, offset, since)


@method("chat.where")
def where(cluster: str, session: str, title: str = "") -> dict:
    """The chat of a Claude or ChatGPT tab, also once its session (or its job) ended: {chat_id, folder}, so
    Continue resumes it there (tools.agent_start). title: the tab's, which names a ChatGPT tab's folder."""
    ssh = hub().connected(cluster).ssh
    if session.startswith("hpchub-codex-"):
        return codex_where.where(ssh, session, title)
    return chat_view.where(ssh, session)


@method("chat.codex_models")
def codex_models(cluster: str) -> list[dict]:
    """ChatGPT's models and their reasoning levels, from Codex's own list on the cluster, for the Model menu."""
    return chat_codex.models(hub().connected(cluster).ssh)


@method("chat.screen")
def screen(cluster: str, session: str, node: str = "") -> dict:
    """What waits on you: {busy, mode, ask: {question, detail, options: [{key, label}], permission}}."""
    return chat_agents.agent(session).module.screen(hub().connected(cluster).ssh, session, node)


@method("chat.send")
def send(cluster: str, session: str, text: str, node: str = "") -> dict:
    """Your message to the agent, as one paste and Enter. What it has in its input box (a message Claude gave back
    when you stopped it, or one you went back to) is cleared first: the view showed it to you to edit, and your
    text replaces it. Refused, never lost, when the box isn't there: a question or a menu is open."""
    if not text.strip():
        raise ValueError("Nothing to send")
    s = hub().connected(cluster)
    ssh = s.ssh
    a = chat_agents.agent(session)
    now = a.module.screen(ssh, session, node)
    if now.get("gone"):
        raise RuntimeError(f"This {a.name} session has ended")
    if not now.get("box"):
        if (now.get("ask") or {}).get("menu"):
            raise RuntimeError(f"{a.name} has a menu open ({now['ask']['question']}). Finish it in the terminal or "
                               "close it, then send your message")
        if now.get("ask"):
            raise RuntimeError(f"{a.name} is asking something: answer it first, then send your message")
        if not now.get("ready"):
            hub().log(s, f"Chat: no input box on {a.name}'s screen ({now.get('shape', '')})")
            raise RuntimeError(f"{a.name} is still starting or has a menu open. Send once its input box shows, or "
                               "finish the menu in the terminal")
    tmux.run(ssh, a.module.send_command(session, text, now.get("draft", ""), node))
    return {"replaced": bool(now.get("draft"))}


@method("chat.clear")
def clear(cluster: str, session: str, node: str = "") -> dict:
    """Empty the agent's input box, sending nothing: what was typed there in the terminal (a stray key, a Persian
    digit) or a message it gave back that you don't want. Nothing when the box is empty or not showing."""
    ssh = hub().connected(cluster).ssh
    a = chat_agents.agent(session)
    now = a.module.screen(ssh, session, node)
    if not now.get("box") or not now.get("draft"):
        return {"cleared": False}
    tmux.run(ssh, a.module.clear_command(session, now["draft"], node))
    return {"cleared": True}


@method("chat.close_menu")
def close_menu(cluster: str, session: str, node: str = "") -> dict:
    """Esc on a menu of the agent's own the view can't answer (/auto-mode-setup, /config...), only while it shows:
    on an idle Claude a second Esc opens its rewind menu."""
    ssh = hub().connected(cluster).ssh
    m = chat_agents.agent(session).module
    if not ((m.screen(ssh, session, node).get("ask") or {}).get("menu")):
        return {"closed": False}
    tmux.run(ssh, m.key_command(session, "escape", node))
    return {"closed": True}


@method("chat.stop")
def stop(cluster: str, session: str, node: str = "") -> dict:
    """Stop the agent (Esc) while it works. Nothing when it has already stopped: a second Esc on an idle Claude
    opens its rewind menu (Codex's goes back to an earlier message), which the view can't show."""
    ssh = hub().connected(cluster).ssh
    m = chat_agents.agent(session).module
    now = m.screen(ssh, session, node)
    if now.get("busy"):
        tmux.run(ssh, m.key_command(session, "escape", node))
        return {"stopped": True}
    return {"stopped": False}


@method("chat.background")
def background(cluster: str, session: str, node: str = "") -> dict:
    """The shell command Claude runs now goes on in the background (Ctrl+B), so Claude can go on. Only while Claude
    offers it: at other times Ctrl+B means something else to Claude. Other agents' screens never offer it."""
    ssh = hub().connected(cluster).ssh
    m = chat_agents.agent(session).module
    now = m.screen(ssh, session, node)
    if now.get("background"):
        tmux.run(ssh, m.key_command(session, "background", node))
        return {"moved": True}
    return {"moved": False}


@method("chat.key")
def key(cluster: str, session: str, key: str, node: str = "") -> dict:
    """Press an answer's key (a number, move:+N), escape, enter, or mode (Shift+Tab) in the session. An answer only
    while a question still shows: once it has gone, its number would be typed into the agent's box (2026-12-01:
    "111" there, from an answer pressed again while the Chat view was slow to show it)."""
    ssh = hub().connected(cluster).ssh
    m = chat_agents.agent(session).module
    if (key.isdigit() or key.startswith("move:")) and not m.screen(ssh, session, node).get("ask"):
        return {"pressed": False}
    tmux.run(ssh, m.key_command(session, key, node))
    return {"pressed": True}


@method("chat.mode", slow=True)
def mode(cluster: str, session: str, mode: str, node: str = "") -> dict:
    """Switch Claude's permission mode (ask, edits, plan, auto) as Shift+Tab does, checking the footer after each
    press. Some modes exist only when Claude was started with them; then it says so. Only Claude has these."""
    if mode not in ("ask", "edits", "plan", "auto"):
        raise ValueError(f"Unknown mode {mode}")
    a = chat_agents.agent(session)
    if not a.modes:
        raise ValueError(f"{a.name} has no permission modes to switch here")
    m = a.module  # Claude's, or an agent whose Shift+Tab goes through the same modes (Antigravity's)
    ssh = hub().connected(cluster).ssh
    now = m.screen(ssh, session, node)
    if not now.get("ready", True) and not now.get("ask") and not now.get("gone"):
        raise RuntimeError(f"{a.name} is still starting. Switch once its input box shows")
    ahead = forward(now.get("mode", ""), mode)
    if ahead > 1 and not now.get("ask") and not now.get("gone"):  # one trip over ssh for every press needed
        before = now.get("mode")
        tmux.run(ssh, m.key_command(session, f"mode:{ahead}", node))
        now = _changed(ssh, session, node, before, m)
    for _ in range(MODE_TRIES):
        if now.get("mode") == mode:
            return now
        if now.get("ask") or now.get("gone"):
            raise RuntimeError(f"Answer {a.name}'s question first")
        before = now.get("mode")
        tmux.run(ssh, m.key_command(session, "mode", node))
        now = _changed(ssh, session, node, before, m)
    if now.get("mode") == mode:
        return now
    raise RuntimeError(f"{a.name} didn't offer that mode. Some modes are only there when {a.name} starts with them")


def forward(now: str, want: str) -> int:
    """Presses from now to want that never wrap past the end of the cycle (auto may not be there): 0 when it
    would wrap, or either mode is unknown. Those go one press at a time."""
    if now not in CYCLE or want not in CYCLE:
        return 0
    ahead = CYCLE.index(want) - CYCLE.index(now)
    return ahead if ahead > 0 else 0


def _changed(ssh, session: str, node: str, before, m=chat_view) -> dict:
    """The screen once the footer moved on from before (or a question came up), read a few times: pressing again
    too soon would skip a mode."""
    now = {}
    for _ in range(MODE_WAIT):
        time.sleep(0.35)
        now = m.screen(ssh, session, node)
        if now.get("mode") != before or now.get("ask") or now.get("gone"):
            break
    return now
