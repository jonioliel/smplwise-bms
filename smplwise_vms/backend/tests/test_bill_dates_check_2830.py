"""BILL-DATES-CHECK-2830 (docs/changes/BILL-DATES-CHECK-2830.md): the day a bill was sent and the day it was paid. A day that has not come yet is refused,
and one before the bill was issued is written only after the worker confirms it. Electricity and water; the clock is 10 December 2026, 12:00 in Israel."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from energy_billing_world import utc  # noqa: E402
from resident_bills_world import WATER, build, close, crid  # noqa: E402
from smplwise.services import energy_billing as eb  # noqa: E402
from smplwise.services import water_billing as wb  # noqa: E402
from test_bill_paid_amount_2830 import BOTH, bill, now  # noqa: E402

ISSUED = "2026-12-05"
MARKS = pytest.mark.parametrize("marks", [("sent", "sum"), ("paid",)], ids=["sent and a sum", "paid"])  # in this order on one bill


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def issued(w, base: str, on: str = ISSUED) -> dict:
    b = bill(w, base)
    w.sql(f"UPDATE {'water' if base == WATER else 'energy'}_bills SET issue_date = ? WHERE id = ?", on, b["id"])
    return b


def put(w, base: str, b: dict, mark: str, at: str | None, expect: int = 200, **more) -> dict:
    body = {"sent": {"how": "email"}, "paid": {"reference": "העברה 7"}, "sum": {"amount": "40.00", "client_request_id": crid()}}[mark]
    return w.api("POST", f"{base}/bills/{b['id']}/{'sent' if mark == 'sent' else 'paid'}", {**body, **({"at": at} if at else {}), **more}, expect)


def day_of(b: dict, mark: str) -> str:
    return b["payments"]["items"][-1]["on"] if mark == "sum" else b[mark]["at"][:10]


@BOTH
def test_a_day_that_has_not_come_is_refused(w, base):
    b = issued(w, base)
    for mark in ("sent", "paid", "sum"):
        for at in ("2026-12-11", "2027-12-09"):
            r = put(w, base, b, mark, at, 422)
            assert (r["code"], r["details"]) == ("bill_day_future", {"fields": ["at"], "today": "2026-12-10"}), (mark, at)
            assert put(w, base, b, mark, at, 422, before_issue=True)["code"] == "bill_day_future"  # the confirmation is of another thing
    after = now(w, base, b)
    assert (after["state"], after["row_version"], after["payments"]["items"]) == ("issued", b["row_version"], [])


@BOTH
@MARKS
@pytest.mark.parametrize("at", [None, ISSUED, "2026-12-10"])
def test_from_the_day_of_the_issue_until_today_nothing_is_asked(w, base, marks, at):
    b = issued(w, base)
    for mark in marks:
        assert day_of(put(w, base, b, mark, at), mark) == (at or "2026-12-10"), mark


@BOTH
@MARKS
def test_a_day_before_the_issue_is_written_only_when_it_is_confirmed(w, base, marks):
    """Somebody may pay ahead, so it is not refused."""
    b = issued(w, base)
    for mark in marks:
        before = now(w, base, b)
        r = put(w, base, b, mark, "2026-12-04", 409)
        assert (r["code"], r["details"]) == ("bill_day_before_issue", {"fields": ["at"], "issue_date": ISSUED}), mark
        after = now(w, base, b)
        assert (after["row_version"], after["payments"]["items"]) == (before["row_version"], []), mark
        assert day_of(put(w, base, b, mark, "2026-12-04", before_issue=True), mark) == "2026-12-04"


@BOTH
@pytest.mark.parametrize("clock", [(2026, 12, 9, 22, 30), (2026, 12, 10, 21, 30)])
def test_today_is_the_day_of_the_site_and_not_of_the_server(w, base, clock, monkeypatch):
    """22:30 of the ninth in UTC is 00:30 of the tenth in Israel; 21:30 of the tenth is 23:30, still the tenth."""
    b = issued(w, base)
    for module in (eb, wb):
        monkeypatch.setattr(module, "now_utc", lambda: utc(*clock))
    for mark in ("sent", "sum"):
        assert put(w, base, b, mark, "2026-12-11", 422)["details"]["today"] == "2026-12-10"
        assert day_of(put(w, base, b, mark, "2026-12-10"), mark) == "2026-12-10"


@BOTH
def test_the_confirmation_is_yes_or_no_and_nothing_else(w, base):
    b = issued(w, base)
    for value in ("true", 1):
        assert put(w, base, b, "paid", "2026-12-04", 422, before_issue=value)["code"] == "validation"


@BOTH
def test_the_same_press_again_is_answered_and_writes_nothing(w, base):
    b, body = issued(w, base), {"at": "2026-12-04", "amount": "40.00", "client_request_id": crid(), "before_issue": True}
    for _ in range(2):
        r = w.api("POST", f"{base}/bills/{b['id']}/paid", body)
    assert [p["amount"] for p in r["payments"]["items"]] == ["40.00"]


@BOTH
def test_a_bill_that_already_has_such_a_day_stays_as_it_is(w, base):
    b = issued(w, base)
    w.sql(f"UPDATE {'water' if base == WATER else 'energy'}_bills SET state = 'paid', sent_how = 'email', sent_at = '2026-01-01', paid_at = '2030-01-01' WHERE id = ?", b["id"])
    seen = now(w, base, b)
    assert (seen["state"], seen["sent"]["at"][:10], seen["paid"]["at"][:10]) == ("paid", "2026-01-01", "2030-01-01")
    assert b["id"] in [x["id"] for x in w.api("GET", f"{base}/bills")["items"]]
    w.api("POST", f"{base}/bills/{b['id']}/paid/cancel", {"reason": "תאריך שגוי"})
    assert now(w, base, b)["paid"] is None
    assert day_of(put(w, base, b, "paid", "2026-12-09"), "paid") == "2026-12-09"
