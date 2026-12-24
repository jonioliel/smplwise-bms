"""CUSTOMER-TWO-DOORS-2780 (docs/changes/CUSTOMER-TWO-DOORS-2780.md): one creation form behind the electricity's, the water's and the
residents' creation routes.

Negative first: the switch is off (the three routes are as they were), a failure in the middle leaves nothing, each side sees its own part
only, a private identity number is not told. Then every choice of the form, the question "is it the same customer?", and the preview,
which says what the save does. Every name and number is invented."""
from __future__ import annotations

import datetime as dt
import json
import sys
import time
from pathlib import Path
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest
from conftest import as_user
from tenants_gate_world import API, PHONE_A, build_gate, set_switch

ELECTRICITY, WATER, CARDS, PREVIEW = f"{API}/energy/customers", f"{API}/infra/water/customers", f"{API}/tenants/cards", f"{API}/customers/preview"
TABLES = ("customers", "customer_holdings", "customer_contacts", "customer_not_same", "energy_customers", "energy_accounts", "energy_account_meters",
          "water_accounts", "water_account_meters", "tenant_cards", "tenant_card_units")
NOW = dt.datetime(2026, 12, 22, 15, 0, tzinfo=dt.timezone.utc)
FIRST = "2027-01-01"
EXAMPLES = Path(__file__).resolve().parents[3] / "contracts" / "examples" / "customer-two-doors.example.json"


@pytest.fixture()
def g(settings, monkeypatch):
    """The gate world (residents of before: Dana in A-5, Eli in A-9, Bina in B-1; nobody has a customer) with the customers and the water
    switched on, the empty units A-6, A-7, A-8 beside A-5 on floor 2 and A-10 beside A-9 on floor 3."""
    from smplwise.services import energy_billing as eb
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    world = build_gate(settings, monkeypatch)
    monkeypatch.setattr(eb, "now_utc", lambda: NOW)
    with world.db.connection() as conn:
        for key, floor, kind in (("a6", "floor2", "apartment"), ("a7", "floor2", "office"), ("a8", "floor2", "storage"), ("a10", "floor3", "apartment")):
            world.ids[key] = store.create_unit(conn, floor_id=world.ids[floor], label=key[1:], kind=kind, actor=SYSTEM)["id"]
    set_switch(world.db, "water.enabled", True)
    set_switch(world.db, "customers.enabled", True)
    world.placed, world.patch = [], monkeypatch
    return world


# ---------------------------------------------------------------- the world

def send(g, url: str, body: dict, user: str | None = None, expect: int = 201) -> dict:
    r = g.c.post(url, json=body, headers=as_user(user) if user else {})
    assert r.status_code == expect, f"{r.status_code} {r.text}"
    return r.json()


def bill(g, name: str, url: str = ELECTRICITY, user: str | None = None, expect: int = 201, details: dict | None = None, **customer) -> dict:
    return send(g, url, {"name": name, **(details or {}), "customer": customer}, user, expect)


def person(g, unit: str, name: str, /, user: str | None = None, expect: int = 201, details: dict | None = None, **customer) -> dict:
    return send(g, CARDS, {"unit_id": g.ids[unit], "name": name, "role": "tenant", "lives_from": FIRST, **(details or {}), "customer": customer}, user, expect)


def look(g, door: str, user: str | None = None, expect: int = 200, **body) -> dict:
    return send(g, PREVIEW, {"door": door, **body}, user, expect)


def at(g, *units: str, floor: str | None = None, starts_on: str | None = FIRST, **more) -> dict:
    return {**({"floor_id": g.ids[floor]} if floor else {"unit_ids": [g.ids[u] for u in units]}), "starts_on": starts_on, **more}


def saved(g) -> dict[str, int]:
    return {t: g.rows(f"SELECT COUNT(*) AS n FROM {t}")[0]["n"] for t in TABLES}


def before_the_switch(g, do):
    """What an installation has from before the customers were switched on."""
    set_switch(g.db, "customers.enabled", False)
    try:
        return do()
    finally:
        set_switch(g.db, "customers.enabled", True)


def old_billing_customer(g, number: str, name: str, **contact) -> dict:
    return before_the_switch(g, lambda: send(g, ELECTRICITY, {"customer_number": number, "name": name, **contact}))


def role(g, user: str, permissions: list[str], sensitive: list[str] = [], scope: tuple[str, str] = ("installation", "*")) -> None:  # noqa: B006
    r = g.c.post(f"{API}/access/roles", json={"name": f"role of {user}", "permissions": permissions, "sensitive": sensitive})
    assert r.status_code == 201, r.text
    g.bind(user, r.json()["id"], *scope)


def tariff(g, medium: str = "electricity", name: str = "Low voltage") -> str:
    if medium == "water":
        return send(g, f"{API}/infra/water/tariffs", {"name": name, "water_price": "10.20", "sewage_price": "5.10", "effective_from": "2026-01-01"})["id"]
    return send(g, f"{API}/energy/tariffs", {"name": name, "price": "0.5430", "price_mode": "ex_vat", "effective_from": "2026-01-01"})["id"]


def meter(g, name: str, unit: str | None = None, floor: str | None = None, medium: str = "electricity", value: int | None = None, status: str = "active") -> str:
    """A real meter with a last reading (kWh, or litres), standing in a unit or shared on a floor. The place comes from the service of
    METERS-EASY-CONNECT-2780, which is not in this branch: a stand-in answers for it."""
    from smplwise.services import customer_doors as doors
    from smplwise.services import energy_store as st
    from smplwise.services import ha_sync
    from smplwise.services import water_meters as wm

    water = medium == "water"
    ref = f"sensor.{medium}_{len(g.placed)}"
    attrs = {"friendly_name": name, "unit_of_measurement": "L" if water else "kWh", "device_class": "water" if water else "energy", "state_class": "total_increasing"}
    with g.db.connection(durable=False) as conn:
        ha_sync.upsert_state(conn, {"entity_id": ref, "state": "1000", "attributes": attrs})
    r = g.c.post(f"{API}/infra/water/meters" if water else f"{API}/energy/meters", json={"source_ref": ref, "display_name": name})
    assert r.status_code == 201, r.text
    mid = r.json()["id"]
    if value is not None:
        store = wm.store_for(g.settings) if water else st.store_for(g.settings)
        store.apply([st.Sample(mid, int(time.time()) - 600, value * 1000, 20000.0)], ZoneInfo("Asia/Jerusalem"))
    on = g.ids[floor] if floor else g.rows("SELECT floor_id FROM tenant_units WHERE id = ?", g.ids[unit])[0]["floor_id"]
    g.placed.append(SimpleNamespace(medium=medium, id=mid, name=name, status=status, floor_id=on, unit_id=g.ids[unit] if unit else None))
    g.patch.setattr(doors, "placed_meters", lambda conn, *, unit_id=None, floor_id=None: [
        m for m in g.placed if (unit_id is None or m.unit_id == unit_id) and (floor_id is None or m.floor_id == floor_id)])
    return mid


