"""CUSTOMER-RESTORE-ACCESS-2800, from its review: who comes back to a customer with a restore, and whose details an erasure clears. Every name
and number is invented."""
from __future__ import annotations

import datetime as dt
import json
import uuid

import pytest
from test_customer_restore_2790 import archive as older_archive
from test_customer_restore_2790 import restore, rows
from test_customers_2780 import PHONE_A, ask, before_the_switch, create, energy_customer, erase, g, unit  # noqa: F401 - the customers' world

from smplwise.services import backup

DANA, RON, GIL = "דנה לוי", "רון לוי", "גיל לוי"
PEOPLE = "SELECT card_id, sees_bills FROM customer_contacts WHERE customer_id = ? ORDER BY card_id"
HERS = {"phone": PHONE_A, "email": "dana@example.com", "address": "דירה 6", "tax_id": "000000018"}


def archive(g):  # noqa: F811
    with g.db.connection() as conn:
        return backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]


def person(g, name: str, phone: str | None, place: str = "a5") -> str:  # noqa: F811
    return before_the_switch(g, lambda: g.card(place, name, phone))["id"]


def sees(g, home: str, card: str, on: bool = True) -> None:  # noqa: F811
    ask(g, "POST", f"/{home}/contacts", {"card_id": card, "sees_bills": on})


def off(g, home: str, card: str) -> None:  # noqa: F811
    ask(g, "DELETE", f"/{home}/contacts/{card}")


@pytest.fixture()
def home(g):  # noqa: F811
    """Dana and Ron in A-5, a customer with bills; both see them."""
    g.dana, g.ron = g.cards[DANA]["id"], person(g, RON, "050-000-0131")
    g.home = create(g, DANA, energy_customer_id=energy_customer(g, "1001", DANA)["id"], holdings=[unit(g, "a5")], contacts=[g.dana, g.ron])["id"]
    for card in (g.dana, g.ron):
        sees(g, g.home, card)
    return g


# ================================================================ who comes back to a customer

def test_who_was_taken_off_does_not_come_back_with_a_customer_that_went(g):  # noqa: F811
    """Ron was taken off Dana's customer, and it went with her when she was erased. The merge brings neither of them back."""
    dana, ron = g.cards[DANA]["id"], person(g, RON, "050-000-0131")
    made = create(g, DANA, phone=PHONE_A, holdings=[unit(g, "a5")], contacts=[dana, ron])["id"]
    sees(g, made, ron)
    path = archive(g)
    off(g, made, ron)
    erase(g, dana)
    assert rows(g, "SELECT id FROM customers") == []
    restore(g, path, "merge")
    assert rows(g, "SELECT card_id, sees_bills FROM customer_contacts") == []


@pytest.mark.parametrize("version", ["2.77", "2.78"])
@pytest.mark.parametrize("last", ["taken off", "does not see"])
def test_an_old_backup_and_a_newer_one_do_not_give_back_what_was_taken(g, version, last):  # noqa: F811
    """A backup from before the customers replaced everything (the customers stay, Gil who came since is gone), and the newer one is merged into it."""
    dana = g.cards[DANA]["id"]
    bills = energy_customer(g, "1001", DANA)["id"]
    old = older_archive(g, version)
    gil = person(g, GIL, "050-000-0132")
    made = create(g, DANA, energy_customer_id=bills, holdings=[unit(g, "a5")], contacts=[dana, gil])["id"]
    sees(g, made, gil)
    newer = archive(g)
    off(g, made, gil) if last == "taken off" else sees(g, made, gil, False)
    restore(g, old)
    assert gil not in dict(rows(g, PEOPLE, made))
    restore(g, newer, "merge")
    assert not dict(rows(g, PEOPLE, made)).get(gil), "he sees the bills again"


def test_a_customer_that_an_older_backup_does_not_have_comes_back_without_who_was_taken_off(g):  # noqa: F811
    dana, ron = g.cards[DANA]["id"], person(g, RON, "050-000-0131")
    old = archive(g)
    made = create(g, DANA, energy_customer_id=energy_customer(g, "1001", DANA)["id"], holdings=[unit(g, "a5")], contacts=[dana, ron])["id"]
    sees(g, made, ron)
    newer = archive(g)
    off(g, made, ron)
    restore(g, old)
    restore(g, newer, "merge")
    assert not dict(rows(g, PEOPLE, made)).get(ron), "he sees the bills again"


