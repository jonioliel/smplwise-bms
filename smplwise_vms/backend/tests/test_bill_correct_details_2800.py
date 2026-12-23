"""BILL-CORRECT-CUSTOMER-2800: a draft has one customer, in the record and on the paper, also after the account passed to another one by an
edit; his details are of today, and the draft says what changed. `test_bill_correct_customer_2800` holds the rule whose a correction is.

An account can pass on by editing it while the customers are off. Electricity and water, on the worlds of test_bill_draft_cleanup_2800; the
turnover is in test_turnover_correction_2800. All data is made up."""
from __future__ import annotations

import json

import pytest
from test_bill_draft_cleanup_2800 import Bills, app, bills, w  # noqa: F401 - the fixtures

RUTH = "רות אלמוג"


def passes_to_ruth(b: Bills, **more) -> dict:
    ruth = b.post("/customers", {"name": RUTH, "address": "רחוב לדוגמה 2"}, 201)
    account = b.c.get(f"{b.base}/accounts/{b.aid}").json()
    r = b.c.patch(f"{b.base}/accounts/{b.aid}", json={"base_revision": account["revision"], "customer_id": ruth["id"], **more})
    assert r.status_code == 200 and r.json()["customer"]["id"] == ruth["id"], r.text
    return ruth


def again(b: Bills, bill: dict) -> dict:
    return b.post(f"/bills/{bill['id']}/recalculate", {"row_version": bill["row_version"]})


def whose(bill: dict) -> tuple[str, str, str]:
    """The record, and the two places on the paper."""
    return bill["customer"]["id"], bill["snapshot"]["customer"]["id"], bill["snapshot"]["customer"]["name"]


def moves(b: Bills, bill: dict, **fields) -> None:
    """Something changes on the card of the customer of a bill."""
    card = b.c.get(f"{b.base}/customers/{bill['customer']['id']}").json()
    r = b.c.patch(f"{b.base}/customers/{card['id']}", json={"base_revision": card["revision"], **fields})
    assert r.status_code == 200, r.text


@pytest.mark.parametrize("step", ["the draft", "computed again", "issued"])
def test_a_correction_after_the_account_passed_by_an_edit_is_of_the_customer_of_the_bill(bills, step):  # noqa: F811
    b: Bills = bills("off")
    bill = b.issue(b.drafted())
    ruth = passes_to_ruth(b, name="של רות")
    shown = b.correction(bill)
    if step != "the draft":
        shown = again(b, shown)
    if step == "issued":
        shown = b.issue(shown)
    assert whose(shown) == whose(bill) and ruth["id"] not in whose(shown)
    assert RUTH not in json.dumps(shown["snapshot"], ensure_ascii=False) and "של רות" not in json.dumps(shown["snapshot"], ensure_ascii=False)


@pytest.mark.parametrize("step", ["computed again", "issued"])
def test_a_draft_that_was_made_before_the_edit_has_one_customer_in_the_record_and_on_the_paper(bills, step):  # noqa: F811
    b: Bills = bills("off")
    draft = b.drafted()
    ruth = passes_to_ruth(b)
    shown = b.issue(draft) if step == "issued" else again(b, draft)
    assert whose(shown) == whose(draft)
    if step != "issued":
        assert shown["account_customer"] == {"id": ruth["id"], "name": RUTH}, "the page says whose the account is today"
        b.c.delete(f"{b.base}/bills/{shown['id']}", params={"row_version": shown["row_version"]})
        fresh = b.drafted()
        assert whose(fresh) == (ruth["id"], ruth["id"], RUTH) and "account_customer" not in fresh, "a new draft is of who has the account"


def test_the_details_are_of_today_and_the_draft_says_what_changed(bills):  # noqa: F811
    b: Bills = bills("off")
    bill = b.issue(b.drafted())
    assert b.correction(bill)["changed_details"] == []
    was = bill["snapshot"]["customer"]
    [open_one] = [x for x in b.c.get(f"{b.base}/bills", params={"account_id": b.aid}).json()["items"] if x["state"] == "draft"]
    moves(b, bill, address="רחוב לדוגמה 9", tax_id="000000018")
    fix = again(b, open_one)
    assert (fix["snapshot"]["customer"]["address"], fix["snapshot"]["customer"]["tax_id"]) == ("רחוב לדוגמה 9", "000000018")
    assert fix["changed_details"] == [{"field": "address", "was": was["address"], "now": "רחוב לדוגמה 9"}, {"field": "tax_id", "was": "", "now": "000000018"}]
    done = b.issue(fix)
    assert "changed_details" not in done and done["snapshot"]["customer"]["address"] == "רחוב לדוגמה 9"
    assert b.c.get(f"{b.base}/bills/{bill['id']}").json()["snapshot"]["customer"] == was, "the bill that was replaced keeps its own"


def test_a_correction_for_a_customer_who_was_deleted_keeps_the_printed_details(bills):  # noqa: F811
    """His card is erased when it is deleted, and it can be once he has no account."""
    b: Bills = bills("off")
    bill = b.issue(b.drafted())
    passes_to_ruth(b)
    card = b.c.get(f"{b.base}/customers/{bill['customer']['id']}").json()
    r = b.c.delete(f"{b.base}/customers/{card['id']}", params={"base_revision": card["revision"]})
    assert r.status_code in (200, 204), r.text
    fix = again(b, b.correction(bill))
    assert fix["snapshot"]["customer"] == bill["snapshot"]["customer"] and fix["changed_details"] == []
    assert b.issue(fix)["snapshot"]["customer"] == bill["snapshot"]["customer"]


def test_a_correction_of_the_price_computes_the_draft_for_the_same_customer(bills):  # noqa: F811
    b: Bills = bills("off")
    draft = b.drafted()
    passes_to_ruth(b)
    tariff = draft["snapshot"]["account"]["tariff"]["id"]
    [version] = next(t for t in b.c.get(f"{b.base}/tariffs").json()["items"] if t["id"] == tariff)["versions"]
    if b.kind == "energy":
        b.post(f"/tariffs/{tariff}/versions", {"effective_from": "2026-01-01", "price": "0.6000", "price_mode": "ex_vat", "replace_version_id": version["id"], "confirm": True})
    else:
        r = b.c.patch(f"{b.base}/tariffs/{tariff}/versions/{version['id']}", json={"effective_from": "2026-01-01", "water_price": "11.00", "sewage_price": "5.10"})
        assert r.status_code == 200, r.text
    shown = b.c.get(f"{b.base}/bills/{draft['id']}").json()
    assert shown["total"] != draft["total"] and whose(shown) == whose(draft)
