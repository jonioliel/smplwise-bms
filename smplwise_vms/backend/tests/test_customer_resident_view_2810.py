"""CUSTOMER-CARD-RESIDENT-VIEW-2810 (docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md): on a customer's card, what the residents' app shows each of
his people, and why somebody sees nothing.

First, the answer is the app's own: the tests of the app itself (tests/test_resident_bills_2790.py) run here again, and every time one of them reads
the bills or the consumption of a person, the office's answer about that person has to be the same. Then each reason, who gets what of it (whoever
sees no residents, or no bills, is not sent them), and that the whole card is one request whose work does not grow with its people. World:
tests/resident_bills_world.py; every name and number is invented."""
from __future__ import annotations

import json
from collections import Counter
from contextlib import contextmanager
from typing import Any

import pytest
from conftest import as_user
from resident_bills_world import DANA, ELI, NOV, NOW, OCT, PARKING, PARTNER, PHONE_A, PHONE_NEW, PHONE_PARTNER, World, build, close
from tenants_gate_world import API, set_switch
from test_customer_doors_2780 import role
from test_page_access_2770 import _choose
from test_resident_bills_2790 import (  # noqa: F401 - the app's own tests, over the `w` of this file: each of their reads is compared with the office's
    test_a_bill_corrected_after_it_was_paid_is_not_a_bill_to_pay,
    test_a_bill_of_two_units_of_his_names_both,
    test_a_contract_that_was_renewed_is_not_leaving,
    test_a_draft_and_a_cancelled_bill_do_not_exist,
    test_a_mark_with_a_last_day_opens_nothing_after_it,
    test_a_new_installation_shows_no_bill_to_a_resident,
    test_a_new_number_on_the_card_is_not_marked_until_the_bills_keeper_marks_it,
    test_a_person_who_is_not_marked_has_no_bills,
    test_a_unit_that_is_not_his_any_more_opens_nothing_of_the_days_after,
    test_a_unit_that_was_merged_is_the_unit_it_became,
    test_after_leaving_the_bills_of_the_stay_are_there_for_the_days_the_office_allows,
    test_an_account_that_moved_to_him_brings_nothing_from_before,
    test_beside_a_second_unit_a_bill_is_told_only_when_its_meter_says_its_unit,
    test_beside_a_second_unit_consumption_is_of_a_meter_that_says_its_unit,
    test_consumption_by_month_from_the_entry,
    test_consumption_ends_with_the_exit,
    test_on_a_whole_floor_a_bill_is_of_his_own_unit_there,
    test_only_a_bill_whose_whole_period_is_inside_the_stay,
    test_the_days_before_a_new_number_stay_closed_until_somebody_says_it_is_the_same_person,
    test_the_days_without_a_bill_name_their_unit,
    test_the_exit_written_on_the_card_ends_the_stay_too,
    test_the_first_days_that_are_on_no_bill_yet_are_told_until_they_are_billed,
    test_the_mark_opens_only_the_days_and_the_place_the_person_shared_with_the_customer,
    test_two_people_of_one_customer_in_two_homes_see_each_only_his_own,
    test_water_bills_stand_beside_the_electricity_bills,
    test_water_consumption_by_month,
    test_whoever_left_one_home_and_lives_in_another_keeps_the_one_he_lives_in,
)
from test_resident_bills_new_number_2800 import renew, say

from smplwise.db import Database
from smplwise.rbac import ROLES
from smplwise.wire import customer_resident_view as VW

NONE = {"count": 0, "first": None, "last": None}
OCTOBER, NOVEMBER = {"count": 1, "first": OCT[0], "last": OCT[1]}, {"count": 1, "first": NOV[0], "last": NOV[1]}
BOTH = {"count": 2, "first": OCT[0], "last": NOV[1]}
KEEPS = ["energy.bills", "water.bills"]


# ---------------------------------------------------------------- the two questions

