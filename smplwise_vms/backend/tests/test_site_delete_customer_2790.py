"""SITE-DELETE-CUSTOMER-2790 (docs/changes/SITE-DELETE-CUSTOMER-2790.md): a floor goes from the tree of the site while customers have places in it.

Nobody is left with a place that is not there, and no account, bill or reading goes with the floor: while somebody holds a place the floor
stays and the answer names the customer. Afterwards nothing brings a stay back to it - not the undo of a turnover, not a date by hand, not a
backup that is merged. Every name and number is invented."""
from __future__ import annotations

import json
from types import SimpleNamespace

import pytest
from conftest import as_user
from tenants_gate_world import API, set_switch
from test_customer_doors_2780 import account_of, at, bill, g, meter, role, tariff  # noqa: F401 (g: the world of the two doors)
from test_customer_restore_merge_2790 import archive
from test_customer_review_2790 import SINCE, URL, YESTERDAY, ask, card, days, drop, listed
from test_customer_turnover_2780 import NEW, OLD, codes, w  # noqa: F401 (w: Dana leaves A-5 and Noam enters)

from smplwise.services import backup, customers


def floor_goes(g, floor: str = "floor2", user: str | None = None, expect: int = 409, force: bool = True) -> dict:  # noqa: F811
    r = g.c.delete(f"{API}/floors/{g.ids[floor]}" + ("?force=true" if force else ""), headers=as_user(user) if user else {})
    assert r.status_code == expect, f"{r.status_code} {r.text}"
    return r.json() if r.content else {}


def everything(world) -> dict[str, list]:
    """Every row of the installation but the log."""
    with world.db.connection(mode="read") as conn:
        names = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall()]
        return {t: sorted(str(tuple(r)) for r in conn.execute(f'SELECT * FROM "{t}"').fetchall()) for t in names if t != "audit_log"}


def money(world) -> dict[str, list]:
    return {t: rows for t, rows in everything(world).items() if t.startswith(("energy_", "water_"))}


def nobody_in_the_air(world) -> None:
    """No stay of today or later stands on a unit, a floor or a building that was removed."""
    with world.db.connection(mode="read") as conn:
        lost = conn.execute("SELECT c.id, h.starts_on, h.ends_on FROM customer_holdings h JOIN customers c ON c.id = h.customer_id LEFT JOIN tenant_units u ON u.id = h.unit_id "
                            "LEFT JOIN floors f ON f.id = COALESCE(h.floor_id, u.floor_id) LEFT JOIN buildings b ON b.id = f.building_id "
                            "WHERE (h.ends_on IS NULL OR h.ends_on >= ?) AND (u.deleted_at IS NOT NULL OR f.id IS NULL OR f.deleted_at IS NOT NULL OR b.deleted_at IS NOT NULL)",
                            (customers._today(conn),)).fetchall()
        assert [tuple(r) for r in lost] == []
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []


# ================================================================ while somebody holds a place

@pytest.mark.parametrize("force", [False, True])
@pytest.mark.parametrize("place", ["unit", "later", "floor"])
def test_a_floor_somebody_holds_a_place_in_stays_and_the_answer_names_the_customer(g, place, force):  # noqa: F811
    bill(g, "Ofek Studio", place=at(g, floor="floor2", starts_on=SINCE) if place == "floor" else at(g, "a7", starts_on="2027-03-01" if place == "later" else SINCE))
    base = everything(g)
    r = floor_goes(g, force=force)
    assert r["code"] == "floor_held" and r["details"]["customers"] == ["Ofek Studio"] and "Ofek Studio" in r["user_message"]
    assert everything(g) == base


def test_the_accounts_of_the_electricity_and_the_water_stay_as_they_are(g):  # noqa: F811
    bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE), accounts=[
        {"medium": "electricity", "meter_ids": [meter(g, "Office 7", "a7")], "tariff_id": tariff(g)},
        {"medium": "water", "meter_ids": [meter(g, "Water 7", "a7", medium="water")], "tariff_id": tariff(g, "water")}])
    base = everything(g)
    floor_goes(g)
    assert everything(g) == base and len(account_of(g)) == len(account_of(g, "water")) == 1


