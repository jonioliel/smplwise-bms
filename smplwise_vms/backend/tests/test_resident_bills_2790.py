"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md): the bills and the consumption a resident is sent through the residents' gate.

Negative first: the switch is off, a person who is not marked, another customer's bill, a bill of the days before the entry or after the
exit, a draft, a cancelled bill - all of them get the bytes of an id that does not exist. Then what is sent (the bills of the stay, one
bill, its file, the consumption by month), "I paid" and the management's answer, the limits and the log. World:
tests/resident_bills_world.py; every name and number is invented."""
from __future__ import annotations

import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

import pytest
from energy_billing_world import utc
from resident_bills_world import BEFORE, DANA, ELI, NOV, NOW, OCT, PARKING, PARTNER, PHONE_A, PHONE_B, PHONE_NEW, PHONE_PARTNER, SEP, TAX_ID, WATER, build, close
from tenants_gate_world import API, PHONE_C, crid, set_switch

from smplwise.wire import resident_bills as RW
from smplwise.wire import tenants_resident as TW

ROOT = Path(__file__).resolve().parents[3]
NO_SUCH = "0123456789abcdef"
BINA = "בינה כץ"
CHILD, PHONE_CHILD = "נועה לוי", "050-000-0107"


def flat_5(w) -> dict:
    return {"id": w.g.ids["a5"], "kind": "apartment", "name": {"he": "דירה 5", "en": "Apartment 5", "ar": "شقة 5", "ru": "Квартира 5"}}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    yield world
    close()


def shape(r) -> tuple:
    return r.status_code, r.content, sorted((k, v) for k, v in r.headers.items() if k != "date")


def ask_all(w, card: str, bill_id: str, kind: str = "electricity") -> dict[str, tuple]:
    """Every route that names a bill, as this person asks it."""
    p, base = w.phones[card], f"/api/bills/{kind}/{bill_id}"
    return {"bill": shape(w.g.get(p, base)), "file": shape(w.g.get(p, f"{base}/file")), "file in English": shape(w.g.get(p, f"{base}/file/en")), "report": shape(w.report(card, bill_id, kind))}


def nothing_there(w, card: str) -> dict[str, tuple]:
    out = ask_all(w, card, NO_SUCH)
    assert {s[0] for s in out.values()} == {404}
    return out


def closed(w, card: str) -> None:
    """This person has no bills here at all: the two reads without an id say so too."""
    for path in ("/api/bills", "/api/bills/usage"):
        assert shape(w.g.get(w.phones[card], path)) == nothing_there(w, card)["bill"], path


def units_of(answer) -> tuple[str, ...]:
    return tuple(p["id"] for p in answer["places"])


def told(w, card: str) -> dict[str, tuple[str, ...]]:
    """{every bill this person is shown: its units}."""
    return {b["id"]: units_of(b) for b in w.get(card)["items"]}


def used(w, card: str) -> dict[tuple[str, ...], list[str]]:
    """{the units: their months}, every one once."""
    items = w.get(card, "/usage")["items"]
    assert len({(u["kind"], units_of(u)) for u in items}) == len(items)
    return {units_of(u): [m["month"] for m in u["months"]] for u in items}


# ---------------------------------------------------------------- the contract

def test_the_examples_are_the_models():
    doc = json.loads((ROOT / "contracts" / "examples" / "resident-bills.example.json").read_text(encoding="utf-8"))
    for name, value in doc.items():
        if name != "comment":
            model = getattr(TW, name, None) or getattr(RW, name)
            assert model.model_validate(value).model_dump(mode="json", exclude_unset=True) == value, name


# ---------------------------------------------------------------- who sees nothing

def test_a_new_installation_shows_no_bill_to_a_resident(w):
    bill = w.bill(DANA, OCT)
    w.switch(False)
    w.sign_in(DANA, PHONE_A)
    assert w.g.c.get(f"{API}/tenants/settings").json()["values"]["bills.enabled"] is False
    closed(w, DANA)
    assert ask_all(w, DANA, bill["id"]) == nothing_there(w, DANA)
    w.switch(True)
    assert w.ids(DANA) == [bill["id"]]
    set_switch(w.g.db, "customers.enabled", False)
    closed(w, DANA)


def test_the_switch_is_off_until_it_is_turned_on_and_only_by_the_system_administrator(w):
    from smplwise.services.tenants import settings_doc as sd

    spec = sd.SCHEMA["bills.enabled"]
    assert (spec.default, spec.who, spec.per_building) == (False, "sys", False)


def test_a_person_who_is_not_marked_has_no_bills(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(PARTNER, PHONE_PARTNER)
    closed(w, PARTNER)
    assert ask_all(w, PARTNER, bill["id"]) == nothing_there(w, PARTNER)
    w.mark(DANA, PARTNER)
    assert w.ids(PARTNER) == [bill["id"]]
    w.mark(DANA, PARTNER, False)
    closed(w, PARTNER)


def test_a_neighbours_bill_does_not_exist(w):
    mine, his = w.bill(DANA, OCT), w.bill(ELI, OCT)
    w.sign_in(DANA, PHONE_A)
    w.sign_in(ELI, PHONE_B)
    assert (w.ids(DANA), w.ids(ELI)) == ([mine["id"]], [his["id"]])
    assert ask_all(w, DANA, his["id"]) == nothing_there(w, DANA)
    assert ask_all(w, ELI, mine["id"]) == nothing_there(w, ELI)
    assert ask_all(w, DANA, mine["id"], "water") == nothing_there(w, DANA), "the kind is part of the name of a bill"


def test_the_bills_of_who_lived_there_before_do_not_exist(w):
    old = w.g.rows("SELECT id FROM energy_bills WHERE state = 'issued'")[0]["id"]
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == []
    assert ask_all(w, DANA, old) == nothing_there(w, DANA)


def test_a_draft_and_a_cancelled_bill_do_not_exist(w):
    draft, bill = w.bill(DANA, NOV, issue=False), w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [bill["id"]]
    assert ask_all(w, DANA, draft["id"]) == nothing_there(w, DANA)
    now = w.api("GET", f"/energy/bills/{bill['id']}")
    w.api("POST", f"/energy/bills/{bill['id']}/void", {"reason": "בדיקה", "row_version": now["row_version"]})
    assert w.ids(DANA) == []
    assert ask_all(w, DANA, bill["id"]) == nothing_there(w, DANA), "an old link"


@pytest.mark.parametrize("card_from, starts_on, ends_on, seen", [
    ("2026-10-01", "2026-10-01", None, ["nov", "oct"]),
    ("2026-10-02", "2026-10-01", None, ["nov"]),  # he came a day later than the customer
    ("2026-10-01", "2026-10-02", None, ["nov"]),  # the customer came a day after the period began
    ("2026-01-01", "2026-10-01", None, ["nov", "oct"]),
    ("2026-10-01", None, None, []),  # nobody said since when
    ("2026-10-01", "2026-10-01", "2026-11-29", ["oct"]),  # left a day before the period ended
    ("2026-10-01", "2026-10-01", "2026-11-30", ["nov", "oct"]),
    ("2026-10-01", "2026-10-01", "2026-12-10", ["nov", "oct"]),  # leaves today
    ("2026-12-01", "2026-10-01", None, []),
])
def test_only_a_bill_whose_whole_period_is_inside_the_stay(w, card_from, starts_on, ends_on, seen):
    w.after_leaving(30)
    bills = {"oct": w.bill(DANA, OCT)["id"], "nov": w.bill(DANA, NOV)["id"]}
    w.since(DANA, card_from)
    w.holding(DANA, starts_on=starts_on, ends_on=ends_on)
    w.sign_in(DANA, PHONE_A)
    if starts_on is None:
        closed(w, DANA)
    else:
        assert w.ids(DANA) == [bills[k] for k in seen]
    for name, bill_id in bills.items():
        if name not in seen:
            assert ask_all(w, DANA, bill_id) == nothing_there(w, DANA), name


def test_the_mark_opens_only_the_days_and_the_place_the_person_shared_with_the_customer(w):
    """דנה leaves A-5 for another home. Of the two who stay marked at her, one is the next customer of A-5 and one lives elsewhere now."""
    w.after_leaving(60)
    set_switch(w.g.db, "customers.enabled", False)
    w.g.card("a5", CHILD, PHONE_CHILD)
    set_switch(w.g.db, "customers.enabled", True)
    w.since(CHILD, "2026-10-01")
    old = w.bill(DANA, OCT)
    w.mark(DANA, PARTNER)
    w.mark(DANA, CHILD)
    w.holding(DANA, ends_on="2026-10-31")
    b1 = w.g.ids["b1"]
    w.api("POST", f"/customers/{w.customers[DANA]['id']}/holdings", {"unit_id": b1, "starts_on": "2026-11-01"})
    w.customer(PARTNER, "מונה 5", "2026-11-01", [{"unit_id": w.g.ids["a5"], "starts_on": "2026-11-01"}], PARTNER)
    w.sql("UPDATE tenant_cards SET unit_id = ? WHERE id = ?", w.g.ids["a9"], w.g.cards[CHILD]["id"])
    new = w.bill(DANA, NOV)
    w.sign_in(PARTNER, PHONE_PARTNER)
    assert w.ids(PARTNER) == [old["id"]] and w.get(PARTNER)["until"] == "2026-10-31"
    assert ask_all(w, PARTNER, new["id"]) == nothing_there(w, PARTNER)
    assert {m["period"]["start"][:7] for u in w.get(PARTNER, "/usage")["items"] for m in u["months"]} == {"2026-10"}
    w.sign_in(CHILD, PHONE_CHILD)
    closed(w, CHILD)
    for bill in (old, new):
        assert ask_all(w, CHILD, bill["id"]) == nothing_there(w, CHILD)
    w.mark(PARTNER, PARTNER)
    own = w.bill(PARTNER, NOV, over=[new["id"]])
    assert w.ids(PARTNER) == [own["id"], old["id"]], "his own bills, as the customer he is now"
    w.after_leaving(0)
    assert w.ids(PARTNER) == [own["id"]] and w.get(PARTNER)["since"] == "2026-11-01"


@pytest.mark.parametrize("last, seen", [("2026-11-30", 2), ("2026-11-29", 1), ("2026-10-31", 1), ("2026-10-30", 0), ("2026-09-30", None)])
def test_a_mark_with_a_last_day_opens_nothing_after_it(w, last, seen):
    """CUSTOMER-TURNOVER-2780 writes it for whoever stays when the customer leaves; it is of the card, and included."""
    w.after_leaving(90)
    bills = [w.bill(DANA, OCT)["id"], w.bill(DANA, NOV)["id"]]
    w.mark(DANA, PARTNER)
    w.sql("UPDATE customer_contacts SET bills_until = ? WHERE card_id = ?", last, w.g.cards[PARTNER]["id"])
    w.sign_in(PARTNER, PHONE_PARTNER)
    if seen is None:
        closed(w, PARTNER)
    else:
        assert w.ids(PARTNER) == bills[:seen][::-1] and w.get(PARTNER)["until"] == last
    for bill in bills[seen or 0:]:
        assert ask_all(w, PARTNER, bill) == nothing_there(w, PARTNER)
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == bills[::-1], "nobody else's"
    w.mark(DANA, PARTNER)
    assert w.ids(PARTNER) == bills[::-1], "marked again by hand"


def test_beside_a_second_unit_a_bill_is_told_only_when_its_meter_says_its_unit(w):
    """While the customer held one unit, that is the unit of his bills. From the day he holds two, the meter says it."""
    first, second = w.bill(DANA, OCT), w.bill(DANA, NOV)
    b1, home = w.g.ids["b1"], w.g.ids["a5"]
    w.holds(DANA, b1, "2026-11-15")
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {first["id"]: (home,)}
    assert ask_all(w, DANA, second["id"]) == nothing_there(w, DANA)
    w.also_on_card(DANA, b1, "2026-11-15")
    assert told(w, DANA) == {first["id"]: (home,)}, "both are hers, and nobody knows which one it is of"
    w.stand("m1", home)
    assert told(w, DANA) == {first["id"]: (home,), second["id"]: (home,)}
    w.stand("m1", b1)
    assert told(w, DANA) == {first["id"]: (home,)}, "until the 14th she did not have it, so the meter came there later"
    w.stand("m1", None)
    w.sql("UPDATE customer_holdings SET starts_on = NULL WHERE customer_id = ? AND unit_id = ?", w.customers[DANA]["id"], b1)
    assert told(w, DANA) == {}, "nobody said since when: it may be since ever"
    for bill in (first, second):
        assert ask_all(w, DANA, bill["id"]) == nothing_there(w, DANA)


def test_on_a_whole_floor_a_bill_is_of_his_own_unit_there(w):
    """The customer holds the floor of A-5 and A-9, and the card is of A-5."""
    first, home = w.bill(DANA, OCT), w.g.ids["a5"]
    (floor,) = w.g.rows("SELECT floor_id FROM tenant_units WHERE id = ?", home)
    w.sql("UPDATE customer_holdings SET unit_id = NULL, floor_id = ? WHERE id = ?", floor["floor_id"], w.customers[DANA]["holdings"][0]["id"])
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {first["id"]: (home,)}
    w.stand("m1", None, floor["floor_id"])
    assert told(w, DANA) == {first["id"]: (home,)}, "a meter of the whole floor"
    w.stand("m1", w.g.ids["a9"])
    assert told(w, DANA) == {}, "a unit of the floor that is not on the card"


def test_a_unit_that_was_merged_is_the_unit_it_became(w):
    bills = [w.bill(DANA, OCT)["id"], w.bill(DANA, NOV)["id"]]
    b1 = w.g.ids["b1"]
    w.holding(DANA, starts_on="2026-11-01")
    w.api("POST", f"/customers/{w.customers[DANA]['id']}/holdings", {"unit_id": b1, "starts_on": "2026-10-01", "ends_on": "2026-10-31"})
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == bills[1:], "October was another unit's"
    w.sql("UPDATE tenant_units SET merged_into = ?, deleted_at = '2026-11-01T08:00:00Z' WHERE id = ?", w.g.ids["a5"], b1)
    assert w.ids(DANA) == bills[::-1]
    w.sql("UPDATE customer_holdings SET ends_on = '2026-11-15' WHERE unit_id = ?", b1)
    assert w.ids(DANA) == bills[:1], "in November both were held, and nobody knows of which one she was"


def test_days_without_other_days():
    from smplwise.services import resident_bills as rb

    year = ("2026-01-01", "2026-12-31")
    assert rb.without([year], []) == (year,)
    assert rb.without([year], [("2026-03-01", "2026-03-31"), ("2026-12-01", rb.FOREVER)]) == (("2026-01-01", "2026-02-28"), ("2026-04-01", "2026-11-30"))
    assert rb.without([(rb.EVER, rb.FOREVER)], [year]) == ((rb.EVER, "2025-12-31"), ("2027-01-01", rb.FOREVER))
    assert rb.without([year], [(rb.EVER, rb.FOREVER)]) == rb.without([], [year]) == ()
    assert rb.without([year], [("2026-12-31", "2027-01-05"), ("2025-01-01", "2026-01-01")]) == (("2026-01-02", "2026-12-30"),)


def test_without_a_move_in_date_the_stay_begins_when_the_card_was_made(w):
    w.bill(DANA, OCT)
    w.since(DANA, None)
    w.sql("UPDATE tenant_cards SET created_at = '2026-11-01T08:00:00Z' WHERE id = ?", w.g.cards[DANA]["id"])
    nov = w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [nov["id"]] and w.get(DANA)["since"] == "2026-11-01"


def test_the_exit_written_on_the_card_ends_the_stay_too(w):
    w.after_leaving(30)
    first = w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.sql("UPDATE tenant_cards SET lives_until = '2026-11-20' WHERE id = ?", w.g.cards[DANA]["id"])
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [first["id"]]
    assert w.get(DANA, "/usage")["items"][0]["months"][-1]["period"] == {"start": "2026-11-01", "end": "2026-11-20"}


def test_whoever_left_and_whose_card_was_removed_is_signed_out(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [bill["id"]]
    card = w.g.card_now(DANA)
    w.api("DELETE", f"/tenants/cards/{card['id']}?revision={card['revision']}", None, 200)
    for path in ("/api/bills", "/api/bills/usage", f"/api/bills/electricity/{bill['id']}", f"/api/bills/electricity/{bill['id']}/file"):
        assert w.g.get(w.phones[DANA], path).status_code == 401, path


def test_a_number_that_was_just_changed_does_not_open_the_earlier_bills(w):
    bill = w.bill(DANA, OCT)
    w.sql("UPDATE tenant_cards SET phone_changed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), phone_changed_us = 1 WHERE id = ?", w.g.cards[DANA]["id"])
    w.sign_in(DANA, PHONE_A)
    assert ask_all(w, DANA, bill["id"]) == nothing_there(w, DANA)
    w.sql("UPDATE tenant_cards SET same_person_at = '2026-12-10T09:00:00Z' WHERE id = ?", w.g.cards[DANA]["id"])
    assert w.ids(DANA) == [bill["id"]], "another manager confirmed it is the same person"


def test_the_days_before_a_new_number_stay_closed_until_somebody_says_it_is_the_same_person(w):
    """The other history of the card opens by itself after a week; a bill does not."""
    during, after = w.bill(DANA, OCT), w.bill(DANA, NOV)
    w.sql("UPDATE tenant_cards SET phone_changed_at = '2026-10-31T08:00:00Z', phone_changed_us = NULL WHERE id = ?", w.g.cards[DANA]["id"])
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [after["id"]] and w.get(DANA)["since"] == "2026-11-01"
    assert ask_all(w, DANA, during["id"]) == nothing_there(w, DANA)
    assert [m["month"] for u in w.get(DANA, "/usage")["items"] for m in u["months"]] == ["2026-11", "2026-12"]
    w.sql("UPDATE tenant_cards SET same_person_at = '2026-11-02T09:00:00Z' WHERE id = ?", w.g.cards[DANA]["id"])
    assert w.ids(DANA) == [after["id"], during["id"]]


def test_a_new_number_on_the_card_is_not_marked_until_the_bills_keeper_marks_it(w):
    """The mark was given to the person of the number that stood on the card."""
    bill, later, card = w.bill(DANA, OCT), w.bill(DANA, NOV), w.g.card_now(DANA)
    w.mark(DANA, PARTNER)
    noa = w.g.bind("noa", "tenants_manager")
    w.api("PATCH", f"/tenants/cards/{card['id']}", {"revision": card["revision"], "phone": PHONE_NEW}, 200, noa)
    w.sql("UPDATE tenant_cards SET phone_changed_at = '2026-10-31T08:00:00Z', phone_changed_us = NULL WHERE id = ?", card["id"])  # the week is over
    w.sign_in(DANA, PHONE_NEW)
    closed(w, DANA)
    assert ask_all(w, DANA, bill["id"]) == nothing_there(w, DANA)
    assert w.g.rows("SELECT sees_bills FROM customer_contacts WHERE card_id = ?", card["id"]) == [{"sees_bills": 0}], "still a contact"
    w.sign_in(PARTNER, PHONE_PARTNER)
    assert w.ids(PARTNER) == [later["id"], bill["id"]], "nobody else's mark"
    w.mark(DANA, DANA)
    assert w.ids(DANA) == [later["id"]], "the days of whoever had the card before stay closed"


def test_a_new_number_ends_the_mark_also_while_the_residents_gate_is_not_built():
    code = ("from smplwise.routers import resident_bills; from smplwise.services.tenants import registry; "
            "print([f.__module__ for f in registry._CARD_HOOKS])")
    out = subprocess.run([sys.executable, "-c", code], cwd=Path(__file__).parents[1], capture_output=True, text=True, timeout=120)
    assert "smplwise.services.tenants.gate_bills" in out.stdout, out.stderr


def test_the_card_says_whether_a_new_number_would_end_the_mark(w):
    """The editor says so before the change is saved. The management's only, and only while there are customer cards; whoever does not see
    that there are bills is not told who receives them (null, the same for two cards: the customer card's own rule)."""
    path = f"/tenants/cards/{w.g.cards[DANA]['id']}"
    assert w.api("GET", path)["card"]["sees_bills"] is True
    assert w.api("GET", f"/tenants/cards/{w.g.cards[PARTNER]['id']}")["card"]["sees_bills"] is False
    assert "sees_bills" not in w.api("GET", path, headers=w.g.bind("dor", "tenants_committee"))["card"]
    noa = w.g.bind("noa", "tenants_manager")
    for card in (DANA, PARTNER):
        assert w.api("GET", f"/tenants/cards/{w.g.cards[card]['id']}", headers=noa)["card"]["sees_bills"] is None
    set_switch(w.g.db, "customers.enabled", False)
    assert "sees_bills" not in w.api("GET", path)["card"]
    set_switch(w.g.db, "customers.enabled", True)
    after = w.api("PATCH", path, {"revision": w.g.card_now(DANA)["revision"], "phone": PHONE_NEW})
    assert after["card"]["sees_bills"] is False


def test_other_changes_of_the_card_and_the_same_number_keep_the_mark(w):
    bill, card = w.bill(DANA, OCT), w.g.card_now(DANA)
    digits = PHONE_A.replace("-", "")
    for written in (digits, f" {digits[:3]} {digits[3:6]} {digits[6:]} ", f"+972-{digits[1:3]}-{digits[3:]}", f"972{digits[1:]}", PHONE_A):
        w.api("PATCH", f"/tenants/cards/{card['id']}", {"revision": w.g.card_now(DANA)["revision"], "phone": written})
    w.api("PATCH", f"/tenants/cards/{card['id']}", {"revision": w.g.card_now(DANA)["revision"], "note": "קומה שנייה"})
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [bill["id"]]


# ---------------------------------------------------------------- what is sent

def test_the_bills_of_the_stay_the_newest_first(w):
    first, second = w.bill(DANA, OCT), w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    got = w.get(DANA)
    assert TW.ResidentBills.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    assert [b["id"] for b in got["items"]] == [second["id"], first["id"]] and got["since"] == "2026-10-01" and got["more"] is False
    assert got["until"] is None, "she lives there"
    assert got["latest"] == {"electricity": second["id"], "water": None}
    assert got["items"][0] == {
        "kind": "electricity", "id": second["id"], "number": second["number"], "places": [flat_5(w)], "period": {"start": "2026-11-01", "end": "2026-11-30"}, "issued_on": "2026-12-10",
        "due_on": second["due_date"], "quantity": "720.00", "unit": "kwh", "total": "424.80", "state": "to_pay", "corrected": None, "receipt": None, "report": None,
        "received": "0.00", "received_on": None, "credit": None, "left": "424.80", "payment_cancelled": False, "can_report": True, "file": True}


def test_one_bill_with_the_lines_it_adds_up_from(w):
    bill = w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    got = w.get(DANA, f"/electricity/{bill['id']}")
    assert TW.ResidentBill.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    assert got["lines"] == [{"what": "energy", "label": None, "period": {"start": "2026-11-01", "end": "2026-11-30"}, "quantity": "720.00",
                             "unit_price": "0.5000", "amount": "360.00", "vat": "64.80", "total": "424.80"}]
    assert (got["amount"], got["vat"], got["bill"]["total"]) == ("360.00", "64.80", "424.80")
    (meter,), (read,) = bill["snapshot"]["meters"], got["readings"]
    assert read == {"start": meter["start"]["reading_kwh"], "end": meter["end"]["reading_kwh"]} and float(read["end"]) - float(read["start"]) == 720


def test_a_meter_that_was_not_read_has_no_reading(w):
    bill = w.bill(DANA, NOV)
    snap = bill["snapshot"]
    snap["meters"][0]["start"]["reading_kwh"] = None
    w.sql("UPDATE energy_bills SET snapshot_json = ? WHERE id = ?", json.dumps(snap, ensure_ascii=False), bill["id"])
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA, f"/electricity/{bill['id']}")["readings"] == [{"start": None, "end": snap["meters"][0]["end"]["reading_kwh"]}]


