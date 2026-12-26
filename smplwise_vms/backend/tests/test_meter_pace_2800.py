"""BILL-JUMP-HOLD-2800: which jump of a meter is beyond what the meter ordinarily does. A healthy meter is never asked about, however far its limit
is from the truth, and one wrong value among real ones is found. Whole months of readings through the real counting rules (services/energy_counter.py),
without a database; the store and the bill are in test_bill_jump_hold_2800.py. Synthetic loads, no real meter."""
from __future__ import annotations

import pytest

from smplwise.services import energy_counter as ec
from smplwise.services import meter_pace as mp
from smplwise.services.energy_provider import odd_events

T0, DAY, STEP, LIMIT = 1_790_035_200, 86_400, 900, 10.0
NOON = 14 * DAY + 12 * 3600


def _load(how: str, t: int) -> float:
    """The part of the peak that runs now."""
    d, h = t // DAY % 30, t // 3600 % 24
    return {"steady": 1.0, "home": 0.8 if 18 <= h < 22 else 0.08, "office": 0.9 if 8 <= h < 19 and d % 7 < 5 else 0.05,
            "hall": 1.0 if d % 7 == 5 and 10 <= h < 16 else 0.01, "pump": 1.0 if t // 600 % 9 == 0 else 0.0,
            "twice a month": 1.0 if d in (9, 20) and 10 <= h < 14 else 0.02}[how]


