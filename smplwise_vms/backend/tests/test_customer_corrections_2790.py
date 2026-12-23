"""CUSTOMER-FIXUPS-2790 (docs/changes/CUSTOMER-FIXUPS-2790.md): what a manager typed about a customer can be put right, and what may not
be done by hand is refused.

The place of two customers after one of them left, who may give somebody the bills, a meter that nobody pays for any more. Then the four
corrections: the last day of a stay in a place with a meter, a wrong "it is the same customer", a wrong first day, and a card that tells
the residents' side nothing about the bills. Every name and number is invented."""
from __future__ import annotations

from types import SimpleNamespace

import pytest
from conftest import as_user
from tenants_gate_world import API
from test_customer_doors_2780 import FIRST, at, bill, g, look, old_billing_customer, person, role, saved  # noqa: F401 (g: the world of the two doors)
from test_customer_turnover_2780 import OLD, URL, WATER, known_meter, manager_of, w, water, with_permissions  # noqa: F401 (w, water: Dana holds A-5)


def call(world, method: str, path: str, body: dict | None = None, user: str | None = None, expect: int = 200) -> dict:
    r = world.c.request(method, f"{URL}{path}", json=body, headers=as_user(user) if user else {})
    assert r.status_code == expect, f"{method} {path}: {r.status_code} {r.text}"
    return r.json()


def card(world, customer: str, user: str | None = None) -> dict:
    return call(world, "GET", f"/{customer}", user=user)


def change(world, customer: str, user: str | None = None, expect: int = 200, stay: int = 0, **patch) -> dict:
    now = card(world, customer)
    return call(world, "PATCH", f"/{customer}/holdings/{now['holdings'][stay]['id']}", {"revision": now["revision"], **patch}, user, expect)


# ================================================================ two in one place, and one of them left

@pytest.fixture()
def shared(g):  # noqa: F811
    """Ofek and Inbar are in A-7 together, somebody said so, and Ofek left at the end of June."""
    ofek = bill(g, "Ofek Studio", place=at(g, "a7", starts_on="2024-01-01"))["customer"]["id"]
    inbar = bill(g, "Inbar Print", place=at(g, "a7", starts_on="2024-03-01", together=True))["customer"]["id"]
    change(g, ofek, ends_on="2026-06-30")
    return SimpleNamespace(ofek=ofek, inbar=inbar)


def test_after_one_of_two_left_nobody_else_enters_beside_the_other(g, shared):  # noqa: F811
    third = bill(g, "Tamar Niv")["customer"]["id"]
    here = {"unit_id": g.ids["a7"], "starts_on": "2026-07-01"}
    base = saved(g)
    r = call(g, "POST", f"/{third}/holdings", here, expect=409)
    assert (r["code"], r["details"]["held_by"]) == ("customer_unit_held", "Inbar Print")
    r = bill(g, "Omer Tal", place=at(g, "a7", starts_on="2026-07-01"), not_same=[shared.inbar], expect=409)
    assert (r["code"], r["details"]["customer_id"], r["details"]["held_by"]) == ("customer_turnover_needed", shared.inbar, "Inbar Print")
    assert saved(g) == base
    assert call(g, "POST", f"/{third}/holdings", {**here, "together": True})["holdings"][0]["together"] is True, "unless somebody says so again"


def test_two_who_said_they_share_did_not_say_it_about_a_third(g):  # noqa: F811
    for name in ("Ofek Studio", "Inbar Print"):
        bill(g, name, place=at(g, "a7", together=True))
    third = bill(g, "Tamar Niv")["customer"]["id"]
    assert call(g, "POST", f"/{third}/holdings", {"unit_id": g.ids["a7"], "starts_on": FIRST}, expect=409)["code"] == "customer_unit_held"


def test_a_mark_about_an_empty_place_is_not_kept(g):  # noqa: F811
    """The form can still send it for a place that was chosen before. Nobody was there, so it was said about nobody."""
    by_door = bill(g, "Ofek Studio", place=at(g, "a7", together=True))["customer"]["id"]
    other = bill(g, "Tamar Niv")["customer"]["id"]
    by_card = call(g, "POST", f"/{other}/holdings", {"unit_id": g.ids["a6"], "starts_on": FIRST, "together": True})
    assert [h["together"] for h in (*card(g, by_door)["holdings"], *by_card["holdings"])] == [False, False]
    assert call(g, "POST", f"/{other}/holdings", {"unit_id": g.ids["a7"], "starts_on": FIRST}, expect=409)["code"] == "customer_unit_held"


def test_who_left_does_not_come_back_over_the_one_who_came_after(g, shared):  # noqa: F811
    """Inbar was the marked one. She leaves too, Tamar enters, and the old mark does not open Inbar's stay again over Tamar's."""
    change(g, shared.inbar, ends_on="2026-08-31")
    bill(g, "Tamar Niv", place=at(g, "a7", starts_on="2026-09-01"))
    for customer in (shared.inbar, shared.ofek):
        assert change(g, customer, expect=409, ends_on=None)["code"] == "customer_unit_held"


