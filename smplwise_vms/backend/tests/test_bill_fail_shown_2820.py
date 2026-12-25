"""BILL-FAIL-SHOWN-2820: an automatic bill that was not made is said at the head of the page of the bills, with the group of meters and the reason, and
whoever keeps the bills is told once it failed a second time. Until now it was counted in GET /energy/bills/state, which no screen reads. Both utilities."""
from __future__ import annotations

import json
import sqlite3

import pytest

from energy_billing_world import utc
from smplwise.db import Database
from smplwise.errors import ApiError
from smplwise.services import bill_gaps
from smplwise.services import energy_billing as eb
from smplwise.services import notify_policy as pol
from smplwise.services import water_billing as wb
from test_bill_jump_hold_2800 import _more, _one
from test_energy_billing_api import API, w  # noqa: F401 - the fixture
from test_water_billing_s3 import API as WAPI
from test_water_billing_s3 import NOW, account, app  # noqa: F401 - `app` is the fixture
from test_water_billing_s3 import setup_billing as water_world


class Electricity:
    base, table, source, kind = API, "energy", "energy.bill_failed", eb.KIND

    def __init__(self, w) -> None:  # noqa: F811
        self.c, self.db, self._w = w.c, w.db, w
        first = _one(w)
        self.ids = [first["id"], _more(w, first, "[מזגן לובי]")["id"], _more(w, first, "[מזגן לובי]")["id"]]

    def go(self, at) -> eb.AutoOutcome:
        return eb.auto_generate(self.db, now=at)


class Water:
    base, table, source, kind = WAPI, "water", "water.bill_failed", wb.KIND

    def __init__(self, app) -> None:  # noqa: F811
        self.c, self.settings = app
        self.db = Database(self.settings.db_path)
        ids = water_world(self.c, self.settings)
        self.ids = [account(self.c, ids, name, {"m": ids[m]})["id"] for name, m in (("דירה 12", "apt"), ("גינה", "garden"), ("ראשי", "main"))]

    def go(self, at) -> wb.AutoOutcome:
        return wb.auto_generate(self.db, self.settings, now=at)


@pytest.fixture(params=["electricity", "water"])
def u(request, monkeypatch):
    """Three groups of meters with automatic bills. `u.broken`: {account: what the computation of its bill raises}."""
    kind = Electricity(request.getfixturevalue("w")) if request.param == "electricity" else Water(request.getfixturevalue("app"))
    kind.broken = {}
    module = eb if request.param == "electricity" else wb
    real = module.compute

    def compute(conn, provider, acc, *args, **kw):
        if acc["id"] in kind.broken:
            raise kind.broken[acc["id"]]
        return real(conn, provider, acc, *args, **kw)

    monkeypatch.setattr(module, "compute", compute)
    with kind.db.connection() as conn:
        conn.execute(f"UPDATE {kind.table}_accounts SET created_at = '2026-08-20T00:00:00Z', auto_mode = 'draft'")
    return kind


NO_PRICE = ApiError(422, "tariff_missing", "אין מחיר בתוקף")
T1, T2, T3 = utc(2026, 10, 2, 9), utc(2026, 10, 2, 16), utc(2026, 10, 3, 9)  # the second try is after 6 hours, the third after 12 more


def not_made(u) -> list[dict]:
    r = u.c.get(f"{u.base}/bills/not-made")
    assert r.status_code == 200, r.text
    return r.json()["items"]


def notices(u) -> list:
    with u.db.connection(mode="read") as conn:
        return conn.execute("SELECT * FROM notifications WHERE source = ? ORDER BY first_at", (u.source,)).fetchall()


