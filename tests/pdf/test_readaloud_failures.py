"""Read aloud runs programs that may be missing or broken (the voice's own Python, venv, pip, the edge-tts worker,
the dictionary online): each failure says why in HPC Hub's log, and the reason reaches you (2026-12-06)."""

import json
import subprocess
import sys
import urllib.error

import pytest

from hpc_hub.pdf.readaloud import dictionary, env, narration, words


def _run_like(rc: int = 0, stdout: str = "", stderr: str = "", raises: Exception | None = None):
    """subprocess.run as it behaves, check=True included, for a program that answers this."""
    calls = []

    def run(argv, **kw):
        calls.append(argv)
        if raises:
            raise raises
        if kw.get("check") and rc:
            raise subprocess.CalledProcessError(rc, argv, stdout, stderr)
        return subprocess.CompletedProcess(argv, rc, stdout, stderr)
    run.calls = calls
    return run


def test_a_venv_that_fails_says_why(monkeypatch, capsys):
    """Debian without python3-venv, Windows' Store stand-in for python, macOS' python3 asking for developer tools:
    the reason was lost in "returned non-zero exit status 1"."""
    monkeypatch.setattr(env, "_system_python", lambda: ["python3"])
    said = "Error: ensurepip is not available\nOn Debian/Ubuntu systems, install the python3-venv package."
    monkeypatch.setattr(env.subprocess, "run", _run_like(1, stderr=said))
    with pytest.raises(RuntimeError, match="install the python3-venv package"):
        env.install()
    log = capsys.readouterr().err
    assert "making its Python environment failed (exit code 1)" in log and "ensurepip is not available" in log


def test_pip_that_fails_without_a_word_gives_its_exit_code(monkeypatch, capsys):
    monkeypatch.setattr(env, "_system_python", lambda: ["python3"])
    runs = iter([subprocess.CompletedProcess([], 0, "", ""), subprocess.CompletedProcess([], 2, "", "")])
    monkeypatch.setattr(env.subprocess, "run", lambda argv, **kw: next(runs))
    with pytest.raises(RuntimeError, match="exit code 2"):
        env.install()
    assert "installing edge-tts and PyMuPDF failed (exit code 2)" in capsys.readouterr().err


def test_a_setup_that_hangs_is_stopped_and_said(monkeypatch, capsys):
    monkeypatch.setattr(env, "_system_python", lambda: ["python3"])
    monkeypatch.setattr(env.subprocess, "run", _run_like(raises=subprocess.TimeoutExpired(["python3"], 300)))
    with pytest.raises(RuntimeError, match="took too long"):
        env.install()
    assert "took over 300 s" in capsys.readouterr().err


def test_a_missing_python_stays_file_not_found(monkeypatch, capsys):
    """readaloud's _trouble says "can't run on this device" for it, as before."""
    monkeypatch.setattr(env, "_system_python", lambda: ["python3"])
    monkeypatch.setattr(env.subprocess, "run", _run_like(raises=FileNotFoundError(2, "No such file", "python3")))
    with pytest.raises(FileNotFoundError):
        env.install()
    assert "python3 is missing" in capsys.readouterr().err


def test_words_that_cannot_be_read_say_why_in_the_log(monkeypatch, capsys):
    monkeypatch.setattr(words.subprocess, "run", _run_like(1, stderr="Traceback ...\nFileDataError: broken document"))
    with pytest.raises(ValueError, match="Could not read the words"):
        words.extract(b"%PDF-1.4 not really", sys.executable)
    assert "exit code 1): FileDataError: broken document" in capsys.readouterr().err


def test_words_with_no_voice_python_say_why_in_the_log(monkeypatch, capsys):
    monkeypatch.setattr(words.subprocess, "run", _run_like(raises=FileNotFoundError(2, "No such file")))
    with pytest.raises(ValueError):
        words.extract(b"%PDF-1.4", sys.executable)
    assert "FileNotFoundError" in capsys.readouterr().err


def test_a_damaged_saved_recording_is_made_again(monkeypatch, tmp_path, capsys):
    """It failed that PDF with "Expecting value" every time."""
    monkeypatch.setenv("XDG_CACHE_HOME", str(tmp_path))
    pdf, voice = b"%PDF-1.4 a paper", narration.VOICES[0][0]
    meta = narration.cache_dir() / narration._key(pdf, voice) / "narration.json"
    meta.parent.mkdir(parents=True)
    meta.write_text('{"duration": 3.5, "wor')  # the disk filled up while it was written
    assert narration.cached(pdf, voice) is None
    assert "a saved recording can't be read" in capsys.readouterr().err


