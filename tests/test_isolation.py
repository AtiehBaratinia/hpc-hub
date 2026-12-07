"""No test reaches the person's real settings, caches or data (tests/conftest.py points them at a folder of the test
run's own before hpc_hub loads). 2026-12-02: a test saved over the owner's ~/.config/hpc-hub/clusters.toml."""

import os
from pathlib import Path

from hpc_hub.core import config, paths


def test_settings_and_logs_are_in_the_test_runs_own_folder():
    real = [Path.home() / ".config" / "hpc-hub", Path.home() / ".cache" / "hpc-hub", Path.home() / ".local"]
    for path in (config.CONFIG_FILE, config.APP_FILE, config.CONFIG_DIR, paths.log_dir()):
        assert not any(r == path or r in path.parents for r in real), path
    assert "hpchub-tests-" in str(config.CONFIG_FILE)  # set before hpc_hub loaded (conftest.py)


def test_the_runtime_folder_is_the_test_runs_own():
    """2026-12-06: a test deleted the real vpn-wulver.json there, and the running HPC Hub lost its VPN (it signed in
    to a second one, and the first stayed up). The VPN's note, SSH sockets and the app's lock live there."""
    assert "hpchub-tests-" in str(paths.runtime_dir())
    if hasattr(os, "getuid"):
        assert not str(paths.runtime_dir()).startswith(f"/run/user/{os.getuid()}/")
        assert not str(paths.runtime_dir()).startswith(f"/tmp/hpc-hub-{os.getuid()}/")
