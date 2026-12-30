"""RENAME-PLACES-2860, the screen: who is offered "a new name" (`can_rename` of the tree and of a room) is who the server takes one from, for every
built-in role; and the way back of a name that the map took too."""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user, bind, seed_tree
from test_place_names_2860 import API, app, c, give, link_floor, refresh, rows, shown, url, zone  # noqa: F401 - fixtures and helpers

from smplwise.rbac import ROLES

MANAGERS = {"site_admin", "system_admin"}
PLACES = [("floor", "f1"), ("floor", "f2"), ("area", "r12"), ("area", "r9"), ("area", "hall1"), ("area", "yard")]


def offered(c, who: dict[str, str]) -> set[tuple[str, str]] | None:  # noqa: F811
    """What the tree offers a new name for; None when the person has no tree. A room says the same on its own screen."""
    r = c.get(f"{API}/devices/tree", headers=who)
    if r.status_code == 403:
        return None
    out = set()
    for f in r.json()["floors"]:
        out |= {("floor", f["floor_id"])} if f.get("can_rename") else set()
        out |= {("sub_area", s["sub_area_id"]) for s in f.get("sub_areas", []) if s.get("can_rename")}
        for a in f["areas"]:
            one = c.get(f"{API}/devices/areas/{a['area_id']}", headers=who).json()
            assert one.get("can_rename") == a.get("can_rename"), a["area_id"]
            out |= {("area", a["area_id"])} if a.get("can_rename") else set()
    return out


def taken(c, who: dict[str, str], subs: list[str]) -> set[tuple[str, str]]:  # noqa: F811
    """What the server takes a new name for."""
    out = {(k, i) for k, i in PLACES if c.put(url(k, i), json={"name": f"שם {i}"}, headers=who).status_code == 200}
    return out | {("sub_area", s) for s in subs if c.patch(f"{API}/sub-areas/{s}", json={"name": f"שם {s[:6]}"}, headers=who).status_code == 200}


@pytest.fixture()
def world(app, c) -> dict[str, Any]:  # noqa: F811
    ids = seed_tree(c)
    link_floor(app, "f2", ids["floor2"])
    r = c.post(f"{API}/sub-areas", json={"floor_id": "f2", "name": "צפון"})
    sub = r.json()["sub_area_id"]
    assert c.put(f"{API}/sub-areas/rooms", json={"sub_area_id": sub, "area_ids": ["r12", "r9"]}).status_code == 200
    return {**ids, "sub": sub}


def test_every_built_in_role_is_offered_a_name_exactly_where_it_is_taken(settings, app, c, world):  # noqa: F811
    """At the installation. Viewer, operator, the roles of the tenants: nothing is offered and nothing is taken."""
    all_, before = {*PLACES, ("area", "tech"), ("area", "hall2"), ("sub_area", world["sub"])}, shown(app)
    assert {"viewer", "operator", "editor", "tenants_committee", "kiosk", *MANAGERS} <= set(ROLES)
    for role in sorted(ROLES, key=lambda r: r in MANAGERS):  # the managers last: they do change the names
        bind(c, settings, f"u-{role}", role, "installation", "*")
        who = as_user(f"u-{role}")
        seen, took = offered(c, who), taken(c, who, [world["sub"]])
        if role in MANAGERS:
            assert (seen, took) == (all_, {*PLACES, ("sub_area", world["sub"])}), role
            continue
        assert (not seen, took, shown(app)) == (True, set(), before), role
        assert {c.get(url(k, i), headers=who).status_code for k, i in PLACES} == {403}, role
        assert "can_rename" not in c.get(f"{API}/devices/tree", headers=who).text, role


