"""BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: the steps of a bill's meters that were not an ordinary reading: a jump, counted or not, a
counter that restarted, a reading that is still held and was not counted, what is missing if a counter began again, and what false numbers added
before the counter was back at its level. Every meter of the formula, a meter that is taken off too.

What such a step is, is decided where the readings are counted (services/energy_counter.py); here it is only told, with its day and amount.
A restart that the source of the meter announces, and a meter that was replaced, are ordinary.

A counter that is back at its level after false numbers takes into account whatever was counted between the two, a jump too. So of a jump there no more
can be taken off than they added beyond what the counter measured, and nothing at all when they added nothing: `offset`. What an earlier bill took off
beyond that, before the counter was back, is missing here: `taken_twice` (METER-LEVEL-MEMORY-2800).

Most jumps are real: a load above the limit of the meter. So a jump waits for a person only when it rose faster than the meter ordinarily does
(services/meter_pace.py) and such jumps are together above PART of the rest of the bill. The others are told, and stop nothing. The last two
kinds are judged like jumps, by their whole amount (METER-LEVEL-MEMORY-2800). A restart, and a held reading that is lower than the one before it,
have no pace to judge by, and always wait. So do lower numbers that were taken for old ones and not counted, `old_numbers`, where 2.81 said that the counter fell; where
it said how much was counted twice, that amount is what the bill is judged by (METER-REPLAY-2820). And false numbers that went on after the bill, when more than LEAST of what they added is in it: said is that part, and when it is less
the whole of it is what the bill is judged by. Whatever waited in 2.81 waits (tests/test_stops_as_2810_2820.py).
A meter that showed false numbers, or may have begun again, is judged for itself too: when what it may have counted wrong is more than PART of its own use, and
more than LEAST, it waits however small it is in the bill, its jumps with it (METER-REPLAY-2820). A meter that only jumped is judged by the whole bill alone:
most jumps are real.

A rise below the limit of the meter is no such step. When the counter also fell shortly before or after the bill it is told all the same, `climbed`, and stops
nothing: it may be real (WATER-CLIMB-WARN-2810, services/meter_climb.py).

A jump after days in which the number of the meter did not move (services/meter_gaps.py) is a line of its own, which says how many days these were and what
the meter ordinarily uses in them. When the jump is no more than that, it is their use, and nothing is proposed to be taken off. It waits for a person like
any other, and can be taken off like any other (METER-CATCH-UP-HOLD-2820). When these days began before the account did, a part of it is not of this customer.

A meter that the formula takes off and that did not report until the end of the bill is told too, and always waits: what it measured after its last report is
not taken off, so the bill may be too high. How much nobody knows, and nothing is guessed (BILL-SUBTRACTED-SILENT-2820).
A meter that goes on sending the number it had is not silent, and is not told here: only the bill in which that number moves says so.

A step in the quarter hour where a bill stopped and the next one goes on is asked in both, as in 2.81: better twice than a bill that nobody looked at.

The steps are known from the readings themselves, which are kept for a while. Days whose readings were deleted already cannot be checked:
`unchecked_until` says so instead of silence."""
from __future__ import annotations

import datetime as dt
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field, replace
from decimal import Decimal, InvalidOperation
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

from . import energy_calibration as cal
from .energy_billing_provider import MeterEvent, Stood
from .energy_consumption import QUARTER_S, data_until, doubts_that_matter, iso, late_openings, measured_before, quarter

if TYPE_CHECKING:
    from .bill_ledger import BillKind

# the stores keep integers: Wh of electricity, millilitres of water; a bill says kWh with 2 places and m3 with 3
UNITS = {"kwh": (1000, Decimal("0.01")), "m3": (1_000_000, Decimal("0.001"))}
PART = Decimal("0.01")
LEAST = {"kwh": Decimal(1000), "m3": Decimal(100_000)}  # of one meter: up to 1 kWh or 100 litres stops nothing, also when it used next to nothing
DOUBTFUL = Decimal("0.1")
QUARTER = dt.timedelta(seconds=QUARTER_S)
LOW_LIMIT = "low_limit"
SILENT = "subtracted_silent"
OPENING = "subtracted_opening"  # and one whose first reading is after the beginning of the bill
OLD_NUMBERS = "old_numbers"  # nothing of them was counted, and the bill is probably right
FALSE = ("overcounted", "maybe_reset")  # the meter showed numbers that it did not measure: it is judged for itself
COUNTED_WRONG = ("jump", *FALSE)


