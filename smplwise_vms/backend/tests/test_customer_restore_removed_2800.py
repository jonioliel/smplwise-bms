"""CUSTOMER-RESTORE-CONTACT-2800: who was taken off a customer after a backup was made stays off when that backup is merged, and so does
what he was let see. The answer counts them. Every name and number is invented."""
from __future__ import annotations

import json

import pytest
from test_customer_restore_2790 import restore, rows
from test_customers_2780 import API, ask, before_the_switch, create, energy_customer, g, unit  # noqa: F401 - the customers' world

from smplwise.services import backup

SEES = "SELECT card_id, sees_bills FROM customer_contacts WHERE customer_id = ? ORDER BY card_id"


def archive(g):  # noqa: F811
    with g.db.connection() as conn:
        return backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]


@pytest.fixture()
def dana(g):  # noqa: F811
    """Dana and Ron in A-5; both see the customer's bills."""
    g.ron = before_the_switch(g, lambda: g.card("a5", "רון לוי", "050-000-0131"))["id"]
    g.dana = g.cards["דנה לוי"]["id"]
    g.home = create(g, "דנה לוי", energy_customer_id=energy_customer(g, "1001", "דנה לוי")["id"], holdings=[unit(g, "a5")], contacts=[g.dana, g.ron])["id"]
    for card in (g.dana, g.ron):
        ask(g, "POST", f"/{g.home}/contacts", {"card_id": card, "sees_bills": True})
    return g


def test_who_was_taken_off_the_customer_stays_off(dana):
    g = dana  # noqa: F811
    path = archive(g)
    ask(g, "DELETE", f"/{g.home}/contacts/{g.ron}")
    for _ in range(2):
        assert restore(g, path, mode="merge")["customers_left_out"] == {"contacts": 1}
        assert rows(g, SEES, g.home) == [(g.dana, 1)]
    assert [p["name"] for p in ask(g, "GET", f"/{g.home}")["contacts"]] == ["דנה לוי"]


def test_who_does_not_see_the_bills_any_more_does_not_see_them_again(dana):
    g = dana  # noqa: F811
    path = archive(g)
    ask(g, "POST", f"/{g.home}/contacts", {"card_id": g.ron, "sees_bills": False})
    assert restore(g, path, mode="merge")["customers_left_out"] == {}
    assert dict(rows(g, SEES, g.home)) == {g.dana: 1, g.ron: 0}


def test_a_resident_who_is_not_here_comes_in_with_his_place_at_the_customer(dana):
    """An older backup replaced everything, and the one that knows Gil is merged into it: nobody took him off."""
    g = dana  # noqa: F811
    older = archive(g)
    gil = before_the_switch(g, lambda: g.card("a5", "גיל לוי", "050-000-0132"))["id"]
    ask(g, "POST", f"/{g.home}/contacts", {"card_id": gil})
    newer = archive(g)
    restore(g, older)
    assert gil not in dict(rows(g, SEES, g.home))
    assert restore(g, newer, mode="merge")["customers_left_out"] == {}
    assert dict(rows(g, SEES, g.home)) == {g.dana: 1, g.ron: 1, gil: 0}


def test_the_log_of_the_restore_counts_who_stayed_off(dana):
    g = dana  # noqa: F811
    name = archive(g).name
    ask(g, "DELETE", f"/{g.home}/contacts/{g.ron}")
    r = g.c.post(f"{API}/backups/{name}/restore", json={"mode": "merge", "confirm": "RESTORE", "safety_backup_password": "a long enough password"})
    assert r.status_code == 200, r.text
    [(details,)] = rows(g, "SELECT details_json FROM audit_log WHERE action = 'backup.restore'")
    assert r.json()["customers_left_out"] == json.loads(details)["customers_left_out"] == {"contacts": 1} and "רון" not in details
