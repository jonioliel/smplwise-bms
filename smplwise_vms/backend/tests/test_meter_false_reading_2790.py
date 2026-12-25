"""METER-FALSE-READING-2790 (docs/changes/METER-FALSE-READING-2790.md): one false reading of a meter never becomes energy, and nothing the meter
really measured is lost. The rules alone, for electricity and for water; the state on the disk; and the server up to the bill.

Invented meters only. A gateway reads its meters every five minutes and the server looks every minute, so one reading is seen five times."""
from __future__ import annotations

import datetime as dt
import uuid
from collections.abc import Callable
from typing import Any
from zoneinfo import ZoneInfo

import pytest
import test_water_billing_s3 as s3
from meter_control_world import ENERGY, World, rows
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture
from test_water_billing_s3 import app  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import account_span
from smplwise.services import energy_billing as eb
from smplwise.services import energy_counter as ec
from smplwise.services import energy_sampler, energy_store, water_meters
from smplwise.services.water_meters import WATER_PROFILE

TZ = ZoneInfo("Asia/Jerusalem")
T0 = 1_796_076_000                 # 1.12.2026 00:00 there
READ, LOOKS = 5, 480               # a reading every five minutes, eight hours of looks

# medium: (profile, limit, what the counter stands at, what it adds between two readings) - 12 kW, and 600 litres an hour
MEDIA = {"electricity": (ec.ENERGY, 100.0, 150_000_000, 1_000), "water": (WATER_PROFILE, 20_000.0, 900_000_000, 50_000)}