def test_the_two_who_share_still_change_their_days(g, shared):  # noqa: F811
    assert change(g, shared.ofek, ends_on="2026-07-31")["holdings"][0]["ends_on"] == "2026-07-31", "he left a month later than was typed"
    assert change(g, shared.ofek, ends_on=None)["holdings"][0]["ends_on"] is None, "he did not leave at all"
    assert change(g, shared.inbar, ends_on="2026-12-31")["holdings"][0]["ends_on"] == "2026-12-31"


# ================================================================ who may give somebody the bills

def test_who_receives_the_bills_is_said_with_the_permission_of_the_bills(w):  # noqa: F811
    dana = w.g.cards[OLD]["id"]
    path = f"/{w.old['id']}/contacts"
    noam = w.g.cards["נועם חדש"]["id"]
    alona = manager_of(w)
    for who in (dana, noam):
        before = w.dump()
        call(w, "POST", path, {"card_id": who, "sees_bills": True}, alona, 403)
        assert w.dump() == before
    assert len(w.g.rows("SELECT 1 FROM audit_log WHERE decision = 'denied' AND actor_username = 'alona'")) == 2
    assert [p["sees_bills"] for p in call(w, "POST", path, {"card_id": noam}, alona)["contacts"]] == [None, None], "who has bills is not said to her"
    assert [p["sees_bills"] for p in card(w, w.old["id"])["contacts"]] == [False, False], "a contact, and no bills"
    clerk = with_permissions(w, "carmel", ["energy.view", "tenants.view", "tenants.manage"], ["energy.bills"])
    assert [p["sees_bills"] for p in call(w, "POST", path, {"card_id": dana, "sees_bills": True}, clerk)["contacts"]] == [True, False]
    call(w, "POST", path, {"card_id": dana, "sees_bills": False}, alona)
    assert [p["sees_bills"] for p in card(w, w.old["id"])["contacts"]] == [False, False], "taking it away asks for nothing more"


def test_who_receives_the_water_bills_too(w, water):  # noqa: F811
    """One mark for all the bills of the customer, so an editor of accounts who sees no amounts and a clerk of the electricity alone do not give it."""
    body = {"card_id": w.g.cards[OLD]["id"], "sees_bills": True}
    for name, permissions, sensitive, expect in (("nira", ["energy.view", "energy.manage", "tenants.view", "tenants.manage"], [], 403),
                                                 ("carmel", ["energy.view", "tenants.view", "tenants.manage"], ["energy.bills"], 403),
                                                 ("dafna", ["energy.view", "water.view", "tenants.view", "tenants.manage"], ["energy.bills", "water.bills"], 200)):
        call(w, "POST", f"/{w.old['id']}/contacts", body, with_permissions(w, name, permissions, sensitive), expect)


# ================================================================ a meter whose account was closed

def test_the_meter_of_an_empty_unit_is_offered_to_who_enters(w, monkeypatch):  # noqa: F811
    """Dana left on 14 September and nobody came: her account is closed with that day. The form offers the meter to who enters later, not to
    somebody who enters on a day that is hers."""
    from smplwise.services import customer_doors as doors

    known_meter(w)
    m5 = SimpleNamespace(medium="electricity", id="m5", name="מונה 5", status="active", floor_id=w.ids["floor2"], unit_id=w.ids["a5"])
    monkeypatch.setattr(doors, "placed_meters", lambda conn, *, unit_id=None, floor_id=None: [m5] if unit_id == m5.unit_id or floor_id == m5.floor_id else [])

    def offer(starts_on: str | None) -> tuple[list[str], list[str]]:
        r = w.c.post(f"{URL}/preview", json={"door": "electricity", "name": "רות אלמוג", "customer": {"place": {"unit_ids": [w.ids["a5"]], "starts_on": starts_on}}})
        assert r.status_code == 200, r.text
        [o] = r.json()["accounts"]
        return [m["id"] for m in o["meters"]], [m["why"] for m in o["left_out"]]

    assert offer("2026-09-15") == ([], ["charged"]), "she is still there"
    w.save(next=None, starts_on=None, ends_on="2026-09-14", accept=True)
    assert offer("2026-09-15") == (["m5"], [])
    assert offer("2026-09-14") == ([], ["charged"]) and offer(None) == ([], ["charged"])
    made = w.c.post(f"{API}/energy/customers", json={"name": "רות אלמוג", "customer": {
        "place": {"unit_ids": [w.ids["a5"]], "starts_on": "2026-09-15"}, "accounts": [{"medium": "electricity", "meter_ids": ["m5"], "tariff_id": w.tariff}]}})
    assert made.status_code == 201, made.text
    history = w.ask("GET", f"{API}/energy/accounts/{w.accounts(card(w, made.json()['customer']['id']))[0]['id']}/history")
    assert history["periods"] == [] or history["periods"][0]["from"] >= "2026-09-15", "and she sees nothing of Dana's days"


# ================================================================ the last day, in a place with a meter