def view(w: World, customer: str = DANA, headers=None, expect: int = 200) -> Any:
    got = w.api("GET", f"/customers/{w.customers[customer]['id']}/resident-view", None, expect, headers)
    if expect == 200:
        assert VW.CustomerResidentView.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    return got


def person(w: World, card: str = DANA, customer: str = DANA, headers=None) -> dict:
    return next(p for p in view(w, customer, headers)["people"] if p["card_id"] == w.g.cards[card]["id"])


def one(w: World, card: str = DANA, customer: str = DANA, headers=None, expect: int = 200) -> Any:
    got = w.api("GET", f"/customers/{w.customers[customer]['id']}/resident-view/{w.g.cards[card]['id']}", None, expect, headers)
    if expect == 200:
        assert VW.ResidentViewOne.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    return got


class Compared:
    """Stands in front of the app: the answer about bills, or consumption, that a resident gets is asked of the office too."""

    def __init__(self, w: World):
        self.w, self.app, self.times = w, w.g.get, 0

    def __call__(self, paired, path: str, session: str | None = None):
        r = self.app(paired, path, session)
        name = next((n for n, p in self.w.phones.items() if p is paired), None)
        if name and path in ("/api/bills", "/api/bills/usage") and r.status_code in (200, 404):
            self.times += 1
            self.same(name, path, r.json() if r.status_code == 200 else None)
        return r

    def office(self, card: str) -> list[dict]:
        """What the office is told of this person, at each customer whose card he is on."""
        card_id, out = self.w.g.cards[card]["id"], []
        for c in self.w.customers.values():
            r = self.w.g.c.get(f"{API}/customers/{c['id']}/resident-view/{card_id}")
            assert r.status_code in (200, 404), r.text
            if r.status_code == 200:
                row = next(p for p in self.w.g.c.get(f"{API}/customers/{c['id']}/resident-view").json()["people"] if p["card_id"] == card_id)
                got = r.json()["bills"]
                assert row["bills"]["count"] == len(got["items"] if got else []), "the card and what it opens say the same"
                assert (row["since"], row["until"]) == ((got["since"], got["until"]) if got else (None, None))
                out.append(r.json())
        return out

    def same(self, card: str, path: str, app: dict | None) -> None:
        told = self.office(card)
        if path == "/api/bills/usage":
            here = [json.dumps(u, sort_keys=True) for one_ in told for u in one_["usage"]]
            assert sorted(here) == sorted(json.dumps(u, sort_keys=True) for u in (app or {"items": []})["items"])
            return
        bills = [x["bills"] for x in told if x["bills"]]
        if app is None or len(bills) < 2:
            assert bills == ([app] if app else [])
            return
        assert sorted(b["id"] for x in bills for b in x["items"]) == sorted(b["id"] for b in app["items"])
        assert min(x["since"] for x in bills) == app["since"]


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.g.get = Compared(world)
    yield world
    close()


@pytest.fixture()
def noa(w):
    """Manages the residents and keeps no bills: she writes the numbers here."""
    return w.g.bind("noa", "tenants_manager")


def test_the_tests_of_the_app_are_compared(w):
    w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.get(DANA)
    w.get(DANA, "/usage")
    assert w.g.get.times == 2
    assert one(w)["bills"]["items"][0]["total"] and one(w)["usage"][0]["months"]


# ---------------------------------------------------------------- what he sees, or why not

def test_whoever_sees_his_bills_has_nothing_in_the_way(w):
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    got = view(w)
    assert (got["customer_id"], got["kinds"], got["app_on"], got["issued"], got["elsewhere"], got["hidden"]) == (w.customers[DANA]["id"], ["electricity"], True, 2, False, [])
    assert [p["card_id"] for p in got["people"]] == [w.g.cards[DANA]["id"], w.g.cards[PARTNER]["id"]], "in the order of the card"
    assert got["people"][0] == {"card_id": w.g.cards[DANA]["id"], "app": True, "starts_on": None, "since": "2026-10-01", "until": None, "bills": BOTH, "with_mark": None, "waiting": NONE,
                                "opens_on": None, "why": [], "new_number": None}


