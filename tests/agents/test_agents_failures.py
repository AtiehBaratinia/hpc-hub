"""Agents' failures leave a trace and take nothing down (2026-12-06): a chat list that can't be kept, a schedule or
settings file that isn't what HPC Hub wrote, a listing script that fell into its own net, qrencode that hangs."""

import subprocess

import pytest

from hpc_hub.agents import chat_cache, chats, notes, permissions, schedules, skills
from hpc_hub.agents.lock import qr
from hpc_hub.agents.lock import remote as lock_remote


class Said:
    """An ssh stand-in: answers each command with the next answer (or raises it), keeps its log and commands."""

    def __init__(self, *answers):
        self.answers, self.lines, self.ran = list(answers), [], []

    def log(self, line: str) -> None:
        self.lines.append(line)

    def run(self, command, timeout=60, fast=None):
        self.ran.append(command)
        got = self.answers.pop(0)
        if isinstance(got, Exception):
            raise got
        return got


def done(rc: int = 0, out: str = "", err: str = "") -> subprocess.CompletedProcess:
    return subprocess.CompletedProcess("", rc, out, err)


def test_a_chat_list_that_cant_be_kept_still_comes(monkeypatch, tmp_path, capsys):
    """It raised, and tools.chats failed though the cluster had answered."""
    blocked = tmp_path / "a-file"
    blocked.write_text("")
    monkeypatch.setattr(chat_cache, "log_dir", lambda: blocked)  # its chats folder can't be made in a file
    chat_cache.remember("wulver\nclaude\n", [chats.Chat("c1", "/home/jdoe", "t", "f", "l", 1, 2)])
    assert "the chat list couldn't be kept" in capsys.readouterr().err


def test_a_schedule_file_that_isnt_an_object_leaves_the_others_listed(capsys):
    """valid JSON but a list: the whole Schedules list failed with AttributeError."""
    got = schedules.parse_list('@@SCHED\n[1, 2]\n@@SCHED\nnot json\n'
                               '@@SCHED\n{"name": "clean", "agent": "claude", "folder": "~/thesis"}\n')
    assert [st.schedule.name for st in got] == ["clean"]
    err = capsys.readouterr().err
    assert "isn't a JSON object" in err and "isn't valid JSON" in err


@pytest.mark.parametrize("settings, guard", [("[]", ""), ('{"permissions": ["Bash(ls:*)"]}', "[]"),
                                             ('{"permissions": {"allow": [1]}}', "")])
def test_settings_that_arent_what_claude_writes_dont_fail_the_page(settings, guard):
    p = permissions.parse(settings, guard)
    assert p.allowed  # the suggested list: never set up by HPC Hub


def test_settings_that_arent_json_are_said(capsys):
    permissions.parse('{"permissions": {,}}', "{oops")
    err = capsys.readouterr().err
    assert "settings.json on the cluster isn't valid JSON" in err and "guard.json on the cluster isn't valid" in err


def test_the_chat_listing_scripts_own_net_is_logged():
    ssh = Said(done(0, "[]\n", "hpc-hub chats: PermissionError: [Errno 13] Permission denied: '/home/jdoe/.claude'\n"))
    assert chats.list_chats(ssh) == []
    assert ssh.lines == ["Chats: listing claude's chats failed: PermissionError: [Errno 13] Permission denied: "
                         "'/home/jdoe/.claude'"]


def test_the_listing_script_writes_what_list_chats_looks_for():
    assert 'sys.stderr.write("hpc-hub chats: %s: %s\\n"' in chats.SCRIPT


def test_a_chat_list_that_isnt_json_is_said(capsys):
    assert chats.parse('[{"id": "c1", "title": "my th') == []
    err = capsys.readouterr().err
    assert "chat list wasn't JSON" in err and "my th" not in err  # titles are yours: never in the log


def test_the_launch_note_that_fails_is_said():
    ssh = Said(done(1, "", "mkdir: cannot create directory '/home/jdoe/.hpc-hub': Disk quota exceeded\n"))
    notes.prepare(ssh)
    assert ssh.lines == ["Agents: putting the launch note and hpchub-size on the cluster failed (exit code 1): "
                         "mkdir: cannot create directory '/home/jdoe/.hpc-hub': Disk quota exceeded"]
    ssh = Said(subprocess.TimeoutExpired("python3", 60))
    notes.prepare(ssh)  # the agent starts without it
    assert ssh.lines[0].startswith("Agents: the launch note and hpchub-size couldn't be put on the cluster: Timeout")


def test_remote_lock_state_that_cant_be_read_is_said():
    ssh = Said(done(255, "", "Connection to login.example.edu closed.\n"))
    assert lock_remote.status(ssh) == {}
    assert ssh.lines == ["remote-lock: its state couldn't be read (exit code 255): Connection to login.example.edu "
                         "closed."]
    ssh = Said(done(0, "", ""))  # not installed: nothing to say
    assert lock_remote.status(ssh) == {} and ssh.lines == []


def test_qrencode_that_hangs_gives_no_code_and_never_logs_the_secret(monkeypatch, capsys):
    secret = "otpauth://totp/remote-lock:jdoe?secret=ABCDEFGHIJKLMNOP"

    def hang(argv, **kw):
        assert kw.get("timeout")
        raise subprocess.TimeoutExpired(argv, kw["timeout"])
    monkeypatch.setattr(qr.shutil, "which", lambda name: "/usr/bin/qrencode")
    monkeypatch.setattr(qr.subprocess, "run", hang)
    assert qr.qr_png(secret) == ""
    err = capsys.readouterr().err
    assert "qrencode didn't run: TimeoutExpired" in err and "ABCDEFGHIJKLMNOP" not in err


def test_qrencode_that_fails_is_said(monkeypatch, capsys):
    monkeypatch.setattr(qr.shutil, "which", lambda name: "/usr/bin/qrencode")
    monkeypatch.setattr(qr.subprocess, "run", lambda argv, **kw: subprocess.CompletedProcess(
        argv, 1, b"", b"Failed to encode the input data: Numerical result out of range\n"))
    assert qr.qr_png("otpauth://x") == ""
    assert "qrencode failed (exit code 1): Failed to encode" in capsys.readouterr().err


def test_skills_with_no_home_folder_answer_go_nowhere_near_the_top():
    """No answer to echo $HOME made the folder /.claude/skills."""
    ssh = Said(done(255, "", "Connection closed\n"))
    with pytest.raises(ValueError, match="~/.claude/skills"):
        skills.install_local(ssh, [skills.Skill("/tmp/pdf", "pdf", "")], ["claude"])
    assert len(ssh.ran) == 1  # nothing was made or removed
    assert ssh.lines == ["Skills: the cluster didn't say where your home folder is"]


def test_skills_that_cant_be_looked_for_are_said():
    ssh = Said(done(255, "", "Connection closed\n"), done(0, "", ""), done(0, "", ""), done(0, "", ""))
    assert skills.installed(ssh) == []
    assert ssh.lines == ["Skills: looking for skills failed (exit code 255): Connection closed"]
