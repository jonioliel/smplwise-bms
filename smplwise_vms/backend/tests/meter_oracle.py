"""METER-ORACLE-2790: a meter whose truth is known, and what a counter makes of its readings (test_meter_oracle_2790.py).

A case is a physical meter (its consumption is generated, so the right total is known), a device that reports the register every
`every` seconds, faults put over some of its reports, and a poll once a minute that sees the last report again and again. The counter gets the
polls the way the store hands them over. The rule:

    the counted total equals the truth, at most one reading late, and at no moment is more counted than was used.

`truth` is what the undisturbed readings that arrived say (services never see more than that): inside one life of the register the
difference of two readings, after a restart of the register what it shows since. A case in which nobody can know the truth from the readings
(`why` says why) may end elsewhere, but only with an event that says so; without one it is `silent`, a failure like any other.

Invented meters only. Pure: no database, no clock, a fixed seed per case.
"""
from __future__ import annotations

import dataclasses
import json
import random
from dataclasses import dataclass, field
from typing import Any, Callable

HOUR, WEEK, POLL = 3600, 7 * 86400, 60


@dataclass(frozen=True)
class Medium:
    name: str
    steps: tuple[int, ...]       # what one digit of the register is worth, in the base unit
    rates: tuple[float, ...]     # the plausibility limits a meter may have (kW, litres per hour)
    low: int                     # the absolute threshold of "restarted" / "noise" (base unit)
    slack: int                   # the slack of the cap


ELECTRICITY = Medium("electricity", (1, 10, 100, 1000), (10.0, 100.0, 100.0, 400.0), 1000, 50)
WATER = Medium("water", (1, 1000, 10_000, 100_000), (2000.0, 20000.0, 20000.0), 20_000, 20_000)

USE = ("steady", "varying", "none", "high", "on_off")
REGISTER = ("new", "small", "middle", "large", "huge")
ONCE = ("zero", "x1000", "x0.001", "drop_small", "drop_large", "old_value", "negative")
LONG = ("zero_hour", "x1000_hour", "x0.001_hour", "drop_hour", "old_value_hour", "stuck", "raise_hour", "digit_hour", "swapped_hour")
FOR_GOOD = ("unit_down", "unit_up", "swapped")   # wrong from here on: the case ends so
CLOCK = ("clock_forward", "clock_back")          # the time of the polls is wrong for an hour, the values are right
SILENCE = ("gap_hour", "gap_week", "restart")
LIFE = ("reset", "reset_declared", "replaced", "replaced_old_value")
OTHER = ("none", "last_reset_moved")
HIDDEN = "a restart nobody can see"
KINDS = OTHER + ONCE + LONG + SILENCE + LIFE + FOR_GOOD + CLOCK
FIRST = tuple(k for k in KINDS if k not in ("none", "negative", "raise_hour", "digit_hour", "swapped_hour") + FOR_GOOD + CLOCK)   # what the pairs are drawn from


@dataclass
class Report:
    """One report of the device: `shown` is what it says, `right` whether that is the register."""
    ts: int
    used: int                    # really used since the start of the case (base unit)
    register: int                # what the register really shows
    life: int
    shown: int | None = None     # None: nothing arrives
    right: bool = True
    last_reset: str | None = None
    seen: bool = True            # a poll saw it before something else took its place


@dataclass
class Case:
    index: int
    medium: Medium
    kinds: tuple[str, ...]
    use: str
    register: str
    every: int
    step: int
    max_rate: float
    reports: list[Report]
    lives: dict[int, dict[str, Any]]     # life -> {"how": reset | declared | replaced, "at", "start", "final"}
    pauses: list[tuple[int, int, bool]]  # no poll in here (the program is down, or the connection is); True: polls without a value
    restarts: list[int]                  # the state goes through its stored form at these polls
    why: str | None = None               # why nobody can know the truth of it
    room: float = 0.0                    # and how much more could then have been used at the very most
    clock: list[tuple[int, int, int]] = field(default_factory=list)   # (from, to, shift): the polls in here carry a wrong time

    def cap(self, t0: int, t1: int) -> float:
        return self.max_rate * max(0, t1 - t0) / 3600.0 * 1000.0 * 1.5 + self.medium.slack


