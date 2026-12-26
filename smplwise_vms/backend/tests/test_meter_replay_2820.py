"""METER-REPLAY-2820 (docs/changes/METER-REPLAY-2820.md): a gateway that was cut off sends its newest reading, and then all the old ones once more. The
time without readings is counted once, and a counter that really fell loses nothing in silence.

Invented meters only. 12 kW, 1 kWh each five minutes; and water, 600 litres an hour, 50 litres each five minutes. What is right is computed by hand from
that. Every case goes through the store, minute by minute, and the pure rules that carry their memory along say the same."""
from __future__ import annotations

import datetime as dt
import uuid
from collections.abc import Callable
from decimal import Decimal
from types import SimpleNamespace

import pytest
from bill_ratio_story_2790 import account as energy_account
from meter_control_world import ENERGY, iso
from test_bill_removed_and_back_2800 import energy_app, water_app, world  # noqa: F401 - the fixtures
from test_bill_same_days_2800 import _backdate
from test_elec_climb_hold_2810 import auto  # noqa: F401 - the fixture
from test_energy_store import add_meter
from test_meter_clock_jump_2810 import days, new
from test_meter_false_reading_2790 import BASE, MEDIA, T0, TZ, Field, codes
from test_meters_easy_connect_2780 import KWH, connect, device, pick, state, tick, used_kwh, w  # noqa: F401 - the fixture
from test_meters_ratio_2780 import back, now

from smplwise.services import energy_counter as ec
from smplwise.services import energy_sampler, energy_store, meter_clock
from smplwise.services.energy_billing_provider import MeterEvent
from smplwise.services.energy_store import EnergyStore, Sample

CUT = 500  # the minute of the last reading before the cable was out; it stood at 100 steps then
Shows = Callable[[int], "int | None"]


def steps(medium: str, n: int) -> int:
    _p, _limit, base, step = MEDIA[medium]
    return base + step * n


