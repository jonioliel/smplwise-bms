"""METER-OPENING-READING-2830: what a typed reading adds is said before it is saved, and a water meter takes an opening reading as an electricity meter does.

A dry run of a manual reading answers `use`: how much is counted because of it, between which moments, and what an ordinary day of the meter is. More than
three times the ordinary use is `unusual` (the rule of a replaced meter's final reading), and is said, not refused. A water meter takes a reading of up to
62 days before it was added, and says from when it is measured, so a new group of meters begins there. Invented meters and readings only."""
from __future__ import annotations

import datetime as dt

import pytest
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.services import energy_store as st
from test_energy_manual_readings import _calibrate
from tenants_gate_world import set_switch
from test_energy_store import TZ, add_meter, feed, local, ts
from test_water_opening_reading_2830 import ADDED, OPENS, WATER, app, iso, late, water  # noqa: F401 - the world of a water meter that was added late

UTC = dt.timezone.utc
API = "/api/v1/energy"
FIRST = local(2026, 9, 4, 14)  # both kinds of meters were added at this hour, or later
STEP = 100  # Wh in a quarter of an hour: 9.6 kWh a day


def quarters(start: dt.datetime, days: float, base: int) -> list[tuple[int, int]]:
    return [(ts(start) + i * 900, base + i * STEP) for i in range(int(days * 96) + 1)]


@pytest.fixture()
def el(settings):
    from smplwise.main import create_app

    c = TestClient(create_app(settings))
    assert c.get("/api/v1/me").status_code == 200
    db = Database(settings.db_path)
    return c, db, st.store_for(settings)


def typed(c, mid: str, at: dt.datetime, kwh: float, dry: bool = True) -> dict:
    r = c.post(f"{API}/meters/{mid}/manual-readings", json={"read_at": iso(at), "value": str(kwh), "unit": "kWh", "dry_run": dry})
    assert r.status_code == 200, r.text
    return r.json()["reading"]


# ---------------------------------------------------------------- electricity

def test_an_opening_reading_says_what_it_adds_and_when_that_is_far_above_the_meter(el):
    c, db, store = el
    mid = add_meter(db, created=iso(FIRST))
    feed(store, mid, quarters(FIRST, 10, 1_000_000))
    start = local(2026, 9, 4)
    ordinary = typed(c, mid, start, 995)  # 14 hours, 5 kWh
    assert ordinary["use"] == {"from": iso(start), "to": iso(FIRST), "kwh": 5.0, "typical_daily_kwh": 9.6, "expected_kwh": 5.6, "unusual": False, "divided": False}
    low = typed(c, mid, start, 700)  # a digit was read wrong
    assert (low["use"]["kwh"], low["use"]["unusual"]) == (300.0, True)
    assert typed(c, mid, start, 700, dry=False)["effect"] == "allocation", "said, not refused"
    assert store.consumption(mid, ts(start), ts(FIRST), tz=TZ, interval_floor=None)["wh"] == 300_000


def test_a_reading_after_the_last_report_is_judged_by_the_days_before_it(el):
    c, db, store = el
    mid = add_meter(db)
    feed(store, mid, points := quarters(FIRST, 10, 1_000_000))
    at = dt.datetime.fromtimestamp(points[-1][0], UTC) + dt.timedelta(days=2)
    last = points[-1][1] / 1000
    assert (typed(c, mid, at, last + 20)["use"]["unusual"], typed(c, mid, at, last + 200)["use"]["unusual"]) == (False, True)
    assert typed(c, mid, at, last + 200)["use"]["kwh"] == 200.0


def test_with_too_few_days_nothing_is_called_unusual_and_the_amount_is_said(el):
    c, db, store = el
    mid = add_meter(db, created=iso(FIRST))
    feed(store, mid, quarters(FIRST, 2, 1_000_000))
    use = typed(c, mid, local(2026, 9, 4), 700)["use"]
    assert (use["kwh"], use["typical_daily_kwh"], use["expected_kwh"], use["unusual"]) == (300.0, None, None, False)


