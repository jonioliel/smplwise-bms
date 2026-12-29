"""FLOOR-SUBAREAS-2850: a list that says where a thing is also says its sub-area. RED until the server part is written.

The server names a sub-area only on a row the caller is given anyway: `sub_area: {sub_area_id, name}` beside the room, absent without one. So a
sub-area whose rooms are all closed to a person is not named to him, in any answer. A thing of a closed room that is marked on a floor of his keeps its
row (AREA-RULE-2830), without the sub-area: a sub-area is named only to who may see the room itself. The lists: one room and its neighbours, the cameras' rooms,
the electricity and the water meters, the doors and the waste of the insights.
Fakes only: nothing leaves the process."""
from __future__ import annotations

import json
from collections.abc import Iterable
from typing import Any

import pytest
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient
from insight215_fixtures import NOW, T0, hist, iso, save_settings, switch
from test_area_rule_2830 import PEOPLE, two  # noqa: F401 - two is a fixture
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures of `two`
from test_place_deny_2830 import _place

from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import ha_sync
from smplwise.services import insights_common as ic

API = "/api/v1"
OPEN, CLOSED = "חדרים פתוחים", "חדרים סגורים"
LISTS = {"meters": f"{API}/energy/meters", "water": f"{API}/infra/water/meters", "cameras": f"{API}/cameras",
         "doors": f"{API}/insights/doors?range=custom&from={iso(T0 - 600)}&to={iso(T0 + 8000)}", "waste": f"{API}/insights/waste?range=custom&from={iso(T0 - 600)}&to={iso(T0 + 20000)}"}


def _entity(conn, eid: str, room: str, state: str = "off", *, device_class: str | None = None, unit: str | None = None) -> None:
    attrs = {"state_class": "total_increasing"} if unit else {}
    conn.execute("INSERT INTO ha_entities(entity_id, platform, area_id, name, domain, device_class, unit, state, attributes_json, available, first_seen_at, updated_at) "
                 "VALUES (?, 'demo', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)", (eid, room, eid, eid.split(".", 1)[0], device_class, unit, state, json.dumps(attrs), now_iso(), now_iso()))


def _things(app, c: TestClient, rooms: Iterable[str]) -> dict[str, str]:
    """One thing of every list in each room: a light left on, a door that opened, the meters, a camera. The answer: room -> its camera."""
    db, rooms = app.state.db, list(rooms)
    with db.connection() as conn:
        for x in rooms:
            _entity(conn, f"light.{x}_1", x)
            _entity(conn, f"binary_sensor.door_{x}", x, device_class="door")
            _entity(conn, f"binary_sensor.motion_{x}", x, device_class="motion")
            _entity(conn, f"sensor.kwh_{x}", x, "5", device_class="energy", unit="kWh")
            _entity(conn, f"sensor.water_{x}", x, "5", device_class="water", unit="L")
            hist(conn, f"binary_sensor.door_{x}", "off", T0 - 3600)
            hist(conn, f"binary_sensor.door_{x}", "on", T0 + 100)
            hist(conn, f"binary_sensor.door_{x}", "off", T0 + 130)
            hist(conn, f"binary_sensor.motion_{x}", "off", T0 - 3600)
            hist(conn, f"light.{x}_1", "off", T0 - 3600)
            hist(conn, f"light.{x}_1", "on", T0 + 200)
            hist(conn, f"light.{x}_1", "off", T0 + 14000)
    save_settings(db, {"doors": {"pairs": [{"sensor_entity_id": f"binary_sensor.door_{x}"} for x in rooms]}, "waste": {"domains": ["light"]}})
    for key in (ic.SW_DOORS, ic.SW_WASTE, "water.enabled"):
        switch(db, key)
    cams = {x: c.post(LISTS["cameras"], json={"channel": i + 1, "alias": f"מצלמה {i}"}).json()["id"] for i, x in enumerate(rooms)}
    for x, cid in cams.items():
        assert c.put(f"{API}/cameras/{cid}/room", json={"area_id": x}).status_code == 200
        for url, ref in ((LISTS["meters"], f"sensor.kwh_{x}"), (LISTS["water"], f"sensor.water_{x}")):
            r = c.post(url, json={"source_ref": ref, "display_name": ref})
            assert r.status_code == 201, r.text
    return cams


def _marked(x: str) -> tuple[str, ...]:
    """What stands on the map of the things of a room, beside its camera."""
    return (f"light.{x}_1", f"binary_sensor.door_{x}", f"binary_sensor.motion_{x}", f"sensor.water_{x}")


