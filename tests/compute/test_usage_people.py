from hpc_hub.compute.usage import people


def test_group():
    text = ("@QOS\nlow|0.000000\nstandard|1.000000\n@JOBS\nme|standard|100.0\nme|low|40.0\nyou|low|5.0\n"
            "@NAMES\nme|Me Myself\nyou|You\nidle|Idle One\n")
    got = people.parse_group(text)
    assert [(p.user, p.name, p.charged, p.hours) for p in got] == [
        ("me", "Me Myself", 100.0, 140.0), ("you", "You", 0.0, 5.0), ("idle", "Idle One", 0.0, 0.0)]


def test_script_is_valid_bash():
    import subprocess
    assert subprocess.run(["bash", "-n", "-c", people.GROUP]).returncode == 0


def test_expanse_charges_in_su():
    got = people.parse_group("@QOS\nnormal|1.000000\n@JOBS\njdoe|normal|7200.0\n@NAMES\n", per_su=3600)
    assert (got[0].charged, got[0].hours) == (2, 2)


def test_usage_scripts_go_through_a_kept_shell(monkeypatch):
    """A new ssh session for each script added 0.5 to 0.9 s on Wulver; the kept shell skips that."""
    import subprocess

    from hpc_hub.compute.usage import storage, weekly

    asked = []

    class Ssh:
        def read(self, command, timeout=60, fast=None):
            asked.append((timeout, fast))
            return subprocess.CompletedProcess(command, 0, "", "")

    people.group_usage(Ssh(), "mygroup", 30)
    storage.storage(Ssh(), "mygroup")
    monkeypatch.setattr(weekly, "_weekly_cache", {})
    weekly.weekly(Ssh(), "wulver", ["mygroup"], fresh=True)
    assert asked == [(120, True)] * 3  # sacct may still take long: the same time allowed
