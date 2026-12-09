"""Who starts which job first when the same jobs go to several clusters (multirun/plan.py)."""

import pytest

from hpc_hub.multirun import plan
from hpc_hub.multirun.plan import make_plan


def jobs(n: int, mem: str = "64G", cores: int = 8) -> list[dict]:
    return [{"name": f"g{i:02d}", "script": "run.slurm", "args": f"--gene {i}", "mem": mem, "cores": cores,
             "time": "12:00:00"} for i in range(n)]


def clusters(*ids: str) -> list[dict]:
    return [{"id": cid, "name": cid.capitalize(), "rank": rank, "agent": "claude"} for rank, cid in enumerate(ids, 1)]


BIG = {"max_node_mem_gb": 1024, "max_node_cores": 128, "max_waiting_jobs": None, "scrontab": None}


def by_id(p: dict) -> dict:
    return {c["id"]: c for c in p["clusters"]}


def test_each_cluster_starts_at_its_own_slice_and_goes_around():
    p = make_plan(jobs(6), clusters("wulver", "expanse", "bouchet"), {c: BIG for c in ("wulver", "expanse",
                                                                                   "bouchet")})
    c = by_id(p)
    assert c["wulver"]["order"] == ["g00", "g01", "g02", "g03", "g04", "g05"]
    assert c["expanse"]["order"] == ["g02", "g03", "g04", "g05", "g00", "g01"]
    assert c["bouchet"]["order"] == ["g04", "g05", "g00", "g01", "g02", "g03"]
    assert all(x["eligible"] and x["why"] == "" for x in p["clusters"])
    assert not [ch for ch in p["checks"] if not ch["ok"]]


@pytest.mark.parametrize("j,n,starts", [
    (5, 2, [0, 2]),  # floor(1*5/2) = 2
    (7, 3, [0, 2, 4]),  # 7/3 = 2.33, 4.67
    (2, 3, [0, 0, 1]),  # fewer jobs than clusters: two start at the same job, the rank decides a tie
    (1, 3, [0, 0, 0]),
    (10, 4, [0, 2, 5, 7]),
])
def test_start_is_floor_of_i_times_j_over_n(j, n, starts):
    ids = [f"c{i}" for i in range(n)]
    p = make_plan(jobs(j), clusters(*ids), {})
    names = [x["name"] for x in jobs(j)]
    for i, cid in enumerate(ids):
        order = by_id(p)[cid]["order"]
        assert order[0] == names[starts[i]]
        assert sorted(order) == sorted(names) and len(order) == j  # every job, once, on every cluster


def test_nice_follows_the_order_from_zero_up():
    p = make_plan(jobs(4), clusters("wulver", "expanse"), {})
    c = by_id(p)["expanse"]
    assert c["order"] == ["g02", "g03", "g00", "g01"]
    assert c["nice"] == {"g02": 0, "g03": 1, "g00": 2, "g01": 3}
    assert all(v >= 0 for x in p["clusters"] for v in x["nice"].values())  # Slurm users may only raise nice


def test_rank_decides_the_rotation_not_the_order_given():
    given = [{"id": "b", "name": "B", "rank": 2, "agent": "codex"}, {"id": "a", "name": "A", "rank": 1,
                                                                      "agent": "claude"}]
    p = make_plan(jobs(4), given, {})
    assert [c["id"] for c in p["clusters"]] == ["a", "b"]
    assert by_id(p)["a"]["order"][0] == "g00" and by_id(p)["b"]["order"][0] == "g02"


def test_a_cluster_whose_nodes_are_too_small_is_left_out_and_the_rest_share_the_rotation():
    small = {"max_node_mem_gb": 256, "max_node_cores": 64, "max_waiting_jobs": None}
    p = make_plan(jobs(4, mem="500G"), clusters("wulver", "expanse", "bouchet"),
                  {"wulver": BIG, "expanse": small, "bouchet": BIG})
    c = by_id(p)
    assert not c["expanse"]["eligible"] and c["expanse"]["order"] == [] and c["expanse"]["nice"] == {}
    assert "256 GB" in c["expanse"]["why"] and "500 GB" in c["expanse"]["why"]
    assert c["wulver"]["order"][0] == "g00" and c["bouchet"]["order"][0] == "g02"  # N = 2, not 3
    assert {"ok": False, "text": c["expanse"]["why"]} in p["checks"]


def test_too_many_cores_says_cores():
    p = make_plan(jobs(2, cores=192), clusters("wulver"), {"wulver": BIG})
    c = by_id(p)["wulver"]
    assert not c["eligible"] and "128 cores" in c["why"] and "192" in c["why"]
    assert any(not ch["ok"] and "None of the clusters" in ch["text"] for ch in p["checks"])


