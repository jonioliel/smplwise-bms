"""CUSTOMER-ERASE-FORMER-2800: a resident who is erased also leaves the private customer that was made from his card, or that he was in before.
One that somebody else is in stays and takes the name of who stays. A business and whatever has bills are not touched, and the name alone says
nothing: two people have the same one. Every name and number is invented."""
from __future__ import annotations

import pytest
from test_customer_restore_2790 import restore, rows
from test_customers_2780 import PHONE_A, ask, before_the_switch, create, energy_customer, erase, g, unit  # noqa: F401 - the customers' world

from smplwise.services import backup

DANA = "דנה לוי"


def taken_off(g, made: dict, card: str) -> None:  # noqa: F811
    ask(g, "DELETE", f"/{made['id']}/contacts/{card}")


def as_it_is(g) -> list[tuple]:  # noqa: F811
    return rows(g, "SELECT * FROM customers ORDER BY id") + rows(g, "SELECT * FROM customer_holdings ORDER BY id")


@pytest.mark.parametrize("phone", [PHONE_A, "", "050-000-0166"], ids=["his number", "no number", "another number"])
def test_the_customer_he_was_in_goes_with_him(g, phone):  # noqa: F811
    card = g.cards[DANA]["id"]
    taken_off(g, create(g, DANA, phone=phone, holdings=[unit(g, "a5")], contacts=[card]), card)
    assert len(as_it_is(g)) == 2
    erase(g, card)
    assert as_it_is(g) == []


def test_the_customer_made_from_his_card_goes_with_him(g):  # noqa: F811
    create(g, DANA, phone=PHONE_A, holdings=[unit(g, "a5")])
    erase(g, g.cards[DANA]["id"])
    assert as_it_is(g) == []


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_he_does_not_come_back_with_a_restore(g, mode):  # noqa: F811
    card = g.cards[DANA]["id"]
    create(g, DANA, phone=PHONE_A, holdings=[unit(g, "a5")])
    with g.db.connection() as conn:
        path = backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]
    erase(g, card)
    left = restore(g, path, mode)["customers_left_out"]
    assert as_it_is(g) == [] and left == ({"residents": 1, "customers": 1, "holdings": 1} if mode == "merge" else {})


def test_whoever_only_has_the_same_name_stays(g):  # noqa: F811
    create(g, DANA, phone="050-000-0166", holdings=[unit(g, "a9")])
    was = as_it_is(g)
    erase(g, g.cards[DANA]["id"])
    assert as_it_is(g) == was


def test_a_business_stays(g):  # noqa: F811
    card = g.cards[DANA]["id"]
    taken_off(g, create(g, DANA, kind="company", phone=PHONE_A, holdings=[unit(g, "a5")], contacts=[card]), card)
    was = as_it_is(g)
    erase(g, card)
    assert as_it_is(g) == was


def with_ron(g, name: str = "רון לוי", phone: str = "050-000-0131") -> tuple[str, str]:  # noqa: F811
    return g.cards[DANA]["id"], before_the_switch(g, lambda: g.card("a5", name, phone))["id"]


@pytest.mark.parametrize("phone", [PHONE_A, ""], ids=["his number", "no number"])
def test_a_customer_with_somebody_else_in_it_takes_the_name_of_who_stays(g, phone):  # noqa: F811
    card, ron = with_ron(g)
    made = create(g, DANA, phone=phone, email="dana@example.com", address="דירה 5", tax_id="000000018", holdings=[unit(g, "a5")], contacts=[card, ron])
    taken_off(g, made, card)
    places, was = rows(g, "SELECT * FROM customer_holdings"), ask(g, "GET", f"/{made['id']}")
    erase(g, card)
    assert rows(g, "SELECT id, name, phone, email, address, tax_id FROM customers") == [(made["id"], "רון לוי", "", "", "", "")]
    assert rows(g, "SELECT * FROM customer_holdings") == places and rows(g, "SELECT card_id FROM customer_contacts") == [(ron,)]
    now = ask(g, "GET", f"/{made['id']}")
    assert now["name"] == "רון לוי" and now["revision"] > was["revision"], "a form that was open before is told"


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_the_name_of_who_was_erased_does_not_come_back_to_it_with_a_restore(g, mode):  # noqa: F811
    card, ron = with_ron(g)
    made = create(g, DANA, phone=PHONE_A, holdings=[unit(g, "a5")], contacts=[card, ron])
    taken_off(g, made, card)
    with g.db.connection() as conn:
        path = backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]
    erase(g, card)
    restore(g, path, mode)
    assert rows(g, "SELECT id, name, phone FROM customers") == [(made["id"], "רון לוי", "")] and rows(g, "SELECT card_id FROM customer_contacts") == [(ron,)]


def test_a_customer_of_somebody_else_with_the_same_name_stays(g):  # noqa: F811
    """Two people of one name were in it, and what it says is of the one who is still there."""
    card, other = with_ron(g, DANA, "050-000-0166")
    taken_off(g, create(g, DANA, phone="050-000-0166", email="other@example.com", holdings=[unit(g, "a5")], contacts=[card, other]), card)
    was = as_it_is(g)
    erase(g, card)
    assert as_it_is(g) == was


@pytest.mark.parametrize("others", [False, True], ids=["alone", "with somebody else"])
def test_a_customer_with_bills_stays(g, others):  # noqa: F811
    card, ron = with_ron(g)
    bills = energy_customer(g, "1001", DANA, phone=PHONE_A)
    taken_off(g, create(g, DANA, energy_customer_id=bills["id"], holdings=[unit(g, "a5")], contacts=[card, ron] if others else [card]), card)
    was = as_it_is(g), rows(g, "SELECT * FROM energy_customers")
    erase(g, card)
    assert (as_it_is(g), rows(g, "SELECT * FROM energy_customers")) == was


def test_a_customer_that_is_somebody_else_by_now_stays(g):  # noqa: F811
    """The same card of a customer, with another person's name and number in it since."""
    card = g.cards[DANA]["id"]
    made = create(g, DANA, phone=PHONE_A, holdings=[unit(g, "a5")], contacts=[card])
    taken_off(g, made, card)
    now = ask(g, "GET", f"/{made['id']}")
    ask(g, "PATCH", f"/{made['id']}", {"revision": now["revision"], "name": "אורי כהן", "phone": "050-000-0177"})
    was = as_it_is(g)
    erase(g, card)
    assert as_it_is(g) == was


def test_whoever_came_after_he_was_erased_stays_after_a_merge(g):  # noqa: F811
    """A customer that was made since the erasure is somebody who is here now, also with the same name and number."""
    with g.db.connection() as conn:
        path = backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]
    erase(g, g.cards[DANA]["id"])
    create(g, DANA, phone=PHONE_A, holdings=[unit(g, "a5")])
    with g.db.connection() as conn:
        conn.execute("UPDATE customers SET created_at = '2099-01-01T00:00:00Z'")
    was = as_it_is(g)
    assert restore(g, path, "merge")["customers_left_out"] == {"residents": 1} and as_it_is(g) == was
