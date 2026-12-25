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
from smplwise.services import meter_gaps as mg
from smplwise.services import water_meters as wm
from smplwise.services import water_runtime as wr

TZ = st.ZoneInfo("Asia/Jerusalem")


def feed(w, first: float, last: float, extra: int = 0, every: float = 1, stuck: float | None = None) -> None:
    """A reading an hour, of a meter that used an hour of use in each hour and `extra` beside them. `stuck`: the sensor goes on showing the number of that hour."""
    n = round((last - first) / every)
    w.store.apply([st.Sample(w.mid, w.start + round(h * 3600), w.raw(w.base + round(((h if stuck is None else stuck) + extra) * w.hour)), w.limit)
                   for h in (first + i * every for i in range(n + 1))], TZ)


def of_a_home(h: float) -> float:
    """What a home used until the hour `h`, in hours of use: little all day, a boiler from 19:00 to 20:00, and at the weekend a third less. A day is 0.826 (8.26 kWh)."""
    total = 0.0
    for day in range(-2, int(h // 24) + 1):
        a = min(24.0, max(0.0, h - day * 24))
        total += (0.024 * a + 0.25 * min(1.0, max(0.0, a - 19))) * (2 / 3 if day % 7 in (1, 2) else 1)
    return total


def home(w, use: float | None = None) -> None:
    """A reading each quarter of an hour of such a home, two weeks and more. Its number stands still from the hour 344 (October 15th, 08:00) to 416 (the 18th), a weekend
    among them, and then has `use` hours of use more; None: what it used. The meter of the water had another use in September, so the stop is late enough."""
    w.limit /= 10
    first, extra = w.at + 1, 0.0 if use is None else use - (of_a_home(416) - of_a_home(344))
    shown = lambda h: of_a_home(h) if h <= 344 else of_a_home(344) if h < 416 else of_a_home(h) + extra  # noqa: E731
    w.store.apply([st.Sample(w.mid, w.start + round(h * 3600), w.raw(w.base + round(shown(h) * w.hour)), w.limit) for h in (first + i / 4 for i in range((504 - first) * 4 + 1))], TZ)


def series(w, first: str = "2026-10-01", last: str = "2026-10-13", step: str = "1d", gaps: bool = True) -> dict:
    path, key = (f"/api/v1/energy/meters/{w.mid}/series", "step") if isinstance(w, Energy) else (f"/api/v1/infra/water/meters/{w.mid}/series", "bucket")
    zone = "T00:00:00+03:00"
    return w.ok(w.c.get(path, params={"from": first + zone, "to": last + zone, key: step, **({"gaps": True} if gaps else {})}))


def hours_of(w, item: dict) -> Decimal | None:
    v = item.get("wh") if isinstance(w, Energy) else None if item["litres"] is None else round(item["litres"] * 1000)
    return None if v is None else Decimal(v) / w.hour


def marks(got: dict) -> dict[str, str]:
    return {x["date"][-2:]: x["gap"] for x in got["items"] if "gap" in x}


def notes(bill: dict) -> list[str]:
    return [n["code"] for n in bill["snapshot"]["notes"]]


# ---------------------------------------------------------------- the days

def test_the_days_of_a_gap_say_that_they_are_split_by_time(world):  # noqa: F811
    feed(world, world.at + 1, 100)  # October 5th, 04:00
    feed(world, 172, 264)  # October 8th, 04:00
    got = series(world)
    assert [hours_of(world, x) for x in got["items"][:11]] == [24] * 11 and {x["coverage"] for x in got["items"][:11]} == {"full"}, "nothing is missing"
    assert got["gaps"] == [{"first_day": "2026-10-05", "last_day": "2026-10-08", "added_day": None}]
    assert marks(got) == dict.fromkeys(("05", "06", "07", "08"), "split")


def test_the_hours_say_it_too_and_only_where_the_gap_is(world):  # noqa: F811
    feed(world, world.at + 1, 100)
    feed(world, 172, 264)
    assert len(series(world, "2026-10-06", "2026-10-07", "1h")["gaps"]) == 1, "a day in the middle of it, in which nothing was read"
    assert series(world, "2026-10-02", "2026-10-04")["gaps"] == [] == series(world, "2026-10-09", "2026-10-11")["gaps"]


def test_a_gap_of_less_than_a_day_is_not_told(world):  # noqa: F811
    feed(world, world.at + 1, 100)
    feed(world, 123, 200)
    assert series(world)["gaps"] == []


def test_a_meter_that_is_still_silent_has_caught_up_with_nothing(world):  # noqa: F811
    feed(world, world.at + 1, 100)
    got = series(world, last="2026-10-09")
    assert got["gaps"] == [] and [x["coverage"] for x in got["items"][4:8]] == ["partial", "none", "none", "none"]


def test_a_gap_in_which_nothing_was_used_or_nobody_knows_what_is_not_told(world):  # noqa: F811
    """Back with the number it left with: there is nothing to split. Back with a lower number: what was used in between is not known, and the days say that they are not whole."""
    feed(world, world.at + 1, 100)
    feed(world, 172, 180, extra=-72)
    assert series(world, last="2026-10-08")["gaps"] == []
    for i, h in enumerate(range(260, 300)):
        world.store.apply([st.Sample(world.mid, world.start + h * 3600, world.raw(world.base // 2 + i * world.hour), world.limit)], TZ)
    got = series(world, "2026-10-08", "2026-10-13")
    assert got["gaps"] == [] and "full" not in {x["coverage"] for x in got["items"][1:3]}


def test_a_day_that_the_gap_only_touches_is_a_day_like_any_other(world):  # noqa: F811
    feed(world, world.at + 1, 100)
    feed(world, 169, 264)  # October 8th, 01:00
    assert marks(series(world)) == dict.fromkeys(("05", "06", "07"), "split")


def test_old_numbers_that_were_ignored_do_not_end_the_gap(world):  # noqa: F811
    """The integration sends an old number. It is not counted, and what counts afterwards is divided over that time too, so the gap goes on until then. More of them
    are a counter that fell, or METER-REPLAY-2820."""
    feed(world, world.at + 1, 100)
    feed(world, 166, 166, extra=-90)  # October 7th at 22:00, with the number of the hour 76
    feed(world, 170, 264)
    got = series(world)
    assert [hours_of(world, x) for x in got["items"][:11]] == [24] * 11
    assert got["gaps"] == [{"first_day": "2026-10-05", "last_day": "2026-10-08", "added_day": None}]


STUCK = {"every": 0.25}


def test_a_sensor_that_went_on_showing_its_last_number_puts_it_all_on_the_day_it_is_back(world):  # noqa: F811
    """What the owner described: 720 kWh after three days. No number is changed, and the day says whose they are."""
    feed(world, world.at + 1, 100, **STUCK)
    feed(world, 100.25, 171.75, stuck=100, **STUCK)
    feed(world, 172, 264, **STUCK)
    got = series(world)
    assert [hours_of(world, x) for x in got["items"][3:9]] == [24, 4, 0, 0, 92, 24] and {x["coverage"] for x in got["items"][:11]} == {"full"}
    assert got["gaps"] == [{"first_day": "2026-10-05", "last_day": "2026-10-08", "added_day": "2026-10-08"}] and marks(got) == {"08": "added"}
    for day, to in (("2026-10-05", "2026-10-06"), ("2026-10-06", "2026-10-07"), ("2026-10-07", "2026-10-08")):
        assert series(world, day, to)["gaps"] == got["gaps"], "a day of zeros is told whose it is, however long before the end it was"


@pytest.mark.parametrize("use,told", [(None, True), (3, True), (10, False), (29, False), (72, False)], ids=["what it used", "30", "100", "290", "720"])
def test_a_home_is_compared_with_its_days_and_not_with_its_boiler(world, use, told):  # noqa: F811
    """The reviewer's case. At the pace of the boiler all day long 290 kWh would be an ordinary use of three days."""
    home(world, use)
    got = series(world, "2026-10-11", "2026-10-21")
    assert bool(got["gaps"]) is told and marks(got) == ({"18": "added"} if told else {})


def test_a_place_that_was_empty_is_not_a_gap(world):  # noqa: F811
    """Three days without use, and then an ordinary day: nothing was caught up."""
    feed(world, world.at + 1, 100, **STUCK)
    feed(world, 100.25, 171.75, stuck=100, **STUCK)
    feed(world, 172, 264, extra=-72, **STUCK)
    got = series(world)
    assert got["gaps"] == [] and marks(got) == {} and hours_of(world, got["items"][5]) == 0


def test_the_gaps_are_looked_for_only_when_they_are_asked_for(world, monkeypatch):  # noqa: F811
    """The chart of a customer or of a year has no use for them. And a meter that was read all the time costs none of its readings."""
    feed(world, world.at + 1, 264, **STUCK)
    monkeypatch.setattr(st.EnergyStore, "silences", lambda *_a: pytest.fail("the readings were read"))
    assert series(world, "2026-10-03", "2026-10-11")["gaps"] == []
    monkeypatch.setattr(mg, "caught_up", lambda *_a: pytest.fail("nobody asked"))
    got = series(world, gaps=False)
    assert "gaps" not in got and marks(got) == {}


# ---------------------------------------------------------------- the bill: as it was

@pytest.mark.parametrize("extra", [0, 72], ids=["as ever", "twice as much as ever"])
def test_a_bill_with_a_gap_inside_it_is_whole_and_waits_for_nothing(world, extra):  # noqa: F811
    feed(world, world.at + 1, 100)
    feed(world, 172, 264, extra=extra)
    bill = world.draft()
    assert bill[world.q] == world.text(240 + extra) and notes(bill) == [] and world.asked(bill) == [] and world.asked(bill, "small") == []
    assert world.issue(bill)["state"] == "issued"


def test_a_bill_with_a_stuck_sensor_has_the_right_sum_and_waits_for_a_person(world):  # noqa: F811
    """The rule of the jumps, as it was: 72 hours of use in a quarter of an hour. Whether a completion should wait is a question of its own (part 5 of the change document)."""
    feed(world, world.at + 1, 100, **STUCK)
    feed(world, 100.25, 171.75, stuck=100, **STUCK)
    feed(world, 172, 264, **STUCK)
    bill = world.draft()
    assert (bill[world.q], notes(bill)) == (world.text(240), ["jump_counted"]) and [x[:2] for x in world.asked(bill)] == [("jump", world.text(72))]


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


def test_water_that_a_stuck_sensor_brought_at_once_is_not_an_unusual_use(alerts_app):  # noqa: F811
    c, settings = alerts_app
    mid = create(c, "sensor.water_a", kind="irrigation")
    age(settings, mid)
    store = wm.store_for(settings)
    v = weeks(store, mid, OFFICE, at(13, 0), at(14, 0, month=9))
    store.apply([st.Sample(mid, t, v, 20000.0) for t in range(at(13, 0) + 900, at(17, 12), 900)] + [st.Sample(mid, at(17, 12), v + 6_000_000, 20000.0)], TZ)
    run(settings, at(17, 12, 2))
    assert rows(settings, mid) == []


def test_a_wrong_number_after_a_stuck_sensor_is_an_unusual_use(alerts_app):  # noqa: F811
    """Four days and a half of the office are 10.8 m3 at most. 25 m3 are not what it used, so both alerts come, as before."""
    c, settings = alerts_app
    mid = create(c, "sensor.water_a", kind="irrigation")
    age(settings, mid)
    store = wm.store_for(settings)
    v = weeks(store, mid, OFFICE, at(13, 0), at(14, 0, month=9))
    store.apply([st.Sample(mid, t, v, 100_000.0) for t in range(at(13, 0) + 900, at(17, 12), 900)] + [st.Sample(mid, at(17, 12), v + 25_000_000, 100_000.0)], TZ)
    run(settings, at(17, 12, 2))
    assert sorted(r["kind"] for r in rows(settings, mid)) == ["abnormal", "burst"]


@pytest.mark.parametrize("every,turns,first", [(60, 60, True), (900, 900, False), (60, 900, False)], ids=["a reading a minute", "a reading a quarter", "read each minute, turns each quarter"])
def test_a_pipe_that_bursts_after_days_without_use_is_told(alerts_app, every, turns, first):  # noqa: F811
    """The number stood still because nobody was there, and then 24 m3 an hour run. Only the one step with which it moved again can be what the sensor kept back, so
    a meter whose number turns each minute alarms at once, and one that turns each quarter of an hour with the next turn, however often it is read."""
    c, settings = alerts_app
    mid = create(c, "sensor.water_a", kind="irrigation")
    age(settings, mid)
    store = wm.store_for(settings)
    v, back = weeks(store, mid, OFFICE, at(13, 0), at(14, 0, month=9)), at(17, 11, 45)
    store.apply([st.Sample(mid, t, v, 20000.0) for t in range(at(13, 0) + 900, back + 1, 900)], TZ)
    for quarter in (1, 2):
        store.apply([st.Sample(mid, t, v + (t - back) // turns * turns * 6_000_000 // 900, 20000.0) for t in range(back + (quarter - 1) * 900 + every, back + quarter * 900 + 1, every)], TZ)
        run(settings, back + quarter * 900 + 120)
        assert ("burst" in [r["kind"] for r in rows(settings, mid)]) is (first or quarter == 2)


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
