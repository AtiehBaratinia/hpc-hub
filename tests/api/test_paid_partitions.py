from hpc_hub.api.methods import slurm_limits
from hpc_hub.core import config

YALE = next(c for c in config.default_clusters() if c.id == "yale")
WULVER = next(c for c in config.default_clusters() if c.id == "wulver")
BILLING = {"weights": {"cpu": 1.0}, "max": "", "factor": 1.0}


def test_yale_bills_only_its_priority_partitions():
    assert YALE.paid("priority_gpu") and not YALE.paid("day") and not YALE.paid("gpu")
    assert slurm_limits._billing(YALE, BILLING, "day") == {**BILLING, "factor": 0, "free": "partition", "per_su": 1}
    assert slurm_limits._billing(YALE, BILLING, "priority") == {**BILLING, "per_su": 1}


def test_elsewhere_every_partition_is_billed():
    assert WULVER.paid("general") and slurm_limits._billing(WULVER, BILLING, "gpu") == {**BILLING, "per_su": 1}
    assert slurm_limits._billing(YALE, None, "day") is None


def test_expanse_says_how_many_billing_units_make_an_su():
    sdsc = next(c for c in config.default_clusters() if c.id == "sdsc")
    assert slurm_limits._billing(sdsc, BILLING, "shared")["per_su"] == 3600


def test_the_limits_tab_gets_what_was_read_last_at_once(monkeypatch, tmp_path):
    """2026-12-03, the owner: "knowing limit is very slow". saved=True answers from this computer, without the
    cluster; nothing read yet: known is false. The job counts come along."""
    from types import SimpleNamespace

    from hpc_hub.compute import limits
    monkeypatch.setattr(limits, "log_dir", lambda: tmp_path)
    session = SimpleNamespace(cfg=YALE)
    monkeypatch.setattr(slurm_limits, "hub", lambda: SimpleNamespace(
        session=lambda c: session, connected=lambda c: (_ for _ in ()).throw(AssertionError("asked the cluster"))))
    assert slurm_limits.guide_for("yale", saved=True) == {**slurm_limits.NONE, "saved": True}
    got = limits.parse("day*|1-00:00:00|36|180000\n@ASSOC\nab12|normal|normal\n@QOSJOBS\nnormal|32|64\n")
    (tmp_path / f"limits-{YALE.id}.json").write_text(__import__("json").dumps(__import__("dataclasses").asdict(got)))
    answer = slurm_limits.guide_for("yale", saved=True)
    assert answer["known"] and answer["saved"] and answer["queues"][0]["name"] == "day"
    assert answer["qos"][0]["running"] == 32 and answer["qos"][0]["submitted"] == 64
