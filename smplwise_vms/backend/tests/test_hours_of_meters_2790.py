"""CUSTOMER-REVIEW-2790: two charts of several meters by the hour, over one reading of the store (energy_store.EnergyStore.hours, each meter
by itself): the water adds up what its meters measured, the electricity compares the main meter with its units."""
from __future__ import annotations

import datetime as dt

import pytest
from test_meter_totals_2790 import TOTALS, USE, house, run, w, world  # noqa: F401 (w, world: the electricity)
from test_water_alerts_s2 import API as WATER
from test_water_alerts_s2 import age, app, create, feed, local  # noqa: F401 (app: the water)

from smplwise.services import water_meters as wm


def z(ts: int) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def test_an_hour_of_the_water_is_the_sum_of_its_meters(app):  # noqa: F811
    c, settings = app
    a, b = (create(c, f"sensor.water_{k}") for k in "ab")
    for m in (a, b):
        age(settings, m)
    start = local(20, 8)
    feed(settings, a, start, [1000] * 4 + [500] * 4)  # 4 L in the first hour, 2 L in the second
    feed(settings, b, start + 3600, [250] * 8)        # 1 L in the second hour and 1 L in the third
    store = wm.store_for(settings)
    assert store.hours([a, b], start, start + 4 * 3600) == {a: {start: 4000, start + 3600: 2000}, b: {start + 3600: 1000, start + 7200: 1000}}
    r = c.get(f"{WATER}/consumption?from={z(start)}&to={z(start + 4 * 3600)}&bucket=1h")
    assert r.status_code == 200, r.text
    assert [(p["start"], p["litres"]) for p in r.json()["series"]] == [(z(start + h * 3600), v) for h, v in enumerate((4.0, 3.0, 1.0, None))]
    assert r.json()["total_litres"] == 8.0


def test_an_hour_of_the_electricity_keeps_the_main_and_the_units_apart(world):  # noqa: F811
    house(world)
    run(world, 5, USE)
    t = world.get(TOTALS, **{"from": "2026-12-21T22:00:00Z", "by": "hour"})
    whole = [(p["main"], p["units"]) for p in t["points"] if p["total"] is not None][1:-1]
    assert len(whole) >= 3 and all(p == pytest.approx((USE[1], USE[2] + USE[3] + USE[4]), abs=0.01) for p in whole), whole
