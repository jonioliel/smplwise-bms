"""METER-OPENING-READING-2830, its first commit (6fc1239985), in a bill of "the main meter less a sub meter": the sub meter was added after the period
began, so the bill has the whole of the main meter until somebody types what the sub meter showed on the first day. In water that reading was refused.

In hours of use: the main meter uses 1 an hour and the sub meter 0.4. The bill has the hours 0 to 240, and the sub meter reports from hour 265 only: 240
until the opening reading is there (12 cubic metres), and 240 - 96 = 144 with it (7.2). Every name and number is invented."""
from __future__ import annotations

import datetime as dt

import pytest
from bill_ratio_story_2790 import account as energy_account
from test_bill_removed_and_back_2800 import SECOND, TZ, energy_app, water_app, world  # noqa: F401 - fixtures
from test_energy_store import add_meter
from test_water_billing_s3 import SENSORS, meter
from test_water_billing_s3 import account as water_account

from smplwise.services import energy_store as st
from smplwise.services import ha_sync

REPORTS = 265  # the first hour of the sub meter
LAST = 504


def iso(ts: int) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@pytest.fixture()
def w(world):  # noqa: F811
    """The world of one meter, with a sub meter that was added half an hour before its first report, and an account of the one less the other."""
    added = iso(world.start + REPORTS * 3600 - 1800)
    if world.q == "kwh":
        world.sub, world.sub_hour, world.sub_base = add_meter(world.db, "tenant", added), 4_000, 500_000_000
        world.aid = energy_account(world.c, "less the tenant", "[feeder] - [tenant]", world.tariff)
        return world
    with world.db.connection() as conn:
        ha_sync.upsert_state(conn, {"entity_id": "sensor.water_boiler", "state": "1000", "attributes": {"friendly_name": "water boiler", **SENSORS["sensor.water_main"][2]}})
    world.sub, world.sub_hour, world.sub_base = meter(world.c, "sensor.water_boiler", kind="sub"), 20_000, 5_000_000
    with world.db.connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = ?, created_at = ? WHERE id = ?", (world.limit, added, world.sub))
        conn.execute("UPDATE water_meter_epochs SET started_at = ? WHERE meter_id = ?", (added, world.sub))
    world.aid = water_account(world.c, world.ids, "less a new meter", {"op": "-", "args": [{"m": world.mid}, {"m": world.sub}]})["id"]
    return world


def sub_reports(w) -> None:
    for h in range(REPORTS, LAST + 1):
        w.store.apply([st.Sample(w.sub, w.start + h * 3600, w.sub_base + h * w.sub_hour, w.limit)], TZ)


def typed(w):
    """What the sub meter showed when the period began."""
    value, unit = (w.sub_base / 1000, "kWh") if w.q == "kwh" else (w.sub_base / 1_000_000, "m3")
    return w.c.post(f"{w.api}/meters/{w.sub}/manual-readings", json={"read_at": iso(w.start), "value": str(value), "unit": unit})


def opening(w) -> None:
    r = w.ok(typed(w))
    assert (r.get("reading") or r)["effect"] == "allocation"


def test_the_opening_reading_before_the_issue(w):
    w.until(LAST)
    sub_reports(w)
    draft = w.draft()
    assert draft[w.q] == w.text(240)
    opening(w)
    assert w.again(draft)[w.q] == w.text(144)


def test_issued_too_high_cancelled_and_issued_again(w):
    w.until(264)
    first = w.issue(w.draft())
    assert first[w.q] == w.text(240)
    w.until(LAST)
    sub_reports(w)
    w.ok(w.c.post(f"{w.api}/bills/{first['id']}/void", json={"reason": "too high"}))
    opening(w)
    assert w.issue(w.draft())[w.q] == w.text(144)
    assert w.draft(SECOND)[w.q] == w.text(144), "and the bill after it"


def test_while_the_bill_is_issued_the_reading_is_not_counted_and_a_correction_changes_nothing(w):
    """The days are billed. Electricity keeps the reading for comparison, and water refuses one of before the meter was added."""
    w.until(264)
    first = w.issue(w.draft())
    w.until(LAST)
    sub_reports(w)
    r = typed(w)
    if w.q == "kwh":
        assert w.ok(r)["reading"]["effect"] == "record"
    else:
        assert r.status_code == 422 and r.json()["details"]["fields"] == ["read_at"], r.text
    assert w.issue(w.correct(first))[w.q] == w.text(240)


def test_the_numbers_by_hand(w):
    assert (w.text(240), w.text(144)) == {"m3": ("12.000", "7.200"), "kwh": ("2400.00", "1440.00")}[w.q]