def stands_in(monkeypatch, *meters: tuple[str, str], medium: str = "electricity", status: str = "active") -> None:
    """Where the meters stand (services/meter_places.py is not in this branch, so a stand-in answers for it): (meter, unit)."""
    from smplwise.services import customer_doors as doors

    all_of = [SimpleNamespace(medium=medium, id=m, name=m, status=status, floor_id=None, unit_id=u) for m, u in meters]
    monkeypatch.setattr(doors, "placed_meters", lambda conn, *, unit_id=None, floor_id=None: [m for m in all_of if m.unit_id == unit_id])


@pytest.mark.parametrize("place_known", [True, False])
def test_a_stay_with_a_meter_does_not_end_by_hand(w, monkeypatch, place_known):  # noqa: F811
    if place_known:
        stands_in(monkeypatch, ("m5", w.ids["a5"]))
    before = w.dump()
    r = change(w, w.old["id"], expect=409, ends_on="2026-09-10")
    assert r["code"] == "customer_turnover_needed" and r["details"] == {
        "unit_id": w.ids["a5"], "floor_id": None, "floor_name": None, "customer_id": w.old["id"], "holding_id": w.old["holdings"][0]["id"], "held_by": OLD}
    assert w.dump() == before
    w.save()
    assert change(w, w.old["id"], expect=409, ends_on=None)["code"] == "customer_day_by_turnover", "the day of a turnover is taken back with it"


def test_a_place_without_a_meter_is_left_as_before(w, monkeypatch):  # noqa: F811
    """The storage room of whoever has a meter in the apartment."""
    stands_in(monkeypatch, ("m5", w.ids["a5"]))
    now = call(w, "POST", f"/{w.old['id']}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-02-01"})
    stay = next(i for i, h in enumerate(now["holdings"]) if h["unit_id"] == w.ids["a9"])
    out = change(w, w.old["id"], stay=stay, ends_on="2026-09-10")
    assert {h["unit_id"]: h["ends_on"] for h in out["holdings"]} == {w.ids["a5"]: None, w.ids["a9"]: "2026-09-10"}
    stands_in(monkeypatch, ("m5", w.ids["a5"]), ("m9", w.ids["a9"]), status="paused")
    assert change(w, w.old["id"], stay=1, ends_on="2026-09-11")["holdings"][1]["ends_on"] == "2026-09-11", "a meter that rests has no last reading"


def test_the_days_of_a_stay_need_both_sides_and_the_refusal_is_the_same_for_everybody(g):  # noqa: F811
    """One customer with a number and one without, and a manager of the residents alone: nothing tells the two apart."""
    billed = bill(g, "Ofek Studio", place=at(g, "a7", starts_on="2024-01-01"))["customer"]["id"]
    plain = person(g, "a6", "Tamar Niv", details={"lives_from": "2024-01-01"})["customer"]["id"]
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    for patch in ({"ends_on": "2026-06-30"}, {"starts_on": "2024-02-01"}):
        told = [change(g, c, user="alona", expect=403, **patch) for c in (billed, plain)]
        assert {**told[0], "correlation_id": ""} == {**told[1], "correlation_id": ""}
        assert [change(g, c, user="bob", expect=404, **patch)["code"] for c in (billed, plain)] == ["not_found"] * 2
        for c in (billed, plain):
            change(g, c, **patch)


def test_with_no_bills_in_the_installation_the_residents_side_keeps_the_days(g, monkeypatch):  # noqa: F811
    plain = person(g, "a6", "Tamar Niv", details={"lives_from": "2024-01-01"})["customer"]["id"]
    stands_in(monkeypatch, ("m6", g.ids["a6"]))
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    assert change(g, plain, user="alona", starts_on="2024-02-01")["holdings"][0]["starts_on"] == "2024-02-01"
    assert change(g, plain, user="alona", ends_on="2026-06-30")["holdings"][0]["ends_on"] == "2026-06-30", "nobody is billed, so there is no last reading to take"


# ================================================================ the first day

ENERGY = f"{API}/energy"


def account_day(w, base: str, account: dict) -> str:  # noqa: F811
    return w.ask("GET", f"{base}/accounts/{account['id']}")["first_period_start"]


def first_seen(w, base: str, account: dict) -> str:  # noqa: F811
    return w.ask("GET", f"{base}/accounts/{account['id']}/history")["periods"][0]["from"]


def ruth(w, base: str = ENERGY, first: str = "2026-09-11", **more) -> tuple[str, dict]:  # noqa: F811
    """Dana left with a final bill on 10 September; Ruth is in A-5 from `first` and her account counts the same meter."""
    w.save(next=None, starts_on=None, ends_on="2026-09-10", accept=True)
    other = w.customer("רות אלמוג", holdings=[{"unit_id": w.ids["a5"], "starts_on": first}], **more)
    if base == WATER:
        old = w.ask("GET", f"{WATER}/accounts/{w.water['id']}")
        return other["id"], w.ask("POST", f"{WATER}/accounts", {
            "name": "מים רות", "customer_id": other["billing"]["id"], "tariff_id": old["tariff"]["id"], "auto_mode": "off", "formula": {"text": old["formula"]["text"]},
            "period_months": 1, "period_anchor_day": 1, "first_period_start": first}, expect=201)
    return other["id"], w.account(other, "[מונה 5]", "חשמל רות", first=first)


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_the_account_and_its_history_go_with_the_first_day(w, water, base):  # noqa: F811
    """Later and earlier: her bills and her history begin on the corrected day, and never on a day of who was there before."""
    from test_customer_turnover_2780 import month_is_over

    cid, account = ruth(w, base)
    month_is_over(w)
    for day in ("2026-09-13", "2026-09-12"):
        out = change(w, cid, starts_on=day)
        assert out["holdings"][0]["starts_on"] == day and account_day(w, base, account) == day and first_seen(w, base, account) == day
    before = w.dump()
    assert change(w, cid, expect=409, starts_on="2026-09-10")["code"] == "customer_unit_held", "Dana's last day"
    assert change(w, cid, expect=422, starts_on="2026-02-31")
    assert w.dump() == before
    [log] = w.g.rows("SELECT details_json FROM audit_log WHERE action = 'customers.holding.change' ORDER BY rowid DESC LIMIT 1")
    assert account["id"] in log["details_json"] and "רות" not in log["details_json"]


