"""RENAME-PLACES-2860 (owner request 29.12): a name of our own for a floor or a room of the home platform. RED until the server part is written.

- the name is kept here by the id of the place; every refresh of the platform's lists keeps it, and nothing is written to the platform;
- the name is decided in one place: the tree, the devices of the room and the lists read it with no change of their own;
- one step gives the platform's name back; a name that changed there meanwhile is told, and never takes ours away;
- what is worked out from a name (which switches are suggested for protection, the mapping assistant, the floor of a meter, the room of the plan) reads
  the platform's name, so giving a name changes none of it;
- the same name is refused on one floor only; two rooms the platform itself calls the same are left alone;
- the linked floor or room of the map takes the name in the same step, both or none;
- the backup holds the names; site.content.configure on every site; audited.
"""
from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_guard_2830 import _link, _off, _zone, w  # noqa: F401 - the people and the buildings of the place check

from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import backup, ha_client, ha_sync, mapping_auto, meter_places, meter_totals, place_guard, plan_area_links, switch_protection
from smplwise.services import home_mapping_store as mapping

API = "/api/v1"
FLOORS = [{"floor_id": "f1", "name": "קומה 1", "level": 1}, {"floor_id": "f2", "name": "קומה 2", "level": 2}]
AREAS = [("r12", "חדר 12", "f2"), ("r9", "חדר 9", "f2"), ("hall1", "מסדרון", "f1"), ("hall2", "מסדרון ב", "f2"), ("tech", "חדר טכני", "f1"), ("yard", "חצר", None)]


def ent(eid: str, area: str) -> dict[str, Any]:
    return {"entity_id": eid, "id": f"reg-{eid}", "unique_id": eid, "platform": "demo", "area_id": area, "name": eid.split(".")[1]}


ENTS = [ent(f"light.{a}", a) for a, _, _ in AREAS] + [ent("switch.tech", "tech"), ent("switch.r9", "r9")]


def refresh(c: TestClient, names: dict[str, str] | None = None, ents: list[dict[str, Any]] | None = None, drop: tuple[str, ...] = ()) -> dict[str, Any]:
    """The platform's lists as it holds them now: its own names, whatever ours are."""
    said = names or {}
    r = c.post(f"{API}/ha/dev/registry", json={
        "entities": ents or ENTS, "devices": [],
        "areas": [{"area_id": a, "name": said.get(a, n), "floor_id": f} for a, n, f in AREAS if a not in drop],
        "floors": [{**f, "name": said.get(f["floor_id"], f["name"])} for f in FLOORS]})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture()
def app(settings):
    a = create_app(settings)
    with TestClient(a) as c:
        refresh(c)
        yield a


@pytest.fixture()
def c(app):
    return TestClient(app)


def url(kind: str, pid: str) -> str:
    return f"{API}/place-names/{kind}/{pid}"


def give(c: TestClient, kind: str, pid: str, name: str | None, **more: Any) -> dict[str, Any]:
    r = c.put(url(kind, pid), json={"name": name, **more})
    assert r.status_code == 200, r.text
    return r.json()


def rows(app, sql: str, *args: Any) -> list[tuple[Any, ...]]:
    with app.state.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute(sql, args)]


def shown(app) -> dict[str, str]:
    """Every name a screen reads out of the mirror, of the places and beside their devices."""
    out = dict(rows(app, "SELECT area_id, name FROM ha_areas UNION ALL SELECT floor_id, name FROM ha_floors"))
    for area, name, floor, floor_name in rows(app, "SELECT area_id, area_name, ha_floor_id, ha_floor_name FROM ha_entities"):
        assert name == out.get(area, name), area
        assert floor_name == out.get(floor), floor
    return out


def tree_names(c: TestClient) -> dict[str, str]:
    t = c.get(f"{API}/devices/tree").json()
    return {f["floor_id"]: f["name"] for f in t["floors"]} | {a["area_id"]: a["name"] for f in t["floors"] for a in f["areas"]}