def account_of(g, medium: str = "electricity") -> list[dict]:
    table = "energy" if medium == "electricity" else "water"
    rows = g.rows(f"SELECT * FROM {table}_accounts ORDER BY rowid")
    return [{**r, "meters": sorted(m["meter_id"] for m in g.rows(f"SELECT meter_id FROM {table}_account_meters WHERE account_id = ?", r["id"]))} for r in rows]


# ---------------------------------------------------------------- the switch is off: as today

@pytest.mark.parametrize("more", [{}, {"zz": 1}, {"name": 5}, {"name": None}])
def test_while_off_the_key_is_like_any_unknown_key(g, more):
    """The same bytes as for a key nobody ever heard of, also when something else is wrong in the same body."""
    set_switch(g.db, "customers.enabled", False)
    for url, body in ((ELECTRICITY, {"name": "Ofek Studio"}), (WATER, {"name": "Ofek Studio"}), (CARDS, {"unit_id": g.ids["a6"], "name": "Ofek", "role": "tenant"})):
        got, other = (g.c.post(url, json={**body, key: {"kind": "company"}, **more}, headers={"x-request-id": "r-1"}) for key in ("customer", "customes"))
        assert got.status_code == other.status_code == 422
        texts = [r.text.replace(r.json()["correlation_id"], "") if r.json().get("correlation_id") else r.text for r in (got, other)]
        assert texts[0] == texts[1].replace("customes", "customer"), url


@pytest.mark.parametrize("raw", [b"[]", b"5", b"null", b"", b"{", b'{"unit_id": 5}'])
def test_while_off_a_body_that_is_no_card_is_refused_as_before(g, raw):
    """What FastAPI answers for the card's own model, which no other route of this branch touches: the edit of a card is the witness."""
    set_switch(g.db, "customers.enabled", False)
    r = g.c.post(CARDS, content=raw, headers={"content-type": "application/json"})
    w = g.c.post(f"{CARDS}/{g.cards['דנה לוי']['id']}/move", content=raw, headers={"content-type": "application/json"})
    assert r.status_code == w.status_code == 422
    kinds = [[(p["field"], p["code"]) for p in x.json()["details"]["problems"] if p["field"] != "revision"] for x in (r, w)]
    assert kinds[0] == kinds[1]


def test_while_off_the_doors_save_what_they_saved_and_nothing_more(g):
    set_switch(g.db, "customers.enabled", False)
    base = saved(g)
    seen = g.rows("SELECT MAX(id) AS n FROM audit_log")[0]["n"]
    bills = {"id", "customer_number", "name", "revision", "created_at", "updated_at", "account_count", "address", "phone", "email", "tax_id", "notes", "can_edit"}
    assert set(send(g, ELECTRICITY, {"name": "Ofek Studio", "phone": "050-555-0183"})) == bills
    assert "customer" not in send(g, WATER, {"name": "Ofek Studio", "phone": "050-555-0183"}), "the same name twice, and nobody is asked"
    assert set(send(g, CARDS, {"unit_id": g.ids["a6"], "name": "Ofek", "role": "tenant"})) == {"card"}
    now = saved(g)
    assert {t: now[t] - base[t] for t in TABLES if now[t] != base[t]} == {"energy_customers": 2, "tenant_cards": 1}
    assert [r["action"] for r in g.rows("SELECT action FROM audit_log WHERE id > ? AND action NOT LIKE 'tenants.%' ORDER BY id", seen)] == [
        "energy.customer.create", "infra.water.customer.create"]


def test_while_off_there_is_no_preview(g):
    set_switch(g.db, "customers.enabled", False)
    for body in ({"door": "electricity"}, {"bad": 1}):
        assert send(g, PREVIEW, body, expect=404)["code"] == "not_found"


# ---------------------------------------------------------------- all of it or nothing

def test_a_refusal_in_the_middle_leaves_nothing_behind(g):
    mid, low = meter(g, "Office 7", "a7"), tariff(g)
    bill(g, "Neighbour", place=at(g, "a6"), details={"customer_number": "0042"}, accounts=[])
    base, floor = saved(g), at(g, floor="floor2")
    account = {"medium": "electricity", "meter_ids": [mid], "tariff_id": low}
    for expect, code, body in (
        (409, "customer_number_taken", {"details": {"customer_number": "0042"}, "place": at(g, "a7"), "contact": {}, "accounts": [account]}),
        (409, "customer_turnover_needed", {"place": floor, "not_same": [], "contact": {}, "accounts": [account]}),
        (409, "customer_meter_taken", {"place": at(g, "a7"), "contact": {}, "accounts": [{**account, "meter_ids": [mid, "nope"]}]}),
        (409, "customer_meter_taken", {"place": at(g, "a7"), "contact": {}, "accounts": [account, account]}),
        (404, "not_found", {"place": at(g, "a7"), "contact": {}, "accounts": [{**account, "tariff_id": "nope"}]}),
        (404, "not_found", {"place": {"unit_ids": [g.ids["a7"], "nope"]}, "contact": {}}),
        (404, "not_found", {"place": at(g, "a7"), "contacts": ["nope"]}),
        (422, "validation", {"place": at(g, "a7"), "contact": {"phone": "12"}, "accounts": [account]}),
    ):
        r = bill(g, "Ofek Studio", expect=expect, **body)
        if code == "customer_turnover_needed" and r["code"] == "customer_same":  # the one who holds a part of the floor is asked about first
            r = bill(g, "Ofek Studio", expect=expect, **{**body, "not_same": [r["details"]["same"][0]["id"]]})
        assert r["code"] == code, body
        assert saved(g) == base, body
    for expect, body in ((409, {"accounts": [{**account, "meter_ids": ["nope"]}]}), (422, {"details": {"phone": "12"}})):
        person(g, "a7", "Ofek", expect=expect, **body)
        assert saved(g) == base, body