def test_whoever_left_is_told_the_last_day(w):
    bill = w.bill(DANA, OCT)
    w.holding(DANA, ends_on="2026-12-10")
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA)["until"] is None, "today is still a day there"
    w.after_leaving(1)
    w.holding(DANA, ends_on="2026-12-09")
    got = w.get(DANA)
    assert [b["id"] for b in got["items"]] == [bill["id"]] and got["until"] == "2026-12-09"


# ---------------------------------------------------------------- after leaving

@pytest.mark.parametrize("days, open_", [(0, False), (9, False), (10, True), (180, True)])
def test_after_leaving_the_bills_of_the_stay_are_there_for_the_days_the_office_allows(w, days, open_):
    """דנה left on 30.11, ten days ago. What is after her days is closed either way."""
    mine, final = w.bill(DANA, OCT), w.bill(DANA, NOV)
    w.holding(DANA, ends_on="2026-11-30")
    w.sign_in(DANA, PHONE_A)
    w.after_leaving(days)
    if not open_:
        closed(w, DANA)
        for bill in (mine, final):
            assert ask_all(w, DANA, bill["id"]) == nothing_there(w, DANA), "an old link"
        return
    got = w.get(DANA)
    assert [b["id"] for b in got["items"]] == [final["id"], mine["id"]] and got["until"] == "2026-11-30"
    assert w.get(DANA, f"/electricity/{final['id']}/file").content.startswith(b"%PDF")
    assert [m["period"]["end"] for m in w.get(DANA, "/usage")["items"][0]["months"]] == ["2026-10-31", "2026-11-30"]


