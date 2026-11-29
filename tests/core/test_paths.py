import pytest

from hpc_hub.core import paths


def test_runtime_dir_must_be_yours(tmp_path, monkeypatch):
    monkeypatch.setenv("XDG_RUNTIME_DIR", str(tmp_path / "run"))
    (tmp_path / "run").mkdir()
    assert paths.runtime_dir() == tmp_path / "run" / "hpc-hub"
    (tmp_path / "run" / "hpc-hub").rmdir()
    (tmp_path / "elsewhere").mkdir()
    (tmp_path / "run" / "hpc-hub").symlink_to(tmp_path / "elsewhere")  # someone else's trick
    with pytest.raises(RuntimeError):
        paths.runtime_dir()


def test_tests_never_reach_the_real_keyring():
    from hpc_hub.core import credentials
    for fn in (credentials._store, credentials._lookup, credentials._clear):
        assert fn.__module__ != "hpc_hub.core.credentials"  # the conftest stand-in, not the real vault
    credentials.save("zz-test", credentials.SSH, credentials.Login("jdoe", "pw"))
    assert credentials.load("zz-test", credentials.SSH) == credentials.Login("jdoe", "pw")


needs_posix = pytest.mark.skipif(paths.WINDOWS, reason="Windows keeps %LOCALAPPDATA% private by itself")


@needs_posix
def test_the_sign_in_windows_cookies_are_yours_alone(tmp_path, monkeypatch):
    """Linux: WebKit made the app window's data, with the sign-in window's cookies (Duo's remember-me among
    them), readable by everyone (0755)."""
    monkeypatch.setattr(paths.sys, "platform", "linux")
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path))
    data = tmp_path / paths.WINDOW_ID
    (data / "sign-in").mkdir(parents=True)
    for folder in (data, data / "sign-in"):
        folder.chmod(0o755)
    (data / "sign-in" / "cookies").write_text("")
    paths.private_window_data()
    assert (data.stat().st_mode & 0o777, (data / "sign-in").stat().st_mode & 0o777) == (0o700, 0o700)
    assert (data / "sign-in" / "cookies").exists(), "nothing in it is removed: the sign-in stays remembered"


@needs_posix
def test_a_first_sign_in_finds_its_folder_private_already(tmp_path, monkeypatch):
    monkeypatch.setattr(paths.sys, "platform", "linux")
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path / "share"))
    paths.private_window_data()
    assert (tmp_path / "share" / paths.WINDOW_ID / "sign-in").stat().st_mode & 0o777 == 0o700


def test_macos_leaves_its_webkit_store_alone(tmp_path, monkeypatch):
    monkeypatch.setattr(paths.sys, "platform", "darwin")
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path))
    paths.private_window_data()
    assert not (tmp_path / paths.WINDOW_ID).exists()