@pytest.mark.parametrize("customer", [
    {"zz": 1}, {"kind": "robot"}, {"place": {}}, {"place": {"unit_ids": ["u"], "floor_id": "f"}}, {"place": {"unit_ids": ["u"], "starts_on": "2027-02-30"}},
    {"accounts": [{"medium": "gas", "meter_ids": ["m"]}]}, {"accounts": [{"medium": "water", "meter_ids": []}]}, {"contact": {"role": "committee"}}, 5, None])
def test_a_bad_choice_is_refused(g, customer):
    base = saved(g)
    for url in (ELECTRICITY, WATER):
        assert send(g, url, {"name": "Ofek Studio", "customer": customer}, expect=422)["code"] == "validation"
    send(g, PREVIEW, {"door": "electricity", "customer": customer}, expect=422)
    for wrong in (customer, {"place": at(g, "a6")}, {"join": "a", "replace": "b"}, {"join": "a", "same_as": "b"}, {"replace": "a", "same_as": "a"}):
        assert send(g, CARDS, {"unit_id": g.ids["a6"], "name": "Ofek", "role": "tenant", "customer": wrong}, expect=422)["code"] == "validation"
    assert saved(g) == base


# ---------------------------------------------------------------- from the bills

def test_a_shop_with_a_registered_resident_and_an_account(g):
    """Picture 06: the unit, "this is the customer" on the resident of the unit, one account - in one press."""
    mid, low = meter(g, "Apartment 5", "a5", value=84210), tariff(g)
    dana = g.cards["דנה לוי"]["id"]
    out = bill(g, "Ofek Studio", kind="company", place=at(g, "a5"), contacts=[dana], accounts=[{"medium": "electricity", "meter_ids": [mid], "name": "Shop 5"}],
               details={"phone": "050-555-0183", "tax_id": "510000183", "email": "hello@ofek-studio.example"})
    c = out["customer"]
    assert (c["did"], c["made"], c["kind"]) == ("created", ["customer", "resident", "electricity_account"], "company") and "replaced" not in c
    assert c["billing"] == {"id": out["id"], "customer_number": out["customer_number"], "closed": False} and out["account_count"] == 1
    assert [(h["unit_id"], h["starts_on"], h["ends_on"]) for h in c["holdings"]] == [(g.ids["a5"], FIRST, None)]
    assert [(p["card_id"], p["sees_bills"]) for p in c["contacts"]] == [(dana, False)]
    [account] = account_of(g)
    assert (account["customer_id"], account["name"], account["tariff_id"], account["meters"]) == (out["id"], "Shop 5", low, [mid])
    assert (account["first_period_start"], account["period_months"], account["auto_mode"]) == (FIRST, 1, "draft")


def test_the_water_door_opens_both_accounts(g):
    power, water, low, wet = meter(g, "Office 7", "a7"), meter(g, "Office 7", "a7", medium="water"), tariff(g), tariff(g, "water")
    out = bill(g, "Ofek Studio", url=WATER, place=at(g, "a7"), contact={}, details={"phone": "050-555-0183"}, kind="company",
               accounts=[{"medium": "water", "meter_ids": [water]}, {"medium": "electricity", "meter_ids": [power], "tariff_id": low}])
    assert out["customer"]["made"] == ["customer", "contact", "electricity_account", "water_account"]
    assert [a["name"] for m in ("electricity", "water") for a in account_of(g, m)] == ["Ofek Studio", "Ofek Studio"]
    assert account_of(g, "water")[0]["tariff_id"] == wet and account_of(g, "water")[0]["meters"] == [water]
    [card] = g.rows("SELECT * FROM tenant_cards WHERE unit_id = ?", g.ids["a7"])
    assert (card["name"], card["role"], card["phone"], card["lives_from"]) == ("Ofek Studio", "business", "972505550183", FIRST)


def test_a_whole_floor_has_one_account_and_its_main_meter_is_not_counted_twice(g):
    """Picture 07."""
    units = [meter(g, f"Office {n}", u, value=1000 + n) for n, u in enumerate(("a6", "a7", "a8"))]
    main, broken = meter(g, "Floor main", floor="floor2", value=9000), meter(g, "Old meter", "a6", status="paused")
    low = tariff(g)
    place = at(g, floor="floor2")
    [offer] = look(g, "electricity", name="Ofek Studio", customer={"place": place})["accounts"]
    assert ([m["id"] for m in offer["meters"]], offer["medium"], offer["tariff_id"]) == (units, "electricity", low)
    assert [m["value"] for m in offer["meters"]] == [1000, 1001, 1002] and all(m["read_at"].endswith("Z") for m in offer["meters"])
    assert [(m["id"], m["why"]) for m in offer["left_out"]] == [(main, "shared"), (broken, "paused")]
    assert bill(g, "Ofek Studio", place=place, accounts=[{"medium": "electricity", "meter_ids": [main]}], expect=409)["code"] == "customer_meter_taken"
    out = bill(g, "Ofek Studio", place=place, contact={"name": "Ofek Mazor", "role": "other"}, accounts=[{"medium": "electricity", "meter_ids": units, "name": "Floor 2"}])
    assert [(h["floor_id"], h["unit_id"]) for h in out["customer"]["holdings"]] == [(g.ids["floor2"], None)]
    [account] = account_of(g)
    assert account["meters"] == sorted(units) and json.loads(account["formula_json"])
    assert [p["name"] for p in out["customer"]["contacts"]] == ["Ofek Mazor"]
    [again] = look(g, "electricity", name="Another", customer={"place": place})["accounts"]
    assert again["meters"] == [] and {(m["why"], (m["account"] or {}).get("name")) for m in again["left_out"]} == {("charged", "Floor 2"), ("shared", None), ("paused", None)}


def test_a_floor_with_only_its_main_meter_is_billed_by_it(g):
    main = meter(g, "Floor main", floor="floor2")
    [offer] = look(g, "electricity", customer={"place": at(g, floor="floor2")})["accounts"]
    assert [(m["id"], m["unit_id"], m["value"]) for m in offer["meters"]] == [(main, None, None)] and offer["left_out"] == []
    assert offer["tariffs"] == [] and offer["tariff_id"] is None


