"""2026-12-08: Wulver's Duo turned the owner's account off after several sign-ins were cancelled or ran out while
a push waited. After 2 unanswered pushes in an hour, HPC Hub asks before it sends another."""

from hpc_hub.connect import duo_pushes


def test_no_pushes_sends_without_asking():
    assert duo_pushes.unanswered("t") == 0
    assert not duo_pushes.ask_first("t")


def test_one_unanswered_push_still_sends():
    duo_pushes.sent("t", now=1000.0)
    assert not duo_pushes.ask_first("t", now=1010.0)


def test_two_unanswered_pushes_in_an_hour_ask_first():
    duo_pushes.sent("t", now=1000.0)
    duo_pushes.sent("t", now=1500.0)
    assert duo_pushes.unanswered("t", now=1600.0) == 2
    assert duo_pushes.ask_first("t", now=1600.0)


def test_pushes_older_than_an_hour_do_not_count():
    duo_pushes.sent("t", now=1000.0)
    duo_pushes.sent("t", now=1500.0)
    assert not duo_pushes.ask_first("t", now=1000.0 + 3600 + 1)


def test_a_sign_in_that_gets_through_clears_them():
    duo_pushes.sent("t", now=1000.0)
    duo_pushes.sent("t", now=1100.0)
    duo_pushes.answered("t")
    assert duo_pushes.unanswered("t", now=1200.0) == 0


def test_each_cluster_counts_its_own():
    duo_pushes.sent("a", now=1000.0)
    duo_pushes.sent("a", now=1100.0)
    assert duo_pushes.ask_first("a", now=1200.0)
    assert not duo_pushes.ask_first("b", now=1200.0)


def test_a_broken_record_starts_over(tmp_path):
    duo_pushes._path("t").write_text("not json")
    assert duo_pushes.unanswered("t") == 0
    duo_pushes.sent("t")
    assert duo_pushes.unanswered("t") == 1


def test_kept_across_restarts_in_a_file():
    duo_pushes.sent("t", now=1000.0)
    assert "1000" in duo_pushes._path("t").read_text()