def test_without_the_app_the_bills_wait_for_him(w):
    w.bill(DANA, OCT)
    got = person(w)
    assert (got["app"], got["why"], got["bills"]) == (False, ["no_app"], OCTOBER)


def test_a_phone_that_was_signed_out_is_no_app(w):
    w.bill(DANA, OCT)
    p = w.sign_in(DANA, PHONE_A)
    assert person(w)["app"]
    w.sql("UPDATE tenant_devices SET state = 'signed_out' WHERE id = ?", p["device_id"])
    assert person(w)["why"] == ["no_app"]


def test_a_phone_of_another_key_cannot_sign_in(w):
    """After the installation's key was replaced the phone has to be connected again; until then he sees nothing."""
    w.bill(DANA, OCT)
    p = w.sign_in(DANA, PHONE_A)
    w.sql("UPDATE tenant_devices SET key_id = 'another' WHERE id = ?", p["device_id"])
    assert w.g.get(p, "/api/bills").status_code == 401
    assert (person(w)["app"], person(w)["why"]) == (False, ["no_app"])


def test_whoever_is_not_marked_is_told_what_he_would_see(w):
    w.bill(DANA, OCT)
    got = person(w, PARTNER)
    assert (got["why"], got["bills"], got["with_mark"], got["since"]) == (["not_marked", "no_app"], NONE, OCTOBER, None)
    assert one(w, PARTNER)["bills"] is None and one(w, PARTNER)["usage"] == []
    w.sign_in(PARTNER, PHONE_PARTNER)
    assert person(w, PARTNER)["why"] == ["not_marked"]
    w.mark(DANA, PARTNER)
    assert (person(w, PARTNER)["why"], person(w, PARTNER)["bills"]) == ([], OCTOBER)


def test_a_card_without_a_number(w):
    set_switch(w.g.db, "customers.enabled", False)
    w.g.card("a5", "רון לוי", None)
    set_switch(w.g.db, "customers.enabled", True)
    w.since("רון לוי", "2026-10-01")
    w.mark(DANA, "רון לוי")
    w.bill(DANA, OCT)
    got = person(w, "רון לוי")
    assert (got["why"], got["app"], got["bills"]) == (["no_number"], False, OCTOBER), "they wait until he has a number"


def test_the_days_before_a_new_number(w, noa):
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    renew(w, noa)
    w.sign_in(DANA, PHONE_NEW)
    w.get(DANA)
    got = person(w)
    assert (got["why"], got["bills"], got["waiting"], got["opens_on"], got["since"]) == (["new_number"], NOVEMBER, OCTOBER, None, "2026-11-01")
    w.mark(DANA, DANA, False)
    assert (person(w)["why"], person(w)["with_mark"], person(w)["waiting"]) == (["not_marked", "new_number"], NOVEMBER, OCTOBER)
    w.mark(DANA, DANA)
    say(w, "confirm")
    assert (person(w)["why"], person(w)["bills"], person(w)["waiting"]) == ([], BOTH, NONE)
    say(w, "withdraw")
    assert (person(w)["why"], person(w)["waiting"]) == (["new_number"], OCTOBER)


def test_a_number_of_today_closes_everything_until_it_is_confirmed(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa, at="2026-12-10T08:00:00Z")
    w.sign_in(DANA, PHONE_NEW)
    w.g.get(w.phones[DANA], "/api/bills")
    got = person(w)
    assert (got["why"], got["bills"], got["waiting"], got["since"]) == (["new_number"], NONE, OCTOBER, None)


def test_a_new_number_that_closes_no_bill_is_not_in_the_way(w, noa):
    w.bill(DANA, NOV)
    renew(w, noa)
    w.sign_in(DANA, PHONE_NEW)
    assert (person(w)["why"], person(w)["waiting"], person(w)["bills"]) == ([], NONE, NOVEMBER)


