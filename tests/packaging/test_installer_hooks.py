"""The Windows installer's hook (app/src-tauri/windows/hooks.nsh): HPC Hub's programs still running from the install
folder are stopped before files are copied (2026-11-23: "Error opening file for writing: ...hpc-hub-backend.exe",
and Ignore left the old backend in place). Tried on Windows 11 with a folder named O'Hub test: the copy in it was
stopped and replaced, one in another folder kept running."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TAURI = ROOT / "app" / "src-tauri"


def hook() -> str:
    conf = json.loads((TAURI / "tauri.conf.json").read_text(encoding="utf-8"))
    path = TAURI / conf["bundle"]["windows"]["nsis"]["installerHooks"]
    return path.read_text(encoding="utf-8")


def macro(name: str) -> str:
    text = hook()
    start = text.index(f"!macro {name}")
    return text[start:text.index("!macroend", start)]


def test_the_installer_runs_the_hook_before_copying():
    text = macro("NSIS_HOOK_PREINSTALL")
    assert text.count("Push $0") == 1 and text.count("Pop $0") == 2  # nsExec's answer, then $0 as it was


def test_it_stops_the_backend_and_openconnect_from_the_install_folder_only():
    text = macro("NSIS_HOOK_PREINSTALL")
    assert "'hpc-hub-backend.exe', 'openconnect.exe', 'hpc-hub-vpn-tunnel.exe'" in text
    assert "ExecutablePath.StartsWith($$d, [StringComparison]::OrdinalIgnoreCase)" in text
    assert "Stop-Process -Id $$x.ProcessId -Force" in text and "Wait-Process" in text
    # a 32-bit installer can't read a 64-bit process's path with Get-Process: Win32_Process gives it
    assert "Get-CimInstance Win32_Process" in text and "Get-Process" not in text


def test_the_folder_goes_through_the_environment_never_the_command():
    text = macro("NSIS_HOOK_PREINSTALL")
    assert 'SetEnvironmentVariable(t "HPCHUB_INSTDIR", t "$INSTDIR")' in text
    command = text[text.index("nsExec::Exec"):]
    command = command[:command.index("\n")]
    assert "$INSTDIR" not in command and "$$env:HPCHUB_INSTDIR" in command


def test_after_installing_windows_refreshes_its_icon_cache():
    # 2026-12-01: the old icon stayed on the shortcuts and the taskbar pin after the new logo came
    text = macro("NSIS_HOOK_POSTINSTALL")
    assert "shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)" in text  # SHCNE_ASSOCCHANGED
    assert '"$SYSDIR\\ie4uinit.exe" -show' in text
    assert text.count("Push $0") == 1 and text.count("Pop $0") == 2


def test_every_program_hpc_hub_leaves_running_is_stopped_before_an_update():
    """2026-12-03, Windows 11: the installer couldn't write ...\\vpn\\hpc-hub-vpn-tunnel.exe (HPC Hub's own VPN keeps
    running when HPC Hub closes), and the half-done update left the old backend: "No method workspace.read". The
    names come from the code that starts them, so a new one can't be missed."""
    from hpc_hub.connect import vpn_local
    text = macro("NSIS_HOOK_PREINSTALL")
    for name in ("hpc-hub-backend.exe", "openconnect.exe", "hpc-hub-vpn-tunnel.exe"):
        assert f"'{name}'" in text, name
    assert vpn_local.TUNNEL in ("hpc-hub-vpn-tunnel", "hpc-hub-vpn-tunnel.exe")  # the name it runs as