def test_a_bill_that_was_not_made_is_listed_with_its_group_and_the_reason(u):
    a, b, c = u.ids
    assert not_made(u) == []
    u.broken = {b: NO_PRICE, c: RuntimeError("nobody expects this")}
    out = u.go(T1)
    assert (out.created, out.failed) == (1, 2)
    said = {i["account_id"]: i for i in not_made(u)}
    assert set(said) == {b, c}
    names = {x["id"]: x["name"] for x in u.c.get(f"{u.base}/accounts").json()["items"]}
    assert said[b] == {"account_id": b, "account_name": names[b], "customer_name": said[c]["customer_name"], "period": {"from": "2026-09-01", "to": "2026-09-30"}, "periods": 1,
                       "reason": "tariff_missing", "attempts": 1, "next_try_at": "2026-10-02T15:00:00Z"}
    assert said[c]["reason"] == "internal" and said[b]["customer_name"]


def test_more_periods_of_one_group_are_one_line_with_the_oldest_first(u):
    u.broken = {u.ids[1]: NO_PRICE}
    u.go(utc(2026, 11, 2, 9))
    [one] = not_made(u)
    assert (one["period"], one["periods"]) == ({"from": "2026-09-01", "to": "2026-09-30"}, 2)


def test_it_leaves_the_list_once_the_bill_is_there(u):
    _a, b, c = u.ids
    u.broken = {b: NO_PRICE, c: NO_PRICE}
    u.go(T1)
    u.broken = {c: NO_PRICE}
    u.go(T2)
    assert [i["account_id"] for i in not_made(u)] == [c], "the next try made it"
    u.broken = {}
    r = u.c.post(f"{u.base}/accounts/{c}/bills", json={"period": {"from": "2026-09-01", "to": "2026-09-30"}, "client_request_id": "by-a-person-1"})
    assert r.status_code == 201, r.text
    assert not_made(u) == [], "a person made it"


@pytest.mark.parametrize("change", ["auto_mode = 'off'", "status = 'paused'", "deleted_at = '2026-10-02T10:00:00Z'"])
def test_a_group_with_no_automatic_bills_waits_for_nothing(u, change):
    b = u.ids[1]
    u.broken = {b: NO_PRICE}
    u.go(T1)
    assert len(not_made(u)) == 1
    with u.db.connection() as conn:
        conn.execute(f"UPDATE {u.table}_accounts SET {change} WHERE id = ?", (b,))
    assert not_made(u) == []


def test_days_that_were_given_up_are_not_missing(u):
    b = u.ids[1]
    u.broken = {b: NO_PRICE}
    u.go(T1)
    with u.db.connection() as conn:
        bill_gaps._write(u.kind, conn, b, [{"from": "2026-09-01", "to": "2026-09-30", "reason": "המקום היה ריק", "at": "2026-10-02T10:00:00Z", "by": "דנה"}])
    assert not_made(u) == []


# ---------------------------------------------------------------- the notice

def test_whoever_keeps_the_bills_is_told_after_the_second_failure_and_once(u):
    _a, b, c = u.ids
    u.broken = {b: NO_PRICE, c: NO_PRICE}
    u.go(T1)
    assert notices(u) == [], "the first failure may pass by itself"
    u.go(utc(2026, 10, 2, 10))
    assert notices(u) == [], "not tried again yet"
    u.go(T2)
    [n] = notices(u)
    assert "2" in n["body"] and n["severity"] == "alert" and n["link"].endswith("/bills")
    assert not any(name in n["title"] + n["body"] for name in ("דני", "גינה", "לובי")), "a count alone, never whose"
    title, body = pol.render(u.source, json.loads(n["params_json"]), "en")
    assert "2" in body and not any("א" <= ch <= "ת" for ch in title + body)
    u.go(T3)
    u.go(utc(2026, 10, 5, 9))
    assert len(notices(u)) == 1


def test_another_group_that_fails_later_is_told_too(u):
    _a, b, c = u.ids
    u.broken = {b: NO_PRICE}
    u.go(T1), u.go(T2)
    u.broken = {b: NO_PRICE, c: NO_PRICE}
    for at in (utc(2026, 11, 2, 9), utc(2026, 11, 2, 16)):
        u.go(at)
    assert len(notices(u)) == 2


def test_failures_from_before_the_update_are_told_once(u):
    """They failed many times already, so there is no second time to wait for."""
    b = u.ids[1]
    u.broken = {b: NO_PRICE}
    u.go(T1)
    with u.db.connection() as conn:
        conn.execute(f"UPDATE {u.table}_auto_runs SET attempts = 30 WHERE account_id = ? AND status = 'failed'", (b,))
    u.go(T2)
    u.go(utc(2026, 10, 5, 9))
    assert len(notices(u)) == 1


