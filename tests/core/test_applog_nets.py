"""The backend's safety nets (core/applog.py): an error nobody catches, in any thread, a finalizer or an asyncio
loop, leaves a line in hpc-hub.log. 2026-12-06: a background thread that died left no dated trace, and a friend's
lost connections couldn't be looked into. Each test runs in a process of its own, as start() replaces that
process's stderr and hooks."""

import os
import re
import subprocess
import sys

from hpc_hub.core import applog


def _run(code: str, cache) -> subprocess.CompletedProcess:
    env = {**os.environ, "XDG_CACHE_HOME": str(cache), "APPDATA": str(cache)}
    code = "from hpc_hub.core import applog\napplog.start('1')\n" + code
    return subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=60, env=env)


def _log(cache) -> str:
    found = list(cache.rglob(applog.NAME))
    assert len(found) == 1, found
    return found[0].read_text(encoding="utf-8")


STAMP = r"\d{4}-\d\d-\d\d \d\d:\d\d:\d\d "  # a dated line of HPC Hub's own, not Python's bare default


def test_a_thread_that_dies_says_so_with_its_name(tmp_path):
    res = _run("import threading\n"
               "def boom(): raise RuntimeError('the reconnect broke')\n"
               "t = threading.Thread(target=boom, name='reconnect-ab12'); t.start(); t.join()\n"
               "print('still here')", tmp_path)
    assert res.returncode == 0 and "still here" in res.stdout
    text = _log(tmp_path)
    assert re.search(STAMP + r"A background thread \(reconnect-ab12\) died", text)
    assert "RuntimeError: the reconnect broke" in text and "Traceback" in text


def test_a_thread_ending_itself_with_systemexit_is_not_an_error(tmp_path):
    _run("import sys, threading\nt = threading.Thread(target=sys.exit, name='quits'); t.start(); t.join()", tmp_path)
    assert "quits" not in _log(tmp_path)


def test_the_main_threads_last_error_is_logged(tmp_path):
    res = _run("raise ValueError('the server loop broke')", tmp_path)
    assert res.returncode != 0
    text = _log(tmp_path)
    assert "stops on an error it didn't catch" in text and "ValueError: the server loop broke" in text


def test_an_error_in_a_finalizer_is_logged(tmp_path):
    _run("class Holder:\n"
         "    def __del__(self): raise OSError('could not close n0042')\n"
         "h = Holder(); del h", tmp_path)
    text = _log(tmp_path)
    assert re.search(STAMP + r".*Holder", text)
    assert "OSError: could not close n0042" in text


def test_a_task_exception_never_retrieved_is_logged(tmp_path):
    _run("import asyncio, gc\n"
         "async def probe(): raise ConnectionError('login.example.edu went away')\n"
         "loop = applog.watch_loop(asyncio.new_event_loop())\n"
         "task = loop.create_task(probe()); loop.run_until_complete(asyncio.sleep(0.05))\n"
         "del task; gc.collect()\n"
         "loop.call_soon(lambda: 1 / 0); loop.run_until_complete(asyncio.sleep(0.05)); loop.close()", tmp_path)
    text = _log(tmp_path)
    assert re.search(STAMP + r"asyncio: Task exception was never retrieved \(probe\)", text)
    assert "ConnectionError: login.example.edu went away" in text
    assert re.search(STAMP + r"asyncio: .*\n(.*\n)*ZeroDivisionError", text)  # a callback that raised


def test_no_log_file_and_the_nets_still_do_not_crash(tmp_path):
    """2026-12-06: a cache folder that can't be made (a file where it goes) made start() raise, so the backend
    never started. Now start() answers None, says why on stderr, and the nets still work, on stderr only."""
    blocker = tmp_path / "cache"
    blocker.write_text("not a folder", encoding="utf-8")
    res = _run("assert applog.path is not None\n"
               "import threading, asyncio\n"
               "t = threading.Thread(target=lambda: 1 / 0, name='worker-x'); t.start(); t.join()\n"
               "class H:\n    def __del__(self): raise OSError('fin')\n"
               "h = H(); del h\n"
               "loop = applog.watch_loop(asyncio.new_event_loop())\n"
               "loop.call_soon(lambda: 1 / 0); loop.run_until_complete(asyncio.sleep(0.05)); loop.close()\n"
               "print('ran on')", blocker)
    assert res.returncode == 0, res.stderr
    assert "ran on" in res.stdout
    assert "log file can't be written" in res.stderr
    assert "worker-x" in res.stderr and "OSError: fin" in res.stderr and "asyncio:" in res.stderr


def test_start_with_no_log_folder_answers_none(tmp_path):
    blocker = tmp_path / "cache"
    blocker.write_text("not a folder", encoding="utf-8")
    res = _run("print(applog.start('2'))", blocker)  # the second call: still None, no raise
    assert res.returncode == 0 and res.stdout.strip() == "None", res.stderr


def test_the_nets_survive_a_closed_log_file(tmp_path):
    res = _run("import threading\napplog._file.close()\n"
               "t = threading.Thread(target=lambda: 1 / 0, name='late'); t.start(); t.join()\nprint('ran on')",
               tmp_path)
    assert res.returncode == 0 and "ran on" in res.stdout
    assert "late" in res.stderr
