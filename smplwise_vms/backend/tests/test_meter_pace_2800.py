"""BILL-JUMP-HOLD-2800: which jump of a meter is beyond what the meter ordinarily does. A healthy meter is never asked about, however far its limit
is from the truth, and one wrong value among real ones is found. Whole months of readings through the real counting rules (services/energy_counter.py),
without a database; the store and the bill are in test_bill_jump_hold_2800.py. Synthetic loads, no real meter."""
from __future__ import annotations

import pytest

from smplwise.services import energy_counter as ec
from smplwise.services import meter_pace as mp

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


def _paces(rows: list[tuple[int, int, int]]) -> mp.Paces:
    return mp.paces(rows, lambda ts: (ts - T0) // DAY)


def _beyond(rows: list[tuple[int, int, int]]) -> int:
    """Of the 30 days; a jump is under each of its readings that waited, and is one."""
    return sum(r.beyond for r in {id(r): r for at, r in _paces(rows).rises.items() if at is None or at >= T0}.values())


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
    _rows, true, _counted = _month(how, over)
    extra = true // 20
    rows, _true, counted = _month(how, over, lambda t, v: v + (extra if t >= NOON else 0))
    assert counted > true + extra * 0.9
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
    assert _paces(rows).rises[None].beyond >= true


def test_with_less_than_three_days_every_jump_is_unusual():
    rows = [r for r in _month("steady", 12)[0] if r[0] < T0 + 2 * DAY]
    got = _paces(rows)
    assert got.ordinary is None and all(r.beyond > 0 for r in got.rises.values())


def test_a_pace_far_above_the_limit_on_every_day_is_told_apart():
    limit = LIMIT / 3.6
    for over, asked in ((12, False), (45, False), (80, True)):
        got = _paces(_month("steady", over)[0])
        assert {got.over(r, limit) is not None for r in got.rises.values()} == {asked}, over
    assert got.over(next(iter(got.rises.values())), limit) == pytest.approx(80 * LIMIT * 1000, rel=0.01)


def test_a_wrong_scale_from_one_day_on_is_told():
    rows, true, _counted = _month("steady", 0.9, lambda t, v: v * 1000 if t >= NOON else v)
    assert _beyond(rows) > 100 * true


def test_a_dropped_spike_and_a_replaced_meter_are_no_pace():
    day = lambda ts: (ts - T0) // DAY  # noqa: E731
    rows = [(T0 + h * 3600, 1000 * h, 0) for h in range(24 * 5)]
    ordinary = mp.paces(rows, day).ordinary
    spiked = sorted(rows + [(T0 + d * DAY + 60, 9_000_000, ec.F_GLITCH) for d in range(5)])
    replaced = sorted(rows[:24] + [(T0 + DAY - 1, 24_000, ec.F_MANUAL)] + [(ts, v + 9_000_000, f) for ts, v, f in rows[24:]])
    assert mp.paces(spiked, day).ordinary == mp.paces(replaced, day).ordinary == ordinary
