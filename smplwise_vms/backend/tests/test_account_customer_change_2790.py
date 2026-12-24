"""TURNOVER-SEAL-2790: an account with days of one customer does not pass to another one by editing it.

While the customers are on, an edit that changes the customer of an account is refused when the account has a bill of somebody else, or
when days of it are in a stay of its customer. The sentence says what to do instead, and that way works. All data is made up."""
from __future__ import annotations

import pytest
from tenants_gate_world import set_switch
from test_customer_turnover_2780 import API, AUGUST, NEW, OLD, OLD_TAX, PHONE_A, URL, WATER, w, water  # noqa: F401 - the fixtures

RUTH = "רות אלמוג"
ENERGY = f"{API}/energy"
FIRST_WEEK = {"from": "2026-09-01", "to": "2026-09-07"}


def patch(w, base: str, aid: str, expect: int = 200, **fields) -> dict:  # noqa: F811
    now = w.ask("GET", f"{base}/accounts/{aid}")
    return w.ask("PATCH", f"{base}/accounts/{aid}", {"base_revision": now["revision"], **fields}, expect=expect)


def move(w, base: str, aid: str, to: dict, expect: int = 200, **fields) -> dict:  # noqa: F811
    return patch(w, base, aid, expect, customer_id=to["billing"]["id"], **fields)


def of(w, water: dict, base: str) -> str:  # noqa: F811
    return water["id"] if base == WATER else w.acc["id"]


def refused(w, base: str, aid: str, to: dict, by: str) -> str:  # noqa: F811
    before = w.dump()
    r = move(w, base, aid, to, expect=409, name="שם אחר")
    assert (r["code"], r["details"]) == ("account_other_customer", {"by": by}) and w.dump() == before, "nothing of the edit is saved"
    assert [x for x in (OLD, RUTH, PHONE_A, OLD_TAX, "336.00") if x in str(r)] == []
    return r["user_message"]


@pytest.mark.parametrize("base", [ENERGY, WATER])
@pytest.mark.parametrize("state", ["draft", "issued", "paid"])
def test_an_account_with_a_bill_passes_with_the_turnover_only(w, water, base, state):  # noqa: F811
    aid = of(w, water, base)
    bill = w.draft(aid, FIRST_WEEK, base=base)
    if state != "draft":
        bill = w.issue(bill, base=base)
    if state == "paid":
        w.ask("POST", f"{base}/bills/{bill['id']}/paid", {"row_version": bill["row_version"]})
    ruth = w.customer(RUTH)
    assert "החלפת לקוח" in refused(w, base, aid, ruth, "turnover")
    w.ask("PUT", f"{API}/me/prefs", {"ui.lang": "en"})
    assert "Customer turnover" in refused(w, base, aid, ruth, "turnover")


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_days_of_a_stay_are_enough_without_any_bill(w, water, base):  # noqa: F811
    """No bill was made yet, and the days since the account began are of the customer who lives there."""
    w.ask("POST", f"{ENERGY}/bills/{w.august['id']}/void", {"row_version": w.august["row_version"], "reason": "טעות"})
    aid, ruth = of(w, water, base), w.customer(RUTH)
    text = refused(w, base, aid, ruth, "turnover")
    assert "נבחר בטעות" in text and "מוחקים את החשבון" in text

    old = w.ask("GET", f"{base}/accounts/{aid}")
    w.ask("DELETE", f"{base}/accounts/{aid}?base_revision={old['revision']}", expect=204)
    made = w.ask("POST", f"{base}/accounts", {"name": old["name"], "customer_id": ruth["billing"]["id"], "formula": {"ast": old["formula"]["ast"]}, "tariff_id": old["tariff"]["id"],
                                              "period_months": 1, "period_anchor_day": 1, "first_period_start": old["first_period_start"]}, expect=201)
    assert made["customer"]["id"] == ruth["billing"]["id"], "the way the sentence names for a wrong choice"