def test_a_reading_that_divides_a_gap_says_the_part_that_is_far_above_the_meter(el):
    c, db, store = el
    mid = add_meter(db)
    feed(store, mid, points := quarters(FIRST, 10, 1_000_000))
    end, last = points[-1]
    feed(store, mid, [(end + 10 * 86400, last + 96_000)])  # silent for ten days, as much as ever
    at = dt.datetime.fromtimestamp(end + 86400, UTC)
    even = typed(c, mid, at, (last + 9_600) / 1000)["use"]
    assert (even["divided"], even["unusual"]) == (True, False)
    early = typed(c, mid, at, (last + 90_000) / 1000)["use"]
    assert (early["divided"], early["unusual"], early["kwh"], early["to"]) == (True, True, 90.0, iso(at))
    before = store.consumption(mid, end, end + 10 * 86400, tz=TZ, interval_floor=None)["wh"]
    typed(c, mid, at, (last + 90_000) / 1000, dry=False)
    assert store.consumption(mid, end, end + 10 * 86400, tz=TZ, interval_floor=None)["wh"] == before == 96_000


def test_a_reading_that_changes_nothing_and_a_saved_one_have_no_use(el):
    c, db, store = el
    mid = add_meter(db)
    feed(store, mid, points := quarters(FIRST, 4, 1_000_000))
    assert typed(c, mid, dt.datetime.fromtimestamp(points[-1][0], UTC), 1_100)["use"] is None
    saved = typed(c, mid, dt.datetime.fromtimestamp(points[-1][0], UTC) + dt.timedelta(days=1), points[-1][1] / 1000 + 5, dry=False)
    assert "use" not in saved


def test_the_amount_is_energy_on_a_calibrated_meter(el):
    c, db, store = el
    mid = add_meter(db)
    feed(store, mid, points := quarters(FIRST, 10, 1_000_000))
    _calibrate(db, mid, dt.date(2026, 9, 1), "2")
    at = dt.datetime.fromtimestamp(points[-1][0], UTC) + dt.timedelta(days=1)
    use = typed(c, mid, at, 2 * (points[-1][1] + 5_000) / 1000)["use"]
    assert (use["kwh"], use["typical_daily_kwh"], use["unusual"]) == (10.0, 19.2, False)


# ---------------------------------------------------------------- water

def measured_from(c, mid: str) -> str:
    listed = next(m for m in c.get(f"{WATER}/meters").json()["items"] if m["id"] == mid)["measured_from"]
    choices = c.get("/api/v1/customers/account-choices?medium=water").json()["meters"]
    assert next(m for m in choices if m["id"] == mid)["measured_from"] == listed == c.get(f"{WATER}/meters/{mid}").json()["measured_from"]
    return listed


def test_an_opening_reading_of_a_water_meter_says_what_it_adds(late):  # noqa: F811
    c, settings, ids, mid = late
    use = water(c, mid, OPENS, 83).json()["use"]
    assert (use["from"], use["to"], use["litres"], use["unusual"], use["typical_daily_litres"]) == (iso(OPENS), iso(ADDED), 17_000.0, False, 1_200.0)
    assert water(c, mid, OPENS, 10).json()["use"]["unusual"] is True
    assert "use" not in water(c, mid, OPENS, 10, dry=False).json(), "said, not refused"


def test_a_water_meter_says_from_when_it_is_measured(late):  # noqa: F811
    c, settings, ids, mid = late
    set_switch(Database(settings.db_path), "customers.enabled", True)  # the names an account is made of are the customers' part
    assert measured_from(c, mid) == iso(ADDED)
    saved = water(c, mid, OPENS, 83, dry=False).json()
    assert measured_from(c, mid) == iso(OPENS)
    c.post(f"{WATER}/meters/{mid}/manual-readings/{saved['id']}/undo", json={})
    assert measured_from(c, mid) == iso(ADDED)
