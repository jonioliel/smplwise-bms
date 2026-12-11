"""WALL-ROOMS-2630 (owner approval of CAMWALL-REDESIGN-2630 open question 1): each camera's room, for the camera wall's area tree.

- the automatic room: the area of the camera's home-platform camera entity (main stream's first, then sub); on a recorder's device
  (several catalogue cameras) only an area set on the entity itself, never the recorder's own area; on a one-camera device the device's
  area; a camera without a recorder: the area chosen when it was added;
- the manual choice (camera_rooms, migration 0232) wins; null = "no room" by hand; DELETE = back to automatic; a choice whose area left
  the home platform is ignored;
- cameras with no area: no `room_id`, no `rooms`;
- GET /cameras: `room_id` per camera, `rooms` [{id, name, floor_id}] in the area registry's order, `floor_id` only for a floor the
  caller was given; GET / PUT / DELETE /cameras/{id}/room: sources.configure, the editor's answer;
- the migration: additive, downgrade-safe, idempotent; the readers survive a database without the table.
"""
from __future__ import annotations

import importlib.util
import sqlite3
import sys
from pathlib import Path

import pytest
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import new_id, now_iso
from smplwise.main import create_app
from smplwise.services import backup, camera_rooms
from smplwise.wire import cameras as W

ROOT = Path(__file__).resolve().parents[3]
MIGRATIONS = Path(__file__).resolve().parents[1] / "smplwise" / "migrations"
MIGRATION = MIGRATIONS / "0232_camera_rooms.sql"
MODEL = "DS-7616NXI-K2/D"  # the recorder's model: its Hikvision camera entities are camera.ds_7616nxi_k2_d_<name>_<channel><01|02>
PREFIX = "camera.ds_7616nxi_k2_d_"
LIST = "/api/v1/cameras"


def room_url(cid: str) -> str:
    return f"/api/v1/cameras/{cid}/room"


# ---------------------------------------------------------------- fixtures and seeds

@pytest.fixture()
def app(settings):
    a = create_app(settings)
    with TestClient(a):
        yield a


@pytest.fixture()
def c(app):
    return TestClient(app)


def _sql(app, sql: str, args: tuple = ()) -> None:
    with app.state.db.connection() as conn:
        conn.execute(sql, args)


def _areas(app, *areas: tuple[str, str, str | None]) -> None:
    """The area registry's mirror, in this order: (area id, name, home-platform floor id)."""
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_areas")
        for i, (aid, name, floor) in enumerate(areas):
            conn.execute("INSERT INTO ha_areas(area_id, name, floor_id, position, updated_at) VALUES (?, ?, ?, ?, ?)", (aid, name, floor, i, now_iso()))


def _entity(app, entity_id: str, *, device_id: str | None, area: str | None, domain: str = "camera", platform: str = "hikvision") -> None:
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities WHERE entity_id = ?", (entity_id,))
        conn.execute(
            "INSERT INTO ha_entities(entity_id, platform, device_id, area_id, name, domain, state, available, first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'idle', 1, ?, ?)",
            (entity_id, platform, device_id, area, entity_id, domain, now_iso(), now_iso()))


def _device(app, device_id: str, area: str | None) -> None:
    """The device registry's mirror: the device's own (effective) area."""
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_devices WHERE device_id = ?", (device_id,))
        conn.execute("INSERT INTO ha_devices(device_id, name, area_id, updated_at) VALUES (?, ?, ?, ?)", (device_id, device_id, area, now_iso()))


def _nvr(c: TestClient, app, channels: int = 2) -> dict[int, str]:
    """An NVR whose model is known, with `channels` channels in the catalogue (camera ids by channel)."""
    ids = {ch: c.post(LIST, json={"channel": ch, "alias": f"מצלמה {ch}"}).json()["id"] for ch in range(1, channels + 1)}
    _sql(app, "UPDATE recorders SET model = ? WHERE id = 'nvr-1'", (MODEL,))
    return ids


def _standalone(app, area: str | None) -> str:
    cid = new_id()
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, created_at) VALUES ('standalone', 'x', ?) ON CONFLICT(id) DO NOTHING", (now_iso(),))
        n = conn.execute("SELECT COUNT(*) FROM cameras WHERE recorder_id = 'standalone'").fetchone()[0]
        conn.execute("INSERT INTO cameras(id, recorder_id, channel, name_source, alias, sort_order, status, created_at, updated_at) VALUES (?, 'standalone', ?, '', ?, 10001, 'unknown', ?, ?)",
                     (cid, n + 1, f"onvif {n + 1}", now_iso(), now_iso()))
        conn.execute("INSERT INTO camera_stream_sources(camera_id, main_url_enc, main_display, main_has_password, area_id, revision, created_at, updated_at, updated_by) "
                     "VALUES (?, 'v1:x', 'rtsp://u:***@cam.invalid/1', 1, ?, 1, ?, ?, 'test')", (cid, area, now_iso(), now_iso()))
    return cid