def test_where_the_days_open_by_themselves_it_says_when(w, noa):
    w.bill(DANA, OCT)
    w.g.put_settings(values={"bills.new_number": "after_week"})
    renew(w, noa, at=None)
    got = person(w)
    assert got["opens_on"] and got["opens_on"] == got["new_number"]["opens_on"] and "new_number" in got["why"]


def test_nothing_was_issued_yet(w):
    w.bill(DANA, OCT, issue=False)
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA)["items"] == [] and w.get(DANA, "/usage")["items"]
    assert (view(w)["issued"], person(w)["why"], person(w)["bills"], person(w)["since"]) == (0, ["no_bills"], NONE, "2026-10-01")


def test_nobody_wrote_since_when_the_place_is_held(w):
    w.bill(DANA, OCT)
    w.holding(DANA, starts_on=None)
    w.sign_in(DANA, PHONE_A)
    w.g.get(w.phones[DANA], "/api/bills")
    assert (person(w)["why"], person(w)["bills"], person(w)["since"]) == (["no_days"], NONE, None)


def test_a_card_that_is_not_of_a_place_of_the_customer(w):
    w.bill(DANA, OCT)
    w.sql("UPDATE tenant_cards SET unit_id = ? WHERE id = ?", w.g.ids["a9"], w.g.cards[DANA]["id"])
    assert person(w)["why"] == ["no_app", "no_days"]


def test_a_meter_without_a_unit(w):
    """He holds two places, and nobody can say of which of them the bill is."""
    w.parking()
    w.stand("m3", None)
    w.bill(PARKING, OCT)
    w.sign_in(DANA, PHONE_A)
    got = view(w)
    assert got["people"][0]["why"] == ["no_unit"] and got["issued"] == 1
    assert [(h["bills"], h["reason"], h["meters"]) for h in got["hidden"]] == [(1, "no_place", [{"id": "m3", "name": "m3"}])]
    assert got["hidden"] == w.api("GET", "/resident-bills/hidden")["items"]


def test_every_bill_is_of_other_days(w):
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.since(DANA, "2026-12-01")
    w.sign_in(DANA, PHONE_A)
    assert w.ids(DANA) == []
    assert (person(w)["why"], person(w)["bills"], person(w)["since"]) == (["other_days"], NONE, "2026-12-01")


def of_these_days(w):
    """The gate's own clock is in 2030 in the tests: here it stands on the day of the bills, before the first days that are ahead."""
    assert w.g.app
    w.g.clock.t = NOW.timestamp()


def test_the_first_day_on_the_card_has_not_come(w):
    """RESIDENT-FIRST-DAY-2800: his phone opens nothing before it, and the office is told the day and not that he left."""
    of_these_days(w)
    w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.since(DANA, "2027-01-01")
    got = person(w)
    assert (got["why"], got["starts_on"], got["bills"], got["since"], got["app"]) == (["not_yet"], "2027-01-01", NONE, None, False)
    assert one(w)["bills"] is None
    w.since(DANA, "2026-10-01")
    assert (person(w)["why"], person(w)["starts_on"], person(w)["bills"]) == ([], None, OCTOBER)


def test_whoever_comes_later_and_is_not_marked_is_told_both(w):
    of_these_days(w)
    w.since(PARTNER, "2027-01-01")
    assert (person(w, PARTNER)["why"], person(w, PARTNER)["starts_on"]) == (["not_yet", "not_marked"], "2027-01-01")


def test_the_customer_himself_comes_later(w):
    of_these_days(w)
    w.bill(DANA, OCT)
    w.holding(DANA, starts_on="2027-01-15")
    w.sign_in(DANA, PHONE_A)
    assert w.g.get(w.phones[DANA], "/api/bills").status_code == 404
    assert (person(w)["why"], person(w)["starts_on"]) == (["not_yet"], "2027-01-15")


