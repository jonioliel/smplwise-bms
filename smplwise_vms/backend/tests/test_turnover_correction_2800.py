"""BILL-CORRECT-CUSTOMER-2800, after a turnover: the account stays with whoever left, and so does a correction of a bill of it. Electricity
and water, for a customer who gets a new account and for one who had an account on the meter. All data is made up."""
from __future__ import annotations

import uuid

import pytest
from test_customer_turnover_2780 import API, NEW, OLD, WATER, printed, w, water  # noqa: F401 - the fixtures

ENERGY = f"{API}/energy"
RUTH = "רות אלמוג"
WEEK = {"from": "2026-09-01", "to": "2026-09-10"}


def whose(bill: dict) -> tuple:
    return bill["customer"]["id"], bill["snapshot"]["customer"], bill["period"]


@pytest.mark.parametrize("base", [ENERGY, WATER])
@pytest.mark.parametrize("way", ["a new customer", "an account he had"])
def test_after_a_turnover_a_correction_stays_with_who_left(w, water, base, way):  # noqa: F811
    aid = water["id"] if base == WATER else w.acc["id"]
    bill = w.issue(w.draft(aid, WEEK, base=base), base=base)
    change = {}
    if way == "an account he had":
        ruth, old = w.customer(RUTH), w.ask("GET", f"{base}/accounts/{aid}")
        w.ask("POST", f"{base}/accounts", {"name": "של רות", "customer_id": ruth["billing"]["id"], "formula": {"ast": old["formula"]["ast"]}, "tariff_id": old["tariff"]["id"],
                                           "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-01", "auto_mode": "off"}, expect=201)
        change = {"next": {"customer_id": ruth["id"], "contacts": [w.g.cards[NEW]["id"]]}}
    w.save(accept=True, **change)
    entered = w.next_card(RUTH if change else NEW)
    [his] = w.accounts(entered, base)
    assert his["id"] != aid
    first = w.issue(w.draft(his["id"], {"from": "2026-09-15", "to": "2026-09-16"}, base=base), base=base)
    theirs = w.bills(entered, base)

    fix = w.ask("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
    again = w.ask("POST", f"{base}/bills/{fix['id']}/recalculate", {"row_version": fix["row_version"]})
    done = w.issue(again, base)
    for step in (fix, again, done):
        assert whose(step) == whose(bill) and step["customer"]["id"] == w.old["billing"]["id"]
    assert done["number"] == f"{bill['number']}-2"
    if base == ENERGY:
        assert OLD in printed(done) and not [x for x in (NEW, RUTH) if x in printed(done)]
    assert w.bills(entered, base) == theirs and w.ask("GET", f"{base}/bills/{first['id']}") == first, "nothing of who entered changes"