@dataclass(frozen=True)
class Jump:
    """The jumps of one line: where each was counted, so that a false one can be taken off (services/bill_removed.py)."""
    at: str  # of the first
    steps: tuple[str, ...]  # the time of each
    parts: tuple[tuple[dt.datetime, dt.datetime, int], ...]  # from, to, how much; each is counted evenly over its time
    scale: tuple[str, ...] = ()  # of each part, what the counter stood for (energy_calibration.scale); empty: this source has no scale
    most: int | None = None  # how much of it can be taken off, when that is less than all

    @property
    def counted(self) -> int:
        return sum(wh for _a, _b, wh in self.parts)

    def of(self, back: Any) -> int:
        """How much of it was counted while the numbers were false, until the counter was `back`."""
        return sum(wh for a, _b, wh in self.parts if back.has(a))

    def inside(self, start: dt.datetime, end: dt.datetime) -> Decimal:
        """How much of it a bill of [start, end) has: what was counted then, and a quarter of an hour that is cut is split by time, as the
        energy itself is (energy_consumption.between)."""
        if end <= start:
            return Decimal(0)
        first, last = quarter(start), quarter(end)
        return self._over(first, last) + self._of_a_quarter(last, end) - self._of_a_quarter(first, start)

    def goes_on(self, at: dt.datetime) -> bool:
        """Whether some of it belongs to the bill that begins at `at`."""
        return self.inside(at, max(at, *(b for _a, b, _wh in self.parts)) + QUARTER) > 0

    def _of_a_quarter(self, first: dt.datetime, until: dt.datetime) -> Decimal:
        return self._over(first, first + QUARTER) * Decimal((until - first).total_seconds()) / QUARTER_S if until > first else Decimal(0)

    def _over(self, start: dt.datetime, end: dt.datetime) -> Decimal:
        both = [(wh, (min(b, end) - max(a, start)).total_seconds(), (b - a).total_seconds()) for a, b, wh in self.parts]
        return sum((Decimal(wh) * Decimal(now) / Decimal(whole) for wh, now, whole in both if now > 0), Decimal(0))


@dataclass(frozen=True)
class Readings:
    odd: list[dict[str, Any]] = field(default_factory=list)  # wait for a person, one line per meter, kind and day
    small: list[dict[str, Any]] = field(default_factory=list)  # only told, one line per meter and kind
    unchecked_until: str | None = None  # the last day of the bill whose readings are not kept any more
    removed: list[dict[str, Any]] = field(default_factory=list)  # false jumps that were taken off, by hand here or in the bill before
    jumps: dict[tuple[str, str], Jump] = field(default_factory=dict)  # by meter and time: the lines of `odd` that can be taken off
    doubtful: bool = False  # WATER-CLIMB-WARN-2810: the climbs that a fall makes doubtful are more than a tenth of the bill


def at_of(value: str) -> dt.datetime:
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))


def scales(segs: Sequence[cal.Segment] | None, parts: Iterable[tuple[dt.datetime, dt.datetime, int]]) -> tuple[str, ...]:
    return () if segs is None else tuple(cal.scale(segs, int(a.timestamp()), int(b.timestamp())) for a, b, _wh in parts)


def returns(provider: Any, meter_id: str, since: dt.datetime) -> list[Any]:
    """When the counter was back at its level after false numbers (energy_provider.Back)."""
    found = getattr(provider, "returns", None)
    return found(meter_id, since) if found is not None else []


def among(back: Any, amount: int, parts: Sequence[tuple[dt.datetime, dt.datetime, int]], known: Iterable[Sequence[Any]] = ()) -> tuple[int, int]:
    """(how much of `amount`, that was taken off a line of jumps, was taken off those that happened while the numbers were false; how large these are). The
    jumps of one day are one line, so some of them may have happened before. `known`: what was decided already, a counter that was back each (when, the two
    numbers), and stays when the readings are gone."""
    rest, whole = amount, sum(wh for _a, _b, wh in parts)
    for at, kept, wh in known:
        if at == iso(back.at):
            return kept, wh
        rest, whole = rest - kept, whole - wh
    inside = sum(wh for a, _b, wh in parts if back.has(a))
    return (cal.round_int(Decimal(rest) * inside / whole), inside) if inside and whole > 0 else (0, 0)


