"""TURNOVER-HOUR-AND-CARD-2800 with METERS-RATIO-2790: on one day the meter was replaced by one with another transformer ratio, and the place passed
to another customer. Each of the two changes cuts the day by its own rule, so this holds only when both are in. Every number is counted by hand.
Skipped only while that row is not in the tree."""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

import pytest
from test_bill_hours_2800 import DAY, SEP1, SEP30, YEARS_LATER, World
from test_energy_store import env, feed, local, ts  # noqa: F401 - the fixture

from smplwise.services import energy_sampler

pytest.importorskip("smplwise.services.meter_ratio", reason="METERS-RATIO-2790 is not in this tree")


def swapped(env) -> World:  # noqa: F811
    """1 kWh an hour until 14:00, half a kWh until 14:05. Then a meter whose number counts 20: 0.2 until 14:15, which is 4 kWh, and 20 kWh an hour."""
    w = World(env, until=local(2026, 9, 15, 14))
    noon = 15 * 24 + 14  # the meter began on 31 August
    r = w.c.post(f"/api/v1/energy/meters/{w.mid}/replace", json={
        "revision": w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"], "at": local(2026, 9, 15, 14, 5).isoformat(), "confirm": True,
        "old_final_reading_kwh": noon + 0.5, "new_start_reading_kwh": 0, "ratio": 20})
    assert r.status_code == 200, r.text
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + dt.timedelta(hours=h), (200 + 1_000 * h) * 20) for h in range(400)])  # stored as the sampler does, multiplied
    return w


@pytest.mark.parametrize("hour, minute, left", [
    (9, 0, "345.00"),
    (14, 3, "350.90"),   # the quarter hour of the two meters has 4.5 kWh: what is measured is not smaller, so it is split by the time, 3 of 15 minutes
    (14, 5, "351.50"),   # also at the very minute the meter was replaced
    (14, 7, "352.10"),
    (18, 15, "434.50"),  # four hours of 20 after the quarter hour
])
def test_nothing_is_lost_or_billed_twice_now_and_after_years(env, hour, minute, left):  # noqa: F811
    w = swapped(env)
    whole = w.month(w.old, SEP1, SEP30)["kwh"]
    w.hand_over(local(2026, 9, 15, hour, minute))
    for now in (local(2026, 10, 2), YEARS_LATER):
        if now is YEARS_LATER:
            assert energy_sampler.retention(w.db, w.settings, ts(now))["removed"]["intervals"] > 0
        old, new = w.month(w.old, SEP1, DAY, now)["kwh"], w.month(w.new, DAY, SEP30, now)["kwh"]
        assert old == left
        assert Decimal(old) + Decimal(new) == Decimal(whole) == Decimal(w.month(w.old, SEP1, SEP30, now)["kwh"])
    assert w.bill(w.old, SEP1, DAY)["totals"]["kwh"] == left


def test_at_the_minute_of_the_replacement_each_has_the_reading_of_his_own_meter(env):  # noqa: F811
    w = swapped(env)
    w.hand_over(local(2026, 9, 15, 14, 5))
    old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
    assert (old["meters"][0]["end"]["reading_kwh"], new["meters"][0]["start"]["reading_kwh"]) == ("374.500", "0.000")
    assert "ratio" not in old["meters"][0]["end"] and new["meters"][0]["start"]["ratio"] == "20", "each number is said with the ratio of its own meter"
    assert all("split_by_time" in [n["code"] for n in b["notes"]] for b in (old, new)), "an estimate is said to be one"