def test_two_customers_are_both_named_and_one_that_left_is_not(g):  # noqa: F811
    for unit, name in (("a6", "Ofek Studio"), ("a7", "Inbar Print")):
        bill(g, name, place=at(g, unit, starts_on=SINCE))
    ask(g, "POST", URL, {"name": "Noam Tal", "holdings": [{"unit_id": g.ids["a8"], "starts_on": SINCE, "ends_on": YESTERDAY}]}, expect=201)
    r = floor_goes(g)
    assert r["details"]["customers"] == ["Ofek Studio", "Inbar Print"] and "Noam Tal" not in r["user_message"]


def test_whoever_keeps_the_site_alone_is_not_told_the_name(g):  # noqa: F811
    bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE))
    role(g, "vera", ["map.read", "site.content.configure"], scope=("building", g.ids["building"]))
    r = floor_goes(g, user="vera")
    assert r["code"] == "floor_held" and "Ofek" not in json.dumps(r) and r["details"]["customers"] == []


def test_the_building_and_the_site_wait_for_their_floors(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, floor="floor_b1", starts_on=SINCE))["customer"]["id"]
    building = f"{API}/buildings/{g.ids['building_b']}"
    assert ask(g, "DELETE", building, expect=409)["code"] == "has_children"
    floor_goes(g, "floor_b1")
    now = card(g, own)
    ask(g, "PATCH", f"{URL}/{own}/holdings/{now['holdings'][0]['id']}", {"revision": now["revision"], "ends_on": YESTERDAY})
    floor_goes(g, "floor_b1", expect=204)
    ask(g, "DELETE", building, expect=204)
    nobody_in_the_air(g)
    held = card(g, own)["holdings"]
    assert [(h["building_name"], h["ends_on"], h["running"]) for h in held] == [("מגדל הדקל", YESTERDAY, False)], "where the customer was is still told"


def test_an_empty_floor_of_the_structure_screen_says_who_has_all_of_it(g):  # noqa: F811
    made = ask(g, "POST", f"{API}/tenants/buildings/{g.ids['building']}/floors", {"name": "Floor 9", "level": 9}, expect=201)["floor"]["id"]
    g.ids["floor9"] = made
    bill(g, "Ofek Studio", place=at(g, floor="floor9", starts_on=SINCE))
    r = ask(g, "DELETE", f"{API}/tenants/floors/{made}", expect=409)
    assert r["code"] == "floor_held" and "Ofek Studio" in r["user_message"]
    nobody_in_the_air(g)


# ================================================================ while the customers are switched off

@pytest.mark.parametrize(("place", "left"), [("unit", [("7", SINCE, YESTERDAY)]), ("floor", [(None, SINCE, YESTERDAY)]), ("later", [])])
def test_while_the_customers_are_off_nobody_is_asked_and_nobody_stays_behind(g, place, left):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, floor="floor2", starts_on=SINCE) if place == "floor" else at(g, "a7", starts_on="2027-03-01" if place == "later" else SINCE),
               **({"accounts": [{"medium": "electricity", "meter_ids": [meter(g, "Office 7", "a7")], "tariff_id": tariff(g)}]} if place == "unit" else {}))["customer"]["id"]
    set_switch(g.db, "customers.enabled", False)
    base = money(g)
    floor_goes(g, expect=204)
    assert money(g) == base, "the accounts go on as they were"
    set_switch(g.db, "customers.enabled", True)
    nobody_in_the_air(g)
    assert days(g, own) == left and listed(g)["Ofek Studio"]["places"] == []
    assert g.rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customers.holding.floor_removed' AND resource_id = ?", own) == [{"n": 1}]


def test_a_refusal_after_the_question_about_the_customers_ends_nobodys_stay(g):  # noqa: F811
    """Off, a floor with things on its map is still refused first, and then the stay goes on."""
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE))["customer"]["id"]
    from smplwise.services import catalog_store

    g.patch.setattr(catalog_store, "floor_anchor_count", lambda conn, floor_id: 1)
    set_switch(g.db, "customers.enabled", False)
    assert floor_goes(g, force=False)["code"] == "has_anchors"
    set_switch(g.db, "customers.enabled", True)
    assert days(g, own) == [("7", SINCE, None)]


