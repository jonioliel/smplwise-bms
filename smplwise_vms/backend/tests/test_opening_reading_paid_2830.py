"""OPENING-READING-CORRECTED-2830 beside BILL-PAID-AMOUNT-2830 and BILL-CREDIT-NEXT-2830: an opening reading makes the sum of a bill smaller after money
was received for it. Nothing that the customer paid is lost, and nothing is asked for twice.

The world of test_opening_reading_corrected_2830.py: the first bill is 184 hours of use without the opening reading and 144 with it, and the second one is 154
and 144. The sums themselves come from the bills (a price for each kind); what is checked by hand is what is left of them. Invented names and numbers."""
from __future__ import annotations

import uuid
from decimal import Decimal

import pytest
from test_bill_removed_and_back_2800 import SECOND, energy_app, water_app, world  # noqa: F401 - fixtures
from test_late_meter_bill_2820 import LAST, REPORTS, w  # noqa: F401 - fixtures
from test_opening_reading_corrected_2830 import COUNTS, early, report, said, typed  # noqa: F401 - `early` is a fixture

ONE = Decimal("1.00")


def pay(w, bill: dict, amount: Decimal) -> dict:  # noqa: F811
    return w.ok(w.c.post(f"{w.api}/bills/{bill['id']}/paid", json={"amount": f"{amount:.2f}", "client_request_id": uuid.uuid4().hex}))


def money(bill: dict) -> tuple:
    p = bill["payments"]
    return p["received"], p["left"], p["to_refund"]


def with_the_reading(w, bill: dict, hour: int = 0) -> tuple[dict, dict]:  # noqa: F811
    """The bill is corrected, the opening reading is typed in the draft, and the correction is issued. Returns it as the draft was, and as it is issued."""
    fix = w.correct(bill)
    assert said(typed(w, hour=hour)) == COUNTS
    draft = w.again(fix)
    assert w.now(bill)["payments"] == bill["payments"], "the money stays on the bill that is issued until the other one takes its place"
    return draft, w.issue(draft)


@pytest.mark.parametrize("part", ["0.25", "0.50"])
def test_a_part_was_paid_and_the_rest_of_the_new_sum_is_asked_for(early, part):  # noqa: F811
    w = early  # noqa: F811
    first = w.issue(w.draft())
    got = (Decimal(first["total"]) * Decimal(part)).quantize(ONE)
    first = pay(w, first, got)
    _draft, fixed = with_the_reading(w, first)
    assert got < Decimal(fixed["total"]) < Decimal(first["total"])
    assert (fixed["state"], money(fixed)) == ("issued", (f"{got:.2f}", f"{Decimal(fixed['total']) - got:.2f}", None))
    assert (w.now(first)["state"], pay(w, fixed, Decimal(fixed["payments"]["left"]))["state"]) == ("void", "paid")


@pytest.mark.parametrize("short", ["0.00", "1.00"], ids=["all of it was paid", "nearly all of it"])
def test_more_was_paid_than_the_new_sum_and_the_difference_is_the_customers(early, short):  # noqa: F811
    w = early  # noqa: F811
    first = w.issue(w.draft())
    got = Decimal(first["total"]) - Decimal(short)
    first = pay(w, first, got)
    _draft, fixed = with_the_reading(w, first)
    back = got - Decimal(fixed["total"])
    assert back > 0
    p = fixed["payments"]
    assert (p["received"], Decimal(p["left"]), Decimal(p["to_refund"])) == (f"{got:.2f}", 0, back)
    assert Decimal(pay(w, fixed, back)["payments"]["to_refund"] or 0) == 0, "it was given back, and that is written once"


def test_the_correction_is_deleted_and_the_payment_is_where_it_was(early):  # noqa: F811
    w = early  # noqa: F811
    first = pay(w, w.issue(w.draft()), 10 * ONE)
    fix = w.correct(first)
    assert said(typed(w)) == COUNTS
    fix = w.again(fix)
    r = w.c.delete(f"{w.api}/bills/{fix['id']}", params={"row_version": fix["row_version"]})
    assert r.status_code == 204, r.text
    assert (w.now(first)["total"], w.now(first)["payments"]) == (first["total"], first["payments"])


def test_a_bill_that_a_credit_paid_gives_back_what_it_does_not_need(w):  # noqa: F811
    """More than the second bill was received above the first, so the second asked for nothing. With the reading of hour 240 it is smaller, and what it does not
    need any more is the customer's again, on the first bill."""
    w.until(LAST)
    report(w, REPORTS)
    first = w.issue(w.draft())
    first = pay(w, first, Decimal(first["total"]) * 2)
    second = w.issue(w.draft(SECOND))
    whole, over = Decimal(second["total"]), Decimal(first["total"])
    assert (second["state"], Decimal(second["credit"]["total"])) == ("paid", whole) and whole < over
    _draft, fixed = with_the_reading(w, w.now(second), hour=240)
    p = fixed["payments"]
    assert Decimal(fixed["total"]) < whole
    assert (Decimal(p["credit_in"]), Decimal(p["left"]), Decimal(p["to_refund"] or 0)) == (Decimal(fixed["total"]), 0, 0)
    assert Decimal(w.now(first)["payments"]["over"]) == over - Decimal(fixed["total"])
