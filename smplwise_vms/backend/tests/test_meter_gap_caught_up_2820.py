"""METER-GAP-CAUGHT-UP-2820: a meter that was silent for days and came back with everything it measured.

The owner, 2026-12-24: such a month is whole. So the days say that their split is by time, nothing calls the energy that was caught up a jump, and a
bill does not wait for it. A gap that is still open, or that reaches over the end of the bill, keeps the rules that were there.

One hour of use is 10 kWh, or 50 L; October 1st at 00:00 is hour 0, and the first bill has the hours 0 to 240 (test_bill_removed_and_back_2800)."""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

import pytest
from test_bill_removed_and_back_2800 import SECOND, Energy, energy_app, water_app, world  # noqa: F401 - fixtures
from test_water_alerts_s2 import age, create, rows, run
from test_water_alerts_s2 import app as alerts_app  # noqa: F401 - a fixture
from test_water_alerts_s2 import local as at

from smplwise.services import energy_store as st
from smplwise.services import insights_waste as iw
from smplwise.services import water_meters as wm
from smplwise.services import water_runtime as wr

TZ = st.ZoneInfo("Asia/Jerusalem")


def feed(w, first: int, last: int, extra: int = 0, every: int = 1) -> None:
    """A reading an hour, of a meter that used an hour of use in each hour and `extra` beside them."""
    for h in range(first, last + 1, every):
        w.store.apply([st.Sample(w.mid, w.start + h * 3600, w.raw(w.base + (h + extra) * w.hour), w.limit)], TZ)


def series(w, first: str = "2026-10-01", last: str = "2026-10-13", step: str = "1d") -> dict:
    path, key = (f"/api/v1/energy/meters/{w.mid}/series", "step") if isinstance(w, Energy) else (f"/api/v1/infra/water/meters/{w.mid}/series", "bucket")
    zone = "T00:00:00+03:00"
    return w.ok(w.c.get(path, params={"from": first + zone, "to": last + zone, key: step}))


def hours_of(w, item: dict) -> Decimal | None:
    v = item.get("wh") if isinstance(w, Energy) else None if item["litres"] is None else round(item["litres"] * 1000)
    return None if v is None else Decimal(v) / w.hour


def notes(bill: dict) -> list[str]:
    return [n["code"] for n in bill["snapshot"]["notes"]]


# ---------------------------------------------------------------- the days

def test_the_days_of_a_gap_say_that_they_are_split_by_time(world):  # noqa: F811
    feed(world, world.at + 1, 100)  # October 5th, 04:00
    feed(world, 172, 264)  # October 8th, 04:00
    got = series(world)
    assert [hours_of(world, x) for x in got["items"][:11]] == [24] * 11 and {x["coverage"] for x in got["items"][:11]} == {"full"}, "nothing is missing"
    assert got["by_time"] == [{"first_day": "2026-10-05", "last_day": "2026-10-08"}]


def test_the_hours_say_it_too_and_only_where_the_gap_is(world):  # noqa: F811
    feed(world, world.at + 1, 100)
    feed(world, 172, 264)
    assert len(series(world, "2026-10-06", "2026-10-07", "1h")["by_time"]) == 1, "a day in the middle of it, in which nothing was read"
    assert series(world, "2026-10-02", "2026-10-04")["by_time"] == [] == series(world, "2026-10-09", "2026-10-11")["by_time"]


def test_a_gap_of_less_than_a_day_is_not_told(world):  # noqa: F811
    feed(world, world.at + 1, 100)
    feed(world, 123, 200)
    assert series(world)["by_time"] == []


def test_a_meter_that_is_still_silent_has_caught_up_with_nothing(world):  # noqa: F811
    feed(world, world.at + 1, 100)
    got = series(world, last="2026-10-09")
    assert got["by_time"] == [] and [x["coverage"] for x in got["items"][4:8]] == ["partial", "none", "none", "none"]


