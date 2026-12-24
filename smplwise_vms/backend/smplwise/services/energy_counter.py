"""CR-023 P1: the cumulative-counter rules of an electricity meter (pure functions, no I/O).

A meter is a cumulative counter (an odometer). For every new reading R at t1 and the last accepted reading P at t0 of
the same counter life (epoch) this module decides how much energy to count and over which time span, and keeps the
small processing state (`CounterState`). The store (services/energy_store.py) spreads the spans into 15-minute buckets.
Rules (docs/architecture/ELECTRICITY_INTERFACES.md section 4, CR-023 section 8, owner decision D7: bill only what was
measured, a gap loses nothing because the delta between readings stays correct):

- 0 <= R - P <= cap: accepted, spread over [t0, t1]. cap = max_kw x hours x 1.5 x 1000 + 50 Wh.
- R - P > cap: held (a possible spike).
- R < P: a drop under 10% of P and under 1000 Wh -> noise, ignored (P stays the reference), unless R is where a counter that restarted would
  be (R <= 10% of P or R <= 1000 Wh); any other drop is held.
- a change of `last_reset` (state_class total) -> a reset, when R can have been measured since P: the source itself says so. A greater R is judged
  like any other: the field moved, the counter did not.

A held reading counts nothing until the meter itself says what it was (METER-FALSE-READING-2790). The server looks at the mirror every minute and
a gateway reads its meters every few minutes, so the same number once more is the same reading and proves nothing. What decides is a reading
that differs:
- it continues from R -> R was real. A jump: R - P counts over [t0, tR], except from a P of exactly 0: a counter does not leave 0 at once, so it is
  the 0 that was false, and nothing counts. A restart: the energy since it, R, counts. Any other drop: the counter is
  rebased with NO energy for that step (never invented).
- it is back at the P level -> R was false and is dropped, and the energy is the difference from P.
- neither -> R is forgotten and the new reading is judged against P, and may be held in turn.
A number that stays as it is: a drop is held for as long as it stays. A jump of up to a tenth of P is accepted once the time that passed makes it
possible (a counter with coarse steps, a load above the limit that was set for the meter); a greater one is held for as long as it stays.
A limit that is set too low is real, one that is ten times too low is not: a jump confirmed by its pace, and a restart, count only up to ten times
what the meter can have measured. A value below P that is more than that is another counter, not a restart: rebased.
The state on the disk is the one it was: a held restart is a held drop ('down'), told apart by its value.
"""
from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field, replace

# reading flags (energy.db readings.flags)
F_RESET = 1
F_GLITCH = 2
F_AFTER_UNAVAILABLE = 4
F_NOISE = 8
F_SPIKE_DROPPED = 16
F_JUMP_ACCEPTED = 32
F_REBASE = 64
F_MANUAL = 128
F_LAST_RESET = 256
F_MANUAL_READING = 512  # EL6: a typed reading of the physical meter that closed or reshaped a reporting gap (not a replacement)

FLAG_NAMES = {F_RESET: "reset", F_GLITCH: "glitch", F_AFTER_UNAVAILABLE: "after_unavailable", F_NOISE: "noise", F_SPIKE_DROPPED: "spike_dropped",
              F_JUMP_ACCEPTED: "jump_accepted", F_REBASE: "rebase", F_MANUAL: "manual", F_LAST_RESET: "last_reset", F_MANUAL_READING: "manual_reading"}

# interval quality
Q_MEASURED = 0     # both readings within MEASURED_SPAN_S
Q_SPREAD = 1       # spread over a longer gap (still the exact delta of the counter)
Q_MANUAL = 4       # a typed reading (meter replacement, EL6 manual reading)
MEASURED_SPAN_S = 960

RESET_FRACTION = 0.10
RESET_ABS_WH = 1000
NOISE_FRACTION = 0.10
NOISE_ABS_WH = 1000
JUMP_FRACTION = 0.10  # a jump of more than this part of the counter is never accepted because time passed
JUMP_TIMES = 100  # a jump to more than this many times the counter may be a false number (x1000) with a pace of its own,
PACE_S = 6 * 3600  # and waits until the last accepted reading is this old: a real load is late then, and never lost
CEILING = 10  # times the cap: what a counter that began again can have measured by its first reading, unless its own pace explains more
CAP_FACTOR = 1.5
CAP_SLACK_WH = 50