def test_a_second_unit_that_begins_later_takes_nothing_from_the_first(w):
    of_these_days(w)
    w.bill(DANA, OCT)
    w.parking()
    w.sql("UPDATE tenant_card_units SET lives_from = '2027-01-01'")
    w.sign_in(DANA, PHONE_A)
    assert (person(w)["why"], person(w)["starts_on"], person(w)["bills"]) == ([], None, OCTOBER)


def test_only_the_unit_that_begins_later_is_of_this_customer(w):
    """The home of the card is of somebody else; its further unit is the customer's, from a day that is ahead."""
    of_these_days(w)
    w.parking()
    w.holding(DANA, unit_id=w.g.ids["a9"])
    w.sql("UPDATE tenant_card_units SET lives_from = '2027-01-01'")
    w.sign_in(DANA, PHONE_A)
    assert (person(w)["why"], person(w)["starts_on"]) == (["not_yet"], "2027-01-01")


def test_whoever_left(w):
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    w.sql("UPDATE tenant_cards SET lives_until = '2026-11-30' WHERE id = ?", w.g.cards[DANA]["id"])
    w.g.get(w.phones[DANA], "/api/bills")
    assert (person(w)["why"], person(w)["bills"], person(w)["until"]) == (["left"], NONE, None)
    w.after_leaving(30)
    assert w.get(DANA)["until"] == "2026-11-30"
    assert (person(w)["why"], person(w)["bills"], person(w)["until"]) == ([], BOTH, "2026-11-30")


def test_whoever_left_and_was_never_marked_only_left(w):
    w.bill(DANA, OCT)
    w.sql("UPDATE tenant_cards SET lives_until = '2026-11-30' WHERE id = ?", w.g.cards[PARTNER]["id"])
    assert (person(w, PARTNER)["why"], person(w, PARTNER)["with_mark"]) == (["left"], None)


def test_a_card_that_was_removed_says_he_left(w):
    w.bill(DANA, OCT)
    card = w.g.card_now(DANA)
    w.api("DELETE", f"/tenants/cards/{card['id']}?revision={card['revision']}")
    got = person(w)
    assert (got["why"], got["bills"], got["with_mark"], got["app"], got["new_number"]) == (["left"], NONE, None, False, None)
    assert one(w)["bills"] is None


def test_while_the_residents_app_is_closed_nobody_sees_anything(w):
    w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    set_switch(w.g.db, "tenants.gate.enabled", False)
    got = view(w)
    assert got["app_on"] is False and got["people"][0]["bills"] == OCTOBER


def test_a_customer_without_bills_of_his_own(w):
    """Nobody opened an account for him yet: nothing of the bills is there, and it is not the fault of any of his people."""
    set_switch(w.g.db, "customers.enabled", False)
    w.g.card("a9", "רון לוי", "050-000-0108")
    set_switch(w.g.db, "customers.enabled", True)
    made = w.api("POST", "/customers", {"name": "רון לוי", "contacts": [w.g.cards["רון לוי"]["id"]]}, 201)
    w.customers["רון לוי"] = made
    got = view(w, "רון לוי")
    assert (got["issued"], got["people"][0]["why"], got["people"][0]["with_mark"]) == (0, ["not_marked", "no_app", "no_bills"], NONE)


# ---------------------------------------------------------------- who gets it

def signed(w: World, name: str, permissions: list[str], sensitive: list[str], scope: tuple[str, str] = ("installation", "*")) -> dict[str, str]:
    w.g.c.get(f"{API}/me", headers=as_user(name))
    if permissions or sensitive:
        role(w.g, name, permissions, sensitive, scope)
    return as_user(name)


@pytest.fixture()
def told(w, noa, monkeypatch):
    """A new number that waits, a bill of each kind, and somebody who is not marked: something of everything."""
    w.turn_water_on(monkeypatch)
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.water_bill(DANA, NOV)
    renew(w, noa)
    return w