def _rooms(c: TestClient, headers: dict | None = None) -> tuple[dict[str, str | None], list[dict], dict]:
    body = c.get(LIST, headers=headers or {}).json()
    W.CameraList.model_validate(body)
    return {x["id"]: x.get("room_id") for x in body["cameras"]}, body.get("rooms"), body


AREAS = (("lobby", "לובי", "ground"), ("yard", "חצר", "ground"), ("server", "חדר שרתים", "basement"), ("hall", "מסדרון", "first"))


# ---------------------------------------------------------------- the automatic room from the home platform

def test_a_recorder_channel_takes_the_area_set_on_its_own_entity_never_the_recorders_area(c, app):
    ids = _nvr(c, app)
    _areas(app, *AREAS)
    _device(app, "dev-nvr", "server")  # the recorder stands in the server room
    _entity(app, PREFIX + "lobby_101", device_id="dev-nvr", area="lobby")    # channel 1, main: the area set on the entity
    _entity(app, PREFIX + "lobby_102", device_id="dev-nvr", area="server")   # channel 1, sub: inherits the recorder's area
    _entity(app, PREFIX + "yard_201", device_id="dev-nvr", area="server")    # channel 2: inherits the recorder's area only
    room_of, rooms, _ = _rooms(c)
    assert room_of == {ids[1]: "lobby", ids[2]: None}
    assert rooms == [{"id": "lobby", "name": "לובי", "floor_id": None}]
    d = c.get(room_url(ids[1])).json()
    assert d["room"] == {"id": "lobby", "name": "לובי"} and d["source"] == "home" and d["manual"] is False
    assert d["automatic"] == {"id": "lobby", "name": "לובי", "source": "home"}
    # the recorder moves to the yard: channel 2's entity still says server room, now its own choice
    _device(app, "dev-nvr", "yard")
    assert _rooms(c)[0] == {ids[1]: "lobby", ids[2]: "server"}


def test_the_main_stream_entity_wins_then_the_sub_streams(c, app):
    ids = _nvr(c, app)
    _areas(app, *AREAS)
    _device(app, "dev-nvr", None)  # a recorder without an area: every entity area is the entity's own
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="lobby")
    _entity(app, PREFIX + "a_102", device_id="dev-nvr", area="hall")
    _entity(app, PREFIX + "b_201", device_id="dev-nvr", area=None)
    _entity(app, PREFIX + "b_202", device_id="dev-nvr", area="yard")
    assert _rooms(c)[0] == {ids[1]: "lobby", ids[2]: "yard"}


def test_a_device_with_one_catalogue_camera_gives_its_area(c, app):
    ids = _nvr(c, app, channels=1)
    _areas(app, *AREAS)
    _device(app, "dev-cam", "yard")
    _entity(app, PREFIX + "gate_101", device_id="dev-cam", area="yard")  # inherited from the device - and it is the camera's device
    _entity(app, PREFIX + "gate_102", device_id="dev-cam", area="yard")
    assert _rooms(c)[0] == {ids[1]: "yard"}


def test_without_a_device_row_an_area_every_linked_entity_shares_is_the_recorders(c, app):
    ids = _nvr(c, app)
    _areas(app, *AREAS)
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="server")
    _entity(app, PREFIX + "b_201", device_id="dev-nvr", area="server")
    assert _rooms(c)[0] == {ids[1]: None, ids[2]: None}
    _entity(app, PREFIX + "b_201", device_id="dev-nvr", area="yard")  # they differ: each is the entity's own
    assert _rooms(c)[0] == {ids[1]: "server", ids[2]: "yard"}


