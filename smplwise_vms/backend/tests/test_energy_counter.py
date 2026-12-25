"""CR-023 P1: the cumulative-counter rules (pure) - normal increase, reset to 0 / to a small value, noise dip, spike then
return, persisting jump, persisting drop (rebase, no energy invented), last_reset change, out-of-order, and the exact
integer split into 15-minute buckets."""
from __future__ import annotations

import random

import pytest

from smplwise.services import energy_counter as ec

T0 = 1_790_000_100  # an arbitrary UTC instant (not bucket aligned)


def feed(points, max_kw=10.0, state=None, last_resets=None):
    state = state or ec.CounterState()
    spans, flags, events = [], [], []
    for i, (t, v) in enumerate(points):
        lr = last_resets[i] if last_resets else None
        out = ec.process(state, t, v, max_kw, lr)
        state = out.state
        spans += out.spans
        flags.append(out.flags)
        events += out.events
    return state, spans, flags, events


def energy(spans):
    return sum(s.wh for s in spans)


def test_first_reading_is_reference_only():
    st, spans, _f, _e = feed([(T0, 5000)])
    assert spans == [] and st.last_value_wh == 5000 and st.last_ts == T0


def test_normal_increase_spread_over_the_span():
    st, spans, flags, _e = feed([(T0, 1000), (T0 + 60, 1050), (T0 + 120, 1100)])
    assert energy(spans) == 100 and flags == [0, 0, 0]
    assert all(s.quality == ec.Q_MEASURED for s in spans)


def test_long_gap_counts_the_whole_delta_marked_spread():
    # owner D7: a gap loses nothing - three days offline, the counter delta is counted in full
    st, spans, _f, _e = feed([(T0, 10_000), (T0 + 3 * 86400, 40_000)], max_kw=5)
    assert energy(spans) == 30_000 and spans[-1].quality == ec.Q_SPREAD


def test_reset_to_zero_counts_energy_since_restart():
    # METER-FALSE-READING-2790: one low reading is no restart yet; the reading after it (+15) says so
    st, spans, flags, events = feed([(T0, 500_000), (T0 + 60, 500_040), (T0 + 120, 30), (T0 + 180, 45)])
    assert energy(spans) == 40 + 30 + 15
    assert flags[-1] & ec.F_RESET and events[-1][1] == "reset" and st.last_value_wh == 45


def test_reset_to_small_value_below_ten_percent():
    # METER-FALSE-READING-2790: confirmed by the reading after it (+500)
    st, spans, flags, _e = feed([(T0, 900_000), (T0 + 600, 50_000), (T0 + 660, 50_500)], max_kw=1000)
    assert flags[-1] & ec.F_RESET and energy(spans) == 50_000 + 500


def test_small_dip_is_noise_and_ignored():
    st, spans, flags, events = feed([(T0, 100_000), (T0 + 60, 99_500), (T0 + 120, 100_200)])
    assert flags[1] & ec.F_NOISE and st.last_value_wh == 100_200
    assert energy(spans) == 200  # measured from the old reference, the dip changed nothing


def test_spike_then_return_is_dropped():
    st, spans, flags, events = feed([(T0, 10_000), (T0 + 60, 9_999_999), (T0 + 120, 10_010)], max_kw=10)
    assert flags[1] & ec.F_GLITCH
    assert flags[2] & ec.F_SPIKE_DROPPED and energy(spans) == 10
    assert any(e[1] == "spike_dropped" for e in events)


def test_jump_that_persists_is_accepted():
    """By hand: 10 kW allow 10 / 60 x 1.5 + 0.05 = 0.3 kWh in a minute, and fifty times that is 15 kWh. The meter rose by 2 kWh and then by 5 Wh, and both
    are counted. It was 490 kWh until 2.79 (the next test)."""
    st, spans, flags, events = feed([(T0, 10_000), (T0 + 60, 12_000), (T0 + 120, 12_005)], max_kw=10)
    assert flags[2] & ec.F_JUMP_ACCEPTED
    assert energy(spans) == 2_000 + 5 and st.last_value_wh == 12_005


def test_jump_that_no_meter_can_have_measured_is_told_and_not_counted():
    """METER-LEVEL-MEMORY-2800: 490 kWh in a minute, at a limit of 10 kW, is more than the 15 kWh above. Until 2.79 it was energy (490,005 Wh); now
    only the 5 Wh after it are, and the 490 kWh are told."""
    st, spans, flags, events = feed([(T0, 10_000), (T0 + 60, 500_000), (T0 + 120, 500_005)], max_kw=10)
    assert flags[2] & ec.F_REBASE and not flags[1] & ec.F_POSSIBLE
    assert energy(spans) == 5 and st.last_value_wh == 500_005 and events[-1] == (T0 + 60, "rebase", 490_000)


