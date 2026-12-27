"""BILLS-TIME-BUDGET-2830: the automatic bills are done a part in every housekeeping pass, and the leak alerts do not wait for them.

Measured on 2.81.1 (invented meters, a reading a minute, a busy PC): with fifty waiting drafts of each kind a leak was told 77 seconds after the pass
began, and the steps after the bills began after 159. Here the time is a clock that the test moves: a bill "takes" as long as the test says."""
from __future__ import annotations

import datetime as dt
import time
from contextlib import closing
from pathlib import Path

import pytest
from test_bill_ledger_lifecycle_b import (  # noqa: F401 - the fixtures
    EVENTS,
    KINDS,
    NOW,
    QTY,
    RUNS,
    SEP,
    TABLE,
    _auto,
    _copy,
    _fixed_compute,
    _norm,
    bill_row,
    counts,
    migrated,
    pinned,
    real,
    real_account,
)

from smplwise.db import Database
from smplwise.services import before_issue, janitors
from smplwise.services import energy_billing as eb
from smplwise.services import water_billing as wb
from smplwise.services import water_runtime as wr
from smplwise.services.background_jobs import JOBS

BOTH = pytest.mark.parametrize("kind", ["energy", "water"])


class Clock:
    def __init__(self) -> None:
        self.real, self.more = time.monotonic, 0.0

    def __call__(self) -> float:
        return self.real() + self.more


@pytest.fixture()
def clock(monkeypatch) -> Clock:
    c = Clock()
    monkeypatch.setattr(time, "monotonic", c)
    return c


def janitor(kind: str, world):  # noqa: F811
    db, settings = world
    return eb.janitor(db, settings) if kind == "energy" else wb.janitor(db, settings)


def slow(monkeypatch, kind: str, clock: Clock, seconds: float) -> list[str]:
    """The computation of `_fixed_compute`, and each bill takes this long. The periods it was asked for."""
    _fixed_compute(monkeypatch, kind, "497.33", "36.125")
    m, asked = KINDS[kind], []
    fast = m.compute

    def compute(rconn, provider, acc, p, **k):
        clock.more += seconds
        asked.append(p.start.isoformat())
        return fast(rconn, provider, acc, p, **k)
    monkeypatch.setattr(m, "compute", compute)
    return asked


def kept(db: Database, kind: str) -> list[list[tuple]]:
    """Everything that is kept of the bills, without the names and the times that are new in every run."""
    order = {TABLE[kind]: "account_id, period_start", RUNS[kind]: "account_id, period_start", EVENTS[kind]: "rowid", "audit_log": "rowid"}
    with db.connection(mode="read") as c:
        return [[tuple(_norm(v) for v in r) for r in c.execute(f"SELECT * FROM {t} ORDER BY {by}").fetchall()] for t, by in order.items()]


# ---------------------------------------------------------------- the order

def test_the_leaks_are_looked_for_before_any_bill(monkeypatch):
    done: list[str] = []
    for m, name in ((eb, "electricity bills"), (wb, "water bills"), (wr, "leaks")):
        monkeypatch.setattr(m, "janitor", lambda *a, name=name: done.append(name))
    janitors.run_steps([s for s in janitors.STEPS if s.name in ("energy billing", "water billing", "water alerts")], janitors.Pass(None, None))
    assert done == ["leaks", "electricity bills", "water bills"]


# ---------------------------------------------------------------- the bills that are due

@BOTH
@pytest.mark.parametrize(("seconds", "parts"), [(6.0, [2, 1]), (60.0, [1, 1, 1]), (0.0, [3])])
def test_a_long_round_is_done_in_parts_and_its_bills_are_the_same(real, migrated, tmp_path, kind, monkeypatch, clock, seconds, parts):  # noqa: F811
    """Three bills. A pass goes on until ten seconds passed, one bill at least, and the next one goes on from there without waiting five minutes."""
    db, _settings = real
    real_account(db, kind, "acc-1", auto_mode="issue")
    with closing(_copy(Path(db.path), tmp_path / "whole.db")):
        pass
    asked = slow(monkeypatch, kind, clock, seconds)
    made = []
    for last in [False] * (len(parts) - 1) + [True]:
        before = len(asked)
        out = janitor(kind, real)
        made.append(len(asked) - before)
        assert (out is not None) is last, "None while there is more to do"
    assert made == parts and asked == ["2026-09-01", "2026-10-01", "2026-11-01"]
    assert (out.created, out.issued, out.failed, out.skipped) == (3, 3, 0, 0)
    assert janitor(kind, real) is None and len(asked) == 3, "the next round is after five minutes"
    whole = Database(tmp_path / "whole.db")
    assert _auto(kind, whole, NOW).created == 3
    assert kept(db, kind) == kept(whole, kind)


@BOTH
def test_a_bill_that_failed_is_told_once_at_the_end_of_the_round(real, kind, monkeypatch, clock):  # noqa: F811
    db, _settings = real
    m, told = KINDS[kind], []
    real_account(db, kind, "acc-1")
    slow(monkeypatch, kind, clock, 6.0)
    insert = m.insert_draft

    def broken(conn, acc, p, *a, **k):
        if p.start == dt.date(2026, 10, 1):
            raise RuntimeError("x")
        return insert(conn, acc, p, *a, **k)
    monkeypatch.setattr(m, "insert_draft", broken)
    monkeypatch.setattr(m, "_bills_failed", lambda d: told.append(counts(d, kind)))
    assert janitor(kind, real) is None and told == []
    with pytest.raises(RuntimeError):
        janitor(kind, real)
    assert told == [(2, 3)], "after the other bills"
    assert janitor(kind, real) is None and len(told) == 1


