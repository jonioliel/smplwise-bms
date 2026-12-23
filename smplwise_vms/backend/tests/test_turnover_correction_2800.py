"""BILL-DRAFT-CLEANUP-2800 around a turnover: the account stays with whoever left, and so does a correction of a
bill of it; the days on no bill, who may answer about them, and what the turnover asks then. Electricity and water. All data is made up."""
from __future__ import annotations

import uuid

import pytest
from conftest import as_user
from test_customer_turnover_2780 import API, NEW, OLD, WATER, printed, w, water, with_permissions  # noqa: F401 - the fixtures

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


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_who_may_not_see_bills_reads_the_days_without_the_reason(w, water, base):  # noqa: F811
    aid = water["id"] if base == WATER else w.acc["id"]
    bill = w.issue(w.draft(aid, WEEK, base=base), base=base)
    w.ask("POST", f"{base}/bills/{bill['id']}/void", {"row_version": bill["row_version"], "reason": "טעות"})
    status, url = f"{base}/accounts/{aid}/status", f"{base}/accounts/{aid}/days-without-bill"
    reader = with_permissions(w, "rina", ["energy.view", "energy.manage", "water.view", "water.manage"])
    assert w.ask("GET", status, user=reader)["billing_gaps"] == [{**WEEK, "cancelled": True}]
    for call in (lambda: w.c.post(url, json={**WEEK, "reason": "ויתור"}, headers=as_user(reader)), lambda: w.c.delete(url, params=WEEK, headers=as_user(reader))):
        assert call().status_code == 403
    w.ask("POST", url, {**WEEK, "reason": "הדירה הייתה ריקה"})
    seen = w.ask("GET", status, user=reader)
    assert seen["billing_gaps"] == [] and "days_given_up" not in seen and "ריקה" not in str(seen)
    assert w.ask("GET", status)["days_given_up"][0]["reason"] == "הדירה הייתה ריקה"


def test_a_turnover_does_not_ask_again_about_days_that_were_given_up(w):  # noqa: F811
    """August was billed and cancelled; nobody wants a bill for it."""
    w.issue(w.draft(w.acc["id"], WEEK))
    w.ask("POST", f"{ENERGY}/bills/{w.august['id']}/void", {"row_version": w.august["row_version"], "reason": "טעות"})
    said = lambda: [{k: i["days"][k] for k in ("from", "to")} for i in w.preview()["missing"] if i["code"] == "unbilled_before"]  # noqa: E731
    august = {"from": "2026-08-01", "to": "2026-08-31"}
    assert said() == [august]
    w.ask("POST", f"{ENERGY}/accounts/{w.acc['id']}/days-without-bill", {**august, "reason": "הדירה הייתה ריקה"})
    assert said() == []
    w.save(accept=True)
    status = w.ask("GET", f"{ENERGY}/accounts/{w.acc['id']}/status")
    assert status["billing_gaps"] == [] and [g["from"] for g in status["days_given_up"]] == ["2026-08-01"]


def test_the_days_after_the_last_one_are_not_missing_on_the_account_of_who_left(w):  # noqa: F811
    """A bill can be made only for his own days, so the page offers no others."""
    bill = w.issue(w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-16"}))
    w.ask("POST", f"{ENERGY}/bills/{bill['id']}/void", {"row_version": bill["row_version"], "reason": "טעות"})
    done = w.save(accept=True)
    final = w.ask("GET", f"{ENERGY}/bills/{done['finals'][0]['bill_id']}")
    w.ask("DELETE", f"{ENERGY}/bills/{final['id']}?row_version={final['row_version']}", expect=204)
    [gap] = w.ask("GET", f"{ENERGY}/accounts/{w.acc['id']}/status")["billing_gaps"]
    assert gap == {"from": "2026-09-01", "to": "2026-09-14", "cancelled": True}
    assert w.draft(w.acc["id"], {"from": gap["from"], "to": gap["to"]})["customer"]["id"] == w.old["billing"]["id"]