def test_persisting_drop_is_rebased_without_energy():
    st, spans, flags, events = feed([(T0, 800_000), (T0 + 60, 500_000), (T0 + 120, 500_020)], max_kw=10)
    assert flags[1] & ec.F_GLITCH and flags[2] & ec.F_REBASE
    assert energy(spans) == 20  # never invented: the step 800000 -> 500000 counts nothing
    assert st.last_value_wh == 500_020


def test_last_reset_change_is_a_reset():
    st, spans, flags, _e = feed([(T0, 5_000), (T0 + 60, 5_100), (T0 + 120, 40)], last_resets=["2026-10-01", "2026-10-01", "2026-10-02"])
    assert flags[-1] & ec.F_LAST_RESET and energy(spans) == 100 + 40


def test_out_of_order_and_duplicate_change_nothing():
    st, spans, _f, _e = feed([(T0, 1000), (T0 + 120, 1100), (T0 + 60, 1050), (T0 + 120, 1200)])
    assert energy(spans) == 100 and st.last_value_wh == 1100


def test_bucket_split_is_exact_and_aligned():
    rnd = random.Random(7)
    for _ in range(300):
        t0 = rnd.randint(0, 10**6)
        t1 = t0 + rnd.randint(1, 5 * 86400)
        wh = rnd.randint(0, 10**7)
        parts = ec.bucket_split(t0, t1, wh)
        assert sum(p[1] for p in parts) == wh
        assert sum(p[2] for p in parts) == t1 - t0
        assert all(p[0] % 900 == 0 for p in parts)


def test_bucket_split_proportional():
    parts = ec.bucket_split(0, 1800, 1000)
    assert parts == [(0, 500, 900), (900, 500, 900)]
    parts = ec.bucket_split(450, 1350, 1000)
    assert [p[1] for p in parts] == [500, 500] and [p[2] for p in parts] == [450, 450]


# ---------------------------------------------------------------- METER-LEVEL-SPEED-2810: the short way of a plain reading

def _states(rnd: random.Random):
    """States and readings around everything that the short way asks about: what is held, what is remembered, the limit, the clock and the last reset."""
    for _ in range(20_000):
        p, t0 = rnd.choice([0, 1, 900, 50_000, 4_000_000]), T0
        profile = rnd.choice([ec.ENERGY, ec.CounterProfile(20_000, 20_000, 20_000, 1_000_000.0)])
        held = rnd.random() < 0.2
        state = ec.CounterState(
            rnd.choice([t0, t0, t0, t0, None]), rnd.choice([p, p, p, p, None]),
            t0 + 60 if held else None, p + rnd.choice([-500, 5_000, 90_000]) if held else None, rnd.choice(["up", "down"]) if held else None,
            rnd.choice([None, "a", "b"]), rnd.choice([None, t0, t0 - 7_200]),
            rnd.choice([(), (), (), ((t0 - 3_600, p + 700, 40),)]), rnd.choice([(), (), (), ((t0 - 60, p + 9_000),)]), rnd.choice([None, None, None, (t0 - 600, 80.0)]))
        ts = t0 + rnd.choice([-60, 0, 300, 300, 300, 900, 3_600, 9 * 86_400])
        cap = ec.cap_wh(10.0, t0, ts, profile)
        yield state, ts, p + rnd.choice([0, 0, 40, 40, int(cap), int(cap) + 1, -30, -p, 60_000]), 10.0, rnd.choice([None, None, "a", "b"]), profile


def test_the_short_way_of_a_plain_reading_says_what_the_rules_say():
    short = 0
    for args in _states(random.Random(2810)):
        assert ec.process(*args) == ec._decided(*args), args
        state, ts, value, limit, _reset, profile = args
        short += ec.plain(state, ts, value, limit, profile) and not state.levels and state.proven is None and ts > state.last_ts
    assert short > 1_000


def test_a_plain_reading_does_not_ask_the_rules(monkeypatch):
    monkeypatch.setattr(ec, "_decided", lambda *_a: pytest.fail("a plain reading goes the short way"))
    state = ec.CounterState(T0, 1_000)
    assert ec.process(state, T0 + 300, 1_100, 10.0).state == ec.CounterState(T0 + 300, 1_100, moved=T0 + 300)
    assert ec.process(state, T0 + 300, 1_000, 10.0).state == ec.CounterState(T0 + 300, 1_000, moved=T0)