def test_several_units_are_several_stays_of_one_customer(g):
    out = bill(g, "Ofek Studio", place=at(g, "a7", "a8"), contact={}, details={"phone": "050-555-0183"})
    assert [h["unit_id"] for h in out["customer"]["holdings"]] == [g.ids["a7"], g.ids["a8"]]
    [card] = g.rows("SELECT id FROM tenant_cards WHERE unit_id = ?", g.ids["a7"])
    assert [r["unit_id"] for r in g.rows("SELECT unit_id FROM tenant_card_units WHERE card_id = ?", card["id"])] == [g.ids["a8"]], "one card, and the storage is his too"


def test_a_customer_without_a_unit_and_an_old_screen_that_says_nothing(g):
    """Picture 08. A body without the key makes the customer as well: he is one from the moment he is created."""
    for out in (bill(g, "Ofek Studio", kind="company"), send(g, ELECTRICITY, {"name": "Inbar Print"})):
        c = out["customer"]
        assert (c["did"], c["made"], c["holdings"], c["contacts"]) == ("created", ["customer"], [], []) and c["billing"]["id"] == out["id"]
    assert saved(g)["customers"] == 2
    assert bill(g, "Third", contact={}, expect=422)["code"] == "customer_contact_unit", "a resident card is always in a unit"


def test_an_account_needs_one_tariff(g):
    mid = meter(g, "Office 7", "a7")
    account = [{"medium": "electricity", "meter_ids": [mid]}]
    assert bill(g, "Ofek Studio", place=at(g, "a7"), accounts=account, expect=422)["code"] == "customer_tariff_needed"
    tariff(g), tariff(g, name="Shops")
    assert bill(g, "Ofek Studio", place=at(g, "a7"), accounts=account, expect=422)["code"] == "customer_tariff_needed"


def test_the_tariff_most_accounts_use_is_proposed(g):
    mids = [meter(g, f"Meter {u}", u) for u in ("a6", "a7", "a8")]
    tariff(g, name="Apartments")
    shops = tariff(g, name="Shops")
    bill(g, "Ofek Studio", place=at(g, "a6"), accounts=[{"medium": "electricity", "meter_ids": mids[:1], "tariff_id": shops}])
    assert look(g, "electricity", customer={"place": at(g, "a7")})["accounts"][0]["tariff_id"] == shops


# ---------------------------------------------------------------- who holds the place

def test_a_held_place_is_shared_only_when_somebody_says_so(g):
    first = bill(g, "Ofek Studio", place=at(g, "a7"))["customer"]["id"]
    r = bill(g, "Inbar Print", place=at(g, "a7", starts_on="2027-06-01"), expect=409)
    assert (r["code"], r["details"]["same"][0]["id"], r["details"]["same"][0]["reasons"]) == ("customer_same", first, ["unit"]), "maybe it is him under another name"
    r = bill(g, "Inbar Print", place=at(g, "a7", starts_on="2027-06-01"), not_same=[first], expect=409)
    assert (r["code"], r["details"]["held_by"]) == ("customer_turnover_needed", "Ofek Studio")
    both = bill(g, "Inbar Print", place=at(g, "a7", starts_on="2027-06-01", together=True))
    assert both["customer"]["holdings"][0]["together"] is True
    seen = look(g, "electricity", name="Third", customer={"place": at(g, "a7")})
    assert [(c["name"], c["customer_number"] is not None, c["together"]) for c in seen["customers"]] == [("Ofek Studio", True, False), ("Inbar Print", True, True)]


def test_a_place_somebody_left_needs_the_first_day(g):
    c = bill(g, "Ofek Studio", place=at(g, "a7", starts_on="2024-01-01"))["customer"]
    r = g.c.patch(f"{API}/customers/{c['id']}/holdings/{c['holdings'][0]['id']}", json={"revision": c["revision"], "ends_on": "2026-06-30"})
    assert r.status_code == 200, r.text
    assert look(g, "electricity", customer={"place": at(g, "a7", starts_on=None)})["customers"] == [], "he left"
    assert bill(g, "Inbar Print", place=at(g, "a7", starts_on=None), expect=422)["code"] == "customer_start_needed"
    assert person(g, "a7", "Tamar Niv", details={"lives_from": None}, expect=422)["code"] == "customer_start_needed"
    assert bill(g, "Inbar Print", place=at(g, "a7", starts_on="2026-07-01"))["customer"]["did"] == "created"


# ---------------------------------------------------------------- is it the same customer?

def test_the_same_customer_is_one_customer_after_yes(g):
    """Picture 11: the same tax number, telephone and name, written otherwise. Yes: he gets the place and keeps his number."""
    old = bill(g, "Inbar-Galim Print Ltd", kind="company", place=at(g, floor="floor3", starts_on="2024-01-01"), details={"phone": "050-555-0142", "tax_id": "51-0000142"})
    details = {"phone": "+972-50-555-0142", "tax_id": "510000142", "email": "print@inbar.example"}
    base = saved(g)
    r = bill(g, "Inbar Galim Print", place=at(g, "a7"), details=details, expect=409)
    [same] = r["details"]["same"]
    assert (same["id"], same["reasons"], same["sure"], same["can_link"], same["customer_number"]) == (
        old["customer"]["id"], ["tax", "phone", "name"], True, True, old["customer_number"])
    assert [(p["floor_id"], p["unit_id"]) for p in same["places"]] == [(g.ids["floor3"], None)] and same["tax_id"] == "51-0000142"
    assert look(g, "electricity", name="Inbar Galim Print", phone=details["phone"], tax_id=details["tax_id"], customer={"place": at(g, "a7")})["same"] == [same]
    assert saved(g) == base
    out = bill(g, "Inbar Galim Print", place=at(g, "a7"), details=details, same_as=same["id"])
    assert (out["id"], out["customer"]["did"], out["customer"]["made"]) == (old["id"], "known", ["place"])
    assert (out["name"], out["email"]) == ("Inbar-Galim Print Ltd", "print@inbar.example"), "what was missing is filled in; what he has stays"
    assert {t: n - base[t] for t, n in saved(g).items() if n != base[t]} == {"customer_holdings": 1}
    again = bill(g, "Inbar Galim Print", place=at(g, "a7"), same_as=same["id"])
    assert again["customer"]["made"] == [] and saved(g)["customer_holdings"] == base["customer_holdings"] + 1, "a place he has is not given twice"