@pytest.mark.parametrize("version", ["2.77", "2.78"])
def test_an_old_backup_twice_leaves_the_people_of_today(home, version):
    g = home  # noqa: F811
    old = older_archive(g, version)
    off(g, g.home, g.ron)
    sees(g, g.home, g.dana, False)
    for mode in ("replace", "replace", "merge", "merge"):
        restore(g, old, mode)
        assert rows(g, PEOPLE, g.home) == [(g.dana, 0)], mode


def test_a_customer_that_is_somebody_else_by_now_gets_nobody_back(home):
    """Another family in the same card of a customer: the people of before stay off, twice, and the ones of today stay."""
    g = home  # noqa: F811
    path = archive(g)
    gil = person(g, GIL, "050-000-0132")
    now = ask(g, "GET", f"/{g.home}")
    ask(g, "PATCH", f"/{g.home}", {"revision": now["revision"], "name": GIL, "phone": "050-000-0132"})
    off(g, g.home, g.ron)
    off(g, g.home, g.dana)
    sees(g, g.home, gil)
    for _ in range(2):
        assert restore(g, path, "merge")["customers_left_out"].get("contacts") == 2
        assert rows(g, PEOPLE, g.home) == [(gil, 1)]
        assert ask(g, "GET", f"/{g.home}")["name"] == GIL


def test_a_resident_who_left_stays_off_too(home):
    g = home  # noqa: F811
    path = archive(g)
    off(g, g.home, g.ron)
    e = g.card_now(RON)
    assert g.c.delete(f"/api/v1/tenants/cards/{e['id']}?revision={e['revision']}").status_code == 200
    restore(g, path, "merge")
    assert rows(g, PEOPLE, g.home) == [(g.dana, 1)]


@pytest.mark.parametrize("version", ["2.77", "2.78"])
@pytest.mark.parametrize("by_now", [{"name": GIL, "phone": "050-000-0132"}, {"phone": "050-000-0132"}, {"name": GIL}], ids=["name and number", "number", "name"])
def test_a_card_that_was_somebody_else_does_not_get_the_bills(home, by_now, version):
    """The card was Ron's in the backup and is Gil's today, and Gil was let see the bills: Ron comes back without them, and the answer says so."""
    g = home  # noqa: F811
    old = older_archive(g, version)
    e = g.card_now(RON)
    r = g.c.patch(f"/api/v1/tenants/cards/{e['id']}", json={"revision": e["revision"], **by_now})
    assert r.status_code == 200, r.text
    sees(g, g.home, g.ron)
    assert restore(g, old)["customers_left_out"].get("marks") == 1
    assert rows(g, "SELECT name FROM tenant_cards WHERE id = ?", g.ron) == [(RON,)]
    assert dict(rows(g, PEOPLE, g.home)) == {g.dana: 1, g.ron: 0}, "Dana is who she was"
    said = rows(g, "SELECT details_json FROM audit_log WHERE action = 'tenants.restore.after' ORDER BY id")[-1][0]
    assert json.loads(said)["bill_marks_ended"] == 1, "the office finds it in the log"


@pytest.mark.parametrize("name, phone", [("רון  לוי", "050-000-0131"), (RON, "+972-50-000-0131")], ids=["a space", "another way of writing"])
def test_a_card_that_is_written_another_way_still_sees_the_bills(home, name, phone):
    g = home  # noqa: F811
    old = older_archive(g, "2.78")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET name = ?, phone = ? WHERE id = ?", (name, phone, g.ron))
    assert "marks" not in restore(g, old)["customers_left_out"]
    assert dict(rows(g, PEOPLE, g.home)) == {g.dana: 1, g.ron: 1}