def taken_off(kind: BillKind, back: Any, off: Iterable[Mapping[str, Any]]) -> list[Decimal]:
    """The same of the removals of a bill as it says them, each the part that this bill has."""
    whole = UNITS[kind.quantity][0]
    found = ((Decimal(r[kind.quantity]) * whole, int(r["amount"]), among(back, int(r["amount"]), [(at_of(a), at_of(b), int(wh)) for a, b, wh in r["parts"]], r.get("back") or ())[0])
             for r in off)
    return [here * inside / amount for here, amount, inside in found if inside]


@dataclass(frozen=True)
class Elsewhere:
    """What the other bills took off a meter among the false numbers before it was back."""
    issued: Sequence[Decimal] = ()
    drafts: Sequence[Decimal] = ()  # LATE-BILL-WORDS-2810: of drafts, which are computed again before they are issued


def left(kind: BillKind, back: Any, off: Iterable[Mapping[str, Any]], elsewhere: Elsewhere = Elsewhere()) -> int:
    """What the false numbers before `back` added too much and nobody took off: `off`, the removals of this bill, `elsewhere`, those of the other bills. Below
    zero: that much was taken off although the counter took it into account itself. A bill rounds each of them, and that is not a difference.
    A draft takes off no more than was too much once it is computed again (bill_removed.settled), so nothing is ever missing because of one."""
    whole, places = UNITS[kind.quantity]

    def rest(n: Decimal, gone: Sequence[Decimal], rounded: int) -> Decimal:
        n -= sum(gone, Decimal(0))
        return n if abs(n) > rounded * places * whole / 2 else Decimal(0)

    gone = [*taken_off(kind, back, off), *elsewhere.issued]
    n = rest(Decimal(back.over), gone, len(gone))
    return int(max(Decimal(0), rest(n, elsewhere.drafts, len(gone) + len(elsewhere.drafts))) if n > 0 and elsewhere.drafts else n)


def _deleted_until(provider: Any, meter_id: str, start: dt.datetime, end: dt.datetime) -> dt.datetime | None:
    """Until when the readings of [start, end) are gone although the meter was measured then; None: they are all there."""
    kept_from = getattr(provider, "kept_from", None)
    if kept_from is None:
        return None
    first = min(kept_from(meter_id) or end, end)
    return first if first > start and measured_before(provider, meter_id, start, first) else None


def _silent_since(provider: Any, m: Mapping[str, Any], end: dt.datetime) -> tuple[dt.datetime | None] | None:
    """Since when a meter of the bill has not reported (None inside: it never did), as its note says; None: it reported until the end, or does by now."""
    if m.get("reported_to_end") is not False:
        return None
    known = data_until(provider, m["meter_id"]) or provider.last_report_at(m["meter_id"])
    return None if known is not None and known >= end else (known,)


def _number(value: Any, default: str) -> Decimal:
    try:
        n = abs(Decimal(str(value)))
    except InvalidOperation:
        return Decimal(default)
    return n if n.is_finite() else Decimal(default)


@dataclass
class _Line:
    """The steps of one kind on one meter (and one day): said once."""
    meter: dict[str, str]
    kind: str
    first: dt.datetime
    last: dt.datetime
    amount: int | None
    count: int = 1
    pace: int | None = None
    steps: list[dt.datetime] = field(default_factory=list)
    parts: list[tuple[dt.datetime, dt.datetime, int]] = field(default_factory=list)
    stood: Stood | None = None
    before: tuple[dt.datetime, bool] | None = None  # the days of `stood` until then are not of this account; whether another customer had the place

    def add(self, at: dt.datetime, amount: int | None) -> None:
        self.last, self.count = at, self.count + 1
        self.amount = None if self.amount is None or amount is None else self.amount + amount