def test_a_bill_of_these_days_stops_it_and_is_named(w):  # noqa: F811
    cid, account = ruth(w)
    made = w.draft(account["id"], {"from": "2026-09-11", "to": "2026-09-16"})
    before = w.dump()
    r = change(w, cid, expect=409, starts_on="2026-09-13")
    assert (r["code"], r["details"]["bills"]) == ("customer_entry_billed", [
        {"medium": "energy", "id": made["id"], "number": None, "starts_on": "2026-09-11", "ends_on": "2026-09-16", "state": "draft"}])
    issued = w.issue(made)
    r = change(w, cid, expect=409, starts_on="2026-09-13")
    assert (r["details"]["bills"][0]["number"], r["details"]["bills"][0]["state"]) == (issued["number"], "issued") and issued["number"] in r["user_message"]
    who = with_permissions(w, "nira", ["energy.view", "energy.manage", "tenants.view", "tenants.manage"])
    r = change(w, cid, who, expect=409, starts_on="2026-09-13")
    assert r["details"]["bills"][0]["number"] is None and issued["number"] not in str(r), "the number is on the bill, and the bill is not hers to see"
    assert w.dump()["customer_holdings"] == before["customer_holdings"] and w.dump()["energy_accounts"] == before["energy_accounts"]
    w.ask("POST", f"{ENERGY}/bills/{issued['id']}/void", {"row_version": issued["row_version"], "reason": "יום הכניסה נרשם בטעות"})
    change(w, cid, starts_on="2026-09-13")
    assert account_day(w, ENERGY, account) == "2026-09-13", "a cancelled bill does not hold it"


def test_an_earlier_day_leaves_what_was_issued_as_it_is(w):  # noqa: F811
    """The days that are added are on no bill. The bill she got stays, and so does the first day of the account it came from."""
    cid, account = ruth(w, first="2026-09-13")
    w.issue(w.draft(account["id"], {"from": "2026-09-13", "to": "2026-09-16"}))
    assert change(w, cid, starts_on="2026-09-12")["holdings"][0]["starts_on"] == "2026-09-12"
    assert account_day(w, ENERGY, account) == "2026-09-13"


def test_days_somebody_else_was_billed_for_are_not_hers(w):  # noqa: F811
    """Dana's stay was typed with an early last day; her August bill is out."""
    cid, account = ruth(w)
    with w.db.connection() as conn:
        conn.execute("UPDATE customer_holdings SET ends_on = '2026-08-20' WHERE customer_id = ?", (w.old["id"],))
        conn.execute("DELETE FROM energy_bills WHERE state = 'draft'")
    r = change(w, cid, expect=409, starts_on="2026-08-25")
    assert r["code"] == "customer_entry_billed" and [b["number"] for b in r["details"]["bills"]] == [w.august["number"]] and OLD not in str(r)
    assert change(w, cid, starts_on="2026-09-01")["holdings"][0]["starts_on"] == "2026-09-01" and account_day(w, ENERGY, account) == "2026-09-01"


def test_the_first_day_of_a_turnover_is_corrected_with_the_turnover(w):  # noqa: F811
    done = w.save()
    new = w.next_card()
    assert change(w, new["id"], expect=409, starts_on="2026-09-16")["code"] == "customer_day_by_turnover"
    w.undo(done)


def test_with_more_places_nobody_guesses_which_account_moves(w, monkeypatch):  # noqa: F811
    """Two places from the same day and an account for each. While it is not known where the meters stand the accounts are asked about, and
    only the chosen one moves. Once it is known there is no question."""
    cid, home = ruth(w)
    call(w, "POST", f"/{cid}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-09-11"})
    w.r.add_meter("m9", "מונה 9")
    store = w.account(card(w, cid), "[מונה 9]", "מחסן רות", first="2026-09-11")
    stay = next(i for i, h in enumerate(card(w, cid)["holdings"]) if h["unit_id"] == w.ids["a5"])
    before = w.dump()
    r = change(w, cid, expect=409, stay=stay, starts_on="2026-09-13")
    assert r["code"] == "customer_accounts_needed" and w.dump() == before
    assert sorted((a["medium"], a["id"], a["name"], a["first_day"]) for a in r["details"]["accounts"]) == sorted(
        [("energy", home["id"], "חשמל רות", "2026-09-11"), ("energy", store["id"], "מחסן רות", "2026-09-11")])
    change(w, cid, expect=404, stay=stay, starts_on="2026-09-13", accounts=[{"medium": "energy", "id": w.acc["id"]}])
    change(w, cid, stay=stay, starts_on="2026-09-13", accounts=[{"medium": "energy", "id": home["id"]}])
    assert (account_day(w, ENERGY, home), account_day(w, ENERGY, store)) == ("2026-09-13", "2026-09-11")
    stands_in(monkeypatch, ("m5", w.ids["a5"]), ("m9", w.ids["a9"]))
    change(w, cid, stay=1 - stay, starts_on="2026-09-14")
    assert (account_day(w, ENERGY, home), account_day(w, ENERGY, store)) == ("2026-09-13", "2026-09-14")


