"""CUSTOMER-CARD-2780: a backup from before the customers is restored over customers that exist by now.

The archive does not know the customers, so they stay (backup.KEEP_WHEN_ABSENT), while the billing customers, the units and the residents are
the archive's. Whoever was added after the backup is then gone, and the customer must not point at him. One archive of each version that is
installed today: 2.76, 2.77 and 2.78. Every name and number is invented."""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

import pytest

from tenants_gate_world import API, set_switch
from test_customers_2780 import ask, before_the_switch, create, energy_customer, g, unit  # noqa: F401 - the fixture
from smplwise.services import backup

CUSTOMERS = ("customers", "customer_holdings", "customer_contacts", "customer_not_same")
# version: (its last migration, the tables it did not have yet)
VERSIONS = {"2.76": (259, ("page_access", "energy_meter_sensors", "energy_meter_feeds", "energy_meter_alerts", *CUSTOMERS)),
            "2.77": (260, ("energy_meter_sensors", "energy_meter_feeds", "energy_meter_alerts", *CUSTOMERS)),
            "2.78": (262, CUSTOMERS)}
LATER = {"phone": "050-0000777", "email": "accounts@mint.example", "tax_id": "510000777", "address": "דרך הגפן 4"}


def archive(g, version: str) -> Path:  # noqa: F811
    """A backup of what there is now, as `version` wrote it."""
    schema, unknown = VERSIONS[version]
    with g.db.connection() as conn:
        name = backup.create(g.settings, conn)["name"]
    made = backup.backups_dir(g.settings) / name
    path = made.with_name("older.zip")
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for n in src.namelist():
            if n.removeprefix("data/").removesuffix(".json") in unknown:
                continue
            text = src.read(n)
            dst.writestr(n, json.dumps({**json.loads(text), "schema_version": schema}).encode() if n == "manifest.json" else text)
    return path


def restore(g, path: Path, mode: str = "replace") -> dict:  # noqa: F811
    """The restore, and the switch that is turned on again: an archive from before it leaves it off."""
    with g.db.connection() as conn:
        out = backup.restore(g.settings, conn, path, mode=mode)
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    set_switch(g.db, "customers.enabled", True)
    return out


def rows(g, sql: str, *args) -> list[tuple]:  # noqa: F811
    with g.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute(sql, args).fetchall()]


