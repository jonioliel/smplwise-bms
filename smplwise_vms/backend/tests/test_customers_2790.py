"""CUSTOMERS-2790 (docs/changes/CUSTOMERS-2790.md): the customers' parts together - the card, the two doors, the turnover and the unit types.

What one part leaves is what the next one reads: a unit has one name in every answer, a meter that counted for whoever left is free for the
next customer, and one person goes from a new customer to the card of whoever left without a gap. The worlds are those of the parts' own
tests; every name and number is invented."""
from __future__ import annotations

import pytest
from tenants_gate_world import API, set_switch
from test_customer_turnover_2780 import AUGUST, NEW, OLD, PHONE_D, URL, WATER, codes, known_meter, w, water  # noqa: F401 - the turnover's world

ROOM = {"he": "חדר 5", "en": "Room 5"}
STUDIO = "סטודיו"


def called(row: dict | None) -> dict[str, str]:
    """The unit's name in the two languages these tests read."""
    name = (row or {}).get("unit_name") or {}
    return {k: name.get(k) for k in ("he", "en")}


def retype(w, unit: str, key: str) -> None:
    units = {u["id"]: u for f in w.ask("GET", f"{API}/tenants/buildings/{w.ids['building']}/structure/editor")["floors"] for u in f["units"]}
    w.ask("PATCH", f"{API}/tenants/units/{unit}", {"revision": units[unit]["revision"], "type": key})


# ================================================================ one name for a unit

def test_a_unit_has_its_own_name_in_every_answer_about_a_customer(w):
    retype(w, w.ids["a5"], "room")
    card = w.ask("GET", f"{URL}/{w.old['id']}")
    assert called(card["holdings"][0]) == ROOM
    strip = w.ask("GET", f"{URL}/units/{w.ids['a5']}")
    assert called(strip["holding"]) == ROOM
    row = next(r for r in w.ask("GET", f"{URL}/overview")["items"] if r["id"] == w.old["id"])
    assert [called(p) for p in row["places"]] == [ROOM]
    seen = w.ask("POST", f"{URL}/preview", {"door": "electricity", "name": OLD, "customer": {}})
    same = next(s for s in seen["same"] if s["id"] == w.old["id"])
    assert [called(p) for p in same["places"]] == [ROOM]


def test_a_suggestion_names_the_unit_as_it_is_called(w):
    retype(w, w.ids["a9"], "room")
    w.ask("POST", f"{API}/energy/customers", {"name": "אלי מזרחי", "customer": {"not_same": []}}, expect=None)
    with w.db.connection() as conn:  # a customer of the bills from before the customers were turned on
        conn.execute("DELETE FROM customers WHERE id != ?", (w.old["id"],))
    found = [s for s in w.ask("GET", f"{URL}/suggestions")["items"] if s["unit_id"] == w.ids["a9"]]
    assert found and all(called(s) == {"he": "חדר 9", "en": "Room 9"} for s in found)


def test_a_turnover_names_the_unit_as_it_is_called(w):
    retype(w, w.ids["a5"], "room")
    p = w.preview()
    assert called(p["place"]) == ROOM and p["people"] and all(called(x) == ROOM for x in p["people"])
    done = w.save()
    assert called(done["place"]) == ROOM
    assert [called(t["place"]) for t in w.ask("GET", w.url())["items"]] == [ROOM]
    assert [called(t["place"]) for t in w.ask("GET", w.url(customer=w.next_card()))["items"]] == [ROOM]


def test_an_account_that_carried_the_name_of_who_left_is_named_by_the_unit(w):
    retype(w, w.ids["a5"], "room")
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "name": f"חשמל {OLD}"})
    w.save()
    assert [a["name"] for a in w.accounts(w.next_card())] == ["חשמל - חדר 5"]


def test_a_whole_floor_has_no_unit_name(w):
    held = w.customer("רות אלמוג", billing=False, holdings=[{"floor_id": w.ids["floor3"], "starts_on": "2026-09-01", "together": True}])
    assert held["holdings"][0]["unit_name"] is None and held["holdings"][0]["floor_name"]


# ================================================================ one person, from the first screen to the last

def placed(w, mid: str, name: str, unit: str) -> None:
    """A meter of the electricity that stands in a unit (METERS-EASY-CONNECT-2780)."""
    w.meter(mid, name)
    known_meter(w, mid, name)
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET unit_id = ?, floor_id = (SELECT floor_id FROM tenant_units WHERE id = ?) WHERE id = ?", (unit, unit, mid))


def offered(w, unit: str, first: str) -> dict:
    """What the form of a new customer offers on the electricity of the unit."""
    seen = w.ask("POST", f"{URL}/preview", {"door": "electricity", "name": "רות אלמוג", "customer": {"place": {"unit_ids": [unit], "starts_on": first}}})
    return next(a for a in seen["accounts"] if a["medium"] == "electricity")


