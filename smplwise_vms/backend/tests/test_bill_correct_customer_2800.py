"""BILL-CORRECT-CUSTOMER-2800: a correction is a bill of the customer it corrects, whoever has the account today.

An account can pass to another customer by editing it while the customers are off. Electricity and water, on the worlds of
test_bill_draft_cleanup_2800; the turnover is in test_turnover_correction_2800. All data is made up."""
from __future__ import annotations

import pytest
from test_bill_draft_cleanup_2800 import Bills, app, bills, w  # noqa: F401 - the fixtures

RUTH = "רות אלמוג"


@pytest.mark.parametrize("step", ["the draft", "computed again", "issued"])
def test_a_correction_after_the_account_passed_by_an_edit_is_of_the_customer_of_the_bill(bills, step):  # noqa: F811
    b: Bills = bills("off")
    bill = b.issue(b.drafted())
    ruth = b.post("/customers", {"name": RUTH, "address": "רחוב לדוגמה 2"}, 201)
    account = b.c.get(f"{b.base}/accounts/{b.aid}").json()
    r = b.c.patch(f"{b.base}/accounts/{b.aid}", json={"base_revision": account["revision"], "customer_id": ruth["id"]})
    assert r.status_code == 200 and r.json()["customer"]["id"] == ruth["id"], r.text

    shown = b.correction(bill)
    if step != "the draft":
        shown = b.post(f"/bills/{shown['id']}/recalculate", {"row_version": shown["row_version"]})
    if step == "issued":
        shown = b.issue(shown)
    assert bill["customer"]["id"] != ruth["id"]
    assert (shown["customer"]["id"], shown["snapshot"]["customer"]["name"]) == (bill["customer"]["id"], bill["snapshot"]["customer"]["name"])
