import sys

import pytest

from hpc_hub.compute.usage import storage


def test_storage():
    text = ("@QUOTA\nUsage for account: mygroup\n   SLURM Service Units: 1 CPU Hours (of 2 CPU Hour quota)\n"
            "   PROJECT Storage: 1463 GB (of 2048 GB quota)\n     User me Usage: 31 GB (No quota)\n"
            "   SCRATCH Storage: 7574 GB (of 10240 GB quota) \n     User me Usage: 7502 GB (No quota)\n"
            "HOME Storage me Usage: 46 GB (of 50 GB quota)\n"
            "@USERS\nyou|sata1-project_mygroup|2097152\nme|nvme1-scratch_mygroup|1048576\nzero|sata1-project_mygroup|0\n")
    rows, raw = storage.parse_storage(text)
    assert [(r.label, r.used, r.quota, r.mine) for r in rows] == [
        ("mygroup project", 1463, 2048, 31), ("mygroup scratch", 7574, 10240, 7502), ("Home", 46, 50, 46)]
    assert rows[0].people == {"you": 2.0} and rows[1].people == {"me": 1.0} and raw == ""
    assert storage.parse_storage("@QUOTA\nFilesystem Size\n/home 1G\n@USERS\n") == ([], "Filesystem Size\n/home 1G")


def test_yale_getquota():
    text = ("@QUOTA\nUsage Details for pi_abc group (oldest data as of Oct 24 2026 00:00)\n"
            "Fileset       User         Usage (GiB)      File Count\n"
            "project       jdoe               1371         152,083\n"
            "scratch       jdoe               2735          42,404\n"
            "Quota Summary for pi_abc group (oldest data as of Oct 24 2026 00:00)\n"
            "Fileset       Type   Usage (GiB)   Quota (GiB)     File Count     File Limit   Backup   Purged\n"
            "project       GRP           3126          4096      4,676,026      5,000,000   Yes      No\n"
            "scratch       GRP           7831         10240      5,150,632     15,000,000   No       30 days\n"
            "Notice: project storage usage is at 76% of its quota limit.\n"
            "home          USR             10           125         41,222        500,000   Yes      No\n@USERS\n")
    rows, raw = storage.parse_storage(text)
    assert [(r.label, r.used, r.quota, r.mine) for r in rows] == [
        ("pi_abc project", 3126, 4096, 1371), ("pi_abc scratch", 7831, 10240, 2735), ("Home", 10, 125, 10)]
    assert raw == ""


def test_expanse_lustre_storage():
    text = ("@QUOTA\nUsage for account: abc123\n   PROJECTS + SCRATCH Storage: 336 GB (of 51200 GB quota)\n"
            "     User jdoe Usage: 120 GB\n@USERS\n")
    rows, raw = storage.parse_storage(text)
    assert [(r.label, r.used, r.quota, r.mine) for r in rows] == [("abc123 projects + scratch", 336, 51200, 120)]
    assert raw == ""


def test_script_is_valid_bash():
    import subprocess
    assert subprocess.run(["bash", "-n", "-c", storage.STORAGE]).returncode == 0


# 2026-11-30 report: in two accounts, the people of one account's project showed under the other's project too
TWO = ("@QUOTA\nUsage for account: groupa\n   PROJECT Storage: 1774 GB (of 2048 GB quota)\n"
       "   SCRATCH Storage: 4557 GB (of 10240 GB quota)\n"
       "Usage for account: groupb\n   PROJECT Storage: 1274 GB (of 2048 GB quota)\n"
       "     User jdoe Usage: 24 GB (No quota)\n   SCRATCH Storage: 439 GB (of 10240 GB quota)\n"
       "HOME Storage jdoe Usage: 34 GB (of 50 GB quota)\n@USERS\n"
       "ab12|sata1-project_groupa|671088640\njdoe|sata1-project_groupa|32924467\n"
       "cd34|sata1-project_groupb|714383769\njdoe|sata1-project_groupb|25480396\n"
       "ef56|nvme1-scratch_groupb|1048576\n")


def test_each_accounts_people_stay_in_its_own_rows():
    rows, _ = storage.parse_storage(TWO)
    by = {r.label: r for r in rows}
    assert set(by["groupa project"].people) == {"ab12", "jdoe"}
    assert set(by["groupb project"].people) == {"cd34", "jdoe"}
    assert round(by["groupb project"].people["jdoe"], 1) == 24.3
    assert round(by["groupa project"].people["jdoe"], 1) == 31.4
    assert by["groupb scratch"].people == {"ef56": 1.0} and by["groupa scratch"].people == {}
    for r in rows:  # nobody's share is more than the whole
        assert sum(r.people.values()) <= r.used + 1


@pytest.mark.skipif(sys.platform == "win32", reason="the script runs on the cluster's Linux")
def test_the_script_lists_the_people_of_every_account_it_shows(tmp_path):
    import os
    import subprocess
    tool = tmp_path / "quota_info.sh"
    tool.write_text("#!/bin/sh\nprintf 'Usage for account: groupa\\n   PROJECT Storage: 1 GB (of 2 GB quota)\\n"
                    "Usage for account: groupb\\n   PROJECT Storage: 1 GB (of 2 GB quota)\\n'\n")
    tool.chmod(0o755)
    quotas = tmp_path / "quotas"
    quotas.write_text("Name fileset type KB\nroot root USR 1\nab12 sata1-project_groupa USR 2048\n"
                      "cd34 sata1-project_groupb USR 4096\nzz99 sata1-project_othergroupb USR 8192\n"
                      "gg11 sata1-project_groupa GRP 9\n")
    script = storage.STORAGE.replace("/apps/site/bin/quota_info.sh", str(tool)) \
        .replace("/mmfs1/apps/utils/custom/.mmfs1_quotas", str(quotas))
    out = subprocess.run(["bash", "-c", script, "bash", "groupa"], capture_output=True, text=True,
                         env={**os.environ, "HOME": str(tmp_path)}).stdout
    users = out.split("@USERS\n", 1)[1].split()
    assert users == ["ab12|sata1-project_groupa|2048", "cd34|sata1-project_groupb|4096"]  # not othergroupb, not GRP