def test_the_water_account_moves_with_the_permission_of_the_water(w, water):  # noqa: F811
    cid, _account = ruth(w, WATER)
    who = with_permissions(w, "carmel", ["energy.view", "energy.manage", "tenants.view", "tenants.manage", "water.view"], ["energy.bills"])
    before = w.dump()
    change(w, cid, who, expect=403, starts_on="2026-09-13")
    assert w.dump() == before


# ================================================================ it is not the same customer

def separate(w, user: str | None = None, expect: int = 200, customer: str | None = None, **more) -> dict:  # noqa: F811
    cid = customer or w.old["id"]
    return call(w, "POST", f"/{cid}/separate", {"revision": card(w, cid)["revision"], "name": "דנה מהקומה השנייה", **more}, user, expect)


def test_a_wrong_match_is_taken_apart_and_nothing_is_lost(w):  # noqa: F811
    dana = w.g.cards[OLD]["id"]
    call(w, "POST", f"/{w.old['id']}/contacts", {"card_id": dana, "sees_bills": True})
    kept = {t: rows for t, rows in w.dump().items() if t.startswith(("energy_", "water_", "tenant_"))}
    out = separate(w)
    one, bills = out["customer"], out["billing"]
    assert (one["id"], one["name"], one["billing"]) == (w.old["id"], "דנה מהקומה השנייה", None)
    assert [h["unit_id"] for h in one["holdings"]] == [w.ids["a5"]] and [(p["card_id"], p["sees_bills"]) for p in one["contacts"]] == [(dana, False)]
    assert bills == {"id": w.old["billing"]["id"], "customer_number": w.old["billing"]["customer_number"], "name": OLD}
    now = w.dump()
    assert {t: now[t] for t in kept} == kept, "accounts, bills, readings and residents are as they were"
    assert [b["id"] for b in w.ask("GET", f"{ENERGY}/bills?customer_id={bills['id']}")["items"]] == [w.august["id"]]
    assert call(w, "GET", "/suggestions")["items"] == [], "and the same question is not asked again"
    [log] = w.g.rows("SELECT resource_id, details_json FROM audit_log WHERE action = 'customers.separate'")
    assert log["resource_id"] == w.old["id"] and bills["id"] in log["details_json"] and "דנה" not in log["details_json"]
    again = call(w, "POST", f"/{one['id']}/billing", {"revision": one["revision"]})
    assert again["billing"]["customer_number"] != bills["customer_number"], "each of the two goes on by himself"


@pytest.mark.parametrize("who", ["tenants_only", "bills_only", "other_building"])
def test_taking_apart_needs_both_sides(w, who):  # noqa: F811
    user, expect = {"tenants_only": lambda: (manager_of(w), 403), "other_building": lambda: (manager_of(w, "building_b", "bob"), 404),
                    "bills_only": lambda: (with_permissions(w, "bilha", ["energy.view", "energy.manage"], ["energy.bills"]), 403)}[who]()
    before = w.dump()
    r = separate(w, user, expect)
    assert w.dump() == before and OLD not in str(r) and w.old["billing"]["customer_number"] not in str(r)


def test_when_there_is_nothing_to_take_apart(w):  # noqa: F811
    plain = w.customer("אלי מזרחי", billing=False, holdings=[{"unit_id": w.ids["a9"], "starts_on": "2026-01-01"}])["id"]
    only_bills = w.customer("רות אלמוג")["id"]
    for cid in (plain, only_bills):
        assert separate(w, expect=409, customer=cid)["code"] == "customer_nothing_to_separate"
    r = call(w, "POST", f"/{w.old['id']}/separate", {"revision": 0, "name": "x"}, expect=409)
    assert r["code"] == "customer_moved"
    for bad in ({"revision": 1}, {"revision": 1, "name": " "}, {"revision": 1, "name": "x", "zzz": 1}):
        call(w, "POST", f"/{w.old['id']}/separate", bad, expect=422)


def test_after_a_turnover_with_accounts_the_two_stay_one(w):  # noqa: F811
    """The final bill, the last day of the account and the stay are one record. The turnover is undone first."""
    done = w.save()
    for cid in (w.old["id"], w.next_card()["id"]):
        assert separate(w, expect=409, customer=cid)["code"] == "customer_separate_turnover"
    w.undo(done)
    separate(w)


