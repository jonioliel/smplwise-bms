"""PRICE-MOVED-BACK-2810: a price that is corrected and moved back into days that were billed already is replaced by the corrected one.

The corrected price begins after the last bill, and the one before the correction is in force on no day. The world is of
test_customer_turnover_2780 (17 September 2026, noon; 0.50 a kWh since 1 January); every name and number is invented."""
from __future__ import annotations

import pytest
from tenants_gate_world import API
from test_customer_turnover_2780 import WATER, w, water  # noqa: F401 - the world is a fixture

ENERGY = f"{API}/energy"
BILLED = {"from": "2026-09-01", "to": "2026-09-09"}


def version(w, price: str, day: str, expect: int = 200, **more) -> dict:  # noqa: F811
    return w.ask("POST", f"{ENERGY}/tariffs/{w.tariff}/versions", {"price": price, "price_mode": "ex_vat", "effective_from": day, **more}, expect=expect)


def prices(tariff: dict, field: str = "price") -> list[tuple]:
    return sorted((v["effective_from"], float(v[field]), v["id"]) for v in tariff["versions"])


@pytest.mark.parametrize("wrong_from", ["2026-09-20", "2026-09-10"], ids=["after the bill", "on the day after the bill"])
def test_a_price_that_is_corrected_and_moved_back(w, wrong_from):  # noqa: F811
    """6.00 was typed for 0.60; there are bills until the 9th, and the price is asked for from the 1st: it is 0.60 from the 10th on, for good."""
    w.issue(w.draft(w.acc["id"], BILLED))
    [first, wrong] = prices(version(w, "6.0000", wrong_from, expect=201))
    done = version(w, "0.6000", "2026-09-01", replace_version_id=wrong[2], confirm=True)
    assert (done["plan"]["kind"], done["plan"]["applies_from"]) == ("later_only", "2026-09-10")
    assert prices(done) == [first, ("2026-09-10", 0.6, wrong[2])]


def test_a_price_is_not_moved_back_over_another_one(w):  # noqa: F811
    """Then the one between them would be in force from its own day on, and the corrected price only until then: it is refused, and nothing changes."""
    w.issue(w.draft(w.acc["id"], BILLED))
    version(w, "0.6000", "2026-10-20", expect=201)
    [_first, _between, wrong] = had = prices(version(w, "0.7000", "2026-11-01", expect=201))
    refused = version(w, "0.7500", "2026-09-01", expect=409, replace_version_id=wrong[2], confirm=True)
    assert refused["code"] == "version_between"
    [tariff] = [t for t in w.ask("GET", f"{ENERGY}/tariffs")["items"] if t["id"] == w.tariff]
    assert prices(tariff) == had
    # not over it: the day after the last bill, or any day after the other price, is accepted
    done = version(w, "0.7500", "2026-10-25", replace_version_id=wrong[2], confirm=True)
    assert [x[:2] for x in prices(done)] == [("2026-01-01", 0.5), ("2026-10-20", 0.6), ("2026-10-25", 0.75)]


def test_a_price_that_was_billed_stays(w):  # noqa: F811
    """0.50 is on the bill: the corrected one is added after it."""
    [tariff] = [t for t in w.ask("GET", f"{ENERGY}/tariffs")["items"] if t["id"] == w.tariff]
    [first] = prices(tariff)
    w.issue(w.draft(w.acc["id"], BILLED))
    done = version(w, "0.6000", "2026-01-01", confirm=True)
    assert prices(done)[0] == first and [x[:2] for x in prices(done)[1:]] == [("2026-09-10", 0.6)]


def test_water_refuses_the_move_and_leaves_one_price(w, water):  # noqa: F811
    """Water has no plan: a move into days that were billed is refused, and a move to the day after them replaces the price."""
    w.issue(w.draft(water["id"], BILLED, base=WATER), WATER)
    tid = w.ask("GET", f"{WATER}/tariffs")["items"][0]["id"]
    [first, wrong] = prices(w.ask("POST", f"{WATER}/tariffs/{tid}/versions", {"water_price": "100.00", "sewage_price": "5.00", "price_mode": "ex_vat",
                                                                           "effective_from": "2026-09-20"}, expect=201), "water_price")
    put_right = {"water_price": "11.00", "sewage_price": "5.00", "price_mode": "ex_vat"}
    refused = w.c.patch(f"{WATER}/tariffs/{tid}/versions/{wrong[2]}", json={**put_right, "effective_from": "2026-09-01"})
    assert refused.status_code == 409 and refused.json()["code"] == "tariff_period_sealed", refused.text
    done = w.ask("PATCH", f"{WATER}/tariffs/{tid}/versions/{wrong[2]}", {**put_right, "effective_from": "2026-09-10"})
    assert prices(done, "water_price") == [first, ("2026-09-10", 11.0, wrong[2])]
