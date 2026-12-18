"""SMALL-FIXES-2631 item 2 (CAMWALL-FOLLOWUP-2631 section 3: "the backend's demo mode seeds no map anchors and no rooms"): demo mode
(CR-READY96, services/demo_mode.py) seeds each dataset's rooms - the home platform's floors of the example linked to the demo floors, the
rooms as its areas (on a floor, or on none), and each listed camera's room as a manual choice - in the shape of the frontend demo wall
(rooms on floors, a room on no floor, cameras in no room). Only on the separate demo file; the real database never gets a row; a second
seeding changes nothing. Synthetic data only: no device, no home platform, no recorder is contacted."""
from __future__ import annotations

import datetime as dt
from pathlib import Path

import pytest
from conftest import bind
from fastapi.testclient import TestClient

from smplwise import rbac
from smplwise.db import Database
from smplwise.services import camera_rooms, demo_mode

API = "/api/v1"
ROOM_TABLES = ("ha_floors", "ha_areas", "home_floor_links", "camera_rooms")
NOW = dt.datetime(2026, 12, 11, 10, 0, tzinfo=dt.timezone.utc)


@pytest.fixture()
def runner(client: TestClient, settings, monkeypatch) -> TestClient:
    """The administrator also holds a custom role that names demo.run (the built-in roles never do) - as test_readiness_96."""
    client.get(f"{API}/me")
    monkeypatch.setitem(rbac.ROLES, "demo_runner", ["demo.run", "system.configure"])
    bind(client, settings, "joni", "demo_runner", "installation", "*")
    return client


def _room_rows(conn) -> dict[str, list[tuple]]:
    return {t: [tuple(r) for r in conn.execute(f"SELECT * FROM {t} ORDER BY 1").fetchall()] for t in ROOM_TABLES}


def _seeded(tmp_path: Path, dataset: str, scenario: str = "normal") -> Database:
    db = Database(tmp_path / f"demo-{dataset}-{scenario}.sqlite")
    db.migrate()
    with db.connection(label="test.demo.seed") as conn:
        demo_mode._seed(conn, dataset, scenario, NOW)
    return db


def test_the_demo_camera_list_names_the_rooms(runner: TestClient, settings):
    real = Database(settings.db_path)
    with real.connection(mode="read") as conn:
        before = _room_rows(conn)
    assert runner.post(f"{API}/demo/start", json={"dataset": "office", "hours": 1}).status_code == 200
    try:
        body = runner.get(f"{API}/cameras").json()
        assert [r["name"] for r in body["rooms"]] == ["כניסה ולובי", "אולם עבודה", "חדר ישיבות", "מטבחון", "חניון"]  # the area registry's order
        # the demo cameras have no map anchors: the list names no floors, so no room carries one (never a floor the caller was not given)
        assert "floors" not in body and all(r["floor_id"] is None for r in body["rooms"])
        room_of = {c["id"]: c.get("room_id") for c in body["cameras"]}
        assert room_of["demo-cam-1"] == room_of["demo-cam-2"] == room_of["demo-cam-3"] == "demo-area-lobby"
        assert room_of["demo-cam-4"] == room_of["demo-cam-11"] == "demo-area-work"
        assert room_of["demo-cam-8"] == "demo-area-parking"
        assert [cid for cid, room in room_of.items() if room is None] == ["demo-cam-7", "demo-cam-9", "demo-cam-10"]  # cameras in no room
        # the room editor: a manual choice, every room offered, grouped by the example's floors (the room on no floor has none)
        one = runner.get(f"{API}/cameras/demo-cam-5/room").json()
        assert one["room"] == {"id": "demo-area-meeting", "name": "חדר ישיבות"} and one["source"] == "manual" and one["manual"] is True
        floors = {c["name"]: c["floor_name"] for c in one["choices"]}
        assert floors == {"כניסה ולובי": "לובי", "אולם עבודה": "קומה 1", "חדר ישיבות": "קומה 1", "מטבחון": "קומה 2", "חניון": None}
        # the rooms sit on the demo floors through the home mapping: given the floors, each room names its own
        with runner.app.state.db.connection(mode="read") as conn:
            ours = {r["name"]: r["id"] for r in conn.execute("SELECT id, name FROM floors WHERE deleted_at IS NULL").fetchall()}
            refs = camera_rooms.room_refs(conn, [r["id"] for r in body["rooms"]], ours.values())
        assert {r["name"]: r["floor_id"] for r in refs} == {"כניסה ולובי": ours["לובי"], "אולם עבודה": ours["קומה 1"], "חדר ישיבות": ours["קומה 1"],
                                                           "מטבחון": ours["קומה 2"], "חניון": None}
    finally:
        assert runner.post(f"{API}/demo/stop").status_code == 200
    # only in demo mode: the real database has none of these rows, before or after, and the list there names no room
    with real.connection(mode="read") as conn:
        assert _room_rows(conn) == before == {t: [] for t in ROOM_TABLES}
    assert "rooms" not in runner.get(f"{API}/cameras").json()


