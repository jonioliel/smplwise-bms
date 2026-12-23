"""TURNOVER-HOUR-AND-CARD-2800 beside the other rows of 2.80: what is said before a bill is issued (BILL-SAME-DAYS-WARN-2800), a false jump that is
taken off (BILL-JUMP-REMOVE-2800), and the role that keeps the customers (CUSTOMER-ROLE-2800). The world is of test_customer_turnover_2780;
every name and number is invented.

A test is skipped only while its other row is not in the tree. With all the rows of 2.80 in it, nothing here is skipped."""
from __future__ import annotations

from importlib.util import find_spec

import pytest
from conftest import as_user
from test_customer_turnover_2780 import API, codes, utc, w  # noqa: F401 - the world is a fixture
from test_turnover_card_2800 import SAME_PHONE, cards, enter, go, units
from test_turnover_hour_2800 import NOON

from smplwise.rbac import ROLES

warns = pytest.mark.skipif(find_spec("smplwise.services.before_issue") is None, reason="BILL-SAME-DAYS-WARN-2800 is not in this tree")
takes_off = pytest.mark.skipif(find_spec("smplwise.services.bill_removed") is None, reason="BILL-JUMP-REMOVE-2800 is not in this tree")
has_role = pytest.mark.skipif("customers_manager" not in ROLES, reason="CUSTOMER-ROLE-2800 is not in this tree")
FIRST = {"from": "2026-09-12", "to": "2026-09-16"}


def told(w, bill: dict) -> dict:  # noqa: F811
    return w.ask("GET", f"{API}/energy/bills/{bill['id']}/before-issue")


def last_draft(w) -> dict:  # noqa: F811
    [b] = [b for b in w.bills(w.old) if b["state"] == "draft"]
    return w.ask("GET", f"{API}/energy/bills/{b['id']}")


@warns
def test_a_day_that_was_split_is_not_billed_twice(w):  # noqa: F811
    """Each has his own hours of the 12th: nothing is asked, whichever bill is issued first, and an automatic one does not wait."""
    w.save(**NOON)
    last = w.issue(last_draft(w))
    first = w.draft(w.accounts(w.next_card())[0]["id"], FIRST)
    assert told(w, first)["billed"] == [] and first["waits_for"] is None
    assert (last["kwh"], w.issue(first)["kwh"]) == ("278.00", "106.00")


@warns
def test_somebody_who_shares_the_meter_meets_only_one_of_them_at_a_time(w):  # noqa: F811
    """Half of the meter is his all along. With the one who left it is a whole meter until 14:00, and with the one who entered from then on."""
    half = w.account(w.customer("אור לדוגמה"), "50% * [מונה 5]", name="חצי מונה", first="2026-09-01")
    more = w.account(w.customer("נגה לדוגמה"), "60% * [מונה 5]", name="יותר מחצי", first="2026-09-01")
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "formula": {"text": "50% * [מונה 5]"}})
    w.save(**NOON)
    last = w.issue(last_draft(w))
    first = w.issue(w.draft(w.accounts(w.next_card())[0]["id"], FIRST))
    assert told(w, w.draft(half["id"], {"from": "2026-09-01", "to": "2026-09-16"}))["billed"] == []
    both = told(w, w.draft(more["id"], {"from": "2026-09-01", "to": "2026-09-16"}))["billed"]
    assert [(b["bill_id"], b["from"], b["to"]) for b in both] == [(last["id"], "2026-09-01", "2026-09-12"), (first["id"], "2026-09-12", "2026-09-16")]


@takes_off
def test_a_jump_over_the_hour_leaves_each_of_the_two_bills_with_its_own_part(w):  # noqa: F811
    """400 kWh that were not used, between 13:00 and 15:00: half of them on each side of 14:00. Without them the bills are what they were."""
    a, b = utc(2026, 9, 12, 10), utc(2026, 9, 12, 12)
    meter = w.r.m["m5"]
    meter.readings = [(at, wh + (400_000 if at >= b else 0), reset) for at, wh, reset in meter.readings if not a < at < b]
    w.r.odd = [("m5", a, b, "jump", 402_000, 402_000, None, ((a, b, 402_000),))]
    p = w.preview(**NOON)
    assert p["accounts"][0]["final"]["quantity"] == "478.00" and "final_waits" in codes(p["missing"])
    w.save(accept=True, **NOON)
    for bill, before, after in ((last_draft(w), "478.00", "278.00"), (w.draft(w.accounts(w.next_card())[0]["id"], FIRST), "306.00", "106.00")):
        [line] = told(w, bill)["readings"]
        assert (bill["kwh"], line["partly"]) == (before, True)
        now = w.ask("POST", f"{API}/energy/bills/{bill['id']}/jumps", {"row_version": bill["row_version"], "meter_id": "m5", "at": line["at"], "amount": "400.00", "reason": "בדיקה"})
        assert (now["kwh"], now["waits_for"]) == (after, None)
        assert w.issue(now)["kwh"] == after


@has_role
def test_whoever_keeps_the_customers_registers_no_resident_by_a_turnover(w):  # noqa: F811
    """A card that is there can be linked by her. A new one is made by whoever may register a resident."""
    rona = "rona"
    w.c.get(f"{API}/me", headers=as_user(rona))
    w.g.bind(rona, "customers_manager")
    known = w.g.card("a9", "גל ישן", SAME_PHONE)
    p = w.preview(user=rona, **enter({}))
    assert p["resident"]["action"] is None and w.preview(**enter({}, phone="050-000-0166"))["resident"]["action"] == "make"
    assert w.preview(user=rona, **enter({}, phone="050-000-0166"))["resident"]["action"] is None
    linked = w.preview(user=rona, **enter({"card_id": known["id"]}))
    assert linked["resident"]["action"] == "link"
    go(w, enter({}, phone="050-000-0166"), user=rona)
    assert cards(w) == [] and units(w, known["id"]) == [] and w.next_card("גל לדוגמה")["contacts"] == []
