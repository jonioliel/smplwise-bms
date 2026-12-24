"""BILL-PAPER-2790: the history of an account, the comparison and the chart on the paper begin with the account when one of its meters was on
an earlier account of another customer - with the customers' module on or off. A bill that was issued does not change. Every name, number
and reading is invented."""
from __future__ import annotations

import pytest
from tenants_gate_world import API, set_switch
from test_customer_turnover_2780 import NOW, WATER, month_is_over, moved_in, printed, w, water  # noqa: F401 - fixtures

ENERGY = f"{API}/energy"


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_with_the_customers_off_an_account_begins_with_itself_too(w, water, base):  # noqa: F811
    account = moved_in(w, base)
    month_is_over(w)
    set_switch(w.db, "customers.enabled", False)
    got = w.ask("GET", f"{base}/accounts/{account['id']}/history")
    assert [p["from"] for p in got["periods"]][:1] == ["2026-09-11"], [p["from"] for p in got["periods"]]
    bill = w.draft(account["id"], {"from": "2026-09-11", "to": "2026-09-30"}, base)
    if base == ENERGY:
        assert got["comparison"]["previous"] == [] and got["comparison"]["same_period_last_year"] is None
        assert bill["snapshot"]["history"]["previous"] == [] and "chartbox\"" not in printed(bill)


def test_an_account_of_the_same_customer_keeps_what_was_before_it(w):  # noqa: F811
    """A second account of one customer on a meter - another price, another cycle - goes on with the days of the first."""
    w.ask("PATCH", f"{ENERGY}/accounts/{w.acc['id']}", {"base_revision": w.ask("GET", f"{ENERGY}/accounts/{w.acc['id']}")["revision"], "status": "paused"})
    set_switch(w.db, "customers.enabled", False)
    again = w.account(w.old, "[מונה 5]", "חשמל 5 במחיר אחר", first="2026-09-01")
    month_is_over(w)
    assert w.ask("GET", f"{ENERGY}/accounts/{again['id']}/history")["periods"][0]["from"] == "2026-08-01"
    assert [p["from"] for p in w.draft(again["id"], {"from": "2026-09-01", "to": "2026-09-30"})["snapshot"]["history"]["previous"]] == ["2026-08-01"]


def test_a_stay_is_not_read_while_the_customers_are_off(w):  # noqa: F811
    """Dana holds the unit from January; with the customers off nothing about her stay is asked."""
    w.r.add_meter("m8", "מונה מחסן")
    w.r.linear("m8", w.r.m["m5"].readings[0][0], NOW, 0, 1000)
    account = w.account(w.old, "[מונה מחסן]", "מחסן", first="2026-09-01")
    with w.db.connection() as conn:
        conn.execute("UPDATE customer_holdings SET starts_on = '2026-09-01'")
    month_is_over(w)
    first = lambda: w.ask("GET", f"{ENERGY}/accounts/{account['id']}/history")["periods"][0]["from"]  # noqa: E731
    assert first() == "2026-09-01"
    set_switch(w.db, "customers.enabled", False)
    assert first() == "2026-08-01"


def test_a_bill_that_was_issued_does_not_change(w):  # noqa: F811
    set_switch(w.db, "customers.enabled", True)
    account = moved_in(w, ENERGY)
    month_is_over(w)
    bill = w.issue(w.draft(account["id"], {"from": "2026-09-11", "to": "2026-09-30"}))
    set_switch(w.db, "customers.enabled", False)
    after = w.ask("GET", f"{ENERGY}/bills/{bill['id']}")
    assert (after["snapshot"], after["snapshot_sha256"]) == (bill["snapshot"], bill["snapshot_sha256"])