@pytest.mark.parametrize("dataset", demo_mode.DATASETS)
def test_every_dataset_has_rooms_like_the_frontend_demo(tmp_path: Path, dataset: str):
    """Rooms on the dataset's floors, a room on no floor, some cameras in no room; every room names cameras that exist."""
    db = _seeded(tmp_path, dataset)
    with db.connection(mode="read") as conn:
        cams = [r["id"] for r in conn.execute("SELECT id FROM cameras ORDER BY sort_order").fetchall()]
        rooms = camera_rooms.resolve(conn, cams)
        areas = {r["area_id"]: r["floor_id"] for r in conn.execute("SELECT area_id, floor_id FROM ha_areas").fetchall()}
        links = {r["ha_floor_id"]: r["floor_id"] for r in conn.execute("SELECT ha_floor_id, floor_id FROM home_floor_links").fetchall()}
        # the cameras' floors: the main building's (TENANTS-DEMO-2730 adds two more buildings with floors of their own for Tenant Relations)
        floors = [r["id"] for r in conn.execute("SELECT f.id FROM floors f JOIN buildings b ON b.id = f.building_id WHERE b.name = ? "
                                                "ORDER BY f.sort_order", ("מבנה ראשי",)).fetchall()]
    assert set(areas) == {f"demo-area-{key}" for key, *_ in demo_mode._ROOMS[dataset]}
    assert all(source == "manual" for _area, source in rooms.values())
    assert set(a for a, _s in rooms.values()) == set(areas)  # every room holds a camera
    assert any(c not in rooms for c in cams)  # a camera in no room
    assert any(f is None for f in areas.values())  # a room on no floor
    on = {links[f] for f in areas.values() if f is not None}
    assert on and on <= set(floors)  # the rooms' floors are demo floors (the example's floors are linked to them)
    assert len(on) >= (2 if dataset != "residential" else 1)  # a couple of floors' rooms (the house's cameras are all downstairs)
    assert sorted(links.values()) == sorted(floors)


def test_the_scenarios(tmp_path: Path):
    offline = _seeded(tmp_path, "retail", "cameras_offline")
    normal = _seeded(tmp_path, "retail")
    with offline.connection(mode="read") as a, normal.connection(mode="read") as b:
        assert [tuple(r) for r in a.execute("SELECT camera_id, area_id FROM camera_rooms ORDER BY 1")] == \
               [tuple(r) for r in b.execute("SELECT camera_id, area_id FROM camera_rooms ORDER BY 1")]  # an offline camera keeps its room
    fresh = _seeded(tmp_path, "office", "new_installation")
    with fresh.connection(mode="read") as conn:  # a fresh installation: floors only - no camera, so no room either
        assert _room_rows(conn) == {t: [] for t in ROOM_TABLES}


def test_seeding_the_rooms_again_changes_nothing(tmp_path: Path):
    db = _seeded(tmp_path, "office")
    with db.connection(label="test.demo.again") as conn:
        once = _room_rows(conn)
        floors = [(r["id"], r["name"]) for r in conn.execute("SELECT f.id, f.name FROM floors f JOIN buildings b ON b.id = f.building_id "
                                                             "WHERE b.name = ? ORDER BY f.sort_order", ("מבנה ראשי",)).fetchall()]
        demo_mode.seed_rooms(conn, "office", floors, "2026-12-12T00:00:00Z")
        demo_mode.seed_rooms(conn, "office", floors, "2026-12-13T00:00:00Z")
        assert _room_rows(conn) == once
        demo_mode.seed_rooms(conn, "castle", floors, "2026-12-13T00:00:00Z")  # an unknown dataset seeds nothing
        assert _room_rows(conn) == once
    assert sum(len(v) for v in once.values()) > 0
