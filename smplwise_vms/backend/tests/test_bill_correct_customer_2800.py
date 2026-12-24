"""BILL-CORRECT-CUSTOMER-2800: a corrected bill is of the customer the first bill was made for, also when another customer has the account by
now - the draft, a recalculation of it, and the number it gets. What is written of him on the paper is what his card says today. Every
name, number and reading is invented."""
from __future__ import annotations

import json
import uuid

import pytest
from tenants_gate_world import API, set_switch
from test_customer_turnover_2780 import AUGUST, OLD, WATER, month_is_over, w, water  # noqa: F401 - fixtures

ENERGY = f"{API}/energy"


def passes_on(w, account: dict, base: str) -> str:  # noqa: F811
    """The account is Ruth's from now on, as it may be since before the customers were turned on: while they are, it is refused."""
    other = w.customer("רות אלמוג")["billing"]["id"]
    set_switch(w.db, "customers.enabled", False)
    now = w.ask("GET", f"{base}/accounts/{account['id']}")
    w.ask("PATCH", f"{base}/accounts/{account['id']}", {"base_revision": now["revision"], "customer_id": other})
    set_switch(w.db, "customers.enabled", True)
    return other


@pytest.mark.parametrize("base, table", [(ENERGY, "energy_bills"), (WATER, "water_bills")])
def test_a_bill_that_is_corrected_stays_of_the_customer_it_was_made_for(w, water, base, table):  # noqa: F811
    month_is_over(w)
    account = w.acc if base == ENERGY else water
    first = w.august if base == ENERGY else w.issue(w.draft(water["id"], {"from": "2026-09-01", "to": "2026-09-30"}, base), base)
    passes_on(w, account, base)
    dana = w.old["billing"]["id"]
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_customers SET address = 'רחוב חדש 7', tax_id = '000000083' WHERE id = ?", (dana,))

    def whose(bill_id: str) -> tuple[str, ...]:
        with w.db.connection(mode="read") as conn:
            row = conn.execute(f"SELECT customer_id, snapshot_json FROM {table} WHERE id = ?", (bill_id,)).fetchone()
        paper = json.loads(row["snapshot_json"])["customer"]
        return row["customer_id"], paper["id"], paper["name"], paper["address"], paper["tax_id"]

    hers = (dana, dana, OLD, "רחוב חדש 7", "000000083")
    draft = w.ask("POST", f"{base}/bills/{first['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
    assert whose(draft["id"]) == hers
    again = w.ask("POST", f"{base}/bills/{draft['id']}/recalculate", {"row_version": draft["row_version"]})
    assert whose(draft["id"]) == hers
    w.issue(again, base)
    assert whose(draft["id"]) == hers
    assert whose(first["id"])[:3] == hers[:3]


def test_a_new_bill_is_of_the_customer_who_has_the_account(w):  # noqa: F811
    """Only a correction looks back."""
    other = passes_on(w, w.acc, ENERGY)
    month_is_over(w)
    bill = w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-30"})
    assert bill["snapshot"]["customer"]["id"] == other
    assert AUGUST["to"] < bill["snapshot"]["period"]["from"]