@pytest.mark.parametrize("written", ["customer", "card", "mark"])
def test_a_new_installation_closes_everything_on_the_day_after_leaving(w, written):
    """The day he left is his; it does not matter which of the three places says it."""
    bill, card = w.bill(DANA, OCT), w.g.cards[DANA]["id"]

    def leaves(day):
        if written == "customer":
            w.holding(DANA, ends_on=day)
        elif written == "card":
            w.sql("UPDATE tenant_cards SET lives_until = ? WHERE id = ?", day, card)
        else:
            w.sql("UPDATE customer_contacts SET bills_until = ? WHERE card_id = ?", day, card)

    leaves("2026-12-10")
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [bill["id"]]
    leaves("2026-12-09")
    closed(w, DANA)
    assert ask_all(w, DANA, bill["id"]) == nothing_there(w, DANA)


@pytest.mark.parametrize("days, both", [(0, False), (60, True)])
def test_whoever_left_one_home_and_lives_in_another_keeps_the_one_he_lives_in(w, days, both):
    old, new = w.g.ids["a5"], w.g.ids["b1"]
    first, second = w.bill(DANA, OCT), w.bill(DANA, NOV)
    w.holding(DANA, ends_on="2026-10-31")
    w.holds(DANA, new, "2026-11-01")
    w.also_on_card(DANA, new, "2026-11-01")
    w.sign_in(DANA, PHONE_A)
    w.after_leaving(days)
    assert told(w, DANA) == {second["id"]: (new,), **({first["id"]: (old,)} if both else {})}
    got = w.get(DANA)
    assert (got["since"], got["until"]) == ("2026-10-01" if both else "2026-11-01", None)
    assert set(used(w, DANA)) == {(new,), *([(old,)] if both else [])}
    if not both:
        assert ask_all(w, DANA, first["id"]) == nothing_there(w, DANA)
        for path in ("", "/usage", f"/electricity/{second['id']}"):
            assert old not in w.g.get(w.phones[DANA], f"/api/bills{path}").text