# ---------------------------------------------------------------- giving a name, and a refresh

def test_a_room_and_a_floor_take_our_name_at_once_and_every_list_reads_it(app, c):
    give(c, "area", "r12", "  משרד הנהלה ")
    give(c, "floor", "f2", "קומת הנהלה")
    assert shown(app) | {"r12": "משרד הנהלה", "f2": "קומת הנהלה"} == shown(app)
    assert {k: tree_names(c)[k] for k in ("r12", "f2", "r9")} == {"r12": "משרד הנהלה", "f2": "קומת הנהלה", "r9": "חדר 9"}
    assert c.get(f"{API}/devices/areas/r12").json()["area"]["name"] == "משרד הנהלה"


def test_a_refresh_keeps_our_name_and_is_no_change(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    give(c, "floor", "f2", "קומת הנהלה")
    before = shown(app)
    assert refresh(c)["changed"] is False, "a refresh that brought nothing new moves nothing on a screen"
    assert shown(app) == before


def test_a_new_device_of_the_room_reads_our_name_from_its_first_moment(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    refresh(c, ents=[*ENTS, ent("light.new", "r12")])
    assert rows(app, "SELECT area_name FROM ha_entities WHERE entity_id = 'light.new'") == [("משרד הנהלה",)]


def test_a_name_given_while_a_refresh_is_writing_is_not_lost(app, c):
    """The refresh wrote the devices by the lists it had, the person gave the name (or gave it back), and then it writes the places."""
    areas = [{"area_id": a, "name": n, "floor_id": f} for a, n, f in AREAS]
    for name, want in (("משרד הנהלה", "משרד הנהלה"), (None, "חדר 12")):
        with app.state.db.connection() as conn:
            before = [dict(r) for r in conn.execute("SELECT area_id, name, floor_id FROM ha_areas")]
            maps = ha_client.registry_maps(ENTS, [], before, FLOORS)
        give(c, "area", "r12", name)
        with app.state.db.connection() as conn:
            ha_sync.apply_registry(conn, maps)
            ha_sync.apply_structure(conn, areas, FLOORS)
        assert shown(app)["r12"] == want


def test_a_list_that_failed_keeps_both_names(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    with app.state.db.connection() as conn:
        ha_sync.apply_structure(conn, None, FLOORS)
    assert shown(app)["r12"] == "משרד הנהלה"
    assert c.get(url("area", "r12")).json()["source"] == "חדר 12"


# ---------------------------------------------------------------- the platform's name

def test_the_name_of_the_platform_is_told_and_comes_back(app, c):
    assert c.get(url("area", "r12")).json() | {"name": "חדר 12", "source": "חדר 12", "renamed": False, "source_was": None, "floor_name": "קומה 2"} == c.get(url("area", "r12")).json()
    told = give(c, "area", "r12", "משרד הנהלה")
    assert (told["name"], told["source"], told["renamed"]) == ("משרד הנהלה", "חדר 12", True)
    back = give(c, "area", "r12", None)
    assert (back["name"], back["source"], back["renamed"]) == ("חדר 12", "חדר 12", False)
    assert shown(app)["r12"] == "חדר 12"
    refresh(c, {"r12": "חדר 12 מזרח"})
    assert shown(app)["r12"] == "חדר 12 מזרח", "without a name of ours the room follows the platform again"


def test_typing_the_platforms_own_name_is_giving_it_back(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    assert give(c, "area", "r12", "חדר 12")["renamed"] is False
    assert rows(app, "SELECT * FROM place_names") == []


def test_a_name_that_changed_in_the_platform_is_told_and_does_not_take_ours(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    refresh(c, {"r12": "חדר 12 מזרח"})
    told = c.get(url("area", "r12")).json()
    assert (told["name"], told["source"], told["source_was"]) == ("משרד הנהלה", "חדר 12 מזרח", "חדר 12")
    assert give(c, "area", "r12", "לשכה")["source_was"] is None, "a name given after it was told is given against the new one"


def test_a_room_that_is_gone_keeps_its_name_for_when_it_is_back(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    refresh(c, drop=("r12",))
    assert c.get(url("area", "r12")).status_code == 404
    refresh(c)
    assert shown(app)["r12"] == "משרד הנהלה"


# ---------------------------------------------------------------- the same name twice

def test_the_same_name_is_refused_on_one_floor_and_taken_on_another(app, c):
    r = c.put(url("area", "r12"), json={"name": " מסדרון  ב"})
    assert (r.status_code, r.json()["code"]) == (409, "place_name_taken")
    assert shown(app)["r12"] == "חדר 12"
    give(c, "area", "hall2", "מסדרון")
    assert [shown(app)[x] for x in ("hall1", "hall2")] == ["מסדרון", "מסדרון"]
    assert c.put(url("floor", "f1"), json={"name": "קומה 2"}).status_code == 409


def test_a_pair_the_platform_made_is_neither_refused_nor_changed(app, c):
    refresh(c, {"r9": "חדר 12"})
    assert [shown(app)[x] for x in ("r9", "r12")] == ["חדר 12", "חדר 12"]
    give(c, "area", "r9", "חדר 9 א")
    assert give(c, "area", "r9", None)["name"] == "חדר 12", "the platform's own name always comes back"


# ---------------------------------------------------------------- what is worked out from a name

def suggested(app) -> set[tuple[Any, ...]]:
    return set(rows(app, "SELECT entity_id, category, rule, source, reviewed FROM device_bulk_protected"))


def test_a_name_neither_adds_nor_removes_the_protection_of_a_switch(app, c):
    before = suggested(app)
    assert {r[0] for r in before} == {"switch.tech"}, "the platform's name says a technical room"
    give(c, "area", "tech", "משרד 7")
    give(c, "area", "r9", "חדר משאבות")
    refresh(c)
    assert suggested(app) == before
    refresh(c, ents=[*ENTS, ent("switch.tech_new", "tech"), ent("switch.r9_new", "r9")])
    assert {r[0] for r in suggested(app)} == {"switch.tech", "switch.tech_new"}, "a new switch is judged by the platform's name as well"


def test_a_newer_classifier_judges_by_the_platforms_name_as_well(app, c, monkeypatch):
    before = suggested(app)
    give(c, "area", "r9", "חדר משאבות")
    monkeypatch.setattr(switch_protection, "CLASSIFIER_VERSION", switch_protection.CLASSIFIER_VERSION + 1)
    refresh(c)
    assert suggested(app) == before


def test_the_mapping_assistant_reads_the_platforms_names(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    give(c, "floor", "f2", "קומת הנהלה")
    with app.state.db.connection(mode="read") as conn:
        assert {r["area_id"]: r["name"] for r in mapping.platform_areas(conn)}["r12"] == "חדר 12"
        assert {r["floor_id"]: r["name"] for r in mapping.platform_floors(conn)}["f2"] == "קומה 2"
    ids = seed_tree(c)
    items = c.get(f"{API}/sites/{ids['site']}/mapping").json()["items"]
    assert {"חדר 12", "קומה 2"} <= {x["name"] for k in ("areas", "floors") for x in items[k]}


def test_the_job_of_the_mapping_reads_the_same_names(app, c):
    ids = seed_tree(c)
    give(c, "area", "r12", "משרד הנהלה")
    give(c, "floor", "f2", "קומת הנהלה")
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO home_mapping_versions(site_id, number, kind, state_json, rows_before_json, rows_after_json, created_at) VALUES (?, 1, 'apply', '{}', '{}', '{}', ?)", (ids["site"], now_iso()))
        snap = mapping_auto._snapshot(conn, ids["site"], "{}", "{}")
    assert {"חדר 12", "קומה 2"} <= {i.name for i in snap.items}


def test_a_meter_stays_on_its_floor_when_one_of_the_two_floors_takes_another_name(app, c):
    def floors(**names: str) -> dict[str, str | None]:
        with app.state.db.connection(mode="read") as conn:
            return meter_places.home_floors(conn, names)

    assert floors(p2="קומה 2", p9="מרתף") == {"p2": "f2"}
    give(c, "floor", "f2", "קומת הנהלה")
    assert floors(p2="קומה 2") == {"p2": "f2"}, "the floor of the map kept its name"
    assert floors(p2="קומת הנהלה") == {"p2": "f2"}, "and when both took it"
    scope = SimpleNamespace(places={"m": {"floor_id": "p2", "home_floor_id": "f2"}, "n": {"floor_id": "p9"}, "k": {"floor_id": "p3", "home_floor_id": None}},
                            known=[{"id": i, "floor_id": None, "floor_name": None} for i in "mnk"])
    assert meter_totals.floor_keys(scope) == {"m": "f2", "n": "place:p9", "k": "place:p3"}


@pytest.mark.parametrize("linked", [True, False])
def test_names_that_moved_up_by_one_floor_mix_no_two_floors(app, c, linked):
    ids = seed_tree(c)
    one, two = ids["floor2"], ids["floor3"]
    if linked:
        link_floor(app, "f1", one)
        link_floor(app, "f2", two)

    def floors(*names: str) -> list[str | None]:
        with app.state.db.connection(mode="read") as conn:
            got = meter_places.home_floors(conn, dict(zip((one, two), names)))
        return [got[one], got[two]]

    assert floors("קומה 1", "קומה 2") == ["f1", "f2"]
    give(c, "floor", "f2", "קומה 3")
    give(c, "floor", "f1", "קומה 2")
    if linked:
        assert floors("קומה 1", "קומה 2") == ["f1", "f2"], "the map kept its names"
        assert floors("קומה 2", "קומה 3") == ["f1", "f2"], "the map took them too"
    else:
        assert floors("קומה 1", "קומה 2") == ["f1", None], "the name leads to two floors: it is listed by itself, and the browser is told so"
        assert floors("קומה 2", "קומה 3") == [None, "f2"]


def test_a_floor_that_is_linked_is_nobody_elses_by_its_name(app, c):
    ids = seed_tree(c)
    link_floor(app, "f1", ids["floor2"])

    def floors() -> dict[str, str | None]:
        with app.state.db.connection(mode="read") as conn:
            return meter_places.home_floors(conn, {ids["floor2"]: "קומה 1", ids["floor3"]: "גלריה"})

    assert floors() == {ids["floor2"]: "f1"}
    give(c, "floor", "f1", "גלריה")
    assert floors() == {ids["floor2"]: "f1", ids["floor3"]: None}, "told as none, so the browser does not look for it by the name either"
    with app.state.db.connection() as conn:
        conn.execute("UPDATE floors SET deleted_at = ? WHERE id = ?", (now_iso(), ids["floor2"]))
    with app.state.db.connection(mode="read") as conn:
        assert meter_places.home_floors(conn, {ids["floor3"]: "גלריה"}) == {ids["floor3"]: "f1"}, "a link to a floor that is gone holds nothing"


def test_the_tree_tells_which_floor_of_the_map_has_the_platforms_name(app, c):
    """The section of the building puts a floor that nobody linked on the floor of the map that has its name."""
    ids = seed_tree(c)
    theirs = rows(app, "SELECT name FROM floors WHERE id = ?", ids["floor2"])[0][0]
    refresh(c, {"f2": theirs})

    def told() -> list[Any]:
        return [f.get("map_floors") for f in c.get(f"{API}/devices/tree").json()["floors"] if f["floor_id"] == "f2"]

    assert told() == [None], "the names are the same: nothing to tell"
    give(c, "floor", "f2", "קומת הנהלה")
    assert told() == [[ids["floor2"]]]
    give(c, "floor", "f2", None)
    assert told() == [None]


def test_the_room_of_the_plan_is_suggested_by_either_name(app, c):
    ids = seed_tree(c)
    for name in ("חדר 12", "משרד הנהלה"):
        zone(app, ids["floor2"], name)
    give(c, "area", "r12", "משרד הנהלה")
    with app.state.db.connection(mode="read") as conn:
        got = {r["zone_name"]: (r["suggestion"] or {}).get("area_id") for r in plan_area_links.table(conn)["rows"]}
    assert "r12" in got.values()
    assert got["משרד הנהלה"] == "r12" or got["חדר 12"] == "r12"


def test_the_rooms_are_in_the_order_of_the_number_in_the_name_that_is_shown(app, c):
    r = c.post(f"{API}/sub-areas", json={"floor_id": "f2", "name": "צפון"}).json()["sub_area_id"]
    c.put(f"{API}/sub-areas/rooms", json={"sub_area_id": r, "area_ids": ["r12", "r9"]})

    def order() -> list[str]:
        f2 = next(f for f in c.get(f"{API}/devices/tree").json()["floors"] if f["floor_id"] == "f2")
        return f2["sub_areas"][0]["area_ids"]

    assert order() == ["r9", "r12"]
    give(c, "area", "r9", "חדר 30")
    assert order() == ["r12", "r9"]


# ---------------------------------------------------------------- the map

def zone(app, floor: str, name: str, area: str | None = None) -> str:
    zid = f"z{abs(hash((floor, name))) % 10**8}"
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO spatial_zones(id, floor_id, name, kind, polygon_json, ha_area_id, revision, created_at, updated_at) VALUES (?, ?, ?, 'room', '[]', ?, 1, ?, ?)", (zid, floor, name, area, now_iso(), now_iso()))
    return zid


def link_floor(app, ha_floor: str, floor: str) -> None:
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO home_floor_links(ha_floor_id, floor_id, updated_at) VALUES (?, ?, ?)", (ha_floor, floor, now_iso()))


def test_the_linked_room_and_floor_of_the_map_take_the_name_in_the_same_step(app, c):
    ids = seed_tree(c)
    z = zone(app, ids["floor2"], "חדר 12", "r12")
    link_floor(app, "f2", ids["floor2"])
    told = c.get(url("area", "r12")).json()["map"]
    assert (told["name"], told["together"]) == ("חדר 12", True)
    give(c, "area", "r12", "משרד הנהלה", with_map=True)
    assert rows(app, "SELECT name, revision FROM spatial_zones WHERE id = ?", z) == [("משרד הנהלה", 2)], "an editor that is open on the map sees that the room changed"
    give(c, "floor", "f2", "קומת הנהלה", with_map=True)
    assert rows(app, "SELECT name FROM floors WHERE id = ?", ids["floor2"]) == [("קומת הנהלה",)]
    give(c, "area", "r12", None, with_map=True)
    assert rows(app, "SELECT name FROM spatial_zones WHERE id = ?", z) == [("חדר 12",)]


def test_names_that_differ_today_stay_apart_unless_asked(app, c):
    ids = seed_tree(c)
    z = zone(app, ids["floor2"], "לשכת המנכ״ל", "r12")
    assert c.get(url("area", "r12")).json()["map"]["together"] is False
    give(c, "area", "r12", "משרד הנהלה")
    assert rows(app, "SELECT name FROM spatial_zones WHERE id = ?", z) == [("לשכת המנכ״ל",)]


def test_a_place_of_several_rooms_on_the_map_is_not_offered_as_one(app, c):
    ids = seed_tree(c)
    for f in ("floor2", "floor3"):
        zone(app, ids[f], "חדר 12", "r12")
    assert c.get(url("area", "r12")).json()["map"] is None
    assert c.put(url("area", "r12"), json={"name": "משרד", "with_map": True}).status_code == 409
    assert shown(app)["r12"] == "חדר 12", "both or none"


def test_a_person_with_a_place_of_his_own_rules_names_a_room_and_the_map_together(w):  # noqa: F811
    """The place check of the map's writes (PLACE-GUARD-2830) is held around both names: they are kept together, and what he may do stays as it was."""
    zone = _zone(w, "a")
    assert _link(w, zone, "lobby")("lead").status_code in (200, 201)
    assert _off(w, "near", "light.lobby") == 403
    name = lambda: w["c"].get(url("area", "lobby")).json()["name"]  # noqa: E731
    on_map = lambda: next(z["name"] for z in w["c"].get(f"{API}/floors/{w['a']}/zones").json()["zones"] if z["id"] == zone["id"])  # noqa: E731
    r = w["c"].put(url("area", "lobby"), json={"name": "כניסה ראשית", "with_map": True}, headers=as_user("near"))
    assert r.status_code == 200, r.text
    assert (name(), on_map(), _off(w, "near", "light.lobby")) == ("כניסה ראשית", "כניסה ראשית", 403)


def test_a_refusal_of_the_place_check_takes_both_names_back(w, monkeypatch):  # noqa: F811
    zone = _zone(w, "a")
    assert _link(w, zone, "lobby")("lead").status_code in (200, 201)
    before = w["c"].get(url("area", "lobby")).json()["name"]
    monkeypatch.setattr(place_guard.PlaceGuard, "freed", lambda self: ("devices.control", "light.lobby"))
    r = w["c"].put(url("area", "lobby"), json={"name": "כניסה ראשית", "with_map": True}, headers=as_user("near"))
    assert (r.status_code, r.json()["details"]["reason"]) == (403, "place_kept"), r.text
    assert w["c"].get(url("area", "lobby")).json()["name"] == before
    assert next(z["name"] for z in w["c"].get(f"{API}/floors/{w['a']}/zones").json()["zones"] if z["id"] == zone["id"]) == zone["name"]


def test_a_place_is_named_by_who_manages_the_content_of_every_floor_it_stands_on(settings, app, c):
    ids = seed_tree(c)
    link_floor(app, "f2", ids["floor2"])  # r9 is on the floor by its platform floor alone
    zone(app, ids["floor2"], "חדר 12", "r12")
    zone(app, ids["floor3"], "מסדרון", "hall1")
    zone(app, ids["floor2"], "מסדרון", "hall1")
    bind(c, settings, "manager", "system_admin", "installation", "*")
    r = c.post(f"{API}/access/roles", json={"name": "תוכן", "permissions": ["site.content.configure"], "sensitive": []})
    assert r.status_code in (200, 201), r.text
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('d1', 'user', 'dev-manager', ?, 'floor', ?, 'deny', 1, 'test', '2026-01-01T00:00:00Z')", (r.json()["id"], ids["floor2"]))
    him, before = as_user("manager"), shown(app)
    for kind, pid in (("floor", "f2"), ("floor", "f1"), ("area", "r12"), ("area", "r9"), ("area", "hall1")):  # f1 is linked to none, and hall1 is its room
        answers = [c.get(url(kind, pid), headers=him)] + [c.put(url(kind, pid), json={"name": n, "with_map": m}, headers=him) for n in ("שם אחר", "חדר 9", "קומה 1", None) for m in (False, True)]
        assert {a.status_code for a in answers} == {403}, (pid, [a.text for a in answers])
        assert len({(a.json()["code"], a.json()["user_message"]) for a in answers}) == 1, "one answer, whatever was asked"
    assert shown(app) == before
    for kind, pid in (("area", "tech"), ("area", "yard")):
        assert c.get(url(kind, pid), headers=him).status_code == 200
        assert c.put(url(kind, pid), json={"name": f"שם {pid}"}, headers=him).status_code == 200


def test_the_room_of_the_map_takes_the_name_from_who_places_rooms_there(settings, app, c):
    ids = seed_tree(c)
    zone(app, ids["floor2"], "חדר 12", "r12")
    bind(c, settings, "manager", "system_admin", "installation", "*")
    r = c.post(f"{API}/access/roles", json={"name": "מפה", "permissions": ["placement.edit"], "sensitive": []})
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('d1', 'user', 'dev-manager', ?, 'floor', ?, 'deny', 1, 'test', '2026-01-01T00:00:00Z')", (r.json()["id"], ids["floor2"]))
    him = as_user("manager")
    assert c.get(url("area", "r12"), headers=him).json()["map"] is None
    assert c.put(url("area", "r12"), json={"name": "שם אחר", "with_map": True}, headers=him).status_code == 403
    assert shown(app)["r12"] == "חדר 12", "both or none"
    assert c.put(url("area", "r12"), json={"name": "שם אחר"}, headers=him).status_code == 200


UNSEEN = ["\u200f", "\u200b", " \u200e\u200f ", "\x00", "\ufeff", "\u2067\u2069", "\u3164", "\u2800 \u2800", "\ufe0f"]


@pytest.mark.parametrize("name", UNSEEN)
def test_a_name_that_nobody_can_see_is_refused(app, c, name):
    assert c.put(url("area", "r9"), json={"name": name}).status_code == 422
    assert shown(app)["r9"] == "חדר 9"


def _answer(r) -> tuple[int, str, str]:
    return r.status_code, r.json()["code"], r.json()["user_message"]


@pytest.mark.parametrize("name", UNSEEN)
def test_the_map_takes_no_name_that_nobody_can_see(app, c, name):
    """The answer is the one of an empty name. A room of the map may have none, so there it is an empty name."""
    ids = seed_tree(c)
    link_floor(app, "f2", ids["floor2"])
    z = zone(app, ids["floor2"], "חדר 12", "r12")
    was, before = rows(app, "SELECT name FROM floors WHERE id = ?", ids["floor2"]), shown(app)
    empty, unseen = (c.put(url("floor", "f2"), json={"name": "קומת הנהלה", "with_map": True, "map_name": n}) for n in ("", name))
    assert _answer(unseen) == _answer(empty) and unseen.status_code == 422
    assert _answer(c.put(url("floor", "f2"), json={"name": name})) == _answer(c.put(url("floor", "f2"), json={"name": ""}))
    assert (rows(app, "SELECT name FROM floors WHERE id = ?", ids["floor2"]), shown(app)) == (was, before)
    give(c, "area", "r12", "משרד", with_map=True, map_name=name)
    assert rows(app, "SELECT name FROM spatial_zones WHERE id = ?", z) == [("",)]


@pytest.mark.parametrize("name", ["\u200fבניין A\u200e", "קומה \u2066B-2\u2069", "\u202bמשרד 12\u202c", "לב ❤\ufe0f"])
def test_a_real_name_with_direction_signs_is_taken(app, c, name):
    """The map keeps it as it was written; our own name is kept without the signs."""
    ids = seed_tree(c)
    link_floor(app, "f2", ids["floor2"])
    z = zone(app, ids["floor2"], "חדר 12", "r12")
    seen = "".join(ch for ch in name if ch not in "\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069")
    for kind, pid, table, i in (("floor", "f2", "floors", ids["floor2"]), ("area", "r12", "spatial_zones", z)):
        assert give(c, kind, pid, name, with_map=True, map_name=name)["name"] == seen
        assert rows(app, f"SELECT name FROM {table} WHERE id = ?", i) == [(name,)]


def test_signs_that_nobody_can_see_are_not_kept_and_hide_no_pair(app, c):
    assert give(c, "area", "r9", "\u200fמשרד\x00 \n ראשי\u200b")["name"] == "משרד ראשי"
    assert c.put(url("area", "r9"), json={"name": "חדר 12\u200f"}).status_code == 409
    assert give(c, "area", "r9", "א" * 60 + "\u200f")["name"] == "א" * 60, "the length is of what is seen"
    assert give(c, "area", "r9", "חדר 9\u200f")["renamed"] is False, "the platform's own name typed is giving it back"


def test_a_name_that_is_taken_changes_nothing_on_the_map(app, c):
    ids = seed_tree(c)
    z = zone(app, ids["floor2"], "חדר 12", "r12")
    assert c.put(url("area", "r12"), json={"name": "חדר 9", "with_map": True}).status_code == 409
    assert (shown(app)["r12"], rows(app, "SELECT name FROM spatial_zones WHERE id = ?", z)) == ("חדר 12", [("חדר 12",)])
    assert c.put(url("area", "gone"), json={"name": "חדר 9", "with_map": True}).status_code == 404


# ---------------------------------------------------------------- who, the record, the backup

def test_only_who_manages_the_content_of_every_site_names_a_place(settings, app, c):
    ids = seed_tree(c)
    bind(c, settings, "ron", "viewer", "floor", ids["floor2"])
    bind(c, settings, "dan", "site_admin", "floor", ids["floor2"])
    for who in ("ron", "dan"):
        assert c.get(url("area", "r12"), headers=as_user(who)).status_code == 403
        assert c.put(url("area", "r12"), json={"name": "א"}, headers=as_user(who)).status_code == 403
        assert c.put(url("area", "nothing"), json={"name": "א"}, headers=as_user(who)).status_code == 403, "nobody else learns which rooms there are"
    assert shown(app)["r12"] == "חדר 12"


def test_what_is_not_a_name_or_a_place_is_refused(app, c):
    for body in ({"name": ""}, {"name": "  "}, {"name": "א" * 61}, {}, {"name": "א", "x": 1}):
        assert c.put(url("area", "r12"), json=body).status_code == 422, body
    assert c.put(url("area", "nothing"), json={"name": "א"}).status_code == 404
    assert c.put(url("room", "r12"), json={"name": "א"}).status_code == 422


def test_the_record_says_the_name_before_and_after(app, c):
    give(c, "area", "r12", "משרד הנהלה")
    give(c, "area", "r12", None)
    got = rows(app, "SELECT action, resource_id, details_json FROM audit_log WHERE action LIKE 'home.place.%' ORDER BY rowid")
    assert [(a, r) for a, r, _ in got] == [("home.place.rename", "r12"), ("home.place.rename_reset", "r12")]
    assert "חדר 12" in got[0][2] and "משרד הנהלה" in got[0][2]


def saved(app, settings) -> Path:
    with app.state.db.connection() as conn:
        return backup.backups_dir(settings) / backup.create(settings, conn)["name"]


@pytest.mark.parametrize(("mode", "room"), [("replace", "משרד הנהלה"), ("merge", "לשכה")])
def test_a_restore_brings_the_names_to_the_screens_at_once(app, c, settings, mode, room):
    give(c, "area", "r12", "משרד הנהלה")
    give(c, "floor", "f2", "קומת הנהלה")
    archive = saved(app, settings)
    give(c, "area", "r12", "לשכה")
    give(c, "floor", "f2", None)
    give(c, "area", "r9", "ארכיון")
    with app.state.db.connection() as conn:
        backup.restore(settings, conn, archive, mode, "project")
    got = shown(app)
    assert (got["r12"], got["f2"]) == (room, "קומת הנהלה")
    assert got["r9"] == ("ארכיון" if mode == "merge" else "חדר 9")


def test_an_archive_from_before_does_not_forget_the_names():
    assert "place_names" in backup.PROJECT_TABLES
    assert "place_names" in backup.KEEP_WHEN_ABSENT


def test_a_version_from_before_shows_the_platforms_names_and_the_way_back_brings_ours(app, c):
    """The older sync writes the lists without the new column: the platform's names, and after the next upgrade ours again."""
    give(c, "area", "r12", "משרד הנהלה")
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_areas")
        conn.execute("INSERT INTO ha_areas(area_id, name, floor_id, position, updated_at) VALUES ('r12', 'חדר 12', 'f2', 0, ?)", (now_iso(),))
    assert c.get(url("area", "r12")).json()["source"] == "חדר 12"
    refresh(c)
    assert shown(app)["r12"] == "משרד הנהלה"