# ================================================================ "yes, the same customer" loses nothing

PHONE, OTHER = "050-555-0183", "050-555-0199"


def known_in(g, unit: str, name: str = "Tamar Niv", **details) -> str:  # noqa: F811
    """A customer of the residents' side alone, with a resident of the same name in the unit."""
    cid = person(g, unit, name, details={"phone": details.get("phone", ""), "lives_from": "2026-01-01"})["customer"]["id"]
    now = card(g, cid)
    call(g, "PATCH", f"/{cid}", {"revision": now["revision"], **details})
    return cid


def asked(g, energy_customer_id: str) -> dict:  # noqa: F811
    [s] = [s for s in call(g, "GET", "/suggestions")["items"] if s["energy_customer_id"] == energy_customer_id]
    return s


def yes(g, s: dict) -> None:  # noqa: F811
    call(g, "POST", "/suggestions", {"items": [{k: s[k] for k in ("energy_customer_id", "unit_id", "card_ids")} | {"same": True}]})


def of(c: dict) -> tuple:
    return tuple(c[k] for k in ("phone", "email", "tax_id", "address"))


def test_what_only_the_residents_had_goes_to_the_bills_with_the_match(g):  # noqa: F811
    cid = known_in(g, "a6", phone=PHONE, email="t@niv.example", tax_id="000000067")
    e = old_billing_customer(g, "0042", "Tamar Niv", address="4 Example St")
    s = asked(g, e["id"])
    assert (s["adds"], s["differs"], s["sure"]) == (["email", "phone", "tax_id"], [], False)
    yes(g, s)
    assert of(card(g, cid)) == (PHONE, "t@niv.example", "000000067", "4 Example St")
    row = g.c.get(f"{ENERGY}/customers/{e['id']}").json()
    assert (row["phone"], row["email"], row["tax_id"], row["address"], row["customer_number"]) == (PHONE, "t@niv.example", "000000067", "4 Example St", "0042")


def test_of_two_values_the_one_of_the_bills_stays_and_the_other_is_kept(g):  # noqa: F811
    cid = known_in(g, "a6", phone=PHONE, email="t@niv.example", tax_id="000000067")
    e = old_billing_customer(g, "0042", "Tamar Niv", phone=PHONE, tax_id="000000018")
    s = asked(g, e["id"])
    assert s["differs"] == [{"field": "tax_id", "bills": "000000018", "residents": "000000067"}] and s["adds"] == ["email"]
    assert set(s["reasons"]) == {"phone", "name"} and s["sure"] is False, "two facts agree and one does not: somebody looks at it"
    yes(g, s)
    assert of(card(g, cid)) == (PHONE, "t@niv.example", "000000018", "")
    [log] = g.rows("SELECT resource_id, details_json FROM audit_log WHERE action = 'customers.details.joined'")
    assert log["resource_id"] == cid and '"tax_id"' in log["details_json"] and '"email"' in log["details_json"]
    assert "000000067" not in log["details_json"] and "niv" not in log["details_json"], "the log says which, never what"
    out = separate(g, customer=cid, name="Tamar Niv")["customer"]
    assert of(out) == (PHONE, "t@niv.example", "000000067", ""), "it was not the same customer: each has his own again"
    row = g.c.get(f"{ENERGY}/customers/{e['id']}").json()
    assert (row["phone"], row["email"], row["tax_id"]) == (PHONE, "", "000000018"), "and the bills do not go to somebody else's mail"


def test_what_was_changed_since_the_match_stays_with_the_bills(g):  # noqa: F811
    cid = known_in(g, "a6", phone=PHONE, email="t@niv.example")
    e = old_billing_customer(g, "0042", "Tamar Niv", phone=PHONE)
    yes(g, asked(g, e["id"]))
    call(g, "PATCH", f"/{cid}", {"revision": card(g, cid)["revision"], "email": "bills@niv.example"})
    assert separate(g, customer=cid, name="Tamar Niv")["customer"]["email"] == "t@niv.example"
    assert g.c.get(f"{ENERGY}/customers/{e['id']}").json()["email"] == "bills@niv.example"


def test_a_phone_that_is_written_in_another_way_is_no_difference(g):  # noqa: F811
    known_in(g, "a6", phone="0505550183")
    e = old_billing_customer(g, "0042", "Tamar Niv", phone="+972 50-555-0183")
    s = asked(g, e["id"])
    assert (s["differs"], s["adds"], s["sure"]) == ([], [], True)


@pytest.mark.parametrize("known", [False, True])
def test_what_is_typed_at_the_residents_door_is_kept_too(g, known):  # noqa: F811
    e = old_billing_customer(g, "0042", "Tamar Niv", email="t@niv.example")
    if known:
        cid = bill(g, "Tamar Niv", same_as=e["id"], place=at(g, "a7"))["customer"]["id"]
    done = person(g, "a6", "Tamar Niv", details={"phone": PHONE}, same_as=cid if known else e["id"], tax_id="000000067")["customer"]
    assert of(done) == (PHONE, "t@niv.example", "000000067", "")
    row = g.c.get(f"{ENERGY}/customers/{e['id']}").json()
    assert (row["phone"], row["email"], row["tax_id"]) == (PHONE, "t@niv.example", "000000067")