@pytest.fixture()
def studio(w, water):  # noqa: F811
    """A unit of a type the administrator named himself, with a meter of its own."""
    kind = w.ask("POST", f"{API}/tenants/unit-types", {"name": STUDIO, "plural": "סטודיואים", "base": "apartment"}, expect=201)["key"]
    unit = w.ask("POST", f"{API}/tenants/units", {"floor_id": w.ids["floor3"], "label": "304", "type": kind}, expect=201)["unit"]["id"]
    placed(w, "m7", "מונה 7", unit)
    return unit


def test_from_a_new_customer_to_the_card_of_who_left(w, studio):
    # a new customer from the electricity: the unit, a resident and an account on the meter that stands there
    offer = offered(w, studio, "2026-08-01")
    assert [m["id"] for m in offer["meters"]] == ["m7"] and offer["tariff_id"] == w.tariff
    made = w.ask("POST", f"{API}/energy/customers", {"name": "גלי ורד", "phone": "050-000-0177", "customer": {
        "place": {"unit_ids": [studio], "starts_on": "2026-08-01"}, "contact": {},
        "accounts": [{"medium": "electricity", "meter_ids": ["m7"], "tariff_id": w.tariff}]}}, expect=201)
    cid = made["customer"]["id"]
    # the same customer in the water and at the residents, and the unit by its own name
    assert made["id"] in [c["id"] for c in w.ask("GET", f"{WATER}/customers")["items"]]
    strip = w.ask("GET", f"{URL}/units/{studio}")
    assert (strip["customer"]["id"], called(strip["holding"])["he"]) == (cid, "סטודיו 304")
    card = w.ask("GET", f"{URL}/{cid}")
    assert [(c["name"], c["unit_id"]) for c in card["contacts"]] == [("גלי ורד", studio)]
    account = w.accounts(card)[0]
    assert account["first_period_start"] == "2026-08-01"
    w.issue(w.draft(account["id"], AUGUST))
    # he leaves in the middle of the month, and the unit stays empty
    w.old = card
    left = w.save(next=None, starts_on=None, ends_on="2026-09-05")
    final = left["finals"][0]
    assert (final["period"]["from"], final["period"]["to"], final["state"]) == ("2026-09-01", "2026-09-05", "draft") and left["undo"]["possible"]
    empty = w.ask("GET", f"{URL}/units/{studio}")
    assert empty["customer"] is None and empty["before"]["name"] == "גלי ורד"
    # whoever comes from the form of a new customer finds the meter free from the day after the last bill, and not a day sooner
    assert [m["id"] for m in offered(w, studio, "2026-09-10")["meters"]] == ["m7"]
    assert [m["why"] for m in offered(w, studio, "2026-09-05")["left_out"]] == ["charged"]
    # the next customer is chosen later, from the card of whoever left: the same meter and tariff
    nxt = {"name": "רות אלמוג", "phone": "050-000-0178", "contacts": []}
    entered = w.save(next=nxt, starts_on="2026-09-10")
    new = w.next_card("רות אלמוג")
    assert (entered["starts_on"], called(new["holdings"][0])["he"]) == ("2026-09-10", "סטודיו 304")
    assert [(a["first_period_start"], a["tariff_id"]) for a in w.accounts(new)] == [("2026-09-10", w.tariff)]
    assert w.ask("GET", f"{URL}/units/{studio}")["customer"]["id"] == new["id"]
    # the last bill is issued: no way back until it is cancelled
    bill = w.ask("GET", f"{API}/energy/bills/{final['bill_id']}")
    issued = w.issue(bill)
    after = w.ask("GET", w.url())["items"]
    assert len(after) == 2 and "bill_issued" in codes(after[-1]["undo"]["why"])
    # the card of whoever left: his own days, his bills and nothing of the next one
    parts, his = w.ask("GET", f"{URL}/{cid}/parts"), w.ask("GET", f"{URL}/{cid}")
    assert [(h["running"], h["ends_on"], called(h)["he"]) for h in his["holdings"]] == [(False, "2026-09-05", "סטודיו 304")]
    assert [(m["name"], m["starts_on"], m["ends_on"]) for m in parts["meters"]] == [("מונה 7", "2026-08-01", "2026-09-05")]
    assert issued["id"] in {b["id"] for b in parts["bills"]["items"]} and len(parts["bills"]["items"]) == 2
    assert "רות אלמוג" not in str(parts) + str(his) + str(after)
    theirs = w.ask("GET", f"{URL}/{new['id']}/parts")
    assert [(m["name"], m["starts_on"], m["ends_on"]) for m in theirs["meters"]] == [("מונה 7", "2026-09-10", None)] and theirs["bills"]["items"] == []


def test_with_the_switch_off_the_bills_keep_the_days_of_each(w, studio):
    """A unit that passed on stays so for the bills when the customer card is turned off."""
    set_switch(w.db, "customers.enabled", False)
    assert w.ask("GET", f"{URL}/units/{studio}", expect=404)["code"] == "not_found"
    set_switch(w.db, "customers.enabled", True)
    done = w.save()
    set_switch(w.db, "customers.enabled", False)
    account = w.ask("GET", f"{API}/energy/accounts/{w.acc['id']}")
    assert account["status"] == "paused" and w.ask("GET", f"{API}/energy/bills/{done['finals'][0]['bill_id']}")["period_end"] == "2026-09-14"