def test_no_makes_another_customer(g):
    old = bill(g, "Inbar Print")["customer"]["id"]
    r = bill(g, "Inbar Print", place=at(g, "a7"), expect=409)
    assert [s["id"] for s in r["details"]["same"]] == [old] and not r["details"]["same"][0]["sure"]
    out = bill(g, "Inbar Print", place=at(g, "a7"), not_same=[old])
    assert out["customer"]["did"] == "created" and out["customer"]["id"] != old


def test_yes_to_a_billing_customer_nobody_linked_yet(g):
    e = old_billing_customer(g, "0042", "Inbar Print", phone="050-555-0142")
    [same] = bill(g, "Inbar print ltd", place=at(g, "a7"), expect=409)["details"]["same"]
    assert (same["id"], same["energy_customer_id"], same["card_id"], same["customer_number"]) == (None, e["id"], None, "0042")
    out = bill(g, "Inbar print ltd", place=at(g, "a7"), same_as=e["id"], details={"customer_number": "0077"})
    assert (out["id"], out["customer_number"], out["customer"]["did"], out["customer"]["made"]) == (e["id"], "0042", "known", ["place"])
    assert saved(g)["energy_customers"] == 1


def test_yes_to_a_resident_who_is_nobodys_customer_yet(g):
    dana = g.cards["דנה לוי"]
    [same] = bill(g, "Dana L.", details={"phone": PHONE_A}, expect=409)["details"]["same"]
    assert (same["id"], same["energy_customer_id"], same["card_id"], same["reasons"]) == (None, None, dana["id"], ["phone"]) and "phone" not in same
    out = bill(g, "Dana L.", details={"phone": PHONE_A}, same_as=dana["id"], place=at(g, "a8"))
    assert (out["customer"]["did"], out["customer"]["made"]) == ("created", ["customer", "resident"])
    assert {h["unit_id"] for h in out["customer"]["holdings"]} == {g.ids["a5"], g.ids["a8"]}, "his apartment comes with him"
    assert [p["card_id"] for p in out["customer"]["contacts"]] == [dana["id"]]


def test_a_chosen_resident_who_is_somebodys_contact_already(g):
    dana = g.cards["דנה לוי"]["id"]
    first = bill(g, "Ofek Studio", place=at(g, "a5"), contacts=[dana])["customer"]["id"]
    [same] = bill(g, "Quite another", place=at(g, "a7"), contacts=[dana], expect=409)["details"]["same"]
    assert (same["id"], same["reasons"]) == (first, ["person"])


def test_a_customer_of_the_residents_gets_his_number_when_the_bills_say_yes(g):
    made = person(g, "a6", "Tamar Niv", details={"phone": "050-555-0183"})["customer"]
    assert made["billing"] is None and made["phone"] == "050-555-0183"
    out = bill(g, "Tamar Niv", same_as=made["id"], details={"customer_number": "0091", "tax_id": "000000018"})
    assert (out["customer"]["id"], out["customer_number"], out["phone"], out["tax_id"]) == (made["id"], "0091", "050-555-0183", "000000018")
    assert saved(g)["customers"] == 1


# ---------------------------------------------------------------- from the residents

def test_an_empty_unit_makes_a_customer_and_his_contact(g):
    """Picture 09: with the account, and so with a number."""
    mid, low = meter(g, "Apartment 6", "a6"), tariff(g)
    out = person(g, "a6", "Tamar Niv", details={"phone": "050-555-0183"}, accounts=[{"medium": "electricity", "meter_ids": [mid]}])
    c = out["customer"]
    assert (c["did"], c["made"], c["kind"], c["name"]) == ("created", ["customer", "contact", "electricity_account"], "person", "Tamar Niv")
    assert [(p["card_id"], p["sees_bills"]) for p in c["contacts"]] == [(out["card"]["id"], False)] and c["billing"]["customer_number"]
    assert [(h["unit_id"], h["starts_on"]) for h in c["holdings"]] == [(g.ids["a6"], FIRST)]
    assert account_of(g)[0]["tariff_id"] == low
    shop = person(g, "a7", "Ofek Mazor", details={"role": "business"}, name="Ofek Studio", tax_id="510000183")["customer"]
    assert (shop["kind"], shop["name"], shop["tax_id"], shop["billing"], shop["contacts"][0]["name"]) == ("company", "Ofek Studio", "510000183", None, "Ofek Mazor")


def test_a_second_person_joins_the_customer_of_the_unit(g):
    """Picture 10, the first choice; the bills are shown to nobody until somebody says so."""
    first = person(g, "a6", "Noa Bareket")["customer"]["id"]
    seen = look(g, "residents", name="Omer Bareket", unit_id=g.ids["a6"], lives_from="2027-02-01")
    assert ([c["id"] for c in seen["customers"]], seen["makes"], seen["same"]) == ([first], ["contact"], [])
    assert [(p["name"], p["customer_ids"]) for p in seen["people"]] == [("Noa Bareket", [first])]
    out = person(g, "a6", "Omer Bareket")["customer"]
    assert (out["id"], out["did"], out["made"], [p["name"] for p in out["contacts"]]) == (first, "joined", ["contact"], ["Noa Bareket", "Omer Bareket"])
    assert not any(p["sees_bills"] for p in out["contacts"]) and saved(g)["customers"] == 1