def test_a_customer_without_bills_gets_what_was_typed_and_he_did_not_have(g):  # noqa: F811
    cid = known_in(g, "a6", email="t@niv.example")
    done = person(g, "a7", "Tamar Niv", details={"phone": PHONE}, same_as=cid, tax_id="000000067")["customer"]
    assert of(done) == (PHONE, "t@niv.example", "000000067", "")
    again = person(g, "a8", "Tamar Niv", details={"phone": OTHER}, same_as=cid)["customer"]
    assert again["phone"] == PHONE, "what he has stays"


@pytest.fixture()
def matched(g):  # noqa: F811
    """Tamar of A-6 has one number at the residents and another one at the bills, and the two are one customer now."""
    cid = known_in(g, "a6", phone=PHONE, email="t@niv.example", tax_id="000000067")
    e = old_billing_customer(g, "0042", "Tamar Niv", phone=PHONE, tax_id="000000018", email="bills@niv.example")
    yes(g, asked(g, e["id"]))
    return SimpleNamespace(id=cid, billing=e["id"])


def kept(g, customer: str) -> str:  # noqa: F811
    return str(g.rows("SELECT before_bills FROM customers WHERE id = ?", customer)[0]["before_bills"])


@pytest.mark.parametrize("still_his", [True, False])
def test_who_was_erased_leaves_nothing_behind_the_match(g, matched, still_his):  # noqa: F811
    """Also when somebody took the person off the customer before."""
    from smplwise.services.tenants import privacy

    assert "000000067" in kept(g, matched.id)
    [k] = card(g, matched.id)["contacts"]
    if not still_his:
        call(g, "DELETE", f"/{matched.id}/contacts/{k['card_id']}")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET removed_at = '2026-12-01T00:00:00Z' WHERE id = ?", (k["card_id"],))
        assert privacy.purge_card(conn, k["card_id"], why="left") == 1
    assert kept(g, matched.id) == "None" and "000000067" not in str(g.rows("SELECT * FROM customers")) + str(g.rows("SELECT * FROM audit_log"))


def test_what_is_kept_is_in_no_answer(g, matched):  # noqa: F811
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    role(g, "billy", ["energy.view"], ["energy.bills"])
    for user in (None, "alona", "billy"):
        for path in (f"/{matched.id}", f"/{matched.id}/parts", "", "/overview", *([] if user == "billy" else [f"/units/{g.ids['a6']}"])):
            r = g.c.get(f"{URL}{path}", headers=as_user(user) if user else {})
            assert r.status_code == 200 and "000000067" not in r.text and "t@niv.example" not in r.text and "before_bills" not in r.text, (user, path, r.text)
        door = "residents" if user == "alona" else "electricity"
        if user != "billy":
            place = {"unit_id": g.ids["a7"]} if door == "residents" else {}
            assert "000000067" not in str(look(g, door, user=user, name="Tamar Niv", phone=PHONE, **place))


def test_what_is_kept_is_in_the_backup_and_comes_back_with_it(g, matched):  # noqa: F811
    from smplwise.services import backup

    with g.db.connection() as conn:
        path = backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]
        conn.execute("UPDATE customers SET before_bills = NULL")
    with g.db.connection() as conn:
        backup.restore(g.settings, conn, path, mode="replace")
    out = separate(g, customer=matched.id, name="Tamar Niv")["customer"]
    assert of(out) == (PHONE, "t@niv.example", "000000067", "")


def test_a_restore_that_lost_the_bills_leaves_nothing_of_the_match(g, matched):  # noqa: F811
    from smplwise.services import customer_restore

    with g.db.connection() as conn:
        before = customer_restore.remember(conn, ["customers"])
        conn.execute("PRAGMA defer_foreign_keys = ON")
        conn.execute("DELETE FROM energy_customers WHERE id = ?", (matched.billing,))
        customer_restore.settle(conn, before)
    assert kept(g, matched.id) == "None" and of(card(g, matched.id)) == (PHONE, "bills@niv.example", "000000018", "")


# ================================================================ what the residents' side sees

@pytest.fixture()
def pair(g):  # noqa: F811
    """Two customers alike in A-6 and A-7, one with a number and one without; alona manages the residents of the building."""
    known = {"phone": "050-555-0183", "email": "t@niv.example"}
    billed = bill(g, "Tamar Niv", place=at(g, "a6", starts_on="2026-01-01"), details={**known, "tax_id": "000000067", "address": "4 Example St"})["customer"]["id"]
    plain = call(g, "POST", "", {"name": "Tamar Niv", **known, "tax_id": "000000067", "address": "4 Example St", "not_same": [billed],
                                 "holdings": [{"unit_id": g.ids["a7"], "starts_on": "2026-01-01"}]}, expect=201)["id"]
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    return SimpleNamespace(billed=billed, plain=plain, both=(billed, plain))


def without(c: dict, *names: str) -> dict:
    return {k: v for k, v in c.items() if k not in ("id", "revision", "holdings", *names)}