def secrets(w: World) -> list[str]:
    """What only whoever may see the residents and the bills is sent."""
    return [DANA, PARTNER, PHONE_NEW[-4:], PHONE_A[-4:], *(w.g.cards[c]["id"] for c in (DANA, PARTNER)), "2026-10-01", "2026-11-30"]


@pytest.mark.parametrize("name, permissions, sensitive", [
    ("nobody", [], []),
    ("sees the residents", ["tenants.view"], ["tenants.phones"]),
    ("manages the residents", ["tenants.view", "tenants.manage"], ["tenants.phones"]),
    ("sees consumption", ["tenants.view", "energy.view", "water.view"], []),
    ("keeps the accounts", ["tenants.view", "energy.view", "energy.manage", "water.view", "water.manage"], []),
    ("keeps the customers without the bills", ["tenants.view"], ["customers.manage"]),
])
def test_whoever_sees_no_bills_is_sent_nothing(told, name, permissions, sensitive):
    w = told
    who = signed(w, "vered", permissions, sensitive)
    for path in ("", f"/{w.g.cards[DANA]['id']}"):
        said = []
        for customer in (w.customers[DANA]["id"], "0123456789abcdef"):
            r = w.g.c.get(f"{API}/customers/{customer}/resident-view{path}", headers=who)
            assert r.status_code == 403, name
            assert not [x for x in secrets(w) if x in r.text]
            said.append({k: v for k, v in r.json().items() if k not in ("request_id", "correlation_id")})
        assert said[0] == said[1], "nor whether he exists"


@pytest.mark.parametrize("scope", ["none", "another building"])
def test_whoever_sees_no_residents_is_sent_none_of_them(told, scope):
    w = told
    who = signed(w, "vered", [], KEEPS)
    if scope == "another building":
        r = w.g.c.post(f"{API}/access/roles", json={"name": "the residents of building b", "permissions": ["tenants.view", "tenants.manage"], "sensitive": []})
        w.g.bind("vered", r.json()["id"], "building", w.g.ids["building_b"])
    got = view(w, headers=who)
    assert (got["people"], got["elsewhere"], got["issued"]) == ([], True, 3)
    assert not [x for x in secrets(w) if x in json.dumps(got, ensure_ascii=False)]
    assert one(w, headers=who, expect=404)["code"] == "not_found"


def test_the_role_that_keeps_the_customers(told):
    """It sees all of it but the telephone and who wrote it: those stay with whoever manages the residents."""
    w = told
    who = w.g.bind("rona", "customers_manager")
    hers, chief = view(w, headers=who), view(w)
    assert hers["people"][0]["why"] == ["no_app", "new_number"] and hers["people"][0]["waiting"]["count"] == 1
    assert [{**p, "new_number": None} for p in chief["people"]] == hers["people"] and {**chief, "people": 0} == {**hers, "people": 0}
    text = json.dumps(hers, ensure_ascii=False)
    assert not [x for x in ("noa", PHONE_NEW[-2:] + '"', PHONE_A[-4:], "number_before", "changed_by") if x in text]
    assert one(w, headers=who) == one(w)


def test_the_new_number_in_full_is_the_answer_of_its_own_route(told):
    w = told
    card = w.g.cards[DANA]["id"]
    who = signed(w, "vered", ["tenants.view", "tenants.manage"], KEEPS)
    for headers in (None, who):
        full = person(w, headers=headers)["new_number"]
        assert full == w.api("GET", f"/resident-bills/new-number/{card}", None, 200, headers) and full["state"] == "waiting"
    assert person(w, PARTNER)["new_number"] is None, "no number was replaced there"
    half = signed(w, "hila", ["tenants.view", "tenants.manage"], ["energy.bills"])
    got = person(w, headers=half)
    assert got["new_number"] == w.api("GET", f"/resident-bills/new-number/{card}", None, 200, half) and got["new_number"]["may_confirm"] is False