def test_a_new_customer_instead_is_sent_to_the_turnover(g):
    """Picture 10, the second choice. Only the turnover (CUSTOMER-TURNOVER-2780) ends a customer in a unit: from every door a new customer in
    a held unit is refused, nothing is saved, and the answer names the unit and the stay the screen opens the turnover with."""
    mid = meter(g, "Apartment 6", "a6")
    tariff(g)
    other = bill(g, "Inbar Print")["customer"]["id"]
    old = person(g, "a6", "Noa Bareket", details={"lives_from": "2026-03-01"}, accounts=[{"medium": "electricity", "meter_ids": [mid]}])["customer"]
    stay = old["holdings"][0]["id"]
    [held] = look(g, "residents", name="Omer Niv", unit_id=g.ids["a6"], lives_from=FIRST)["customers"]
    assert (held["id"], held["holding_id"]) == (old["id"], stay)
    base, stays = saved(g), g.rows("SELECT * FROM customer_holdings ORDER BY id")
    account = [{"medium": "electricity", "meter_ids": [mid]}]
    for r in (
        person(g, "a6", "Omer Niv", replace=old["id"], expect=409),
        person(g, "a6", "Omer Niv", replace=old["id"], details={"lives_from": None}, expect=409),
        person(g, "a6", "Omer Niv", same_as=other, expect=409),
        bill(g, "Omer Niv", place=at(g, "a6"), not_same=[old["id"]], expect=409),
        bill(g, "Omer Niv", place=at(g, "a6", starts_on=None), not_same=[old["id"]], accounts=account, expect=409),
        bill(g, "Inbar Print", url=WATER, place=at(g, "a7", "a6"), same_as=other, expect=409),
    ):
        assert (r["code"], r["details"]) == ("customer_turnover_needed", {
            "unit_id": g.ids["a6"], "floor_id": None, "floor_name": None, "customer_id": old["id"], "holding_id": stay, "held_by": "Noa Bareket"})
        assert saved(g) == base and g.rows("SELECT * FROM customer_holdings ORDER BY id") == stays
    r = look(g, "residents", name="Omer Niv", unit_id=g.ids["a6"], lives_from=FIRST, customer={"replace": old["id"]}, expect=409)
    assert (r["code"], r["details"]["holding_id"]) == ("customer_turnover_needed", stay), "the preview says it as well"
    assert person(g, "a6", "Omer Niv")["customer"]["did"] == "joined", "one more person of the same customer goes on as usual"
    with g.db.connection() as conn:  # by hand it is refused in a place with a meter (tests/test_customer_corrections_2790.py)
        conn.execute("UPDATE customer_holdings SET ends_on = '2026-12-31' WHERE id = ?", (stay,))
    for choice in ("replace", "join"):
        assert person(g, "a6", "Third", **{choice: old["id"]}, expect=409)["code"] == "customer_moved", "a screen from before he left"


def test_who_leaves_when_two_share_and_when_one_has_the_whole_floor(g):
    first = person(g, "a6", "Noa Bareket")["customer"]["id"]
    second = bill(g, "Inbar Print", place=at(g, "a6", together=True))["customer"]["id"]
    r = person(g, "a6", "Omer Niv", expect=409)
    assert (r["code"], {c["id"] for c in r["details"]["customers"]}) == ("customer_choose", {first, second})
    assert person(g, "a6", "Omer Niv", join=second)["customer"]["id"] == second
    floor = bill(g, "Ofek Studio", place=at(g, floor="floor3"))["customer"]["id"]
    r = person(g, "a10", "Omer Tal", replace=floor, expect=409)
    name = g.rows("SELECT name FROM floors WHERE id = ?", g.ids["floor3"])[0]["name"]
    assert (r["code"], r["details"]["unit_id"], r["details"]["floor_id"]) == ("customer_holds_floor", g.ids["a10"], g.ids["floor3"]), "a turnover would pass the whole floor"
    assert (r["details"]["held_by"], r["details"]["floor_name"]) == ("Ofek Studio", name)
    assert bill(g, "Omer Tal", place=at(g, "a10"), not_same=[floor], expect=409)["code"] == "customer_holds_floor"
    assert person(g, "a10", "Omer Tal")["customer"]["id"] == floor, "a person in a unit of the floor is his contact"


def test_two_customers_in_one_unit_are_both_shown(g):
    """Partners with separate accounts: whoever opens the unit, the list or one of the two cards finds both, not the first alone."""
    first = person(g, "a6", "Noa Bareket", details={"lives_from": "2026-03-01"})["customer"]
    second = bill(g, "Inbar Print", kind="company", place=at(g, "a6", starts_on="2026-04-01", together=True))["customer"]
    ids = [first["id"], second["id"]]
    person(g, "a6", "Gil Inbar", join=second["id"])
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    for user in (None, "alona"):
        who = as_user(user) if user else {}
        unit = g.c.get(f"{API}/customers/units/{g.ids['a6']}", headers=who).json()
        assert [unit["customer"]["id"], *(c["id"] for c in unit["also"])] == ids and unit["others"] == 1
        assert [(c["name"], c["kind"]) for c in unit["also"]] == [("Inbar Print", "company")]
        assert (unit["also"][0]["billing"] is None) == (user == "alona"), "a number of the bills is not told to the residents' side"
        rows = {r["id"]: r for r in g.c.get(f"{API}/customers/overview", headers=who).json()["items"]}
        assert [[p["unit_id"] for p in rows[i]["places"]] for i in ids] == [[g.ids["a6"]], [g.ids["a6"]]]
        cards = [g.c.get(f"{API}/customers/{i}", headers=who).json() for i in ids]
        assert [[h["unit_id"] for h in c["holdings"]] for c in cards] == [[g.ids["a6"]], [g.ids["a6"]]]
        assert [[p["name"] for p in c["contacts"]] for c in cards] == [["Noa Bareket"], ["Gil Inbar"]], "each card has its own people"
        seen = look(g, "residents", user=user, name="Third", unit_id=g.ids["a6"], lives_from=FIRST)
        assert [c["id"] for c in seen["customers"]] == ids and {p["name"]: p["customer_ids"] for p in seen["people"]} == {"Noa Bareket": ids[:1], "Gil Inbar": ids[1:]}


def test_the_residents_door_asks_too_and_a_question_saves_no_card(g):
    old = bill(g, "Tamar Niv", place=at(g, "a6"), details={"phone": "050-555-0183"})["customer"]["id"]
    base = saved(g)
    [same] = person(g, "a7", "Tamar Niv", details={"phone": "050-555-0183"}, expect=409)["details"]["same"]
    assert same["id"] == old and same["reasons"] == ["phone", "name"] and saved(g) == base
    out = person(g, "a7", "Tamar Niv", details={"phone": "050-555-0183"}, same_as=old)["customer"]
    assert (out["id"], out["did"], out["made"], len(out["holdings"])) == (old, "known", ["place", "contact"], 2)


# ---------------------------------------------------------------- the preview says what the save does

def test_the_preview_says_what_the_save_makes_and_saves_nothing(g):
    mids = {u: meter(g, f"Meter {u}", u) for u in ("a6", "a7", "a8", "a10")}
    tariff(g)
    old = bill(g, "Inbar Print")["customer"]["id"]
    dana = g.cards["דנה לוי"]["id"]
    for door, body in (
        ("electricity", {"kind": "company"}),
        ("electricity", {"place": at(g, "a5"), "contacts": [dana]}),
        ("electricity", {"place": at(g, "a6"), "contact": {}, "accounts": [{"medium": "electricity", "meter_ids": [mids["a6"]]}]}),
        ("water", {"place": at(g, "a7"), "same_as": old, "accounts": [{"medium": "electricity", "meter_ids": [mids["a7"]]}]}),
        ("residents", {"accounts": [{"medium": "electricity", "meter_ids": [mids["a8"]]}]}),
        ("residents", {"same_as": old}),
    ):
        name, base = f"Somebody {door} {len(json.dumps(body))}", saved(g)
        unit = "a8" if body.get("accounts") else "a10"
        seen = look(g, door, name=name, customer=body, **({"unit_id": g.ids[unit], "lives_from": FIRST} if door == "residents" else {}))
        assert saved(g) == base
        out = person(g, unit, name, **body) if door == "residents" else bill(g, name, url=WATER if door == "water" else ELECTRICITY, **body)
        assert out["customer"]["made"] == seen["makes"], (door, body)


