"""BILL-CORRECTED-LIST-2820 (docs/changes/BILL-CORRECTED-LIST-2820.md): what the lists say of a bill that corrects a paid one. The tile "paid" keeps the money that was
paid, and says beside it the sum after the correction and the difference. The customers say what is to refund and what is to add. Refunds and additions are two
numbers and never one, and only when there is such a bill.

By hand: 743.40 were marked as paid and the correction is 460.20, so 283.20 are to refund. Beside it a neighbour paid 100.00 for a bill that is 150.00 now, so
50.00 are to add, and paid 548.21 for a bill nobody corrected. Paid: 743.40 + 100.00 + 548.21 = 1391.61. After the corrections: 460.20 + 150.00 + 548.21 = 1158.41, and
1391.61 - 283.20 + 50.00 = 1158.41."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, ELI, NOV, OCT, WATER, build, close  # noqa: E402

TABLES = {"/energy": "energy_bills", WATER: "water_bills"}
BOTH = pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def of(w, base: str, bill: dict, total: str) -> dict:
    w.sql(f"UPDATE {TABLES[base]} SET total = ? WHERE id = ?", total, bill["id"])
    return bill


def paid(w, base: str, total: str, period=OCT, who: str = DANA) -> dict:
    bill = of(w, base, w.bill(who, period) if base == "/energy" else w.water_bill(who, period), total)
    w.paid(bill, base)
    return bill


def corrected(w, base: str, before: str, now: str, period=OCT, who: str = DANA) -> dict:
    return of(w, base, w.correct(paid(w, base, before, period, who), base), now)


def tiles(w) -> dict:
    return w.api("GET", f"{WATER}/bills")["sums"]


def water_row(w, who: str = DANA) -> dict:
    [row] = [c for c in w.api("GET", f"{WATER}/customers")["items"] if c["name"] == who]
    return {k: row[k] for k in ("open_balance", "to_refund", "to_add") if k in row}


# ---------------------------------------------------------------- the tile

def test_the_tile_keeps_what_was_paid_and_says_the_refund(w):
    corrected(w, WATER, "743.40", "460.20")
    assert tiles(w) == {"open": "0.00", "paid": "743.40", "corrected": {"paid": "460.20", "to_refund": "283.20"}}


def test_the_tile_says_what_is_to_add(w):
    corrected(w, WATER, "460.20", "743.40")
    assert tiles(w) == {"open": "283.20", "paid": "460.20", "corrected": {"paid": "743.40", "to_add": "283.20"}}


def test_refunds_and_additions_of_different_customers_stand_apart(w):
    corrected(w, WATER, "743.40", "460.20")
    corrected(w, WATER, "100.00", "150.00", who=ELI)
    paid(w, WATER, "548.21", NOV)
    assert tiles(w) == {"open": "50.00", "paid": "1391.61", "corrected": {"paid": "1158.41", "to_refund": "283.20", "to_add": "50.00"}}


def test_without_such_a_bill_the_tile_is_as_it_was(w):
    paid(w, WATER, "548.21")
    of(w, WATER, w.water_bill(DANA, NOV), "300.00")
    assert tiles(w) == {"open": "300.00", "paid": "548.21"}


def test_a_correction_without_a_difference_adds_nothing_to_the_tile(w):
    corrected(w, WATER, "460.20", "460.20")
    assert tiles(w) == {"open": "0.00", "paid": "460.20"}


def test_once_the_correction_is_marked_the_tile_counts_it(w):
    """The mark does not say whether the 283.20 went back, so they are still told: 743.40 - 460.20."""
    w.paid(corrected(w, WATER, "743.40", "460.20"), WATER)
    assert tiles(w) == {"open": "0.00", "paid": "460.20", "refund_marked": "283.20"}


def test_an_addition_that_was_marked_leaves_nothing_to_tell(w):
    w.paid(corrected(w, WATER, "460.20", "743.40"), WATER)
    assert tiles(w) == {"open": "0.00", "paid": "743.40"}


def test_a_marked_refund_is_told_also_after_the_next_correction(w):
    """743.40 paid, 460.20 marked, 500.00 now: 283.20 were to refund and 39.80 are to add. They are not one number."""
    first = corrected(w, WATER, "743.40", "460.20")
    w.paid(first, WATER)
    of(w, WATER, w.correct(first, WATER), "500.00")
    assert tiles(w) == {"open": "39.80", "paid": "460.20", "corrected": {"paid": "500.00", "to_add": "39.80"}, "refund_marked": "283.20"}


@BOTH
def test_the_card_tells_the_refund_of_a_correction_that_was_marked(w, base):
    w.paid(corrected(w, base, "743.40", "460.20"), base)
    card = w.api("GET", f"/customers/{w.customers[DANA]['id']}/parts")["bills"]
    [item] = card["items"]
    assert (item["state"], item["total"], item["refund_marked"], "difference" in item) == ("paid", "460.20", "283.20", False)
    assert (card["to_pay"], "to_refund" in card) == ("0.00", False)


def test_by_the_setting_the_bill_is_to_pay_and_the_money_that_was_paid_stays(w):
    """The correction asks for its whole sum as any bill, so the lists say no difference; the 743.40 were still paid."""
    w.api("PUT", "/energy/billing-settings", {"paid_correction_to_pay": True})
    corrected(w, WATER, "743.40", "460.20")
    assert tiles(w) == {"open": "460.20", "paid": "743.40"}


def test_by_the_setting_too_a_marked_refund_leaves_a_trace(w):
    w.api("PUT", "/energy/billing-settings", {"paid_correction_to_pay": True})
    w.paid(corrected(w, WATER, "743.40", "460.20"), WATER)
    assert tiles(w) == {"open": "0.00", "paid": "460.20", "refund_marked": "283.20"}


# ---------------------------------------------------------------- the customers

@BOTH
@pytest.mark.parametrize(("before", "now", "to_pay", "side"), [("743.40", "460.20", "0.00", {"to_refund": "283.20"}), ("460.20", "743.40", "283.20", {"to_add": "283.20"}),
                                                              ("460.20", "460.20", "0.00", {})], ids=["to refund", "to add", "no difference"])
def test_the_customer_is_told_the_difference_wherever_he_is(w, base, before, now, to_pay, side):
    corrected(w, base, before, now)
    card = w.api("GET", f"/customers/{w.customers[DANA]['id']}/parts")["bills"]
    [row] = [c for c in w.api("GET", "/customers/overview")["items"] if c["name"] == DANA]
    unit = w.api("GET", f"/customers/units/{w.g.ids['a5']}")["bills"]
    for said in (card, row["bills"], unit):
        assert {k: said[k] for k in ("to_pay", "to_refund", "to_add") if k in said} == {"to_pay": to_pay, **side}
    [item] = card["items"]
    assert item["difference"] == {"to_refund": "-283.20", "to_add": "283.20"}.get(next(iter(side), ""), "0.00")
    if base == WATER:
        assert water_row(w) == {"open_balance": to_pay, **side}


def test_a_refund_and_an_addition_of_one_customer_are_two_numbers(w):
    corrected(w, "/energy", "743.40", "460.20")
    corrected(w, WATER, "100.00", "150.00")
    card = w.api("GET", f"/customers/{w.customers[DANA]['id']}/parts")["bills"]
    assert (card["to_pay"], card["to_refund"], card["to_add"]) == ("50.00", "283.20", "50.00")


def test_the_neighbour_is_told_nothing_of_it(w):
    corrected(w, WATER, "743.40", "460.20")
    of(w, WATER, w.water_bill(ELI, OCT), "300.00")
    assert water_row(w, ELI) == {"open_balance": "300.00"}
