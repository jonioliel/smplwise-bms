"""CUSTOMER-CARD-2780: what other modules keep about a customer, on his card, in the list and beside his unit (services/customer_parts.py).

Negative first: the switch is off, another building, a part without its own permission, the tenant who was there before. Then the figures:
the bills are the bills of the bills screens, nothing is late without a stored due date, and a charge or an inquiry belongs to whoever held
the unit on its day. Every name and number is invented."""
from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

import pytest
from conftest import as_user
from tenants_gate_world import set_switch
from test_customers_2780 import ask, create, energy_customer, floor, g, unit  # noqa: F401 - `g` is the fixture

NOW = "2026-01-01T08:00:00Z"


def day(n: int) -> str:
    """n days from today: the day of the site, as the product counts it (the runner's own clock is UTC), when the test asks - the import can be a day before it."""
    return (dt.datetime.now(ZoneInfo("Asia/Jerusalem")).date() + dt.timedelta(days=n)).isoformat()


def put(g, table: str, **row) -> None:  # noqa: F811
    with g.db.connection() as conn:
        conn.execute(f"INSERT INTO {table}({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", tuple(row.values()))


def account(g, eid: str, aid: str, utility: str = "energy") -> None:  # noqa: F811
    with g.db.connection() as conn:
        conn.execute(f"INSERT OR IGNORE INTO {utility}_tariffs(id, name, created_at, updated_at) VALUES ('t', 'תעריף', ?, ?)", (NOW, NOW))
    put(g, f"{utility}_accounts", id=aid, name=f"חשבון {aid}", customer_id=eid, formula_json="{}", tariff_id="t", period_months=1, period_anchor_day=1,
        first_period_start="2026-01-01", timezone="Asia/Jerusalem", status="active", created_at=NOW, updated_at=NOW)


def bill(g, eid: str, aid: str, bid: str, state: str, total: str, due: str | None, month: int = 1, utility: str = "energy") -> None:  # noqa: F811
    put(g, f"{utility}_bills", id=bid, account_id=aid, customer_id=eid, number=None if state == "draft" else f"2026-{month:02d}-{bid}", state=state, total=total, due_date=due,
        period_start=f"2026-{month:02d}-01", period_end=f"2026-{month + 1:02d}-01", snapshot_json="{}", created_at=NOW, updated_at=NOW,
        **({"kwh": "120.5"} if utility == "energy" else {"m3": "9.25"}))


def charge(g, cid: str, unit_name: str, due: str, state: str = "unpaid", charge_state: str = "open") -> None:  # noqa: F811
    put(g, "tenant_charges", id=cid, building_id=g.ids["building"], title=f"ועד {cid}", amount_minor=25000, due_date=due, recurrence="once", state=charge_state,
        created_at=NOW, updated_at=NOW)
    put(g, "tenant_charge_units", id=f"{cid}-u", charge_id=cid, unit_id=g.ids[unit_name], period=due[:7], due_date=due, state=state, created_at=NOW, updated_at=NOW)


def inquiry(g, iid: str, card: str, unit_name: str, on: str, state: str = "new", to: str = "management") -> None:  # noqa: F811
    put(g, "tenant_inquiries", id=iid, card_id=g.cards[card]["id"] if card in g.cards else card, unit_id=g.ids[unit_name], building_id=g.ids["building"], addressed_to=to,
        subject=f"פנייה {iid}", state=state, created_at=f"{on}T09:00:00Z", updated_at=f"{on}T09:00:00Z", last_resident_at=f"{on}T09:00:00Z")


def parts(g, customer: dict, user: str | None = None, expect: int = 200) -> dict:  # noqa: F811
    return ask(g, "GET", f"/{customer['id']}/parts", user=user, expect=expect)


@pytest.fixture()
def dana(g):  # noqa: F811
    """Dana holds A-5 from 40 days ago, with a billing customer."""
    e = energy_customer(g, "0042", "דנה לוי")
    return create(g, "דנה לוי", energy_customer_id=e["id"], holdings=[unit(g, "a5", day(-40))], contacts=[g.cards["דנה לוי"]["id"]])


# ---------------------------------------------------------------- negative first

def test_while_the_switch_is_off_the_parts_are_not_there(g, dana):  # noqa: F811
    set_switch(g.db, "customers.enabled", False)
    for path in (f"/{dana['id']}/parts", f"/units/{g.ids['a5']}", "/overview"):
        assert ask(g, "GET", path, expect=404)["code"] == "not_found"


def test_the_manager_of_another_building_sees_none_of_it(g, dana):  # noqa: F811
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    parts(g, dana, user="bob", expect=404)
    ask(g, "GET", f"/units/{g.ids['a5']}", user="bob", expect=404)
    assert ask(g, "GET", "/overview", user="bob")["items"] == []
    ask(g, "GET", "/units/no-such-unit", expect=404)


