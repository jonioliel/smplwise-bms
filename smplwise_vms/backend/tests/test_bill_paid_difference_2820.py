"""BILL-PAID-DIFFERENCE-2820 (docs/changes/BILL-PAID-DIFFERENCE-2820.md): a bill that corrects one that was marked as paid is not counted whole as a
debt of the customer. What is left of it is the difference, and only when it is to add; no day is set for it, so it is never late. With the
setting `paid_correction_to_pay` it is an ordinary bill, and is counted as one.

By hand: 743.40 were marked as paid and the correction is 460.20, so nothing is left to pay (283.20 are to refund). The other way round, 460.20
were paid and the correction is 743.40: 743.40 - 460.20 = 283.20 are left."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import API, DANA, ELI, NOV, OCT, WATER, build, close  # noqa: E402
from tenants_gate_world import crid  # noqa: E402

SETTINGS = "/energy/billing-settings"
PAST = "2026-11-15"  # a day to pay by that is over
TABLES = {"/energy": "energy_bills", WATER: "water_bills"}
BOTH = pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])
SUMS = pytest.mark.parametrize(("paid", "now", "left", "count"), [("743.40", "460.20", "0.00", 0), ("460.20", "743.40", "283.20", 1), ("460.20", "460.20", "0.00", 0)],
                               ids=["to refund", "to add", "no difference"])


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def make(w, base: str, period=OCT, who: str = DANA) -> dict:
    return w.bill(who, period) if base == "/energy" else w.water_bill(who, period)


def of(w, base: str, bill: dict, total: str) -> dict:
    """An issued bill of this sum, with a day to pay by that is over."""
    w.sql(f"UPDATE {TABLES[base]} SET total = ?, due_date = ? WHERE id = ?", total, PAST, bill["id"])
    return bill


def corrected(w, base: str, paid: str, now: str, period=OCT) -> dict:
    """A bill of `paid` that was marked as paid, and its correction of `now`."""
    bill = of(w, base, make(w, base, period), paid)
    w.paid(bill, base)
    return of(w, base, w.correct(bill, base), now)


def card(w, who: str = DANA) -> dict:
    return w.api("GET", f"/customers/{w.customers[who]['id']}/parts")["bills"]


def owes(bills: dict) -> tuple:
    return bills["to_pay"], bills["open"], bills["late"]


def in_list(w, who: str = DANA) -> tuple:
    [row] = [c for c in w.api("GET", "/customers/overview")["items"] if c["name"] == who]
    return owes(row["bills"])


# ---------------------------------------------------------------- what the customer owes

@BOTH
@SUMS
def test_the_customer_owes_the_difference_and_is_not_late(w, base, paid, now, left, count):
    new = corrected(w, base, paid, now)
    bills = card(w)
    assert owes(bills) == (left, count, 0) and in_list(w) == (left, count, 0)
    [item] = bills["items"]
    assert (item["id"], item["state"], item["total"], item["to_pay"], item["due_date"]) == (new["id"], "corrected", now, left, None)


@BOTH
def test_an_ordinary_bill_beside_it_is_counted_whole(w, base):
    """By hand: 0 + 300.00. The 283.20 to refund are not taken off it: nothing is offset."""
    corrected(w, base, "743.40", "460.20")
    other = of(w, base, make(w, base, NOV), "300.00")
    bills = card(w)
    assert owes(bills) == ("300.00", 1, 1)
    item = next(i for i in bills["items"] if i["id"] == other["id"])
    assert item["state"] == "late" and item["due_date"] == PAST and "to_pay" not in item, "as it always was"


def test_both_utilities_and_an_ordinary_bill_together(w):
    """By hand: electricity 743.40 paid, now 460.20: 0. Water 100.00 paid, now 150.00: 50.00. An ordinary bill of 300.00. Together 350.00, of two bills."""
    corrected(w, "/energy", "743.40", "460.20")
    corrected(w, WATER, "100.00", "150.00")
    of(w, "/energy", make(w, "/energy", NOV), "300.00")
    assert owes(card(w)) == ("350.00", 2, 1) == in_list(w)


@BOTH
def test_a_correction_of_a_bill_nobody_paid_is_counted_whole(w, base):
    bill = of(w, base, make(w, base), "743.40")
    of(w, base, w.correct(bill, base), "460.20")
    assert owes(card(w)) == ("460.20", 1, 1)


@BOTH
def test_by_the_setting_it_is_a_bill_like_any_other(w, base):
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": True})
    corrected(w, base, "743.40", "460.20")
    bills = card(w)
    assert owes(bills) == ("460.20", 1, 1) and bills["items"][0]["state"] == "late" and "to_pay" not in bills["items"][0]


@BOTH
def test_once_the_correction_is_marked_too_nothing_is_left(w, base):
    new = corrected(w, base, "460.20", "743.40")
    w.paid(new, base)
    bills = card(w)
    assert owes(bills) == ("0.00", 0, 0) and bills["items"][0]["state"] == "paid" and "to_pay" not in bills["items"][0]


@BOTH
def test_a_correction_of_the_correction_counts_from_what_was_paid(w, base):
    """By hand: 460.20 were paid, the second bill was 500.00 and the third is 743.40: 743.40 - 460.20 = 283.20."""
    second = corrected(w, base, "460.20", "500.00")
    of(w, base, w.correct(second, base), "743.40")
    assert owes(card(w)) == ("283.20", 1, 0)


def test_what_somebody_else_paid_is_not_taken_off(w):
    """A line of before BILL-CORRECT-CUSTOMER-2800: its first bill was of another customer, so all of the correction is his to pay."""
    new = corrected(w, "/energy", "743.40", "460.20")
    w.sql("UPDATE energy_bills SET customer_id = ? WHERE id = ?", w.customers[ELI]["billing"]["id"], new["replaces_bill_id"])
    assert owes(card(w)) == ("460.20", 1, 1)


@SUMS
def test_the_water_screens_count_the_same(w, paid, now, left, count):
    corrected(w, WATER, paid, now)
    of(w, WATER, make(w, WATER, NOV), "300.00")
    due = {"0.00": "300.00", "283.20": "583.20"}[left]
    [row] = [c for c in w.api("GET", f"{WATER}/customers")["items"] if c["name"] == DANA]
    assert w.api("GET", f"{WATER}/bills")["sums"]["open"] == due == row["open_balance"]


# ---------------------------------------------------------------- the list of a person at home

@BOTH
def test_the_lists_say_which_bill_it_is(w, base):
    new = corrected(w, base, "743.40", "460.20")
    other = make(w, base, NOV)
    account = (w.accounts if base == "/energy" else w.waters)[DANA]["id"]
    lists = [w.api("GET", f"{base}/accounts/{account}/bills")["items"]]
    if base == "/energy":  # what the home screen reads
        lists.append([p["bill"] for p in w.api("GET", f"{base}/accounts/{account}/periods")["periods"] if p["bill"]])
    for found in lists:
        rows = {b["id"]: b for b in found}
        assert rows[new["id"]]["after_payment"] is True and rows[new["id"]]["total"] == "460.20"
        assert "after_payment" not in rows[other["id"]]


@BOTH
def test_by_the_setting_the_list_says_nothing_of_it(w, base):
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": True})
    new = corrected(w, base, "743.40", "460.20")
    assert "after_payment" not in w.api("GET", f"{base}/bills/{new['id']}")


# ---------------------------------------------------------------- the bill that is issued is the one that was looked at

def draft_of(w, base: str, bill: dict) -> dict:
    return w.api("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": crid()}, 201)


def refused(w, base: str, draft: dict) -> dict:
    """The issue is refused as the draft is not the one that was looked at any more; the draft that is there now."""
    r = w.g.c.post(f"{API}{base}/bills/{draft['id']}/issue", json={"row_version": draft["row_version"], "client_request_id": crid()})
    assert r.status_code == 409 and r.json()["code"] == "draft_stale", r.text
    fresh = w.api("GET", f"{base}/bills/{draft['id']}")
    assert fresh["state"] == "draft" and fresh["row_version"] == r.json()["details"]["row_version"]
    return fresh


@BOTH
@pytest.mark.parametrize("on", [True, False], ids=["turned on", "turned off"])
def test_a_setting_that_changed_since_the_draft_was_shown_is_seen_before_the_issue(w, base, on):
    """The paid sum is made another one than the bill has now, so there is a difference that the setting speaks of."""
    bill = of(w, base, make(w, base), "743.40")
    w.paid(bill, base)
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": not on})
    draft = draft_of(w, base, bill)
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": on})
    fresh = refused(w, base, draft)
    assert fresh["snapshot"]["paid_before"].get("to_pay", False) is on
    done = w.issue(fresh, base)
    assert done["state"] == "issued" and done["snapshot"]["paid_before"] == fresh["snapshot"]["paid_before"]


@BOTH
def test_without_a_difference_the_setting_changes_nothing_and_asks_nothing_again(w, base):
    """Whoever paid the same sum has nothing left to pay either way (BILL-CORRECTION-PAID-2810)."""
    bill = make(w, base)
    w.paid(bill, base)
    draft = draft_of(w, base, bill)
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": True})
    said = w.issue(draft, base)["snapshot"]["paid_before"]
    assert (said["difference"], "to_pay" in said) == ("0.00", False)


@BOTH
def test_a_payment_that_was_marked_since_the_draft_was_shown_is_seen_before_the_issue(w, base):
    bill = make(w, base)
    draft = draft_of(w, base, bill)
    w.paid(bill, base)
    fresh = refused(w, base, draft)
    assert fresh["snapshot"]["paid_before"]["number"] == bill["number"]
    assert w.issue(fresh, base)["state"] == "issued"


@BOTH
def test_the_setting_stops_no_other_draft(w, base):
    draft = w.api("POST", f"{base}/accounts/{(w.accounts if base == '/energy' else w.waters)[DANA]['id']}/bills",
                  {"client_request_id": crid(), "period": {"from": OCT[0], "to": OCT[1]}}, 201)
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": True})
    assert w.issue(draft, base)["state"] == "issued"


# ---------------------------------------------------------------- the settings

def logged(w) -> list[dict]:
    return [json.loads(r["details_json"]) for r in w.g.rows("SELECT details_json FROM audit_log WHERE action = 'energy.billing_settings.update' ORDER BY rowid")]


def test_the_log_says_what_the_setting_became(w):
    was = len(logged(w))
    for on in (True, False):
        w.api("PUT", SETTINGS, {"paid_correction_to_pay": on})
    assert logged(w)[was:] == [{"sections": ["paid_correction_to_pay"], "values": {"paid_correction_to_pay": on}} for on in (True, False)]


def test_the_log_keeps_the_words_of_the_business_out(w):
    was = len(logged(w))
    w.api("PUT", SETTINGS, {"business": {"name": "ניהול מבנים לדוגמה"}, "auto": {"delay_hours": 7}})
    assert logged(w)[was:] == [{"sections": ["business", "auto"], "values": {"auto": {"delay_hours": 7, "hold_climb": True}}}]


@pytest.mark.parametrize("body", [{"business": {}}, {"payment_terms": {}}, {}], ids=["business", "terms", "nothing"])
def test_a_request_with_nothing_in_it_changes_nothing_and_is_not_logged(w, body):
    before, was = w.api("GET", SETTINGS), len(logged(w))
    assert w.api("PUT", SETTINGS, body)["revision"] == before["revision"]
    assert w.api("GET", SETTINGS) == before and len(logged(w)) == was


def test_a_request_with_nothing_in_it_still_says_that_somebody_else_saved(w):
    old = w.api("GET", SETTINGS)["revision"]
    w.api("PUT", SETTINGS, {"auto": {"delay_hours": 7}})
    w.api("PUT", SETTINGS, {"business": {}, "base_revision": old}, 409)