# ---------------------------------------------------------------- the generator

def _use(rng: random.Random, how: str, max_rate: float, n: int) -> list[float]:
    """The rate (in the unit of `max_rate`) before each report."""
    if how == "none":
        return [0.0] * n
    if how == "steady":
        return [rng.uniform(0.0005, 0.08) * max_rate] * n
    if how == "high":
        return [rng.uniform(0.6, 1.0) * max_rate] * n
    if how == "on_off":
        out: list[float] = []
        while len(out) < n:
            out += [rng.choice((0.0, rng.uniform(0.01, 0.5) * max_rate))] * rng.randint(2, 12)
        return out[:n]
    level, out = rng.uniform(0.002, 0.15), []
    for _ in range(n):
        level = min(1.0, max(0.0002, level * rng.uniform(0.7, 1.4)))
        out.append(level * max_rate)
    return out


def _register(rng: random.Random, size: str, medium: Medium) -> int:
    k = medium.low // 1000 if medium.name == "water" else 1
    lo, hi = {"new": (0, 900), "small": (1_000, 60_000), "middle": (60_000, 3_000_000), "large": (3_000_000, 300_000_000), "huge": (300_000_000, 50_000_000_000)}[size]
    return int(rng.uniform(lo, hi)) * k


def make(seed: int, index: int, medium: Medium, kinds: tuple[str, ...]) -> Case:
    rng = random.Random(f"{seed}:{medium.name}:{'+'.join(kinds)}:{index}")
    use, size = rng.choice(USE), rng.choice(REGISTER)
    every = rng.choice((60, 60, 300, 300, 900))
    step = rng.choice(medium.steps)
    max_rate = rng.choice(medium.rates)
    # the blocks: undisturbed reports, a fault, undisturbed ones, the next fault, undisturbed ones
    blocks: list[tuple[str, int]] = [("", rng.randint(3, 12))]
    for i, kind in enumerate(kinds):
        n = 1
        if kind in LONG:
            n = max(2, HOUR // every) if kind != "stuck" else max(3, rng.choice((1, 3, 12, 24)) * HOUR // every)
        elif kind in CLOCK:
            n = max(2, HOUR // every)
            shift = rng.choice((600, 3600))
        elif kind in FOR_GOOD:
            n = rng.randint(8, 30)
        elif kind == "none":
            n = 0
        blocks.append((kind, n))
        last = i == len(kinds) - 1
        if last and kind in FOR_GOOD:
            break
        if last and kind in CLOCK:
            blocks.append(("", rng.randint(6, 14) + shift // every))
            break
        blocks.append(("", rng.randint(6, 14) if last else rng.choice((0, 0, 1, 2, 3))))
    total = sum(n for _k, n in blocks)
    rates = _use(rng, use, max_rate, total + 1)
    phase = rng.randrange(0, 60)
    t = 1_790_000_000 - 1_790_000_000 % 900 + phase
    start = _register(rng, size, medium)
    used, base, life, reports, lives = 0.0, float(start), 0, [], {0: {"how": "first"}}
    pauses: list[tuple[int, int, bool]] = []
    restarts: list[int] = []
    mode = rng.random() < 0.35 or any(k in ("reset_declared", "last_reset_moved") for k in kinds)
    stamp = "2026-01-01T00:00:00" if mode else None
    hold: int | None = None      # the value a stuck device goes on showing
    other = 0.0                  # what the meter it was swapped with counted since
    clock: list[tuple[int, int, int]] = []
    undisturbed: list[Report] = []   # the right reports of this life of the register so far
    pos = 0
    for kind, n in blocks:
        for j in range(max(n, 1) if kind in LIFE + ("last_reset_moved",) else n):
            dt = every
            if kind == "gap_hour":
                dt = max(every, HOUR + rng.randrange(0, 600))
            elif kind == "gap_week":
                dt = WEEK + rng.randrange(-3600, 3600)
            elif kind == "restart":
                dt = max(every, rng.choice((120, 300, 1200, 3000)))
            grown = rates[pos] * dt / 3600.0 * 1000.0
            if kind in LIFE and j == 0:
                part = rng.random()
                at_change = used + grown * part
                final = int(base + at_change) // step * step
                life += 1
                undisturbed = []
                if kind in ("reset", "reset_declared"):
                    base = -at_change
                    lives[life] = {"how": "reset" if kind == "reset" else "declared", "start": 0}
                    if kind == "reset_declared" or (mode and rng.random() < 0.7):
                        stamp = f"2026-02-{life:02d}T00:00:00"
                        lives[life]["how"] = "declared"
                else:
                    first = rng.choice((0, 0, int(rng.uniform(1, 90_000_000)) // step * step))
                    base = first - at_change
                    rng.random()  # METER-REPLACE-START-2800: a start reading is always typed; the draw stays, so the other cases are the ones they were
                    typed_final = rng.random() < 0.6
                    lives[life] = {"how": "replaced", "at": t + max(1, int(dt * part)), "start": first, "final": final if typed_final else None, "used": int(at_change)}
            if kind == "last_reset_moved" and j == 0:
                stamp = f"2026-03-{pos + 1:04d}"
            used += grown
            t += dt
            reg = int(base + used)
            r = Report(t, int(used), reg // step * step, life, last_reset=stamp)
            r.shown = r.register
            if kind in ("gap_hour", "gap_week", "restart"):
                pauses.append((reports[-1].ts + 1, t, kind != "restart" and rng.random() < 0.5))
                if kind == "restart":
                    restarts.append(t)
            clean = undisturbed or [r]
            p = clean[-1].register
            if kind in ("zero", "zero_hour"):
                r.shown = 0
            elif kind in ("x1000", "x1000_hour"):
                r.shown = r.register * 1000
            elif kind in ("x0.001", "x0.001_hour"):
                r.shown = r.register // 1000
            elif kind == "drop_small":
                most = min(medium.low - 1, int(p * 0.09))
                r.shown = max(0, p - rng.randint(1, most)) if most >= 1 else p
            elif kind in ("drop_large", "drop_hour"):
                if j == 0:
                    hold = int(p * rng.uniform(0.12, 0.8))
                r.shown = max(0, r.register - (hold or 0))
            elif kind == "negative":
                r.shown = -rng.choice((1, 1000))
            elif kind == "unit_down":
                r.shown = r.register // 1000
            elif kind == "unit_up":
                r.shown = r.register * 1000
            elif kind == "digit_hour":
                if j == 0:
                    place = step * 10 ** rng.randrange(0, 4)
                    digit = p // place % 10
                r.shown = r.register + (digit - r.register // place % 10) * place
            elif kind in ("swapped", "swapped_hour"):
                if j == 0:
                    hold, pace = _register(rng, rng.choice(REGISTER), medium), rng.choice((0.0, 0.3, 1.0, 1.5))
                other += min(grown * pace, max_rate * dt / 3.6)
                r.shown = (hold + int(other)) // step * step
            elif kind in CLOCK:
                if j == 0:
                    clock.append((t, 0, shift if kind == "clock_forward" else -shift))
                clock[-1] = (clock[-1][0], t + every, clock[-1][2])
            elif kind == "raise_hour":
                if j == 0:
                    hold = int(p * rng.uniform(0.2, 1.0)) + 5 * medium.low
                r.shown = r.register + (hold or 0)
            elif kind == "old_value":
                r.shown = clean[max(0, len(clean) - rng.randint(2, 12))].register
            elif kind == "old_value_hour":
                if j == 0:
                    hold = clean[max(0, len(clean) - rng.randint(2, 12))].register
                r.shown = hold
            elif kind == "stuck":
                if j == 0:
                    hold = p
                r.shown = hold
            elif kind == "replaced_old_value":
                old = [x for x in reports if x.right and x.life == life - 1]
                r.shown = old[-1].register if old else r.register
            if kind in ONCE + LONG + FOR_GOOD + ("replaced_old_value",):
                r.right = r.shown == r.register
                if mode and rng.random() < 0.3 and kind != "stuck":
                    r.last_reset = None
            reports.append(r)
            if r.right:
                undisturbed.append(r)
            pos += 1
    if rng.random() < 0.4:  # the program starts again somewhere, between two polls
        restarts = sorted([*restarts, rng.choice(reports[2:]).ts + rng.randrange(0, every)])
    case = Case(index, medium, kinds, use, size, every, step, max_rate, reports, lives, pauses, restarts, clock=clock)
    told, replaced = set(), 0    # what no poll saw in its own time does not count as a reading
    for what, _t, x in schedule(case):
        if what == "replace":
            replaced = x
        elif what == "poll" and x is not None and x.life >= replaced:
            told.add(id(x))
    for r in reports:
        r.seen = id(r) in told
    case.why, case.room = _unknowable(case)
    return case


def _poll(ts: int) -> int:
    """The first poll that can see what happened at `ts`."""
    return -(-ts // POLL) * POLL


def _unknowable(c: Case) -> tuple[str | None, float]:
    """Why the truth of the case cannot be known from its readings, by the physics alone (no rule of the counter is asked), and how much
    could have been used at the very most in the stretches where it is so."""
    whys: list[str] = []
    room = 0.0
    low = c.medium.low
    good: Report | None = None
    since = 0                    # since when the last good value stands
    wrong: list[Report] = []     # after `good`, only the first report of each value
    last: Report | None = None   # whatever was shown last
    lone = False                 # the last good value is one reading far from the one before it, and nothing has borne it out yet

    def reach(value: int, r: Report) -> bool:
        """Could the meter have used as much as `r` shows above `value` since the last good reading?"""
        return 0 < r.shown - value <= c.cap(min(since, good.ts - (900 if since < good.ts else 0)), r.ts + POLL)

    for r in c.reports:
        if not r.seen:
            last = r
            continue
        known = len(whys)
        life = c.lives[r.life]
        if good is not None and r.life != good.life:
            if lone:
                whys.append("one reading alone before the register changed")
            if len(wrong) > 1 and any(0 < b.shown - a.shown <= c.cap(a.ts, b.ts + POLL) for a, b in zip(wrong, wrong[1:])):
                whys.append("a register that changed while wrong values were running")
            if len(whys) > known:
                room, known = room + c.cap(min(since, good.ts), r.ts + POLL), len(whys)
        if good is not None and r.life != good.life and life["how"] == "replaced":
            if life["final"] is not None and wrong:
                whys.append("a meter replaced while a wrong value was open")
            if life["final"] is not None and life["final"] - good.register > c.cap(_poll(good.ts), life["at"]):
                whys.append("a final reading above the limit")
            old = good.ts
            good, since, wrong = Report(life["at"], 0, life["start"], r.life, life["start"]), life["at"], []
            if _poll(life["at"]) < r.ts and last is not None and last.shown is not None:   # the old meter's value is still what a poll sees
                wrong.append(Report(_poll(life["at"]), 0, 0, r.life, last.shown, False))
            if len(whys) > known:
                room, known = room + c.cap(old, r.ts), len(whys)
        last = r
        if not r.right:
            if not wrong or wrong[-1].shown != r.shown:
                wrong.append(r)
            continue
        if good is not None:
            p, noise = good.register, min(low, 0.1 * good.register)
            for i, w in enumerate(wrong):
                before = wrong[i - 1] if i else good
                if w.shown != p and (reach(p, w) if i == 0 else 0 < w.shown - before.shown <= c.cap(before.ts, w.ts + POLL)):
                    whys.append("a wrong value that could have been used")
                if w.last_reset is not None and good.last_reset is not None and w.last_reset != good.last_reset:
                    whys.append("a wrong value with a declared restart")
            if r.life == good.life:
                w = wrong[-1] if wrong else None
                if w is not None and w.shown <= max(0.1 * p, low) and p - w.shown > noise and r.register - w.shown <= c.cap(w.ts, r.ts + POLL):
                    whys.append("a restart and then real use would look the same")
                if good.last_reset is not None and r.last_reset is not None and r.last_reset != good.last_reset and reach(0, r):
                    whys.append("a declared restart that could be real")
            elif life["how"] == "reset":
                then = next((x.register for x in c.reports if x.life == r.life and x.right and x.register != r.register), r.register)
                if r.register >= p > 0:
                    whys.append(HIDDEN)
                elif r.register > max(0.1 * p, low) or 0 < p - r.register <= noise or then >= p - noise:
                    whys.append("a restart seen late: the register is high again")
            if len(whys) > known:
                room += c.cap(min(since, good.ts), r.ts + POLL)
        far = good is not None and (r.life != good.life and life["how"] != "replaced" or not 0 <= r.register - good.register <= c.cap(max(good.ts, r.ts - c.every), r.ts))
        lone = far or (lone and good is not None and r.register == good.register)
        if good is None or r.life != good.life or r.register != good.register:
            since = r.ts
        good, wrong = r, []
    if good is not None and len(wrong) > 1:
        whys.append("wrong to the end")
        room += c.cap(min(since, good.ts), wrong[-1].ts + c.every + POLL)
    return ((HIDDEN if HIDDEN in whys else whys[0]) if whys else None), room


# ---------------------------------------------------------------- the truth

def truths(c: Case) -> list[tuple[int, int]]:
    """[(time, total)] after each undisturbed reading, as somebody who knows which readings are wrong counts them."""
    out: list[tuple[int, int]] = []
    total, prev = 0, None
    for r in c.reports:
        if not r.seen:
            continue
        if prev is not None and r.life != prev.life:
            life = c.lives[r.life]
            if life["how"] == "replaced":
                if life["final"] is not None:
                    total += max(0, life["final"] - prev.register)
                prev = Report(life["at"], 0, life["start"], r.life) if life["start"] is not None else None
                out.append((life["at"], total))
            elif r.right:
                total += r.register
                prev = r
                out.append((r.ts, total))
                continue
            else:
                continue
        if not r.right:
            continue
        if prev is not None:
            total += r.register - prev.register
        prev = r
        out.append((r.ts, total))
    return out


# ---------------------------------------------------------------- the run

@dataclass
class Result:
    case: Case
    counted: int
    truth: int
    late: int            # one reading earlier
    ahead: int           # the most that was counted at one moment above what had been used by then
    events: list[tuple[int, str, Any]]
    pending: bool
    verdict: str = ""    # right | late | marked | hidden | silent | wrong
    error: int = 0       # counted - truth


class Counter:
    """How the store drives the counter (services/energy_store._apply_one), without the database: which polls are handed over, and the state
    between them. `ec` is the module under test."""
    HEARTBEAT, GAP = 900, 60

    def __init__(self, ec: Any, profile: Any, max_rate: float):
        self.ec, self.profile, self.max_rate = ec, profile, max_rate
        self.state = ec.CounterState()
        self.stored: tuple[int, int] | None = None
        self.unavailable = False
        self.total = 0
        self.events: list[tuple[int, str, Any]] = []
        self.spans: list[Any] = []
        self.odd: list[str] = []

    def held(self) -> bool:
        return self.state.held_ts is not None

    def poll(self, ts: int, value: int | None, last_reset: str | None) -> None:
        if value is None:
            self.unavailable = True
            return
        after, self.unavailable = self.unavailable, False
        s = self.stored
        due = (self.state.last_ts is None or s is None or (value != s[1] and ts - s[0] >= self.GAP) or ts - s[0] >= self.HEARTBEAT
               or (last_reset is not None and last_reset != self.state.last_reset) or (after and ts - s[0] >= self.GAP))
        if not due:
            return
        out = self.ec.process(self.state, ts, value, self.max_rate, last_reset, self.profile)
        self.state, self.stored = out.state, (ts, value)
        self.take(out.spans, ts)
        self.events += [(ts, k, d) for _t, k, d in out.events]

    def take(self, spans: list[Any], ts: int) -> None:
        for s in spans:
            if s.t1 <= s.t0 or s.t1 > ts:
                self.odd.append(f"span {s.t0}..{s.t1} at {ts}")
            self.total += s.wh
        self.spans += spans

    def restart(self) -> None:
        def tuples(x: Any) -> Any:  # the state has tuples, a file has lists
            return tuple(tuples(y) for y in x) if isinstance(x, list) else x

        self.state = type(self.state)(**{k: tuples(v) for k, v in json.loads(json.dumps(dataclasses.asdict(self.state))).items()})

    def replace(self, at: int, start: int | None, final: int | None) -> None:
        """services/energy_store.start_epoch."""
        st = self.state
        if final is not None and st.last_ts is not None and st.held_ts is None and at > st.last_ts and 0 <= final - st.last_value_wh <= self.ec.cap_wh(self.max_rate, st.last_ts, at, self.profile):
            self.total += final - st.last_value_wh
        elif final is not None:
            self.events.append((at, "final_refused", final))
        self.state = self.ec.CounterState(at if start is not None else None, start)
        self.stored = (at, start) if start is not None else None
        self.events.append((at, "replaced", None))


def schedule(case: Case) -> list[tuple[str, int, Any]]:
    """What happens to the counter, in order: ("poll", ts, report | None), ("replace", ts, life), ("restart", ts, None)."""
    out: list[tuple[str, int, Any]] = []
    reports, i, shown = case.reports, 0, None
    changes = sorted((v["at"], k) for k, v in case.lives.items() if v["how"] == "replaced")
    restarts, pauses = list(case.restarts), list(case.pauses)
    t = _poll(reports[0].ts)
    end = reports[-1].ts // POLL * POLL + POLL + case.every
    end -= end % POLL
    while t <= end:
        if pauses and t >= pauses[0][0]:
            if t < pauses[0][1]:
                if pauses[0][2]:
                    out.append(("poll", t, None))
                t = _poll(pauses[0][1])
            pauses.pop(0)
            continue
        while changes and changes[0][0] <= t:
            at, life = changes.pop(0)
            out.append(("replace", at, life))
        while i < len(reports) and reports[i].ts <= t:
            shown = reports[i]
            i += 1
        if restarts and t >= restarts[0]:
            restarts.pop(0)
            out.append(("restart", t, None))
        out.append(("poll", t + next((x for a, b, x in case.clock if a <= t < b), 0), shown))
        t += POLL
    return out


def run(case: Case, make_counter: Callable[[Case], Any]) -> Result:
    c = make_counter(case)
    first = case.reports[0].used
    ahead, known = 0, 0          # `known`: really used by the last thing the counter could have been told
    for what, t, x in schedule(case):
        if what == "restart":
            c.restart()
            continue
        if what == "replace":
            life = case.lives[x]
            c.replace(t, life["start"], life["final"])
            known = max(known, life["used"])
        elif x is None:
            c.poll(t, None, None)
        else:
            c.poll(t, x.shown, x.last_reset)
            known = max(known, x.used)
            ahead = max(ahead, c.total - (known - first) - case.step * (x.life + 1) - 2)
    line = truths(case)
    truth = line[-1][1]
    late = next((v for _t, v in reversed(line) if v != truth), truth)
    res = Result(case, c.total, truth, late, ahead, c.events, c.held())
    res.error = c.total - truth
    said = [k for _t, k, _d in c.events if k != "replaced"]
    if c.total == truth and ahead <= 0:
        res.verdict = "right"
    elif c.total == late and ahead <= 0:
        res.verdict = "late"
    elif case.why == HIDDEN:
        res.verdict = "hidden"
    elif case.why is not None and c.total in (truth, late) and ahead <= case.room:
        res.verdict = "right" if c.total == truth else "late"
    elif case.why is not None:
        res.verdict = "wrong" if max(res.error, ahead) > case.room else "marked" if said or c.held() else "silent"
    else:
        res.verdict = "wrong"
    if c.odd:  # a span that ends in the future, or has no length
        res.verdict = "wrong"
    return res
