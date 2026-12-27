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
A limit that is set too low shows itself. A jump that goes on at its own pace, or three different readings in a row that rise after a jump their own
pace explains, count whole, and the pace the meter has proven is its limit for the next week.
Without that, a restart counts up to ten times what the meter can have measured since its number last moved, a jump up to fifty. Above that it is another
counter, or a false number that goes on by itself (a phase that is missing from the sum, or counted twice): rebased, and told (METER-LEVEL-MEMORY-2800).
The level before a restart or a rebase is remembered for a week, and a reading that is no step from P but continues from that level brings the counter
back to it: it adds what is missing up to there, and nothing else.
After a time without readings a gateway may send the ones it kept once more, after a newer one: numbers between the two readings around that time, from
its start on, or rising much faster than the meter did. The use of that time was counted already, so such a number waits, and the counter goes on from
its own level (METER-REPLAY-2820). After a wait of at most four hours it is a counter that fell: all of it is counted and told as above, and so is
one that rises like the meter past its old level. When it can be either, what may be missing is told.
The state on the disk is the one it was: a held restart is a held drop ('down'), told apart by its value, and the store finds the levels, the readings
that wait and the proven pace in its readings (`EnergyStore._remembered`).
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
F_RETURNED = 1024      # METER-LEVEL-MEMORY-2800: back at the level before a restart or a rebase, which were false
F_CLOCK_BACK = 2048    # a held reading that is the first after the clock of the server went back: how long it took is not known
F_PROVEN = 4096        # a jump that counts because of the pace of the readings after it: the limit of the meter is too low
F_POSSIBLE = 8192      # a held jump that the meter can have measured: when the counter began again after it, the bill says how much it was
F_MAYBE_RESET = 16384  # a held reading was dropped, and the counter can have begun again there: the bill says how much is missing then
F_OLD = 32768          # METER-REPLAY-2820, with F_NOISE: waits, as an old report of a time that was counted already; with F_MAYBE_RESET: after such ones
NEW_LEVEL = F_RESET | F_REBASE | F_MANUAL | F_LAST_RESET | F_RETURNED  # the readings before it are of another counter, or of another level

FLAG_NAMES = {F_RESET: "reset", F_GLITCH: "glitch", F_AFTER_UNAVAILABLE: "after_unavailable", F_NOISE: "noise", F_SPIKE_DROPPED: "spike_dropped",
              F_JUMP_ACCEPTED: "jump_accepted", F_REBASE: "rebase", F_MANUAL: "manual", F_LAST_RESET: "last_reset", F_MANUAL_READING: "manual_reading",
              F_RETURNED: "returned", F_CLOCK_BACK: "clock_back", F_PROVEN: "proven",
              F_POSSIBLE: "possible", F_MAYBE_RESET: "maybe_reset", F_OLD: "old_report"}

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
OLD_WAIT_S = 4 * 3600  # how long numbers wait that can be old reports: nothing is counted meanwhile and no leak is looked for, and that is told
OLD_SENT_S = 24 * 3600  # and those from its start on that rise faster than the meter: one a minute, read each five minutes, five days are through by then
OLD_START = 10  # the first part of a time without readings, a tenth: where the readings that are sent again begin
CEILING = 10  # times the cap: what a counter that began again can have measured by its first reading, unless its own pace explains more
JUMP_CEILING = 50  # and what a jump can: a load fifty times above a limit that nobody set right, that was over before the next reading
REMEMBER_S = 7 * 86400  # how long the level before a restart or a rebase is a way back, and a proven pace the limit
LEVELS = 4  # how many levels
RUN = 8  # how many held readings in a row are looked at for the pace of the meter
SHOWN_HELD_S = 3600  # a held number is shown as the meter's own for as long as this after the last accepted one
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
    most: float = 10_000.0  # the highest limit a meter can be given (kW): a pace that it would not accept is no measurement, and proves nothing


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
    # not on the disk, the store finds them in its readings when a reading is no plain step:
    moved: int | None = None  # when the number last changed
    levels: tuple[tuple[int, int, int], ...] = ()  # (when, value, counted since) before each restart and rebase, the oldest first
    run: tuple[tuple[int, int], ...] = ()  # (when, value) of the readings above P that were held one after the other, each above the one before
    proven: tuple[int, float] | None = None  # (when, the pace in the unit of the limit) of a load that the limit does not allow
    gaps: tuple[tuple[int, int, int, int], ...] = ()  # (when, value, when, value): the accepted readings around each time without readings that can still be sent again
    old: tuple[int, int] | None = None  # (when, value) of the last reading that waits as an old report
    sent: int | None = None  # the last old number before the held one, when live ones came in between
    waited: tuple[tuple[int, int, int, int], ...] = ()  # (when, value, when, value) of old reports that a still lower number came after: a second fall, or sent twice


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
    t0, p, hts, hv = _since(state), state.last_value_wh, state.held_ts, state.held_value_wh
    assert p is not None and hts is not None and hv is not None
    return hv < p and hv < value_wh <= JUMP_TIMES * hv and _restarted(p, hv, profile) and _restarted(p, value_wh, profile) and hv * (ts - hts) <= 2 * (value_wh - hv) * (hts - t0)