@pytest.fixture()
def w(settings, monkeypatch):
    """Rooms a (floor 2) and b (floor 3 on the map), and c in no sub-area; one thing of every list in each. `ron` reads floor 2 only: room b is closed to him."""
    from smplwise.routers import insights as ir

    monkeypatch.setattr(ir, "now_ts", lambda: NOW)
    app = create_app(settings)
    with TestClient(app) as c:
        with app.state.db.connection() as conn:
            ha_sync.apply_structure(conn, [{"area_id": x, "name": f"חדר {x}", "floor_id": "h2"} for x in "abc"], [{"floor_id": "h2", "name": "קומה", "level": 2}])
        cams = _things(app, c, "abc")
        ids = seed_tree(c)
        for floor, x in (("floor2", "a"), ("floor3", "b")):
            asset = c.post(f"{API}/floors/{ids[floor]}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}).json()
            v = c.post(f"{API}/floors/{ids[floor]}/plan-versions", json={"asset_id": asset["id"]}).json()
            c.post(f"{API}/plan-versions/{v['id']}/publish")
            for kind, rid in (("camera", cams[x]), *(("ha_entity", e) for e in _marked(x))):
                assert c.post(f"{API}/floors/{ids[floor]}/anchors", json={"resource_type": kind, "resource_id": rid, "x": 0.2, "y": 0.2}).status_code == 201
        bind(c, settings, "ron", "site_admin", "floor", ids["floor2"])
        yield c


def _divide(c: TestClient, rooms: Iterable[tuple[str, str, str]] = ((OPEN, "h2", "a"), (CLOSED, "h2", "b"))) -> dict[str, str]:
    out = {}
    for name, floor, room in rooms:
        r = c.post(f"{API}/sub-areas", json={"floor_id": floor, "name": name})
        assert r.status_code == 201, r.text
        out[room] = r.json()["sub_area_id"]
        assert c.put(f"{API}/sub-areas/rooms", json={"sub_area_id": out[room], "area_ids": [room]}).status_code == 200
    return out


def _rows(name: str, body: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """room -> the row that says where the thing is."""
    if name == "cameras":
        return {r["id"]: r for r in body["rooms"]}
    if name in ("meters", "water"):
        return {r["area_id"]: r for r in body["items"]}
    return {r["area"].split()[-1]: r for r in (body["doors"] if name == "doors" else body["devices"]["items"])}


def _get(c: TestClient, url: str, user: str | None = None):
    r = c.get(url, headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r


@pytest.mark.parametrize("name", LISTS)
def test_a_floor_that_is_not_divided_answers_as_before(w, name):
    rows = _rows(name, _get(w, LISTS[name]).json())
    assert set(rows) == set("abc")
    assert not any(r.get("sub_area") for r in rows.values())


@pytest.mark.parametrize("name", LISTS)
def test_a_row_says_its_sub_area_and_a_room_without_one_says_none(w, name):
    ids = _divide(w)
    rows = _rows(name, _get(w, LISTS[name]).json())
    assert set(rows) == set("abc")
    assert (rows["a"]["sub_area"], rows["b"]["sub_area"]) == ({"sub_area_id": ids["a"], "name": OPEN}, {"sub_area_id": ids["b"], "name": CLOSED})
    assert not rows["c"].get("sub_area")


def test_one_room_and_its_neighbours_say_theirs(w):
    ids = _divide(w)
    body = _get(w, f"{API}/devices/areas/a").json()
    assert body["area"]["sub_area"] == {"sub_area_id": ids["a"], "name": OPEN}
    assert {n["area_id"]: (n.get("sub_area") or {}).get("sub_area_id") for n in body["floor_areas"]} == {"a": ids["a"], "b": ids["b"], "c": None}


@pytest.mark.parametrize("name", ["cameras", "water", "doors", "waste", "tree", "room"])
def test_a_sub_area_whose_rooms_are_all_closed_to_a_person_is_not_named_to_him(w, name):
    url = {**LISTS, "tree": f"{API}/devices/tree", "room": f"{API}/devices/areas/a"}[name]
    before = _get(w, url, "ron")
    assert "חדר a" in before.text and "חדר b" not in before.text, "one room is open to him, the other is closed"
    ids = _divide(w)
    r = _get(w, url, "ron")
    assert ids["a"] in r.text and OPEN in r.text, "his own room says its sub-area"
    assert ids["b"] not in r.text and CLOSED not in r.text


def test_the_electricity_meters_stay_closed_to_a_person_of_one_floor(w):
    """They ask for the whole installation (the water meters do not: they are narrowed to his floors, above): no row, so no sub-area either."""
    assert w.get(LISTS["meters"], headers=as_user("ron")).status_code == 403
    _divide(w)
    r = w.get(LISTS["meters"], headers=as_user("ron"))
    assert r.status_code == 403 and OPEN not in r.text and CLOSED not in r.text


@pytest.mark.parametrize("name", ["cameras", "water", "doors", "waste", "tree", "room"])
@pytest.mark.parametrize("people", [PEOPLE, ("free",)], ids=["denied", "outside"])
def test_a_marked_thing_of_a_closed_room_keeps_its_row_without_the_sub_area(two, monkeypatch, name, people):  # noqa: F811
    """The things of the lobby are marked on a floor these people may use, and the lobby itself is closed to them: its building is denied to four of them,
    and `free` holds that one floor only, with nothing denied. The rows stay, and the sub-area of the lobby is not named. The office is theirs: its
    sub-area is named. Who holds the whole installation is told both."""
    from smplwise.routers import insights as ir

    monkeypatch.setattr(ir, "now_ts", lambda: NOW)
    c, floor = two["c"], two["ids"]["fB"]
    cams = _things(two["app"], c, ("lobby", "office"))
    _place(c, floor, *_marked("lobby"), *_marked("office"))
    for cid in cams.values():
        assert c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "camera", "resource_id": cid, "x": 0.3, "y": 0.3}).status_code == 201
    urls = [f"{API}/devices/areas/lobby", f"{API}/devices/areas/office"] if name == "room" else [{**LISTS, "tree": f"{API}/devices/tree"}[name]]
    said = lambda user: "".join(_get(c, u, user).text for u in urls)  # noqa: E731
    for user in people:
        assert "לובי" in said(user) and "משרד" in said(user), f"{user}: both rows are given today"
    ids = _divide(c, ((CLOSED, "ground", "lobby"), (OPEN, "second", "office")))
    for user in people:
        text = said(user)
        assert "לובי" in text and "משרד" in text, f"{user}: no row is lost"
        assert ids["office"] in text and OPEN in text, f"{user}: the room is open to him"
        assert ids["lobby"] not in text and CLOSED not in text, f"{user}: the room is closed to him"
    assert OPEN in said(None) and CLOSED in said(None)
