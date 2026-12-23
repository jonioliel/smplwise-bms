"""METER-LEVEL-MEMORY-2800 (docs/changes/METER-LEVEL-MEMORY-2800.md): a false number that goes on by itself is believed, and when the meter is back at its own
level only what is missing is added; a load above the limit proves its own pace; and the files of the server give the rules the same memory.

Invented meters only, with the helpers of METER-FALSE-READING-2790."""
from __future__ import annotations

import pytest
from test_meter_false_reading_2790 import LOADS, LOOKS, MEDIA, READ, T0, TZ, between, counted, loaded, run, true_at

from smplwise.services import energy_counter as ec
from smplwise.services import energy_store, water_meters

GOES_ON = {  # a false number that goes on for an hour, at its own pace
    "a phase is missing": lambda v, base: v - v // 3, "a phase twice": lambda v, base: v + v // 3, "a thousandth": lambda v, base: v // 1000, "a tenth": lambda v, base: v // 10,
    "another meter, lower": lambda v, base: base // 7 + (v - base) * 2, "another meter, higher": lambda v, base: 3 * base + (v - base) * 2,
}


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("name", GOES_ON)
def test_a_false_number_that_goes_on_for_an_hour_adds_nothing(medium, name):
    """It is believed after two readings; when the counter is back at its own level, only what is missing up to there is added."""
    base, step = MEDIA[medium][2:]
    wh, state, events = run(medium, lambda m: GOES_ON[name](true_at(medium, m), base) if 100 <= m < 160 else true_at(medium, m))
    true = true_at(medium, LOOKS - 1) - true_at(medium, 0)
    # a number that rises faster than the meter: what it rose in that hour is counted, and no more than that
    assert true <= wh <= true + 12 * step, (wh - true, events)
    assert events[-1][0] == "spike_dropped" and "jump_accepted" not in [k for k, _d in events] and state.levels == ()