@pytest.fixture(params=list(VERSIONS))
def town(request, g):  # noqa: F811
    """Before the backup: Dana with her billing customer. After it: her customer, and Mint - a business with bills, that holds a unit which
    was added since and one which was there, with a resident who came since."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    g.old = energy_customer(g, "1001", "דנה לוי", phone="050-1111111")
    g.archive = archive(g, request.param)
    g.dana = create(g, "דנה לוי", energy_customer_id=g.old["id"], holdings=[unit(g, "a5")], contacts=[g.cards["דנה לוי"]["id"]])
    with g.db.connection() as conn:
        g.ids["a12"] = store.create_unit(conn, floor_id=g.ids["floor2"], label="12", actor=SYSTEM)["id"]
    ron = before_the_switch(g, lambda: g.card("a12", "רון שקד", None))
    new = energy_customer(g, "1077", "דפוס מנטה", **LATER)
    g.mint = create(g, "דפוס מנטה", kind="company", energy_customer_id=new["id"], holdings=[unit(g, "a12"), unit(g, "a6")], contacts=[ron["id"]])
    assert g.mint["billing"]["customer_number"] == "1077"
    return g


def test_every_screen_opens_after_the_restore(town):
    g = town  # noqa: F811
    restore(g, g.archive)
    assert [c["name"] for c in ask(g, "GET")["items"]] == ["דנה לוי", "דפוס מנטה"]
    assert {r["name"] for r in ask(g, "GET", "/overview")["items"]} == {"דנה לוי", "דפוס מנטה"}
    assert ask(g, "GET", f"/{g.mint['id']}")["billing"] is None
    assert ask(g, "GET", f"/{g.mint['id']}/parts")["bills"]["items"] == []
    assert ask(g, "GET", f"/units/{g.ids['a6']}")["customer"]["id"] == g.mint["id"]
    assert ask(g, "GET", f"/{g.mint['id']}/turnovers")["items"] == []
    r = g.c.post(f"{API}/tenants/cards", json={"unit_id": g.ids["a6"], "name": "נועה ברק", "role": "tenant", "lives_from": "2026-12-01", "customer": {}})
    assert r.status_code == 201, r.text
    ask(g, "GET", "/suggestions")


def test_what_the_archive_does_not_have_is_unlinked_and_counted(town):
    g = town  # noqa: F811
    restore(g, g.archive)
    assert rows(g, "SELECT energy_customer_id FROM customers WHERE id = ?", g.mint["id"]) == [(None,)]
    assert rows(g, "SELECT unit_id FROM customer_holdings WHERE customer_id = ?", g.mint["id"]) == [(g.ids["a6"],)], "the unit that came since is gone"
    assert rows(g, "SELECT card_id FROM customer_contacts WHERE customer_id = ?", g.mint["id"]) == []
    (said,), = rows(g, "SELECT details_json FROM audit_log WHERE action = 'customers.restore.after'")
    assert json.loads(said) == {"billing": 1, "holdings": 1, "contacts": 1, "answers": 0}


def test_his_details_stay_with_him_and_the_card_says_what_happened(town):
    """They lived in the billing customer, which is gone: without them he would be a line without a name."""
    g = town  # noqa: F811
    restore(g, g.archive)
    got = ask(g, "GET", f"/{g.mint['id']}")
    assert {k: got[k] for k in ("name", *LATER)} == {"name": "דפוס מנטה", **LATER}
    ask(g, "PATCH", f"/{g.mint['id']}", {"revision": g.mint["revision"], "name": "אחר"}, expect=409)  # a form that was open before it
    assert ask(g, "GET", f"/{g.mint['id']}/parts")["bills_lost"] is True
    assert ask(g, "GET", f"/{g.dana['id']}/parts")["bills_lost"] is False
    # a billing customer again, and nothing is missing any more
    again = ask(g, "POST", f"/{g.mint['id']}/billing", {"revision": got["revision"]})
    assert again["billing"]["customer_number"] and again["phone"] == LATER["phone"]
    assert ask(g, "GET", f"/{g.mint['id']}/parts")["bills_lost"] is False


@pytest.mark.parametrize("town", ["2.78"], indirect=True)
def test_who_is_in_the_archive_keeps_his_bills_and_his_people(town):
    g = town  # noqa: F811
    restore(g, g.archive)
    got = ask(g, "GET", f"/{g.dana['id']}")
    assert got["billing"] == {"id": g.old["id"], "customer_number": "1001", "closed": False} and got["phone"] == "050-1111111"
    assert [h["unit_id"] for h in got["holdings"]] == [g.ids["a5"]] and [p["name"] for p in got["contacts"]] == ["דנה לוי"]


@pytest.mark.parametrize("town", ["2.78"], indirect=True)
def test_the_building_is_not_told_what_was_only_the_bills(town):
    """Losing the bills in a restore does not show the tenants manager one detail that he did not see before it."""
    g = town  # noqa: F811
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    before = ask(g, "GET", f"/{g.mint['id']}", user="alona")
    restore(g, g.archive)
    after = ask(g, "GET", f"/{g.mint['id']}", user="alona")
    assert {k: after.get(k) for k in LATER} == {k: before.get(k) for k in LATER}


@pytest.mark.parametrize("town", ["2.78"], indirect=True)
def test_a_merge_takes_nothing_away(town):
    g = town  # noqa: F811
    restore(g, g.archive, mode="merge")
    got = ask(g, "GET", f"/{g.mint['id']}")
    assert got["billing"]["customer_number"] == "1077" and len(got["holdings"]) == 2 and len(got["contacts"]) == 1
    assert rows(g, "SELECT COUNT(*) FROM audit_log WHERE action = 'customers.restore.after'") == [(0,)]


def test_a_merge_leaves_out_a_customer_whose_bills_are_of_another_by_now(g):  # noqa: F811
    """Yesterday's backup is merged into an installation in which the billing customer was given to another customer today: the restore is
    not refused, the customer of today keeps the bills, and nothing of the one who is left out comes in."""
    first, other = energy_customer(g, "1001", "דנה לוי"), energy_customer(g, "1077", "דפוס מנטה")
    was = create(g, "דנה לוי", energy_customer_id=first["id"], holdings=[unit(g, "a5")], contacts=[g.cards["דנה לוי"]["id"]])
    gone = create(g, "דפוס מנטה", kind="company", energy_customer_id=other["id"], holdings=[unit(g, "a6")])
    with g.db.connection() as conn:
        made = backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]
        conn.execute("DELETE FROM customers WHERE id IN (?, ?)", (was["id"], gone["id"]))
    now = create(g, "דנה לוי", energy_customer_id=first["id"], holdings=[unit(g, "a5", "2026-06-01")])
    restore(g, made, mode="merge")
    assert ask(g, "GET", f"/{now['id']}")["billing"]["customer_number"] == "1001"
    ask(g, "GET", f"/{was['id']}", expect=404)
    assert rows(g, "SELECT COUNT(*) FROM customer_holdings WHERE customer_id = ?", was["id"]) == [(0,)]
    back = ask(g, "GET", f"/{gone['id']}")
    assert back["billing"]["customer_number"] == "1077" and len(back["holdings"]) == 1, "whose bills are still his comes back whole"


@pytest.mark.parametrize("taken", [True, False], ids=["the number is of another today", "the number is free"])
def test_a_merge_brings_a_customer_who_had_no_account(g, taken):  # noqa: F811
    """A number is given once, so when his belongs to another customer today his billing customer does not come in. He had no account (one
    with accounts refuses the merge: test_customer_restore_merge_2790), so nothing of the bills is lost: he comes back with his name, his
    details and his place, points at nobody, and the answer counts him. While the number is free he comes back with it."""
    other = energy_customer(g, "1077", "דפוס מנטה", **LATER)
    was = create(g, "דפוס מנטה", kind="company", energy_customer_id=other["id"], holdings=[unit(g, "a6")])
    with g.db.connection() as conn:
        made = backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]
        conn.execute("DELETE FROM customers WHERE id = ?", (was["id"],))
        conn.execute("DELETE FROM energy_customers WHERE id = ?", (other["id"],))
    now = create(g, "מאפיית הגפן", energy_customer_id=energy_customer(g, "1077" if taken else "1078", "מאפיית הגפן")["id"])
    for said in ({"numbers": 1} if taken else {}, {}):  # the second time he is there already
        assert restore(g, made, mode="merge")["customers_left_out"] == said
        assert rows(g, "SELECT id FROM customers WHERE energy_customer_id NOT IN (SELECT id FROM energy_customers)") == []
        back = ask(g, "GET", f"/{was['id']}")
        assert {k: back[k] for k in ("name", *LATER)} == {"name": "דפוס מנטה", **LATER}
        assert (back["billing"] or {}).get("customer_number") == (None if taken else "1077")
        assert [h["unit_id"] for h in back["holdings"]] == [g.ids["a6"]]
        assert ask(g, "GET", f"/{now['id']}")["billing"]["customer_number"] == ("1077" if taken else "1078")
    assert ask(g, "GET", f"/{was['id']}/parts")["bills_lost"] is False, "he had none"
    if taken:
        assert ask(g, "POST", f"/{was['id']}/billing", {"revision": back["revision"]})["billing"]["customer_number"] not in (None, "1077")
