"""CUSTOMER-FIXUPS-2790 (docs/changes/CUSTOMER-FIXUPS-2790.md): what a manager typed about a customer can be put right, and what may not
be done by hand is refused.

The place of two customers after one of them left, who may give somebody the bills, a meter that nobody pays for any more. Then the four
corrections: the last day of a stay in a place with a meter, a wrong "it is the same customer", a wrong first day, and a card that tells
the residents' side nothing about the bills. Every name and number is invented."""
from __future__ import annotations

from types import SimpleNamespace

import pytest
from conftest import as_user
from tenants_gate_world import API, set_switch
from test_customer_doors_2780 import FIRST, at, bill, g, look, person, role, saved  # noqa: F401 (g: the world of the two doors)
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
    assert [p["sees_bills"] for p in call(w, "POST", path, {"card_id": noam}, alona)["contacts"]] == [False, False], "a contact, and no bills"
    clerk = with_permissions(w, "carmel", ["energy.view", "tenants.view", "tenants.manage"], ["energy.bills"])
    assert [p["sees_bills"] for p in call(w, "POST", path, {"card_id": dana, "sees_bills": True}, clerk)["contacts"]] == [True, False]
    assert [p["sees_bills"] for p in call(w, "POST", path, {"card_id": dana, "sees_bills": False}, alona)["contacts"]] == [False, False], "taking it away asks for nothing more"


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
