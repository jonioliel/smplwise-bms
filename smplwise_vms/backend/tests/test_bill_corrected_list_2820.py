"""BILL-CORRECTED-LIST-2820: the tile "paid" of the water bills keeps what was marked, also when the paid bill is corrected. Not built: it waits for the owner's word
(docs/changes/BILL-CORRECTED-LIST-2820.md), so this test fails today, and is marked so. What the customer owes is built in BILL-PAID-DIFFERENCE-2820 and tested there.

By hand: a bill of 743.40 was marked as paid, and its correction is 460.20. 743.40 were paid. Today the tile says 0.00, as the bill that was paid is replaced."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, OCT, WATER, build, close  # noqa: E402


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


@pytest.mark.xfail(strict=True, reason="BILL-CORRECTED-LIST-2820 waits for the owner's decision")
def test_the_tile_of_what_was_paid_keeps_it(w):
    bill = w.water_bill(DANA, OCT)
    w.sql("UPDATE water_bills SET total = '743.40' WHERE id = ?", bill["id"])
    w.paid(bill, WATER)
    new = w.correct(bill, WATER)
    w.sql("UPDATE water_bills SET total = '460.20' WHERE id = ?", new["id"])
    assert w.api("GET", f"{WATER}/bills")["sums"]["paid"] == "743.40"
