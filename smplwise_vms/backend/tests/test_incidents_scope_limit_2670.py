"""INCIDENTS-SCOPE-LIMIT-2670: the incidents list (`services/incidents.visible`, behind `GET /incidents` and `GET /incidents/summary`)
filters by permission before it caps.

Before: the statement read the 500 newest incidents first and the permission filter (`events.read` at each incident's floor, else the
installation) ran over those 500 only. A reader scoped to one building behind 500 newer incidents of another building got fewer of their
own incidents than they may read - in the summary (the pill, `open_ids`) and in the closed list - or none at all.

Now the permission filter is part of the statement, before the cap; the decision is still `authorize` at each incident's target. A reader
who may read everything gets exactly the answer of before (checked here against the old algorithm, kept below as `_old_visible`)."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.db import bump_permission_revision, new_id, now_iso, permission_revision
from smplwise.main import create_app
from smplwise.rbac import Principal, authorize
from smplwise.services import incidents as svc
from smplwise.services.timeutil import iso_utc

API = "/api/v1"
T0 = dt.datetime(2026, 12, 1, 8, 0, tzinfo=dt.UTC)


def _old_visible(conn, principal: Principal, *, status: str = "all", limit: int = 50) -> list:
    """The algorithm before this row, verbatim: the 500 newest first, the permission filter after."""
    where, args = ("", []) if status == "all" else ("WHERE status = ?", [status])
    rows = conn.execute(f"SELECT * FROM incidents {where} ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, opened_at DESC, rowid DESC LIMIT 500", args).fetchall()
    out, cache = [], {}
    for r in rows:
        t = svc.target_of(r)
        if t not in cache:
            cache[t] = authorize(conn, principal, "events.read", t).allowed
        if cache[t]:
            out.append(r)
            if len(out) >= limit:
                break
    return out


def _wanted(conn, principal: Principal, *, status: str = "all", limit: int = 50) -> list[str]:
    """The rule: every incident the reader may read, open first, newest first, at most min(limit, 500) - nothing cut before the filter."""
    where, args = ("", []) if status == "all" else ("WHERE status = ?", [status])
    rows = conn.execute(f"SELECT * FROM incidents {where} ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, opened_at DESC, rowid DESC", args).fetchall()
    allowed: dict[tuple[str, str], bool] = {}
    for t in {svc.target_of(r) for r in rows}:
        allowed[t] = authorize(conn, principal, "events.read", t).allowed
    return [r["id"] for r in rows if allowed[svc.target_of(r)]][:min(limit, 500)]


class Site:
    """Two buildings: A with floor a1, B with floor b1. bea: operator of building A. fay: operator of the installation with an explicit
    deny on floor b1. The default identity of the client is the installation's administrator."""

    def __init__(self, settings) -> None:
        self.settings = settings
        self.app = create_app(settings)
        self.c = TestClient(self.app)
        site = self.c.post(f"{API}/sites", json={"name": "site", "address": "street 1"}).json()["id"]
        self.ba = self.c.post(f"{API}/sites/{site}/buildings", json={"name": "A"}).json()["id"]
        self.bb = self.c.post(f"{API}/sites/{site}/buildings", json={"name": "B"}).json()["id"]
        self.a1 = self.c.post(f"{API}/buildings/{self.ba}/floors", json={"name": "a1", "level": 1}).json()["id"]
        self.b1 = self.c.post(f"{API}/buildings/{self.bb}/floors", json={"name": "b1", "level": 1}).json()["id"]
        r = self.c.put(f"{API}/incidents/settings", json={"settings": {"incident.enabled": True}})
        assert r.status_code == 200, r.text
        bind(self.c, settings, "bea", "operator", "building", self.ba)
        bind(self.c, settings, "fay", "operator", "installation", "*")
        with self.app.state.db.connection() as conn:
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                         "VALUES (?, 'user', 'dev-fay', 'operator', 'floor', ?, 'deny', ?, 'test', ?)", (new_id(), self.b1, permission_revision(conn), now_iso()))
            bump_permission_revision(conn)
        self.n = 0

    def add(self, floor_id: str | None, count: int, status: str = "open") -> list[str]:
        """`count` incidents on `floor_id` (None = the installation), each one second newer than the one before (and than every earlier
        call), so the order is known."""
        ids = []
        with self.app.state.db.connection() as conn:
            for _ in range(count):
                self.n += 1
                at = iso_utc(T0 + dt.timedelta(seconds=self.n))
                iid = new_id()
                conn.execute("INSERT INTO incidents(id, status, source, title, floor_id, opened_at, opened_by, last_trigger_at, closed_at) VALUES (?,?,?,?,?,?,?,?,?)",
                             (iid, status, "manual", f"incident {self.n}", floor_id, at, "system", at, at if status == "closed" else None))
                ids.append(iid)
        return ids

    def principal(self, user: str) -> Principal:
        """The principal the list itself builds for the dev identity `user` (smplwise/auth.py); the rows exist (bind() and the setup
        requests went through /me)."""
        return Principal(user_id=f"dev-{user}", username=user, display_name=user, source="dev")