def test_the_preview_of_a_form_that_is_not_filled_in_yet(g):
    for door in ("electricity", "water", "residents"):
        seen = look(g, door)
        assert (seen["customers"], seen["people"], seen["accounts"], seen["same"], seen["can_contact"]) == ([], [], [], [], False), door
    assert look(g, "electricity")["makes"] == ["customer"] and look(g, "residents")["makes"] == ["customer", "contact"]
    look(g, "electricity", customer={"place": {"unit_ids": ["nope"]}}, expect=404)
    look(g, "residents", unit_id="nope", expect=404)


def test_until_the_place_of_a_meter_is_known_no_account_is_offered(g):
    """The service of METERS-EASY-CONNECT-2780 is not there: the offer is empty and everything else works."""
    from smplwise.services import customer_doors as doors

    tariff(g)
    g.patch.setitem(sys.modules, "smplwise.services.meter_places", None)
    with g.db.connection(mode="read") as conn:
        assert doors.placed_meters(conn, unit_id=g.ids["a6"]) == []
    assert look(g, "electricity", customer={"place": at(g, "a6")})["accounts"] == []
    assert bill(g, "Ofek Studio", place=at(g, "a6"))["customer"]["did"] == "created"


# ---------------------------------------------------------------- each side sees its own part

def test_the_bills_side_is_not_told_about_residents(g):
    """Whoever keeps the bills and may not see the residents: no name, no telephone, no card - not in the list, not in the question."""
    role(g, "billy", ["energy.view", "energy.manage"], ["energy.bills"])
    dana = g.cards["דנה לוי"]["id"]
    for place in (at(g, "a5"), at(g, "a6")):
        seen = look(g, "electricity", user="billy", name="דנה לוי", phone=PHONE_A, customer={"place": place, "contact": {}})
        assert (seen["people"], seen["more"], seen["same"], seen["can_contact"], seen["makes"]) == ([], True, [], False, ["customer"]), "the same answer for a unit with residents and without"
    base = saved(g)
    bill(g, "דנה לוי", user="billy", place=at(g, "a5"), contacts=[dana], expect=404)
    bill(g, "דנה לוי", user="billy", place=at(g, "a5"), contact={}, expect=404)
    bill(g, "דנה לוי", user="billy", same_as=dana, expect=404)
    assert saved(g) == base
    out = bill(g, "דנה לוי", user="billy", place=at(g, "a5"), details={"phone": PHONE_A})
    assert out["customer"]["did"] == "created" and out["customer"]["contacts"] == []
    # a contact's telephone finds the customer only for whoever sees the residents
    person(g, "a6", "Tamar Niv", details={"phone": "050-555-0183"}, name="Ofek Studio")
    with g.db.connection() as conn:
        conn.execute("UPDATE customers SET phone = '' WHERE name = 'Ofek Studio'")
    typed = {"name": "Another", "phone": "050-555-0183"}
    assert look(g, "electricity", user="billy", **typed)["same"] == []
    assert [s["reasons"] for s in look(g, "electricity", **typed)["same"]] == [["phone"]]


def test_the_residents_side_is_not_told_about_bills(g):
    """Two customers alike, one with a number, an account and a debt: the question is the same for both, letter by letter."""
    mid = meter(g, "Apartment 6", "a6")
    tariff(g)
    phone = {"phone": "050-555-0183", "tax_id": "510000183", "email": "t@niv.example"}
    billed = bill(g, "Tamar Niv", kind="company", place=at(g, "a6"), contact={}, details=phone, accounts=[{"medium": "electricity", "meter_ids": [mid]}])["customer"]["id"]
    plain = person(g, "a7", "Tamar Niv", details={"phone": phone["phone"]}, not_same=[billed], kind="company", tax_id=phone["tax_id"])["customer"]["id"]
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    typed = {"name": "Tamar Niv", "phone": phone["phone"], "tax_id": phone["tax_id"], "unit_id": g.ids["a10"], "lives_from": FIRST}
    found = {s["id"]: s for s in look(g, "residents", user="alona", **typed)["same"]}
    assert set(found) == {billed, plain}
    for s in found.values():
        assert not {"phone", "email", "tax_id"} & set(s) and s["energy_customer_id"] is None and s["customer_number"] is None
    strip = [{k: v for k, v in found[c].items() if k not in ("id", "places")} for c in (billed, plain)]
    assert strip[0] == strip[1] and strip[0]["reasons"] == ["tax", "phone", "name"]
    r = person(g, "a10", "Tamar Niv", user="alona", details={"phone": phone["phone"]}, tax_id=phone["tax_id"], expect=409)
    assert {s["id"]: s for s in r["details"]["same"]} == found, "the refusal says no more than the form did"
    held = look(g, "residents", user="alona", name="Uri", unit_id=g.ids["a6"], lives_from=FIRST)
    assert [c["customer_number"] for c in held["customers"]] == [None] and held["accounts"] == []
    joined = person(g, "a6", "Uri", user="alona")["customer"]
    assert joined["id"] == billed and joined["billing"] is None and not {"tax_id", "address"} & set(joined) and joined["phone"] == phone["phone"]
    base = saved(g)
    person(g, "a10", "Uri Tal", user="alona", accounts=[{"medium": "electricity", "meter_ids": [mid]}], expect=403)
    assert saved(g) == base
    assert look(g, "residents", user="alona", name="Uri Tal", unit_id=g.ids["a10"], customer={"accounts": [{"medium": "electricity", "meter_ids": [mid]}]})["makes"] == ["customer", "contact"]
    # a billing customer nobody linked yet is not his to know about
    old_billing_customer(g, "0042", "Noa Bareket", phone="050-555-0171")
    assert look(g, "residents", user="alona", name="Noa Bareket", phone="050-555-0171", unit_id=g.ids["a10"])["same"] == []