def test_a_contract_that_was_renewed_is_not_leaving(w):
    bill, home = w.bill(DANA, OCT), w.g.ids["a5"]
    w.holding(DANA, ends_on="2026-10-31")
    w.holds(DANA, home, "2026-11-01")
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [bill["id"]]
    w.sql("UPDATE customer_holdings SET starts_on = '2027-01-01' WHERE unit_id = ? AND starts_on = '2026-11-01'", home)
    closed(w, DANA)


def test_the_days_after_leaving_are_the_system_administrators_and_up_to_180(w):
    from smplwise.services.tenants import settings_doc as sd

    spec = sd.SCHEMA["bills.days_after_leaving"]
    assert (spec.default, spec.lo, spec.hi, spec.who, spec.per_building) == (0, 0, 180, "sys", False)
    now = w.g.c.get(f"{API}/tenants/settings").json()
    assert now["values"]["bills.days_after_leaving"] == 0
    for bad in (-1, 181, "7", None):
        r = w.g.c.put(f"{API}/tenants/settings", json={"revision": now["revision"], "values": {"bills.days_after_leaving": bad}})
        assert r.status_code == 422, (bad, r.text)


def test_nothing_of_the_office_is_in_any_answer(w):
    bill = w.bill(DANA, NOV)
    w.api("POST", f"/energy/bills/{bill['id']}/sent", {"how": "email", "note": "הערה על המשלוח"})
    w.sign_in(DANA, PHONE_A)
    w.report(DANA, bill["id"])
    w.api("POST", f"/energy/bills/{bill['id']}/paid", {"at": "2026-12-09", "before_issue": True, "reference": "אסמכתה 77"})
    everything = "".join(json.dumps(w.get(DANA, p), ensure_ascii=False) for p in ("", f"/electricity/{bill['id']}", "/usage"))
    for word in (TAX_ID, "הערה", "אסמכתה", "joni", "issued_by", "customer_id", "account_id", w.accounts[DANA]["id"], "מונה 5"):
        assert word not in everything, word


def test_the_file_of_a_bill(w):
    w.bill(DANA, OCT)
    bill = w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    r = w.get(DANA, f"/electricity/{bill['id']}/file")
    assert r.content.startswith(b"%PDF") and r.headers["content-type"] == "application/pdf" and "no-store" in r.headers["cache-control"]
    drawn = w.drawn[-1]
    assert TAX_ID not in json.dumps(drawn), "no identity number in what a resident's file is drawn from"
    days = [p["from"] for p in [*drawn["history"]["previous"], drawn["history"]["same_period_last_year"]] if p]
    assert days == ["2026-10-01"], "the chart begins with the stay"
    assert drawn["totals"] == bill["snapshot"]["totals"] and drawn["lines"] == bill["snapshot"]["lines"], "the money is the sealed bill's"


def test_a_file_drawn_for_a_resident_prints_the_id_of_the_sealed_bill(w):
    """The short id in the footer is how the office and the resident know they hold the same bill."""
    from smplwise.services.bill_pdf_model import BillSnapshot

    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.get(DANA, f"/electricity/{bill['id']}/file")
    assert w.drawn[-1]["history"]["previous"] == [], "the days before the stay are not in it"
    assert BillSnapshot.from_billing_snapshot(w.drawn[-1]).snapshot_hash == BillSnapshot.from_billing_snapshot(bill["snapshot"]).snapshot_hash


def test_a_file_that_cannot_be_made_is_a_refusal_not_a_failure_of_the_server(w):
    from smplwise.services import energy_billing_pdf as pdfseam

    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)

    def broken(snapshot, **_kw):
        raise RuntimeError("no")

    pdfseam.set_renderer(broken)
    assert w.get(DANA, f"/electricity/{bill['id']}/file", 409) == {"code": "file_failed"}
    pdfseam.set_renderer(pdfseam.UNAVAILABLE)
    assert w.get(DANA, f"/electricity/{bill['id']}/file", 409) == {"code": "file_unavailable"}
    assert w.get(DANA)["items"][0]["file"] is False, "the page offers no file it cannot give"


def test_the_files_are_limited_for_each_person_on_all_his_phones(w):
    """Ten a minute. Whoever asked for more waits; the others get theirs."""
    bill, elis = w.bill(DANA, OCT), w.bill(ELI, OCT)
    w.sign_in(DANA, PHONE_A)
    w.sign_in("her other phone", PHONE_A)
    w.sign_in(ELI, PHONE_B)
    path = f"/electricity/{bill['id']}/file"
    for _ in range(10):
        w.get(DANA, path)
    for phone in (DANA, "her other phone"):
        r = w.g.get(w.phones[phone], f"/api/bills{path}")
        assert r.status_code == 429 and r.json()["code"] == "rate_limited" and int(r.headers["retry-after"]) == r.json()["retry_after_s"] > 0
    assert w.ids(DANA) == [bill["id"]], "the list itself is still there"
    w.get(ELI, f"/electricity/{elis['id']}/file")


def test_consumption_is_limited_for_each_person_on_all_his_phones(w):
    w.sign_in(DANA, PHONE_A)
    w.sign_in("her other phone", PHONE_A)
    w.sign_in(ELI, PHONE_B)
    for _ in range(20):
        w.get(DANA, "/usage")
    w.get("her other phone", "/usage", 429)
    w.get(ELI, "/usage")


def test_a_person_has_one_file_drawn_at_a_time(w, monkeypatch):
    """The places to draw are few: nobody holds them all."""
    from smplwise.services import energy_billing_pdf as pdfseam
    from smplwise.services import resident_bills as rb

    drawing, said = rb.Drawing(), []

    def another(person: str) -> str:
        try:
            return rb.draw(drawing, person, {"of": "the other"}, None).decode()
        except rb.FileRefused as exc:
            return exc.code

    def render(snapshot, **_kw):
        if snapshot["of"] == "dana":
            said.extend([another("dana"), another("eli")])
        return b"%PDF"

    monkeypatch.setattr(pdfseam, "render", render)
    for _ in range(2):  # the place is free again after each
        assert rb.draw(drawing, "dana", {"of": "dana"}, None) == b"%PDF"
    assert said == ["busy", "%PDF"] * 2


def test_consumption_by_month_from_the_entry(w):
    w.since(DANA, "2026-10-12")
    w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    got = w.get(DANA, "/usage")
    assert TW.ResidentUsage.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    assert [(k["kind"], k["unit"]) for k in got["items"]] == [("electricity", "kwh")]
    months = got["items"][0]["months"]
    assert [m["month"] for m in months] == ["2026-10", "2026-11", "2026-12"]
    # 20 days of October, one of them with 25 hours; then the bill's own number; then until now
    assert months[0] == {"month": "2026-10", "period": {"start": "2026-10-12", "end": "2026-10-31"}, "quantity": "481.00", "complete": True}
    assert months[1] == {"month": "2026-11", "period": {"start": "2026-11-01", "end": "2026-11-30"}, "quantity": "720.00", "complete": True}
    assert months[2]["period"] == {"start": "2026-12-01", "end": "2026-12-10"} and months[2]["complete"] is False
    assert float(months[2]["quantity"]) == pytest.approx(228, abs=1)


def test_consumption_ends_with_the_exit(w):
    w.after_leaving(30)
    w.holding(DANA, ends_on="2026-11-15")
    w.sign_in(DANA, PHONE_A)
    months = w.get(DANA, "/usage")["items"][0]["months"]
    assert [(m["month"], m["period"]["end"], m["quantity"]) for m in months] == [("2026-10", "2026-10-31", "745.00"), ("2026-11", "2026-11-15", "360.00")]


