"""RESIDENT-BILLS-PHONE-OK-2800 (docs/changes/RESIDENT-BILLS-PHONE-OK-2800.md): the bills of the days before a new number on a resident's card
are closed to that number until the office confirms it is the same resident, or - when the installation says so - until the watch week of the
number is over. Who may confirm it, who may take it back, what is logged, and what a restore and an erasure leave of it. World:
tests/resident_bills_world.py; every name and number is invented."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from resident_bills_world import DANA, ELI, NOV, OCT, PARTNER, PHONE_A, PHONE_NEW, build, close
from test_customer_doors_2780 import role
from test_customers_2780 import erase
from test_resident_bills_office_2790 import archive, restore

from smplwise.services.tenants import gate_number_watch as watch
from smplwise.wire import resident_bills as RW

NEW, OTHER = "/resident-bills/new-number", "050-000-0107"
LONG_AGO = "2026-10-31T08:00:00Z"  # the week is over; the days from 1 November are the new number's


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    yield world
    close()


@pytest.fixture()
def noa(w):
    """Manages the residents and keeps no bills: she writes the numbers here, and somebody else confirms."""
    return w.g.bind("noa", "tenants_manager")


def renew(w, by=None, phone: str = PHONE_NEW, at: str | None = LONG_AGO, name: str = DANA) -> None:
    """Another number on the card, written at `at` (None: now), and marked again "receives bills" by whoever keeps the bills."""
    card = w.g.card_now(name)
    w.api("PATCH", f"/tenants/cards/{card['id']}", {"revision": card["revision"], "phone": phone}, 200, by)
    if at:
        w.sql("UPDATE tenant_cards SET phone_changed_at = ?, phone_changed_us = NULL WHERE id = ?", at, card["id"])
    w.mark(DANA, name)


def state(w, headers=None, expect: int = 200, name: str = DANA) -> dict:
    got = w.api("GET", f"{NEW}/{w.g.cards[name]['id']}", None, expect, headers)
    if expect == 200:
        assert RW.BillsNewNumber.model_validate(got).model_dump(mode="json") == got
    return got


def say(w, verb: str, expect: int = 200, headers=None, revision: int | None = None, name: str = DANA) -> dict:
    now = w.g.card_now(name)["revision"] if revision is None else revision
    return w.api("POST", f"{NEW}/{w.g.cards[name]['id']}/{verb}", {"revision": now}, expect, headers)


def logged(w, action: str) -> list[tuple[str, str | None]]:
    return [(r["decision"], r["reason"]) for r in w.g.rows("SELECT decision, reason FROM audit_log WHERE action = ? ORDER BY rowid", f"tenants.{action}")]


# ---------------------------------------------------------------- the state

def test_a_card_whose_number_was_not_replaced_has_nothing_to_confirm(w):
    w.bill(DANA, OCT)
    got = state(w)
    assert (got["state"], got["bills"], got["changed_at"], got["number_before"]) == ("none", {"count": 0, "first": None, "last": None}, None, None)
    assert (got["may_confirm"], got["may_withdraw"], got["why_not"], got["receives_bills"]) == (False, False, None, True)
    assert say(w, "confirm", 409)["code"] == "tenants_same_person_none"
    assert say(w, "withdraw", 409)["code"] == "tenants_same_person_not_confirmed"


def test_a_card_whose_number_was_not_replaced_reads_no_bill(w, monkeypatch):
    """Most cards are such, and each of them asks when it opens."""
    from smplwise.services import resident_bills as rb

    def issued(*_a, **_k):
        raise AssertionError("the bills were read")

    monkeypatch.setattr(rb, "issued", issued)
    assert state(w)["state"] == "none"


@pytest.mark.parametrize("at, first, last, count", [(LONG_AGO, "2026-10-01", "2026-10-31", 1), ("2026-11-30T08:00:00Z", "2026-10-01", "2026-11-30", 2)])
def test_the_earlier_bills_open_when_the_office_confirms(w, noa, at, first, last, count):
    """Also long after the week, and only the issued bills of this customer are told."""
    bills = [w.bill(DANA, OCT), w.bill(DANA, NOV)]
    w.bill(ELI, OCT)
    w.bill(DANA, ("2026-12-01", "2026-12-05"), issue=False)
    renew(w, noa, at=at)
    w.sign_in(DANA, PHONE_NEW)
    assert w.ids(DANA) == [b["id"] for b in reversed(bills[count:])]
    got = state(w)
    assert (got["state"], got["rule"], got["opens_on"]) == ("waiting", "office", None)
    assert (got["number"], got["number_before"], got["changed_at"]) == (PHONE_NEW[-2:], PHONE_A[-2:], at)
    assert got["changed_by"] and got["said_at"] is None and got["said_by"] is None
    assert got["bills"] == {"count": count, "first": first, "last": last}
    assert (got["may_confirm"], got["may_withdraw"], got["why_not"]) == (True, False, None)
    said = say(w, "confirm")
    assert (said["state"], said["may_confirm"], said["may_withdraw"], said["revision"]) == ("confirmed", False, True, got["revision"] + 1)
    assert said["said_at"] and said["said_by"] and said["bills"] == got["bills"] and state(w) == said
    assert w.ids(DANA) == [b["id"] for b in reversed(bills)]
    assert w.get(DANA)["since"] == "2026-10-01"


def test_what_is_logged_says_how_many_and_no_number_and_no_amount(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa)
    say(w, "confirm")
    say(w, "withdraw")
    rows = w.g.rows("SELECT action, actor_kind, card_id, detail_json FROM tenant_activity WHERE action LIKE 'privacy.same_person%' ORDER BY id")
    assert [(r["action"], r["actor_kind"], r["card_id"], json.loads(r["detail_json"])) for r in rows] == [
        (action, "user", w.g.cards[DANA]["id"], {"bills": 1}) for action in ("privacy.same_person", "privacy.same_person_undone")]
    assert logged(w, "privacy.same_person")[-1][0] == "allowed" and logged(w, "privacy.same_person_undone")[-1][0] == "allowed"


def test_a_card_that_does_not_receive_bills_opens_nothing(w, noa):
    """The confirmation is of the number, the mark is of the bills: the office is told what there is, and that the mark is missing."""
    bill = w.bill(DANA, OCT)
    renew(w, noa)
    w.mark(DANA, DANA, False)
    w.sign_in(DANA, PHONE_NEW)
    got = say(w, "confirm")
    assert (got["state"], got["receives_bills"], got["bills"]["count"]) == ("confirmed", False, 1)
    w.get(DANA, "", 404)
    w.mark(DANA, DANA)
    assert w.ids(DANA) == [bill["id"]]


def test_a_first_number_on_a_card_is_confirmed_like_a_new_one(w, noa):
    """Nobody can tell from the card whose number it was before."""
    w.bill(DANA, OCT)
    w.g.card("a5", "רון לוי", None)
    w.since("רון לוי", "2026-10-01")
    renew(w, noa, OTHER, name="רון לוי")
    got = state(w, name="רון לוי")
    assert (got["state"], got["number_before"], got["number"], got["bills"]["count"]) == ("waiting", "", OTHER[-2:], 1)
    assert say(w, "confirm", name="רון לוי")["state"] == "confirmed"


def test_a_number_that_was_taken_off_and_written_again_waits_too(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa, None)
    assert state(w)["state"] == "none", "nobody can sign in without a number"
    renew(w, noa, PHONE_A)
    got = state(w)
    assert (got["state"], got["number_before"], got["bills"]["count"]) == ("waiting", PHONE_A[-2:], 1)


def test_the_log_may_not_have_the_number_before_any_more(w, noa):
    renew(w, noa)
    w.sql("INSERT INTO tenant_activity_retention(opened_at) VALUES ('2026-12-01T00:00:00Z')")  # what the retention pass does
    w.sql("DELETE FROM tenant_activity WHERE action = 'card.updated'")
    w.sql("DELETE FROM tenant_activity_retention")
    assert state(w)["number_before"] is None


# ---------------------------------------------------------------- who

def test_whoever_wrote_the_number_does_not_confirm_it(w):
    w.bill(DANA, OCT)
    renew(w)
    got = state(w)
    assert (got["state"], got["may_confirm"], got["why_not"]) == ("waiting", False, "wrote_the_number")
    assert say(w, "confirm", 409)["code"] == "tenants_same_person_changer"
    assert state(w) == got and logged(w, "privacy.same_person") == [("denied", "wrote_the_number")], "the refusal is on record"
    dor = w.g.bind("dor", "system_admin")
    assert state(w, dor)["may_confirm"] is True and say(w, "confirm", headers=dor)["state"] == "confirmed"
    assert state(w)["may_withdraw"] is True, "closing is open to whoever wrote it"
    assert say(w, "withdraw")["state"] == "withdrawn"


@pytest.mark.parametrize("writer", ["", "user", "system", "somebody"])
def test_nobody_confirms_a_number_when_it_is_not_known_who_wrote_it(w, noa, writer):
    """What stands there may be no user of this installation."""
    renew(w, noa)
    w.sql("UPDATE tenant_cards SET phone_changed_by = ? WHERE id = ?", writer, w.g.cards[DANA]["id"])
    got = state(w)
    assert (got["may_confirm"], got["why_not"], got["changed_by"]) == (False, "writer_unknown", None)
    assert say(w, "confirm", 409)["code"] == "tenants_same_person_changer"
    assert logged(w, "privacy.same_person") == [("denied", "writer_unknown")]


def test_it_takes_both_the_residents_and_the_bills(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa)
    role(w.g, "bills", ["energy.view"], ["energy.bills"])
    role(w.g, "reader", ["tenants.view", "energy.view"], ["energy.bills"])
    from conftest import as_user

    for user, expect in (("noa", 403), ("bills", 404), ("reader", 403)):
        state(w, as_user(user), expect)
        for verb in ("confirm", "withdraw"):
            say(w, verb, expect, as_user(user))
    assert state(w)["state"] == "waiting"


def test_the_digits_are_for_who_may_see_the_numbers_of_the_residents(w, noa):
    """RESTORE-KEEPS-REMOVED-2810: the answer asks for the permission of the numbers, like every other screen of the residents."""
    from conftest import as_user

    w.bill(DANA, OCT)
    renew(w, noa)
    for user, sensitive, digits in (("without", [], (None, None)), ("with", ["tenants.phones"], (PHONE_NEW[-2:], PHONE_A[-2:]))):
        role(w.g, user, ["tenants.view", "tenants.manage", "energy.view"], ["energy.bills", *sensitive])
        for got in (state(w, as_user(user)), say(w, "confirm", headers=as_user(user)), say(w, "withdraw", headers=as_user(user))):
            assert (got["number"], got["number_before"]) == digits and got["changed_at"] and got["bills"]["count"] == 1


def test_a_manager_of_another_building_gets_what_a_card_that_is_not_there_gets(w, noa):
    from conftest import as_user

    renew(w, noa)
    role(w.g, "far", ["energy.view"], ["energy.bills"])
    w.g.bind("far", "tenants_manager", "building", w.g.ids["building_b"])
    far = as_user("far")

    def said(answer: dict) -> dict:
        return {k: v for k, v in answer.items() if k != "correlation_id"}

    assert said(state(w, far, 404)) == said(w.api("GET", f"{NEW}/{'0' * 16}", None, 404, far))
    for verb in ("confirm", "withdraw"):
        assert said(say(w, verb, 404, far)) == said(w.api("POST", f"{NEW}/{'0' * 16}/{verb}", {"revision": 1}, 404, far))


def test_who_keeps_only_the_electricity_does_not_open_the_water(w, noa, monkeypatch):
    from conftest import as_user

    w.turn_water_on(monkeypatch)
    w.bill(DANA, OCT)
    w.water_bill(DANA, OCT)
    renew(w, noa)
    role(w.g, "half", ["tenants.view", "tenants.manage", "energy.view"], ["energy.bills"])
    half = as_user("half")
    got = state(w, half)
    assert (got["bills"]["count"], got["may_confirm"], got["why_not"]) == (1, False, None), "he is told of what he keeps"
    say(w, "confirm", 403, half)
    assert state(w)["bills"]["count"] == 2 and say(w, "confirm")["state"] == "confirmed"
    say(w, "withdraw", 403, half)


def test_while_the_bills_are_off_there_is_no_such_thing(w, noa):
    renew(w, noa)
    w.switch(False)
    for verb in (None, "confirm", "withdraw"):
        assert (state(w, expect=404) if verb is None else say(w, verb, 404))["code"] == "not_found"


# ---------------------------------------------------------------- again, and back

def test_two_managers_at_once_one_of_them_reads_again(w, noa):
    renew(w, noa)
    seen, dor = w.g.card_now(DANA)["revision"], w.g.bind("dor", "system_admin")
    say(w, "confirm", revision=seen)
    assert say(w, "confirm", 409, dor, seen)["code"] == "tenants_card_moved"
    assert say(w, "withdraw", 409, dor, seen)["code"] == "tenants_card_moved"
    assert say(w, "confirm", 409, dor)["code"] == "tenants_same_person_none", "it is said already"


def test_the_next_number_begins_again(w, noa):
    bill, later = w.bill(DANA, OCT), w.bill(DANA, NOV)
    renew(w, noa)
    say(w, "confirm")
    renew(w, noa, OTHER)
    got = state(w)
    assert (got["state"], got["said_at"], got["said_by"], got["number_before"]) == ("waiting", None, None, PHONE_NEW[-2:])
    w.sign_in(DANA, OTHER)
    assert w.ids(DANA) == [later["id"]]
    say(w, "confirm")
    assert w.ids(DANA) == [later["id"], bill["id"]]


@pytest.mark.parametrize("rule", ["office", "after_week"])
def test_a_confirmation_that_was_taken_back_closes_the_days_under_both_settings(w, noa, rule):
    bill, later = w.bill(DANA, OCT), w.bill(DANA, NOV)
    w.g.put_settings(values={"bills.new_number": rule})
    renew(w, noa)
    w.sign_in(DANA, PHONE_NEW)
    say(w, "confirm")
    assert w.ids(DANA) == [later["id"], bill["id"]]
    got = say(w, "withdraw")
    assert (got["state"], got["opens_on"], got["said_at"], got["bills"]["count"]) == ("withdrawn", None, None, 1) and got["said_by"]
    assert (got["may_confirm"], got["may_withdraw"]) == (True, False)
    assert w.ids(DANA) == [later["id"]]
    w.get(DANA, f"/electricity/{bill['id']}", 404)
    assert say(w, "withdraw", 409)["code"] == "tenants_same_person_not_confirmed"
    assert say(w, "confirm")["state"] == "confirmed" and w.ids(DANA) == [later["id"], bill["id"]]


# ---------------------------------------------------------------- the setting

def on_the_card(w, headers=None) -> tuple[int, str | None]:
    """The same word on the card itself, which any other manager of the residents says in the watch week."""
    card = w.g.card_now(DANA)
    r = w.g.c.post(f"/api/v1/tenants/cards/{card['id']}/same-person", json={"revision": card["revision"]}, headers=headers or {})
    return r.status_code, r.json().get("code")


def test_after_it_was_taken_back_only_who_keeps_the_bills_confirms_it_on_the_card_too(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa, at=None)
    gil = w.g.bind("gil", "tenants_manager")
    assert on_the_card(w, gil) == (200, None), "nobody took it back"
    say(w, "withdraw")
    assert on_the_card(w, gil) == (409, "tenants_same_person_bills_office")
    assert state(w)["state"] == "withdrawn"
    assert on_the_card(w) == (200, None) and state(w)["state"] == "confirmed"


@pytest.mark.parametrize("taken_back", [False, True])
def test_where_residents_see_no_bills_any_other_manager_confirms_a_number_that_a_restore_brought_back(w, noa, taken_back):
    """There is no office of bills there. What a person took back stays so, for when the bills are on again."""
    renew(w, noa, at=None)
    if taken_back:
        say(w, "confirm")
        say(w, "withdraw")
    path = archive(w)
    if not taken_back:
        renew(w, noa, OTHER, at=None)
    restore(w, path)
    w.switch(False)
    gil = w.g.bind("gil", "tenants_manager")
    assert on_the_card(w, noa)[0] == 409
    assert on_the_card(w, gil) == ((409, "tenants_same_person_bills_office") if taken_back else (200, None))


def test_the_office_opens_them_unless_the_system_administrator_says_otherwise(w, noa):
    from smplwise.services.tenants import settings_doc as sd

    spec = sd.SCHEMA["bills.new_number"]
    assert (spec.default, spec.choices, spec.who, spec.per_building) == ("office", ("office", "after_week"), "sys", False)
    revision = w.api("GET", "/tenants/settings")["revision"]
    w.api("PUT", "/tenants/settings", {"revision": revision, "values": {"bills.new_number": "after_week"}}, 403, noa)
    w.g.put_settings(values={"bills.new_number": "after_week"})
    assert any("bills.new_number" in r["details_json"] and "after_week" in r["details_json"]
               for r in w.g.rows("SELECT details_json FROM audit_log WHERE decision = 'allowed' AND details_json IS NOT NULL"))


def test_the_setting_says_that_nothing_opens_at_that_moment():
    root = Path(__file__).resolve().parents[3] / "frontend/src/i18n"
    for rel, week in (("tenants-screens.ts", "שבוע"), ("lang/en/i18n/tenants-screens.ts", "week")):
        said = dict(re.findall(r"^\s*'([^']+)': '(.*)',$", (root / rel).read_text(encoding="utf-8"), re.M))
        assert week in said["c.bills.new_number.after_week"] and week in said["x.bills.new_number"]


def test_with_the_setting_they_open_by_themselves_when_the_week_is_over(w, noa):
    bill, later = w.bill(DANA, OCT), w.bill(DANA, NOV)
    renew(w, noa)
    w.sign_in(DANA, PHONE_NEW)
    assert w.ids(DANA) == [later["id"]]
    w.g.put_settings(values={"bills.new_number": "after_week"})
    assert w.ids(DANA) == [later["id"], bill["id"]]
    got = state(w)
    assert (got["state"], got["rule"], got["opens_on"], got["may_withdraw"], got["bills"]["count"]) == ("open", "after_week", None, False, 1)
    assert got["may_confirm"] is True, "saying it keeps them open when the setting goes back"
    w.g.put_settings(values={"bills.new_number": "office"})
    assert w.ids(DANA) == [later["id"]]


def test_with_the_setting_the_week_itself_stays_closed(w, noa):
    bill = w.bill(DANA, OCT)
    w.g.put_settings(values={"bills.new_number": "after_week"})
    renew(w, noa, at=None)
    w.sign_in(DANA, PHONE_NEW)
    w.get(DANA, "", 404)
    got = state(w)
    assert (got["state"], got["opens_on"]) == ("waiting", watch.until(got["changed_at"]))
    say(w, "confirm")
    assert w.ids(DANA) == [bill["id"]]


# ---------------------------------------------------------------- a restore, an erasure

def test_a_restore_does_not_bring_back_what_was_taken_back(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa)
    say(w, "confirm")
    path = archive(w)
    say(w, "withdraw")
    restore(w, path)
    assert state(w)["state"] == "withdrawn"


def test_a_restore_keeps_what_was_confirmed_after_the_archive(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa)
    path = archive(w)
    said = say(w, "confirm")
    restore(w, path)
    now = state(w)
    assert (now["state"], now["said_at"], now["said_by"]) == ("confirmed", said["said_at"], said["said_by"])


@pytest.mark.parametrize("rule", ["office", "after_week"])
def test_a_number_that_a_restore_brings_back_is_closed_until_the_office_confirms_it(w, noa, rule):
    """Its confirmation does not come with it, and it does not open by itself: what became of it since is not known any more."""
    w.g.put_settings(values={"bills.new_number": rule})
    w.bill(DANA, OCT)
    renew(w, noa)
    say(w, "confirm")
    path = archive(w)
    renew(w, noa, OTHER)
    restore(w, path)
    got = state(w)
    assert (got["number"], got["state"], got["said_at"], got["said_by"]) == (PHONE_NEW[-2:], "withdrawn", None, None)
    assert say(w, "confirm")["state"] == "confirmed"
    trace = w.g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.restore.after' ORDER BY rowid")
    assert json.loads(trace[-1]["details_json"])["new_numbers"] == 1


def test_a_restore_does_not_forget_that_the_number_was_written_again(w, noa):
    """The archive is from before both changes, and has the number that is on the card today: it was written again since, and nobody
    confirmed it."""
    w.bill(DANA, OCT)
    path = archive(w)
    renew(w, noa)
    renew(w, noa, PHONE_A)
    restore(w, path)
    got = state(w)
    assert (got["state"], got["changed_at"], got["bills"]["count"]) == ("waiting", LONG_AGO, 1)


def test_after_a_restore_the_last_writing_of_the_number_counts(w, noa):
    """The archive knows an earlier writing of the number that is on the card today: the days and the writer are of the last one."""
    w.bill(DANA, OCT)
    w.bill(DANA, NOV)
    renew(w, noa)
    path = archive(w)
    renew(w, noa, OTHER)
    renew(w, at="2026-11-30T08:00:00Z")
    before = state(w)
    assert (before["state"], before["why_not"], before["bills"]["count"]) == ("waiting", "wrote_the_number", 2)
    restore(w, path)
    after = state(w)
    assert {k: after[k] for k in ("state", "why_not", "changed_at", "changed_by", "bills")} == {k: before[k] for k in ("state", "why_not", "changed_at", "changed_by", "bills")}


def test_a_request_from_before_the_last_writing_ends_again_in_a_restore(w, noa):
    """A new number ends the privacy requests of its card. An open request is therefore never older than the number: neither after a restore."""
    renew(w, noa)
    card = w.g.cards[DANA]["id"]
    w.api("POST", "/tenants/privacy/requests", {"card_id": card, "kind": "copy", "attested": True, "channel": "in_person"}, 200)
    w.sql("UPDATE tenant_privacy_requests SET created_at = '2026-11-02T08:00:00Z', created_us = NULL")
    path = archive(w)
    renew(w, noa, OTHER)
    renew(w, noa, at="2026-11-30T08:00:00Z")
    restore(w, path)
    assert [(r["state"], r["withdrawn_why"]) for r in w.g.rows("SELECT state, withdrawn_why FROM tenant_privacy_requests")] == [("withdrawn", "number_changed")]


def test_a_request_of_the_number_as_it_stands_stays_in_a_restore(w, noa):
    renew(w, noa)
    w.api("POST", "/tenants/privacy/requests", {"card_id": w.g.cards[DANA]["id"], "kind": "copy", "attested": True, "channel": "in_person"}, 200)
    path = archive(w)
    say(w, "confirm")
    restore(w, path)
    assert [r["state"] for r in w.g.rows("SELECT state FROM tenant_privacy_requests")] == ["open"]


def test_a_card_that_was_not_here_comes_as_the_archive_has_it(w, noa):
    from smplwise.services.tenants import gate_bills_store as store

    renew(w, noa)
    say(w, "confirm")
    with w.g.db.connection() as conn:
        assert store.new_numbers_after_restore(conn, {}) == (0, {})
        assert store.new_numbers_after_restore(conn, store.new_numbers(conn)) == (0, {}), "a merge leaves the card as it is"
    assert state(w)["state"] == "confirmed"


def test_an_erasure_ends_it_also_after_a_restore(w, noa):
    w.bill(DANA, OCT)
    renew(w, noa)
    say(w, "confirm")
    path, card = archive(w), w.g.cards[DANA]["id"]
    erase(w.g, card)
    state(w, expect=404)
    restore(w, path)
    state(w, expect=404)
    assert w.g.rows("SELECT phone, same_person_at, same_person_by FROM tenant_cards WHERE id = ?", card) == [{"phone": "", "same_person_at": None, "same_person_by": ""}]


def test_what_is_said_of_one_card_is_not_said_of_another(w, noa):
    w.bill(DANA, OCT)
    w.mark(DANA, PARTNER)
    renew(w, noa)
    renew(w, noa, OTHER, name=PARTNER)
    say(w, "confirm")
    assert state(w, name=PARTNER)["state"] == "waiting"