def _ends(gaps: Iterable[tuple[int, int, int, int]], most: int) -> list[tuple[tuple[int, int, int, int], int]]:
    """The times without readings, the oldest first, and until when the readings of each can be sent again: for as long as it was, and `most` seconds. A
    gateway that is cut off again before that goes on with them afterwards. After a short time, as each hour of a meter that is read once an hour, until a
    day after it at the latest: the hours of weeks go on one from the other, and what such a meter showed then is no old report."""
    out: list[tuple[tuple[int, int, int, int], int]] = []
    for g in sorted(gaps, reverse=True):
        end = g[2] + min(g[2] - g[0], most) + MEASURED_SPAN_S
        if out and end >= out[-1][0][0]:
            end = max(end, out[-1][1])
            if g[2] - g[0] <= OLD_WAIT_S:
                end = min(end, g[2] + OLD_SENT_S + MEASURED_SPAN_S)
        out.append((g, end))
    return out[::-1]


def still_sent(gaps: Iterable[tuple[int, int, int, int]], ts: int, most: int) -> tuple[tuple[int, int, int, int], ...]:
    """The times without readings, the oldest first, whose readings can be sent again at `ts`."""
    return tuple(g for g, end in _ends(gaps, most) if ts <= end)


def waits_until(state: CounterState) -> int | None:
    """Until when, at the latest, the numbers that wait now can be old reports; None when none do. The reading after it decides."""
    if state.old is None or state.held_ts is None or state.held_value_wh is None:
        return None
    (then, last), hts, hv = state.old, state.held_ts, state.held_value_wh
    short, ends = dict(_ends(state.gaps, OLD_WAIT_S)), []
    for g, end in _ends(state.gaps, OLD_SENT_S):
        start, fast = _from_the_start(state, g), _faster(g, then - hts, last - hv)
        if g[1] <= hv < g[3] and (start or fast):
            ends.append(end if start and fast else short[g])
    return max(ends, default=None)


def _faster(gap: tuple[int, int, int, int], seconds: int, rose: int) -> bool:
    """More than twice as fast as the meter measured in that time."""
    t0, lo, t1, hi = gap
    return rose * (t1 - t0) > 2 * (hi - lo) * seconds


def _from_the_start(state: CounterState, gap: tuple[int, int, int, int]) -> bool:
    """Is the held number among the first of that time, where a gateway that sends all of it again begins? Or does it go on from the last one that was
    sent, when live numbers come in between?"""
    _t0, lo, _t1, hi = gap
    hv = state.held_value_wh or 0
    return any(0 <= (hv - begin) * OLD_START <= hi - lo for begin in (lo, state.sent) if begin is not None)