@pytest.fixture()
def s(settings) -> Site:
    return Site(settings)


def _ids(resp) -> list[str]:
    assert resp.status_code == 200, resp.text
    return [i["id"] for i in resp.json()["incidents"]]


def test_one_building_reader_behind_600_newer_open_incidents_elsewhere(s):
    mine = s.add(s.a1, 5)           # the reader's building, oldest
    s.add(s.b1, 600)                # another building, newer
    s.add(None, 3)                  # installation level, newest - not the reader's either
    summary = s.c.get(f"{API}/incidents/summary", headers=as_user("bea")).json()
    assert summary["open"] == 5, f"summary: {summary['open']} of the reader's 5 open incidents"
    assert summary["open_ids"] == mine[::-1] and summary["latest_id"] == mine[-1]
    assert _ids(s.c.get(f"{API}/incidents?status=open&limit=200", headers=as_user("bea"))) == mine[::-1]
    assert _ids(s.c.get(f"{API}/incidents?status=all&limit=200", headers=as_user("bea"))) == mine[::-1]


def test_one_building_reader_behind_600_newer_closed_incidents_elsewhere(s):
    mine = s.add(s.a1, 7, "closed")
    s.add(s.b1, 600, "closed")
    opened = s.add(s.a1, 2)
    assert _ids(s.c.get(f"{API}/incidents?status=closed", headers=as_user("bea"))) == mine[::-1], "the closed list of the reader's building"
    assert _ids(s.c.get(f"{API}/incidents?status=all&limit=200", headers=as_user("bea"))) == opened[::-1] + mine[::-1]
    assert _ids(s.c.get(f"{API}/incidents?status=closed&limit=3", headers=as_user("bea"))) == mine[::-1][:3], "the limit still cuts"


def test_the_reader_may_read_everything_gets_the_answer_of_before(s):
    s.add(s.a1, 40, "closed")
    s.add(None, 30, "closed")
    s.add(s.b1, 520, "closed")
    s.add(s.a1, 20)
    s.add(s.b1, 510)
    s.add(None, 15)
    with s.app.state.db.connection() as conn:
        admin = s.principal("joni")
        for status in ("open", "closed", "all"):
            for limit in (1, 50, 200, 500):
                new = [r["id"] for r in svc.visible(conn, admin, status=status, limit=limit)]
                old = [r["id"] for r in _old_visible(conn, admin, status=status, limit=limit)]
                assert new == old, (status, limit, len(new), len(old))
                assert new == _wanted(conn, admin, status=status, limit=limit)
        summary = svc.summary(conn, admin)
    assert summary["open"] == 500, "the summary keeps its cap of 500 (re-review RL11)"
    assert _ids(s.c.get(f"{API}/incidents?status=all&limit=200")) == _wanted_ids(s, "joni", "all", 200)


def _wanted_ids(s: Site, user: str, status: str, limit: int) -> list[str]:
    with s.app.state.db.connection() as conn:
        return _wanted(conn, s.principal(user), status=status, limit=limit)


