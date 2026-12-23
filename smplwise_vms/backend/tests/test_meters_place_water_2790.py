"""METERS-RATIO-2790: the water pages say where a meter is, as electricity does: the consumption, its file and the alerts carry the place that was
given to the meter. A meter without a place answers as before, and a person who may not see the units of the building sees the floor alone."""
from __future__ import annotations

import csv
import io

import pytest
from conftest import as_user, bind
from test_meters_easy_connect_2780 import API, M3, connect, device, pick, turn_on, unit, w  # noqa: F401 - the fixture

from smplwise.services import water_runtime as wr

WATER = f"{API}/infra/water"


@pytest.fixture
def house(w):  # noqa: F811
    """Three water meters: in unit 5 of a floor, shared on that floor, and without a place."""
    turn_on(w, "tenants.enabled")
    turn_on(w, "water.enabled")
    f2 = w["ids"]["floor2"]
    u5 = unit(w, f2, "5")
    for n in "abc":
        device(w, f"d{n}", n, {f"{n}_water": ("Water", "5", M3)})
    out = connect(w, [{**pick("sensor.a_water", "מים א", unit_id=u5), "medium": "water"}, {**pick("sensor.b_water", "מים ב", floor_id=f2), "medium": "water"},
                      {**pick("sensor.c_water", "מים ג"), "medium": "water"}])
    ids = [i["meter_id"] for i in out["items"]]
    assert all(ids)
    with w["db"].connection() as conn:
        for mid in ids:
            wr._open(conn, mid, "offline", "warning", "2026-12-20T08:00:00Z", {})
    return {**w, "meters": ids, "floor": f2, "unit": u5}


def places(items: list[dict], key: str = "meter_id") -> dict[str, dict]:
    return {i[key]: i for i in items}


def test_the_usage_and_the_alerts_say_the_place_a_meter_was_given(house):
    c, (a, b, none) = house["c"], house["meters"]
    floor = next(m["place"]["floor_name"] for m in c.get(f"{WATER}/meters").json()["items"] if m["id"] == a)
    for path in ("consumption", "events"):
        got = places(c.get(f"{WATER}/{path}").json()["items"])
        assert (got[a]["place"]["floor_name"], got[a]["place"]["unit_id"], got[a]["place"]["unit_label"]) == (floor, house["unit"], "5"), path
        assert (got[b]["place"]["floor_id"], got[b]["place"]["unit_id"]) == (house["floor"], None), path
        assert "place" not in got[none], f"{path}: a meter without a place answers as before"
    event = places(c.get(f"{WATER}/events").json()["items"])[a]
    assert c.post(f"{WATER}/events/{event['id']}/ack").json()["place"] == event["place"]
    rows = list(csv.reader(io.StringIO(c.get(f"{WATER}/consumption.csv").text.lstrip("\ufeff"))))
    assert {r[0]: r[2] for r in rows[1:]} == {"מים א": f"{floor} / 5", "מים ב": floor, "מים ג": ""}


def test_who_may_not_see_the_units_sees_the_floor_alone(house):
    c, (a, _b, _none) = house["c"], house["meters"]
    bind(c, house["settings"], "omer", "operator", "installation", "*")
    for path in ("consumption", "events"):
        r = c.get(f"{WATER}/{path}", headers=as_user("omer"))
        assert r.status_code == 200, r.text
        place = places(r.json()["items"])[a]["place"]
        assert (place["floor_id"], place["unit_id"], place["unit_label"]) == (house["floor"], None, None), path
