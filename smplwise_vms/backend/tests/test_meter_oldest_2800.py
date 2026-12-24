"""METER-SETTINGS-OLDEST-2800: the first hour of each meter is read from the disk once, and again only after something that can change it. What is asked for
is the same as before: when the oldest hour is from, how many hours there are, and since when a meter has a history."""
from __future__ import annotations

import random
import sqlite3

import pytest

from smplwise.services import meter_history as mh

H = mh.HOUR_S
START = 500_000 * H  # an hour that is round


@pytest.fixture()
def store(tmp_path, monkeypatch):
    monkeypatch.setattr(mh, "COUNT_UP_TO", 0)  # as in a big file: the hours are worked out and not counted
    return mh.MeasureStore(tmp_path / "measure.db")


def fill(store: mh.MeasureStore, meter: str, first: int, last: int) -> None:
    """Two readings in every hour from `first` to `last`, hours after START."""
    store.add([(meter, START + h * H + s, {"p": 1000 + h}) for h in range(first, last + 1) for s in (600, 2400)])


def sum_up(store: mh.MeasureStore, hours: int) -> None:
    store.roll(START + hours * H + mh.GAP_S)


def behind(store: mh.MeasureStore, sql: str, *args) -> None:
    """A change the store does not know of: what it answers after it was not read from the disk."""
    with sqlite3.connect(store.path) as conn:
        conn.execute(sql, args)
    conn.close()


def said(store: mh.MeasureStore) -> tuple[int | None, int, dict[str, int | None]]:
    """The oldest hour (after START), how many hours there are, and the first hour of each meter; each is worked out from the file as it is as well."""
    oldest = store.oldest()["hours"]
    return None if oldest is None else (oldest - START) // H, store.held()["hours"], {m: None if (at := store.first_at([m])) is None else (at - START) // H for m in ("a", "b")}


def test_the_old_end_of_the_table_is_read_once(store):
    fill(store, "a", 0, 9)
    fill(store, "b", 4, 9)
    sum_up(store, 10)
    assert said(store) == (0, 16, {"a": 0, "b": 4})
    behind(store, "DELETE FROM hours WHERE h < ?", START // H + 6)
    assert said(store) == (0, 16, {"a": 0, "b": 4}), "read again from the disk"
    assert mh.MeasureStore(store.path).oldest()["hours"] == START + 6 * H, "another start of the server reads it"


def test_a_deletion_is_seen_at_once(store):
    fill(store, "a", 0, 9)
    fill(store, "b", 4, 9)
    sum_up(store, 10)
    assert said(store)[0] == 0
    assert store.prune(detail_before=0, hours_before=START + 6 * H)["hours"] == 8
    assert said(store) == (6, 8, {"a": 6, "b": 6})
    store.prune(detail_before=0, hours_before=START + 100 * H)
    assert store.oldest()["hours"] is None and store.held()["hours"] == 0


def test_hours_that_are_added_do_not_hide_a_new_meter(store):
    fill(store, "a", 0, 9)
    sum_up(store, 10)
    assert said(store) == (0, 10, {"a": 0, "b": None})
    fill(store, "a", 10, 12)
    fill(store, "b", 11, 12)
    sum_up(store, 13)
    assert said(store) == (0, 15, {"a": 0, "b": 11})


def test_an_archive_that_brings_older_hours_is_seen(store, tmp_path):
    old = mh.MeasureStore(tmp_path / "old.db")
    fill(old, "a", 0, 9)
    sum_up(old, 10)
    old.copy_to(tmp_path / "archive.db")
    fill(store, "a", 20, 29)
    sum_up(store, 30)
    assert said(store)[:2] == (20, 10)
    store.import_file(tmp_path / "archive.db", {"a"}, replace=False)
    assert store.oldest()["hours"] == START and store.first_at(["a"]) == START


@pytest.mark.parametrize("ask", [lambda s: s.oldest(), lambda s: s.held(), lambda s: s.first_at(["a"])], ids=["oldest", "held", "first_at"])
def test_what_was_read_before_a_deletion_is_not_kept_after_it(store, monkeypatch, ask):
    """A page has the file open, and the nightly deletion runs to its end before the page asks for the first hours. What the page says that once can be old;
    what is kept in memory may not be."""
    fill(store, "a", 0, 9)
    sum_up(store, 10)
    ids = mh._ids

    def then_the_night(conn):
        found = ids(conn)  # from here on the page reads the file as it is now
        monkeypatch.setattr(mh, "_ids", ids)
        store.prune(detail_before=0, hours_before=START + 6 * H)
        return found

    monkeypatch.setattr(mh, "_ids", then_the_night)
    ask(store)
    assert mh._ids is ids and store.oldest()["hours"] == START + 6 * H


@pytest.mark.parametrize("seed", range(6))
def test_whatever_happens_the_answers_are_those_of_the_file(store, tmp_path, seed):
    """Readings, sums, deletions and imports in any order."""
    rnd = random.Random(seed)
    clock = low = 0
    for step in range(25):
        what = rnd.choice(["add", "add", "sum", "sum", "prune", "import", "import_replace"])
        if what == "add":
            first = clock + rnd.randint(0, 2)
            fill(store, rnd.choice("abcd"), first, first + rnd.randint(0, 3))
        elif what == "sum":
            clock += rnd.randint(1, 6)
            sum_up(store, clock)
        elif what == "prune":
            low = max(low, clock - rnd.randint(2, 15))
            store.prune(detail_before=START + low * H, hours_before=START + low * H)
        else:
            other = mh.MeasureStore(tmp_path / f"other{step}.db")
            first = max(0, clock - rnd.randint(0, 30))
            fill(other, rnd.choice("abcd"), first, first + rnd.randint(0, 5))
            sum_up(other, first + 8)
            other.copy_to(tmp_path / f"archive{step}.db")
            store.import_file(tmp_path / f"archive{step}.db", set("abcd"), replace=what == "import_replace")
        with store._read("test") as conn:
            kept = {m: conn.execute("SELECT MIN(h), MAX(h) FROM hours WHERE m = ?", (i,)).fetchone() for m, i in mh._ids(conn).items()}
        kept = {m: span for m, span in kept.items() if span[0] is not None}
        assert store.oldest()["hours"] == (min(a for a, _b in kept.values()) * H if kept else None), (step, what)
        assert store.held()["hours"] == sum(b - a + 1 for a, b in kept.values()), (step, what)
        assert {m: store.first_at([m]) for m in kept} == {m: a * H for m, (a, _b) in kept.items()}, (step, what)
