"""CUSTOMER-PHONE-SCOPE-2800 (docs/changes/CUSTOMER-PHONE-SCOPE-2800.md): the phone of a card goes only to who may see phones.

Where the customers copy the telephone of a resident's card, compare it or say why it does not fit, the building of the card decides, by the
question the residents ask everywhere (`Viewer.sees_phones`). Whoever may see telephones gets what everybody got. The world is of
test_customer_turnover_2780 (Noam is registered in A-5 and is nobody's customer); every name and number is invented."""
from __future__ import annotations

import json

import pytest
from tenants_gate_world import PHONE_C
from test_customer_doors_2780 import before_the_switch, old_billing_customer
from test_customer_turnover_2780 import API, NEW, PHONE_D, URL, codes, w, with_permissions  # noqa: F401 - the world is a fixture
from test_turnover_card_2800 import PHONE, enter

FIRM = "Example Print"
KEEPS = ["customers.manage", "customers.bills"]


def reader(w, who: str) -> str | None:  # noqa: F811
    """The administrator; whoever keeps the customers alone; the same with the telephones; the same with those of building B; a manager of
    the residents and of the bills who does not see telephones."""
    if who == "keeper_and_phones":
        return with_permissions(w, "nurit", ["tenants.view"], ["tenants.phones", *KEEPS])
    if who == "manager_without_phones":
        return with_permissions(w, "tali", ["tenants.view", "tenants.manage", "energy.view", "energy.manage"], ["energy.bills"])
    if who == "administrator":
        return None
    w.g.bind("rona", "customers_manager")
    if who == "keeper_and_phones_of_b":
        r = w.ask("POST", f"{API}/access/roles", {"name": "phones of B", "permissions": [], "sensitive": ["tenants.phones"]}, expect=201)
        w.g.bind("rona", r["id"], "building", w.ids["building_b"])
    return "rona"


def phone_of(w, card_id: str) -> str:  # noqa: F811
    return w.g.rows("SELECT phone FROM tenant_cards WHERE id = ?", card_id)[0]["phone"]


# ================================================================ two customers again

@pytest.fixture()
def firm(w):  # noqa: F811
    """A customer of the bills without a telephone, and Noam is registered as his contact."""
    made = w.ask("POST", f"{API}/energy/customers", {"name": FIRM, "customer": {}}, expect=201)["customer"]
    return w.ask("POST", f"{URL}/{made['id']}/contacts", {"card_id": w.g.cards[NEW]["id"]})


def apart(w, customer: dict, user: str | None, name: str = NEW) -> dict:  # noqa: F811
    now = w.ask("GET", f"{URL}/{customer['id']}")
    return w.ask("POST", f"{URL}/{customer['id']}/separate", {"revision": now["revision"], "name": name}, user=user)


@pytest.mark.parametrize("who, gets", [("administrator", True), ("keeper_and_phones", True), ("keeper", False), ("keeper_and_phones_of_b", False),
                                       ("manager_without_phones", False)])
def test_the_customer_who_stays_gets_the_phone_of_his_card_from_who_may_see_it(w, firm, who, gets):  # noqa: F811
    number = phone_of(w, w.g.cards[NEW]["id"])
    out = apart(w, firm, reader(w, who))
    assert number and out["customer"]["phone"] == (number if gets else "")
    assert out["phone_on_card"] is not gets, "and the answer says where it is"
    assert [r["phone"] for r in w.g.rows("SELECT phone FROM customers WHERE id = ?", firm["id"])] == [number if gets else ""]
    assert gets or number not in json.dumps(out)
    assert phone_of(w, w.g.cards[NEW]["id"]) == number, "and it stays on the card in any case"


def test_nothing_is_said_of_a_phone_when_nobody_of_that_name_is_registered(w, firm):  # noqa: F811
    out = apart(w, firm, reader(w, "keeper"), name="Somebody Else")
    assert (out["customer"]["phone"], out["phone_on_card"]) == ("", False)