def test_each_part_needs_the_permission_of_its_own_screen(g, dana):  # noqa: F811
    account(g, dana["billing"]["id"], "ac1")
    bill(g, dana["billing"]["id"], "ac1", "b1", "issued", "100.00", day(5))
    charge(g, "h1", "a5", day(3))
    inquiry(g, "i1", "דנה לוי", "a5", day(-2))
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    seen = parts(g, dana, user="alona")
    assert seen["bills"] is None and seen["use"] == {"power": None, "water": None} and seen["meters"] == []
    assert [d["title"] for d in seen["dues"]] == ["ועד h1"] and [i["subject"] for i in seen["inquiries"]] == ["פנייה i1"]
    here = ask(g, "GET", f"/units/{g.ids['a5']}", user="alona")
    assert here["customer"]["name"] == "דנה לוי" and here["bills"] is None and here["customer"]["billing"] is None
    assert ask(g, "GET", "/overview", user="alona")["items"][0]["bills"] is None
    g.bind("kobi", "tenants_committee", "building", g.ids["building"])  # by default only the chairperson and the treasurer see who paid
    committee = parts(g, dana, user="kobi")
    assert committee["dues"] is None and committee["inquiries"] == []  # an inquiry to the management is not the committee's


def test_his_people_are_reached_as_the_residents_screen_says(g, dana):  # noqa: F811
    card = g.cards["דנה לוי"]["id"]
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'yes' WHERE id = ?", (card,))
    assert parts(g, dana)["people"] == [{"card_id": card, "channel": "wa"}]
    g.bind("kobi", "tenants_committee", "building", g.ids["building"])  # the consent is the management's
    assert parts(g, dana, user="kobi")["people"] == [{"card_id": card, "channel": "none"}]
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    parts(g, dana, user="bob", expect=404)


def test_the_card_says_what_its_reader_may_change(g, dana):  # noqa: F811
    assert parts(g, dana)["can"] == {"details": True, "places": True}
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    assert parts(g, dana, user="alona")["can"] == {"details": True, "places": True}  # his telephone and mail; what is on the bills is kept with the bills
    assert ask(g, "GET", f"/{dana['id']}", user="alona")["may"]["details"] == ["email", "phone"]
    g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    assert parts(g, dana, user="kobi")["can"] == {"details": False, "places": False}


def test_a_part_whose_module_is_off_is_not_there(g, dana):  # noqa: F811
    charge(g, "h1", "a5", day(3))
    inquiry(g, "i1", "דנה לוי", "a5", day(-2))
    set_switch(g.db, "tenants.enabled", False)
    seen = parts(g, dana)
    assert seen["dues"] is None and seen["inquiries"] is None and seen["bills"] is not None


# ---------------------------------------------------------------- the bills are the bills of the bills screens

def test_only_a_stored_due_date_makes_a_bill_late(g, dana):  # noqa: F811
    eid = dana["billing"]["id"]
    account(g, eid, "ac1")
    for n, (state, total, due) in enumerate([("paid", "50.00", day(-60)), ("issued", "100.10", day(-1)), ("sent", "20.20", day(0)), ("issued", "3.30", None),
                                             ("draft", "999.00", None), ("void", "888.00", day(-9))], 1):
        bill(g, eid, "ac1", f"b{n}", state, total, due, month=n)
    got = parts(g, dana)["bills"]
    assert (got["to_pay"], got["open"], got["late"]) == ("123.60", 3, 1)
    assert [(b["id"], b["state"]) for b in got["items"]] == [("b4", "open"), ("b3", "open"), ("b2", "late"), ("b1", "paid")]
    assert got["items"][0] | {"number": "", "account_id": ""} == {"id": "b4", "utility": "power", "number": "", "account_id": "", "starts_on": "2026-04-01", "ends_on": "2026-04-30",
                                                                 "due_date": None, "total": "3.30", "state": "open"}


def test_water_joins_only_while_its_module_is_on(g, dana):  # noqa: F811
    eid = dana["billing"]["id"]
    account(g, eid, "ac1")
    account(g, eid, "wa1", "water")
    bill(g, eid, "ac1", "b1", "issued", "100.00", day(5), month=3)
    bill(g, eid, "wa1", "w1", "issued", "40.00", day(5), month=2, utility="water")
    set_switch(g.db, "water.enabled", False)
    assert [b["utility"] for b in parts(g, dana)["bills"]["items"]] == ["power"]
    set_switch(g.db, "water.enabled", True)
    seen = parts(g, dana)
    assert seen["bills"]["to_pay"] == "140.00" and [b["utility"] for b in seen["bills"]["items"]] == ["power", "water"]
    assert seen["use"] == {"power": {"ends_on": "2026-03-31", "amount": "120.5"}, "water": {"ends_on": "2026-02-28", "amount": "9.25"}}


def test_the_meters_of_his_accounts_lead_to_their_own_page(g, dana):  # noqa: F811
    account(g, dana["billing"]["id"], "ac1")
    for mid, name, status in (("m1", "מונה דירה 5", "active"), ("m2", "מונה ישן", "retired")):
        put(g, "energy_meters", id=mid, source_ref=f"sensor.{mid}", display_name=name, unit="kWh", unit_factor=1000, status=status, created_at=NOW, updated_at=NOW)
        put(g, "energy_account_meters", account_id="ac1", meter_id=mid)
    assert parts(g, dana)["meters"] == [{"id": "m1", "utility": "power", "name": "מונה דירה 5", "starts_on": "2026-01-01", "ends_on": None}]