def test_an_account_that_was_not_his_yet_is_not_counted(w):
    """The customer holds the place since October; the account in his name began in November."""
    w.sql("UPDATE energy_accounts SET first_period_start = '2026-11-01' WHERE id = ?", w.accounts[DANA]["id"])
    w.sign_in(DANA, PHONE_A)
    months = w.get(DANA, "/usage")["items"][0]["months"]
    assert [(m["month"], m["quantity"]) for m in months][:2] == [("2026-10", None), ("2026-11", "720.00")]


def test_beside_a_second_unit_consumption_is_of_a_meter_that_says_its_unit(w):
    """While the meter has no unit only sealed bills speak of the days before the second unit, and nothing of the days since."""
    w.holds(DANA, w.g.ids["b1"], "2026-11-10")
    w.also_on_card(DANA, w.g.ids["b1"], "2026-11-10")
    w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    (item,) = w.get(DANA, "/usage")["items"]
    assert units_of(item) == (w.g.ids["a5"],)
    assert [(m["month"], m["period"]["end"], m["quantity"]) for m in item["months"]] == [("2026-10", "2026-10-31", "745.00"), ("2026-11", "2026-11-09", None)]
    w.stand("m1", w.g.ids["a5"])
    (item,) = w.get(DANA, "/usage")["items"]
    assert [(m["month"], m["quantity"], m["complete"]) for m in item["months"]][:2] == [("2026-10", "745.00", True), ("2026-11", "720.00", True)]


def test_a_place_held_again_under_a_new_contract_is_one_place(w):
    w.holding(DANA, ends_on="2026-10-31")
    w.api("POST", f"/customers/{w.customers[DANA]['id']}/holdings", {"unit_id": w.g.ids["a5"], "starts_on": "2026-11-01"})
    oct_ = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [oct_["id"]]
    assert [m["quantity"] for m in w.get(DANA, "/usage")["items"][0]["months"]][:2] == ["745.00", "720.00"]


def test_an_account_that_was_closed_long_ago_does_not_make_the_later_months_partial(w):
    """An account of his that ended before the month says nothing about it; two accounts one after the other make one whole month."""
    old = w.accounts[DANA]["id"]
    w.sql("UPDATE energy_accounts SET deleted_at = '2026-10-15T09:00:00Z' WHERE id = ?", old)
    w.account(DANA, "מונה 5", "2026-10-16", w.customers[DANA]["billing"]["id"])
    w.sign_in(DANA, PHONE_A)
    months = w.get(DANA, "/usage")["items"][0]["months"]
    assert [(m["month"], m["quantity"], m["complete"]) for m in months][:2] == [("2026-10", "745.00", True), ("2026-11", "720.00", True)]


def test_a_month_without_readings_is_not_zero(w):
    w.readings.m["m1"].readings.clear()
    w.sign_in(DANA, PHONE_A)
    assert [(m["quantity"], m["complete"]) for m in w.get(DANA, "/usage")["items"][0]["months"]] == [(None, False)] * 3


# ---------------------------------------------------------------- the unit of a bill

def test_a_bill_and_a_consumption_name_the_unit_they_are_of(w):
    unit, home = w.parking(), w.g.ids["a5"]
    flat, space = w.bill(DANA, OCT), w.bill(PARKING, OCT)
    w.sign_in(DANA, PHONE_A)
    got = {b["id"]: b["places"] for b in w.get(DANA)["items"]}
    assert got == {flat["id"]: [flat_5(w)],
                   space["id"]: [{"id": unit, "kind": "parking", "name": {"he": "חניה 17", "en": "Parking 17", "ar": "موقف 17", "ru": "Парковка 17"}}]}
    assert w.get(DANA, f"/electricity/{space['id']}")["bill"]["places"] == got[space["id"]]
    assert w.report(DANA, space["id"]).json()["bill"]["places"] == got[space["id"]]
    me = w.g.get(w.phones[DANA], "/api/me").json()
    assert {p["id"] for places in got.values() for p in places} <= {u["id"] for c in me["cards"] for u in c["units"]}, "nothing he was not told of"
    assert used(w, DANA) == {(home,): ["2026-10", "2026-11", "2026-12"], (unit,): ["2026-10", "2026-11", "2026-12"]}
    months = {units_of(u): u["months"][0]["quantity"] for u in w.get(DANA, "/usage")["items"]}
    assert months == {(home,): "745.00", (unit,): "372.50"}


def test_of_several_units_nothing_is_sent_that_does_not_say_which_one_it_is_of(w):
    unit, home = w.parking(), w.g.ids["a5"]
    flat, space = w.bill(DANA, OCT)["id"], w.bill(PARKING, OCT)["id"]
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {flat: (home,), space: (unit,)}
    w.stand("m3", None)
    assert told(w, DANA) == {flat: (home,)} and set(used(w, DANA)) == {(home,)}
    assert ask_all(w, DANA, space) == nothing_there(w, DANA)
    for floor in (None, w.g.ids["floor2"]):  # without a place, and a meter the whole floor shares
        w.stand("m1", None, floor)
        assert told(w, DANA) == used(w, DANA) == {}
    w.stand("m3", unit)
    assert told(w, DANA) == {space: (unit,)}


def test_a_bill_of_two_units_of_his_names_both(w):
    unit, home = w.parking(), w.g.ids["a5"]
    w.counts(DANA, "m1", "m3")
    both = w.bill(DANA, OCT)["id"]
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {both: (home, unit)}, "the home first"
    assert w.get(DANA)["items"][0]["places"][0] == flat_5(w)
    assert set(used(w, DANA)) == {(home, unit), (unit,)}
    w.stand("m3", None)
    assert told(w, DANA) == {}, "one of its meters has no unit"
    w.stand("m3", w.g.ids["a9"])
    assert told(w, DANA) == {}, "one of them is of a neighbour's"
    assert ask_all(w, DANA, both) == nothing_there(w, DANA)
    w.stand("m3", None, w.g.ids["floor2"])
    assert told(w, DANA) == {both: (home,)}, "a meter the floor shares beside his own changes nothing"


def test_a_bill_of_his_only_unit_that_counts_a_neighbours_meter_too_is_not_sent(w):
    w.counts(DANA, "m1", "m2")
    bill, home = w.bill(DANA, OCT)["id"], w.g.ids["a5"]
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {bill: (home,)}, "his only unit, and no meter says anything else"
    w.stand("m1", home)
    w.stand("m2", w.g.ids["a9"])
    assert told(w, DANA) == {} and ask_all(w, DANA, bill) == nothing_there(w, DANA)


def test_a_unit_that_is_not_his_any_more_opens_nothing_of_the_days_after(w):
    unit, home = w.parking(until="2026-10-31"), w.g.ids["a5"]
    flat = [w.bill(DANA, OCT)["id"], w.bill(DANA, NOV)["id"]]
    space = [w.bill(PARKING, OCT)["id"], w.bill(PARKING, NOV)["id"]]
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {flat[0]: (home,), flat[1]: (home,)}, "he left the parking"
    w.after_leaving(60)
    assert told(w, DANA) == {flat[0]: (home,), flat[1]: (home,), space[0]: (unit,)}
    assert ask_all(w, DANA, space[1]) == nothing_there(w, DANA)
    assert used(w, DANA) == {(home,): ["2026-10", "2026-11", "2026-12"], (unit,): ["2026-10"]}
    w.sql("DELETE FROM tenant_card_units WHERE unit_id = ?", unit)  # what taking it off the card does
    assert w.ids(DANA) == flat[::-1], "the bills of the flat are hers as before"
    for bill in space:
        assert ask_all(w, DANA, bill) == nothing_there(w, DANA)
    assert set(used(w, DANA)) == {(home,)}
    for path in ("", "/usage", f"/electricity/{flat[0]}"):
        assert unit not in w.g.get(w.phones[DANA], f"/api/bills{path}").text


def test_a_bill_is_of_the_unit_he_held_on_its_days_wherever_the_meter_stands_today(w):
    """A meter was taken to another unit. The bill was sealed in his name while he held one unit, so it is that one's; the readings of a
    meter that stands elsewhere are not his."""
    bill, home = w.bill(DANA, OCT)["id"], w.g.ids["a5"]
    w.stand("m1", w.g.ids["a9"])
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {bill: (home,)}
    (item,) = w.get(DANA, "/usage")["items"]
    assert units_of(item) == (home,)
    assert [(m["month"], m["quantity"]) for m in item["months"]] == [("2026-10", "745.00"), ("2026-11", None), ("2026-12", None)]
    assert w.g.ids["a9"] not in w.g.get(w.phones[DANA], "/api/bills/usage").text