def _month(how: str, over: float, wrong=lambda t, v: v, before: int = 0) -> tuple[list[tuple[int, int, int]], int, int]:
    """(the stored readings, what the meter really measured in the 30 days, what was counted in them). `over`: the peak against the limit."""
    state, rows, true, at0, counted = ec.CounterState(), [], 5e6, 0.0, 0
    for t in range(-before * DAY, 30 * DAY, STEP):
        at0 = true if t == 0 else at0
        value = wrong(t, true)
        true += over * LIMIT * _load(how, t) * STEP / 3.6
        if value is None:
            continue
        out = ec.process(state, T0 + t, int(value) // 100 * 100, LIMIT, None, ec.ENERGY)
        state = out.state
        rows.append((T0 + t, int(value) // 100 * 100, out.flags))
        counted += sum(s.wh for s in out.spans) if t > 0 else 0
    return rows, int(true - at0), counted


def _rises(rows: list[tuple[int, int, int]]) -> dict[int | None, mp.Rise]:
    return mp.rises(rows, lambda ts: (ts - T0) // DAY)


def _beyond(rows: list[tuple[int, int, int]]) -> int:
    """Of the 30 days; a jump is under each of its readings that waited, and is one."""
    return sum(r.beyond for r in {id(r): r for at, r in _rises(rows).items() if at is None or at >= T0}.values())


@pytest.mark.parametrize("over", [0.9, 3, 12, 20, 50, 80])
@pytest.mark.parametrize("how", ["steady", "home", "office", "hall", "pump"])
def test_a_healthy_meter_has_no_unusual_jump_whatever_its_limit(how, over):
    rows, _true, _counted = _month(how, over)
    assert _beyond(rows) == 0


@pytest.mark.parametrize("over", [3, 12, 50])
def test_a_load_that_comes_twice_a_month_is_known_from_the_second_month_on(over):
    assert _beyond(_month("twice a month", over)[0]) > 0
    assert _beyond(_month("twice a month", over, before=30)[0]) == 0


@pytest.mark.parametrize("over", [0.9, 3, 12, 50])
@pytest.mark.parametrize("how", ["steady", "home", "office", "pump"])
def test_one_wrong_value_that_stays_is_found_with_its_amount(how, over):
    """The wrong part is a twentieth of the month: 36 hours of the peak of a load that never stops, and 7, 12 and 6 of the others.

    By hand: fifty times what the peak allows in a quarter of an hour is 50 x 1.5 x 0.25 = 18.75 hours of it. So the wrong value of the steady load is not
    counted (METER-LEVEL-MEMORY-2800; it was until 2.79), and those of the others are. It is found with its amount in all of them."""
    _rows, true, _counted = _month(how, over)
    extra = true // 20
    rows, _true, counted = _month(how, over, lambda t, v: v + (extra if t >= NOON else 0))
    if how == "steady":
        assert 0.99 * true < counted <= true and any(flags & ec.F_REBASE for _ts, _value, flags in rows)
    else:
        assert counted > true + extra * 0.9 and not any(flags & ec.F_REBASE for _ts, _value, flags in rows)
    assert extra <= _beyond(rows) <= extra * 1.2


@pytest.mark.parametrize("over", [0.9, 12])
def test_a_wrong_value_while_another_reading_waits_is_found(over):
    """The jump is counted over the hours that the reading waited, so its average looks ordinary."""
    _rows, true, _counted = _month("steady", over)
    rows, _true, _counted = _month("steady", over, lambda t, v: v + (true if t >= NOON else 0))
    assert true <= _beyond(rows) <= true * 1.1


def test_a_jump_after_two_silent_days_is_compared_with_days():
    _rows, true, _counted = _month("office", 3)
    rows, _true, _counted = _month("office", 3, lambda t, v: None if NOON <= t < NOON + 2 * DAY else v + (true if t >= NOON else 0))
    assert _beyond(rows) >= true


def test_the_reading_that_still_waits_at_the_end_is_measured_too():
    _rows, true, _counted = _month("home", 0.9)
    rows, _true, _counted = _month("home", 0.9, lambda t, v: v + (true if t >= 30 * DAY - STEP else 0))
    assert _rises(rows)[None].beyond >= true


def test_with_less_than_three_days_every_jump_is_unusual():
    rows = [r for r in _month("steady", 12)[0] if r[0] < T0 + 2 * DAY]
    got = _rises(rows)
    assert got and all(r.ordinary is None and r.beyond > 0 for r in got.values())


def test_a_pace_far_above_the_limit_on_every_day_is_told_apart():
    limit = LIMIT / 3.6
    for over, asked in ((12, False), (45, False), (80, True)):
        got = _rises(_month("steady", over)[0])
        assert {r.over(limit) is not None for r in got.values()} == {asked}, over
    assert next(iter(got.values())).over(limit) == pytest.approx(80 * LIMIT * 1000, rel=0.01)


def test_a_wrong_scale_from_one_day_on_is_told():
    rows, true, _counted = _month("steady", 0.9, lambda t, v: v * 1000 if t >= NOON else v)
    assert _beyond(rows) > 100 * true


def _hours(days: int, a_day: int, since: int = 0) -> list[tuple[int, int, int]]:
    return [(T0 + since + h * 3600, a_day // 24 * h, 0) for h in range(24 * days)]


def test_a_spike_that_was_dropped_is_no_pace():
    rows = _hours(6, 24_000)
    rows[-1] = (rows[-1][0], rows[-1][1] + 500_000, ec.F_JUMP_ACCEPTED)
    spiked = sorted(rows + [(T0 + d * DAY + 60, 9_000_000, ec.F_GLITCH) for d in range(5)])
    want = {rows[-1][0]: mp.Rise(501_000 / 3600, 501_000, 1000 / 3600, ((rows[-2][0], rows[-1][0], 501_000),))}
    assert _rises(rows) == _rises(spiked) == want


@pytest.mark.parametrize("typed", [("final", "start"), ("final",), ("start",)])
def test_a_replaced_meter_does_not_lend_its_pace_to_the_new_one(typed):
    """The old one counted a thousand times too much, which is why it was replaced."""
    at = T0 + 6 * DAY
    old, new = _hours(6, 24_000_000), _hours(6, 24_000, since=6 * DAY + 60)
    new[-1] = (new[-1][0], new[-1][1] + 500_000, ec.F_JUMP_ACCEPTED)
    swap = [r for r, name in (((at - 1, 144_000_000, ec.F_MANUAL), "final"), ((at, 0, ec.F_MANUAL), "start")) if name in typed]
    [rise] = _rises(old + swap + new).values()
    assert (rise.beyond, rise.ordinary) == (501_000, 1000 / 3600)


def test_each_step_of_the_store_finds_its_rise():
    """A jump that waited is told a second before its reading, one that was counted at once at its own time; a reading that still waits has no time."""
    class Store:
        def odd_steps(self, *_a): return [(99, "jump", 5000), (200, "jump", 6000), (300, "held", 7000), (400, "jump", 8000), (500, "reset", 9000)]
        def rises(self, *_a): return {100: mp.Rise(1, 5), 200: mp.Rise(1, 6), None: mp.Rise(1, 7)}
        def intervals(self, *_a): return []
    assert [s.beyond_wh for s in odd_events(Store(), "m", 0, 1000, 1.0)] == [5, 6, 7, None, None]