# ---------------------------------------------------------------- whoever held the unit on that day

def test_a_new_tenant_does_not_get_what_belongs_to_the_one_before(g):  # noqa: F811
    old = create(g, "אבי ארז", holdings=[unit(g, "a5", day(-400), day(-41))])
    new = create(g, "דנה לוי", holdings=[unit(g, "a5", day(-40))], contacts=[g.cards["דנה לוי"]["id"]])
    charge(g, "before", "a5", day(-41))
    charge(g, "after", "a5", day(-40), "paid")
    inquiry(g, "old", "a-card-that-left", "a5", day(-60), "closed")
    inquiry(g, "new", "דנה לוי", "a5", day(-3))
    inquiry(g, "neighbour", "אלי מזרחי", "a9", day(-3))
    assert [(d["title"], d["state"], d["amount_minor"]) for d in parts(g, old)["dues"]] == [("ועד before", "late", 25000)]
    assert [(d["title"], d["state"]) for d in parts(g, new)["dues"]] == [("ועד after", "paid")]
    assert [i["subject"] for i in parts(g, old)["inquiries"]] == ["פנייה old"]
    assert [(i["subject"], i["open"]) for i in parts(g, new)["inquiries"]] == [("פנייה new", True)]


def test_an_unknown_start_shows_nothing_from_before_he_was_written_down(g):  # noqa: F811
    c = create(g, "דנה לוי", holdings=[unit(g, "a5", None)])
    charge(g, "before", "a5", day(-41))
    charge(g, "after", "a5", day(2))
    assert [d["title"] for d in parts(g, c)["dues"]] == ["ועד after"]


def test_a_closed_demand_is_not_waiting_for_payment(g, dana):  # noqa: F811
    charge(g, "closed", "a5", day(-5), "unpaid", "closed")
    assert parts(g, dana)["dues"] == []


# ---------------------------------------------------------------- beside the unit, and in the list

def test_the_unit_says_who_its_customer_is_and_who_was_before(g):  # noqa: F811
    old = create(g, "אבי ארז", holdings=[unit(g, "a5", day(-400), day(-41))])
    assert ask(g, "GET", f"/units/{g.ids['a5']}")["customer"] is None
    e = energy_customer(g, "0042", "ענבר דפוס")
    c = create(g, "ענבר דפוס", energy_customer_id=e["id"], holdings=[floor(g, "floor2", day(-40))])
    account(g, e["id"], "ac1")
    bill(g, e["id"], "ac1", "b1", "issued", "100.00", day(-1))
    seen = ask(g, "GET", f"/units/{g.ids['a5']}")
    assert seen["customer"]["id"] == c["id"] and seen["holding"]["floor_id"] == g.ids["floor2"] and seen["others"] == 0
    assert seen["bills"] == {"to_pay": "100.00", "open": 1, "late": 1} and seen["use"]["power"]["amount"] == "120.5"
    assert seen["before"] == {"id": old["id"], "name": "אבי ארז", "starts_on": day(-400), "ends_on": day(-41)}
    assert ask(g, "GET", f"/units/{g.ids['a6']}")["before"] is None


def test_the_list_says_where_each_one_is_and_what_he_owes(g, dana):  # noqa: F811
    loose = energy_customer(g, "0050", "חברת האנטנות")
    account(g, dana["billing"]["id"], "ac1")
    bill(g, dana["billing"]["id"], "ac1", "b1", "issued", "100.00", day(-1))
    rows = {r["name"]: r for r in ask(g, "GET", "/overview")["items"]}
    row = rows["דנה לוי"]
    assert (row["id"], row["energy_customer_id"]) == (dana["id"], dana["billing"]["id"]) and row["bills"] == {"to_pay": "100.00", "open": 1, "late": 1}
    assert [(p["label"], p["floor_name"] is not None, p["unit_id"]) for p in row["places"]] == [("5", True, g.ids["a5"])]
    # a billing customer nobody matched yet is in the list too, without a card of his own
    assert rows["חברת האנטנות"] == {"id": None, "energy_customer_id": loose["id"], "kind": None, "name": "חברת האנטנות", "places": [], "bills": {"to_pay": "0.00", "open": 0, "late": 0}}


def test_an_ended_stay_is_not_a_place_in_the_list(g):  # noqa: F811
    create(g, "אבי ארז", holdings=[unit(g, "a5", day(-400), day(-41))])
    assert ask(g, "GET", "/overview")["items"][0]["places"] == []


def test_reading_takes_no_write(g, dana):  # noqa: F811
    r = g.c.post(f"/api/v1/customers/{dana['id']}/parts", json={}, headers=as_user("alona"))
    assert r.status_code == 405
