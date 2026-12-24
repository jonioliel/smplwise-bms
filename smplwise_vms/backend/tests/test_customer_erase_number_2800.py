"""CUSTOMER-ERASE-NUMBER-2800: the telephone of a resident who was erased, and the mail and the identity number that were typed for him, leave a
private customer that says another name by now, and so does the address. What the office typed for somebody else who is there stays, and so does a number that somebody
there has as well. Where the log does not say whose a mail, an identity number or an address is, it stays and the office is asked (`left_over`): in the
answer of the erasure and on the customer's card, never with the value. Every name and number is invented."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from tenants_gate_world import API, crid
from test_customer_restore_2790 import restore, rows
from test_customers_2780 import PHONE_A, ask, before_the_switch, create, erase, g, unit  # noqa: F401 - the customers' world

from smplwise.services import backup, customers
from smplwise.services import energy_billing as eb

DANA, ORI, HERS, HIS = "דנה לוי", "אורי כהן", "dana@example.com", "ori@example.com"
OTHER, TAX, PLACE, NEXT = "050-000-0177", "000000018", "דירה 5", "דירה 9"
STREET = "רחוב לדוגמה 12"


def change(g, made: dict, **fields) -> None:  # noqa: F811
    """As the customer's card saves it: only what was changed."""
    ask(g, "PATCH", f"/{made['id']}", {"revision": ask(g, "GET", f"/{made['id']}")["revision"], **fields})


def of_dana(g, *others: str, contact: bool = True, taken_off: bool = True) -> dict:  # noqa: F811
    """Dana's customer; `others` are in it as well."""
    card = g.cards[DANA]["id"]
    made = create(g, DANA, phone=PHONE_A, email=HERS, tax_id=TAX, address=PLACE, holdings=[unit(g, "a5")], contacts=[*([card] if contact else []), *others])
    if contact and taken_off:
        ask(g, "DELETE", f"/{made['id']}/contacts/{card}")
    return made


def says(g) -> list[tuple]:  # noqa: F811
    return rows(g, "SELECT name, phone, email, tax_id, address FROM customers")


def asked(g, made: dict, user: str | None = None) -> list[str]:  # noqa: F811
    return ask(g, "GET", f"/{made['id']}", user=user)["left_over"]


def long_ago(g) -> None:  # noqa: F811
    with g.db.connection() as conn:
        conn.execute("UPDATE audit_log SET at = '2026-01-02T00:00:00Z'")
        conn.execute("UPDATE customers SET created_at = '2026-01-02T00:00:00Z', updated_at = '2026-01-02T00:00:00Z'")


def backed_up(g):  # noqa: F811
    with g.db.connection() as conn:
        return backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]


def neighbour(g, phone: str, place: str = "a5") -> str:  # noqa: F811
    return before_the_switch(g, lambda: g.card(place, ORI, phone))["id"]


@pytest.mark.parametrize("was", ["taken off it", "never in it", "in it until now"])
def test_the_details_of_who_was_erased_go_also_under_another_name(g, was):  # noqa: F811
    ori = [neighbour(g, OTHER)] if was == "in it until now" else []
    made = of_dana(g, *ori, contact=was != "never in it", taken_off=was == "taken off it")
    change(g, made, name=ORI + " ובניו")
    places, before = rows(g, "SELECT * FROM customer_holdings"), ask(g, "GET", f"/{made['id']}")
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI + " ובניו", "", "", "", "")] and asked(g, made) == []
    assert rows(g, "SELECT * FROM customer_holdings") == places and [c for c, in rows(g, "SELECT card_id FROM customer_contacts")] == ori
    assert ask(g, "GET", f"/{made['id']}")["revision"] > before["revision"], "a form that was open before is told"


@pytest.mark.parametrize("together", [True, False], ids=["with the name", "after the name"])
def test_what_was_typed_for_somebody_else_stays(g, together):  # noqa: F811
    made = of_dana(g)
    his = {"email": HIS, "address": NEXT}
    change(g, made, name=ORI, **(his if together else {}))
    if not together:
        change(g, made, **his)
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, "", HIS, "", NEXT)] and asked(g, made) == []


def test_a_customer_with_a_number_of_somebody_else_is_not_touched_and_the_office_is_asked(g):  # noqa: F811
    """He was in it, and the mail, the identity number and the address are from before the name was changed: of him, or of who was written there wrongly."""
    made = of_dana(g)
    change(g, made, name=ORI, phone=OTHER)
    was = rows(g, "SELECT * FROM customers")
    erase(g, g.cards[DANA]["id"])
    assert rows(g, "SELECT * FROM customers") == was and asked(g, made) == ["email", "tax_id", "address"]