class _As2810:
    """A provider in which the steps of these meters are those that 2.81.0 made of their readings (METER-REPLAY-2820)."""

    def __init__(self, provider: Any, meters: Mapping[str, Any]) -> None:
        self.provider, self.meters = provider, meters
        self.climbs = None if getattr(provider, "climbs", None) is None else lambda meter_id, a, b: self._of(meter_id).climbs(meter_id, a, b)
        self.steps = lambda meter_id, a, b: self._of(meter_id).steps(meter_id, a, b)
        self.returns = lambda meter_id, since: self._of(meter_id).returns(meter_id, since)

    def __getattr__(self, name: str) -> Any:
        return getattr(self.provider, name)

    def _of(self, meter_id: str) -> Any:
        return self.meters.get(meter_id) or self.provider


def read(kind: BillKind, provider: Any, snapshot: Mapping[str, Any], also: Mapping[str, list[dict[str, Any]]] | None = None,
         elsewhere: Callable[..., Elsewhere] = lambda _meter_id, _back, _since, _steps=(): Elsewhere(), first: Callable[[], bool | None] = lambda: None, hold_catch_up: bool = False,
         enough: Callable[[Readings], bool] | None = None) -> Readings | None:
    """What is odd about the readings of a bill (`_read`). METER-REPLAY-2820: whatever 2.81.0 says of the same readings stops the bill too. When numbers of a
    meter were taken for old ones, 2.81.0 is asked, with all its rules; what it waits for is asked here as well, in the words of old or wrong numbers, unless
    this version asks about that meter already. A limit that is too low stays that question, with the higher pace: a person may have answered it in a bill
    before (before_issue), and that is no answer to anything else. `first` and `hold_catch_up` are of both: what the site chose about a meter that caught up
    holds for what 2.81.0 asks too, but only of what this version calls that: a jump that only the rules of 2.81.0 see waits.
    `enough`: None, without asking 2.81.0, when it says so of what this version reads by itself."""
    now, then_of, period = _read(kind, provider, snapshot, also, elsewhere, first, hold_catch_up), getattr(provider, "as_2810", None), snapshot.get("period")
    if enough is not None and enough(now):
        return None
    if then_of is None or not period:
        return now
    start, end = at_of(period["start_utc"]), at_of(period["end_utc"])
    meters = {m["meter_id"]: m for m in snapshot.get("meters") or ()}
    olds = {mid: then for mid, m in meters.items() if (then := then_of(mid, min(start, at_of(m["start"]["at"])), end + QUARTER)) is not None}
    if not olds:
        return now
    then = _read(kind, _As2810(provider, olds), snapshot, also, elsewhere, first, hold_catch_up, then={(r["meter"]["id"], r["at"]) for r in now.small if "stood" in r})
    low = {r["meter"]["id"]: r for r in now.odd if r["kind"] == LOW_LIMIT}
    asked = [r for r in now.odd if r["kind"] != LOW_LIMIT]
    here = {r["meter"]["id"] for r in asked}
    lines: dict[str, dict[str, Any]] = {}
    for r in then.odd:
        mid = r["meter"]["id"]
        if r["kind"] == LOW_LIMIT:
            low[mid] = max(low.get(mid, r), r, key=lambda x: x["pace"])
        elif mid not in here:
            lines.setdefault(mid, {**{k: v for k, v in r.items() if k != "stood"}, "kind": OLD_NUMBERS, "last_day": r["day"], "amount": None, "count": 1, "pace": None, "take_off": None, "partly": False})
    if here or lines.keys() & olds.keys():
        lines = {mid: r for mid, r in lines.items() if mid in olds}  # of the other meters both say the same, and they were only judged together
    said = {(mid, OLD_NUMBERS) for mid in lines} | {(mid, LOW_LIMIT) for mid in low}
    return replace(now, odd=sorted([*asked, *low.values(), *lines.values()], key=lambda r: (r["at"], r["meter"]["id"], r["kind"])),
                   small=[r for r in now.small if (r["meter"]["id"], r["kind"]) not in said], doubtful=now.doubtful or then.doubtful)


