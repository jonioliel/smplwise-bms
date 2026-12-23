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


def swapped(env, ratio: int = 20, corrected: str | None = None) -> World:  # noqa: F811
    """1 kWh an hour until 14:00, half a kWh until 14:05. Then a meter whose number counts 20: 0.2 until 14:15, which is 4 kWh, and 20 kWh an hour.
    `ratio`: the one that was typed at the replacement. `corrected`: the ratio was first corrected to 20 from this later day, and only then the replacement
    was written down. The new meter is counted then on the scale of the one before it, which is 1."""
    w = World(env, until=local(2026, 9, 15, 14))
    if corrected:
        r = w.c.post(f"/api/v1/energy/meters/{w.mid}/ratio", json={
            "revision": w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"], "effective_date": corrected, "ratio": 20})
        assert r.status_code == 200, r.text
    noon = 15 * 24 + 14  # the meter began on 31 August
    r = w.c.post(f"/api/v1/energy/meters/{w.mid}/replace", json={
        "revision": w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"], "at": local(2026, 9, 15, 14, 5).isoformat(), "confirm": True,
        "old_final_reading_kwh": noon + 0.5, "new_start_reading_kwh": 0, "ratio": ratio})
    assert r.status_code == 200, r.text
    counted = 1 if corrected else ratio  # stored as the sampler does, multiplied
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + dt.timedelta(hours=h), (200 + 1_000 * h) * counted) for h in range(400)])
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


@pytest.mark.parametrize("hour, minute, left", [
    (9, 0, "345.00"),
    (14, 3, "350.30"),   # what each of the two meters counted in the quarter hour is known: 3 of the 5 minutes of the old one
    (14, 5, "350.50"),   # all that the old one counted
    (14, 7, "351.30"),   # and 2 of the 10 minutes of the new one
    (18, 15, "434.50"),
])
@pytest.mark.parametrize("first", ["the replacement", "the correction"])
def test_a_ratio_that_was_corrected_later_is_only_of_the_new_meter(env, hour, minute, left, first):  # noqa: F811
    """The new meter was entered without its ratio, the place passed on, and only then the ratio was corrected from the day of the replacement.
    Or the ratio was corrected from the next day, and only then the replacement was written down, with its time."""
    if first == "the correction":
        w = swapped(env, corrected="2026-09-16")
        w.hand_over(local(2026, 9, 15, hour, minute))
    else:
        w = swapped(env, ratio=1)
        w.hand_over(local(2026, 9, 15, hour, minute))
        r = w.c.post(f"/api/v1/energy/meters/{w.mid}/ratio", json={
            "revision": w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"], "effective_date": "2026-09-15", "ratio": 20})
        assert r.status_code == 200, r.text
    for now in (local(2026, 10, 2), YEARS_LATER):
        if now is YEARS_LATER:
            assert energy_sampler.retention(w.db, w.settings, ts(now))["removed"]["intervals"] > 0
        old, new = w.month(w.old, SEP1, DAY, now)["kwh"], w.month(w.new, DAY, SEP30, now)["kwh"]
        assert (old, Decimal(old) + Decimal(new)) == (left, Decimal("7749.50")), "350.5 of the old meter, and 4 and 369.75 hours of 20 of the new one"
    assert w.bill(w.old, SEP1, DAY)["totals"]["kwh"] == left


def test_at_the_minute_of_the_replacement_each_has_the_reading_of_his_own_meter(env):  # noqa: F811
    w = swapped(env)
    w.hand_over(local(2026, 9, 15, 14, 5))
    old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
    assert (old["meters"][0]["end"]["reading_kwh"], new["meters"][0]["start"]["reading_kwh"]) == ("374.500", "0.000")
    assert "ratio" not in old["meters"][0]["end"] and new["meters"][0]["start"]["ratio"] == "20", "each number is said with the ratio of its own meter"
    assert all("split_by_time" in [n["code"] for n in b["notes"]] for b in (old, new)), "an estimate is said to be one"


def test_the_last_number_of_the_old_meter_has_the_ratio_it_was_read_with(env):  # noqa: F811
    """The ratio of the old meter is corrected from midnight, and the meter is replaced five minutes later. Its last reading is from before midnight."""
    w = World(env, until=local(2026, 9, 14, 23, 45))
    revision = lambda: w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"]  # noqa: E731
    for path, body in (("ratio", {"effective_date": "2026-09-15", "ratio": 20}),
                       ("replace", {"at": local(2026, 9, 15, 0, 5).isoformat(), "confirm": True, "new_start_reading_kwh": 0, "ratio": 1})):
        r = w.c.post(f"/api/v1/energy/meters/{w.mid}/{path}", json={"revision": revision(), **body})
        assert r.status_code == 200, r.text
    feed(w.store, w.mid, [(local(2026, 9, 15, 0, 15) + dt.timedelta(hours=h), 200 + 1_000 * h) for h in range(400)])
    w.hand_over(local(2026, 9, 15, 0, 5))
    end = w.bill(w.old, SEP1, DAY)["meters"][0]["end"]
    assert (end["reading_kwh"], end["kind"]) == ("359.750", "interpolated")
    assert not {"face_kwh", "ratio"} & set(end), "the number on the meter was 359.75 then, and is not divided by the later ratio"