@pytest.mark.parametrize("medium", MEDIA)
def test_the_level_before_is_forgotten_after_a_week(medium):
    profile, limit, base, step = MEDIA[medium]
    s = ec.CounterState(T0, base // 2 + step, moved=T0, levels=((T0 - ec.REMEMBER_S, base, step),))
    assert ec.process(s, T0 + 60, base + step, limit, profile=profile).state.held_kind == "up"
    s = ec.CounterState(T0, base // 2 + step, moved=T0, levels=((T0 - ec.REMEMBER_S + 60, base, step),))
    out = ec.process(s, T0 + 60, base + 3 * step, limit, profile=profile)
    assert out.flags == ec.F_SPIKE_DROPPED | ec.F_RETURNED and [x.wh for x in out.spans] == [2 * step]


PROFILE = {"electricity": ec.ENERGY, "water": water_meters.WATER_PROFILE}


def seen(path, medium: str, shown, looks: int, limit: float | None = None, again: int = 0) -> energy_store.EnergyStore:
    """The store after `looks` looks, one a minute as the server does it. `again`: the server starts again after so many of them."""
    store = energy_store.EnergyStore(path, PROFILE[medium])
    for m in range(0, looks, again or 60):
        if again:
            store = energy_store.EnergyStore(path, PROFILE[medium])
        store.apply([energy_store.Sample("m", T0 + 60 * k, shown(k), limit or MEDIA[medium][1]) for k in range(m, min(looks, m + (again or 60)))], TZ)
    return store


def told(store: energy_store.EnergyStore, looks: int = LOOKS) -> list[tuple[str, int | None]]:
    """What the bill is told of the jumps."""
    return [ec.step_event(flags, p, held) for _ts, flags, p, held in store.steps("m", T0, T0 + 60 * looks)]


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("load", LOADS)
@pytest.mark.parametrize("times", [3, 20, 50])
@pytest.mark.parametrize("again", [0, 7], ids=["one server", "the server starts again and again"])
def test_a_load_above_the_limit_proves_its_pace(tmp_path, medium, load, times, again):
    """After the first confirmation the pace of the meter is its limit: it does not wait again, and the bill tells one jump and not one at every reading."""
    shown = loaded(medium, load, times, MEDIA[medium][2], 60)
    store = seen(tmp_path / "m.db", medium, lambda m: shown[m // READ], READ * len(shown), again=again)
    assert counted(store) == shown[-1] - shown[0] and len(told(store)) <= 2


DOUBT = {  # what the counter shows at each reading, and what the bill is told: near zero a false number and a restart look alike
    "a zero, and then above where it was": ([100, 0, 2_700, 2_800], ("maybe_reset", 100)),
    "stuck at zero, one number, and a restart": ([0, 0, 0, 41_000, 2_000, 4_000], ("rebase", 41_000)),
}


@pytest.mark.parametrize("name", DOUBT)
@pytest.mark.parametrize("medium", MEDIA)
def test_a_number_that_was_dropped_and_may_have_been_true_is_told(tmp_path, medium, name):
    """Nothing is added for it, because it may have been false. The bill says how much is missing if it was not."""
    shown, said = DOUBT[name]
    k, limit = {"electricity": (1, 100.0), "water": (20, 2_000.0)}[medium]  # the slack of water is twenty litres
    store = seen(tmp_path / "m.db", medium, lambda m: k * shown[m // READ], READ * len(shown), limit)
    assert told(store) == [(said[0], k * said[1])] and counted(store) == k * (shown[-1] - shown[0])


@pytest.mark.parametrize("medium", MEDIA)
def test_a_false_zero_of_an_old_meter_is_not_in_doubt(tmp_path, medium):
    """No meter measures all that is on it in one reading: a zero there was false, and there is nothing to tell."""
    store = seen(tmp_path / "m.db", medium, lambda m: 0 if 100 <= m < 105 else true_at(medium, m), 200)
    assert told(store) == [] and counted(store) == true_at(medium, 199) - true_at(medium, 0)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("minute", range(100, 110))
@pytest.mark.parametrize("times", [2, 12, 50])
def test_a_restart_under_a_load_above_the_limit_loses_no_reading(tmp_path, medium, minute, times):
    """Wherever the restart falls: all that the counter showed before it, and all that it showed after it. What it measured between the last reading
    and the restart is not known to anyone, and the bill says that the counter began again."""
    one = between(medium, times)
    use = lambda m: one * m // READ  # noqa: E731
    shown = lambda m: MEDIA[medium][2] + use(m - m % READ) if m < minute or m - m % READ < minute else use(m - m % READ) - use(minute)  # noqa: E731
    store = seen(tmp_path / "m.db", medium, shown, 300)
    last = minute - 1 - (minute - 1) % READ
    assert counted(store) + sum(wh or 0 for kind, wh in told(store) if kind == "rebase") == shown(last) - shown(0) + shown(299)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("later", [0.25, 4.0])
def test_a_load_that_changed_while_nothing_came_does_not_wait_for_days(medium, later):
    """A week without a reading at twenty times the limit, and after it another load: three readings are enough."""
    profile, limit, base = MEDIA[medium][:3]
    s, wh, back = ec.CounterState(T0, base), 0, 7 * 288
    for i in range(3):
        o = ec.process(s, T0 + 300 * (back + i), base + between(medium, 20) * back + between(medium, 20 * later) * i, limit, profile=profile)
        s, wh = o.state, wh + sum(x.wh for x in o.spans)
    assert s.held_ts is None and wh == between(medium, 20) * back + 2 * between(medium, 20 * later)


@pytest.mark.parametrize("name", GOES_ON)
def test_the_file_remembers_the_level_when_the_server_starts_again(tmp_path, name):
    """The levels are found in the readings: a server that starts after the hour began counts what one that ran all along does."""
    base = MEDIA["electricity"][2]
    shown = lambda m: GOES_ON[name](true_at("electricity", m), base) if 100 <= m < 160 else true_at("electricity", m)  # noqa: E731
    for m in range(0, 300, 30):
        energy_store.EnergyStore(tmp_path / "energy.db").apply([energy_store.Sample("m", T0 + 60 * k, shown(k), 100.0) for k in range(m, m + 30)], TZ)
    assert counted(energy_store.EnergyStore(tmp_path / "energy.db")) == run("electricity", shown, 300)[0]


@pytest.mark.parametrize("load", LOADS)
def test_the_file_remembers_the_pace_when_the_server_starts_again(tmp_path, load):
    shown = loaded("electricity", load, 20, MEDIA["electricity"][2], 60)
    for i, v in enumerate(shown):
        energy_store.EnergyStore(tmp_path / "energy.db").apply([energy_store.Sample("m", T0 + 300 * i, v, 100.0)], TZ)
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    assert counted(store) == shown[-1] - shown[0] and len(store.steps("m", T0, T0 + 300 * len(shown))) <= 4


@pytest.mark.parametrize("back", [600, 3600])
def test_the_time_the_clock_of_the_server_took_back_is_counted(tmp_path, back):
    """The clock runs ahead for a while and is set right: the readings in between are not judged by the minute the clock says has passed."""
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    use = lambda m: 150_000_000 + 7_000 * (m // READ)  # noqa: E731 - 84 kW of 100
    store.apply([energy_store.Sample("m", T0 + 60 * m + (back if 60 <= m < 90 else 0), use(m), 100.0) for m in range(400)], TZ)
    assert counted(store) == use(399) - use(0)