@pytest.mark.parametrize("contact", [True, False], ids=["in the customer", "in the unit"])
def test_a_number_that_somebody_there_has_as_well_stays(g, contact):  # noqa: F811
    ori = neighbour(g, PHONE_A, "a6")
    made = of_dana(g, *([ori] if contact else []))
    if not contact:
        ask(g, "POST", f"/{made['id']}/holdings", unit(g, "a6"))
    change(g, made, name=ORI)
    was = rows(g, "SELECT * FROM customers")
    erase(g, g.cards[DANA]["id"])
    assert rows(g, "SELECT * FROM customers") == was


def test_a_number_of_somebody_who_went_out_an_hour_ago_does_not_stay(g):  # noqa: F811
    """The customer left the neighbour's place at an hour of today: nobody of his has the number any more."""
    neighbour(g, PHONE_A, "a6")
    made = of_dana(g)
    ask(g, "POST", f"/{made['id']}/holdings", unit(g, "a6"))
    change(g, made, name=ORI)
    with g.db.connection() as conn:
        conn.execute("UPDATE customer_holdings SET ends_on = ?, ends_at = ? WHERE unit_id = ?", (
            customers._today(conn), eb._iso(eb.now_utc() - dt.timedelta(minutes=1)), g.ids["a6"]))
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, "", "", "", "")] and asked(g, made) == []


@pytest.mark.parametrize("how", ["from the beginning", "since the name was changed"])
def test_her_number_that_was_typed_for_somebody_else_stays(g, how):  # noqa: F811
    if how == "from the beginning":
        made = create(g, ORI, phone=PHONE_A, email=HIS, tax_id=TAX, holdings=[unit(g, "a9")])
    else:
        made = of_dana(g)
        change(g, made, name=ORI, phone="", email=HIS, tax_id="", address=NEXT)
        change(g, made, phone=PHONE_A)
    was = rows(g, "SELECT * FROM customers")
    erase(g, g.cards[DANA]["id"])
    assert rows(g, "SELECT * FROM customers") == was and asked(g, made) == []


def nobody_knows(g, made: dict | None = None) -> dict:  # noqa: F811
    """The log is kept for a time only. The number is known by the resident's card; whose the rest is nobody can say."""
    made = made or of_dana(g)
    change(g, made, name=ORI)
    with g.db.connection() as conn:
        conn.execute("DELETE FROM audit_log")
    return made


def test_without_the_log_the_number_goes_and_the_office_is_asked_about_the_rest(g):  # noqa: F811
    made = nobody_knows(g)
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, "", HERS, TAX, PLACE)] and asked(g, made) == ["email", "tax_id", "address"]
    g.bind("rina", "tenants_manager", "building", g.ids["building"])
    assert not {"tax_id", "address"} & set(ask(g, "GET", f"/{made['id']}", user="rina")) and asked(g, made, "rina") == ["email"], "who does not see it is not told of it"
    told = json.dumps([rows(g, "SELECT * FROM audit_log"), rows(g, "SELECT * FROM settings"), rows(g, "SELECT * FROM tenant_activity")], ensure_ascii=False)
    assert not [x for x in (HERS, TAX, PHONE_A, DANA, ORI, PLACE) if x in told], "only the names of the fields are kept"


def test_details_that_were_typed_between_two_names_are_asked_about(g):  # noqa: F811
    """The first name was changed to somebody's, and it was corrected later: the mail may be of either."""
    made = of_dana(g)
    change(g, made, name="אורי", email=HIS)
    change(g, made, name=ORI)
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, "", HIS, "", "")] and asked(g, made) == ["email"], "the address is from before the first change: hers"


def test_a_customer_whose_name_was_never_changed_takes_the_name_of_who_stays(g):  # noqa: F811
    """She is in it with somebody else, and the number is hers: the name may say her in other words, and whose the mail and the address are nobody can say."""
    ori = neighbour(g, OTHER)
    made = create(g, "משפחה לדוגמה", phone=PHONE_A, email=HERS, address=PLACE, holdings=[unit(g, "a5")], contacts=[g.cards[DANA]["id"], ori])
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, "", HERS, "", PLACE)] and asked(g, made) == ["email", "address"]


def test_a_customer_that_was_him_is_cleared_whole(g):  # noqa: F811
    """It has his name, which was never changed, and his number: nothing of it is asked about."""
    made = of_dana(g, neighbour(g, OTHER), taken_off=False)
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, "", "", "", "")] and asked(g, made) == []


def test_a_detail_from_before_the_customer_was_named_after_him_is_asked_about(g):  # noqa: F811
    made = create(g, ORI, phone=OTHER, email=HIS, address=PLACE, holdings=[unit(g, "a5")], contacts=[g.cards[DANA]["id"], neighbour(g, OTHER)])
    change(g, made, name=DANA, phone=PHONE_A, tax_id=TAX)
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, "", HIS, "", PLACE)] and asked(g, made) == ["email", "address"]


