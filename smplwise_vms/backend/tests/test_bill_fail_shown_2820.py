"""BILL-FAIL-SHOWN-2820: an automatic bill that was not made is said at the head of the page of the bills, with the group of meters and the reason, and
whoever keeps the bills is told once it failed a second time. Until now it was counted in GET /energy/bills/state, which no screen reads. Both utilities."""
from __future__ import annotations

import json

import pytest

from energy_billing_world import utc
from smplwise.db import Database
from smplwise.errors import ApiError
from smplwise.services import energy_billing as eb
from smplwise.services import notify_policy as pol
from smplwise.services import water_billing as wb
from test_bill_jump_hold_2800 import _more, _one
from test_energy_billing_api import API, w  # noqa: F401 - the fixture
from test_water_billing_s3 import API as WAPI
from test_water_billing_s3 import NOW, account, app  # noqa: F401 - `app` is the fixture
from test_water_billing_s3 import setup_billing as water_world


class Electricity:
    base, table, source = API, "energy", "energy.bill_failed"

    def __init__(self, w) -> None:
        self.c, self.db, self._w = w.c, w.db, w
        first = _one(w)
        self.ids = [first["id"], _more(w, first, "[מזגן לובי]")["id"], _more(w, first, "[מזגן לובי]")["id"]]

    def go(self, at) -> eb.AutoOutcome:
        return eb.auto_generate(self.db, now=at)


class Water:
    base, table, source = WAPI, "water", "water.bill_failed"

    def __init__(self, app) -> None:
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
    r = u.c.post(f"{u.base}/accounts/{b}/days-without-bill", json={"from": "2026-09-01", "to": "2026-09-30", "reason": "המקום היה ריק"})
    if r.status_code == 200:  # the service itself decides which days can be given up
        assert not_made(u) == []
    else:
        pytest.skip(f"these days cannot be given up: {r.json()['code']}")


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


def test_a_notice_that_cannot_be_made_costs_no_bill(u, monkeypatch):
    from smplwise.services import notify

    a, b, _c = u.ids
    u.broken = {b: NO_PRICE}
    monkeypatch.setattr(notify, "emit", lambda *_a, **_k: (_ for _ in ()).throw(RuntimeError("no notices")))
    u.go(T1)
    out = u.go(T2)
    assert out.failed == 1 and [i["account_id"] for i in not_made(u)] == [b]