def _worker(tmp_path, monkeypatch, body: str):
    script = tmp_path / "worker.py"
    script.write_text(body)
    monkeypatch.setattr(narration, "WORKER", script)
    monkeypatch.setattr(narration.env, "clean", lambda: dict(__import__("os").environ))
    store = tmp_path / "store"
    store.mkdir()
    return store


def test_a_worker_that_writes_something_else_is_stopped_and_cleaned_up(monkeypatch, tmp_path, capsys):
    """It raised Python's own ValueError, and the worker ran on with its folder left behind."""
    store = _worker(tmp_path, monkeypatch, "import sys, time\nsys.stdin.read()\n"
                    "print('edge-tts says hello', flush=True)\n"
                    "time.sleep(60)\n")
    started = []
    real = subprocess.Popen

    def popen(*a, **kw):
        started.append(real(*a, **kw))
        return started[-1]
    monkeypatch.setattr(narration.subprocess, "Popen", popen)
    with pytest.raises(RuntimeError):
        narration._record(sys.executable, "v", ["one"], ["k1"], store, lambda text: None)
    assert started[0].poll() is not None  # the worker was stopped
    assert not list(store.glob("incoming-*"))
    assert "the voice worker failed: JSONDecodeError" in capsys.readouterr().err


def test_a_worker_that_dies_at_once_says_its_last_words(monkeypatch, tmp_path, capsys):
    """A damaged voice environment: edge_tts won't import. Its words were lost (a broken pipe, or "failed")."""
    store = _worker(tmp_path, monkeypatch, "import sys\nsys.stderr.write(\"ModuleNotFoundError: No module named "
                    "'edge_tts'\\n\")\nsys.exit(1)\n")
    with pytest.raises(RuntimeError, match="No module named 'edge_tts'"):
        narration._record(sys.executable, "v", ["one " * 20000], ["k1"], store, lambda text: None)
    assert not list(store.glob("incoming-*"))
    assert "No module named 'edge_tts'" in capsys.readouterr().err


def test_a_worker_error_is_logged(monkeypatch, tmp_path, capsys):
    store = _worker(tmp_path, monkeypatch, "import json, sys, time\nsys.stdin.read()\n"
                    "print(json.dumps({'i': 0, 'error': '403 Forbidden'}), flush=True)\ntime.sleep(60)\n")
    with pytest.raises(RuntimeError, match="403 Forbidden"):
        narration._record(sys.executable, "v", ["one"], ["k1"], store, lambda text: None)
    assert "text to speech failed: 403 Forbidden" in capsys.readouterr().err


def test_a_missing_voice_python_stays_file_not_found(monkeypatch, tmp_path, capsys):
    store = tmp_path / "store"
    store.mkdir()
    with pytest.raises(FileNotFoundError):
        narration._record(tmp_path / "no-python", "v", ["one"], ["k1"], store, lambda text: None)
    assert not list(store.glob("incoming-*"))
    assert "the voice's Python couldn't start" in capsys.readouterr().err


def test_a_damaged_dictionary_entry_is_looked_up_again(monkeypatch, tmp_path, capsys):
    """A cut-off cache file failed that word with "Expecting value" every time."""
    monkeypatch.setenv("XDG_CACHE_HOME", str(tmp_path))
    f = dictionary._cache("triangle")
    f.parent.mkdir(parents=True)
    f.write_text('{"word": "triangle", "mea')
    payload = [{"word": "triangle", "meanings": [{"partOfSpeech": "noun",
                                                  "definitions": [{"definition": "A shape with three sides."}]}]}]
    monkeypatch.setattr(dictionary, "_get", lambda url, tries=3: payload)
    e = dictionary.lookup("triangle")
    assert e.meanings[0][1][0].definition == "A shape with three sides."
    assert "saved entry of a word can't be read" in capsys.readouterr().err
    assert json.loads(f.read_text())["word"] == "triangle"  # saved again, whole


def test_a_dictionary_out_of_reach_says_why_in_the_log(monkeypatch, capsys):
    def urlopen(req, timeout):
        raise urllib.error.URLError("[Errno -3] Temporary failure in name resolution")
    monkeypatch.setattr(dictionary.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(dictionary.time, "sleep", lambda s: None)
    with pytest.raises(ConnectionError):
        dictionary._get(dictionary.FREE_DICT + "triangle")
    log = capsys.readouterr().err
    assert "couldn't be reached after 3 tries" in log and "name resolution" in log