@dataclass(frozen=True)
class CounterProfile:
    """CR-WATER78 D1 (the medium profile): the absolute thresholds of the rules in the base unit of a medium. The electricity
    profile (`ENERGY`, Wh) is the default everywhere and carries exactly the constants above, so electricity behaves as before;
    water (`services/water_meters.WATER_PROFILE`, mL) passes its own: noise / reset 20 L, cap slack 20 L."""

    reset_abs: int = RESET_ABS_WH
    noise_abs: int = NOISE_ABS_WH
    cap_slack: int = CAP_SLACK_WH


ENERGY = CounterProfile()


def flag_names(flags: int) -> list[str]:
    return [name for bit, name in FLAG_NAMES.items() if flags & bit]


@dataclass(frozen=True)
class Span:
    """Energy `wh` to spread linearly over [t0, t1] (epoch seconds). wh may be 0 (the span is still covered)."""

    t0: int
    t1: int
    wh: int
    quality: int


@dataclass(frozen=True)
class CounterState:
    last_ts: int | None = None
    last_value_wh: int | None = None
    held_ts: int | None = None
    held_value_wh: int | None = None
    held_kind: str | None = None  # 'up' | 'down'
    last_reset: str | None = None


@dataclass
class Outcome:
    state: CounterState
    spans: list[Span] = field(default_factory=list)
    flags: int = 0
    events: list[tuple[int, str, int | None]] = field(default_factory=list)  # (ts, kind, detail_wh)
    accepted: bool = False   # the reading became the new reference (or was a held one confirmed)


def cap_wh(max_kw: float, t0: int, t1: int, profile: CounterProfile = ENERGY) -> float:
    """The plausibility cap of a step: rate x hours x 1.5 x 1000 + slack, in the profile's base unit (kW -> Wh; for water the rate is
    litres per hour, so the same arithmetic gives mL)."""
    return max(0.0, max_kw) * max(0, t1 - t0) / 3600.0 * 1000.0 * CAP_FACTOR + profile.cap_slack


def quality_of(t0: int, t1: int) -> int:
    return Q_MEASURED if t1 - t0 <= MEASURED_SPAN_S else Q_SPREAD


def _span(t0: int, t1: int, wh: int) -> Span:
    return Span(t0, t1, wh, quality_of(t0, t1))


def _restarted(p: int, value_wh: int, profile: CounterProfile) -> bool:
    """A value below `p` that a counter which began again would show."""
    return value_wh <= RESET_FRACTION * p or value_wh <= profile.reset_abs


def _restarted_at_pace(state: CounterState, ts: int, value_wh: int, profile: CounterProfile) -> bool:
    """The counter began again under a load above the meter's limit: both readings are low, and the held one is no more than the time before it took at
    (twice) the pace after it. After a 0 the pace says nothing yet, and the next reading is the held one."""
    t0, p, hts, hv = state.last_ts, state.last_value_wh, state.held_ts, state.held_value_wh
    assert t0 is not None and p is not None and hts is not None and hv is not None
    return hv < p and hv < value_wh <= JUMP_TIMES * hv and _restarted(p, hv, profile) and _restarted(p, value_wh, profile) and hv * (ts - hts) <= 2 * (value_wh - hv) * (hts - t0)