def true_at(medium: str, minute: int) -> int:
    _p, _limit, base, step = MEDIA[medium]
    return base + step * (minute // READ)


def run(medium: str, shown: Callable[[int], int | None], looks: int = LOOKS, state: ec.CounterState | None = None, limit: float | None = None) -> tuple[int, ec.CounterState, list[tuple]]:
    """What is counted when the mirror shows `shown(minute)`; the server looks every minute."""
    profile, cap, _base, _step = MEDIA[medium]
    s, wh, events = state or ec.CounterState(), 0, []
    for m in range(looks):
        v = shown(m)
        if v is None:
            continue
        o = ec.process(s, T0 + 60 * m, v, limit or cap, profile=profile)
        s, wh = o.state, wh + sum(x.wh for x in o.spans)
        events += [(k, d) for _t, k, d in o.events]
    return wh, s, events


FALSE = {
    "zero": lambda v: 0, "almost zero": lambda v: 700, "a thousandth": lambda v: v // 1000, "a tenth": lambda v: v // 10, "half": lambda v: v // 2,
    "a hundredth less": lambda v: v - v // 100, "a hundredth more": lambda v: v + v // 100, "twice": lambda v: v * 2, "x10": lambda v: v * 10, "x1000": lambda v: v * 1000,
    "all ones": lambda v: 4_294_967_295,
}


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("name", FALSE)
@pytest.mark.parametrize("looks", [1, READ, 2 * READ, 300])
def test_a_false_number_counts_nothing_however_long_it_stays(medium, name, looks):
    """`looks`: one look, one reading, two readings alike, and a number that is stuck for five hours."""
    if name == "a hundredth more" and looks == 300:
        pytest.skip("test_a_small_jump_that_stays_is_accepted_when_time_explains_it")
    stuck = FALSE[name](true_at(medium, 100))
    wh, state, events = run(medium, lambda m: stuck if 100 <= m < 100 + looks else true_at(medium, m))
    assert wh == true_at(medium, LOOKS - 1) - true_at(medium, 0)
    assert state.held_ts is None and [k for k, _d in events] in (["spike_dropped"], [])


@pytest.mark.parametrize("medium", MEDIA)
def test_two_false_numbers_one_after_the_other_count_nothing(medium):
    odd = {20: 0, 21: true_at(medium, 100) * 1000, 22: 0}
    wh, _s, _e = run(medium, lambda m: odd.get(m // READ, true_at(medium, m)))
    assert wh == true_at(medium, LOOKS - 1) - true_at(medium, 0)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("still", [0, 200])
def test_a_real_restart_adds_up_to_what_it_always_did(medium, still):
    """The counter begins again from 0 after minute 100, and may not move for a while. All that it counted since is counted."""
    step = MEDIA[medium][3]

    def shown(m: int) -> int:
        return true_at(medium, m) if m < 100 else step * max(0, (m - 100 - still) // READ)

    wh, state, events = run(medium, shown)
    assert wh == (true_at(medium, 99) - true_at(medium, 0)) + shown(LOOKS - 1)
    assert [k for k, _d in events] == ["reset"] and state.held_ts is None


@pytest.mark.parametrize("medium", MEDIA)
def test_a_restart_waits_for_one_more_reading_and_says_nothing_until_then(medium):
    step = MEDIA[medium][3]
    shown = lambda m: true_at(medium, m) if m < 100 else step * (1 + (m - 100) // READ)  # noqa: E731
    before = true_at(medium, 99) - true_at(medium, 0)
    assert run(medium, shown, 105)[0] == before, "the same reading once more proves nothing"
    wh, state, _e = run(medium, shown, 106)
    assert wh == before + 2 * step and (state.last_value_wh, state.held_ts) == (2 * step, None)


@pytest.mark.parametrize("medium", MEDIA)
def test_another_meter_with_less_on_it_adds_nothing_for_the_step(medium):
    """As before: a drop that stays and is no restart is a new counter; what is on it is not energy.

    By hand (electricity): 19 kWh before the step and 75 after it, 94 in 2.79 and now. Only the name of what is told changed, METER-LEVEL-MEMORY-2800."""
    base, step = MEDIA[medium][2:]
    wh, _s, events = run(medium, lambda m: true_at(medium, m) if m < 100 else base // 2 + step * ((m - 100) // READ))
    assert wh == (true_at(medium, 99) - true_at(medium, 0)) + step * ((LOOKS - 1 - 100) // READ) and [k for k, _d in events] == ["level_down"]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_real_jump_is_counted_when_the_meter_goes_on(medium):
    """More than the limit allows in the time, and more than a tenth of the counter: held while the number stays, whole as soon as it moves.
    METER-LEVEL-MEMORY-2800: up to fifty times the limit. It was a fifth of any counter.

    By hand: 100 kW allow 100 / 60 x 1.5 + 0.05 = 2.55 kWh in a minute, and fifty times that is 127.5: the jump of 50 kWh here is counted, a fifth of the
    counter (30,000 kWh) is not. Water: 20,000 / 60 x 1.5 + 20 = 520 L, x 50 = 26 m3: the jump of 10 m3 is counted, a fifth (180 m3) is not."""
    limit, base, step = MEDIA[medium][1:]
    base, jump = base // 400, int(30 * limit * 1000 / 60)  # thirty times what the limit allows in the minute since the last look
    flat = lambda m: base + step * (min(m, 99) // READ) + (0 if m < 100 else jump + step * max(0, (m - 400) // READ))  # noqa: E731
    wh, state, _e = run(medium, flat, 400)
    assert (wh, state.held_kind, state.held_value_wh) == (flat(99) - base, "up", flat(100))
    wh, state, events = run(medium, flat)
    assert wh == flat(LOOKS - 1) - base and [k for k, _d in events] == ["jump_accepted"] and state.held_ts is None


@pytest.mark.parametrize(("medium", "jump"), [("electricity", 90_000), ("water", 9_000_000)])
def test_a_small_jump_that_stays_is_accepted_when_time_explains_it(medium, jump):
    """A counter with coarse steps, or a load above the limit that then stops: no second reading comes, and none is needed."""
    wh, state, events = run(medium, lambda m: true_at(medium, min(m, 99)) + (jump if m >= 100 else 0))
    assert wh == true_at(medium, 99) - true_at(medium, 0) + jump and state.held_ts is None and [k for k, _d in events] == ["jump_accepted"]


def test_a_load_above_the_limit_of_the_meter_is_counted_whole():
    """400 kW on a meter whose limit was left at 100 kW: every step is more than the limit allows, and all of them are real."""
    big = lambda m: 150_000_000 + 400_000 // 12 * (m // READ)  # noqa: E731
    wh, state, _e = run("electricity", big)
    assert wh == state.last_value_wh - 150_000_000 and big(LOOKS - 1) - state.last_value_wh <= 2 * 400_000 // 12
    odd = lambda m: 0 if 100 <= m < 105 else big(m)  # noqa: E731
    wh, state, _e = run("electricity", odd)
    assert wh == state.last_value_wh - 150_000_000


def test_the_meter_shows_its_own_number_at_a_load_above_its_limit():
    """A held jump of up to a tenth is the meter itself; a false one is not shown, and the last accepted reading stands."""
    s = ec.CounterState(T0, 1_000_000, T0 + 300, 1_025_000, "up")
    assert ec.reported(s) == (T0 + 300, 1_025_000)
    assert ec.reported(ec.CounterState(T0, 1_000_000, T0 + 300, 0, "down")) == ec.reported(ec.CounterState(T0, 1_000_000, T0 + 300, 10**9, "up")) == (T0, 1_000_000)


def declared(medium: str, values: list[tuple[int, int, str]]) -> tuple[int, list[tuple]]:
    """What is counted from (minute, value, last_reset)."""
    s, wh, events = ec.CounterState(), 0, []
    for m, v, mark in values:
        o = ec.process(s, T0 + 60 * m, v, MEDIA[medium][1], mark, MEDIA[medium][0])
        s, wh = o.state, wh + sum(x.wh for x in o.spans)
        events += [(k, d) for _t, k, d in o.events]
    return wh, events


@pytest.mark.parametrize("medium", MEDIA)
def test_a_reset_that_is_declared_but_did_not_happen_is_not_one(medium):
    """Only the field moved: the counter goes on, and its whole value was counted."""
    base, step = MEDIA[medium][2:]
    wh, events = declared(medium, [(5 * i, base + step * i, "a" if i < 6 else "b" if i < 12 else "c") for i in range(20)])
    assert (wh, events) == (19 * step, [])


@pytest.mark.parametrize("medium", MEDIA)
def test_a_reset_that_is_declared_and_possible_counts_at_once(medium):
    base, step = MEDIA[medium][2:]
    wh, events = declared(medium, [(0, base, "a"), (5, base + step, "a"), (10, step // 2, "b")])
    assert (wh, events) == (step + step // 2, [("reset", step // 2)])


@pytest.mark.parametrize("medium", MEDIA)
def test_a_lower_number_that_no_meter_can_have_measured_since_is_not_a_restart(medium):
    """A twentieth of the counter, and it goes on: another counter. As much as ten times the limit allows is still a restart.
    94 kWh, as above, in 2.79 and now."""
    base, step = MEDIA[medium][2:]
    wh, _s, events = run(medium, lambda m: true_at(medium, m) if m < 100 else base // 20 + step * ((m - 100) // READ))
    assert wh == (true_at(medium, 99) - true_at(medium, 0)) + step * ((LOOKS - 1 - 100) // READ) and [k for k, _d in events] == ["level_down"]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_thousand_times_the_counter_is_not_confirmed_by_its_pace(medium):
    """A young counter: for an hour it shows a thousand times its number, and that goes on at the pace of the jump itself."""
    step = MEDIA[medium][3]
    use = lambda m: step * (2 + m // READ)  # noqa: E731
    wh, state, events = run(medium, lambda m: 1000 * use(m) if 20 <= m < 80 else use(m))
    assert wh == use(LOOKS - 1) - use(0) and state.held_ts is None
    # METER-LEVEL-MEMORY-2800: a young water meter can have measured that at fifty times its limit and begun again, so what was not added is told.
    # By hand: the last false number is 1000 x 0.85 = 850 m3, an hour after the last true one, and (20,000 x 1.5 + 20) L x 50 = 1,501 m3 are possible in an
    # hour. Electricity: 17,000 kWh, and (100 x 1.5 + 0.05) x 50 = 7,502 are possible. The use that is counted is the same as in 2.79.
    assert events[0][0] == "spike_dropped" and [e for e in events[1:]] == ([("rebase", events[0][1])] if medium == "water" else [])


# a healthy meter whose limit was set too low: what it uses between two readings, in parts of the limit; reading by reading
LOADS = {
    "from the first reading": lambda i, k: k, "after the load grew": lambda i, k: 0.4 if i < 40 else k, "uneven": lambda i, k: k * (6 + i * 7 % 9) / 10,
    "an hour on and an hour off": lambda i, k: k if i // 12 % 2 else 0,
}


def between(medium: str, times: float) -> int:
    """What a load of so many times the limit adds in five minutes."""
    return int(MEDIA[medium][1] * 1000 * 300 / 3600 * times)


def loaded(medium: str, load: str, times: int, start: int, readings: int = 240) -> list[int]:
    """What the counter shows at each reading: the load for so many of them, and then an ordinary one, so that the last reading is not waiting."""
    out = [start]
    for i in range(1, readings + 6):
        out.append(out[-1] + between(medium, LOADS[load](i, times) if i <= readings else 0.4))
    return out


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("load", LOADS)
@pytest.mark.parametrize("times", [3, 12, 20, 50])
@pytest.mark.parametrize("start", ["zero", "young", "old"])
def test_a_healthy_meter_whose_limit_is_too_low_is_counted_whole(medium, load, times, start):
    """2.78 counts it, so this must."""
    shown = loaded(medium, load, times, {"zero": 0, "young": 20_000, "old": MEDIA[medium][2]}[start])
    wh, state, events = run(medium, lambda m: shown[m // READ], READ * len(shown))
    assert (wh, state.held_ts) == (shown[-1] - shown[0], None) and {k for k, _d in events} == {"jump_accepted"}


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("times", [20, 50])
@pytest.mark.parametrize("gap", [1, 12, 288, 7 * 288], ids=["no gap", "an hour", "a day", "a week"])
@pytest.mark.parametrize("start", [0, 1, 300])
def test_a_new_meter_that_was_cut_off_is_counted_whole_or_told(medium, times, gap, start):
    """The counter is at nothing, or almost, so a hundred times that says little. What it shows after the gap waits six hours at the most."""
    profile, limit = MEDIA[medium][:2]
    one, first = between(medium, times), ec.CounterState(T0, start)
    s, total, events, waited = first, 0, [], 0
    for i in range(91):
        shown = start + one * (gap + min(i, 89)) + (i == 90)  # the last one: the load is gone
        o = ec.process(s, T0 + 300 * (gap + i), shown, limit, profile=profile)
        s, total, events = o.state, total + sum(x.wh for x in o.spans), events + o.events
        waited = 300 * i if s.last_ts == T0 else waited
    assert (total, s.last_value_wh) == (one * (gap + 89) + 1, shown) and waited < ec.PACE_S and events[0][1] == "jump_accepted"
    held = ec.process(first, T0 + 300 * gap, start + one * gap, limit, profile=profile).state
    idle = ec.process(held, T0 + 300 * (gap + 1), start + one * gap + 1, limit, profile=profile)  # and when the load is gone by then
    assert [(k, d) for _t, k, d in idle.events] == [("jump_accepted" if start else "rebase", one * gap)], "from an exact zero it is not counted, and told"


def test_a_counter_of_coarse_steps_is_counted_whole():
    """A transformer meter whose smallest step is 20 kWh, at 12 kW."""
    coarse = lambda m: 150_000_000 + m * 200 // 20_000 * 20_000  # noqa: E731
    wh, state, _e = run("electricity", coarse)
    assert wh == coarse(LOOKS - 1) - 150_000_000 and state.held_ts is None


@pytest.mark.parametrize("medium", MEDIA)
def test_a_meter_whose_first_number_was_a_false_zero(medium):
    """A counter does not leave 0 at once: nothing is counted for the step, and everything after it is."""
    wh, state, events = run(medium, lambda m: 0 if m < 5 else true_at(medium, m))
    assert wh == true_at(medium, LOOKS - 1) - true_at(medium, 5) and state.held_ts is None
    assert events == [("rebase", true_at(medium, 5))], "what was not counted is said"


@pytest.mark.parametrize("medium", MEDIA)
def test_a_new_meter_counts_from_its_zero(medium):
    base = MEDIA[medium][2]
    wh, _s, _e = run(medium, lambda m: true_at(medium, m) - base)
    assert wh == true_at(medium, LOOKS - 1) - base


# ---------------------------------------------------------------- the state on the disk

COLUMNS = ("last_ts", "last_value_wh", "held_ts", "held_value_wh", "held_kind")


def cursor_of(store: energy_store.EnergyStore, ext: str = "m") -> dict[str, Any]:
    with store.db.connection(mode="read") as conn:
        return dict(conn.execute("SELECT c.* FROM cursor c JOIN meter_map USING(meter_id) WHERE ext_id = ?", (ext,)).fetchone())


def counted(store: energy_store.EnergyStore, ext: str = "m") -> int:
    with store.db.connection(mode="read") as conn:
        a, b = (conn.execute(f"SELECT COALESCE(SUM(wh), 0) FROM {t} JOIN meter_map USING(meter_id) WHERE ext_id = ?", (ext,)).fetchone()[0] for t in ("intervals", "daily"))
    assert a == b
    return a


def feed(store: energy_store.EnergyStore, shown: Callable[[int], int], frm: int, to: int) -> None:
    for m in range(frm, to):
        store.apply([energy_store.Sample("m", T0 + 60 * m, shown(m), MEDIA["electricity"][1])], TZ)


@pytest.mark.parametrize("name", ["zero", "x1000", "half"])
def test_the_server_starts_again_while_a_reading_is_held(tmp_path, name):
    shown = lambda m: FALSE[name](true_at("electricity", 100)) if 100 <= m < 110 else true_at("electricity", m)  # noqa: E731
    feed(energy_store.EnergyStore(tmp_path / "energy.db"), shown, 0, 103)
    again = energy_store.EnergyStore(tmp_path / "energy.db")
    held = cursor_of(again)
    assert held["held_value_wh"] == shown(100) and held["held_kind"] in ("up", "down"), "only what 2.78 knows is written"
    info = again.cursor_info(["m"])["m"]
    assert (info.held, info.seen_ts, info.seen_value_wh) == (True, held["last_ts"], held["last_value_wh"]), "its last report is the last one that is believed"
    feed(again, shown, 103, 200)
    assert counted(again) == true_at("electricity", 199) - true_at("electricity", 0) and not again.cursor_info(["m"])["m"].held


@pytest.mark.parametrize(("state", "shown", "want"), [
    # 2.78 held a jump or a drop when it was replaced: judged by the new rules, with the same meaning
    ((99, 150_019_000, 100, 150_020_000_000, "up"), lambda m: 150_020_000_000 if m < 105 else true_at("electricity", m), 150_095_000 - 150_019_000),
    ((99, 150_019_000, 100, 75_000_000, "down"), lambda m: 75_000_000 + 1_000 * ((m - 100) // READ), 75_000),
    # 2.78 had taken the false 0 for a restart already: the way back is not energy, whether it was held or not
    ((100, 0, None, None, None), lambda m: 0 if m < 105 else true_at("electricity", m), 150_095_000 - 150_021_000),
    ((104, 0, 105, 150_021_000, "up"), lambda m: true_at("electricity", m), 150_095_000 - 150_021_000),
])
def test_an_upgrade_while_2_78_held_a_reading(tmp_path, state, shown, want):
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    feed(store, lambda m: 0, 0, 1)
    values = [None if v is None else T0 + 60 * v if c.endswith("_ts") else v for c, v in zip(COLUMNS, state, strict=True)]
    with store.db.connection() as conn:
        conn.execute(f"UPDATE cursor SET {', '.join(f'{c} = ?' for c in COLUMNS)}, stored_ts = ?, stored_value_wh = ?", (*values, T0 + 60 * 100, state[3] or state[1]))
    feed(store, shown, 101, LOOKS)
    assert counted(store) == want


def test_the_file_tells_what_was_accepted_and_what_was_not_counted(tmp_path):
    """The events of the meter, as the bill and the meter's page ask for them."""
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    # a false 0 first; a jump of 90 kWh at minute 100, that stays; a drop to half at 300
    shown = lambda m: 0 if m < 5 else true_at("electricity", m) if m < 100 else true_at("electricity", 99) + 90_000 if m < 300 else 75_000_000 + 1_000 * ((m - 300) // READ)  # noqa: E731
    feed(store, shown, 0, 400)
    rows_ = [(ts, f & (ec.F_REBASE | ec.F_JUMP_ACCEPTED)) for ts, _v, f in store.events("m", T0, T0 + 400 * 60)]
    assert [f for _ts, f in rows_] == [ec.F_REBASE, ec.F_JUMP_ACCEPTED, ec.F_REBASE]
    # by hand, the last one: 150,019,000 + 90,000 = 150,109,000 Wh before the drop and 75,000,000 after it, so it fell by 75,109,000 (METER-LEVEL-MEMORY-2800)
    assert [ec.step_event(f, p, held) for _ts, f, p, held in store.steps("m", T0, T0 + 400 * 60)] == [("rebase", true_at("electricity", 5)), ("jump_accepted", 90_000), ("level_down", true_at("electricity", 99) + 90_000 - 75_000_000)]


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("times", [0.5, 3, 20, 50])
def test_a_week_without_a_reading_is_counted_whole(tmp_path, medium, times):
    """The meter counted on; the server starts again before the first reading after it, and once more right after that one."""
    profile, limit, base = MEDIA[medium][:3]
    one, back = between(medium, times), 12 + 7 * 288
    new = lambda: energy_store.EnergyStore(tmp_path / "meters.db", profile)  # noqa: E731
    store = new()
    for i in (*range(12), *range(back, back + 12)):
        store = new() if i in (back, back + 1) else store
        store.apply([energy_store.Sample("m", T0 + 300 * i, base + one * i, limit)], TZ)
    store.apply([energy_store.Sample("m", T0 + 300 * (back + 12), base + one * (back + 11) + 1, limit)], TZ)
    assert counted(store) == one * (back + 11) + 1


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("load", LOADS)
@pytest.mark.parametrize("times", [3, 12, 20, 50])
def test_a_restart_under_a_load_above_the_limit_is_counted_or_told(tmp_path, medium, load, times):
    """The counter begins again under the load: what it shows since then is all counted. What waited at that moment, up to a few readings, is not: it is told."""
    profile, limit = MEDIA[medium][:2]
    shown = loaded(medium, load, times, 1000 * between(medium, 50), 70)
    for at in range(53, 60):  # whatever was waiting
        begin = shown[at - 1] + (shown[at] - shown[at - 1]) // 2
        store = energy_store.EnergyStore(tmp_path / f"{at}.db", profile)
        store.apply([energy_store.Sample("m", T0 + 300 * i, v - (begin if i >= at else 0), limit) for i, v in enumerate(shown)], TZ)
        end = T0 + 300 * len(shown)
        found = [ec.step_event(f, p, held) for _ts, f, p, held in store.steps("m", T0, end)]
        told = sum(wh for kind, wh in found if kind == "rebase")
        assert counted(store) + told == shown[-1] - begin + shown[at - 1] - shown[0] and told <= 5 * between(medium, 1.4 * times), (at, told)
        assert sum(1 for _ts, _v, f in store.events("m", T0, end) if f & ec.F_RESET) == 1 and not store.cursor_info(["m"])["m"].held


@pytest.mark.parametrize("medium", MEDIA)
def test_a_false_number_right_after_a_restart_is_not_its_pace(medium):
    """The counter shows 0, once far more than the meter can have measured since, and goes on from 0."""
    base, step = MEDIA[medium][2:]
    use = lambda m: step * ((m - 100) // READ)  # noqa: E731
    wh, state, events = run(medium, lambda m: true_at(medium, m) if m < 100 else 80 * step if 105 <= m < 110 else use(m))
    assert (wh, state.held_ts) == (true_at(medium, 99) - base + use(LOOKS - 1), None) and [k for k, _d in events].count("reset") == 1, events


def test_a_jump_belongs_to_the_day_its_energy_is_in(tmp_path):
    """The jump was read at 23:55 and confirmed after midnight: the first day has the energy, and the first day tells it."""
    store, day = energy_store.EnergyStore(tmp_path / "energy.db"), 24 * 3600
    feed(store, lambda m: true_at("electricity", m) + (40_000 if m >= 24 * 60 - 5 else 0), 0, 24 * 60 + 30)
    first, second = store.steps("m", T0, T0 + day), store.steps("m", T0 + day, T0 + 2 * day)
    assert [ec.step_event(f, p, held) for _ts, f, p, held in first] == [("jump_accepted", 41_000)] and second == []
    assert first[0][0] == T0 + day - 301


def test_a_number_that_is_stuck_is_not_written_every_minute(tmp_path):
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    feed(store, lambda m: 0 if m >= 100 else true_at("electricity", m), 0, 100 + 24 * 60)
    with store.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM readings WHERE ts >= ?", (T0 + 6000,)).fetchone()[0] <= 24 * 4 + 1
    assert cursor_of(store)["held_ts"] == T0 + 6000


# ---------------------------------------------------------------- the server: the meter, the alert and the bill

BASE = 150_000.0


class Field(World):
    """Days of one meter with a customer: the meter counts 12 kW, the gateway reads it, the server looks."""

    def __init__(self, w: dict[str, Any], monkeypatch) -> None:  # noqa: F811
        super().__init__(w, monkeypatch)
        self.at = dt.datetime.fromtimestamp(T0, dt.timezone.utc)
        self.wrong: Callable[[int], float | None] = lambda k: None
        monkeypatch.setattr(eb, "now_utc", lambda: self.at)
        monkeypatch.setattr(eb, "AUTO_EVERY_S", 10**9)
        self.put(1, "M", energy=f"{BASE:.1f}")

    def reading(self) -> int:
        return int(self.at.timestamp() - T0) // 300

    def true(self) -> float:
        return BASE + self.reading()

    def minutes(self, n: int, watch: bool = False) -> None:
        """`watch`: with everything the server's thread does, the alerts too; without it only the counters, twice for each reading."""
        for _ in range(n):
            if self.at.minute % READ == 0:
                bad = self.wrong(self.reading())
                self.put(1, energy=f"{self.true() if bad is None else bad:.1f}")
            if watch:
                energy_sampler.beat(self.db, self.settings, self.at.timestamp())
            elif self.at.minute % READ < 2:
                energy_sampler.tick(self.db, self.settings, self.at.timestamp())
            self.at += dt.timedelta(minutes=1)

    def account(self) -> str:
        post = lambda path, **body: self.c.post(f"{ENERGY}/{path}", json=body)  # noqa: E731
        tariff = post("tariffs", name="T", price="0.5000", price_mode="ex_vat", effective_from="2025-01-01").json()["id"]
        post("vat-rates", effective_from="2025-01-01", rate_percent="18")
        who = post("customers", name="C").json()["id"]
        r = post("accounts", name="A", customer_id=who, formula={"text": "[M]"}, tariff_id=tariff, period_months=1, period_anchor_day=1, first_period_start="2026-12-01", auto_mode="off")
        assert r.status_code == 201, r.text
        return r.json()["id"]

    def bill(self, account: str, day: int) -> dict[str, Any]:
        d = f"2026-12-{day:02d}"
        r = self.c.post(f"{ENERGY}/accounts/{account}/bills", json={"period": {"from": d, "to": d}, "client_request_id": uuid.uuid4().hex})
        assert r.status_code == 201, r.text
        return r.json()

    def issue(self, bill: dict[str, Any]) -> dict[str, Any]:
        said = self.c.get(f"{ENERGY}/bills/{bill['id']}/before-issue").json()  # BILL-SAME-DAYS-WARN-2800: what is said is seen, and the bill is issued
        why = {"reason": "checked"} if said["reason_required"] else {}
        r = self.c.post(f"{ENERGY}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex, "seen": said["revision"], **why})
        assert r.status_code == 200, r.text
        return r.json()


@pytest.fixture()
def field(w, monkeypatch):  # noqa: F811
    return Field(w, monkeypatch)


def codes(bill: dict[str, Any]) -> list[str]:
    return [n["code"] for n in bill["snapshot"]["notes"]]


@pytest.mark.parametrize("wrong", [0.0, 150_020_000.0, 75_010.0], ids=["zero", "x1000", "half"])
def test_one_false_reading_does_not_reach_the_bill(field, wrong):
    field.wrong = lambda k: wrong if k == 20 else None
    account = field.account()
    field.minutes(103)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert m["state"] == "reporting" and m["today_kwh"] == 19.0, "for a few minutes nothing is said of it"
    field.minutes(24 * 60 - 103 + 5)
    bill = field.bill(account, 1)
    assert float(bill["kwh"]) == 288.0 and not {"meter_reset", "meter_not_reporting", "reading_difference", "jump_counted", "jump_not_counted"} & set(codes(bill))


def test_a_jump_from_zero_is_told_on_the_bill(field):
    """A new meter that began at 0, was cut off, and came back far above it: the difference is not billed, and not in silence."""
    field.wrong = lambda k: 0.0 if k < 2 else None
    field.put(1, energy="0.0")
    account = field.account()
    field.minutes(24 * 60 + 5)
    bill = field.bill(account, 1)
    told = [n for n in bill["snapshot"]["notes"] if n["code"] == "jump_not_counted"]
    assert float(bill["kwh"]) == 286.0 and len(told) == 1 and told[0]["text_i18n"], told
    assert "150002.00" in told[0]["text_he"] and "00:09" in told[0]["text_he"], "the minute before the reading that jumped"
    field.minutes(24 * 60)
    assert "jump_not_counted" not in codes(field.bill(account, 2)), "told once"


def test_every_jump_that_is_billed_is_told_on_the_bill(field):
    """40 kWh between two readings, more than the meter can measure in the time, and the counter goes on from there."""
    field.wrong = lambda k: field.true() + 40 if k >= 100 else None
    account = field.account()
    field.minutes(24 * 60 + 5)
    bill = field.bill(account, 1)
    told = [n for n in bill["snapshot"]["notes"] if n["code"] == "jump_counted"]
    assert float(bill["kwh"]) == 328.0 and len(told) == 1 and "41.00" in told[0]["text_he"] and "08:19" in told[0]["text_he"], (bill["kwh"], told)


def test_a_jump_at_the_end_of_a_period_is_told_on_the_bill_that_charges_it(field):
    field.wrong = lambda k: field.true() + 40 if k >= 287 else None  # 23:55, confirmed at midnight
    account = field.account()
    field.minutes(24 * 60 + 5)
    first = field.issue(field.bill(account, 1))
    assert float(first["kwh"]) == 328.0 and codes(first).count("jump_counted") == 1
    field.minutes(24 * 60)
    second = field.bill(account, 2)
    assert float(second["kwh"]) == 288.0 and "jump_counted" not in codes(second)


def test_the_jumps_of_a_meter_whose_limit_is_too_low_are_one_sentence(field):
    """240 kW on a meter of 100 kW: every reading is a jump, and the bill is still readable."""
    field.wrong = lambda k: BASE + 20 * k
    account = field.account()
    field.minutes(24 * 60 + 10)
    bill = field.bill(account, 1)
    told = [n for n in bill["snapshot"]["notes"] if n["code"] == "jump_counted"]
    assert float(bill["kwh"]) == 20 * 288 and len(told) == 1 and "text_i18n" in told[0], (bill["kwh"], told)


def test_a_drop_of_an_hour_adds_nothing_to_the_bill(field):
    """METER-LEVEL-MEMORY-2800: the low numbers go on by themselves, and the way back to the level of the meter adds only what it measured. The bill is
    exactly the use of the day, so there is nothing to tell.

    By hand: 1 kWh in each five minutes, 288 readings in the day = 288 kWh. The readings 100 to 111 show 75,100 to 75,111 and not 150,100 to 150,111. The
    reading 112 is 150,112, and the last one that was true is 150,099: 13 kWh were measured between them, and 13 are counted. 2.79
    counted the way back, 150,112 - 75,111 = 75,001 kWh, and lost 2 at the step down: 75,287 on the bill."""
    field.wrong = lambda k: BASE / 2 + k if 100 <= k < 112 else None
    account = field.account()
    field.minutes(24 * 60 + 5)
    bill = field.bill(account, 1)
    assert (float(bill["kwh"]), codes(bill)) == (288.0, []), (bill["kwh"], codes(bill))


@pytest.mark.parametrize("wrong", [0.0, 150_020_000.0], ids=["zero", "x1000"])
def test_a_number_that_is_stuck_is_told_after_the_time_of_the_meter(field, wrong):
    policy = next(p for p in field.get("/api/v1/notify/policies")["policies"] if p["source"] == "meters.silent")
    assert field.c.put("/api/v1/notify/policies/meters.silent", json={"enabled": True, "revision": policy["revision"]}).status_code == 200  # off until somebody asks
    field.wrong = lambda k: wrong if 20 <= k < 60 else None
    field.minutes(95)
    field.minutes(205, watch=True)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert m["state"] == "not_reporting" and [a["kind"] for a in field.alerts()] == ["silent"]
    assert [r["state"] for r in rows(field.w, "SELECT state FROM notifications WHERE source = 'meters.silent'")] == ["open"]
    field.minutes(20, watch=True)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert m["state"] == "reporting" and m["today_kwh"] == 63.0 and not field.alerts()


@pytest.mark.parametrize("wrong", [0.0, 150_020_000.0], ids=["zero", "x1000"])
def test_a_period_that_ends_while_a_reading_is_held(field, wrong):
    """The bill has what was measured for certain, and says that the last reading is not; the rest is in the next bill, once."""
    field.wrong = lambda k: wrong if 280 <= k < 290 else None  # 23:20 to 00:10
    account = field.account()
    field.minutes(24 * 60 + 3)
    first = field.bill(account, 1)
    assert float(first["kwh"]) == 279.0 and "meter_not_reporting" in codes(first)
    assert first["snapshot"]["meters"][0]["reported_to_end"] is False
    first = field.issue(first)
    field.minutes(24 * 60 + 2)
    second = field.bill(account, 2)
    assert float(first["kwh"]) + float(second["kwh"]) == pytest.approx(2 * 288.0, abs=0.02) and "carried_in" in codes(second)


# ---------------------------------------------------------------- the water bill

WATER_FALSE = {"zero": lambda v: 0, "x1000": lambda v: v * 1000, "half": lambda v: v // 2}
RATE = 50_000  # mL an hour


def pour(settings, mid: str, frm: int, to: int, wrong: dict[int, str]) -> None:
    """A reading an hour, and every reading is seen five times; `wrong`: hours whose reading is false, seen until the next one."""
    store = water_meters.store_for(settings)
    first = s3.local(9, 1)
    for ts in range(frm, to + 1, 3600):
        hour = (ts - first) // 3600
        v = 1_000_000_000 + RATE * hour
        v = WATER_FALSE[wrong[hour]](v) if hour in wrong else v
        for look in range(5):
            store.apply([energy_store.Sample(mid, ts + 60 * look, v, 20_000.0)], TZ)


@pytest.fixture()
def water(app):  # noqa: F811
    c, settings = app
    mid = s3.meter(c, "sensor.water_apt", kind="sub")
    who = c.post(f"{s3.API}/customers", json={"name": "C"}).json()
    tariff = c.post(f"{s3.API}/tariffs", json={"name": "T", "water_price": "10.20", "sewage_price": "0", "effective_from": "2026-01-01"}).json()
    return c, settings, mid, s3.account(c, {"customer": who, "tariff": tariff}, "A", {"m": mid})["id"]


@pytest.mark.parametrize("wrong", WATER_FALSE)
def test_one_false_reading_does_not_reach_the_water_bill(water, wrong):
    c, settings, mid, account = water
    pour(settings, mid, s3.local(9, 1), s3.local(10, 1), {100: wrong, **({400: wrong, 401: wrong} if wrong != "half" else {})})
    bill = s3.bill(c, account)
    assert bill["m3"] == "36.000" and not {"meter_reset", "meter_not_reporting", "jump_not_counted"} & set(codes(bill)), codes(bill)  # 50 L/h x 720 h


def test_false_water_readings_that_go_on_add_nothing_to_the_bill(water):
    """METER-LEVEL-MEMORY-2800: half the number for two readings.

    By hand: 50 L an hour x 720 hours = 36.000 m3. At the hours 400 and 401 the meter shows 510 and 510.025 m3 and not 1,020 and 1,020.050. The hour 402 is
    1,020.100, and the last true one, 399, is 1,019.950: 0.150 m3 were measured in the three hours, and 0.150 are
    counted. 2.79 counted the way back, 1,020.100 - 510.025 = 510.075 m3, and lost 0.125 at the step down: 545.950 on the bill."""
    c, settings, mid, account = water
    pour(settings, mid, s3.local(9, 1), s3.local(10, 1), {400: "half", 401: "half"})
    bill = s3.bill(c, account)
    assert (bill["m3"], codes(bill)) == ("36.000", []), (bill["m3"], codes(bill))


@pytest.mark.parametrize("last", [False, True], ids=["regular", "final"])
@pytest.mark.parametrize(("until", "wrong", "minutes", "said"), [
    (720, {}, 120, False), (700, {}, 120, True),   # reports to the end; silent since 04:00 of the last day
    (700, {}, 1440, False),                        # a meter that reports once a day is not silent yet
    (720, {719: "x1000", 720: "x1000"}, 120, True),  # reports, but its last numbers wait: two hours are missing, and they are not known
], ids=["reports", "silent", "slow", "held"])
def test_what_a_water_bill_says_of_a_meter_that_did_not_reach_the_end(water, until, wrong, minutes, said, last):
    """The time a meter may be silent and the words of a final bill, together."""
    c, settings, mid, account = water
    assert c.put(f"{s3.API}/settings", json={"water.stale_after_minutes": minutes}).status_code == 200
    pour(settings, mid, s3.local(9, 1), s3.local(9, 1) + 3600 * until, wrong)
    if last:
        with Database(settings.db_path).connection() as conn:
            account_span.write(conn, "water", account, account_span.Span(None, dt.date(2026, 9, 30)))
    notes = {n["code"]: n["text_he"] for n in s3.bill(c, account)["snapshot"]["notes"]}
    assert ("meter_not_reporting" in notes, "final_bill" in notes) == (said, last), notes
    if said:
        assert ("החשבון נסגר לפי הקריאה האחרונה שהתקבלה" in notes["meter_not_reporting"], "בחשבון הבא" in notes["meter_not_reporting"]) == (last, not last), notes


@pytest.mark.parametrize("wrong", ["zero", "x1000"])
def test_a_water_period_that_ends_while_a_reading_is_held(water, wrong):
    c, settings, mid, account = water
    pour(settings, mid, s3.local(9, 1), s3.local(10, 1, 2), {h: wrong for h in range(715, 725)})
    first = s3.bill(c, account)
    assert first["m3"] == "35.700" and "meter_not_reporting" in codes(first) and first["snapshot"]["meters"][0]["reported_to_end"] is False  # 714 hours
    seen = c.get(f"{s3.API}/bills/{first['id']}/before-issue").json()  # BILL-SAME-DAYS-WARN-2800: the held reading is said first
    assert [x["kind"] for x in seen["readings"]] == ["held"]
    r = c.post(f"{s3.API}/bills/{first['id']}/issue", json={"row_version": first["row_version"], "client_request_id": "issue-00001", "seen": seen["revision"], "reason": "checked"})
    assert r.status_code == 200, r.text
    pour(settings, mid, s3.local(10, 1, 3), s3.local(10, 11), {723: wrong, 724: wrong})
    r = c.post(f"{s3.API}/accounts/{account}/bills", json={"period": {"from": "2026-10-01", "to": "2026-10-10"}, "client_request_id": "req-000002"})
    assert r.status_code == 201, r.text
    assert float(r.json()["m3"]) == pytest.approx(36.0 + 12.0 - 35.7, abs=0.002) and "carried_in" in codes(r.json())


def test_a_real_restart_of_a_water_meter_is_billed_whole(water):
    c, settings, mid, account = water
    store = water_meters.store_for(settings)
    for hour in range(0, 721):
        v = 1_000_000_000 + RATE * hour if hour < 300 else RATE * (hour - 300)
        store.apply([energy_store.Sample(mid, s3.local(9, 1) + 3600 * hour, v, 20_000.0)], TZ)
    bill = s3.bill(c, account)
    assert float(bill["m3"]) == pytest.approx(35.95, abs=0.001) and codes(bill).count("meter_reset") == 1  # the hour of the restart itself is not known
