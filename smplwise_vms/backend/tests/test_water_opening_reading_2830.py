"""METER-OPENING-READING-2830, the water part: a water meter takes an opening reading of up to 62 days before it was added, as an electricity meter does,
so the bill of the month it was added in can begin where the month begins. Before the meter only an opening reading that counts is accepted. Invented
meters and readings only."""
from __future__ import annotations

import datetime as dt

import pytest

import test_water_billing_s3 as _water
from smplwise.db import Database
from smplwise.services import water_meters as wm
from test_energy_store import TZ, local, ts
from test_water_billing_s3 import account, bill, feed_hourly, setup_billing

UTC = dt.timezone.utc
WATER = _water.API
app = _water.app  # the world of the water bills


def iso(at: dt.datetime) -> str:
    return at.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


ADDED = local(2026, 9, 15, 10)
OPENS = local(2026, 9, 1)


@pytest.fixture()
def late(app):
    """A water meter that was added in the middle of September and showed 100 cubic metres then: 1.2 a day since."""
    c, settings = app
    ids = setup_billing(c, settings)
    mid = _late(c, settings)
    feed_hourly(settings, {mid: 50}, ts(ADDED), ts(local(2026, 10, 1)), base_ml=100_000_000)
    return c, settings, ids, mid


def _late(c, settings) -> str:
    from smplwise.services import ha_sync

    db = Database(settings.db_path)
    with db.connection() as conn:
        ha_sync.upsert_state(conn, {"entity_id": "sensor.water_late", "state": "100000", "attributes": {"friendly_name": "Late", **_water.W}})
    mid = _water.meter(c, "sensor.water_late", kind="sub")
    with db.connection() as conn:
        conn.execute("UPDATE water_meters SET created_at = ? WHERE id = ?", (iso(ADDED), mid))
        conn.execute("UPDATE water_meter_epochs SET started_at = ? WHERE meter_id = ?", (iso(ADDED), mid))
    return mid


def water(c, mid: str, at: dt.datetime, m3: float, dry: bool = True):
    return c.post(f"{WATER}/meters/{mid}/manual-readings", json={"read_at": iso(at), "value": str(m3), "unit": "m3", "dry_run": dry})


def test_a_water_meter_takes_the_opening_reading_of_the_month_it_was_added_in(late):
    c, settings, ids, mid = late
    acc = account(c, ids, "Late", {"m": mid})
    half = bill(c, acc["id"])
    before = half["snapshot"]["meters"][0]
    assert before["start"]["kind"] == "first_reading"
    r = water(c, mid, OPENS, 83)
    assert r.status_code == 200, r.text
    assert (r.json()["effect"], r.json()["reason"]) == ("allocation", "head_gap")
    saved = water(c, mid, OPENS, 83, dry=False).json()
    assert saved["effect"] == "allocation"
    again = c.post(f"{WATER}/bills/{half['id']}/recalculate", json={"row_version": half["row_version"]})
    assert again.status_code == 200, again.text
    m = again.json()["snapshot"]["meters"][0]
    assert m["start"]["at"] == iso(OPENS) and float(m["start"]["reading_m3"]) == 83
    assert float(m["consumption_m3"]) == pytest.approx(float(before["consumption_m3"]) + 17)
    undone = c.post(f"{WATER}/meters/{mid}/manual-readings/{saved['id']}/undo", json={})
    assert undone.status_code == 200, undone.text
    store = wm.store_for(settings)
    assert not store.consumption(mid, ts(OPENS), ts(ADDED), tz=TZ, interval_floor=None)["wh"]


def test_before_the_meter_only_an_opening_reading_and_not_of_long_ago(late):
    c, settings, ids, mid = late
    assert water(c, mid, ADDED - dt.timedelta(days=61), 60).status_code == 200
    for at, m3 in ((ADDED - dt.timedelta(days=63), 60), (OPENS, 101)):  # too long ago; above the first reading
        r = water(c, mid, at, m3)
        assert r.status_code == 422 and r.json()["details"]["fields"] == ["read_at"], r.text
    issued = bill(c, account(c, ids, "Late", {"m": mid})["id"])
    r = c.post(f"{WATER}/bills/{issued['id']}/issue", json={"row_version": issued["row_version"], "client_request_id": "issue-late"})
    assert r.status_code == 200, r.text
    assert water(c, mid, OPENS, 83).status_code == 422, "inside a bill that was issued"


def test_a_water_meter_that_never_reported_takes_no_opening_reading_yet(app):
    c, settings = app
    setup_billing(c, settings)
    r = water(c, _late(c, settings), OPENS, 83)
    assert r.status_code == 422 and r.json()["code"] == "validation"


def test_the_first_life_covers_what_was_before_the_meter_and_nothing_after_its_end(late):
    c, settings, ids, mid = late
    db = Database(settings.db_path)
    with db.connection() as conn:
        first = wm.epochs(conn, mid)[0]
        conn.execute("UPDATE water_meter_epochs SET ended_at = ? WHERE id = ?", (iso(ADDED + dt.timedelta(days=5)), first["id"]))
    r = water(c, mid, ADDED + dt.timedelta(days=6), 110)
    assert r.status_code == 422 and r.json()["code"] == "validation", r.text
    assert water(c, mid, OPENS, 83).json()["reason"] == "head_gap"
