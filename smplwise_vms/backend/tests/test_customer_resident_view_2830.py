"""CUSTOMER-RESIDENT-VIEW-2830 (docs/changes/CUSTOMER-RESIDENT-VIEW-2830.md): what the residents' app shows a customer's people, after 2.81.

First the list itself: the tests of the hour of a turnover and of the corrections run here again with each answer of the app compared with the
office's (`Compared` of test_customer_resident_view_2810), and one person is taken through every state there is, one after the other. Then the
buildings: whoever keeps the bills of some of them is told nothing of a customer who has something outside them. Last, looking changes nothing,
neither in the database nor in what the app says is new. Every name and number is invented."""
from __future__ import annotations

import json
from decimal import Decimal

import pytest
import test_customer_resident_view_2810 as first
from conftest import as_user
from resident_bills_world import DANA, ELI, NOV, OCT, PARTNER, PHONE_A, PHONE_NEW, PHONE_PARTNER
from tenants_gate_world import API
from test_customer_resident_view_2810 import Compared, one, person, signed, view
from test_resident_bills_2790 import (  # noqa: F401 - over the `w` of this file, so that each of their reads is compared
    test_a_bill_corrected_before_it_was_paid_is_a_bill_to_pay,
    test_a_bill_is_of_the_unit_he_held_on_its_days_wherever_the_meter_stands_today,
    test_a_correction_of_a_correction_still_knows_of_the_payment,
    test_a_declined_report_is_not_the_means_of_a_later_payment,
    test_a_month_without_readings_is_not_zero,
    test_a_payment_of_another_customer_is_not_told,
    test_a_report_never_marks_a_bill_paid_and_the_receipt_waits_for_the_management,
    test_the_receipt_says_how_he_paid_when_the_office_confirmed_it_as_he_said,
)
from test_resident_bills_new_number_2800 import renew, say
from test_resident_bills_turnover_hour_2810 import (  # noqa: F401 - the same
    test_a_bill_of_a_whole_day_that_two_shared_is_nobodys_to_see,
    test_a_bill_with_the_whole_day_opens_to_neither,
    test_a_minute_inside_a_quarter_of_an_hour_is_split_once,
    test_a_move_inside_a_day_keeps_the_last_bill,
    test_a_turnover_by_whole_days_has_no_hour,
    test_a_turnover_that_was_taken_back_leaves_nothing,
    test_on_the_day_itself,
    test_the_first_days_that_wait_for_a_bill_say_the_hour,
    test_the_hour_is_told_on_the_bill_and_on_the_month,
    test_the_hours_of_an_empty_home_are_nobodys,
    test_two_turnovers_on_one_day,
    test_water_by_the_hour,
    test_who_comes_back_later_sees_both_stays_once,
    test_who_comes_back_on_the_same_day,
)
from test_resident_bills_turnover_hour_2810 import w as hours

noa, KEEPS = first.noa, first.KEEPS


@pytest.fixture()
def w(hours, request):  # noqa: F811
    """The world of the turnover tests: whoever left goes on seeing the bills of his stay for 30 days."""
    hours.g.get = Compared(hours)
    yield hours
    if request.function.__module__ != __name__:
        assert hours.g.get.times or not hours.phones, "somebody was signed in, and no answer was compared"


# ---------------------------------------------------------------- the same list, in every state