def test_the_turnover_is_the_way_the_sentence_names(w):  # noqa: F811
    ruth = w.customer(RUTH)
    refused(w, ENERGY, w.acc["id"], ruth, "turnover")
    w.save(next={"customer_id": ruth["id"], "contacts": [w.g.cards[NEW]["id"]]})
    assert [a["status"] for a in w.accounts(w.old)] == ["paused"]
    assert [(a["first_period_start"], a["status"]) for a in w.accounts(w.ask("GET", f"{URL}/{ruth['id']}"))] == [("2026-09-15", "active")]


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_without_a_place_the_sentence_names_a_way_that_works(w, water, base):  # noqa: F811
    """A shop that has only a billing card: there is no unit to turn over. The last bill, a rest and a new account, by hand."""
    shop, next_shop = w.customer("חנות לדוגמה"), w.customer("חנות אחרת")
    old = w.ask("GET", f"{base}/accounts/{of(w, water, base)}")
    body = {"name": "חנות", "formula": {"ast": old["formula"]["ast"]}, "tariff_id": old["tariff"]["id"], "period_months": 1, "period_anchor_day": 1}
    mine = w.ask("POST", f"{base}/accounts", {**body, "customer_id": shop["billing"]["id"], "first_period_start": "2026-09-01"}, expect=201)
    w.issue(w.draft(mine["id"], FIRST_WEEK, base=base), base=base)
    text = refused(w, base, mine["id"], next_shop, "new_account")
    assert "החלפת לקוח" not in text and all(x in text for x in ("מפיקים", "משהים", "חשבון חדש"))

    w.issue(w.draft(mine["id"], {"from": "2026-09-08", "to": "2026-09-14"}, base=base), base=base)
    patch(w, base, mine["id"], status="paused")
    new = w.ask("POST", f"{base}/accounts", {**body, "customer_id": next_shop["billing"]["id"], "first_period_start": "2026-09-15"}, expect=201)
    first = w.issue(w.draft(new["id"], {"from": "2026-09-15", "to": "2026-09-16"}, base=base), base=base)
    assert first["customer"]["id"] == next_shop["billing"]["id"] and first["period"]["from"] == "2026-09-15"


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_the_other_fields_of_an_account_with_bills_are_edited_as_before(w, water, base):  # noqa: F811
    """Also when the form sends the customer back as he is."""
    aid = of(w, water, base)
    w.issue(w.draft(aid, FIRST_WEEK, base=base), base=base)
    assert patch(w, base, aid, name="שם אחר")["name"] == "שם אחר"
    same = move(w, base, aid, w.old, name="עוד שם", auto_mode="draft")
    assert (same["name"], same["auto_mode"], same["customer"]["id"]) == ("עוד שם", "draft", w.old["billing"]["id"])


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_a_wrong_choice_on_an_empty_account_is_still_corrected(w, water, base):  # noqa: F811
    """He holds no place and nothing was billed, or only a bill that was cancelled."""
    wrong, right = w.customer(RUTH), w.customer("חנות אחרת")
    old = w.ask("GET", f"{base}/accounts/{of(w, water, base)}")
    made = w.ask("POST", f"{base}/accounts", {"name": "חנות", "customer_id": wrong["billing"]["id"], "formula": {"ast": old["formula"]["ast"]}, "tariff_id": old["tariff"]["id"],
                                              "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-01"}, expect=201)
    bill = w.issue(w.draft(made["id"], FIRST_WEEK, base=base), base=base)
    refused(w, base, made["id"], right, "new_account")
    w.ask("POST", f"{base}/bills/{bill['id']}/void", {"row_version": bill["row_version"], "reason": "הלקוח נבחר בטעות"})
    assert move(w, base, made["id"], right)["customer"]["id"] == right["billing"]["id"]


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_while_the_customers_are_off_nothing_changes(w, water, base):  # noqa: F811
    aid = of(w, water, base)
    w.issue(w.draft(aid, FIRST_WEEK, base=base), base=base)
    ruth = w.customer(RUTH)
    set_switch(w.db, "customers.enabled", False)
    assert move(w, base, aid, ruth)["customer"]["id"] == ruth["billing"]["id"]
    set_switch(w.db, "customers.enabled", True)
    assert move(w, base, aid, w.old)["customer"]["id"] == w.old["billing"]["id"], "back to whoever its bills are of"


def test_two_cards_of_one_person_are_still_joined(w):  # noqa: F811
    """The billing card is from before the customers were on. The account does not change its customer: the card in the place takes the
    billing card, with its bills."""
    set_switch(w.db, "customers.enabled", False)
    shop = w.ask("POST", f"{ENERGY}/customers", {"name": RUTH}, expect=201)
    account = w.account({"billing": {"id": shop["id"]}}, "[מונה 5]", name="חשמל רות", first="2026-08-01")
    draft = w.draft(account["id"], AUGUST)
    told = w.ask("GET", f"{ENERGY}/bills/{draft['id']}/before-issue")  # BILL-SAME-DAYS-WARN-2800: the August of this meter was billed to Dana already
    assert [(b["bill_id"], b["customer"]["name"], b["from"], b["to"]) for b in told["billed"]] == [(w.august["id"], OLD, "2026-08-01", "2026-08-31")]
    bill = w.issue(draft, seen=told["revision"])
    set_switch(w.db, "customers.enabled", True)
    card = w.customer(RUTH, billing=False, not_same=[shop["id"]], holdings=[{"unit_id": w.ids["a9"], "starts_on": "2026-01-01"}])
    w.ask("POST", f"{URL}/suggestions", {"items": [{"energy_customer_id": shop["id"], "unit_id": w.ids["a9"], "card_ids": [], "same": True}]})
    joined = w.ask("GET", f"{URL}/{card['id']}")
    assert joined["billing"]["id"] == shop["id"] and [b["id"] for b in w.bills(joined)] == [bill["id"]]
    assert w.ask("GET", f"{ENERGY}/accounts/{account['id']}")["customer"]["id"] == shop["id"]
