"""WATER-OPENING-READING-2830: a reading of a water meter that counts nothing says why, with the reasons electricity has, so the page can say that nothing
changed. Before the meter was added it is refused, and the refusal carries the reason too. Invented meters and readings only."""
from __future__ import annotations

import datetime as dt

import pytest

from smplwise.db import Database
from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm
from test_energy_store import TZ, local, ts
from test_water_billing_s3 import account, bill, setup_billing
from test_water_opening_reading_2830 import ADDED, OPENS, WATER, _late, app, late, water  # noqa: F401 - `app` and `late` are fixtures

HOUR = dt.timedelta(hours=1)


def why(r) -> str:
    """The reason, wherever the answer has it: nothing is counted in any of these."""
    if r.status_code == 200:
        assert r.json()["effect"] == "record" and r.json()["use"] is None
        return r.json()["reason"]
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["read_at"], r.text
    return r.json()["details"]["reason"]


def feed(settings, mid: str, *points: tuple[dt.datetime, float]) -> None:
    store = wm.store_for(settings)
    for at, m3 in points:
        store.apply([st.Sample(mid, ts(at), int(m3 * 1_000_000), 20000.0)], TZ)


def limit(settings, mid: str, lph: int) -> None:
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (lph, mid))


def reported(c, settings, ids, mid):
    return water(c, mid, ADDED + 2 * HOUR, 100.1)


def outside_counter(c, settings, ids, mid):
    return water(c, mid, OPENS, 101)


def implausible(c, settings, ids, mid):
    limit(settings, mid, 100)
    return water(c, mid, OPENS, 0)


def billed(c, settings, ids, mid):
    b = bill(c, account(c, ids, "Late", {"m": mid})["id"])
    r = c.post(f"{WATER}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": "issue-late"})
    assert r.status_code == 200, r.text
    return water(c, mid, OPENS, 83)


def already_measured(c, settings, ids, mid):
    wm.store_for(settings).prune(raw_before=ts(local(2026, 9, 25)), intervals_before=0, daily_before=dt.date(2000, 1, 1))
    return water(c, mid, ADDED + dt.timedelta(days=3), 103)


def counter_events(c, settings, ids, mid):
    feed(settings, mid, (local(2026, 10, 3), 120), (local(2026, 10, 5), 0.05))  # a gap that ends with a reset
    return water(c, mid, local(2026, 10, 4), 120.5)


@pytest.mark.parametrize("case", [reported, outside_counter, implausible, billed, already_measured, counter_events], ids=lambda f: f.__name__)
def test_a_reading_that_counts_nothing_says_why(late, case):  # noqa: F811
    c, settings, ids, mid = late
    assert why(case(c, settings, ids, mid)) == case.__name__


def test_a_meter_that_never_reported(app):  # noqa: F811
    c, settings = app
    setup_billing(c, settings)
    mid = _late(c, settings)
    assert why(water(c, mid, OPENS, 83)) == "no_counter_data"
    assert why(water(c, mid, ADDED + 2 * HOUR, 83)) == "no_counter_data"


def test_a_reading_that_is_only_recorded_does_not_change_the_draft(late):  # noqa: F811
    """What the form says of it: the consumption and the bills did not change. And one that counts does change them."""
    c, settings, ids, mid = late
    draft = bill(c, account(c, ids, "Late", {"m": mid})["id"])
    r = water(c, mid, ADDED + 2 * HOUR, 90, dry=False)
    assert r.status_code == 200 and r.json()["effect"] == "record" and r.json()["reason"] == "reported"
    again = c.post(f"{WATER}/bills/{draft['id']}/recalculate", json={"row_version": draft["row_version"]}).json()
    assert (again["m3"], again["total"]) == (draft["m3"], draft["total"])
    assert water(c, mid, OPENS, 83, dry=False).json()["effect"] == "allocation"
    more = c.post(f"{WATER}/bills/{draft['id']}/recalculate", json={"row_version": again["row_version"]}).json()
    assert float(more["m3"]) == pytest.approx(float(draft["m3"]) + 17)