def _goes_on(state: CounterState, ts: int, value_wh: int, max_kw: float, profile: CounterProfile) -> bool:
    """Does this reading continue from the held one? A greater number does when the meter can have measured the difference, or when it goes on at the
    pace of the jump itself (a load above the meter's limit, however far above; what looks like a thousand times the counter waits for hours). The same
    number does only for a jump that the time since P explains by now."""
    t0, p, hts, hv = state.last_ts, state.last_value_wh, state.held_ts, state.held_value_wh
    assert t0 is not None and p is not None and hts is not None and hv is not None
    step, jump = value_wh - hv, hv - p
    if step == 0:
        return 0 < jump <= min(JUMP_FRACTION * p, cap_wh(max_kw, t0, ts, profile))
    if step < 0:
        return False
    pace, before = step * (hts - t0), jump * (ts - hts)
    possible = p == 0 or hts - t0 >= PACE_S or jump <= max(JUMP_TIMES * p, CEILING * cap_wh(max_kw, t0, hts, profile))
    return step <= cap_wh(max_kw, hts, ts, profile) or (0 < before <= 2 * pace <= 4 * before and possible) or _restarted_at_pace(state, ts, value_wh, profile)


def step_event(flags: int, p: int, held: int | None) -> tuple[str, int | None]:
    """What a confirmed step was, from the stored readings: ("jump_accepted", the energy it added) or ("rebase", what it showed above P and was not
    counted; None after a drop)."""
    up = held - p if held is not None and held > p else None
    return "jump_accepted" if flags & F_JUMP_ACCEPTED else "rebase", up


def reported(state: CounterState) -> tuple[int | None, int | None]:
    """The last report of the meter that is believed: (ts, value). A held jump of up to a tenth is most likely the meter itself, at a load above its
    limit: it is shown, from the moment it came. Any other held reading is not, and the last accepted one stands."""
    p, hv = state.last_value_wh, state.held_value_wh
    if state.held_ts is not None and p is not None and hv is not None and 0 < hv - p <= JUMP_FRACTION * p:
        return state.held_ts, hv
    return state.last_ts, p


def process(state: CounterState, ts: int, value_wh: int, max_kw: float, last_reset: str | None = None, profile: CounterProfile = ENERGY) -> Outcome:
    """Apply one reading. Out-of-order or duplicate readings (ts <= last accepted) change nothing. `profile` carries the
    absolute thresholds of the medium (default: electricity, Wh)."""
    if state.last_ts is None or state.last_value_wh is None:
        return Outcome(replace(state, last_ts=ts, last_value_wh=value_wh, held_ts=None, held_value_wh=None, held_kind=None, last_reset=last_reset), accepted=True)
    t0, p = state.last_ts, state.last_value_wh
    if ts <= t0 or (state.held_ts is not None and ts <= state.held_ts):
        return Outcome(state)
    if last_reset is not None and state.last_reset is not None and last_reset != state.last_reset and value_wh <= cap_wh(max_kw, t0, ts, profile):
        out = Outcome(replace(state, last_ts=ts, last_value_wh=value_wh, held_ts=None, held_value_wh=None, held_kind=None, last_reset=last_reset), accepted=True)
        out.spans.append(_span(t0, ts, max(0, value_wh)))
        out.flags |= F_RESET | F_LAST_RESET
        out.events.append((ts, "reset", max(0, value_wh)))
        return out
    if last_reset is not None:
        state = replace(state, last_reset=last_reset)

    if state.held_ts is not None and state.held_value_wh is not None:
        hts, hv = state.held_ts, state.held_value_wh
        cleared = replace(state, held_ts=None, held_value_wh=None, held_kind=None)
        back = 0 <= value_wh - p <= cap_wh(max_kw, t0, ts, profile)
        # after a drop the P level is asked first: with time, a counter that is back there is within reach of the low value too
        if _goes_on(state, ts, value_wh, max_kw, profile) and not (back and hv < p):
            out = Outcome(replace(cleared, last_ts=ts, last_value_wh=value_wh), accepted=True)
            if state.held_kind == "up" and not (p == 0 and hv * (ts - hts) > CEILING * (value_wh - hv) * (hts - t0)):
                out.spans.append(Span(t0, hts, hv - p, Q_SPREAD))
                out.events.append((hts, "jump_accepted", hv - p))
                out.flags |= F_JUMP_ACCEPTED
            elif hv < p and _restarted(p, hv, profile) and (hv <= CEILING * cap_wh(max_kw, t0, hts, profile) or _restarted_at_pace(state, ts, value_wh, profile)):  # the counter began again: what it counted since is its value
                out.spans.append(_span(t0, hts, hv))
                out.events.append((hts, "reset", hv))
                out.flags |= F_RESET
            else:  # a drop that persists, or the 0 before it was the false one: rebase, the step [t0, hts] gets no energy and stays uncovered
                out.events.append((hts, "rebase", hv - p if hv > p else None))
                out.flags |= F_REBASE
            out.spans.append(_span(hts, ts, value_wh - hv))
            return out
        if value_wh == hv:  # the same reading once more, or a number that is stuck
            return Outcome(state, flags=F_GLITCH)
        if back:  # at the old level: the held reading was false
            out = Outcome(replace(cleared, last_ts=ts, last_value_wh=value_wh), accepted=True)
            out.spans.append(_span(t0, ts, value_wh - p))
            out.events.append((hts, "spike_dropped", hv - p))
            out.flags |= F_SPIKE_DROPPED
            return out
        state = cleared  # neither: judge this reading against P afresh (it may be held in turn)

    d = value_wh - p
    if d >= 0:
        if d <= cap_wh(max_kw, t0, ts, profile):
            out = Outcome(replace(state, last_ts=ts, last_value_wh=value_wh), accepted=True)
            out.spans.append(_span(t0, ts, d))
            return out
        out = Outcome(replace(state, held_ts=ts, held_value_wh=value_wh, held_kind="up"))
        out.flags |= F_GLITCH
        return out
    if not _restarted(p, value_wh, profile) and -d < NOISE_FRACTION * p and -d < profile.noise_abs:
        out = Outcome(state)
        out.flags |= F_NOISE
        out.events.append((ts, "noise_ignored", -d))
        return out
    out = Outcome(replace(state, held_ts=ts, held_value_wh=value_wh, held_kind="down"))
    out.flags |= F_GLITCH
    return out


