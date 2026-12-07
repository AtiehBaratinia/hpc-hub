"""Projects failures leave a trace and take nothing down (2026-12-06)."""

from hpc_hub.projects import papers, store


def test_papers_that_cant_be_kept_still_come(monkeypatch, tmp_path, capsys):
    """It raised, and latex.scan failed though the papers had been found."""
    monkeypatch.setattr(papers, "_papers_file", lambda cluster: tmp_path / "a-file" / "papers-wulver.json")
    (tmp_path / "a-file").write_text("")
    papers.save_papers("wulver", [])
    assert "the papers found on wulver couldn't be kept" in capsys.readouterr().err


def test_a_damaged_removed_list_is_said(tmp_path, capsys):
    f = tmp_path / "removed.json"
    assert store.load_removed(f) == {}  # none yet: nothing to say
    assert capsys.readouterr().err == ""
    f.write_text("{oops")
    assert store.load_removed(f) == {}
    assert "list of removed projects can't be read" in capsys.readouterr().err