def test_consumption_of_one_home_is_whole_beside_the_account_of_another(w):
    """He moved, and each home has an account of its own: the one of the old home does not make the months of the new one partial."""
    old, new = w.g.ids["a5"], w.g.ids["b1"]
    w.after_leaving(60)
    w.holding(DANA, ends_on="2026-10-31")
    w.holds(DANA, new, "2026-11-01")
    w.also_on_card(DANA, new, "2026-11-01")
    w.readings.add_meter("m3", "מונה 17")
    w.readings.linear("m3", utc(2026, 6, 30, 21), NOW, 1_000_000, 500, dt.timedelta(hours=6))
    w.account(PARKING, "מונה 17", "2026-11-01", w.customers[DANA]["billing"]["id"])
    w.stand("m1", old)
    w.stand("m3", new)
    w.sign_in(DANA, PHONE_A)
    items = {units_of(u): [(m["month"], m["quantity"], m["complete"]) for m in u["months"]] for u in w.get(DANA, "/usage")["items"]}
    assert set(items) == {(old,), (new,)}
    assert items[(old,)] == [("2026-10", "745.00", True)] and items[(new,)][0] == ("2026-11", "360.00", True)


def test_two_people_of_one_customer_in_two_homes_see_each_only_his_own(w):
    """An employer who holds both homes, in two buildings, and "receives bills" on both cards."""
    w.parking()
    other = w.g.ids["b1"]
    w.sql("UPDATE customer_holdings SET unit_id = ? WHERE unit_id = (SELECT unit_id FROM tenant_card_units WHERE id = 'p17')", other)
    w.sql("DELETE FROM tenant_card_units WHERE id = 'p17'")
    w.stand("m3", other)
    w.since(BINA, "2026-10-01")
    w.mark(DANA, BINA)
    bills = {DANA: w.bill(DANA, OCT)["id"], BINA: w.bill(PARKING, OCT)["id"]}
    w.sign_in(DANA, PHONE_A)
    w.sign_in(BINA, PHONE_C, "building_b")
    for me, neighbour, unit in ((DANA, BINA, w.g.ids["a5"]), (BINA, DANA, other)):
        assert told(w, me) == {bills[me]: (unit,)} and set(used(w, me)) == {(unit,)}
        assert ask_all(w, me, bills[neighbour]) == nothing_there(w, me)


def test_a_meter_of_a_unit_that_was_merged_is_of_the_unit_it_became(w):
    unit, home = w.parking(), w.g.ids["a5"]
    space = w.bill(PARKING, OCT)["id"]
    w.sign_in(DANA, PHONE_A)
    w.sql("DELETE FROM tenant_card_units WHERE unit_id = ?", unit)
    w.sql("UPDATE customer_holdings SET ends_on = '2026-11-30' WHERE unit_id = ?", unit)
    w.sql("UPDATE tenant_units SET merged_into = ?, deleted_at = '2026-12-01T08:00:00Z' WHERE id = ?", home, unit)
    assert ask_all(w, DANA, space) == nothing_there(w, DANA), "both were held, and nobody knows of which one she was"
    w.holding(DANA, starts_on="2026-12-01")
    assert told(w, DANA) == {space: (home,)}


def test_the_days_without_a_bill_name_their_unit(w):
    unit = w.parking()
    for name in (DANA, PARKING):
        w.opened(name, "2026-11-20T09:00:00Z")
    w.sign_in(DANA, PHONE_A)
    assert {units_of(u): u["period"] for u in w.get(DANA)["unbilled"]} == {(p,): {"start": OCT[0], "end": OCT[1]} for p in (w.g.ids["a5"], unit)}
    w.stand("m3", None)
    assert [units_of(u) for u in w.get(DANA)["unbilled"]] == [(w.g.ids["a5"],)], "days of a unit nobody can name are not told"