def test_who_manages_one_building_or_one_floor_is_not_offered_it(settings, app, c, world):  # noqa: F811
    """He sees the floor, its sub-area and its rooms, and is offered no name for any of them."""
    before = shown(app)
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO plan_assets(id, floor_id, original_name, mime, sha256, bytes, page_count, storage_path, created_at) VALUES ('pa', ?, 'p.png', 'image/png', 'x', 1, 1, 'x', 'now')", (world["floor2"],))
        conn.execute("INSERT INTO plan_versions(id, floor_id, asset_id, width_px, height_px, image_path, status, created_at, published_at) VALUES ('pv', ?, 'pa', 100, 100, 'x', 'published', 'now', 'now')", (world["floor2"],))
        conn.execute("INSERT INTO map_anchors(id, floor_id, plan_version_id, resource_type, resource_id, x, y, layer_id, effective_from, updated_at) "
                     "SELECT 'a-' || area_id, ?, 'pv', 'ha_entity', MIN(entity_id), 0.4, 0.4, 'sensors', 'now', 'now' FROM ha_entities WHERE area_id IN ('r12', 'r9') GROUP BY area_id", (world["floor2"],))
    for scope, where in (("building", world["building"]), ("floor", world["floor2"])):
        bind(c, settings, f"m-{scope}", "site_admin", scope, where)
        who = as_user(f"m-{scope}")
        f = next(f for f in c.get(f"{API}/devices/tree", headers=who).json()["floors"] if f["floor_id"] == "f2")
        assert ({a["area_id"] for a in f["areas"]}, [x["name"] for x in f["sub_areas"]]) == ({"r12", "r9"}, ["צפון"]), scope
        assert (offered(c, who), taken(c, who, [world["sub"]]), shown(app)) == (set(), set(), before), scope


def test_a_place_on_a_floor_that_is_not_his_is_not_offered(settings, app, c, world):  # noqa: F811
    zone(app, world["floor3"], "חדר 9", "r9")
    bind(c, settings, "manager", "system_admin", "installation", "*")
    r = c.post(f"{API}/access/roles", json={"name": "תוכן", "permissions": ["site.content.configure"], "sensitive": []})
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('d1', 'user', 'dev-manager', ?, 'floor', ?, 'deny', 1, 'test', '2026-01-01T00:00:00Z')", (r.json()["id"], world["floor3"]))
    him = as_user("manager")
    assert offered(c, him) == {("floor", "f1"), ("floor", "f2"), ("area", "r12"), ("area", "hall1"), ("area", "hall2"), ("area", "tech"), ("area", "yard")}, "not the room, and not its sub-area"
    assert taken(c, him, [world["sub"]]) == {("floor", "f1"), ("floor", "f2"), ("area", "r12"), ("area", "hall1"), ("area", "yard")}


def test_only_what_can_take_a_name_is_offered(app, c, world):  # noqa: F811
    """A room that only a device names, and the group of the rooms without a floor."""
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET area_id = 'ghost', area_name = 'רפאים', ha_floor_id = NULL, ha_floor_name = NULL WHERE entity_id = 'light.yard'")
    t = c.get(f"{API}/devices/tree").json()
    assert {("ghost", None), ("yard", True)} <= {(a["area_id"], a.get("can_rename")) for f in t["floors"] for a in f["areas"]}
    assert [f.get("can_rename") for f in t["floors"] if f["floor_id"] not in ("f1", "f2")] == [None]


def test_the_way_back_gives_the_map_the_name_it_had(app, c, world):  # noqa: F811
    z = zone(app, world["floor2"], "חדר ישיבות", "r12")

    def names() -> tuple[str, str]:
        return shown(app)["r12"], rows(app, "SELECT name FROM spatial_zones WHERE id = ?", z)[0][0]

    give(c, "area", "r12", "משרד הנהלה", with_map=True)
    assert names() == ("משרד הנהלה", "משרד הנהלה")
    give(c, "area", "r12", None, with_map=True, map_name="חדר ישיבות")
    assert names() == ("חדר 12", "חדר ישיבות")
    give(c, "floor", "f2", "קומת הנהלה", with_map=True, map_name="  קומה ב ")
    assert (shown(app)["f2"], rows(app, "SELECT name FROM floors WHERE id = ?", world["floor2"])) == ("קומת הנהלה", [("קומה ב",)])
    last = [r[0] for r in rows(app, "SELECT details_json FROM audit_log WHERE action = 'floor.update' ORDER BY rowid DESC LIMIT 1")]
    assert "קומה ב" in last[0]
    assert c.put(url("area", "r12"), json={"name": "א", "map_name": "ב"}).status_code == 422, "a name for the map without the map"
    assert c.put(url("area", "r12"), json={"name": "א", "with_map": True, "map_name": "\u200f"}).status_code == 422