def test_who_receives_bills_is_not_said_to_who_does_not_see_that_there_are_bills(g, pair):  # noqa: F811
    for customer, unit in ((pair.billed, "a6"), (pair.plain, "a7")):
        r = g.c.post(f"{API}/tenants/cards", json={"unit_id": g.ids[unit], "name": "Noa Barak", "role": "tenant", "customer": {}})
        assert r.status_code == 201, r.text
        [k] = card(g, customer)["contacts"]
        call(g, "POST", f"/{customer}/contacts", {"card_id": k["card_id"], "sees_bills": customer == pair.billed})
    seen = [{k: v for k, v in card(g, c, "alona")["contacts"][0].items() if k not in ("card_id", "unit_id")} for c in pair.both]
    assert seen[0] == seen[1] and (seen[0]["sees_bills"], seen[0]["bills_until"]) == (None, None)
    assert [card(g, c)["contacts"][0]["sees_bills"] for c in pair.both] == [True, False]


def test_two_cards_look_the_same_to_the_residents_side(g, pair):  # noqa: F811
    one, two = (card(g, c, "alona") for c in pair.both)
    assert without(one) == without(two)
    assert (one["phone"], one["email"], one["billing"], one["partial"]) == ("050-555-0183", "t@niv.example", None, True)
    assert not {"tax_id", "address"} & set(one) and one["may"] == {"details": ["email", "phone"], "gives_bills": False, "entry_day": False, "separate": False}
    rows = {c["id"]: c for c in call(g, "GET", "", user="alona")["items"]}
    assert without(rows[pair.billed]) == without(rows[pair.plain])
    units = [call(g, "GET", f"/units/{g.ids[u]}", user="alona")["customer"] for u in ("a6", "a7")]
    assert without(units[0]) == without(units[1])
    full = card(g, pair.billed)
    assert "partial" not in full and full["tax_id"] == "000000067" and full["may"]["separate"] is True


def test_the_residents_side_changes_the_phone_and_the_mail_of_both_and_nothing_else(g, pair):  # noqa: F811
    for c in pair.both:
        now = card(g, c, "alona")
        after = call(g, "PATCH", f"/{c}", {"revision": now["revision"], "phone": "050-555-0199", "email": "n@niv.example"}, "alona")
        assert (after["phone"], after["email"]) == ("050-555-0199", "n@niv.example") and card(g, c)["phone"] == "050-555-0199"
        for field, value in (("name", "x"), ("tax_id", "1"), ("address", "x"), ("kind", "company")):
            r = call(g, "PATCH", f"/{c}", {"revision": after["revision"], "phone": "050-555-0100", field: value}, "alona", 403)
            assert "000000067" not in str(r)
        full = card(g, c)
        assert (full["name"], full["tax_id"], full["address"], full["kind"], full["phone"]) == ("Tamar Niv", "000000067", "4 Example St", "person", "050-555-0199")
    e = g.rows("SELECT id, revision FROM energy_customers")[0]
    r = g.c.delete(f"{ENERGY}/customers/{e['id']}?base_revision={e['revision']}")
    assert r.status_code == 204, r.text
    now = card(g, pair.billed, "alona")
    assert call(g, "PATCH", f"/{pair.billed}", {"revision": now["revision"], "phone": "050-555-0111"}, "alona")["phone"] == "050-555-0111", "also after his number was closed"


def test_a_billing_customer_nobody_matched_stays_unseen(g, pair):  # noqa: F811
    e = old_billing_customer(g, "0042", "Noa Bareket", phone="050-555-0171")
    assert "Noa Bareket" not in str(call(g, "GET", "", user="alona")) and "0042" not in str(call(g, "GET", "", user="alona"))
    call(g, "GET", f"/{e['id']}", user="alona", expect=404)
    assert look(g, "residents", user="alona", name="Noa Bareket", phone="050-555-0171", unit_id=g.ids["a10"])["same"] == []
    made = call(g, "POST", "", {"name": "Noa Bareket", "phone": "050-555-0171", "holdings": [{"unit_id": g.ids["a10"], "starts_on": FIRST}]}, "alona", 201)
    assert made["billing"] is None and "Noa Bareket" not in str(made.get("same"))


def test_without_bills_in_the_installation_the_name_is_hers_to_correct(g):  # noqa: F811
    plain = person(g, "a6", "Tamar Niv")["customer"]["id"]
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    now = card(g, plain, "alona")
    assert now["may"]["details"] == ["email", "kind", "name", "phone"]
    assert call(g, "PATCH", f"/{plain}", {"revision": now["revision"], "name": "Tamara Niv"}, "alona")["name"] == "Tamara Niv"
    call(g, "PATCH", f"/{plain}", {"revision": now["revision"] + 1, "tax_id": "1"}, "alona", 403)


def test_who_sees_no_phones_sees_none(g, pair):  # noqa: F811
    role(g, "vera", ["tenants.view"], scope=("building", g.ids["building"]))
    for c in pair.both:
        seen = card(g, c, "vera")
        assert not {"phone", "email", "tax_id", "address"} & set(seen) and seen["partial"] is True and seen["may"]["details"] == []