def test_a_part_of_a_round_is_no_success_yet(real, monkeypatch, clock):  # noqa: F811
    db, settings = real
    real_account(db, "energy", "acc-1")
    slow(monkeypatch, "energy", clock, 6.0)
    step = [s for s in janitors.STEPS if s.name == "energy billing"]
    JOBS.failed("energy billing")
    janitors.run_steps(step, janitors.Pass(db, settings))
    assert JOBS.get("energy billing").failures == 1
    janitors.run_steps(step, janitors.Pass(db, settings))
    assert JOBS.get("energy billing").failures == 0 and counts(db, "energy") == (3, 3)


@BOTH
def test_a_round_nobody_went_on_with_begins_again(real, kind, monkeypatch, clock):  # noqa: F811
    """A demo ran for an hour. What the round found when it began is old: it is looked for again, and nothing is made twice."""
    db, _settings = real
    told: list = []
    monkeypatch.setattr(KINDS[kind], "_bills_failed", lambda d: told.append(1))
    real_account(db, kind, "acc-1")
    asked = slow(monkeypatch, kind, clock, 6.0)
    assert janitor(kind, real) is None and counts(db, kind) == (2, 2)
    clock.more += 3600
    out = janitor(kind, real)
    assert (out.created, told) == (1, [1]) and counts(db, kind) == (3, 3)
    assert asked == ["2026-09-01", "2026-10-01", "2026-11-01"]


@BOTH
def test_an_account_that_changed_in_the_pause_is_left_for_the_next_round(real, kind, monkeypatch, clock):  # noqa: F811
    db, _settings = real
    real_account(db, kind, "acc-1")
    slow(monkeypatch, kind, clock, 6.0)
    assert janitor(kind, real) is None
    with db.connection() as c:
        c.execute(f"UPDATE {kind}_accounts SET revision = revision + 1")
    out = janitor(kind, real)
    assert out.created == 2 and counts(db, kind) == (2, 2)
    clock.more += 300
    assert janitor(kind, real).created == 1 and counts(db, kind) == (3, 3)


# ---------------------------------------------------------------- the drafts that wait for a reading

@BOTH
def test_the_waiting_drafts_are_read_in_parts_and_go_on_waiting(real, kind, monkeypatch, clock):  # noqa: F811
    db, _settings = real
    names = [f"d{i}" for i in range(5)]
    for i, name in enumerate(names):
        real_account(db, kind, f"acc-{i}", auto_mode="off")
        with db.connection() as c:
            bill_row(c, kind, name, f"acc-{i}", SEP, updated=f"2026-12-01T00:00:0{i}Z", meters=(name, f"{name}-b"))
            c.execute(f"INSERT INTO {EVENTS[kind]}(id, bill_id, at, action, actor_kind, details_json) VALUES (?, ?, ?, ?, 'system', ?)",
                      (f"e{i}", name, "2026-12-01T00:00:00Z", before_issue.WAITS, '{"why": ["meter_reading"]}'))
    _fixed_compute(monkeypatch, kind, "1.00", "1.000")
    before, read = kept(db, kind), []

    def reads(_kind, _provider, snapshot, *a, **k):
        clock.more += 6.0
        read.append(snapshot["meters"][0]["meter_id"])
        return None  # it waits all the same
    monkeypatch.setattr(before_issue.bill_readings, "read", reads)
    assert janitor(kind, real) is None and read == names[:2]
    assert janitor(kind, real) is None and read == names[:4], "from the draft it stopped at"
    clock.more += 300
    assert janitor(kind, real) is not None and read == names, "the next round does not begin before this one ended"
    assert kept(db, kind) == before
    with db.connection(mode="read") as c:
        for name in names:
            bill = c.execute(f"SELECT * FROM {TABLE[kind]} WHERE id = ?", (name,)).fetchone()
            assert bill["state"] == "draft" and bill[QTY[kind]] == "1"
            assert before_issue.waits_for(KINDS[kind].KIND, c, bill) == "meter_reading"
    assert janitor(kind, real) is None and read == names + names[:2], "and then all of them again, from the first"


@BOTH
def test_the_days_without_a_bill_are_looked_for_by_a_round_that_ended(real, kind, monkeypatch, clock):  # noqa: F811
    """DAYS-NOT-BILLED-ALERT-2830: once a day, and not by a round that was dropped in a pause: the bills it did not make yet are no days without a bill."""
    db, _settings = real
    m, looked = KINDS[kind], []
    monkeypatch.setattr(m, "_bills_failed", lambda d: None)
    monkeypatch.setattr(m, "_days_not_billed", lambda d, *a: looked.append(counts(d, kind)))
    real_account(db, kind, "acc-1")
    slow(monkeypatch, kind, clock, 6.0)
    assert janitor(kind, real) is None and looked == [], "a part of the round"
    clock.more += 3600
    assert janitor(kind, real).created == 1 and looked == [(3, 3)], "the dropped round looked for nothing, the one after it did"