# ================================================================ after a turnover

@pytest.fixture()
def left(w):  # noqa: F811
    """Dana left A-5 and nobody entered; the final bill is a draft. The floor is gone since."""
    w.floor = w.ids["floor2"]
    w.turned = w.save(accept=True, ends_on="2026-09-14", starts_on=None, next=None)
    w.ask("DELETE", f"{API}/floors/{w.floor}?force=true", expect=204)
    return w


def test_whoever_entered_holds_the_floor(w):  # noqa: F811
    w.save()
    base = everything(w)
    r = w.ask("DELETE", f"{API}/floors/{w.ids['floor2']}?force=true", expect=409)
    assert r["details"]["customers"] == [NEW] and OLD not in r["user_message"]
    assert everything(w) == base


def test_the_final_draft_of_whoever_left_is_there_and_is_issued(left):
    draft = next(b for b in left.bills(left.old) if b["state"] == "draft")
    assert left.issue(draft)["state"] == "issued"
    assert [a["status"] for a in left.accounts(left.old)] == ["paused"]
    assert left.ask("GET", f"{URL}/{left.old['id']}")["holdings"][0]["ends_on"] == "2026-09-14"
    nobody_in_the_air(left)


def test_the_undo_does_not_bring_anybody_back_to_a_place_that_is_gone(left):
    base = everything(left)
    said = left.ask("GET", left.url())["items"][0]["undo"]
    assert said["possible"] is False and codes(said["why"]) == ["changed_since"]
    r = left.undo(left.turned, expect=409)
    assert r["code"] == "turnover_kept" and codes(r["details"]["why"]) == ["changed_since"]
    assert everything(left) == base
    nobody_in_the_air(left)


def test_nobody_enters_a_place_that_is_gone(left):
    p = left.preview(starts_on="2026-09-16")
    assert "place_gone" in codes(p["blockers"]) and p["ready"] is False
    left.save(starts_on="2026-09-16", accept=True, expect=409)
    nobody_in_the_air(left)


def test_a_removed_unit_is_no_place_for_an_undo_either(w):  # noqa: F811
    turned = w.save(accept=True, ends_on="2026-09-14", starts_on=None, next=None)
    with w.db.connection() as conn:  # its people were moved out by hand
        conn.execute("UPDATE tenant_units SET deleted_at = 'x' WHERE id = ?", (w.ids["a5"],))
    assert codes(w.undo(turned, expect=409)["details"]["why"]) == ["changed_since"]
    nobody_in_the_air(w)


# ================================================================ a date by hand

@pytest.mark.parametrize("way", ["floor", "unit"])
@pytest.mark.parametrize("until", [None, "2027-05-01"])
def test_a_date_by_hand_does_not_reach_into_a_place_that_is_gone(g, way, until):  # noqa: F811
    own = ask(g, "POST", URL, {"name": "Ofek Studio", "holdings": [{"unit_id": g.ids["a7"], "starts_on": SINCE, "ends_on": "2026-11-30"}]}, expect=201)
    if way == "floor":
        floor_goes(g, expect=204)
    else:
        drop(g, "a7")
    now = card(g, own["id"])
    stay = f"{URL}/{own['id']}/holdings/{now['holdings'][0]['id']}"
    r = ask(g, "PATCH", stay, {"revision": now["revision"], "ends_on": until}, expect=409)
    assert r["code"] == "customer_place_gone" and card(g, own["id"]) == now
    ask(g, "PATCH", stay, {"revision": now["revision"], "ends_on": "2026-10-31"})  # a day that was typed wrong is still corrected
    assert days(g, own["id"]) == [("7", SINCE, "2026-10-31")]


# ================================================================ backups

def put_back(world, path, mode: str) -> dict:
    with world.db.connection() as conn:
        out = backup.restore(getattr(world, "g", world).settings, conn, path, mode=mode)
    set_switch(world.db, "customers.enabled", True)
    return out