def test_every_decision_is_still_the_incidents_own_target(s):
    """An explicit deny on one floor under an installation-wide grant, an incident on a floor that was deleted, one on a floor id the
    floors table does not hold, and incidents of the installation: each follows authorize() at target_of(row), as before."""
    s.add(s.a1, 4)
    s.add(None, 3)
    s.add(s.b1, 600)
    s.add("no-such-floor", 2)
    gone = s.c.post(f"{API}/buildings/{s.ba}/floors", json={"name": "gone", "level": 9}).json()["id"]
    s.add(gone, 2)
    with s.app.state.db.connection() as conn:
        conn.execute("UPDATE floors SET deleted_at = ? WHERE id = ?", (now_iso(), gone))
    for user in ("bea", "fay", "joni"):
        with s.app.state.db.connection() as conn:
            p = s.principal(user)
            for status, limit in (("open", 200), ("all", 500), ("closed", 50)):
                assert [r["id"] for r in svc.visible(conn, p, status=status, limit=limit)] == _wanted(conn, p, status=status, limit=limit), (user, status)
    with s.app.state.db.connection() as conn:
        fay = [r["floor_id"] for r in svc.visible(conn, s.principal("fay"), status="open", limit=500)]
    assert s.b1 not in fay and fay.count(None) == 3 and fay.count(s.a1) == 4, "the deny on b1 holds, the rest of the installation is read"


def test_a_reader_who_reads_nothing_here_gets_nothing(s):
    s.add(s.b1, 3)
    with s.app.state.db.connection() as conn:
        assert svc.visible(conn, s.principal("bea"), status="all", limit=50) == []
        assert svc.summary(conn, s.principal("bea"))["open"] == 0


def _statements(s: Site, user: str, status: str) -> list[tuple[str, str]]:
    """(statement as run, its query plan) of one visible() call."""
    p = s.principal(user)
    with s.app.state.db.connection() as conn:
        seen: list[str] = []
        conn.set_trace_callback(seen.append)
        try:
            svc.visible(conn, p, status=status, limit=50)
        finally:
            conn.set_trace_callback(None)
        return [(q, " | ".join(r[3] for r in conn.execute("EXPLAIN QUERY PLAN " + q).fetchall())) for q in seen if "FROM incidents" in q]


def test_the_statements_use_the_existing_indexes(s):
    """No migration. The floors pass and the page run on the existing indexes; the page of one status walks idx_incidents_status newest
    first and stops at the limit (no sort of every row of that status), for a scoped reader too. A reader of everything runs the page
    statement of before (the status list: without the constant CASE term, so the index gives the order)."""
    s.add(s.a1, 5)
    s.add(s.b1, 50)
    s.add(None, 2)
    s.add(s.a1, 5, "closed")
    s.add(s.b1, 30, "closed")
    for user in ("bea", "fay", "joni"):
        for status in ("open", "closed", "all"):
            got = _statements(s, user, status)
            assert len(got) == 2, got
            (fq, floors), (pq, page) = got
            assert fq.startswith("SELECT DISTINCT floor_id FROM incidents"), fq
            assert "INDEX idx_incidents_" in floors, (user, status, floors)
            assert "INDEX idx_incidents_" in page or (user, status) == ("joni", "all"), (user, status, page)
            if status != "all":
                assert "idx_incidents_status" in page and "TEMP B-TREE" not in page, (user, status, page)
    (_, _), (bea_page, _) = _statements(s, "bea", "open")
    assert json.dumps([s.a1]) in bea_page and "floor_id IS NULL" not in bea_page, bea_page
    (_, _), (fay_page, _) = _statements(s, "fay", "open")
    assert s.b1 not in fay_page and "floor_id IS NULL" in fay_page, fay_page
    (_, _), (joni_all, plan) = _statements(s, "joni", "all")
    assert joni_all == "SELECT * FROM incidents ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, opened_at DESC, rowid DESC LIMIT 50", joni_all
    (_, _), (joni_open, _) = _statements(s, "joni", "open")
    assert joni_open == "SELECT * FROM incidents WHERE status = 'open' ORDER BY opened_at DESC, rowid DESC LIMIT 50", joni_open
