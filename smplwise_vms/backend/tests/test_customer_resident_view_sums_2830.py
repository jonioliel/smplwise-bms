"""RESIDENT-VIEW-SUMS-2830 (docs/changes/CUSTOMER-RESIDENT-VIEW-2830.md): the office is told the sums of a bill that the resident is told.

One bill for each thing that can happen to its money, and the two answers about it, whole, side by side. Every sum is by hand: the bill of October is
100.00, November as in test_bill_credit_2830. Every name and number is invented."""
from __future__ import annotations

import pytest
from resident_bills_world import DANA, build, close
from test_bill_credit_2830 import LEFT, NEXT, issue, over
from test_bill_paid_amount_2830 import BOTH, KINDS, bill, of, pay, resident, take_back
from test_customer_resident_view_2810 import one


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def regular(w, base):
    return bill(w, base)


def with_credit(w, base):
    over(w, base)
    return issue(w, base)


def in_part(w, base):
    b = bill(w, base)
    pay(w, base, b, "40.00")
    return b


def taken_back(w, base):
    b = bill(w, base)
    [p] = pay(w, base, b, "100.00")["payments"]["items"]
    take_back(w, base, b, p["id"])
    return b


def corrected_with_refund(w, base):
    """100.00, 110.00 received, 90.00 now: 20.00 to refund."""
    b = bill(w, base)
    pay(w, base, b, "110.00")
    return of(w, base, w.correct(b, base), "90.00")


SUMS = ("state", "total", "credit", "received", "received_on", "left", "payment_cancelled")
CASES = {
    regular: lambda base: ("to_pay", "100.00", None, "0.00", None, "100.00", False),
    with_credit: lambda base: ("to_pay", NEXT[base], "10.00", "0.00", None, LEFT[base], False),
    in_part: lambda base: ("to_pay", "100.00", None, "40.00", "2026-12-09", "60.00", False),
    taken_back: lambda base: ("to_pay", "100.00", None, "0.00", None, "100.00", True),
    corrected_with_refund: lambda base: ("corrected_after_payment", "90.00"),
}


@BOTH
@pytest.mark.parametrize("case", CASES, ids=lambda c: c.__name__)
def test_the_office_is_told_the_sums_that_the_resident_is_told(w, base, case):
    b = case(w, base)
    told = resident(w, base, b)
    [office] = [x for x in one(w)["bills"]["items"] if (x["kind"], x["id"]) == (KINDS[base], b["id"])]
    assert office == told, "every field of it"
    assert one(w)["bills"] == w.get(DANA), "and of the whole list"
    want = CASES[case](base)
    assert tuple(office[k] for k in SUMS[: len(want)]) == want
    assert (office["corrected"] or {}).get("difference") == ("-20.00" if case is corrected_with_refund else None)