def test_one_person_through_every_state(w, noa, monkeypatch):
    """After each step the app is read, bills and consumption, and the office's answer has to be the same (`Compared`); here it is also said what it is."""
    w.after_leaving(0)
    w.turn_water_on(monkeypatch)
    w.sign_in(DANA, PHONE_A)
    seen = []

    def state(name: str, count: int, *why: str, card: str = DANA) -> None:
        before = w.g.get.times
        for path in ("/api/bills", "/api/bills/usage"):
            r = w.g.get(w.phones[card], path)
            assert r.status_code in (200, 404), f"{name}: {r.status_code}"
        assert w.g.get.times == before + 2, name
        got = person(w, card)
        assert (got["bills"]["count"], tuple(got["why"])) == (count, why), name
        seen.append(name)

    state("nothing was issued", 0, "no_bills")
    draft = w.bill(DANA, OCT, issue=False)
    state("a draft", 0, "no_bills")
    october = w.issue(draft)
    state("issued", 1)
    november = w.bill(DANA, NOV)
    state("two bills", 2)
    w.water_bill(DANA, NOV)
    state("water too", 3)
    assert w.report(DANA, october["id"]).status_code == 200
    state("he said that he paid", 3)
    w.paid(october)
    state("paid", 3)
    w.correct(october)
    state("corrected after it was paid", 3)
    w.correct(november)
    state("corrected before it was paid", 3)
    w.mark(DANA, DANA, False)
    state("not marked", 0, "not_marked")
    w.mark(DANA, DANA)
    state("marked again", 3)
    renew(w, noa)
    w.sign_in(DANA, PHONE_NEW)
    state("a new number", 2, "new_number")
    say(w, "confirm")
    state("the number is his", 3)
    say(w, "withdraw")
    state("the word was taken back", 2, "new_number")
    say(w, "confirm")
    w.sql("UPDATE tenant_cards SET lives_until = '2026-11-30' WHERE id = ?", w.g.cards[DANA]["id"])
    state("he left", 0, "left")
    w.after_leaving(30)
    state("the days after leaving", 3)
    w.mark(DANA, PARTNER)
    w.sign_in(PARTNER, PHONE_PARTNER)
    state("the one who lives with him", 3, card=PARTNER)
    assert len(set(seen)) == 17


@pytest.mark.parametrize("to_pay", [False, True])
def test_a_corrected_bill_by_each_choice_of_the_setting(w, to_pay):
    """BILL-CORRECTION-PAID-2810: it says only the difference, or is a bill to pay with the sentence beside it; before it is paid and after it."""
    w.sign_in(DANA, PHONE_A)
    first_bill = w.bill(DANA, NOV)
    w.sql("UPDATE energy_bills SET total = ? WHERE id = ?", str(Decimal(first_bill["total"]) + 9), first_bill["id"])  # it was of another sum
    w.paid(first_bill)
    w.api("PUT", "/energy/billing-settings", {"paid_correction_to_pay": to_pay})
    new = w.correct(first_bill)

    def told() -> dict:
        assert w.g.get(w.phones[DANA], "/api/bills").status_code == 200, "compared with the office's (`Compared`)"
        [bill] = one(w)["bills"]["items"]
        assert bill == w.get(DANA)["items"][0]
        return bill

    before = told()
    assert before["corrected"]["difference"] == "-9.00"
    assert (before["state"], before["corrected"]["settles"] is not None) == (("to_pay", True) if to_pay else ("corrected_after_payment", False))
    if to_pay:
        w.paid(new)
        after = told()
        assert (after["state"], after["corrected"]) == ("paid", before["corrected"])


def test_the_answers_are_the_same_to_the_byte(w):
    """Not only the same bills: every field of each one, the days without a bill, what is new and the months."""
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    got = one(w)
    assert json.dumps(got["bills"], sort_keys=True) == json.dumps(w.get(DANA), sort_keys=True)
    assert json.dumps(got["usage"], sort_keys=True) == json.dumps(w.get(DANA, "/usage")["items"], sort_keys=True)


# ---------------------------------------------------------------- one building of two

def keeper(w, name: str, building: str) -> dict[str, str]:
    """The role "customer management", for one building."""
    return w.g.bind(name, "customers_manager", "building", w.g.ids[building])


def also_in_b(w) -> None:
    """The customer of דנה has a place in the other building too, and it is known where the meter of the bills stands."""
    w.stand("m1", w.g.ids["a5"])
    w.holds(DANA, w.g.ids["b1"], "2026-10-01")


def test_whoever_keeps_the_building_sees_what_the_app_shows(w):
    w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    hers = keeper(w, "rona", "building")
    assert {**view(w), "people": 0} == {**view(w, headers=hers), "people": 0} and person(w, headers=hers)["bills"]["count"] == 1
    assert one(w, headers=hers) == one(w)


def test_whoever_keeps_another_building_finds_no_such_customer(w):
    w.bill(DANA, OCT)
    other = keeper(w, "tamir", "building_b")
    assert view(w, headers=other, expect=404)["code"] == one(w, headers=other, expect=404)["code"] == "not_found"