def _old_report(state: CounterState, ts: int, value_wh: int, profile: CounterProfile) -> bool:
    """Do the held number and this one, both below P, belong to a time without readings whose use was counted when it ended, and to what was read since?
    The first that is P again can be the last of them, and says nothing yet either. They wait when they are from its start on, or rise faster than the meter did; for longer than OLD_WAIT_S only when both hold. A counter that fell is
    counted when it is known, or when the wait is over. Numbers that a counter which began again would show can be both, and are judged as a restart."""
    p, hts, hv = state.last_value_wh, state.held_ts, state.held_value_wh
    assert p is not None and hts is not None and hv is not None
    if not (hv < value_wh < p or (value_wh == p and state.old is not None and state.old[1] < p)) or _restarted(p, hv, profile):
        return False
    short = still_sent(state.gaps, ts, OLD_WAIT_S)
    for g in still_sent(state.gaps, ts, OLD_SENT_S):
        start, fast = _from_the_start(state, g), _faster(g, ts - hts, value_wh - hv)
        if g[1] <= hv < g[3] and ((start and fast) or ((start or fast) and g in short)):
            return True
    return False


def last_old(held: tuple[int, int], old: tuple[int, int] | None, p: int, ts: int, value_wh: int, max_kw: float, profile: CounterProfile) -> tuple[int, int]:
    """The last old report, with this one: when it came, and what it said. The number that is P again came some time after the one before it. When they had risen
    faster than the meter can measure by then, that is known and stays so, and no time that passes at P makes it possible again."""
    if old is not None and value_wh == p and old[1] - held[1] > cap_wh(max_kw, held[0], old[0], profile):
        return old[0], value_wh
    return ts, value_wh