def _read(kind: BillKind, provider: Any, snapshot: Mapping[str, Any], also: Mapping[str, list[dict[str, Any]]] | None, elsewhere: Callable[..., Elsewhere],
          first: Callable[[], bool | None], hold_catch_up: bool, then: set[tuple[str, str]] | None = None) -> Readings:
    """Oldest first; `amount` in the unit of the bill (kWh, m3), None when the reading was lower than the one before it. `also`: by meter, what the next
    computation takes off and this one did not yet (bill_removed.pending). `elsewhere`: what other bills took off (bill_removed.elsewhere). `first`: whether this
    is the first bill of the account (bill_removed.first). `hold_catch_up`: a jump that is the use of days in which the number did not move holds the bill as any
    other; otherwise it is only told, unless a jump stands beside it that is small by itself and not with it (bill_catch_up.choice). `then`: only by the
    rules of 2.81.0, without those that METER-REPLAY-2820 added; the jumps (meter, when) that this version tells as such use."""
    steps, segments, period = getattr(provider, "steps", None), getattr(provider, "segments", None), snapshot.get("period")
    if steps is None or not period:
        return Readings()
    climbs = getattr(provider, "climbs", None)
    whole, places = UNITS[kind.quantity]
    start, end, tz = at_of(period["start_utc"]), at_of(period["end_utc"]), ZoneInfo(period["timezone"])
    waits: dict[tuple[Any, ...], _Line] = {}
    jumps: dict[tuple[str, str, dt.date, bool], _Line] = {}
    small: dict[tuple[Any, ...], _Line] = {}
    completions: dict[tuple[str, str, dt.date, bool], _Line] = {}  # real use, that holds no bill alone
    gone: list[dt.datetime | None] = []
    removed: list[dict[str, Any]] = []
    later: dict[str, list[tuple[Any, int]]] = {}  # by meter: when the counter was back, and what is still too much then
    apart: dict[str, Callable[[Any, Sequence[str]], int]] = {}  # by meter: the same without what other bills took off these steps
    minus = {m["meter_id"] for m in snapshot.get("meters") or () if str(m.get("coefficient", "1")).startswith("-")}
    opened = late_openings(provider, start, ((m["meter_id"], m["meter_id"] in minus, at_of(m["start"]["at"]), m["start"].get(f"reading_{kind.quantity}"), m["start"]["kind"])
                                             for m in snapshot.get("meters") or ())) if minus else {}
    completed = beyond = counted = climbed = Decimal(0)
    alone: set[str] = set()  # the meters with false numbers that may have counted more than a hundredth of their own use wrong, however small they are in the bill

    def put(into: dict[Any, _Line], key: Any, meter: dict[str, str], step: Any, amount: int | None) -> _Line:
        if key in into:
            into[key].add(step.at, amount)
        else:
            into[key] = _Line(meter, step.kind, step.at, step.at, amount, stood=step.stood)
        into[key].steps.append(step.at)
        into[key].parts += step.parts
        return into[key]

    for m in {m["meter_id"]: m for m in snapshot.get("meters") or ()}.values():
        carried = m["start"]["kind"] == "carried"  # the bill also counts from where the one before it stopped
        since = min(start, at_of(m["start"]["at"])) if carried else start
        gone.append(_deleted_until(provider, m["meter_id"], since, end))
        meter, share = {"id": m["meter_id"], "name": m["name"]}, _number(m.get("coefficient", "1"), "1")
        off = [*(m.get("removed") or ()), *(also or {}).get(m["meter_id"], ())]
        removed += [{"meter": meter, "at": r["at"], "day": at_of(r["at"]).astimezone(tz).date().isoformat(), "amount": r[kind.quantity], "jump": r["jump"],
                     "bill": r["bill"], "decided": None} for r in off]
        settled = {step for r in off for step in r["steps"]}
        stop = quarter(end + QUARTER - dt.timedelta(seconds=1))  # a quarter that is cut is on two bills, with its steps
        # for 2.81.0 the counter was back at a time where this version found a jump, and that jump is what was taken off: it had nothing to take off there
        back = later[m["meter_id"]] = [(b, b.over if then is not None and iso(b.at) in settled else left(kind, b, off, elsewhere(m["meter_id"], b, since)))
                                       for b in returns(provider, m["meter_id"], since)]
        apart[m["meter_id"]] = lambda b, these, mid=m["meter_id"], off=off, since=since: left(kind, b, off, elsewhere(mid, b, since, these))
        mine = steps(m["meter_id"], quarter(since), stop)
        told = doubts_that_matter(mine, _number(m.get(f"consumption_{kind.quantity}"), "0") * whole)
        doubt = false = Decimal(0)
        shown = False
        parts = {s.at: s.detail_wh or 0 for s in mine if s.kind == "false_part"}
        olds = {s.at: s.detail_wh for s in mine if s.kind == OLD_NUMBERS}
        whole_too = {s.at for s in mine if s.kind == "overcounted"}
        mine = [replace(s, kind="overcounted") if s.kind == "false_part" else s for s in mine if s.kind != "false_part" or s.at not in whole_too]
        for s in [*mine, *(MeterEvent(b.at, "taken_twice", -n) for b, n in back if n < 0 and b.at < stop)]:
            amount: int | None = None  # what is said, when that is not what the bill is judged by
            if s.kind == "overcounted":
                if s.at >= stop:  # back after the end: said is what is in this bill, less what it took off itself
                    amount = max(0, parts.get(s.at, 0) - int(sum(sum(taken_off(kind, b, off)) for b, _n in back if b.at == s.at)))
                s = replace(s, detail_wh=max(0, next((n for b, n in back if b.at == s.at), s.detail_wh), amount or 0))
            if s.kind == OLD_NUMBERS and any(x.at == s.at for x in told):
                continue
            if s.kind == "maybe_fell":  # METER-REPLAY-2820: the same words as of a restart when it matters, and as of old numbers otherwise
                if s not in told:
                    continue
                s = replace(s, kind="maybe_reset")
                if olds.get(s.at, 0) is None:
                    put(waits, (m["meter_id"], s.kind, s.at.astimezone(tz).date(), "fell"), meter, s, s.detail_wh)
                    continue
            if (iso(s.at) in settled and (then is None or s.kind in ("jump", "uncounted"))) or (s.kind == "overcounted" and not s.detail_wh):
                continue
            if s.kind == "jump" and s.parts and not Jump("", (), s.parts).inside(since, at_of(m["end"]["at"])):
                continue  # SILENT-METER-QUARTER-2810: this bill stopped before it and has nothing of it, so the next one, which has it, asks. A held reading is in no bill
            day = (m["meter_id"], s.kind, s.at.astimezone(tz).date())
            if s.kind in ("reset", "level_down") or s.detail_wh is None:
                put(waits, (*day, s.detail_wh is None), meter, s, s.detail_wh)
                continue
            if amount is not None and then is None and abs(share) * amount > LEAST[kind.quantity]:
                put(waits, (*day, "part"), meter, s, amount)  # false numbers that went on after this bill: asked, as a fall is
                continue
            fast = s.detail_wh if s.beyond_wh is None else s.beyond_wh  # a pace that is not known is not an ordinary one
            if fast:
                had = first() if s.stood is not None and s.stood.start < since else None
                just_told = not hold_catch_up and s.stood is not None and s.stood.fits and had is None and (then is None or (m["meter_id"], iso(s.at)) in then)
                known = 0 if s.kind == OLD_NUMBERS else fast if amount is None else amount
                key = (*day, s.stood is not None) if known else (m["meter_id"], OLD_NUMBERS, day[2], False)
                line = put(completions if just_told else jumps, key, meter, s if known else replace(s, kind=OLD_NUMBERS), known or None)
                line.before = None if had is None else (since, had)
                if just_told:
                    completed += share * fast
                else:
                    beyond += share * fast  # also what is after the end of the bill: whatever waited in 2.81 waits
                    if s.kind in ("jump", "overcounted"):
                        # the bill is the one of this version: of a meter that is subtracted, 2.81.0 also took off what it counted too much
                        counted += share * fast * (2 if then is not None and m["meter_id"] in minus else 1)
                        false += abs(share) * known
                    doubt += abs(share) * known if s.kind in COUNTED_WRONG else 0
                    shown = shown or s.kind in FALSE
            elif s.over_limit is not None:
                line = put(waits, (m["meter_id"], LOW_LIMIT, dt.date.min), meter, s, s.detail_wh)
                line.kind, line.pace = LOW_LIMIT, max(line.pace or 0, s.over_limit)
            else:
                put(small, day[:2], meter, s, None if s.kind == OLD_NUMBERS else s.detail_wh)
        own = abs(share * _number(m.get(f"consumption_{kind.quantity}"), "0")) * whole
        if shown and then is None and doubt > max(LEAST[kind.quantity], PART * max(Decimal(0), own - false)):
            alone.add(m["meter_id"])
        for s in climbs(m["meter_id"], since, min(end, at_of(m["end"]["at"]))) if climbs is not None else ():  # WATER-CLIMB-WARN-2810: told, and it stops nothing
            old = s.kind == "old_climb"  # nothing of it was counted, and an automatic bill waits all the same, as in 2.81
            put(small, (m["meter_id"], OLD_NUMBERS if old else s.kind), meter, replace(s, kind=OLD_NUMBERS) if old else s, None if old else s.detail_wh)
            climbed += share * s.detail_wh
        held = any(key[:2] == (m["meter_id"], "held") for key in waits)  # that line waits as well, and says what the meter sent
        since_when = _silent_since(provider, m, end) if m["meter_id"] in minus and not held else None
        if since_when is not None:
            at = since_when[0] or start
            waits[(m["meter_id"], SILENT)] = _Line(meter, SILENT, at, at, None, count=int(since_when[0] is not None))
        if m["meter_id"] in opened:
            at = opened[m["meter_id"]]
            waits[(m["meter_id"], OPENING)] = _Line(meter, OPENING, at, at, None)
    billed = _number((snapshot.get("totals") or {}).get(kind.quantity), "0") * whole
    rest = max(Decimal(0), billed - counted)
    ordinary_use = max(Decimal(0), rest - completed)
    if jumps and beyond <= PART * rest and beyond + completed > PART * ordinary_use:  # a small jump beside a completion: judged together, and a person looks, as in 2.81
        jumps, completions, beyond, rest = {**jumps, **completions}, {}, beyond + completed, ordinary_use
    small.update(completions)
    all_wait = beyond > PART * rest
    for (meter_id, name, *when), line in jumps.items():
        if all_wait or (meter_id in alone and name in COUNTED_WRONG):
            waits[(meter_id, name, *when)] = line
        else:
            have = small.get((meter_id, name))
            if line.stood is not None:
                small[(meter_id, name, line.first)] = line
            elif have is None:
                small[(meter_id, name)] = line
            else:
                have.first, have.last = min(have.first, line.first), max(have.last, line.last)
                have.count = have.count + line.count
                have.amount = None if have.amount is None and line.amount is None else (have.amount or 0) + (line.amount or 0)

    def said(line: _Line) -> dict[str, Any]:
        amount = None if line.amount is None else str((Decimal(line.amount) / whole).quantize(places))
        return {"meter": line.meter, "kind": line.kind, "at": iso(line.first),
                "day": line.first.astimezone(tz).date().isoformat(), "last_day": line.last.astimezone(tz).date().isoformat(),
                "amount": amount, "count": line.count, "pace": line.pace, "take_off": None, "partly": False, "subtracted": line.meter["id"] in minus,
                **({"stood": stood(line, line.stood)} if line.stood is not None else {})}

    def text(n: int | Decimal) -> str:
        return str((Decimal(n) / whole).quantize(places))

    def of_days(a: dt.datetime, b: dt.datetime) -> dict[str, Any]:
        return {"first_day": a.astimezone(tz).date().isoformat(), "last_day": (b - dt.timedelta(seconds=1)).astimezone(tz).date().isoformat(), "days": round((b - a).total_seconds() / 86400)}

    def stood(line: _Line, x: Stood) -> dict[str, Any]:
        found = {**of_days(x.start, x.end), "usual": None if x.usual_wh is None else text(x.usual_wh), "fits": x.fits, "can_take_off": False, "before": None}
        if line.before is not None:
            until, had = line.before
            share = Decimal(line.amount or 0) * Decimal((min(until, x.end) - x.start).total_seconds()) / Decimal((x.end - x.start).total_seconds())
            found["before"] = {**of_days(x.start, min(until, x.end)), "amount": text(share), "customer": had}
        return found

    def span(meter_id: str) -> tuple[dict[str, Any], dt.datetime, dt.datetime]:
        m = next(m for m in snapshot["meters"] if m["meter_id"] == meter_id)
        return m, at_of(m["start"]["at"]) if m["start"]["kind"] == "carried" else start, at_of(m["end"]["at"])

    def ordinary(meter_id: str) -> Decimal:
        """What the meter used in a second of this bill, its unusual jumps left out."""
        m, a, b = span(meter_id)
        parts = [p for line in jumps.values() if line.meter["id"] == meter_id for p in line.parts]
        used = _number(m.get(f"consumption_{kind.quantity}"), "0") * whole - Jump("", (), tuple(parts)).inside(a, b)
        seconds = (b - a).total_seconds() - sum(max(0.0, (min(q, b) - max(p, a)).total_seconds()) for p, q, _wh in parts)
        return max(Decimal(0), used / Decimal(seconds)) if seconds > 0 else Decimal(0)

    # METER-REPLACE-REFUSED-READING-2810: approved by whoever replaced the meter, so it is only told, before the others
    finals = getattr(provider, "finals_not_counted", None)
    left_out = [_Line({"id": m["meter_id"], "name": m["name"]}, f.kind, f.at, f.at, f.wh) for m in {m["meter_id"]: m for m in snapshot.get("meters") or ()}.values()
                for f in (finals(m["meter_id"], at_of(m["start"]["at"]), at_of(m["end"]["at"])) if finals is not None else ())]
    until = max((g for g in gone if g is not None), default=None)
    order = lambda r: (r["at"], r["meter"]["id"], r["kind"])  # noqa: E731
    odd: list[dict[str, Any]] = []
    can: dict[tuple[str, str], Jump] = {}

    def whole_jump(line: _Line, row: dict[str, Any]) -> tuple[Jump, int]:
        jump = Jump(row["at"], tuple(iso(x) for x in line.steps), tuple(line.parts), scales(segments(line.meter["id"]) if segments else None, line.parts))
        # `most` is of the whole jump. Another bill that took off its own part of this jump took off the same, and leaves no less of it here
        return jump, jump.counted - sum(max(0, jump.of(b) - max(0, apart[line.meter["id"]](b, jump.steps))) for b, _n in later[line.meter["id"]])

    told_only: list[dict[str, Any]] = []
    for line in small.values():
        row = said(line)
        told_only.append(row)
        if line.kind == "jump" and line.parts and line.stood is not None:  # METER-CATCH-UP-HOLD-2820: it holds nothing, and whoever checked can take it off all the same
            jump, most = whole_jump(line, row)
            if (Decimal(most) / whole).quantize(places):
                can[(line.meter["id"], row["at"])] = jump if most == jump.counted else replace(jump, most=most)
                row["stood"]["can_take_off"] = True
    for line in waits.values():
        row = said(line)
        odd.append(row)
        if line.kind == "jump" and line.parts:
            jump, most = whole_jump(line, row)
            if not (Decimal(most) / whole).quantize(places):
                row["kind"] = "offset"
                row.pop("stood", None)
                continue
            jump = can[(line.meter["id"], row["at"])] = jump if most == jump.counted else replace(jump, most=most)
            _m, a, b = span(line.meter["id"])
            row["partly"] = jump.inside(a, b) < jump.counted
            if line.stood is not None:
                row["stood"]["can_take_off"] = True
                if line.stood.fits:
                    continue
            rate = ordinary(line.meter["id"])
            false = sum((max(Decimal(0), wh - rate * Decimal((q - p).total_seconds())) for p, q, wh in jump.parts), Decimal(0))
            row["take_off"] = next((str(x) for x in ((n / whole).quantize(places) for n in (min(false, Decimal(most)), Decimal(most))) if x), None)
    return Readings(sorted(odd, key=order), sorted(map(said, left_out), key=order) + sorted(told_only, key=order),
                    (until - dt.timedelta(seconds=1)).astimezone(tz).date().isoformat() if until is not None else None, removed, can, climbed > DOUBTFUL * billed)