def test_the_answer_does_not_tell_whether_the_card_has_a_phone(w, firm):  # noqa: F811
    with w.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone = '', phone_key = '' WHERE id = ?", (w.g.cards[NEW]["id"],))
    assert apart(w, firm, reader(w, "keeper"))["phone_on_card"] is True


def test_the_phone_the_customer_had_himself_comes_back_to_him(w, firm):  # noqa: F811
    with w.db.connection() as conn:
        conn.execute("UPDATE customers SET before_bills = ? WHERE id = ?", (json.dumps({"was": {"name": NEW, "phone": PHONE}, "filled": []}), firm["id"]))
    out = apart(w, firm, reader(w, "keeper"))
    assert (out["customer"]["phone"], out["phone_on_card"]) == (PHONE, False)


# ================================================================ the first matching

@pytest.mark.parametrize("who, by_phone, both, in_b", [
    ("administrator", ["phone"], ["phone", "name"], ["phone"]), ("keeper_and_phones", ["phone"], ["phone", "name"], ["phone"]),
    ("keeper", None, ["name"], None), ("keeper_and_phones_of_b", None, ["name"], ["phone"]), ("manager_without_phones", None, ["name"], None)])
def test_a_suggestion_compares_the_phones_that_the_reader_may_see(w, who, by_phone, both, in_b):  # noqa: F811
    of = {"by_phone": old_billing_customer(w.g, "0901", FIRM, phone=PHONE_D), "both": old_billing_customer(w.g, "0902", NEW, phone=PHONE_D),
          "in_b": old_billing_customer(w.g, "0903", "Example Paper", phone=PHONE_C)}
    found = {s["energy_customer_id"]: s for s in w.ask("GET", f"{URL}/suggestions", user=reader(w, who))["items"]}
    assert {k: found[e["id"]]["reasons"] if e["id"] in found else None for k, e in of.items()} == {"by_phone": by_phone, "both": both, "in_b": in_b}
    assert found[of["both"]["id"]]["sure"] is (len(both) == 2), "a name alone is looked at by somebody"


# ================================================================ the card of whoever enters by a turnover

def test_why_a_card_does_not_fit_in_the_place_names_a_phone_only_to_who_may_see_it(w):  # noqa: F811
    """The same number twice in a unit, and a unit with no room for another one: one answer for both."""
    twice, other = before_the_switch(w.g, lambda: [w.g.card("a9", "גל ישן", phone) for phone in (PHONE_D, PHONE)])
    keeper = reader(w, "keeper")

    def why(card: dict, user: str | None) -> list[str]:
        return [i["text"] for i in w.preview(user=user, **enter({"card_id": card["id"]}, phone="050-000-0188"))["missing"] if i["code"] == "card_no_room"]

    assert why(other, None) == why(other, keeper) == [], "this one has room"
    [taken], [told] = why(twice, None), why(twice, keeper)
    w.g.put_settings({"pairing.phones_per_unit": 1})
    [full], [told_full] = why(other, None), why(other, keeper)
    assert "כבר רשום" in taken and "עד טלפון אחד" in full
    assert told == told_full and "כבר רשום" not in told and "טלפון אחד" not in told


def test_a_new_card_is_refused_in_one_way_to_who_may_not_see_phones(w):  # noqa: F811
    manager = reader(w, "manager_without_phones")

    def said(phone: str, user: str | None) -> list[dict]:
        return [i for i in w.preview(user=user, **enter({}, phone=phone))["missing"] if i["code"].startswith("card_")]

    assert w.preview(user=manager, **enter({}))["resident"]["action"] == "make"
    taken = said(PHONE_D, manager)
    w.g.put_settings({"pairing.phones_per_unit": 1})
    assert codes(said(PHONE, None)) == ["card_full"]
    assert codes(taken) == ["card_phones"] and said(PHONE, manager) == taken