def test_an_area_the_home_platform_does_not_know_and_unlinked_entities_name_no_room(c, app):
    ids = _nvr(c, app)
    _areas(app, ("lobby", "לובי", None))
    _device(app, "dev-nvr", None)
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="lobby")
    _entity(app, "camera.other_make_yard", device_id="dev-other", area="lobby", platform="onvif")  # not a catalogue camera's entity
    _entity(app, PREFIX + "c_901", device_id="dev-nvr", area="lobby")  # channel 9: not in the catalogue
    room_of, rooms, _ = _rooms(c)
    assert room_of == {ids[1]: "lobby", ids[2]: None} and [r["id"] for r in rooms] == ["lobby"]
    # an area an entity names before the area registry mirror has it is known (by the entity's area name)
    _entity(app, PREFIX + "b_201", device_id="dev-nvr", area="garage")
    _sql(app, "UPDATE ha_entities SET area_name = 'חניה' WHERE entity_id = ?", (PREFIX + "b_201",))
    room_of, rooms, _ = _rooms(c)
    assert room_of[ids[2]] == "garage" and rooms[-1] == {"id": "garage", "name": "חניה", "floor_id": None}


def test_a_camera_without_a_recorder_is_in_the_area_chosen_when_it_was_added(c, app):
    _areas(app, *AREAS)
    with_area, without = _standalone(app, "hall"), _standalone(app, None)
    room_of, rooms, body = _rooms(c)
    assert room_of == {with_area: "hall", without: None}
    assert rooms == [{"id": "hall", "name": "מסדרון", "floor_id": None}]
    assert {x["id"]: x.get("area_id") for x in body["cameras"]} == {with_area: "hall", without: None}  # the existing field, unchanged
    assert c.get(room_url(with_area)).json()["automatic"] == {"id": "hall", "name": "מסדרון", "source": "standalone"}


# ---------------------------------------------------------------- no area at all

def test_cameras_with_no_area_have_no_room_and_the_list_has_no_rooms(c, app):
    ids = _nvr(c, app)
    room_of, rooms, body = _rooms(c)
    assert room_of == {ids[1]: None, ids[2]: None} and rooms is None
    assert all("room_id" not in x for x in body["cameras"])
    d = c.get(room_url(ids[1])).json()
    assert d == {"camera_id": ids[1], "room": None, "source": None, "automatic": None, "manual": False, "choices": []}
    # areas exist but no camera is in one: still no `rooms`, and the editor offers them
    _areas(app, *AREAS)
    assert _rooms(c)[1] is None
    choices = c.get(room_url(ids[1])).json()["choices"]
    assert [x["id"] for x in choices] == ["lobby", "yard", "server", "hall"] and choices[0] == {"id": "lobby", "name": "לובי", "floor_name": None}
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO ha_floors(floor_id, name, level, position, updated_at) VALUES ('ground', 'קרקע', 0, 0, ?)", (now_iso(),))
    assert c.get(room_url(ids[1])).json()["choices"][0]["floor_name"] == "קרקע"


# ---------------------------------------------------------------- the manual choice

def test_the_manual_choice_wins_none_means_no_room_and_delete_goes_back(c, app):
    ids = _nvr(c, app)
    _areas(app, *AREAS)
    _device(app, "dev-nvr", None)
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="lobby")
    r = c.put(room_url(ids[1]), json={"area_id": "yard"})
    assert r.status_code == 200, r.text
    assert r.json()["room"] == {"id": "yard", "name": "חצר"} and r.json()["source"] == "manual" and r.json()["manual"] is True
    assert r.json()["automatic"] == {"id": "lobby", "name": "לובי", "source": "home"}
    assert c.put(room_url(ids[2]), json={"area_id": "hall"}).status_code == 200  # a camera without an automatic room gets one by hand
    room_of, rooms, _ = _rooms(c)
    assert room_of == {ids[1]: "yard", ids[2]: "hall"} and [x["id"] for x in rooms] == ["yard", "hall"]  # the registry's order
    # null = "no room", chosen by hand: the automatic room does not come back
    r = c.put(room_url(ids[1]), json={"area_id": None})
    assert r.status_code == 200 and r.json()["room"] is None and r.json()["source"] == "manual" and r.json()["manual"] is True
    assert _rooms(c)[0][ids[1]] is None
    # back to automatic
    r = c.delete(room_url(ids[1]))
    assert r.status_code == 200 and r.json()["room"] == {"id": "lobby", "name": "לובי"} and r.json()["source"] == "home" and r.json()["manual"] is False
    assert _rooms(c)[0][ids[1]] == "lobby"
    assert c.delete(room_url(ids[1])).status_code == 200  # nothing stored: not an error
    with app.state.db.connection() as conn:
        rows = conn.execute("SELECT action, resource_id, details_json FROM audit_log WHERE action = 'camera.room' ORDER BY rowid").fetchall()
    assert [(r["resource_id"]) for r in rows] == [ids[1], ids[2], ids[1], ids[1]]  # the second DELETE changed nothing and wrote nothing


