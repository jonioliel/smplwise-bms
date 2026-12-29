"""FLOOR-SUBAREAS-2850 (owner request 28.12): a level of our own between a floor and its rooms. RED until the server part is written.

- a room is in one sub-area at most; many rooms move in one call, all of them or none;
- the home platform's sync deletes and rewrites its floors and rooms: the division survives it, and a rename;
- a room that moved to another floor is not in the sub-area any more, its assignment is kept, and it is back when the room is back;
- `areas_of_sub_area`: a list, [] for an empty sub-area, None for a deleted one (never the whole floor);
- the tree: a floor that is not divided answers exactly as before; a caller of some rooms gets only sub-areas holding a room of theirs;
- editing needs site.content.configure; the division is in the project backup and an older archive does not forget it.
"""
from __future__ import annotations

import importlib
import re
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import backup, ha_sync

MIGRATIONS = Path(__file__).resolve().parents[1] / "smplwise" / "migrations"
URL = "/api/v1/sub-areas"
FLOORS = [{"floor_id": "f2", "name": "קומה 2", "level": 2}, {"floor_id": "f3", "name": "קומה 3", "level": 3}]
ROOMS = [17, 12, 18, 19, 20, 13]


def rooms(*moved: tuple[int, str], names: dict[int, str] | None = None) -> list[dict[str, Any]]:
    at = dict(moved)
    return [{"area_id": f"r{n}", "name": (names or {}).get(n, f"חדר {n}"), "floor_id": at.get(n, "f2")} for n in ROOMS]


def service():
    return importlib.import_module("smplwise.services.floor_sub_areas")


@pytest.fixture()
def app(settings):
    a = create_app(settings)
    with TestClient(a):
        sync(a, rooms())
        with a.state.db.connection() as conn:
            for n in ROOMS:
                conn.execute(
                    "INSERT INTO ha_entities(entity_id, platform, area_id, name, domain, state, available, first_seen_at, updated_at) VALUES (?, 'demo', ?, ?, 'light', 'off', 1, ?, ?)",
                    (f"light.r{n}", f"r{n}", f"אור {n}", now_iso(), now_iso()))
        yield a


@pytest.fixture()
def c(app):
    return TestClient(app)


def sync(app, areas: list[dict[str, Any]], floors: list[dict[str, Any]] | None = None) -> None:
    with app.state.db.connection() as conn:
        ha_sync.apply_structure(conn, areas, floors or FLOORS)


def make(c: TestClient, name: str, *ids: int, floor: str = "f2") -> str:
    r = c.post(URL, json={"floor_id": floor, "name": name})
    assert r.status_code == 201, r.text
    sid = r.json()["sub_area_id"]
    if ids:
        assert put(c, sid, *ids).status_code == 200
    return sid


def put(c: TestClient, sid: str | None, *ids: int):
    return c.put(f"{URL}/rooms", json={"sub_area_id": sid, "area_ids": [f"r{n}" for n in ids]})


def inside(app, sid: str) -> list[str] | None:
    with app.state.db.connection() as conn:
        return service().areas_of_sub_area(conn, sid)


def tree_floor(c: TestClient, **kw) -> dict[str, Any]:
    return next(f for f in c.get("/api/v1/devices/tree", **kw).json()["floors"] if f["floor_id"] == "f2")


def test_a_floor_without_sub_areas_answers_as_before(c):
    assert not tree_floor(c).get("sub_areas")
    assert [a["area_id"] for a in tree_floor(c)["areas"]] == [f"r{n}" for n in ROOMS]


def test_rooms_come_by_their_number_and_a_room_without_one_stays(c):
    low, high = make(c, "חדרים 12-16", 13, 12), make(c, "חדרים 17-20", 20, 17, 18)
    f = tree_floor(c)
    assert [(s["sub_area_id"], s["area_ids"]) for s in f["sub_areas"]] == [(low, ["r12", "r13"]), (high, ["r17", "r18", "r20"])]
    assert "r19" in [a["area_id"] for a in f["areas"]]