def test_the_new_number_belongs_to_the_page_of_the_residents(told):
    """Whoever is let into the bills and not into the residents' page asks nothing of a number there, and is not sent it here."""
    w = told
    who = signed(w, "vered", ["tenants.view", "tenants.manage", "energy.view"], KEEPS)
    _choose(w.g.settings, "user", "dev-vered", mode="except", closed=["#/tenants/residents"])
    w.api("GET", f"/resident-bills/new-number/{w.g.cards[DANA]['id']}", None, 403, who)
    got = person(w, headers=who)
    assert got["new_number"] is None and got["why"] == ["no_app", "new_number"]


def test_a_kind_of_bills_that_is_not_his_is_not_there(told):
    w = told
    w.sign_in(DANA, PHONE_NEW)
    for permission, kinds, issued, mine in (("energy.bills", ["electricity"], 2, NOVEMBER), ("water.bills", ["water"], 1, NOVEMBER)):
        who = signed(w, permission.replace(".", "-"), ["tenants.view", "energy.view", "water.view"], [permission])
        got = view(w, headers=who)
        assert (got["kinds"], got["issued"], got["people"][0]["bills"]) == (kinds, issued, mine)
        opened = one(w, headers=who)
        assert {b["kind"] for b in opened["bills"]["items"]} == {u["kind"] for u in opened["usage"]} == set(kinds)
        assert opened["bills"]["latest"]["water" if kinds == ["electricity"] else "electricity"] is None
        assert person(w, headers=who)["why"] == (["new_number"] if kinds == ["electricity"] else []), "nor what a new number closes of the other kind"


def test_consumption_is_for_whoever_sees_it_on_the_card(told):
    """The bills do not bring it: on the card of today, too, it is of those who see the meters."""
    w = told
    got = one(w, headers=signed(w, "vered", ["tenants.view"], KEEPS))
    assert (got["kinds"], got["usage_kinds"], got["usage"]) == (["electricity", "water"], [], []) and got["bills"]["items"]
    got = one(w, headers=signed(w, "hila", ["tenants.view", "energy.view"], KEEPS))
    assert got["usage_kinds"] == ["electricity"] and {u["kind"] for u in got["usage"]} == {"electricity"}
    assert one(w)["usage_kinds"] == ["electricity", "water"]


def test_closed_pages_of_the_bills_close_it(told):
    w = told
    pages = [f"#/infra/{u}/{p}" for u in ("electricity", "water") for p in ("accounts", "bills", "customers")]
    who = signed(w, "vered", ["tenants.view", "tenants.manage", "energy.view", "water.view"], KEEPS)
    _choose(w.g.settings, "user", "dev-vered", mode="except", closed=pages[:3])
    assert view(w, headers=who)["kinds"] == ["water"]
    _choose(w.g.settings, "user", "dev-vered", mode="except", closed=pages)
    assert view(w, headers=who, expect=403)["code"] == "page_closed"


def test_of_the_built_in_roles_only_these_get_it(told):
    """The administrator of a site sees the bills and no residents: the figures of the customer, and none of his people."""
    w = told
    got = {name: w.g.c.get(f"{API}/customers/{w.customers[DANA]['id']}/resident-view", headers=w.g.bind(f"user-{name}", name)) for name in ROLES}
    assert {r.status_code for r in got.values()} == {200, 403}
    assert {name for name, r in got.items() if r.status_code == 200} == {"system_admin", "customers_manager", "site_admin"}
    assert {name for name, r in got.items() if r.json().get("people")} == {"system_admin", "customers_manager"}
    for name, r in got.items():
        assert r.json().get("people") or not [x for x in secrets(w) if x in r.text], name


def test_one_person_is_a_person_of_this_customer(w):
    w.bill(DANA, OCT)
    assert one(w, ELI, DANA, expect=404)["code"] == one(w, DANA, ELI, expect=404)["code"] == "not_found"