@pytest.mark.parametrize("since", ["does not see", "taken off", "does not see, and sees again"])
def test_a_mark_that_the_office_took_since_the_backup_does_not_come_back_with_it(home, since):
    """The backup knows the marks and brings its own; the log of here says what the office said after it, also the second time."""
    g = home  # noqa: F811
    path = archive(g)
    off(g, g.home, g.ron) if since == "taken off" else sees(g, g.home, g.ron, False)
    again = since.endswith("again")
    if again:
        sees(g, g.home, g.ron)
    for _ in range(2):
        assert restore(g, path)["customers_left_out"].get("marks", 0) == (0 if again else 1)
        assert dict(rows(g, PEOPLE, g.home)) == {g.dana: 1, g.ron: int(again)}
    sees(g, g.home, g.ron)
    assert dict(rows(g, PEOPLE, g.home)) == {g.dana: 1, g.ron: 1}, "until the office marks him again"


def test_a_merge_leaves_the_marks_of_today(home):
    g = home  # noqa: F811
    sees(g, g.home, g.ron, False)
    path = archive(g)
    sees(g, g.home, g.dana, False)
    sees(g, g.home, g.ron)
    assert "marks" not in restore(g, path, "merge")["customers_left_out"]
    assert dict(rows(g, PEOPLE, g.home)) == {g.dana: 0, g.ron: 1}, "both are here, as the office said today"
    with g.db.connection() as conn:
        conn.execute("DELETE FROM customers")
    assert restore(g, path, "merge")["customers_left_out"].get("marks") == 1
    assert dict(rows(g, PEOPLE, g.home)) == {g.dana: 0, g.ron: 0}, "they come in with the customer as the backup says, and she without the mark"


# ================================================================ whose details go

def moved(g) -> tuple[str, str]:  # noqa: F811
    """Dana left A-5 and lives in A-6, in a new card with the same number. Returns both cards."""
    old, new = g.cards[DANA]["id"], person(g, DANA, PHONE_A, "a6")
    return old, new


def left_long_ago(g, card: str) -> None:  # noqa: F811
    """The resident left, and the hourly pass of the retention clears the card after the days of the settings."""
    from smplwise.services.tenants import retention

    e = rows(g, "SELECT revision FROM tenant_cards WHERE id = ?", card)[0][0]
    assert g.c.delete(f"/api/v1/tenants/cards/{card}?revision={e}").status_code == 200
    with g.db.connection() as conn:
        out = retention.run(conn, g.settings.data_dir, dt.datetime.now(dt.UTC) + dt.timedelta(days=400))
    assert rows(g, "SELECT purged_at IS NOT NULL, name FROM tenant_cards WHERE id = ?", card) == [(1, "")], out


@pytest.mark.parametrize("linked", [True, False], ids=["in it", "not in it"])
@pytest.mark.parametrize("how", ["the retention", "an erasure of the old card"])
def test_the_customer_of_the_new_home_stays_when_the_old_card_goes(g, how, linked):  # noqa: F811
    old, new = moved(g)
    made = create(g, DANA, **HERS, holdings=[unit(g, "a6")], contacts=[new] if linked else [])["id"]
    left_long_ago(g, old) if how == "the retention" else erase(g, old)
    assert rows(g, "SELECT name, phone, email, address, tax_id FROM customers WHERE id = ?", made) == [(DANA, PHONE_A, "dana@example.com", "דירה 6", "000000018")]
    assert rows(g, "SELECT unit_id FROM customer_holdings WHERE customer_id = ?", made) == [(g.ids["a6"],)]


