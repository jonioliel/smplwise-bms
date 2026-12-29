"""FLOOR-SUBAREAS-2850, the review of the first stage:

- the numbers above the meters list are of the sub-area that is chosen there, exactly the meters the list shows;
- "understood" on the message about rooms that left only hides the message. Nothing is taken out of its sub-area, a room that comes back counts again,
  and a room that leaves once more is told once more. The rooms of a floor that is gone are in the message of that floor alone.
"""
from __future__ import annotations

from collections.abc import Iterable
from typing import Any

import pytest
from conftest import as_user
from meter_control_world import API, ENERGY, World
from test_floor_sub_areas_2850 import FLOORS, app, c, inside, make, rooms, sync  # noqa: F401 - app and c are fixtures
from test_floor_sub_areas_rows_2850 import LISTS, _divide
from test_floor_sub_areas_rows_2850 import w as home  # noqa: F401 - a fixture
from test_meter_totals_2790 import TOTALS, run, world  # noqa: F401 - world is a fixture
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture of `world`

from smplwise.services import ha_sync

URL = f"{API}/sub-areas"


# ---------------------------------------------------------------- the numbers above the meters

@pytest.fixture()
def flats(world: World) -> dict[str, str]:  # noqa: F811
    """Four meters of 12, 6, 3 and 1 kW: two in rooms of the first sub-area, one in the second, one in none; the last one has a place of its own in a
    room of the first."""
    for n, kw in ((1, 12), (2, 6), (3, 3), (4, 1), (5, 40)):
        world.put(n, f"מונה {n}", total_power=str(kw * 1000), **({"place": {"floor_id": world.ids["floor2"]}} if n == 5 else {}))
    with world.db.connection() as conn:
        ha_sync.apply_structure(conn, [{"area_id": f"r{n}", "name": f"חדר {n}", "floor_id": "h2"} for n in range(1, 6)], [{"floor_id": "h2", "name": "קומה 2", "level": 2}])
        for n in range(1, 6):
            conn.execute("UPDATE energy_meters SET area_id = ? WHERE id = ?", (f"r{n}", world.meter[n]))
    out = {}
    for name, ids in (("א", ["r1", "r2", "r5"]), ("ב", ["r3"])):
        out[name] = world.c.post(URL, json={"floor_id": "h2", "name": name}).json()["sub_area_id"]
        assert world.c.put(f"{URL}/rooms", json={"sub_area_id": out[name], "area_ids": ids}).status_code == 200
    return out


def test_the_numbers_above_the_meters_are_of_the_sub_area(world, flats):  # noqa: F811
    run(world, 2, {1: 12.0, 2: 6.0, 3: 3.0, 4: 1.0, 5: 40.0})
    listed = world.get(f"{ENERGY}/meters")["items"]
    for name, now, today in (("א", 18.0, 36), ("ב", 3.0, 6)):
        t = world.get(TOTALS, area=f"sub:{flats[name]}")
        assert (t["reason"], t["now"]["total"], round(t["today"]["total"])) == (None, now, today)
        shown = {m["id"] for m in listed if not m["place"] and (m.get("sub_area") or {}).get("sub_area_id") == flats[name]}
        assert set(t["unit_ids"]) == shown, "the meters of the list"


def test_a_sub_area_that_is_gone_or_empty_is_not_the_whole_building(world, flats):  # noqa: F811
    run(world, 1, {n: 1.0 for n in range(1, 6)})
    empty = world.c.post(URL, json={"floor_id": "h2", "name": "ריק"}).json()["sub_area_id"]
    for sid in ("gone", empty):
        t = world.get(TOTALS, area=f"sub:{sid}")
        assert (t["reason"], t["today"]["total"], t["areas"]) == ("no_meters", None, [])


def test_the_numbers_of_a_sub_area_are_told_with_its_name_only(home):  # noqa: F811
    ids = _divide(home)
    told = [i for i in ids.values() if home.get(TOTALS, params={"area": f"sub:{i}"}).json()["reason"] is None]
    assert sorted(told) == sorted(ids.values())
    named = {m["sub_area"]["sub_area_id"] for m in home.get(LISTS["meters"], headers=as_user("ron")).json()["items"] if m.get("sub_area")}
    assert {i for i in ids.values() if home.get(TOTALS, params={"area": f"sub:{i}"}, headers=as_user("ron")).json()["reason"] is None} == named == {ids["a"]}