def test_a_water_bill_names_its_unit_too(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    bill = w.water_bill(DANA, OCT)
    with w.g.db.connection() as conn:
        meter = conn.execute("SELECT meter_id FROM water_account_meters WHERE account_id = ?", (w.waters[DANA]["id"],)).fetchone()[0]
    w.stand(meter, w.g.ids["a5"])
    w.sign_in(DANA, PHONE_A)
    assert told(w, DANA) == {bill["id"]: (w.g.ids["a5"],)}
    assert [units_of(u) for u in w.get(DANA, "/usage")["items"] if u["kind"] == "water"] == [(w.g.ids["a5"],)]


# ---------------------------------------------------------------- an account that was somebody else's, or counted another meter

def month_of(w, card, kind="electricity"):
    return {m["month"]: (m["quantity"], m["complete"]) for u in w.get(card, "/usage")["items"] if u["kind"] == kind for m in u["months"]}


@pytest.mark.parametrize("kind", ["electricity", "water"])
def test_an_account_that_moved_to_him_brings_nothing_from_before(w, monkeypatch, kind):
    w.turn_water_on(monkeypatch)
    accounts, base, bill = (w.accounts, "/energy", w.bill) if kind == "electricity" else (w.waters, WATER, w.water_bill)
    bill(DANA, OCT), bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    months, unbilled = month_of(w, DANA, kind), [u for u in w.get(DANA)["unbilled"] if u["kind"] == kind]
    assert months["2026-10"][0] and months["2026-12"][0] and unbilled == []
    w.hand(accounts[ELI], DANA, base)
    assert month_of(w, DANA, kind) == months
    assert [u for u in w.get(DANA)["unbilled"] if u["kind"] == kind] == []


def test_only_a_sealed_bill_in_his_own_name_is_his_consumption(w):
    """Nothing says when the account moved; the bills say whose the days were."""
    for name in (DANA, ELI):
        w.bill(name, OCT), w.bill(name, NOV)
    w.sign_in(DANA, PHONE_A)
    months = month_of(w, DANA)
    w.sql("UPDATE energy_accounts SET customer_id = ? WHERE id = ?", w.customers[DANA]["billing"]["id"], w.accounts[ELI]["id"])
    after = month_of(w, DANA)
    assert (after["2026-10"], after["2026-11"]) == (months["2026-10"], months["2026-11"])


def test_the_chart_of_an_account_that_moved_to_him_has_nothing_from_before(w):
    w.bill(ELI, OCT)
    w.hand(w.accounts[ELI], DANA)
    bill = w.bill(ELI, NOV)  # of the same account, in the name of דנה now
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [bill["id"]]
    w.get(DANA, f"/electricity/{bill['id']}/file")
    assert w.drawn[-1]["history"]["previous"] == [] and w.drawn[-1]["totals"] == bill["snapshot"]["totals"]


def test_the_chart_keeps_the_bills_in_his_own_name(w):
    w.bill(DANA, OCT)
    bill = w.bill(DANA, NOV)
    w.hand(w.accounts[DANA], ELI)
    w.hand(w.accounts[DANA], DANA)
    w.sign_in(DANA, PHONE_A)
    w.get(DANA, f"/electricity/{bill['id']}/file")
    assert [p["from"] for p in w.drawn[-1]["history"]["previous"]] == [OCT[0]]


def test_an_account_that_counts_another_meter_tells_no_days_from_before(w):
    w.bill(DANA, OCT)
    w.edit(w.accounts[DANA], formula={"text": "[מונה 9]"})
    w.sign_in(DANA, PHONE_A)
    months = month_of(w, DANA)
    assert (months["2026-10"], months["2026-11"]) == (("745.00", True), (None, False))


@pytest.mark.parametrize("kept", ["mark", "log"])
def test_the_day_an_account_moved_is_known_from_either_record(w, kept):
    """The log is kept for a time, and an account that moved before there was a mark is only in the log."""
    w.sign_in(DANA, PHONE_A)
    months = month_of(w, DANA)
    w.hand(w.accounts[ELI], DANA)
    if kept == "mark":
        w.sql("DELETE FROM audit_log")
    else:
        w.sql("DELETE FROM settings WHERE key LIKE 'billing.account_since.%'")
        w.sql("UPDATE audit_log SET at = '2026-12-08T10:00:00Z' WHERE resource_id = ? AND action = 'energy.account.update'", w.accounts[ELI]["id"])
    after = month_of(w, DANA)
    assert (after["2026-10"], after["2026-11"]) == (months["2026-10"], months["2026-11"])


@pytest.mark.parametrize("kind", ["electricity", "water"])
def test_an_account_saved_with_nothing_new_goes_on_telling_its_days(w, monkeypatch, kind):
    """A form sends all of its fields, the customer and the meters too."""
    w.turn_water_on(monkeypatch)
    account, base = (w.accounts[DANA], "/energy") if kind == "electricity" else (w.waters[DANA], WATER)
    w.sign_in(DANA, PHONE_A)
    months = month_of(w, DANA, kind)
    now = w.api("GET", f"{base}/accounts/{account['id']}")
    w.edit(account, base, name="שם אחר", customer_id=w.customers[DANA]["billing"]["id"], formula={"ast": now["formula"]["ast"]})
    assert month_of(w, DANA, kind) == months and months["2026-10"][0]
    with w.g.db.connection() as conn:
        said = conn.execute("SELECT details_json FROM audit_log WHERE resource_id = ? AND action LIKE '%account.update'", (account["id"],)).fetchall()
    assert [json.loads(r[0])["fields"] for r in said] == [["name"]]


# ---------------------------------------------------------------- water

def test_water_bills_stand_beside_the_electricity_bills(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    power = w.bill(DANA, OCT)
    bill, his = w.water_bill(DANA, NOV), w.water_bill(ELI, NOV)
    draft = w.water_bill(DANA, OCT, issue=False)
    w.sign_in(DANA, PHONE_A)
    got = w.get(DANA)
    assert TW.ResidentBills.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    assert [(b["kind"], b["id"]) for b in got["items"]] == [("water", bill["id"]), ("electricity", power["id"])]
    assert got["latest"] == {"electricity": power["id"], "water": bill["id"]}
    assert (got["items"][0]["quantity"], got["items"][0]["unit"], got["items"][0]["total"]) == ("36.000", "m3", "649.95")
    one = w.get(DANA, f"/water/{bill['id']}")
    assert TW.ResidentBill.model_validate(one).model_dump(mode="json", exclude_unset=True) == one
    assert [(ln["what"], ln["quantity"], ln["unit_price"], ln["amount"], ln["total"]) for ln in one["lines"]] == [
        ("water", "36.000", "10.2000", "367.20", "433.30"), ("sewage", "36.000", "5.1000", "183.60", "216.65")]
    for other in (his, draft):
        assert ask_all(w, DANA, other["id"], "water") == nothing_there(w, DANA)
    assert ask_all(w, DANA, bill["id"], "electricity") == nothing_there(w, DANA)


def test_water_consumption_by_month(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    w.since(DANA, "2026-10-12")
    w.water_bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    power, water = w.get(DANA, "/usage")["items"]
    assert (power["kind"], water["kind"], water["unit"]) == ("electricity", "water", "m3")
    assert [(m["month"], m["quantity"], m["complete"]) for m in water["months"]][:2] == [("2026-10", "24.050", True), ("2026-11", "36.000", True)]


def test_a_water_bill_is_reported_paid_like_an_electricity_bill(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    bill = w.water_bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    assert w.report(DANA, bill["id"], "water").json()["bill"]["report"]["state"] == "waiting"
    assert [(r["kind"], r["bill_id"]) for r in w.api("GET", "/resident-bills/reports")["items"]] == [("water", bill["id"])]
    w.api("POST", f"{WATER}/bills/{bill['id']}/paid", {"at": "2026-12-09", "before_issue": True})
    assert w.get(DANA)["items"][0]["receipt"] == {"paid_on": "2026-12-09", "total": "649.95", "name": DANA, "means": "transfer"}
    assert w.api("GET", "/resident-bills/reports")["items"] == []


def test_a_water_bill_has_the_same_file_as_an_electricity_bill(w, monkeypatch):
    """One mechanism (services/energy_billing_pdf.py) draws both."""
    w.turn_water_on(monkeypatch)
    bill = w.water_bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA)["items"][0]["file"] is True
    r = w.get(DANA, f"/water/{bill['id']}/file")
    assert r.content.startswith(b"%PDF") and r.headers["content-type"] == "application/pdf"
    assert w.drawn[-1]["totals"] == bill["snapshot"]["totals"] and TAX_ID not in json.dumps(w.drawn[-1])


def test_water_bills_do_not_exist_while_the_water_module_is_off(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    bill = w.water_bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    w.report(DANA, bill["id"], "water")
    w.api("PUT", f"{WATER}/settings", {"water.enabled": False})
    assert w.ids(DANA) == []
    assert ask_all(w, DANA, bill["id"], "water") == nothing_there(w, DANA)
    assert w.api("GET", "/resident-bills/reports")["items"] == []
    w.api("POST", f"/resident-bills/water/{bill['id']}/decline", {}, 404)


# ---------------------------------------------------------------- a bill that was corrected after it was paid

def as_told(w, name=DANA):
    (row,) = w.get(name)["items"]
    return row["state"], row["due_on"], row["can_report"], row["receipt"], row["report"], row["corrected"]


def corrected(bill, day="2026-12-09"):
    """How a correction of this paid bill, of the same sum, is told: which bill was marked, its sum, when, and the difference."""
    was = {"number": bill["number"], "paid_total": bill["snapshot"]["totals"]["total"], "paid_on": day, "difference": "0.00", "settles": None}
    return "corrected_after_payment", None, False, None, None, was


def test_a_bill_corrected_after_it_was_paid_is_not_a_bill_to_pay(w):
    bill = w.bill(DANA, OCT)
    w.paid(bill)
    new = w.correct(bill)
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [new["id"]] and as_told(w) == corrected(bill)
    assert w.get(DANA, f"/electricity/{new['id']}")["bill"]["state"] == "corrected_after_payment"
    r = w.report(DANA, new["id"])
    assert r.status_code == 200 and r.json()["bill"]["state"] == "corrected_after_payment" and r.json()["bill"]["report"] is None
    assert w.api("GET", "/resident-bills/reports")["items"] == []
    w.paid(new)
    assert as_told(w)[0] == "paid" and as_told(w)[3]["paid_on"] == "2026-12-09" and as_told(w)[5] is None, "the management closed it"


def test_a_correction_of_a_correction_still_knows_of_the_payment(w):
    bill = w.bill(DANA, OCT)
    w.paid(bill)
    second = w.correct(bill)
    third = w.correct(second)
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [third["id"]] and as_told(w) == corrected(bill)


def test_the_last_payment_of_the_line_is_the_one_that_is_told(w):
    bill = w.bill(DANA, OCT)
    w.sql("UPDATE energy_bills SET total = '1.00' WHERE id = ?", bill["id"])
    w.api("POST", f"/energy/bills/{bill['id']}/paid", {"at": "2026-12-02", "before_issue": True})
    second = w.correct(bill)
    w.paid(second)
    w.correct(second)
    w.sign_in(DANA, PHONE_A)
    assert as_told(w) == corrected(second)


def test_a_bill_corrected_before_it_was_paid_is_a_bill_to_pay(w):
    new = w.correct(w.bill(DANA, OCT))
    w.sign_in(DANA, PHONE_A)
    assert as_told(w) == ("to_pay", new["due_date"], True, None, None, None)


def test_a_payment_of_another_customer_is_not_told(w):
    bill = w.bill(DANA, OCT)
    w.paid(bill)
    new = w.correct(bill)
    w.sql("UPDATE energy_bills SET customer_id = ? WHERE id = ?", w.customers[BEFORE]["billing"]["id"], bill["id"])
    w.sign_in(DANA, PHONE_A)
    assert as_told(w) == ("to_pay", new["due_date"], True, None, None, None)


def test_a_water_bill_corrected_after_it_was_paid(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    bill = w.water_bill(DANA, OCT)
    w.paid(bill, WATER)
    w.correct(bill, WATER)
    w.sign_in(DANA, PHONE_A)
    assert as_told(w) == corrected(bill)


# ---------------------------------------------------------------- the first days of a new resident, not billed yet

def unbilled(w, name=DANA):
    return [(u["kind"], u["period"]["start"], u["period"]["end"]) for u in w.get(name)["unbilled"]]


def test_the_first_days_that_are_on_no_bill_yet_are_told_until_they_are_billed(w):
    w.opened(DANA, "2026-11-06T08:00:00Z")
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == [] and unbilled(w) == [("electricity", *OCT)], "November is made by the run, so nothing is said of it"
    got = w.get(DANA)
    assert TW.ResidentBills.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    draft = w.bill(DANA, OCT, issue=False)
    assert unbilled(w) == [("electricity", *OCT)], "a draft is not a bill"
    w.api("POST", f"/energy/bills/{draft['id']}/issue", {"row_version": draft["row_version"], "client_request_id": crid()})
    assert unbilled(w) == []


def test_days_in_a_row_are_told_as_one(w):
    w.opened(DANA, "2026-12-03T08:00:00Z")
    w.sign_in(DANA, PHONE_A)
    assert unbilled(w) == [("electricity", OCT[0], NOV[1])]


def test_an_account_opened_in_time_has_nothing_to_tell(w):
    w.opened(DANA, "2026-10-02T08:00:00Z")
    w.sign_in(DANA, PHONE_A)
    assert unbilled(w) == []


def test_unbilled_days_that_are_not_all_his_are_not_told(w):
    w.opened(DANA, "2026-11-06T08:00:00Z")
    w.since(DANA, "2026-10-15")
    w.sign_in(DANA, PHONE_A)
    assert unbilled(w) == []


@pytest.mark.parametrize("change", ["UPDATE energy_accounts SET status = 'paused' WHERE id = ?", "UPDATE energy_accounts SET deleted_at = '2026-12-01T00:00:00Z' WHERE id = ?"])
def test_a_closed_account_promises_no_bill(w, change):
    w.opened(DANA, "2026-11-06T08:00:00Z")
    w.sql(change, w.accounts[DANA]["id"])
    w.sign_in(DANA, PHONE_A)
    assert unbilled(w) == []


def test_whoever_lived_there_long_before_the_account_is_not_new(w):
    """Bills of those days were made outside the system."""
    w.opened(DANA, "2026-11-06T08:00:00Z")
    w.holding(DANA, starts_on="2025-01-01")
    w.since(DANA, "2025-01-01")
    w.sign_in(DANA, PHONE_A)
    assert unbilled(w) == []


# ---------------------------------------------------------------- "I paid"

def test_a_report_never_marks_a_bill_paid_and_the_receipt_waits_for_the_management(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    r = w.report(DANA, bill["id"])
    assert r.status_code == 200, r.text
    got = r.json()["bill"]
    assert TW.ResidentBillReported.model_validate(r.json()).model_dump(mode="json", exclude_unset=True) == r.json()
    assert (got["state"], got["receipt"], got["can_report"], got["report"]["state"]) == ("to_pay", None, False, "waiting")
    assert w.g.rows("SELECT state, paid_at FROM energy_bills WHERE id = ?", bill["id"]) == [{"state": "issued", "paid_at": None}]
    w.api("POST", f"/energy/bills/{bill['id']}/paid", {"at": "2026-12-09", "before_issue": True, "reference": "אסמכתה 77"})
    after = w.get(DANA)["items"][0]
    assert after["receipt"] == {"paid_on": "2026-12-09", "total": bill["snapshot"]["totals"]["total"], "name": DANA, "means": None}, "the office wrote its own reference"
    assert (after["state"], after["report"], after["can_report"]) == ("paid", None, False)


def test_the_receipt_says_how_he_paid_when_the_office_confirmed_it_as_he_said(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.report(DANA, bill["id"], means="cheque")
    w.api("POST", f"/energy/bills/{bill['id']}/paid", {"at": "2026-12-09", "before_issue": True})
    assert w.get(DANA)["items"][0]["receipt"]["means"] == "cheque"


def test_a_bill_paid_without_a_report_has_a_receipt_that_does_not_guess_how(w):
    bill = w.bill(DANA, OCT)
    w.api("POST", f"/energy/bills/{bill['id']}/paid", {"at": "2026-12-09", "before_issue": True})
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA)["items"][0]["receipt"]["means"] is None
    r = w.report(DANA, bill["id"])
    assert r.status_code == 200 and r.json()["bill"]["report"] is None, "a paid bill is answered as it is"
    assert w.api("GET", "/resident-bills/reports")["items"] == []


def test_the_same_report_twice_is_one_report(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    rid = crid()
    first, again = w.report(DANA, bill["id"], request=rid), w.report(DANA, bill["id"], request=rid)
    assert first.json() == again.json() and again.headers["x-idempotent-replay"] == "1"
    w.report(DANA, bill["id"])
    assert len(w.g.rows("SELECT id FROM energy_bill_events WHERE bill_id = ? AND action = 'resident_reported'", bill["id"])) == 1


@pytest.mark.parametrize("body", [{}, {"client_request_id": "x"}, {"client_request_id": crid(), "means": "gold"}, {"client_request_id": crid(), "note": "x"},
                                  {"client_request_id": crid(), "means": 1}])
def test_a_report_with_anything_else_in_it_is_refused(w, body):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    assert w.g.post(w.phones[DANA], f"/api/bills/electricity/{bill['id']}/report", body).status_code == 422


def test_the_management_sees_the_waiting_reports_and_may_decline_one(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.report(DANA, bill["id"], means="cheque")
    got = w.api("GET", "/resident-bills/reports")
    assert RW.BillReports.model_validate(got).model_dump(mode="json") == got
    (row,) = got["items"]
    assert (row["kind"], row["bill_id"], row["customer_name"], row["means"], row["period"]) == ("electricity", bill["id"], DANA, "cheque",
                                                                                               {"start": "2026-10-01", "end": "2026-10-31"})
    assert w.api("POST", f"/resident-bills/electricity/{bill['id']}/decline", {})["items"] == []
    mine = w.get(DANA)["items"][0]
    assert mine["report"]["state"] == "declined" and mine["can_report"] and mine["state"] == "to_pay"
    assert w.report(DANA, bill["id"]).json()["bill"]["report"]["state"] == "waiting", "he may report it again"
    w.api("POST", f"/resident-bills/electricity/{bill['id']}/decline", {})
    w.api("POST", f"/resident-bills/electricity/{bill['id']}/decline", {}, 409)
    w.api("POST", f"/resident-bills/electricity/{NO_SUCH}/decline", {}, 404)
    w.api("POST", f"/resident-bills/gas/{bill['id']}/decline", {}, 422)


def test_a_declined_report_is_not_the_means_of_a_later_payment(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.report(DANA, bill["id"], means="cheque")
    w.api("POST", f"/resident-bills/electricity/{bill['id']}/decline", {})
    w.api("POST", f"/energy/bills/{bill['id']}/paid", {})
    assert w.get(DANA)["items"][0]["receipt"]["means"] is None


def test_only_whoever_keeps_the_bills_answers_a_report(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.report(DANA, bill["id"])
    tenants = w.g.bind("noa", "tenants_manager")
    w.api("GET", "/resident-bills/reports", None, 403, tenants)
    w.api("POST", f"/resident-bills/electricity/{bill['id']}/decline", {}, 403, tenants)
    w.switch(False)
    w.api("GET", "/resident-bills/reports", None, 404)
    w.api("POST", f"/resident-bills/electricity/{bill['id']}/decline", {}, 404)


def test_whoever_opens_the_bills_to_a_resident_keeps_the_bills_himself(w):
    """Marking "receives bills" shows them to that person, so it asks for the bills permission too; closing it, and the rest of the contact,
    stay with the building's tenants manager."""
    noa, path = w.g.bind("noa", "tenants_manager"), f"/customers/{w.customers[DANA]['id']}/contacts"
    card = w.g.cards[PARTNER]["id"]
    w.api("POST", path, {"card_id": card, "sees_bills": True}, 403, noa)
    w.api("POST", path, {"card_id": card}, 200, noa)
    w.api("POST", path, {"card_id": w.g.cards[DANA]["id"], "sees_bills": False}, 200, noa)


# ---------------------------------------------------------------- one person

def test_an_answer_is_of_the_person_of_this_session(w):
    """Two people on one browser, one after the other: the first one's session does not answer for the second, and the other way round."""
    mine, his = w.bill(DANA, OCT), w.bill(ELI, OCT)
    a, b = w.sign_in(DANA, PHONE_A), w.sign_in(ELI, PHONE_B)
    assert [x["id"] for x in w.g.get(b, "/api/bills", session=a["session"]).json()["items"]] == [mine["id"]]
    assert [x["id"] for x in w.g.get(a, "/api/bills", session=b["session"]).json()["items"]] == [his["id"]]
    w.api("DELETE", f"/tenants/devices/{a['device_id']}")
    assert w.g.get(b, "/api/bills", session=a["session"]).status_code == 401
    assert w.ids(ELI) == [his["id"]]


def test_the_report_of_one_partner_does_not_say_who_reported(w):
    bill = w.bill(DANA, OCT)
    w.mark(DANA, PARTNER)
    w.sign_in(DANA, PHONE_A)
    w.sign_in(PARTNER, PHONE_PARTNER)
    w.report(PARTNER, bill["id"])
    got = w.get(DANA)["items"][0]
    assert set(got["report"]) == {"state", "on"} and got["report"]["state"] == "waiting"


# ---------------------------------------------------------------- the log

def test_who_opened_a_bill_is_in_the_log_once_a_day_without_a_word_of_it(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    for _ in range(3):
        w.get(DANA, f"/electricity/{bill['id']}")
        w.get(DANA, f"/electricity/{bill['id']}/file")
    w.report(DANA, bill["id"])
    rows = w.g.rows("SELECT card_id, actor_kind, action, detail_json FROM tenant_activity WHERE action LIKE 'bill.%' ORDER BY id")
    assert [r["action"] for r in rows] == ["bill.opened", "bill.file", "bill.reported"]
    assert {(r["card_id"], r["actor_kind"]) for r in rows} == {(w.g.cards[DANA]["id"], "resident")}
    assert json.loads(rows[0]["detail_json"]) == {"kind": "electricity", "bill": bill["id"]}
    logged = {r["action"] for r in w.g.rows("SELECT action FROM audit_log WHERE action LIKE 'tenants.bill.%'")}
    assert logged == {"tenants.bill.opened", "tenants.bill.file", "tenants.bill.reported"}


def test_a_refused_request_leaves_no_row(w):
    his = w.bill(ELI, OCT)
    w.sign_in(DANA, PHONE_A)
    ask_all(w, DANA, his["id"])
    assert w.g.rows("SELECT id FROM tenant_activity WHERE action LIKE 'bill.%'") == []


def test_the_seen_periods_of_the_bill_before_are_september(w):
    """The world itself: the previous customer has an issued bill of the same meter, so the tests above have something to hide."""
    (row,) = w.g.rows("SELECT period_start, state, customer_id FROM energy_bills")
    assert (row["period_start"], row["state"]) == (SEP[0], "issued") and row["customer_id"] == w.customers[BEFORE]["billing"]["id"]