def test_a_room_is_in_one_sub_area_at_most(app, c):
    a, b = make(c, "א", 12, 13), make(c, "ב")
    assert put(c, b, 12).status_code == 200
    assert (inside(app, a), inside(app, b)) == (["r13"], ["r12"])
    assert put(c, None, 12).status_code == 200
    assert inside(app, b) == []


def test_a_move_of_many_rooms_is_all_or_nothing(app, c):
    a = make(c, "א")
    assert c.put(f"{URL}/rooms", json={"sub_area_id": a, "area_ids": ["r12", "no-such-room"]}).status_code == 404
    sync(app, rooms((13, "f3")))
    assert put(c, a, 12, 13).status_code == 409, "room 13 is on another floor"
    assert inside(app, a) == []


def test_the_same_name_twice_on_a_floor_is_refused(c):
    make(c, "אגף צפון")
    assert c.post(URL, json={"floor_id": "f2", "name": " אגף צפון "}).status_code == 409
    assert c.post(URL, json={"floor_id": "f3", "name": "אגף צפון"}).status_code == 201


def test_a_sync_and_a_rename_keep_the_division(app, c):
    a = make(c, "א", 12, 13)
    sync(app, rooms(names={12: "חדר ישיבות"}), [{**FLOORS[0], "name": "קומת משרדים"}, FLOORS[1]])
    assert sorted(inside(app, a)) == ["r12", "r13"]


def test_a_room_that_moved_floor_leaves_and_comes_back(app, c):
    a = make(c, "א", 12, 13)
    sync(app, rooms((12, "f3")))
    assert inside(app, a) == ["r13"]
    away = c.get(URL).json()["detached"]
    assert [(d["area_id"], d["sub_area_id"], d["reason"]) for d in away] == [("r12", a, "other_floor")]
    sync(app, rooms())
    assert inside(app, a) == ["r12", "r13"]


def test_empty_and_deleted_are_told_apart(app, c):
    a = make(c, "א", 12)
    assert put(c, None, 12).status_code == 200
    assert inside(app, a) == []
    assert c.delete(f"{URL}/{a}").status_code == 200
    assert inside(app, a) is None


def test_deleting_a_sub_area_keeps_its_rooms(c):
    a = make(c, "א", 12, 13)
    c.delete(f"{URL}/{a}")
    f = tree_floor(c)
    assert not f.get("sub_areas") and len(f["areas"]) == len(ROOMS)