def _insert_breaks(monkeypatch, u, broken: dict[str, Exception]) -> None:
    """The draft of these accounts cannot be stored."""
    module = eb if isinstance(u, Electricity) else wb
    real = module.insert_draft

    def insert(conn, acc, *args, **kw):
        bid = real(conn, acc, *args, **kw)
        if acc["id"] in broken:
            raise broken[acc["id"]]
        return bid

    monkeypatch.setattr(module, "insert_draft", insert)


def test_a_bill_that_could_not_be_stored_is_listed_and_told_like_the_others(u, monkeypatch):
    _a, b, _c = u.ids
    broken: dict[str, Exception] = {b: sqlite3.IntegrityError("UNIQUE constraint failed")}
    _insert_breaks(monkeypatch, u, broken)
    with pytest.raises(sqlite3.IntegrityError):  # still said at the end of the pass
        u.go(T1)
    [one] = not_made(u)
    assert (one["account_id"], one["reason"], one["attempts"]) == (b, "internal", 1) and notices(u) == []
    with pytest.raises(sqlite3.IntegrityError):  # the next pass tries at once
        u.go(T1)
    assert [i["attempts"] for i in not_made(u)] == [2] and len(notices(u)) == 1
    assert u.go(utc(2026, 10, 2, 10)).failed == 0, "and from the second failure on it waits as the others do"
    broken.clear()
    assert u.go(T3).created == 1 and not_made(u) == [] and len(notices(u)) == 1


def test_the_database_failed_in_a_later_bill_and_the_earlier_one_is_told_all_the_same(u, monkeypatch):
    a, b, c = u.ids
    u.broken = {a: NO_PRICE}
    broken: dict[str, Exception] = {b: sqlite3.OperationalError("database is locked"), c: sqlite3.OperationalError("database is locked")}
    _insert_breaks(monkeypatch, u, broken)
    for at in (T1, T2):
        with pytest.raises(sqlite3.OperationalError):
            u.go(at)
    assert len(notices(u)) == 1
    assert [i["account_id"] for i in not_made(u)] == [a], "the database is not a failure of these bills"


def test_a_pass_that_told_nobody_is_told_in_the_next_one(u, monkeypatch):
    """A pass that ended before the notice, simulated by leaving the notice out; no process is stopped here."""
    from smplwise.services import energy_notify

    b = u.ids[1]
    u.broken = {b: NO_PRICE}
    u.go(T1)
    with monkeypatch.context() as m:
        m.setattr(energy_notify, "bills_failed", lambda *_a, **_k: None)
        u.go(T2)
    assert notices(u) == []
    u.go(utc(2026, 10, 2, 17))  # nothing is tried in this pass
    assert len(notices(u)) == 1
    u.go(T3)
    assert len(notices(u)) == 1


def test_a_bill_whose_days_were_given_up_is_not_counted(u):
    _a, b, c = u.ids
    u.broken = {b: NO_PRICE, c: NO_PRICE}
    u.go(T1)
    with u.db.connection() as conn:
        bill_gaps._write(u.kind, conn, b, [{"from": "2026-09-01", "to": "2026-09-30", "reason": "המקום היה ריק", "at": "2026-10-02T10:00:00Z", "by": "דנה"}])
    u.go(T2)
    assert [json.loads(n["params_json"])["count"] for n in notices(u)] == ["1"]


def test_a_notice_that_cannot_be_made_costs_no_bill(u, monkeypatch):
    from smplwise.services import notify

    a, b, _c = u.ids
    u.broken = {b: NO_PRICE}
    monkeypatch.setattr(notify, "emit", lambda *_a, **_k: (_ for _ in ()).throw(RuntimeError("no notices")))
    u.go(T1)
    out = u.go(T2)
    assert out.failed == 1 and [i["account_id"] for i in not_made(u)] == [b]