def test_the_body_is_checked(c, app):
    ids = _nvr(c, app, channels=1)
    _areas(app, *AREAS)
    r = c.put(room_url(ids[1]), json={"area_id": "attic"})
    assert r.status_code == 422 and r.json()["code"] == "area_unknown" and r.json()["details"]["fields"] == ["area_id"], r.text
    for body in ({}, {"area_id": "lobby", "extra": 1}, {"area_id": 5}, {"area_id": "x" * 121}):
        assert c.put(room_url(ids[1]), json=body).status_code == 422, body
    assert c.get(room_url(ids[1])).json()["manual"] is False  # nothing was stored


def test_a_manual_choice_whose_area_left_the_home_platform_is_ignored(c, app):
    ids = _nvr(c, app, channels=1)
    _areas(app, *AREAS)
    _device(app, "dev-nvr", None)
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="lobby")
    assert c.put(room_url(ids[1]), json={"area_id": "hall"}).status_code == 200
    _areas(app, *[a for a in AREAS if a[0] != "hall"])  # the registry refresh: the area was deleted
    assert _rooms(c)[0] == {ids[1]: "lobby"}
    d = c.get(room_url(ids[1])).json()
    assert d["room"]["id"] == "lobby" and d["source"] == "home" and d["manual"] is True  # stored, not used


# ---------------------------------------------------------------- permissions and scope

def test_the_room_routes_need_sources_configure_and_check_before_the_404(c, app, settings):
    ids = _nvr(c, app, channels=1)
    _areas(app, *AREAS)
    bind(c, settings, "dana", "viewer", "installation", "*")
    for method, kw in (("get", {}), ("put", {"json": {"area_id": "lobby"}}), ("delete", {})):
        assert getattr(c, method)(room_url(ids[1]), headers=as_user("dana"), **kw).status_code == 403, method
        assert getattr(c, method)(room_url("no-such-camera"), headers=as_user("dana"), **kw).status_code == 403, method
        assert getattr(c, method)(room_url("no-such-camera"), **kw).status_code == 404, method
    assert c.get(room_url(ids[1])).json()["manual"] is False
    # the viewer still reads the room in the list
    assert c.put(room_url(ids[1]), json={"area_id": "lobby"}).status_code == 200
    assert _rooms(c, as_user("dana"))[0] == {ids[1]: "lobby"}


def _anchor(c: TestClient, floor_id: str, cam: str) -> None:
    asset = c.post(f"/api/v1/floors/{floor_id}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    versions = c.get(f"/api/v1/floors/{floor_id}/plan-versions").json()["versions"]
    if not any(x.get("status") == "published" for x in versions):
        ver = c.post(f"/api/v1/floors/{floor_id}/plan-versions", json={"asset_id": asset["id"]}).json()
        assert c.post(f"/api/v1/plan-versions/{ver['id']}/publish").status_code == 200
    assert c.post(f"/api/v1/floors/{floor_id}/anchors", json={"resource_type": "camera", "resource_id": cam, "x": 0.3, "y": 0.3}).status_code == 201


def test_a_rooms_floor_is_named_only_when_the_caller_was_given_that_floor(c, app, settings):
    tree = seed_tree(c)
    ids = _nvr(c, app, channels=3)
    _areas(app, *AREAS)
    _device(app, "dev-nvr", None)
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="lobby")
    _entity(app, PREFIX + "b_201", device_id="dev-nvr", area="yard")
    _entity(app, PREFIX + "c_301", device_id="dev-nvr", area="hall")
    _anchor(c, tree["floor2"], ids[1])
    _anchor(c, tree["floor3"], ids[2])
    # the home mapping: lobby and yard -> floor 2, hall -> floor 3 (camera 3 is on no floor of ours)
    with app.state.db.connection() as conn:
        for area, floor in (("lobby", tree["floor2"]), ("yard", tree["floor2"]), ("hall", tree["floor3"])):
            conn.execute("INSERT INTO home_area_links(area_id, floor_id, updated_at) VALUES (?, ?, ?)", (area, floor, now_iso()))
    room_of, rooms, body = _rooms(c)
    assert room_of == {ids[1]: "lobby", ids[2]: "yard", ids[3]: "hall"}
    assert {f["id"] for f in body["floors"]} == {tree["floor2"], tree["floor3"]}
    assert rooms == [{"id": "lobby", "name": "לובי", "floor_id": tree["floor2"]}, {"id": "yard", "name": "חצר", "floor_id": tree["floor2"]},
                     {"id": "hall", "name": "מסדרון", "floor_id": tree["floor3"]}]
    # a viewer of floor 2 sees camera 1 only: its room, and no other room; then camera 3 is placed on floor 2 too (its room maps to floor 3)
    bind(c, settings, "ron", "viewer", "floor", tree["floor2"])
    room_of, rooms, body = _rooms(c, as_user("ron"))
    assert room_of == {ids[1]: "lobby"} and rooms == [{"id": "lobby", "name": "לובי", "floor_id": tree["floor2"]}]
    _anchor(c, tree["floor2"], ids[3])
    room_of, rooms, body = _rooms(c, as_user("ron"))
    assert room_of == {ids[1]: "lobby", ids[3]: "hall"} and [f["id"] for f in body["floors"]] == [tree["floor2"]]
    assert rooms[-1] == {"id": "hall", "name": "מסדרון", "floor_id": None}  # floor 3 is not his: not named