def test_a_caller_of_one_room_gets_only_its_sub_area(settings, c):
    mine, other = make(c, "שלי", 12, 13), make(c, "אחר", 17, 18)
    empty = make(c, "ריק")
    ids = seed_tree(c)
    asset = c.post(f"/api/v1/floors/{ids['floor2']}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}).json()
    v = c.post(f"/api/v1/floors/{ids['floor2']}/plan-versions", json={"asset_id": asset["id"]}).json()
    c.post(f"/api/v1/plan-versions/{v['id']}/publish")
    assert c.post(f"/api/v1/floors/{ids['floor2']}/anchors", json={"resource_type": "ha_entity", "resource_id": "light.r12", "x": 0.2, "y": 0.2}).status_code == 201
    bind(c, settings, "ron", "viewer", "floor", ids["floor2"])
    r = c.get("/api/v1/devices/tree", headers=as_user("ron"))
    assert [(s["sub_area_id"], s["area_ids"]) for f in r.json()["floors"] for s in f["sub_areas"]] == [(mine, ["r12"])]
    assert other not in r.text and empty not in r.text and "r13" not in r.text


def test_only_who_manages_the_content_may_edit(settings, c):
    a = make(c, "א")
    ids = seed_tree(c)
    bind(c, settings, "ron", "viewer", "floor", ids["floor2"])
    who = as_user("ron")
    assert c.get(URL, headers=who).status_code == 403
    assert c.post(URL, json={"floor_id": "f2", "name": "ב"}, headers=who).status_code == 403
    assert c.put(f"{URL}/rooms", json={"sub_area_id": a, "area_ids": ["r12"]}, headers=who).status_code == 403
    assert c.delete(f"{URL}/{a}", headers=who).status_code == 403


def test_the_division_is_in_the_project_backup():
    tables = {"floor_sub_areas", "area_sub_areas"}
    assert tables <= set(backup.PROJECT_TABLES)
    assert tables <= set(backup.KEEP_WHEN_ABSENT)


def test_the_migration_only_adds_its_two_tables():
    sql = (MIGRATIONS / "0283_floor_sub_areas.sql").read_text(encoding="utf-8")
    said = [" ".join(s.split()).upper() for s in re.sub(r"--.*", "", sql).split(";") if s.strip()]
    assert said and all(s.startswith(("CREATE TABLE IF NOT EXISTS ", "CREATE INDEX IF NOT EXISTS ", "CREATE UNIQUE INDEX IF NOT EXISTS ")) for s in said)
    assert "REFERENCES HA_" not in " ".join(said), "the home platform's tables are deleted and rewritten on every sync"


def test_the_order_is_by_the_number_until_somebody_sets_it(c):
    """9 before 12, for the rooms and for the sub-areas; a place is given within the floor, and one that is added later comes last."""
    ids = {n: make(c, n) for n in ("חדרים 12-16", "חדרים 2-9", "חדרים 17-20")}
    order = lambda: [s["name"] for s in c.get(URL).json()["floors"][0]["sub_areas"]]  # noqa: E731
    assert order() == ["חדרים 2-9", "חדרים 12-16", "חדרים 17-20"]
    assert c.patch(f"{URL}/{ids['חדרים 17-20']}", json={"position": 0}).status_code == 200
    assert order() == ["חדרים 17-20", "חדרים 2-9", "חדרים 12-16"]
    make(c, "חדר 1", 12)
    assert order()[-1] == "חדר 1"
    beside = lambda: c.get("/api/v1/devices/areas/r12").json()["area"]["sub_area"]  # noqa: E731
    assert "position" not in beside()
    assert put(c, ids["חדרים 2-9"], 12).status_code == 200
    assert beside() == {"sub_area_id": ids["חדרים 2-9"], "name": "חדרים 2-9", "position": 1}


def test_a_name_is_changed_and_not_to_one_that_is_taken(c):
    a, _ = make(c, "א"), make(c, "ב")
    assert c.patch(f"{URL}/{a}", json={"name": " ב "}).status_code == 409
    assert c.patch(f"{URL}/{a}", json={"name": " אגף צפון "}).json() == {"sub_area_id": a, "name": "אגף צפון"}
    assert c.patch(f"{URL}/{a}", json={"name": "  "}).status_code == 422
    assert c.patch(f"{URL}/none", json={"name": "ג"}).status_code == 404


def test_a_room_that_is_gone_is_told_and_cleared(app, c):
    a = make(c, "א", 12, 13)
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities WHERE area_id = 'r12'")
    sync(app, [r for r in rooms() if r["area_id"] != "r12"])
    assert c.get(URL).json()["detached"] == [{"area_id": "r12", "area_name": "חדר 12", "sub_area_id": a, "reason": "gone"}]
    assert put(c, a, 12).status_code == 404
    assert put(c, None, 12).status_code == 200
    assert c.get(URL).json()["detached"] == []


def test_a_floor_that_is_gone_keeps_its_division_for_another_floor(app, c):
    a = make(c, "א", 12, 13)
    assert c.patch(f"{URL}/{a}", json={"floor_id": "f3"}).status_code == 409, "its floor is there"
    new = [{"floor_id": "f2b", "name": "קומה 2", "level": 2}, FLOORS[1]]
    sync(app, [{**r, "floor_id": "f2b"} for r in rooms()], new)
    assert c.get(URL).json()["lost_floors"] == [{"floor_id": "f2", "sub_areas": [{"sub_area_id": a, "name": "א"}]}]
    assert c.patch(f"{URL}/{a}", json={"floor_id": "f2b"}).status_code == 200
    body = c.get(URL).json()
    assert (body["lost_floors"], body["detached"], inside(app, a)) == ([], [], ["r12", "r13"])


def test_a_database_that_recorded_the_number_for_another_file_gets_the_tables(settings):
    """The number was used on a branch of 2.83 for another file: the start-up check adds the two tables."""
    app = create_app(settings)
    with app.state.db.connection() as conn:
        conn.execute("DROP TABLE area_sub_areas")
        conn.execute("DROP TABLE floor_sub_areas")
    with TestClient(create_app(settings)) as client:
        assert client.get(URL).status_code == 200


def division(app) -> tuple[list[tuple[str, str, str]], dict[str, str]]:
    """The sub-areas (floor, name, id) and which one every room is in."""
    with app.state.db.connection(mode="read") as conn:
        subs = [tuple(r) for r in conn.execute("SELECT ha_floor_id, name, id FROM floor_sub_areas ORDER BY ha_floor_id, name")]
        return subs, {r[0]: r[1] for r in conn.execute("SELECT area_id, sub_area_id FROM area_sub_areas")}


def saved(app, settings) -> Path:
    with app.state.db.connection() as conn:
        return backup.backups_dir(settings) / backup.create(settings, conn)["name"]


def restored(app, settings, archive: Path, mode: str) -> dict[str, Any]:
    with app.state.db.connection() as conn:
        return backup.restore(settings, conn, archive, mode, "project")


def test_a_merge_gives_the_rooms_to_the_sub_area_of_that_name_that_is_here(app, c, settings):
    old = make(c, "צפון", 12, 13)
    south = make(c, "דרום", 17)
    archive = saved(app, settings)
    for sid in (old, south):
        assert c.delete(f"{URL}/{sid}").status_code in (200, 204)
    new = make(c, "צפון")
    west = make(c, "מערב", 13)
    restored(app, settings, archive, "merge")
    subs, at = division(app)
    assert subs == sorted([("f2", "דרום", south), ("f2", "מערב", west), ("f2", "צפון", new)])
    assert at == {"r12": new, "r13": west, "r17": south}, "a room that is in a sub-area here stays in it"


def test_a_merge_goes_by_the_name_when_the_old_sub_area_is_here_under_another_name(app, c, settings):
    a = make(c, "צפון", 12)
    archive = saved(app, settings)
    assert c.patch(f"{URL}/{a}", json={"name": "דרום"}).status_code == 200
    assert put(c, None, 12).status_code == 200
    b = make(c, "צפון")
    restored(app, settings, archive, "merge")
    assert division(app) == (sorted([("f2", "דרום", a), ("f2", "צפון", b)]), {"r12": b})


def test_a_merge_does_not_take_the_same_name_on_another_floor(app, c, settings):
    old = make(c, "צפון", 12)
    archive = saved(app, settings)
    assert c.delete(f"{URL}/{old}").status_code in (200, 204)
    other = make(c, "צפון", floor="f3")
    restored(app, settings, archive, "merge")
    assert division(app) == ([("f2", "צפון", old), ("f3", "צפון", other)], {"r12": old})


def test_a_full_restore_brings_the_division_of_the_backup(app, c, settings):
    old = make(c, "צפון", 12, 13)
    archive = saved(app, settings)
    assert c.delete(f"{URL}/{old}").status_code in (200, 204)
    make(c, "צפון", 17)
    restored(app, settings, archive, "replace")
    assert division(app) == ([("f2", "צפון", old)], {"r12": old, "r13": old})