def test_a_backup_after_the_floor_went_brings_the_same_back(left):
    path = archive(left)
    base = {t: rows for t, rows in everything(left).items() if t.startswith(("customer", "energy_a", "energy_b", "energy_c", "water_", "tenant_u", "floors"))}
    for mode in ("replace", "merge"):
        put_back(left, path, mode)
        now = everything(left)
        assert {t: now[t] for t in base} == base, mode
        nobody_in_the_air(left)


@pytest.mark.parametrize("way", ["floor", "unit", "whole floor"])
def test_a_merge_does_not_put_a_customer_back_into_a_place_that_is_gone(g, way):  # noqa: F811
    """The backup knows a customer of the place who is not here any more; the place went since."""
    world = SimpleNamespace(g=g, db=g.db)
    place = {"floor_id": g.ids["floor2"]} if way == "whole floor" else {"unit_id": g.ids["a7"]}
    before = ask(g, "POST", URL, {"name": "Ofek Studio", "holdings": [{**place, "starts_on": SINCE}, {"unit_id": g.ids["a10"], "starts_on": SINCE}]}, expect=201)
    path = archive(world)
    with g.db.connection() as conn:
        conn.execute("DELETE FROM customers WHERE id = ?", (before["id"],))
    if way == "unit":
        drop(g, "a7")
    else:
        floor_goes(g, expect=204)
    said = put_back(world, path, "merge")
    assert said["customers_left_out"] == {"holdings": 1}
    nobody_in_the_air(g)
    assert days(g, before["id"]) == [("10", SINCE, None)], "the customer comes in, with the place that is there"


def test_a_merge_keeps_the_days_that_were_over_in_a_place_that_is_gone(g):  # noqa: F811
    world = SimpleNamespace(g=g, db=g.db)
    before = ask(g, "POST", URL, {"name": "Ofek Studio", "holdings": [{"unit_id": g.ids["a7"], "starts_on": SINCE, "ends_on": YESTERDAY}]}, expect=201)
    path = archive(world)
    with g.db.connection() as conn:
        conn.execute("DELETE FROM customers WHERE id = ?", (before["id"],))
    floor_goes(g, expect=204)
    assert put_back(world, path, "merge")["customers_left_out"] == {}
    assert days(g, before["id"]) == [("7", SINCE, YESTERDAY)]


def test_the_backup_from_before_brings_the_floor_and_the_customer_together(g):  # noqa: F811
    world = SimpleNamespace(g=g, db=g.db)
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE))["customer"]["id"]
    path = archive(world)
    set_switch(g.db, "customers.enabled", False)
    floor_goes(g, expect=204)
    put_back(world, path, "replace")
    nobody_in_the_air(g)
    assert days(g, own) == [("7", SINCE, None)] and floor_goes(g)["code"] == "floor_held"


@pytest.mark.parametrize("table", ["tenant_units", "floors"])
def test_a_backup_from_before_the_customers_in_which_the_place_was_removed(g, table):  # noqa: F811
    """The customers of today stay, and the places are the backup's."""
    from test_customer_restore_2790 import archive as older

    ids = {"tenant_units": g.ids["a7"], "floors": g.ids["floor2"]}

    def removed(at: str | None) -> None:
        with g.db.connection() as conn:
            conn.execute(f"UPDATE {table} SET deleted_at = ? WHERE id = ?", (at, ids[table]))

    removed("2026-12-01T10:00:00Z")
    path = older(g, "2.78")
    removed(None)
    own = ask(g, "POST", URL, {"name": "Ofek Studio", "holdings": [{"unit_id": g.ids["a7"], "starts_on": SINCE}, {"unit_id": g.ids["a10"], "starts_on": SINCE}]}, expect=201)["id"]
    put_back(SimpleNamespace(g=g, db=g.db), path, "replace")
    nobody_in_the_air(g)
    assert sorted(days(g, own)) == [("10", SINCE, None), ("7", SINCE, YESTERDAY)]
