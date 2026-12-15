"""SHIFT-SCOPE-LIMIT-2670: the shift summary's live incidents section (`services/shift_summary.incidents`, inside `GET /reports/shift`) filters
by permission before it caps.

Before: the statement read ROW_CAP (5000) incidents of the window first and the permission filter (`events.read` at each incident's floor,
else the installation - the incidents list's rule) ran over those only. A reader scoped to one building, with more than 5000 incidents of
another building in the window, counted fewer of their own incidents than they may read, or none, and was told the list was cut.

Now the permission filter is a clause of the statement (services/incidents.scope_clause, INCIDENTS-SCOPE-LIMIT-2670), before the cap. A
reader who may read every incident gets the statement and the counts of before (checked against the old algorithm, kept below)."""
from __future__ import annotations

import time

import pytest
from conftest import as_user
from test_incidents_scope_limit_2670 import Site

from smplwise.db import new_id
from smplwise.rbac import Principal, authorize
from smplwise.services import incidents as inc
from smplwise.services import shift_summary
from smplwise.services.timeutil import iso_from_epoch

API = "/api/v1"
CAP = shift_summary.ROW_CAP
LO = int(time.mktime((2026, 12, 1, 6, 0, 0, 0, 0, 0)))  # a fixed window of six hours for the service-level checks
HI = LO + 6 * 3600


def _old_counts(conn, principal: Principal, lo: int, hi: int) -> dict:
    """The section before this row, verbatim: ROW_CAP rows of the window first, the permission filter after."""
    a, b = iso_from_epoch(lo), iso_from_epoch(hi)
    rows = conn.execute("SELECT floor_id, opened_at, closed_at FROM incidents WHERE opened_at < ? AND (closed_at IS NULL OR closed_at >= ?) LIMIT ?",
                        (b, a, CAP)).fetchall()
    allowed: dict = {}
    mine = []
    for r in rows:
        t = inc.target_of(r)
        if t not in allowed:
            allowed[t] = authorize(conn, principal, "events.read", t).allowed
        if allowed[t]:
            mine.append(r)
    return {"counts": {"opened": sum(1 for r in mine if r["opened_at"] >= a), "closed": sum(1 for r in mine if r["closed_at"] and r["closed_at"] < b),
                       "open": sum(1 for r in mine if not r["closed_at"] or r["closed_at"] >= b)}, "truncated": len(rows) >= CAP}


def _put(s: Site, floor_id: str | None, opened: float, closed: float | None = None, count: int = 1) -> None:
    """`count` incidents on `floor_id` (None = the installation), opened at `opened`, closed at `closed` (None = still open)."""
    with s.app.state.db.connection() as conn:
        conn.executemany(
            "INSERT INTO incidents(id, status, source, title, floor_id, opened_at, opened_by, last_trigger_at, closed_at) VALUES (?,?,?,?,?,?,?,?,?)",
            [(new_id(), "closed" if closed else "open", "manual", "incident", floor_id, iso_from_epoch(opened), "system", iso_from_epoch(opened),
              iso_from_epoch(closed) if closed else None) for _ in range(count)])


def _section(s: Site, user: str, lo: int = LO, hi: int = HI) -> dict:
    with s.app.state.db.connection() as conn:
        got = shift_summary.incidents(conn, s.principal(user), lo, hi)
    return {"counts": got["counts"], "truncated": got["truncated"]}


@pytest.fixture()
def s(settings) -> Site:
    return Site(settings)


def test_one_building_reader_behind_more_than_the_cap_of_incidents_elsewhere(s):
    _put(s, s.b1, LO + 60, count=CAP + 100)              # another building, in the window, read first (lower rowids)
    _put(s, s.a1, LO + 120, count=2)                     # the reader's: opened in the window, still open
    _put(s, s.a1, LO - 3600, LO + 600)                   # the reader's: opened before, closed in the window
    _put(s, s.a1, LO + 300, LO + 900)                    # the reader's: opened and closed in the window
    got = _section(s, "bea")
    assert got["counts"] == {"opened": 3, "closed": 2, "open": 2}, f"the reader's incidents: {got['counts']}"
    assert got["truncated"] is False, "the reader's own list is not cut"


def test_the_report_route_counts_the_readers_incidents(s):
    now = time.time()
    r = s.c.put(f"{API}/reports/shift/status", json={"enabled": True})
    assert r.status_code == 200, r.text
    _put(s, s.b1, now - 3600, count=CAP + 10)
    _put(s, s.a1, now - 1800, count=4)
    r = s.c.get(f"{API}/reports/shift?range=24h", headers=as_user("bea"))
    assert r.status_code == 200, r.text
    sec = next(x for x in r.json()["sections"] if x["key"] == "incidents")
    assert sec["counts"] == {"opened": 4, "closed": 0, "open": 4} and sec["truncated"] is False, sec


def test_a_reader_of_everything_counts_as_before_and_a_deny_still_holds(s):
    _put(s, s.b1, LO + 60, count=CAP + 50)
    _put(s, s.a1, LO + 120, LO + 200, count=30)
    _put(s, None, LO + 180, count=20)
    _put(s, s.a1, LO - 7200, LO - 3600, count=5)         # before the window: never counted
    with s.app.state.db.connection() as conn:
        old = _old_counts(conn, s.principal("joni"), LO, HI)
    assert _section(s, "joni") == old and old["truncated"] is True, "the administrator: the same rows, cut at the cap as before"
    assert _section(s, "fay") == {"counts": {"opened": 50, "closed": 30, "open": 20}, "truncated": False}, "every floor but the denied one"


def test_a_reader_of_nothing_counts_nothing(s):
    _put(s, s.b1, LO + 60, count=3)
    assert _section(s, "bea") == {"counts": {"opened": 0, "closed": 0, "open": 0}, "truncated": False}


def test_the_floor_clause_is_in_the_statement(s):
    _put(s, s.a1, LO + 60)
    _put(s, s.b1, LO + 60)
    seen: list[str] = []
    p = s.principal("bea")
    with s.app.state.db.connection() as conn:
        conn.set_trace_callback(seen.append)
        try:
            shift_summary.incidents(conn, p, LO, HI)
        finally:
            conn.set_trace_callback(None)
    page = [q for q in seen if q.startswith("SELECT floor_id, opened_at, closed_at FROM incidents")]
    assert len(page) == 1 and s.a1 in page[0] and s.b1 not in page[0] and "json_each" in page[0], page