@pytest.mark.parametrize("mode", ["merge", "replace"])
@pytest.mark.parametrize("when", ["before the erasure", "before the decision"])
@pytest.mark.parametrize("clears_the_address", [True, False], ids=["the address is cleared", "the address is kept"])
def test_the_office_keeps_or_clears_and_is_not_asked_again(g, clears_the_address, when, mode):  # noqa: F811
    """What it cleared does not come back with an older backup, and what it kept is not asked about again."""
    made = nobody_knows(g)
    long_ago(g)
    path = backed_up(g)
    erase(g, g.cards[DANA]["id"])
    if when == "before the decision":
        path = backed_up(g)
    change(g, made, email=HERS)  # "keep": what is written is saved as it is
    assert asked(g, made) == ["tax_id", "address"]
    change(g, made, tax_id="", address="" if clears_the_address else PLACE)
    left = [(ORI, "", HERS, "", "" if clears_the_address else PLACE)]
    assert asked(g, made) == [] and says(g) == left
    for _ in range(2):
        restore(g, path, mode)
        assert asked(g, made) == [] and says(g) == left


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_the_question_goes_with_a_backup(g, mode):  # noqa: F811
    made = nobody_knows(g)
    erase(g, g.cards[DANA]["id"])
    restore(g, backed_up(g), mode)
    assert says(g) == [(ORI, "", HERS, TAX, PLACE)] and asked(g, made) == ["email", "tax_id", "address"]


def test_a_detail_that_was_written_over_does_not_come_back_and_the_new_one_does(g):  # noqa: F811
    made = nobody_knows(g)
    long_ago(g)
    erase(g, g.cards[DANA]["id"])
    older = backed_up(g)
    change(g, made, email=HIS, tax_id="", address=PLACE)
    newer = backed_up(g)
    restore(g, older, "merge")
    assert asked(g, made) == [] and says(g) == [(ORI, "", HIS, "", PLACE)]
    restore(g, older, "replace")
    assert asked(g, made) == [] and says(g) == [(ORI, "", "", "", PLACE)]
    restore(g, newer, "replace")
    assert asked(g, made) == [] and says(g) == [(ORI, "", HIS, "", PLACE)]


@pytest.mark.parametrize("left", [True, False], ids=["something is left", "nothing is left"])
def test_whoever_carries_the_erasure_out_is_told(g, left):  # noqa: F811
    made = of_dana(g)
    change(g, made, address=STREET)
    if left:
        nobody_knows(g, made)
    p = g.pair(PHONE_A, kind="browser")
    g.session(p)
    assert g.post(p, "/api/privacy", {"kind": "erase", "client_request_id": crid()}).status_code == 200
    [req] = g.c.get(f"{API}/tenants/privacy/requests").json()["requests"]
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"], "confirm": "ERASE"})
    assert r.status_code == 200 and r.json()["request"]["state"] == "done", r.text
    assert r.json()["left_over"] == ([made["id"]] if left else [])
    assert not [x for x in (HERS, TAX, STREET) if x in r.text]


@pytest.mark.parametrize("phone", [PHONE_A, OTHER], ids=["her number", "another number"])
def test_a_business_is_not_touched_and_the_office_is_asked_about_her_number(g, phone):  # noqa: F811
    made = create(g, "דפוס לדוגמה", kind="company", phone=phone, email=HIS, tax_id=TAX, holdings=[unit(g, "a5")], contacts=[g.cards[DANA]["id"]])
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [("דפוס לדוגמה", phone, HIS, TAX, "")] and asked(g, made) == (["phone"] if phone == PHONE_A else [])
    path = backed_up(g)
    change(g, made, phone=phone)
    restore(g, path, "merge")
    assert says(g) == [("דפוס לדוגמה", phone, HIS, TAX, "")] and asked(g, made) == []


@pytest.mark.parametrize("mode", ["replace", "merge", "merge without the customer"])
def test_they_do_not_come_back_with_a_restore(g, mode):  # noqa: F811
    """The backup is from after the name was changed. Since then the office typed the details of who is there: the log of today says so, and it
    says nothing of the row that a restore puts back."""
    made = of_dana(g)
    change(g, made, name=ORI)
    long_ago(g)
    path = backed_up(g)
    change(g, made, phone=OTHER, email=HIS, tax_id="", address=NEXT)
    erase(g, g.cards[DANA]["id"])
    assert says(g) == [(ORI, OTHER, HIS, "", NEXT)]
    if mode == "merge without the customer":
        with g.db.connection() as conn:
            conn.execute("DELETE FROM customers")
    for _ in range(2):
        restore(g, path, mode.split()[0])
        assert says(g) == [(ORI, OTHER, HIS, "", NEXT) if mode == "merge" else (ORI, "", "", "", "")] and asked(g, made) == []