# ---------------------------------------------------------------- "understood" only hides the message

def told(c) -> dict[str, Any]:  # noqa: F811
    r = c.get(URL)
    assert r.status_code == 200, r.text
    return {**r.json(), "detached": sorted(d["area_id"] for d in r.json()["detached"])}


def understood(c, ids: Iterable[str]) -> int:  # noqa: F811
    r = c.post(f"{URL}/detached/seen", json={"area_ids": list(ids)})
    assert r.status_code == 200, r.text
    return r.json()["seen"]


def test_understood_hides_the_message_and_the_room_comes_back_to_its_sub_area(app, c):  # noqa: F811
    sid = make(c, "צפון", 12, 13)
    sync(app, rooms((12, "f3")))
    assert told(c)["detached"] == ["r12"]
    assert understood(c, ["r12"]) == 1
    assert told(c)["detached"] == [] and inside(app, sid) == ["r13"]
    sync(app, rooms((12, "f3")))
    assert told(c)["detached"] == [], "it did not come back meanwhile"
    sync(app, rooms())
    assert inside(app, sid) == ["r12", "r13"], "nothing was taken out"
    sync(app, rooms((12, "f3")))
    assert told(c)["detached"] == ["r12"], "it left once more"


def test_understood_is_for_a_room_that_left_and_nothing_else(app, c):  # noqa: F811
    sid = make(c, "צפון", 12, 13)
    assert understood(c, ["r12", "r17", "nowhere"]) == 0
    sync(app, rooms((12, "f3"), (13, "f3")))
    assert understood(c, ["r12"]) == 1
    assert told(c)["detached"] == ["r13"]
    assert c.put(f"{URL}/rooms", json={"sub_area_id": None, "area_ids": ["r12"]}).status_code == 200, "it can still be taken out"
    sync(app, rooms())
    assert inside(app, sid) == ["r13"]


def test_the_rooms_of_a_floor_that_is_gone_stay_in_their_sub_areas(app, c):  # noqa: F811
    north, south = make(c, "צפון", 12, 13), make(c, "דרום", 17)
    sync(app, rooms(*((n, "f3") for n in (12, 13, 17, 18, 19, 20))), [FLOORS[1]])
    body = told(c)
    assert body["detached"] == [], "the message of the floor says it"
    assert {s["sub_area_id"] for f in body["lost_floors"] for s in f["sub_areas"]} == {south, north}
    assert understood(c, ["r12", "r13", "r17"]) == 0
    for sid in (north, south):
        assert c.patch(f"{URL}/{sid}", json={"floor_id": "f3"}).status_code == 200
    assert (inside(app, north), inside(app, south)) == (["r12", "r13"], ["r17"])


def test_a_room_that_was_hidden_is_told_again_after_its_sub_area_was_on_its_floor(app, c):  # noqa: F811
    """Its floor went, the sub-area moved to the floor the room stands on, and then the room left that floor."""
    sid = make(c, "צפון", 12, 13)
    sync(app, rooms((12, "f3")))
    assert understood(c, ["r12"]) == 1
    sync(app, rooms((12, "f3"), (13, "f3")), [FLOORS[1]])
    assert c.patch(f"{URL}/{sid}", json={"floor_id": "f3"}).status_code == 200
    assert inside(app, sid) == ["r12", "r13"]
    sync(app, rooms((13, "f3")))
    assert told(c)["detached"] == ["r12"]


def test_understood_needs_whoever_may_divide(app, c):  # noqa: F811
    make(c, "צפון", 12)
    sync(app, rooms((12, "f3")))
    assert c.post(f"{URL}/detached/seen", json={"area_ids": ["r12"]}, headers=as_user("nobody")).status_code == 403
    assert told(c)["detached"] == ["r12"]