def replay(medium: str, gap: int, pace: float = 1, *, order: int = 1, newest_first: bool = True, sent_before: int = 0) -> Shows:
    """Cut off for `gap` minutes. Then the newest reading, and the old ones once more: `pace` in a minute."""
    back = CUT + gap
    old = [steps(medium, m // 5) for m in range(CUT - sent_before, back, 5)][::order]
    seq = [steps(medium, back // 5)] * newest_first + old

    def shows(m: int) -> int | None:
        if CUT < m < back:
            return None
        i = int((m - back) * pace)
        return seq[i] if 0 <= i < len(seq) else steps(medium, m // 5)

    return shows


def feed(store: EnergyStore, medium: str, shows: Shows, minutes: range) -> None:
    """A look every minute; an hour of looks in one write, to be quick."""
    for hour in (minutes[i:i + 60] for i in range(0, len(minutes), 60)):
        store.apply([Sample("m", T0 + 60 * m, shows(m), MEDIA[medium][1]) for m in hour], TZ)


def counted(store: EnergyStore) -> int:
    return sum(days(store).values())


def pure(medium: str, shows: Shows, minutes: int) -> int:
    """The rules alone over what the store kept a row of, with the memory that they carry along."""
    profile, limit = MEDIA[medium][:2]
    state, wh, kept = ec.CounterState(), 0, None
    for m in range(minutes):
        v = shows(m)
        if v is None or (kept is not None and v == kept[1] and m - kept[0] < 15):
            continue
        o = ec.process(state, T0 + 60 * m, v, limit, profile=profile)
        state, wh, kept = o.state, wh + sum(x.wh for x in o.spans), (m, v)
    return wh


def told(store: EnergyStore, minutes: int) -> list[tuple[str, int | None]]:
    """What the office is told about before a bill of these minutes is issued, without the question about old numbers that were not counted: `waits_as_old`."""
    return [(k, d) for _t, k, d in store.odd_steps("m", T0, T0 + 60 * minutes) if k != "old_numbers"]


def waits_as_old(store: EnergyStore, a: int, b: int) -> bool:
    """Of the bill of these minutes: does it wait because of numbers that were taken for old ones? 2.81 said that the counter fell, and waited."""
    return any(k == "old_numbers" and d != 0 for _t, k, d in store.odd_steps("m", T0 + 60 * a, T0 + 60 * b))


# ------------------------------------------------------------------ a meter that is read once an hour

def hourly(medium: str, hours: int) -> tuple[ec.CounterState, int]:
    """One reading an hour, 12 steps of use in each: the state after the last one, and what was counted."""
    state, wh = ec.CounterState(), 0
    for h in range(hours + 1):
        o = ec.process(state, T0 + 3600 * h, steps(medium, 12 * h), MEDIA[medium][1], profile=MEDIA[medium][0])
        state, wh = o.state, wh + sum(x.wh for x in o.spans)
    return state, wh


@pytest.mark.parametrize("medium", MEDIA)
def test_what_an_hourly_meter_showed_weeks_ago_is_no_old_report(medium):
    """A month of hours, and then the numbers of two weeks before. Every hour was a time without readings, and each kept the one before it open: they waited."""
    profile, limit, _base, _step = MEDIA[medium]
    state, _wh = hourly(medium, 720)
    assert state.gaps and min(g[2] for g in state.gaps) >= T0 + 3600 * 720 - ec.OLD_SENT_S - ec.MEASURED_SPAN_S, "a day back, and no more"
    first = ec.process(state, T0 + 3600 * 720 + 300, steps(medium, 12 * 350), limit, profile=profile)
    second = ec.process(first.state, T0 + 3600 * 720 + 600, steps(medium, 12 * 350 + 1), limit, profile=profile)
    assert second.flags & ec.F_REBASE and not second.flags & ec.F_OLD


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("back", [5, 10, 23, 30])
@pytest.mark.parametrize("pace", [1, 2, 4])
def test_an_hourly_meter_that_really_fell_loses_nothing(medium, back, pace):
    """It fell to what it showed `back` hours before, and uses `pace` times as much from then on. That can be an old report for some hours, and it waits; in
    the end all of the 59 hours after the fall are counted. By hand: 240 hours of 12 steps, and 59 of 12 times the pace."""
    profile, limit, _base, step = MEDIA[medium]
    state, wh = hourly(medium, 240)
    for h in range(60):
        o = ec.process(state, T0 + 3600 * (241 + h), steps(medium, 12 * (240 - back + pace * h)), limit, profile=profile)
        state, wh = o.state, wh + sum(x.wh for x in o.spans)
    assert wh == (240 + 59 * pace) * 12 * step


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("jumps", [range(5, 6), range(3, 6)], ids=["one false reading", "three of them"])
@pytest.mark.parametrize("much", [130, 400])
def test_an_hourly_meter_that_fell_and_then_jumped_is_asked_about(tmp_path, medium, jumps, much):
    """It fell to what it showed 5 hours before, and minutes later it shows false numbers, `much` steps too many. Then up to 0.42 hours of use can be missing, or the
    jump is counted: the limit that is written in the document. What must not happen is that nobody is asked."""
    limit = MEDIA[medium][1]
    store = new(tmp_path, medium, "m")
    store.apply([Sample("m", T0 + 3600 * h, steps(medium, 12 * h), limit) for h in range(241)], TZ)
    fell = T0 + 3600 * 240
    store.apply([Sample("m", fell + 300 * i, steps(medium, 12 * 235 + i - 1 + (much if i in jumps else 0)), limit) for i in range(1, 145)], TZ)
    asked = [k for _t, k, _d in store.odd_steps("m", T0, fell + 300 * 145)]
    assert "level_down" in asked and set(asked) & {"jump", "uncounted", "maybe_fell"}


# ------------------------------------------------------------------ the old readings, once more

@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("gap", [60, 120, 240, 600])
@pytest.mark.parametrize("pace", [0.5, 1, 2, 12])
def test_the_time_without_readings_is_counted_once(tmp_path, medium, gap, pace):
    """By hand: at minute 1435 the counter stands 287 steps above where it began, whatever was sent in between."""
    store, shows = new(tmp_path, medium, "m"), replay(medium, gap, pace)
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3] == pure(medium, shows, 1440)
    assert told(store, 1440) == [], "what is counted right asks nothing"


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("second", [1200, 1800], ids=["20 hours", "30 hours"])
def test_the_rest_of_a_day_comes_after_a_second_cut(tmp_path, medium, second):
    """Cut off for a day. In the three hours after it 180 of the 288 old readings came, one a minute, and then the gateway was cut off again, for longer. It goes
    on with the 108 that are left, and then with those of the second time. By hand: each five minutes one step, whatever was sent."""
    first_back, cut_again = CUT + 1440, CUT + 1440 + 180
    live = cut_again + second
    old = [steps(medium, m // 5) for m in (*range(CUT, first_back, 5), *range(cut_again, live, 5))]

    def shows(m: int) -> int | None:
        if CUT < m < first_back or cut_again < m < live:
            return None
        i = m - first_back - 1 if first_back < m <= cut_again else 180 + m - live - 1 if m > live else -1
        return old[i] if 0 <= i < len(old) else steps(medium, m // 5)

    minutes = live + 1440
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(minutes))
    assert counted(store) == (minutes - 1) // 5 * MEDIA[medium][3] == pure(medium, shows, minutes)
    assert told(store, minutes) == [], "what is counted right asks nothing"


# ------------------------------------------------------------------ false numbers on two bills

DAY = 1440


def slowly(load: int, second: int) -> tuple[Shows, int]:
    """A steady `load` (Wh or ml an hour), cut off for two days at 01:00 of the second one, back for three hours, and cut off again for `second` minutes. Then all the old
    readings of both times, one each two minutes: 2.5 times as fast as the meter is, too fast for a fall and slow enough to be taken for one in the end. The second is the
    first minute with the live number again."""
    first, again = DAY + 60, 3 * DAY + 60
    cut, live = again + 180, again + 180 + second
    old = [*range(first, again, 5), *range(cut, live, 5)]

    def shows(m: int) -> int | None:
        if first < m < again or cut < m < live:
            return None
        i = (m - live - 1) // 2
        return 150_000_000 + load * ((old[i] if m > live and i < len(old) else m // 5 * 5)) // 60

    return shows, live + 1 + 2 * len(old)


def parts(store: EnergyStore, a: int, b: int) -> list[tuple[str, int | None]]:
    """What a bill of these days says, as bill_readings.read has it: of false numbers that went on after it, only its own part."""
    found = store.odd_steps("m", T0 + 60 * DAY * a, T0 + 60 * DAY * b)
    known = {t: d for t, k, d in found if k == "false_part"}
    return [("overcounted" if k == "false_part" else k, d) for t, k, d in found if k != "old_numbers" and not (k == "overcounted" and (t in known or t >= T0 + 60 * DAY * b))]


@pytest.mark.parametrize("medium", MEDIA)
def test_false_numbers_that_go_on_after_a_bill_are_told_on_it_too(tmp_path, medium):
    """The bill of four days ends 79 minutes before the counter is back at its level, and nearly all that was counted twice is in it. Only the bill after it was asked."""
    load = {"electricity": 12_000, "water": 600_000}[medium]
    shows, live = slowly(load, 90)
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(live + DAY))
    per_day = days(store)
    too_much = [n - 24 * load for n in per_day.values()][:5]
    assert too_much[:3] == [0, 0, 0] and too_much[3] > 10 * too_much[4] > 0
    assert parts(store, 0, 3) == [], "it ended before them"
    assert parts(store, 0, 4) == [("overcounted", pytest.approx(too_much[3], rel=0.01))]
    assert parts(store, 0, 5) == parts(store, 4, 5) == [("overcounted", sum(too_much))], "as before: where the counter was back"
    assert parts(store, 5, 6) == []


def test_old_readings_that_went_on_after_a_bill_with_a_fall_are_told_on_the_next_one(tmp_path):
    """Water, 20 litres an hour, the second time without readings is two days as well. The counter `fell` on the sixth day, which is asked, and climbs 2.5 times as fast as the
    meter until the ninth. The bill that begins on the seventh has 1.33 m3 too much and was asked nothing."""
    shows, live = slowly(20_000, 2880)
    store = new(tmp_path, "water", "m")
    feed(store, "water", shows, range(live + DAY))
    per_day = days(store)
    assert [k for k, _d in parts(store, 0, 6)] == ["level_down"]
    assert parts(store, 6, 9) == [("overcounted", pytest.approx(sum(list(per_day.values())[6:9]) - 3 * 24 * 20_000, rel=0.01))]
    assert parts(store, 9, 10) == []


@pytest.mark.parametrize("medium", MEDIA)
def test_a_bill_that_ends_as_the_counter_falls_has_nothing_of_it(tmp_path, medium):
    """The last reading is of 23:59 and the first false one of 00:00: not one false number is in the days before."""
    shows = replay(medium, 60, 0.5)
    moved = lambda m: shows(m - (3 * DAY - (CUT + 62)))  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, lambda m: None if m < 2 * DAY else moved(m), range(2 * DAY, 4 * DAY))
    falls = min(m for m in range(3 * DAY - 5, 3 * DAY + 5) if moved(m) is not None and moved(m - 1) is not None and moved(m) < moved(m - 1))
    assert falls == 3 * DAY and parts(store, 2, 3) == []


def test_a_bill_that_ends_at_night_asks_although_the_day_after_it_used_much(tmp_path):
    """False numbers from 22:00, 1.5 kWh of them until midnight and 28 after it, and at 10:00 the counter shows the truth: 20 kWh more than at 22:00. Spread evenly
    that would be 3.3 kWh until midnight, more than was counted: the bill still asks, about no more than it has."""
    store = new(tmp_path, "electricity", "m")
    first, last = DAY * 6 - 120, DAY * 6 + 600

    def shows(m: int) -> int:
        if m < first:
            return 1_000_000 - (first - m) * 5
        return 970_000 + (m - first) * 25 // 2 if m < DAY * 6 else 971_500 + (m - DAY * 6) * 47 if m < last else 1_020_000 + (m - last) * 5

    feed(store, "electricity", shows, range(DAY * 7))
    [part] = [d for k, d in parts(store, 5, 6) if k == "overcounted"]
    assert 1_000 < part <= 1_600


def test_a_fall_within_a_fall_is_told_once(tmp_path):
    """The counter shows 1,000 at 10:00, then 900 and up to 950, then 920 and up to 1,000 again on the next day, eight times as fast as it is. What was added
    twice in the next day is what was counted there, and not that and the part of the second fall once more."""
    store = new(tmp_path, "electricity", "m")
    base, first = 150_000_000, DAY * 5 + 600
    line = [(0, 850), (first, 1_000), (first + 5, 900), (first + 500, 950), (first + 505, 920), (first + 1_305, 1_000)]

    def shows(m: int) -> int:
        a, b = next((p, q) for p, q in zip(line, [*line[1:], (line[-1][0] + 10_000, 1_010)]) if p[0] <= m < q[0])
        rose = 0 if b[1] < a[1] else (b[1] - a[1]) * 1000 * (m - a[0]) // (b[0] - a[0])
        return base + a[1] * 1000 + rose

    feed(store, "electricity", shows, range(first + DAY * 2))
    told_ = [d for k, d in parts(store, 6, 7) if k == "overcounted"]
    assert len(told_) == 1 and 0 < told_[0] <= days_sum(store, 6)


def days_sum(store: EnergyStore, day: int) -> int:
    return list(days(store).values())[day]


def test_an_empty_flat_that_somebody_moves_into_was_not_sent_twice(tmp_path):
    """20 litres a day for a week. The counter really falls by 1 m3, and then somebody uses 500 litres a day: it is at its old number two days later, much faster than before,
    and it never showed those numbers in that week. The bills after it say nothing."""
    store = new(tmp_path, "water", "m")
    fell = 7 * DAY + 600
    shows = lambda m: 900_000_000 + (20_000 * m // DAY if m < fell else 20_000 * fell // DAY - 1_000_000 + 500_000 * (m - fell) // DAY)  # noqa: E731
    feed(store, "water", shows, range(12 * DAY))
    assert "level_down" in [k for k, _d in parts(store, 0, 8)]
    assert parts(store, 8, 9) == parts(store, 8, 12) == []


@pytest.mark.parametrize("medium", MEDIA)
def test_a_counter_that_fell_for_good_says_nothing_to_the_next_bill(tmp_path, medium):
    """It is 36 steps lower from 22:00 on and is back at its old number at 01:00, at the pace of the meter: all of that was used."""
    store = new(tmp_path, medium, "m")
    feed(store, medium, lambda m: steps(medium, m // 5 - (36 if m >= 2 * DAY - 120 else 0)), range(4 * DAY))
    assert [k for k, _d in parts(store, 0, 2)] == ["level_down"]
    assert parts(store, 2, 3) == parts(store, 2, 4) == []


@pytest.mark.parametrize("medium", MEDIA)
def test_the_old_readings_begin_ten_minutes_late_and_go_on_to_the_live_number(tmp_path, medium):
    """Three live readings came before them, and the last old number is the live one: it is in no time without readings any more."""
    old = [steps(medium, n) for n in range(100, 127)]
    shows = lambda m: None if CUT < m < 620 else old[m - 631] if 0 <= m - 631 < 27 else steps(medium, m // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3] == pure(medium, shows, 1440) and told(store, 1440) == []
    began = next(m for m in range(620, 660) if (shows(m) or 0) < (shows(m - 1) or 0))
    assert [waits_as_old(store, a, b) for a, b in ((0, began - 5), (0, began + 1), (0, 1440), (began + 5, 1440), (900, 1440))] == [False, True, True, False, False], "a bill that begins among them is only told"


@pytest.mark.parametrize(("first", "asks"), [(111, False), (113, True)])
def test_many_old_readings_between_two_looks(tmp_path, first, asks):
    """Water, cut off for two hours, and the old readings come so fast that only two are seen. 12 steps in a minute, 600 litres, are more than this meter can
    measure, so nothing fell. 10 steps are not: a counter that fell and then filled a pool looks the same, and what can be missing is told."""
    shows = lambda m: None if CUT < m < 620 else steps("water", {621: first, 622: 123}.get(m, m // 5))  # noqa: E731
    store = new(tmp_path, "water", "m")
    feed(store, "water", shows, range(1440))
    assert counted(store) == 287 * MEDIA["water"][3] == pure("water", shows, 1440)
    assert [k for k, _d in told(store, 1440)] == ["maybe_fell"] * asks


@pytest.mark.parametrize("medium", MEDIA)
def test_live_readings_come_between_the_old_ones(tmp_path, medium):
    """An old number each minute and a live one each fifth. It was 299 steps, and six questions."""
    def shows(m: int) -> int | None:
        i = m - 621 - (m - 620) // 5
        return None if CUT < m < 620 else steps(medium, 100 + i) if m > 620 and m % 5 and i < 24 else steps(medium, m // 5)

    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3] == pure(medium, shows, 1440) and told(store, 1440) == []


@pytest.mark.parametrize("medium", MEDIA)
def test_a_reading_that_was_typed_meanwhile_ends_no_time_without_readings(tmp_path, medium):
    """Cut off 08:20 to 18:20, and somebody read the meter at 09:20 and typed it."""
    store, shows = new(tmp_path, medium, "m"), replay(medium, 600)
    feed(store, medium, shows, range(700))
    plan = store.manual_reading("m", ts=T0 + 60 * 560, raw_wh=steps(medium, 112), max_kw=MEDIA[medium][1], epoch_lo=0, epoch_hi=None, billed_until=None, tz=TZ)
    assert plan.effect != "record"
    feed(store, medium, shows, range(700, 1440))
    assert counted(store) == 287 * MEDIA[medium][3] and told(store, 1440) == []


def test_a_meter_that_measures_more_than_its_limit(tmp_path):
    """24 kW with a limit of 10. What the meter proved is the limit of the time without readings too, in the store as in the rules."""
    once = replay("electricity", 120)
    shows = lambda m: None if (v := once(m)) is None else 2 * v - 150_000_000  # noqa: E731
    store, state, wh, kept = new(tmp_path, "electricity", "m"), ec.CounterState(), 0, None
    for m in range(1440):
        v = shows(m)
        store.apply([Sample("m", T0 + 60 * m, v, 10.0)], TZ)
        if v is not None and (kept is None or v != kept[1] or m - kept[0] >= 15):
            o = ec.process(state, T0 + 60 * m, v, 10.0)
            state, wh, kept = o.state, wh + sum(x.wh for x in o.spans), (m, v)
    assert counted(store) == wh == 287 * 2_000


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("more", [{"order": -1}, {"newest_first": False}, {"pace": 60}])
def test_what_was_right_already_still_is(tmp_path, medium, more):
    store, shows = new(tmp_path, medium, "m"), replay(medium, 120, **more)
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3]


@pytest.mark.parametrize("medium", MEDIA)
def test_two_times_without_readings_that_are_sent_again_one_after_the_other(tmp_path, medium):
    """Cut off 08:20 to 10:20 and again 10:30 to 12:30, before the old readings of the first were through."""
    first, second = steps(medium, 124), steps(medium, 150)
    old = [steps(medium, n) for n in range(100, 124)] + [steps(medium, n) for n in range(126, 150)]

    def shows(m: int) -> int | None:
        if 500 < m < 620 or 630 < m < 750:
            return None
        return first if m == 620 else second if m == 750 else old[m - 751] if 0 <= m - 751 < len(old) else steps(medium, m // 5)

    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3] == pure(medium, shows, 1440)


@pytest.mark.parametrize("medium", MEDIA)
def test_a_night_in_which_the_old_readings_are_sent_again(tmp_path, medium):
    """Cut off 20:00 to 23:50, and the old readings come after midnight too: each day has its own, half a step more or less at midnight."""
    store = new(tmp_path, medium, "m")
    late = replay(medium, 230)
    feed(store, medium, lambda m: None if (v := late(m - 700)) is None else v + steps(medium, 140) - steps(medium, 0) if m >= 700 else steps(medium, m // 5), range(2880))
    step, got = MEDIA[medium][3], days(store)
    assert sum(got.values()) == 575 * step and all(abs(x - 288 * step) <= step for x in got.values()), got


# ------------------------------------------------------------------ a counter that really is lower: nothing is lost in silence

def fell(medium: str, at: int, by: int, speed: float = 1, back: int = 620, start: int = CUT) -> Shows:
    """Cut off for two hours, and at minute `at` the counter goes `by` steps down for good; `speed`: how much faster it counts from then on."""
    return lambda m: None if start < m < back else steps(medium, m // 5) if m < at else steps(medium, at // 5 - by + int((m - at) * speed) // 5)


def really(medium: str, at: int, speed: float, end: int) -> int:
    """What the meter measured, by hand."""
    return (at // 5 + int((end - at) * speed) // 5) * MEDIA[medium][3]


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("by", [21, 23, 60])
@pytest.mark.parametrize("at", [625, 640, 700])
@pytest.mark.parametrize("speed", [0.25, 1, 1.9])
def test_a_counter_that_fell_and_counts_on_is_counted_as_ever(tmp_path, medium, by, at, speed):
    """Into the numbers of the time without readings, and then it goes on at its own pace: a fall, that is told, and all that it measures is counted."""
    store, shows = new(tmp_path, medium, "m"), fell(medium, at, by, speed, start=200 if by == 60 else CUT)
    feed(store, medium, shows, range(1440))
    step = MEDIA[medium][3]
    assert really(medium, at, speed, 1439) - step <= counted(store) <= really(medium, at, speed, 1439)
    assert [k for k, _d in told(store, 1440)] == ["level_down"], told(store, 1440)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("by", [21, 23, 60])
@pytest.mark.parametrize("at", [625, 640])
@pytest.mark.parametrize("speed", [0.25, 1, 3, 6])
def test_whatever_is_missing_after_a_fall_is_told_with_its_amount(tmp_path, medium, by, at, speed):
    """Even when it counts faster than twice as fast as it did, and is above its old level before anything shows that it fell."""
    store, shows = new(tmp_path, medium, "m"), fell(medium, at, by, speed, start=200 if by == 60 else CUT)
    feed(store, medium, shows, range(1440))
    step, said = MEDIA[medium][3], told(store, 1440)
    missing = really(medium, at, speed, 1439) - counted(store)
    assert said, "the office is asked"
    assert missing <= step or missing <= step + sum(d or 0 for k, d in said if k == "maybe_fell"), (missing / step, said)


@pytest.mark.parametrize("medium", MEDIA)
def test_a_counter_that_waits_is_counted_once_the_old_readings_would_have_been_through(tmp_path, medium):
    """It fell, rose fast for ten minutes and then stood: after two hours more nothing old can still come, and it is counted from where it fell to."""
    step = MEDIA[medium][3]
    low = steps(medium, 104)
    shows = lambda m: None if 500 < m < 620 else steps(medium, m // 5) if m < 630 else low + step * (min(m - 630, 10) + max(0, m - 800) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == step * (125 + 10 + 127) and [k for k, _d in told(store, 1440)] == ["level_down"]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_counter_that_fell_after_five_days_waits_four_hours_and_no_more(tmp_path, medium):
    """It is as low as at the start of the five days and counts at its own pace. Without a limit nothing would be counted for five days more."""
    step, back = MEDIA[medium][3], 7700
    shows = lambda m: None if CUT < m < back else steps(medium, m // 5) if m < back + 20 else steps(medium, 100 + (m - back - 20) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    for some in (range(502), range(back, back + 230)):
        feed(store, medium, shows, some)
    assert counted(store) == step * ((back + 15) // 5) and told(store, back + 230)[-1] == ("held", None), "until then a bill says that a reading waits"
    assert store.cursor_info(["m"])["m"].waits_until == T0 + 60 * (back + 240 + 16)
    feed(store, medium, shows, range(back + 230, back + 280))
    assert counted(store) == step * ((back + 15) // 5 + 259 // 5) and [k for k, _d in told(store, back + 280)] == ["level_down"]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_counter_that_falls_again_while_it_waits_loses_nothing(tmp_path, medium):
    """To 100 steps at 10:40, up to 111, and to 90 at 11:40: 127, 11 and 147 were measured, all but the reading of each fall."""
    shows = lambda m: None if CUT < m < 620 else steps(medium, m // 5 if m < 640 else 100 + (m - 640) // 5 if m < 700 else 90 + (m - 700) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == (127 + 11 + 147) * MEDIA[medium][3] == pure(medium, shows, 1440)
    assert [k for k, _d in told(store, 1440)] == ["level_down"]


@pytest.mark.parametrize(("medium", "bill"), [("electricity", 140), ("water", 50)])
def test_a_counter_that_fell_twice_among_old_readings_waits_as_in_2810(tmp_path, medium, bill):
    """After three hours without readings it is 0.9 kWh (90 litres) lower, climbs, and falls by 0.6 kWh (60 litres) more: each of them is small, and nothing is
    missing at the end. 2.81.0 said of electricity that the counter fell, and of water that 61 litres were counted twice, more than a hundredth of 5 m3."""
    from smplwise.services import bill_readings, energy_provider

    profile, unit, limit = MEDIA[medium][0], 1_000 if medium == "electricity" else 100_000, 5.0 if medium == "electricity" else 500.0
    low = [0.9 - 0.62 * k / 8 for k in range(9)] + [0.88 - 0.3 * k / 4 for k in range(4)]
    true = lambda m: round((m / 60 - 11 + (0 if medium == "electricity" else 1_000)) * unit)  # noqa: E731
    shows = lambda m: true(1200) - round(low[m - 1201] * unit) if 1200 < m <= 1200 + len(low) else max(0, true(m))  # noqa: E731
    store = EnergyStore(tmp_path / "e.db", profile)
    store.apply([Sample("m", T0 + 60 * m, shows(m), limit) for m in range(600, 1500) if not 1020 < m < 1200], TZ)
    begin, end = (dt.datetime.fromtimestamp(T0 + 60 * m, dt.timezone.utc) for m in (600, 1440))
    quantity, whole = ("kwh", 1_000) if medium == "electricity" else ("m3", 1_000_000)

    class Provider:
        segments = None

        def __init__(self) -> None:
            self.store = store

        def steps(self, mid: str, a: dt.datetime, b: dt.datetime) -> list:
            return energy_provider.odd_events(self.store, "m", int(a.timestamp()), int(b.timestamp()), limit / 3.6) if mid == "m" else []

        def returns(self, mid: str, since: dt.datetime) -> list:
            return energy_provider.backs(self.store, "m", int(since.timestamp())) if mid == "m" else []

        def as_2810(self, mid: str, a: dt.datetime, b: dt.datetime) -> "Provider | None":
            return energy_provider.as_2810(self, mid, a, b, limit / 3.6) if mid == "m" else None

    ends = {"start": {"kind": "measured", "at": begin.isoformat()}, "end": {"kind": "measured", "at": end.isoformat()}}
    used = {"m": Decimal(14 * unit) / whole, "x": Decimal((bill - 14) * unit) / whole}
    r = bill_readings.read(SimpleNamespace(quantity=quantity), Provider(), {
        "period": {"start_utc": begin.isoformat(), "end_utc": end.isoformat(), "timezone": TZ.key}, "totals": {quantity: str(sum(used.values()))},
        "meters": [{"meter_id": i, "name": i, "coefficient": "1", f"consumption_{quantity}": str(q), **ends} for i, q in used.items()]})
    assert [x["kind"] for x in r.odd].count("old_numbers") == 1 and r.odd[0]["amount"] is None


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("still", [0, 200])
def test_a_counter_that_began_again_is_counted_as_ever(tmp_path, medium, still):
    """From 0, right after a time without readings; and one whose old numbers were as low as that."""
    step = MEDIA[medium][3]
    shows = lambda m: None if 500 < m < 620 else steps(medium, m // 5) if m < 640 else step * (max(0, m - 640 - still) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == step * (127 + (799 - still) // 5) and [k for k, _d in told(store, 1440)] == ["reset"]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_young_counter_that_began_again_is_no_old_report(tmp_path, medium):
    """It stood at 40 steps after the cable was out, and began again: numbers that a restart shows too are judged as a restart."""
    step = MEDIA[medium][3]
    shows = lambda m: None if 50 < m < 200 else step * (m // 5) if m < 210 else step * ((m - 210) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(600))
    assert counted(store) >= step * (41 + 389 // 5) - step and told(store, 600)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("typed", [True, False])
def test_a_meter_that_was_replaced_is_another_counter(tmp_path, medium, typed):
    """The new meter shows a number out of the time without readings of the old one. Registered with its first reading, or without one."""
    step, at = MEDIA[medium][3], T0 + 60 * 630
    store = new(tmp_path, medium, "m")
    feed(store, medium, lambda m: None if 500 < m < 620 else steps(medium, m // 5), range(630))
    start = steps(medium, 104)
    store.start_epoch("m", at=at, epoch_id="second", tz=TZ, final_wh=steps(medium, 126), start_wh=start if typed else None, max_kw=MEDIA[medium][1])
    feed(store, medium, lambda m: start + step * 3 * ((m - 630) // 5), range(630, 1440))
    assert counted(store) == step * (126 + 3 * 161) and told(store, 1440) == []


@pytest.mark.parametrize("medium", MEDIA)
def test_a_replacement_during_the_time_without_readings(tmp_path, medium):
    """The new meter is put in while nothing is read, and then the gateway sends what it kept of the old one: far above the new one, eleven of them, and each
    goes on from the one before. As in 2.81 the nine after the second are counted too, and exactly that is told: this is another counter, and no old report of it."""
    step = MEDIA[medium][3]
    store = new(tmp_path, medium, "m")
    feed(store, medium, lambda m: None if m > 500 else steps(medium, m // 5), range(560))
    store.start_epoch("m", at=T0 + 60 * 560, epoch_id="second", tz=TZ, final_wh=steps(medium, 112), start_wh=0, max_kw=MEDIA[medium][1])
    old = [steps(medium, n) for n in range(100, 112)]
    feed(store, medium, lambda m: None if m < 620 else old[m - 621] if 0 <= m - 621 < 12 else step * ((m - 560) // 5), range(560, 1440))
    over = [d for k, d in told(store, 1440) if k == "overcounted"]
    assert (counted(store), over) == (step * (112 + 879 // 5 + 9), [9 * step])


# ------------------------------------------------------------------ the memory, the clock and the speed

@pytest.mark.parametrize("medium", MEDIA)
def test_the_clock_that_is_set_right_counts_the_same_once_more(tmp_path, medium):
    """METER-CLOCK-JUMP-2810 counts the kept readings again. With old reports among them it comes to the same energy."""
    store, shows = new(tmp_path, medium, "m"), replay(medium, 240)
    feed(store, medium, shows, range(1440))
    with store.db.connection(mode="read") as conn:
        rows = [tuple(r) for r in conn.execute("SELECT ts, value_wh, flags FROM readings ORDER BY ts")]
    assert any(f & ec.F_OLD for _t, _v, f in rows)
    spans, again, _state = meter_clock._again(rows[1:], rows[0][:2], MEDIA[medium][1], MEDIA[medium][0])
    assert sum(x.wh for x in spans) == counted(store) and again == rows[1:]


def test_a_reading_that_is_held_when_the_bill_ends_is_told(tmp_path):
    store, shows = new(tmp_path, "electricity", "m"), replay("electricity", 240)
    feed(store, "electricity", shows, range(760))
    assert told(store, 760) == [("held", None)]


# ------------------------------------------------------------------ up to the bill

class Replay(Field):
    """`lost`: by how many numbers the counter that comes back is lower for good; None: the old readings are sent again."""

    def day(self, lost: int | None = None) -> dict:
        account = self.account()
        old = [BASE + k for k in range(100, 124)]
        for m in range(24 * 60 + 5):
            i = m - 621
            if m == 501:
                self.put(1, energy="unavailable")
            elif lost is None and 0 <= i < len(old):
                self.put(1, energy=f"{old[i]:.1f}")
            elif not 501 <= m < 620 and (m % 5 == 0 or i == len(old)):
                self.put(1, energy=f"{self.true() - (lost if lost and m >= 640 else 0):.1f}")
            if m % 5 < 2 or 500 <= m < 670:
                energy_sampler.tick(self.db, self.settings, self.at.timestamp())
            self.at += dt.timedelta(minutes=1)
        return self.bill(account, 1)


@pytest.fixture()
def field(w, monkeypatch):  # noqa: F811
    return Replay(w, monkeypatch)


def test_the_bill_has_what_the_meter_measured_and_is_looked_at(field):
    """288 kWh a day. It was 306 in 2.80 and 2.81, and 312 in 2.79. It waited in 2.81, so it waits; no number is said to be wrong."""
    bill = field.day()
    said = field.c.get(f"{ENERGY}/bills/{bill['id']}/before-issue").json()
    assert (float(bill["kwh"]), codes(bill), said["reason_required"]) == (288.0, [], True)
    assert [(r["kind"], r["amount"], r["count"]) for r in said["readings"]] == [("old_numbers", None, 1)] and not said["small"]


@pytest.mark.parametrize(("last", "told_of"), [(1, 1), (3, 1), (4, 0)])
def test_a_doubt_is_told_only_when_it_matters_to_the_bill(field, last, told_of):
    """Cut off for an hour, the old readings came within six minutes, and then nothing was used for 40 minutes: the sum is right, and it can as well be a counter
    that fell by 11 kWh and rose fast. By hand 280 kWh in the first day and 288 in the others. A hundredth of a bill of one day is 2.80 kWh, of three days
    8.56, and of four days 11.44: there the bill is probably right, and the question says so."""
    account, once = field.account(), replay("electricity", 60, 2)
    shows = lambda m: steps("electricity", 112) if 567 <= m < 600 else steps("electricity", (m - 40) // 5) if m >= 600 else once(m)  # noqa: E731
    store = energy_store.store_for(field.settings)
    for start in range(0, 4 * 1440 + 46, 60):
        store.apply([Sample(field.meter[1], T0 + 60 * m, shows(m), 100.0) for m in range(start, min(start + 60, 4 * 1440 + 46))], TZ)
    field.at += dt.timedelta(days=5)
    r = field.c.post(f"{ENERGY}/accounts/{account}/bills", json={"period": {"from": "2026-12-01", "to": f"2026-12-{last:02d}"}, "client_request_id": uuid.uuid4().hex})
    assert r.status_code == 201, r.text
    said = field.c.get(f"{ENERGY}/bills/{r.json()['id']}/before-issue").json()
    assert (float(r.json()["kwh"]), codes(r.json())) == (288.0 * last - 8, ["reset_in_doubt"] * told_of)
    assert [(x["kind"], x["amount"]) for x in said["readings"] + said["small"]] == ([("maybe_reset", "11.00")] if told_of else [("old_numbers", None)])
    assert said["reason_required"], "it waits either way, as in 2.81"


@pytest.mark.parametrize(("doubts", "of", "told_of"), [(30, 9, 30), (10, 1, 0), (11, 1, 11)])
def test_small_doubts_of_one_meter_are_added_up(doubts, of, told_of):
    """Thirty of 9 kWh in a bill of 1,000: each is less than a hundredth of it, and together 270 can be missing. Ten of 1 are exactly a hundredth."""
    from smplwise.services.energy_consumption import doubts_that_matter  # here, so that the other tests run on the rules before it

    steps = [MeterEvent(dt.datetime.fromtimestamp(T0 + 3600 * k, dt.timezone.utc), "maybe_fell", of * 1000) for k in range(doubts)]
    other = MeterEvent(steps[0].at, "maybe_reset", 500_000)
    assert doubts_that_matter([other, *steps], Decimal(1_000_000)) == steps[:told_of]


@pytest.mark.parametrize(("doubts", "part", "told_of"), [(30, "0.009", True), (4, "0.002", False), (6, "0.002", True)])
def test_small_doubts_together_are_told_on_the_bill(world, doubts, part, told_of):  # noqa: F811
    """Electricity and water. Ten days, 240 hours. Every eighth hour something can be missing, `part` of the bill each time: 27 percent of it together, 0.8 percent, and 1.2."""
    amount = int(240 * world.hour * Decimal(part))
    world.until(245)
    with world.store.db.connection() as conn:
        for k in range(doubts):
            at = world.start + (4 + 8 * k) * 3600
            row = conn.execute("SELECT meter_id, value_wh FROM readings WHERE ts = ?", (at - 3600,)).fetchone()
            conn.execute("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", (row["meter_id"], at - 1800, row["value_wh"] - amount, ec.F_GLITCH))
            conn.execute("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", (row["meter_id"], at - 900, row["value_wh"] - amount + 1, ec.F_NOISE | ec.F_OLD))
            conn.execute("UPDATE readings SET flags = flags | ? WHERE ts = ?", (ec.F_SPIKE_DROPPED | ec.F_MAYBE_RESET | ec.F_OLD, at))
    bill = world.draft()
    said = world.said(bill)
    asked = [r for r in said["readings"] + said["small"] if r["kind"] == "maybe_reset"]
    assert sum(Decimal(r["amount"]) for r in asked) == (Decimal(world.text(240)) * Decimal(part) * doubts if told_of else 0)
    assert ("reset_in_doubt" in codes(bill), said["reason_required"]) == (told_of, True)
    assert ("old_numbers" in [r["kind"] for r in said["readings"]]) != told_of


def test_old_readings_that_end_where_the_meter_rested_wait_as_in_2810(world):  # noqa: F811
    """Electricity and water, through the application. Two hours without readings, and then the old numbers from the first of them; they stop at three quarters of an
    hour's use and stay there for 80 minutes. For 2.81.0 the counter fell, and the live number was an ordinary rise after it. The two hours are less than a
    hundredth of the bill of 240, and nothing else is asked about."""
    world.until(100)
    at = world.start + 102 * 3600
    use = lambda hours: world.raw(world.shown(100) + round(hours * world.hour))  # noqa: E731
    minutes = [(0, use(2)), (5, use(0)), (10, use(0.25)), *((m, use(0.5)) for m in range(15, 100, 5)), (100, use(2 + 100 / 60)), (110, use(2 + 110 / 60))]
    for m, value in minutes:
        world.store.apply([Sample(world.mid, at + 60 * m, value, world.limit)], TZ)
    world.at = 103
    world.until(245)
    bill = world.draft()
    said = world.said(bill)
    assert bill[world.q] == world.text(240), "nothing is missing, and nothing was counted twice"
    assert said["reason_required"] and [(r["kind"], r["amount"]) for r in said["readings"]] == [("old_numbers", None)]
    assert "old_numbers" not in [r["kind"] for r in said["small"]], "it is said once"


def test_the_bills_of_a_hundred_meters_that_are_cut_off_for_an_hour_every_day_are_right(auto):  # noqa: F811
    """October, 745 hours. The meters are read each quarter of an hour, meter i uses 4 (i + 1) Wh in each and four times that from 08:00 to 16:00. Every day an hour is
    missing, another one each day, and then the newest reading comes and the old ones after it, one a minute. Every bill is right to the Wh.
    The 85 larger meters wait for a person, and say nothing of an amount; 7 of them, meters 15 to 21, were tried on v2.81.0, had 3.6 percent too much and waited. Of the 15
    smallest, meters 0 to 14, an hour is at most 960 Wh, so no old number is a whole kWh lower than the newest one. The counter always left such a number out without a question
    (`noise_abs`), and v2.81.0 issued the same 15 bills with the same amounts."""
    day, quarters = 86_400, 745 * 4
    ids = [auto.mid, *(add_meter(auto.db, f"m{i}") for i in range(1, 100))]
    accounts = [auto.aid, *(energy_account(auto.c, f"a{i}", f"[m{i}]", auto.tariffs[0]) for i in range(1, 100))]
    used, looks = [0], []
    for q in range(quarters + 4):
        used.append(used[-1] + (4 if 8 <= dt.datetime.fromtimestamp(auto.start + q * 900, TZ).hour < 16 else 1))
    for d in range(32):
        first = d * day // 900
        cut = first + 8 + 5 * d % 80
        for q in range(first, min(first + 96, quarters + 4)):
            if not cut < q < cut + 4:
                looks.append((q * 900, q))
            if q == cut + 4:
                looks += [(q * 900 + 60 * (k + 1), cut + k) for k in range(4)]
    for at, q in looks:
        auto.store.apply([Sample(m, auto.start + at, 10**9 + 4 * (i + 1) * used[q], 100.0) for i, m in enumerate(ids)], TZ)
    with auto.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET first_period_start = '2026-10-01'")
        for aid in accounts:
            _backdate(conn, "energy_accounts", aid)
    right = [4 * (i + 1) * used[quarters] for i in range(100)]
    issued = [f"{Decimal(wh) / 1000:.2f}" for wh in right[:15]]
    assert issued == ["23.82", "47.65", "71.47", "95.30", "119.12", "142.94", "166.77", "190.59", "214.42", "238.24", "262.06", "285.89", "309.71", "333.54", "357.36"], "as v2.81.0 issued them"
    assert auto.run() == (100, 15)
    for i, aid in enumerate(accounts):
        [bill] = auto.ok(auto.c.get(f"{ENERGY}/bills", params={"account_id": aid}))["items"]
        full = auto.ok(auto.c.get(f"{ENERGY}/bills/{bill['id']}"))
        assert (full["state"], full["waits_for"], full["kwh"], codes(full)) == (*(("issued", None) if i < 15 else ("draft", "meter_reading")), f"{Decimal(right[i]) / 1000:.2f}", []), i
        if i in (15, 99):
            said = auto.ok(auto.c.get(f"{ENERGY}/bills/{bill['id']}/before-issue"))
            assert {(r["kind"], r["amount"]) for r in said["readings"]} == {("old_numbers", None)}, i


def test_a_corrected_ratio_while_the_meter_was_cut_off(w):  # noqa: F811
    """200/5 that is 400/5: 0.025 kWh on the face each five minutes, for five hours, are 60 steps of 2 kWh."""
    t0 = now() - dt.timedelta(hours=6)
    device(w, "dr", "R", {"r_energy": ("Energy", "1000", KWH)})
    mid = connect(w, [pick("sensor.r_energy", "ratio", ratio=40)])["items"][0]["meter_id"]
    back(w, mid, t0 - dt.timedelta(minutes=5))
    old = list(range(20, 36))
    for m in range(301):
        if m == 140:
            meter = w["c"].get(f"{ENERGY}/meters/{mid}").json()
            day = w["c"].get(f"{ENERGY}/meters/{mid}/ratio").json()["first_date"]
            r = w["c"].post(f"{ENERGY}/meters/{mid}/ratio", json={"revision": meter["revision"], "effective_date": day, "ratio": 80})
            assert r.status_code == 200, r.text
        if 100 < m < 180:
            continue
        k = old[m - 181] if 0 <= m - 181 < len(old) else m // 5
        state(w, "sensor.r_energy", f"{1000 + 0.025 * k:.3f}")
        tick(w, t0 + dt.timedelta(minutes=m))
    assert used_kwh(w, mid, t0, t0 + dt.timedelta(minutes=300)) == 120.0


def test_a_virtual_meter_adds_two_meters_that_were_cut_off_together(field):
    """288 and 144 kWh in the day of the cut, whatever the gateway sent again."""
    field.put(2, "N", energy="7000.0")
    store, one = energy_store.store_for(field.settings), replay("electricity", 120)
    for start in range(0, 1446, 60):
        for m in range(start, min(start + 60, 1446)):
            v = one(m)
            store.apply([Sample(field.meter[1], T0 + 60 * m, v, 100.0), Sample(field.meter[2], T0 + 60 * m, None if v is None else 7_000_000 + (v - 150_000_000) // 2, 100.0)], TZ)
    with field.db.connection() as conn:
        for table, column in (("energy_meters", "created_at"), ("energy_meter_epochs", "started_at")):
            conn.execute(f"UPDATE {table} SET {column} = '2026-11-30T06:00:00Z'")
    field.at += dt.timedelta(days=1, minutes=30)
    made = field.c.post(f"{ENERGY}/virtual-meters", json={"name": "both", "add": [field.meter[1], field.meter[2]], "subtract": []})
    assert made.status_code == 201, made.text
    first = dt.datetime.fromtimestamp(T0, dt.timezone.utc)
    days = field.get(f"{ENERGY}/virtual-meters/{made.json()['id']}/history", key="energy", by="day", **{"from": iso(first), "to": iso(first + dt.timedelta(days=1))})
    assert days["v"][0] == pytest.approx(432.0, abs=0.01)


def test_a_bill_that_ends_among_false_numbers_waits_for_a_person(field):
    """Four days of 288 kWh, and 366 kWh that were counted twice. The bill said nothing, and an automatic one would have been sent."""
    account = field.account()
    shows, live = slowly(12_000, 90)
    store = energy_store.store_for(field.settings)
    for start in range(0, live + 60, 60):
        store.apply([Sample(field.meter[1], T0 + 60 * m, shows(m), 100.0) for m in range(start, start + 60)], TZ)
    field.at += dt.timedelta(minutes=live + 60)
    r = field.c.post(f"{ENERGY}/accounts/{account}/bills", json={"period": {"from": "2026-12-01", "to": "2026-12-04"}, "client_request_id": uuid.uuid4().hex})
    assert r.status_code == 201, r.text
    said = field.c.get(f"{ENERGY}/bills/{r.json()['id']}/before-issue").json()
    assert said["reason_required"] and [x["kind"] for x in said["readings"]] == ["overcounted"]
    assert float(said["readings"][0]["amount"]) == pytest.approx(float(r.json()["kwh"]) - 4 * 288, rel=0.01)


def test_the_bill_of_a_counter_that_fell_has_all_of_it_and_asks(field):
    """22 kWh lower for good after 10:40, and it goes on: 128 kWh until then and 160 after it, all but the one in which it fell."""
    bill = field.day(lost=22)
    said = field.c.get(f"{ENERGY}/bills/{bill['id']}/before-issue").json()
    assert float(bill["kwh"]) == 287.0 and said["reason_required"] and [r["kind"] for r in said["readings"]] == ["level_down"]