def test_jobs_that_dont_fit_are_left_out_of_that_cluster_only():
    js = jobs(4)
    js[1]["mem"] = "900G"
    p = make_plan(js, clusters("wulver", "expanse"), {"wulver": BIG, "expanse": {"max_node_mem_gb": 512}})
    c = by_id(p)
    assert c["expanse"]["eligible"] and "g01" not in c["expanse"]["order"] and len(c["expanse"]["order"]) == 3
    assert c["expanse"]["order"][0] == "g02" and list(c["expanse"]["nice"].values()) == [0, 1, 2]
    assert "g01" in c["wulver"]["order"]
    assert any(ch["ok"] and "Expanse can't take job g01" in ch["text"] for ch in p["checks"])


def test_more_jobs_than_the_queue_takes_says_how_many_go_now():
    p = make_plan(jobs(10), clusters("wulver", "expanse"),
                  {"wulver": {**BIG, "max_waiting_jobs": 4}, "expanse": BIG})
    c = by_id(p)
    assert c["wulver"]["now"] == 4 and len(c["wulver"]["order"]) == 10 and c["expanse"]["now"] == 10
    [cap] = [ch for ch in p["checks"] if "in its queue" in ch["text"]]
    assert cap["ok"] and "Wulver" in cap["text"] and "4 go now" in cap["text"] and "other 6" in cap["text"]


def test_unknown_limits_dont_leave_a_cluster_out_but_say_so():
    p = make_plan(jobs(2, mem="2T"), clusters("wulver", "expanse"), {"wulver": BIG})
    c = by_id(p)
    assert not c["wulver"]["eligible"] and c["expanse"]["eligible"]
    assert any(ch["ok"] and "Expanse" in ch["text"] and "aren't known" in ch["text"] for ch in p["checks"])
    assert any(ch["ok"] and "Only Expanse" in ch["text"] for ch in p["checks"])


@pytest.mark.parametrize("bad,words", [
    ({"name": "g 1"}, "letters"),
    ({"name": "x;rm -rf ~"}, "letters"),
    ({"name": ""}, "letters"),
    ({"name": ".hidden"}, "letters"),
    ({"name": "watch"}, "letters"),  # the watcher's job name
    ({"name": "a:b"}, "letters"),
    ({"mem": "lots"}, "500G"),
    ({"cores": 0}, "cores"),
    ({"cores": "8"}, "cores"),
])
def test_a_bad_job_is_a_failed_check_and_left_out(bad, words):
    js = jobs(3)
    js[1].update(bad)
    p = make_plan(js, clusters("wulver"), {})
    assert [j["name"] for j in p["jobs"]] == ["g00", "g02"] and by_id(p)["wulver"]["order"] == ["g00", "g02"]
    assert any(not ch["ok"] and words in ch["text"] for ch in p["checks"])


def test_two_jobs_with_one_name():
    js = jobs(2)
    js[1]["name"] = "g00"
    p = make_plan(js, clusters("wulver"), {})
    assert [j["name"] for j in p["jobs"]] == ["g00"]
    assert any(not ch["ok"] and "Two jobs are named g00" in ch["text"] for ch in p["checks"])


def test_no_jobs():
    p = make_plan([], clusters("wulver"), {})
    assert any(not ch["ok"] and "no jobs" in ch["text"] for ch in p["checks"])


@pytest.mark.parametrize("text,gb", [("500G", 500), ("500GB", 500), ("512000M", 500), ("1T", 1024), ("16000", 16),
                                     ("1.5G", 2), ("100K", 1), (64, 1), ("0G", None), ("G", None), ("-5G", None)])
def test_memory_sizes_as_slurm_reads_them(text, gb):
    assert plan.memory_gb(text) == gb


def test_jobs_come_back_with_their_size_in_gb():
    p = make_plan(jobs(1, mem="512000M"), clusters("wulver"), {})
    assert p["jobs"][0]["mem_gb"] == 500 and p["jobs"][0]["script"] == "run.slurm"


def test_a_clusters_account_and_qos_pass_through_and_change_nothing_else():
    given = clusters("wulver", "expanse")
    given[0].update(account="abc123", qos="high")
    with_picks = make_plan(jobs(4), given, {"wulver": BIG, "expanse": BIG})
    plain = make_plan(jobs(4), clusters("wulver", "expanse"), {"wulver": BIG, "expanse": BIG})
    c = by_id(with_picks)
    assert (c["wulver"]["account"], c["wulver"]["qos"]) == ("abc123", "high")
    assert "account" not in c["expanse"] and "qos" not in c["expanse"]
    strip = [{k: v for k, v in x.items() if k not in ("account", "qos")} for x in with_picks["clusters"]]
    assert strip == plain["clusters"] and with_picks["checks"] == plain["checks"]