def _as_expected(state: CounterState, gap: tuple[int, int, int, int], ts: int, value_wh: int, last: int) -> bool:
    """The live number is where the meter would be by now, had it gone on from P as in that time: at least three quarters of that use were added while the old
    numbers came. A counter that fell and climbs back is late: it needed the time to climb. `last`: the last old number, one reading below P; as much is
    allowed for, as P can be a reading late."""
    t0, lo, t1, hi = gap
    p, since = state.last_value_wh or 0, state.last_ts or 0
    late = min(max(0, p - last), (hi - lo) * MEASURED_SPAN_S // (t1 - t0))
    return 4 * (value_wh - p + late) * (t1 - t0) >= 3 * (hi - lo) * (ts - since)


def _after_old(state: CounterState, ts: int, value_wh: int, max_kw: float, profile: CounterProfile) -> str:
    """Old reports waited, and this reading is at the level of the counter again or above it. "fell": it goes on from them, and they rose like the meter:
    the counter was lower, and all of it counts. "sent": they were sent once more: from the start of that time on, faster than the meter, and
    then came what was used meanwhile, in one step or as much as expected; or faster than it can measure at all. "": it can be either."""
    if state.old is None or state.held_ts is None or state.held_value_wh is None:
        return "sent"
    (then, last), hts, hv = state.old, state.held_ts, state.held_value_wh
    goes_on = (value_wh - last) * (then - hts) <= 2 * (last - hv) * (ts - then)
    fast = [g for g in state.gaps if g[1] <= hv < g[3] and _faster(g, then - hts, last - hv)]
    if goes_on and not fast:
        return "fell"
    sent = any(_from_the_start(state, g) and (not goes_on or _as_expected(state, g, ts, value_wh, last)) for g in fast)
    return "sent" if sent or last - hv > cap_wh(max_kw, hts, then, profile) else ""


def silent(t0: int, lo: int, t1: int, hi: int, max_kw: float, profile: CounterProfile) -> bool:
    """Two accepted readings, one after the other: was there a time without readings between them, in which the meter measured what they differ by?"""
    return t1 - t0 > MEASURED_SPAN_S and 0 < hi - lo <= cap_wh(max_kw, t0, t1, profile)


def _gaps_after(state: CounterState, ts: int, value_wh: int, flags: int, max_kw: float, profile: CounterProfile) -> tuple[tuple[int, int, int, int], ...]:
    """The times without readings that can still be sent again once this reading was accepted."""
    if flags & NEW_LEVEL or state.last_ts is None or state.last_value_wh is None:
        return ()  # another counter, or another level
    now = (state.last_ts, state.last_value_wh, ts, value_wh)
    return still_sent((*state.gaps, now) if silent(*now, max_kw, profile) else state.gaps, ts, OLD_SENT_S) if state.gaps or ts - state.last_ts > MEASURED_SPAN_S else ()


def _sent_after(state: CounterState, flags: int) -> int | None:
    """The last old number, once a reading was accepted."""
    if flags & NEW_LEVEL or not state.gaps:
        return None
    if state.held_kind != "down":
        return state.sent
    return state.old[1] if state.old is not None else state.held_value_wh


def _since(state: CounterState) -> int:
    """Since when the counter can have measured: a number that stands still is accepted again and again, and moves on with all that was used meanwhile."""
    assert state.last_ts is not None
    return state.last_ts if state.moved is None else min(state.moved, state.last_ts)


def _believable(state: CounterState, jump: int, hts: int, max_kw: float, profile: CounterProfile) -> bool:
    """May a jump that was read at `hts` be confirmed by a pace? One that looks like a thousand times the counter waits until the last accepted reading is
    hours old. Counted from that reading and not from when the number last moved: on a register that has only just begun it says nothing yet."""
    p, t0 = state.last_value_wh or 0, state.last_ts or 0
    return hts - t0 >= PACE_S or jump <= max(JUMP_TIMES * p, CEILING * cap_wh(max_kw, t0, hts, profile))


def _jumped_at_pace(state: CounterState, ts: int, value_wh: int, max_kw: float, profile: CounterProfile) -> bool:
    """The reading after a jump goes on at between half and twice the pace of the jump itself: a load above the meter's limit, however far above. A number
    that stood still jumped some time between when it last moved and when it was last read."""
    t0, p, hts, hv = state.last_ts, state.last_value_wh, state.held_ts, state.held_value_wh
    assert t0 is not None and p is not None and hts is not None and hv is not None
    step, before = value_wh - hv, (hv - p) * (ts - hts)
    return 0 < before <= 2 * step * (hts - _since(state)) and step * (hts - t0) <= 2 * before and _believable(state, hv - p, hts, max_kw, profile)


def _goes_on(state: CounterState, ts: int, value_wh: int, max_kw: float, profile: CounterProfile) -> bool:
    """Does this reading continue from the held one? A greater number does when the meter can have measured the difference, or when the pace says so.
    The same number does only for a jump that the time since P explains by now."""
    p, hts, hv = state.last_value_wh, state.held_ts, state.held_value_wh
    assert p is not None and hts is not None and hv is not None
    step, jump = value_wh - hv, hv - p
    if step == 0:
        return 0 < jump <= min(JUMP_FRACTION * p, cap_wh(max_kw, _since(state), ts, profile))
    if step < 0:
        return False
    return step <= cap_wh(max_kw, hts, ts, profile) or _jumped_at_pace(state, ts, value_wh, max_kw, profile) or _restarted_at_pace(state, ts, value_wh, profile)


def plain(state: CounterState, ts: int, value_wh: int, max_kw: float, profile: CounterProfile = ENERGY) -> bool:
    """A step like any other: nothing is held, and the meter can have measured the difference."""
    return state.held_ts is None and state.last_ts is not None and state.last_value_wh is not None and 0 <= value_wh - state.last_value_wh <= cap_wh(max_kw, state.last_ts, ts, profile)


def _returned(state: CounterState, ts: int, value_wh: int, max_kw: float, profile: CounterProfile) -> Outcome | None:
    """This reading continues from a level before a restart or a rebase, and is no step from P, since that number last moved: those were false."""
    if state.last_ts is None or state.last_value_wh is None or 0 <= value_wh - state.last_value_wh <= cap_wh(max_kw, _since(state), ts, profile):
        return None
    for then, level, counted in reversed(state.levels):
        if ts - then <= REMEMBER_S and 0 <= value_wh - level <= cap_wh(max_kw, then, ts, profile):
            out = Outcome(replace(state, last_ts=ts, last_value_wh=value_wh, held_ts=None, held_value_wh=None, held_kind=None, moved=ts, levels=(), run=(), gaps=(), old=None, sent=None, waited=()), accepted=True)
            out.spans.append(_span(state.last_ts, ts, max(0, value_wh - level - counted)))
            out.events.append((ts, "spike_dropped", state.last_value_wh - level))
            if counted > value_wh - level:
                out.events.append((ts, *step_event(F_RETURNED, counted - (value_wh - level), None)))
            if counted >= state.last_value_wh and value_wh <= cap_wh(max_kw, then, ts, profile):  # it began again, and by now it can be above where it was
                out.flags |= F_MAYBE_RESET
                out.events.append((ts, *step_event(F_MAYBE_RESET, level, 0)))
            out.flags |= F_SPIKE_DROPPED | F_RETURNED
            return out
    return None


def _own_pace(state: CounterState, ts: int, value_wh: int, max_kw: float, profile: CounterProfile) -> Outcome | None:
    """The third of three readings that rise at paces of one size, after a jump that is no more than ten times that pace: the meter
    measures more than its limit allows. A false number jumps by far more than it goes on; on a register that has only just begun it does not, so
    its first number and all that is added have to be believable as any jump."""
    if len(state.run) < 2 or value_wh <= state.run[-1][1] or state.last_ts is None or state.last_value_wh is None or state.held_ts is None:
        return None
    seen, p, t0 = (*state.run, (ts, value_wh)), state.last_value_wh, _since(state)
    paces = [(v1 - v0) / (t1 - t0) for (t0, v0), (t1, v1) in zip(seen, seen[1:], strict=False)]
    hts, hv = state.run[-1]
    if max(paces) > CEILING * min(paces) or seen[0][1] - p > CEILING * max(paces) * (seen[0][0] - t0) or not all(_believable(state, v - p, t, max_kw, profile) for t, v in (seen[0], state.run[-1])):
        return None
    out = Outcome(replace(state, last_ts=ts, last_value_wh=value_wh, held_ts=None, held_value_wh=None, held_kind=None), accepted=True)
    out.spans += [Span(state.last_ts, hts, hv - p, Q_SPREAD), _span(hts, ts, value_wh - hv)]
    out.events.append((hts, "jump_accepted", hv - p))
    out.flags |= F_JUMP_ACCEPTED | F_PROVEN
    return out


DOUBTS = ("maybe_reset", "maybe_fell", "overcounted")  # of the kinds of `step_event`: a person has to look, there is no pace to judge by


def step_event(flags: int, p: int, held: int | None) -> tuple[str, int | None]:
    """What a step that was decided is, from the stored readings: ("jump_accepted", the energy it added), ("rebase", what it showed above P and was not
    counted; None when no held reading is kept), ("level_down", by how much it went down and stayed), ("maybe_reset", what is missing if the counter began
    again), ("maybe_fell", what is missing if the counter fell and climbed back, where old readings were probably sent once more) or ("overcounted", `p`: what false numbers added before the counter was back at its level, beyond what it measured)."""
    if flags & F_RETURNED:
        return "overcounted", p
    if flags & F_MAYBE_RESET and held is not None and held < p:
        return ("maybe_fell", p - held) if flags & F_OLD else ("maybe_reset", p)
    if flags & F_REBASE and held is not None and held < p:
        return "level_down", p - held
    up = held - p if held is not None and held > p else None
    return "jump_accepted" if flags & F_JUMP_ACCEPTED else "rebase", up


def reported(state: CounterState) -> tuple[int | None, int | None]:
    """The last report of the meter that is believed: (ts, value). A held jump of up to a tenth is most likely the meter itself, at a load above its
    limit: it is shown, from the moment it came, unless nothing was accepted for an hour. Any other held reading is not, and the last accepted one stands."""
    p, hv = state.last_value_wh, state.held_value_wh
    if state.held_ts is not None and state.last_ts is not None and p is not None and hv is not None and 0 < hv - p <= JUMP_FRACTION * p and state.held_ts - state.last_ts <= SHOWN_HELD_S:
        return state.held_ts, hv
    return state.last_ts, p


def process(state: CounterState, ts: int, value_wh: int, max_kw: float, last_reset: str | None = None, profile: CounterProfile = ENERGY) -> Outcome:
    """Apply one reading. Out-of-order or duplicate readings (ts <= last accepted) count nothing. `profile` carries the
    absolute thresholds of the medium (default: electricity, Wh)."""
    if (state.last_ts is not None and state.last_value_wh is not None and ts > state.last_ts and not state.levels and state.proven is None
            and not state.gaps and ts - state.last_ts <= MEASURED_SPAN_S
            and (last_reset is None or last_reset == state.last_reset) and plain(state, ts, value_wh, max_kw, profile)):
        # METER-LEVEL-SPEED-2810: nearly every reading. With nothing held and nothing remembered `_decided` comes to the same, by three copies of the state
        moved = ts if value_wh != state.last_value_wh else _since(state)
        new = CounterState(ts, value_wh, None, state.held_value_wh, state.held_kind, state.last_reset, moved)
        return Outcome(new, [_span(state.last_ts, ts, value_wh - state.last_value_wh)], accepted=True)
    return _decided(state, ts, value_wh, max_kw, last_reset, profile)


def _decided(state: CounterState, ts: int, value_wh: int, max_kw: float, last_reset: str | None, profile: CounterProfile) -> Outcome:
    if state.proven is not None and ts - state.proven[0] <= REMEMBER_S:
        max_kw = max(max_kw, state.proven[1])
    if state.last_ts is not None and ts > state.last_ts and (back := _returned(state, ts, value_wh, max_kw, profile)) is not None:
        back.state = replace(back.state, last_reset=last_reset or state.last_reset)
        return back
    out = _own_pace(state, ts, value_wh, max_kw, profile) or _judge(state, ts, value_wh, max_kw, last_reset, profile)
    new = out.state
    if new.held_kind == "up" and new.held_ts == ts:
        out.state = new = replace(new, run=(*state.run[:RUN], (ts, value_wh)) if state.run and value_wh > state.run[-1][1] else ((ts, value_wh),))
    elif out.accepted or new.held_kind != "up":
        out.state = new = replace(new, run=())
    if not out.accepted or state.last_ts is None or state.last_value_wh is None:
        return out
    out.state = new = replace(new, gaps=_gaps_after(state, ts, value_wh, out.flags, max_kw, profile), old=None, sent=_sent_after(state, out.flags), waited=())
    if out.flags & F_PROVEN:
        pace = proven_pace(state.last_ts, state.last_value_wh, ts, value_wh, profile)
        if pace is not None:
            out.state = new = replace(new, proven=(ts, max(pace, state.proven[1] if state.proven is not None else 0.0)))
    wh = sum(x.wh for x in out.spans)
    levels = () if out.flags & F_LAST_RESET else tuple((then, level, counted + wh) for then, level, counted in state.levels if ts - then <= REMEMBER_S)
    if out.flags & (F_RESET | F_REBASE) and not out.flags & F_LAST_RESET:
        levels = (*levels, (state.last_ts, state.last_value_wh, wh))[-LEVELS:]
    out.state = replace(new, levels=levels, moved=ts if value_wh != state.last_value_wh else _since(state))
    return out


def proven_pace(t0: int, p: int, ts: int, value_wh: int, profile: CounterProfile) -> float | None:
    """What the meter measured over [t0, ts], in the unit of the limit (kW, or litres an hour): the highest limit at most, and None above what that one accepts."""
    pace = (value_wh - p) / (ts - t0) * 3.6
    return min(pace, profile.most) if pace <= CAP_FACTOR * profile.most else None


def _judge(state: CounterState, ts: int, value_wh: int, max_kw: float, last_reset: str | None, profile: CounterProfile) -> Outcome:
    if state.last_ts is None or state.last_value_wh is None:
        return Outcome(replace(state, last_ts=ts, last_value_wh=value_wh, held_ts=None, held_value_wh=None, held_kind=None, last_reset=last_reset), accepted=True)
    t0, p = state.last_ts, state.last_value_wh
    if ts <= t0 or (state.held_ts is not None and ts <= state.held_ts):
        return Outcome(replace(state, moved=min(ts, _since(state))))  # the clock of the server went back: more time passed than it says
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
        if _old_report(state, ts, value_wh, profile):
            return Outcome(replace(state, old=last_old((hts, hv), state.old, p, ts, value_wh, max_kw, profile)), flags=F_NOISE | F_OLD)
        after = _after_old(state, ts, value_wh, max_kw, profile) if back else "sent"
        # after a drop the P level is asked first: with time, a counter that is back there is within reach of the low value too
        if _goes_on(state, ts, value_wh, max_kw, profile) and (not (back and hv < p) or after == "fell"):
            out = Outcome(replace(cleared, last_ts=ts, last_value_wh=value_wh), accepted=True)
            most = (CEILING if hv < p else JUMP_CEILING) * cap_wh(max_kw, _since(state), hts, profile)
            if hv > p and (hv - p <= most or _jumped_at_pace(state, ts, value_wh, max_kw, profile)) and not (p == 0 and hv * (ts - hts) > CEILING * (value_wh - hv) * (hts - t0)):
                out.spans.append(Span(t0, hts, hv - p, Q_SPREAD))
                out.events.append((hts, "jump_accepted", hv - p))
                out.flags |= F_JUMP_ACCEPTED | (F_PROVEN if value_wh - hv > cap_wh(max_kw, hts, ts, profile) else 0)
            elif hv < p and _restarted(p, hv, profile) and (hv <= most or _restarted_at_pace(state, ts, value_wh, profile)):  # the counter began again: what it counted since is its value
                out.spans.append(_span(t0, hts, hv))
                out.events.append((hts, "reset", hv))
                out.flags |= F_RESET
            else:  # a drop that persists, more than any meter measures, or the 0 before it was the false one: rebase, the step [t0, hts] gets no energy and stays uncovered
                out.events.append((hts, *step_event(F_REBASE, p, hv)))
                out.flags |= F_REBASE
            if hv < p:  # it fell more than once: what it measured in between is counted too
                out.spans += [_span(a, b, v1 - v0) for a, v0, b, v1 in state.waited]
            out.spans.append(_span(hts, ts, value_wh - hv))
            return out
        if value_wh == hv:  # the same reading once more, or a number that is stuck
            return Outcome(state, flags=F_GLITCH)
        if back:  # at the old level: the held reading was false
            out = Outcome(replace(cleared, last_ts=ts, last_value_wh=value_wh), accepted=True)
            out.spans.append(_span(t0, ts, value_wh - p))
            out.events.append((hts, "spike_dropped", hv - p))
            out.flags |= F_SPIKE_DROPPED
            # near zero both are possible, a false number and a counter that began again: nothing is added, and it is told
            if ((_restarted(p, hv, profile) or hv <= cap_wh(max_kw, _since(state), hts, profile)) and _goes_on(state, ts, value_wh, max_kw, profile)) if hv < p else (
                    _restarted(hv, value_wh, profile) and hv - p <= JUMP_CEILING * cap_wh(max_kw, _since(state), hts, profile)):
                out.flags |= F_MAYBE_RESET
                out.events.append((hts, *step_event(F_MAYBE_RESET, p, hv)))
            elif not after:
                out.flags |= F_MAYBE_RESET | F_OLD
                out.events.append((hts, *step_event(F_MAYBE_RESET | F_OLD, p, hv)))
            return out
        waited = (*state.waited, (hts, hv, *state.old)) if state.old is not None and value_wh < state.old[1] else state.waited
        state = replace(cleared, old=None, waited=waited)  # neither: judge this reading against P afresh (it may be held in turn)

    d = value_wh - p
    if d >= 0:
        if d <= cap_wh(max_kw, t0, ts, profile):
            out = Outcome(replace(state, last_ts=ts, last_value_wh=value_wh), accepted=True)
            out.spans.append(_span(t0, ts, d))
            return out
        out = Outcome(replace(state, held_ts=ts, held_value_wh=value_wh, held_kind="up"))
        out.flags |= F_GLITCH | (F_POSSIBLE if d <= JUMP_CEILING * cap_wh(max_kw, _since(state), ts, profile) else 0)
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
