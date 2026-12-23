"""METER-ORACLE-2790 (docs/changes/METER-ORACLE-2790.md): the counter of the meters against meters whose truth is known (meter_oracle.py).

Every kind of fault gets the same number of invented meters, from a fixed seed. What the counter gets wrong today is written in KNOWN, kind by
kind, as an exact number: more is a regression, and fewer is a reminder to lower the number here. HEALTHY has no such number: always 0."""
from __future__ import annotations

import random
from types import SimpleNamespace
from typing import Any
from zoneinfo import ZoneInfo

import meter_oracle as mo
import pytest

from smplwise.services import energy_counter as ec
from smplwise.services import energy_store
from smplwise.services.water_meters import WATER_PROFILE

SEED = 20261223
N = 20            # meters of each kind and medium
PAIRS = 100       # meters of each medium with two faults, one after the other
MEDIA = {"electricity": (mo.ELECTRICITY, ec.ENERGY), "water": (mo.WATER, WATER_PROFILE)}

# nothing is wrong with the readings: a meter that stops reporting for a while, a program that starts again, a counter that really began again
HEALTHY = ("none", "gap_hour", "gap_week", "restart", "reset", "reset_declared")

LEVEL = "a wrong level that goes on counting is believed, and the step to it or back from it is counted (the bill says so)"
KNOWN: dict[str, tuple[int, int, str]] = {   # kind: (electricity, water, why)
    "drop_hour": (7, 6, LEVEL),
    "raise_hour": (8, 6, LEVEL),
    "swapped_hour": (10, 11, LEVEL),
    "swapped": (4, 5, LEVEL),
    "digit_hour": (1, 0, LEVEL),
    "x0.001_hour": (7, 8, LEVEL),
    "replaced": (2, 0, "a replacement without a start reading: the old meter's number is taken for the new one's first"),
    "two in a row": (10, 7, "one of the two is a kind of this list"),
}


def judge(ec_: Any, medium: str, kinds: tuple[str, ...], index: int) -> mo.Result:
    m, profile = MEDIA[medium]
    return mo.run(mo.make(SEED, index, m, kinds), lambda c: mo.Counter(ec_, profile, c.max_rate))


def failures(ec_: Any, medium: str, cases: list[tuple[tuple[str, ...], int]]) -> list[str]:
    """`wrong`: another total than the truth, or more than was used at some moment; `silent`: nobody can know, and nothing was said."""
    out = []
    for kinds, i in cases:
        r = judge(ec_, medium, kinds, i)
        if r.verdict in ("wrong", "silent"):
            out.append(f"{'+'.join(kinds)} #{i}: {r.verdict}, counted {r.counted}, true {r.truth}, ahead {r.ahead}, {r.case.why or 'the truth can be known'}")
    return out


@pytest.mark.parametrize("medium", MEDIA)
def test_a_healthy_meter_is_counted_right_always(medium):
    cases = [((k,), i) for k in HEALTHY for i in range(5 * N if k == "none" else N)]
    assert failures(ec, medium, cases) == []


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("kind", [k for k in mo.KINDS if k not in HEALTHY] + ["two in a row"])
def test_a_fault_never_becomes_energy(medium, kind):
    if kind == "two in a row":
        cases = [(tuple(random.Random(f"{SEED}:{i}").choices(mo.FIRST, k=2)), i) for i in range(PAIRS)]
    else:
        cases = [((kind,), i) for i in range(N)]
    bad = failures(ec, medium, cases)
    want = KNOWN[kind][list(MEDIA).index(medium)] if kind in KNOWN else 0
    assert len(bad) <= want, f"worse than before ({want}):\n" + "\n".join(bad)
    assert len(bad) == want, f"better than before: lower KNOWN[{kind!r}] for {medium} from {want} to {len(bad)}"


def test_the_list_of_known_failures_is_honest():
    assert not set(KNOWN) & set(HEALTHY), "a healthy meter is never allowed to fail"
    assert set(KNOWN) <= {*mo.KINDS, "two in a row"} and all(a + b > 0 and why for a, b, why in KNOWN.values())


# ---------------------------------------------------------------- the oracle itself

def counter(count) -> Any:
    """A counter with one rule: what a step from p to v adds."""
    def process(state, ts, value, _max, last_reset=None, profile=None):
        if state.last_ts is None or ts <= state.last_ts:
            return ec.Outcome(ec.CounterState(ts, value) if state.last_ts is None else state)
        return ec.Outcome(ec.CounterState(ts, value), [ec.Span(state.last_ts, ts, count(state.last_value_wh, value), 0)])
    return SimpleNamespace(process=process, CounterState=ec.CounterState, cap_wh=ec.cap_wh)


def test_the_oracle_sees_what_is_counted_twice_and_what_is_lost():
    trusting = counter(lambda p, v: v - p if v >= p else v)       # every rise is energy, every fall a restart
    deaf = counter(lambda p, v: max(0, v - p))                    # a restart is never counted
    cases = lambda kind: [((kind,), i) for i in range(N)]  # noqa: E731
    assert not failures(trusting, "electricity", cases("none")) and not failures(deaf, "electricity", cases("none"))
    assert len(failures(trusting, "electricity", cases("zero"))) > N // 2
    lost = [judge(deaf, "electricity", (k,), i) for k in ("reset", "reset_declared") for i in range(N)]
    assert sum(r.verdict in ("wrong", "silent") and r.error < 0 for r in lost) > N // 2


def test_the_store_hands_the_readings_over_as_the_oracle_does(tmp_path):
    """The same meters through the real store: the same total, in the quarter hours and in the days."""
    tz = ZoneInfo("Asia/Jerusalem")
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    want, polls = {}, []
    for kind in ("none", "zero", "x1000", "drop_hour", "reset", "gap_hour", "last_reset_moved", "clock_forward", "replaced"):
        case = mo.make(SEED, 0, mo.ELECTRICITY, (kind,))
        want[kind] = mo.run(case, lambda c: mo.Counter(ec, ec.ENERGY, c.max_rate)).counted
        mine: list[energy_store.Sample] = []
        for what, ts, x in mo.schedule(case):
            if what == "poll":
                mine.append(energy_store.Sample(kind, ts, x.shown if x else None, case.max_rate, x.last_reset if x else None))
            elif what == "replace":
                store.apply(mine, tz)
                mine = []
                store.start_epoch(kind, at=ts, epoch_id="e1", tz=tz, final_wh=case.lives[x]["final"], start_wh=case.lives[x]["start"], max_kw=case.max_rate)
        polls += mine
    store.apply(polls, tz)
    with store.db.connection(mode="read") as conn:
        for table in ("intervals", "daily"):
            got = dict(tuple(r) for r in conn.execute(f"SELECT ext_id, SUM(wh) FROM {table} JOIN meter_map USING(meter_id) GROUP BY ext_id"))
            assert {k: got.get(k, 0) for k in want} == want
