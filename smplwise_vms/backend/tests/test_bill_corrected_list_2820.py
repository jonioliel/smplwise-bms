"""BILL-CORRECTED-LIST-2820: what the office's lists count of a bill that corrects a paid one. Not built: it waits for the owner's word (docs/changes/BILL-CORRECTED-LIST-2820.md).
The numbers are the ones of the proposal, so these tests fail today, and are marked so.

By hand: a bill of 743.40 was marked as paid, and its correction is 460.20. Nothing is to pay, and 283.20 are to refund. The other way round, 460.20 were paid and the
correction is 743.40: 283.20 are to pay. Today both corrections are counted whole."""
from __future__ import annotations

import sys
from decimal import Decimal
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, OCT, WATER, build, close  # noqa: E402

TABLES = {"/energy": "energy_bills", WATER: "water_bills"}
WAITS = pytest.mark.xfail(strict=True, reason="BILL-CORRECTED-LIST-2820 waits for the owner's decision")


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def _corrected(w, base: str, paid: str, now: str) -> dict:
    """A bill of `paid` that was marked, and its correction of `now`."""
    bill = w.bill(DANA, OCT) if base == "/energy" else w.water_bill(DANA, OCT)
    w.sql(f"UPDATE {TABLES[base]} SET total = ? WHERE id = ?", paid, bill["id"])
    w.paid(bill, base)
    new = w.correct(bill, base)
    w.sql(f"UPDATE {TABLES[base]} SET total = ? WHERE id = ?", now, new["id"])
    return new


@WAITS
@pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])
@pytest.mark.parametrize("paid,now,left", [("743.40", "460.20", "0.00"), ("460.20", "743.40", "283.20")], ids=["to refund", "to add"])
def test_the_customer_owes_only_the_difference(w, base, paid, now, left):
    _corrected(w, base, paid, now)
    bills = w.api("GET", f"/customers/{w.customers[DANA]['id']}/parts")["bills"]
    assert Decimal(bills["to_pay"]) == Decimal(left)


@WAITS
def test_the_sums_of_the_water_bills(w):
    _corrected(w, WATER, "743.40", "460.20")
    sums = w.api("GET", f"{WATER}/bills")["sums"]
    [row] = [c for c in w.api("GET", f"{WATER}/customers")["items"] if c["name"] == DANA]
    assert (sums["open"], sums["paid"], row["open_balance"]) == ("0.00", "743.40", "0.00")