# ---------------------------------------------------------------- the migration

def test_the_migration_creates_the_table_and_is_idempotent():
    conn = sqlite3.connect(":memory:")
    for _ in range(2):
        conn.executescript(MIGRATION.read_text(encoding="utf-8"))
    cols = {r[1]: (r[2], r[3], r[5]) for r in conn.execute("PRAGMA table_info(camera_rooms)")}
    assert cols == {"camera_id": ("TEXT", 0, 1), "area_id": ("TEXT", 0, 0), "updated_at": ("TEXT", 1, 0), "updated_by": ("TEXT", 0, 0)}
    assert sorted(p.name for p in MIGRATIONS.glob("0232_*.sql")) == ["0232_camera_rooms.sql"]


def test_a_fresh_installation_has_the_table_and_the_backup_carries_it(app):
    with app.state.db.connection() as conn:
        assert conn.execute("SELECT COUNT(*) FROM camera_rooms").fetchone()[0] == 0
        assert 232 in {r[0] for r in conn.execute("SELECT version FROM schema_migrations")}
    assert "camera_rooms" in backup.PROJECT_TABLES and "camera_rooms" in backup.KEEP_WHEN_ABSENT


def _downgrade_check():
    spec = importlib.util.spec_from_file_location("migration_downgrade_check_wr", ROOT / "scripts" / "migration_downgrade_check.py")
    md = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = md
    assert spec.loader
    spec.loader.exec_module(md)
    return md


def test_the_migration_is_downgrade_safe():
    """Rolling back means the older code runs on the newer schema: a new table it never reads - compatible, no rollback note needed."""
    md = _downgrade_check()
    new = md.TreeSource(ROOT).migrations(md.SETS["main"])
    old = {k: v for k, v in new.items() if k != MIGRATION.name}
    verdicts, problems = md.check_set("main", old, new, lambda _table: [])
    assert problems == [] and [v.name for v in verdicts] == [MIGRATION.name]
    assert verdicts[0].compatible and verdicts[0].ok, [f.reason for f in verdicts[0].findings]


def test_the_readers_survive_a_database_without_the_table(c, app):
    """A database the migration has not reached (and a downgrade that dropped the table by hand): no manual choice, the list still works."""
    ids = _nvr(c, app, channels=1)
    _areas(app, *AREAS)
    _device(app, "dev-nvr", None)
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="lobby")
    assert c.put(room_url(ids[1]), json={"area_id": "yard"}).status_code == 200
    _sql(app, "DROP TABLE camera_rooms")
    assert _rooms(c)[0] == {ids[1]: "lobby"}
    with app.state.db.connection() as conn:
        assert camera_rooms.manual_rows(conn) == {} and camera_rooms.detail(conn, ids[1])["source"] == "home"


def test_older_code_reading_the_camera_list_ignores_the_new_keys(c, app):
    """The answer only gains keys (`room_id`, `rooms`); every key an older client reads is unchanged."""
    ids = _nvr(c, app)
    before = c.get(LIST).json()
    _areas(app, *AREAS)
    _device(app, "dev-nvr", None)
    _entity(app, PREFIX + "a_101", device_id="dev-nvr", area="lobby")
    after = c.get(LIST).json()
    assert set(after) - set(before) == {"rooms"}
    for x, y in zip(before["cameras"], after["cameras"], strict=True):
        assert {k: v for k, v in y.items() if k != "room_id"} == x
    assert after["cameras"][0]["room_id"] == "lobby" and ids[1] == after["cameras"][0]["id"]