def bucket_split(t0: int, t1: int, wh: int, size: int = 900) -> list[tuple[int, int, int]]:
    """Spread `wh` over [t0, t1] into `size`-second buckets aligned to the UTC epoch: [(bucket_start, wh, covered_s)].
    Integer split on the cumulative line (share = floor(cum(end)) - floor(cum(start))), so the parts add up to `wh`
    exactly and ANY run of whole buckets (a day, a period) is within 1 Wh of its exact linear share."""
    if t1 <= t0:
        return []
    total = t1 - t0
    out: list[tuple[int, int, int]] = []
    b = t0 - (t0 % size)
    while b < t1:
        s, e = max(t0, b), min(t1, b + size)
        if e > s:
            share = (wh * (e - t0)) // total - (wh * (s - t0)) // total
            out.append((b, share, e - s))
        b += size
    return out


NEAR_S = 900  # a reading this close to an instant is the reading of that instant
Point = tuple[int, int]  # (ts, value) of an accepted reading


def reading_between(before: Point | None, after: Point | None, t: int, lives: Iterable[int] = ()) -> tuple[int | None, bool, Point | None, Point | None]:
    """What a meter showed at `t`, between the two readings around it: (value, whether it was read then, the two readings that say so).

    `lives`: when each counter life but the first began. The meter that was taken out and the one that was put in are two counters, and no line is
    drawn from the one to the other. Before the replacement the meter showed the last number that was read on it, however long ago; after it only
    the readings of the new meter count."""
    ended = False
    if before is not None and after is not None:
        ended = any(t < s <= after[0] for s in lives)
        began = any(before[0] < s <= t for s in lives)
        before, after = None if began else before, None if ended else after
    near = before is not None and t - before[0] <= NEAR_S
    exact = near or (after is not None and after[0] - t <= NEAR_S)
    value: int | None = None
    if before is not None and after is not None and after[1] >= before[1] and after[0] > before[0]:
        value = before[1] + int(round((after[1] - before[1]) * (t - before[0]) / (after[0] - before[0])))
    elif before is not None and (near or ended):
        value = before[1]
    elif after is not None and before is None and exact:
        value = after[1]
    return value, exact, before, after