def test_while_residents_see_no_bills_there_is_nothing_to_ask(w):
    w.bill(DANA, OCT)
    w.switch(False)
    view(w, expect=404)
    one(w, expect=404)
    w.switch(True)
    set_switch(w.g.db, "customers.enabled", False)
    view(w, expect=404)
    one(w, expect=404)


# ---------------------------------------------------------------- it is a reading, and one for the whole card

def test_looking_writes_nothing(told):
    """It is not the resident who opened his bills."""
    w = told

    def dump() -> list:
        return [w.g.rows(f"SELECT * FROM {t}") for t in ("audit_log", "tenant_activity", "customer_contacts", "tenant_cards", "energy_bill_events")]

    before = dump()
    view(w)
    one(w)
    assert dump() == before


def crowd(w: World, many: int) -> None:
    """`many` more people of the customer, each with a phone that is connected: half are marked, and every fourth has a new number."""
    with w.g.db.connection() as conn:
        key = conn.execute("SELECT key_id FROM tenant_devices LIMIT 1").fetchone()[0]
        cols = [r[1] for r in conn.execute("PRAGMA table_info(tenant_devices)").fetchall()]
        device = dict(conn.execute("SELECT * FROM tenant_devices LIMIT 1").fetchone())
        for n in range(many):
            changed = "2026-10-31T08:00:00Z" if n % 4 == 0 else None
            conn.execute("INSERT INTO tenant_cards(id, unit_id, name, role, phone, phone_key, lives_from, phone_changed_at, phone_changed_by, created_at, updated_at) "
                         "VALUES (?, ?, ?, 'tenant', ?, ?, '2026-10-01', ?, 'nobody', '2026-10-01T08:00:00Z', '2026-10-01T08:00:00Z')",
                         (f"crowd-{n:04d}", w.g.ids["a5"], f"אדם {n}", f"9725000{n:05d}", f"key-{n:04d}", changed))
            conn.execute("INSERT INTO customer_contacts(customer_id, card_id, sees_bills, created_at) VALUES (?, ?, ?, '2026-10-01T08:00:00Z')",
                         (w.customers[DANA]["id"], f"crowd-{n:04d}", n % 2))
            row = {**device, "id": f"d-{n:04d}", "phone_key": f"key-{n:04d}", "key_id": key}
            conn.execute(f"INSERT INTO tenant_devices({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})", [row[c] if c != "credential_hash" else f"h{n}" for c in cols])


@contextmanager
def questions(monkeypatch) -> Any:
    asked: Counter = Counter()
    real = Database.connection

    @contextmanager
    def listened(self: Database, *a: Any, **k: Any) -> Any:
        with real(self, *a, **k) as conn:
            conn.set_trace_callback(lambda s: asked.update([" ".join(s.split())[:90]]))
            try:
                yield conn
            finally:
                conn.set_trace_callback(None)

    with monkeypatch.context() as m:
        m.setattr(Database, "connection", listened)
        yield asked


def test_the_whole_card_asks_no_more_for_more_people(w, monkeypatch):
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    crowd(w, 4)
    with questions(monkeypatch) as few:
        assert len(view(w)["people"]) == 6
    w.sql("DELETE FROM customer_contacts WHERE card_id LIKE 'crowd-%'")
    w.sql("DELETE FROM tenant_devices WHERE phone_key LIKE 'key-%'")
    w.sql("DELETE FROM tenant_cards WHERE id LIKE 'crowd-%'")
    crowd(w, 60)
    with questions(monkeypatch) as many:
        got = view(w)
    assert len(got["people"]) == 62 and {tuple(p["why"]) for p in got["people"][2:]} == {("not_marked", "new_number"), (), ("not_marked",)}
    grew = {q: (few[q], n) for q, n in many.items() if n > few[q]}
    changed = sum(p["new_number"] is not None for p in got["people"])
    assert sum(n - before for before, n in grew.values()) <= 3 * changed, grew  # who replaced a number is looked up in the log