def test_a_private_identity_number_is_not_told_by_the_question(g):
    """A residents' manager who reads the bills and does not edit them: neither the number nor that it fits."""
    bill(g, "Noa Bareket", kind="person", details={"phone": "050-555-0171", "tax_id": "000000067"})
    bill(g, "Ofek Studio", kind="company", details={"phone": "050-555-0183", "tax_id": "510000183"})
    old_billing_customer(g, "0099", "Gil Tal", phone="050-555-0172", tax_id="000000075")
    g.bind("rita", "tenants_manager", "building", g.ids["building"])
    role(g, "rita", ["energy.view"], ["energy.bills"])

    def same(user=None, **typed):
        return look(g, "residents", user=user, unit_id=g.ids["a6"], lives_from=FIRST, name=typed.get("name", "Somebody"), phone=typed.get("phone", ""),
                    customer={"tax_id": typed["tax_id"]} if "tax_id" in typed else {})["same"]

    for number, name, phone in (("000000067", "Noa Bareket", "050-555-0171"), ("000000075", "Gil Tal", "050-555-0172")):
        assert same("rita", tax_id=number) == [], "that the number fits is told to whoever may edit it"
        [s] = same("rita", tax_id=number, name=name, phone=phone)
        assert s["reasons"] == ["phone", "name"] and s["phone"] == phone and "tax_id" not in s
        assert same(tax_id=number)[0]["reasons"] == ["tax"] and same(tax_id=number)[0]["tax_id"] == number
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    person(g, "a7", "Gal Sela", details={"phone": "050-555-0174"}, tax_id="000000083")
    assert same("alona", tax_id="000000083") == [], "the same answer as for a private customer with bills"
    [firm] = same("rita", tax_id="510000183")
    assert (firm["reasons"], firm["tax_id"]) == (["tax"], "510000183"), "the number of a business is on its bills"


def test_a_manager_of_another_building_and_a_reader(g):
    bill(g, "Tamar Niv", place=at(g, "a6"))
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    g.bind("vera", "tenants_committee", "building", g.ids["building"])
    assert look(g, "residents", user="bob", name="Tamar Niv", unit_id=g.ids["b1"], lives_from=FIRST)["same"] == [], "nobody he may show"
    look(g, "residents", user="bob", unit_id=g.ids["a6"], expect=404)
    person(g, "a6", "Uri", user="bob", expect=404)
    look(g, "residents", user="vera", unit_id=g.ids["a6"], expect=403)
    person(g, "a6", "Uri", user="vera", expect=403)
    for user in ("bob", "vera"):
        look(g, "electricity", user=user, expect=403)
        bill(g, "Uri", user=user, expect=403)
    base = saved(g)
    person(g, "b1", "Uri", user="bob", same_as=g.cards["דנה לוי"]["id"], expect=404)
    person(g, "b1", "Uri", user="bob", contacts=[g.cards["דנה לוי"]["id"]], expect=404)
    assert saved(g) == base


def test_the_water_side_alone(g):
    """Whoever keeps the water and not the electricity: customers and water accounts; the electricity's accounts are not his."""
    role(g, "wes", ["water.view", "water.manage"])
    power, water = meter(g, "Office 7", "a7"), meter(g, "Office 7", "a7", medium="water")
    low = tariff(g)
    tariff(g, "water")
    assert [o["medium"] for o in look(g, "water", user="wes", customer={"place": at(g, "a7")})["accounts"]] == ["water"]
    bill(g, "Ofek Studio", url=WATER, user="wes", place=at(g, "a7"), accounts=[{"medium": "electricity", "meter_ids": [power], "tariff_id": low}], expect=403)
    out = bill(g, "Ofek Studio", url=WATER, user="wes", place=at(g, "a7"), details={"phone": "050-555-0183"}, accounts=[{"medium": "water", "meter_ids": [water]}])
    assert out["customer"]["made"] == ["customer", "water_account"] and "phone" not in out and "phone" not in out["customer"], "the contact details are of the water bills permission"
    bill(g, "Ofek Studio", user="wes", expect=403)
    look(g, "electricity", user="wes", expect=403)
    set_switch(g.db, "water.enabled", False)
    look(g, "water", expect=404)
    assert look(g, "electricity", customer={"place": at(g, "a7")})["accounts"][0]["medium"] == "electricity"


# ---------------------------------------------------------------- the log, the contract

def test_the_log_says_what_was_made_and_never_who(g):
    mid = meter(g, "Apartment 6", "a6")
    tariff(g)
    seen = g.rows("SELECT MAX(id) AS n FROM audit_log")[0]["n"]
    old = bill(g, "Ofek Studio", place=at(g, "a6", starts_on="2026-01-01"), details={"phone": "050-555-0183"}, accounts=[{"medium": "electricity", "meter_ids": [mid]}])["customer"]
    person(g, "a6", "Tamar Niv", replace=old["id"], expect=409)
    person(g, "a7", "Tamar Niv")
    rows = g.rows("SELECT * FROM audit_log WHERE id > ? AND action NOT LIKE 'tenants.%' ORDER BY id", seen)
    assert [r["action"] for r in rows] == ["energy.customer.create", "energy.account.create", "customers.create", "customers.create"], "and nothing of what was refused"
    text = " ".join(str(v) for r in rows for v in r.values())
    assert not any(word in text for word in ("Ofek", "Tamar", "050-555", "97250555"))


@pytest.mark.parametrize("case", json.loads(EXAMPLES.read_text(encoding="utf-8"))["cases"], ids=lambda c: c["id"])
def test_the_examples_of_the_contract_fit_the_models(case):
    from smplwise.routers import customer_doors as r
    from smplwise.wire import customer_doors as w
    from smplwise.wire import energy_billing as e
    from smplwise.wire import tenants as t

    body, route = case["body"], case["request"].rsplit("/", 1)[1]
    resident = route == "cards" or body.get("door") == "residents"
    (r.ResidentSaid if resident else r.BillsSaid).model_validate(body["customer"])
    if case["status"] == 409:
        for s in case["answer"]["details"].get("same", []):
            w.CustomerSame.model_validate(s)
    else:
        if route == "preview":
            r.PreviewIn.model_validate(body)
        {"preview": w.CustomerPreview, "cards": t.TenantCardAnswer, "customers": e.EnergyCustomer}[route].model_validate(case["answer"])