def test_a_gap_in_which_nothing_was_used_or_nobody_knows_what_is_not_told(world):  # noqa: F811
    """Back with the number it left with: there is nothing to split. Back with a lower number: what was used in between is not known, and the days say that they are not whole."""
    feed(world, world.at + 1, 100)
    feed(world, 172, 180, extra=-72)
    assert series(world, last="2026-10-08")["by_time"] == []
    for i, h in enumerate(range(260, 300)):
        world.store.apply([st.Sample(world.mid, world.start + h * 3600, world.raw(world.base // 2 + i * world.hour), world.limit)], TZ)
    got = series(world, "2026-10-08", "2026-10-13")
    assert got["by_time"] == [] and "full" not in {x["coverage"] for x in got["items"][1:3]}


# ---------------------------------------------------------------- the bill: as it was

@pytest.mark.parametrize("extra", [0, 72], ids=["as ever", "twice as much as ever"])
def test_a_bill_with_a_gap_inside_it_is_whole_and_waits_for_nothing(world, extra):  # noqa: F811
    feed(world, world.at + 1, 100)
    feed(world, 172, 264, extra=extra)
    bill = world.draft()
    assert bill[world.q] == world.text(240 + extra) and notes(bill) == [] and world.asked(bill) == [] and world.asked(bill, "small") == []
    assert world.issue(bill)["state"] == "issued"


def test_a_bill_of_a_silent_meter_says_so_and_the_next_one_has_the_rest(world):  # noqa: F811
    feed(world, world.at + 1, 200)
    first = world.draft()
    assert (first[world.q], notes(first)) == (world.text(200), ["meter_not_reporting"])
    world.issue(first)
    feed(world, 300, 504)
    second = world.draft(SECOND)
    assert (second[world.q], notes(second)) == (world.text(280), ["carried_in"]) and world.asked(second) == [], "200 and 280 are the 480 hours of both"


# ---------------------------------------------------------------- no false jump

RULES = {"baseline_days": 35, "abnormal_factor": 2, "abnormal_min_l": 500}


def weeks(store, mid: str, use: dict[int, int], until: int, first: int) -> int:
    """A reading an hour, evenly over each day, of a meter that uses `use[weekday]` mL a day (Monday is 0). The counter at `until`."""
    v = 1_000_000
    t = first
    while t <= until:
        store.apply([st.Sample(mid, t, v, 20000.0)], TZ)
        v += use[dt.datetime.fromtimestamp(t, TZ).weekday()] // 24
        t += 3600
    return v - use[dt.datetime.fromtimestamp(until, TZ).weekday()] // 24


OFFICE = {0: 2_400_000, 1: 2_400_000, 2: 2_400_000, 3: 2_400_000, 4: 24_000, 5: 24_000, 6: 2_400_000}


@pytest.mark.parametrize("used,fires", [(6_000_000, False), (24_000_000, True)], ids=["an ordinary use", "much more than ever"])
def test_water_that_was_caught_up_on_a_quiet_day_is_not_an_unusual_use(alerts_app, used, fires):  # noqa: F811
    """An office: 2.4 m3 on a working day, nearly nothing at the weekend. Silent from Tuesday October 13th to Saturday the 17th at noon: the share of
    the Saturday is a part of the working days. A use that is far above all these days together is told as before."""
    c, settings = alerts_app
    mid = create(c, "sensor.water_a", kind="irrigation")
    age(settings, mid)
    store = wm.store_for(settings)
    v = weeks(store, mid, OFFICE, at(13, 0), at(14, 0, month=9))
    store.apply([st.Sample(mid, at(17, 12), v + used, 20000.0)], TZ)
    run(settings, at(17, 12, 2))
    assert [r["kind"] for r in rows(settings, mid)] == (["abnormal"] if fires else [])


def test_what_is_measured_after_the_meter_is_back_counts_by_itself(alerts_app):  # noqa: F811
    """The gap was quiet. The pipe that bursts after it is told, although all the days together are still ordinary."""
    c, settings = alerts_app
    mid = create(c, "sensor.water_a", kind="irrigation")
    age(settings, mid)
    store = wm.store_for(settings)
    v = weeks(store, mid, OFFICE, at(13, 0), at(14, 0, month=9))
    store.apply([st.Sample(mid, at(17, 8), v + 100_000, 20000.0)], TZ)
    for i in range(1, 17):
        store.apply([st.Sample(mid, at(17, 8) + i * 900, v + 100_000 + i * 50_000, 20000.0)], TZ)
    run(settings, at(17, 12, 2))
    assert [r["kind"] for r in rows(settings, mid)] == ["abnormal"]


def test_a_short_silence_changes_nothing_in_the_rule(alerts_app):  # noqa: F811
    c, settings = alerts_app
    mid = create(c, "sensor.water_a", kind="irrigation")
    age(settings, mid)
    store = wm.store_for(settings)
    v = weeks(store, mid, OFFICE, at(17, 0), at(14, 0, month=9))
    store.apply([st.Sample(mid, at(17, 12), v + 900_000, 20000.0)], TZ)
    run(settings, at(17, 12, 2))
    assert [r["kind"] for r in rows(settings, mid)] == ["abnormal"]


def test_a_night_inside_a_gap_is_not_a_night_with_an_unusual_use(energy_app):  # noqa: F811
    """A shop: 20 kWh an hour by day and 1 at night. Silent from noon to noon two days later: the nights get a share of the days."""
    from smplwise.services import insights_common as ic

    w = Energy(energy_app)
    v, end = w.base, w.start + 30 * 86400
    gap = (w.start + 26 * 86400 + 12 * 3600, w.start + 28 * 86400 + 12 * 3600)
    for t in range(w.start - 7 * 86400, end + 1, 3600):
        if not gap[0] < t < gap[1]:
            w.store.apply([st.Sample(w.mid, t, v, w.limit)], TZ)
        v += 20_000 if 7 <= dt.datetime.fromtimestamp(t, TZ).hour < 22 else 1_000
    with w.db.connection(mode="read") as conn:
        got = iw.energy(conn, w.store, None, w.start + 20 * 86400, end, ic.load(conn)["waste"], TZ)
    assert got["available"] and got["items"] == []


def test_the_rule_reads_no_readings_on_an_ordinary_day():
    """The question about the gap is asked only on a day that is over the limit."""
    today = dt.date(2026, 10, 20)

    class Quiet:
        def daily(self, _mid, _a, _b):
            return {today - dt.timedelta(days=7 * k): (400_000, 86400) for k in (1, 2)}

        def intervals(self, _mid, a, _b):
            return [(a, 700_000, 900, 0)]

    due = int(dt.datetime(2026, 10, 20, 12, 0, tzinfo=TZ).timestamp())
    assert wr.judge_abnormal(Quiet(), {"id": "m", "created_at": "2026-01-01T00:00:00Z"}, RULES, due, TZ)["fires"] is False