def test_a_customer_of_both_homes_stays_when_the_old_card_goes(g):  # noqa: F811
    old, new = moved(g)
    made = create(g, DANA, **HERS, holdings=[unit(g, "a6")], contacts=[old, new])["id"]
    left_long_ago(g, old)
    assert rows(g, "SELECT name, phone, email FROM customers WHERE id = ?", made) == [(DANA, PHONE_A, "dana@example.com")]


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_details_that_were_written_after_the_erasure_stay(g, mode):  # noqa: F811
    """A customer that was here before the erasure as somebody else, and is hers since she came back."""
    path = older_archive(g, "2.78") if mode == "replace" else archive(g)
    made = create(g, "אורי כהן", phone="050-000-0177", holdings=[unit(g, "a6")])
    erase(g, g.cards[DANA]["id"])
    new = person(g, DANA, PHONE_A, "a6")
    ask(g, "PATCH", f"/{made['id']}", {"revision": ask(g, "GET", f"/{made['id']}")["revision"], "name": DANA, "phone": PHONE_A, "email": "dana@example.com"})
    ask(g, "POST", f"/{made['id']}/contacts", {"card_id": new})
    restore(g, path, mode)
    assert rows(g, "SELECT name, phone, email FROM customers WHERE id = ?", made["id"]) == [(DANA, PHONE_A, "dana@example.com")]


def test_the_number_of_who_stays_is_not_cleared(g):  # noqa: F811
    """The customer carries her name and Ron's number."""
    dana, ron = g.cards[DANA]["id"], person(g, RON, "050-000-0131")
    made = create(g, DANA, phone="050-000-0131", holdings=[unit(g, "a5")], contacts=[dana, ron])["id"]
    off(g, made, dana)
    erase(g, dana)
    assert rows(g, "SELECT name, phone FROM customers WHERE id = ?", made) == [(RON, "050-000-0131")]


def test_the_name_is_of_who_lives_there_and_not_of_who_left(g):  # noqa: F811
    dana, avi, ron = g.cards[DANA]["id"], person(g, "אבי לוי", "050-000-0133"), person(g, RON, "050-000-0131")
    made = create(g, DANA, phone=PHONE_A, holdings=[unit(g, "a5")], contacts=[dana, avi, ron])["id"]
    e = g.card_now("אבי לוי")
    assert g.c.delete(f"/api/v1/tenants/cards/{e['id']}?revision={e['revision']}").status_code == 200
    off(g, made, dana)
    erase(g, dana)
    assert rows(g, "SELECT name FROM customers WHERE id = ?", made) == [(RON,)]


# ================================================================ nothing of who was erased

@pytest.mark.parametrize("path_of", ["2.77", "2.78", "today"])
def test_nothing_of_who_was_erased_is_anywhere(g, path_of):  # noqa: F811
    """Her name, number, mail and address in every table, after every order of restores."""
    from test_restore_erased_2790 import about

    dana, ron = g.cards[DANA]["id"], person(g, RON, "050-000-0131")
    made = create(g, DANA, **HERS, holdings=[unit(g, "a5")], contacts=[dana, ron])["id"]
    path = archive(g) if path_of == "today" else older_archive(g, path_of)
    off(g, made, dana)
    erase(g, dana)
    words = (DANA, "0500000101", "050-000-0101", "972500000101", "dana@example.com", "000000018")
    assert about(g, *words) == set()
    for mode in ("merge", "replace", "merge", "replace"):
        restore(g, path, mode)
        assert about(g, *words) == set(), mode
        assert rows(g, "SELECT card_id FROM customer_contacts WHERE card_id = ?", dana) == [], mode


def test_the_customer_she_left_by_a_change_of_customer_goes_too(g):  # noqa: F811
    """No number on the customer, and she was not taken off by hand: her business came in her place, and she went on with it."""
    dana = g.cards[DANA]["id"]
    card = create(g, DANA, holdings=[unit(g, "a5")], contacts=[dana])
    made, body = card["id"], {"holding_id": card["holdings"][0]["id"], "starts_on": "2026-12-01", "leaving": [],
                              "next": {"name": "דפוס לדוגמה", "kind": "company", "contacts": [dana]}}
    plan = ask(g, "POST", f"/{made}/turnovers/preview", body)["plan"]
    ask(g, "POST", f"/{made}/turnovers", {**body, "plan": plan, "accept_missing": True, "client_request_id": uuid.uuid4().hex}, expect=201)
    assert rows(g, PEOPLE, made) == [] and rows(g, "SELECT name FROM customers WHERE id = ?", made) == [(DANA,)]
    erase(g, dana)
    assert rows(g, "SELECT name FROM customers WHERE id = ?", made) == []