@pytest.mark.parametrize("name, building", [("rona", "building"), ("tamir", "building_b")])
def test_of_a_customer_of_two_buildings_a_keeper_of_one_is_told_nothing(w, name, building):
    """A part of the list would be said as if it were what the app shows, and the number of bills would tell of the other building."""
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    also_in_b(w)
    who = keeper(w, name, building)
    got = view(w, headers=who)
    assert got == {"customer_id": w.customers[DANA]["id"], "kinds": [], "without": ["electricity"], "app_on": True, "issued": 0, "people": [], "elsewhere": True, "hidden": []}
    r = w.g.c.get(f"{API}/customers/{w.customers[DANA]['id']}/resident-view/{w.g.cards[DANA]['id']}", headers=who)
    assert r.status_code == 404 and not [x for x in ("2026-10-01", "2026-11-30", DANA) if x in r.text]
    assert view(w)["issued"] == 2, "whoever keeps all of them sees it"
    w.g.bind(name, "customers_manager", "building", w.g.ids["building_b" if building == "building" else "building"])
    assert view(w, headers=who)["issued"] == 2, "nor is there a third part"


def test_a_meter_that_nobody_can_place_may_be_of_the_other_building(w):
    w.bill(DANA, OCT)
    also_in_b(w)
    who = keeper(w, "rona", "building")
    keeper(w, "rona", "building_b")
    assert view(w, headers=who)["issued"] == 1
    w.stand("m1", None)
    assert (view(w, headers=who)["kinds"], view(w)["issued"]) == ([], 1)


def test_a_block_on_a_building_closes_a_customer_who_is_there_too(w):
    w.bill(DANA, OCT)
    also_in_b(w)
    who = w.g.bind("rona", "customers_manager")
    assert view(w, headers=who)["issued"] == 1
    r = w.g.c.post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": "dev-rona", "role_id": "customers_manager", "scope_type": "building",
                                                  "scope_id": w.g.ids["building_b"], "effect": "deny"})
    assert r.status_code == 201, r.text
    assert (view(w, headers=who)["kinds"], view(w, headers=who)["people"]) == ([], [])


def test_consumption_of_the_other_building_is_not_told_either(w):
    """All the bills are his to see, and the meters of one building alone."""
    w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    who = signed(w, "vered", ["tenants.view"], KEEPS)
    keeper(w, "vered", "building")
    assert one(w, headers=who)["usage_kinds"] == ["electricity"]
    also_in_b(w)
    got = one(w, headers=who)
    assert (got["kinds"], got["usage_kinds"], got["usage"]) == (["electricity"], [], []) and got["bills"]["items"]


# ---------------------------------------------------------------- what is not here is said

def test_a_kind_that_is_not_his_is_named(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    w.bill(DANA, NOV)
    w.water_bill(DANA, NOV)
    assert view(w)["without"] == one(w)["without"] == []
    who = signed(w, "vered", ["tenants.view"], ["energy.bills"])
    for got in (view(w, headers=who), one(w, headers=who)):
        assert (got["kinds"], got["without"]) == (["electricity"], ["water"])


def test_bills_that_he_sees_through_another_customer_are_named_to_whoever_reads_them(w):
    w.bill(DANA, OCT)
    w.bill(ELI, OCT)
    w.also_on_card(DANA, w.g.ids["a9"], "2026-10-01")
    assert one(w)["other_customer"] is False
    w.mark(ELI, DANA)
    w.sign_in(DANA, PHONE_A)
    assert len(w.get(DANA)["items"]) == 2 and len(one(w)["bills"]["items"]) == 1
    assert one(w)["other_customer"] is True and one(w, DANA, ELI)["other_customer"] is True


# ---------------------------------------------------------------- it is a reading

def everything(w) -> dict[str, list]:
    tables = [r["name"] for r in w.g.rows("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")]
    out = {t: [dict(r) for r in w.g.rows(f'SELECT * FROM "{t}"')] for t in tables}
    for user in out["users"]:
        user.pop("last_seen_at")  # of the worker who asks, once a minute whatever he opens (auth.py): on a loaded computer a minute passes here
    return out


def test_looking_changes_nothing_anywhere(w):
    """Not one row of any table: he did not open a bill, what is new in his app is still new, and nothing is said in his name."""
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    view(w)
    told, before = w.get(DANA), everything(w)
    assert len(before) > 100 and told["latest"]["electricity"]
    for _ in range(2):
        view(w)
        one(w)
        one(w, PARTNER)
    after = everything(w)
    assert {t for t in before if before[t] != after[t]} == set()
    assert w.get(DANA) == told


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_nothing_can_be_done_there(w, method):
    for path in ("", f"/{w.g.cards[DANA]['id']}"):
        r = w.g.c.request(method, f"{API}/customers/{w.customers[DANA]['id']}/resident-view{path}", json={}, headers=as_user("dev"))
        assert r.status_code == 405
