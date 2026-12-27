"""CR-023 P2 section 8 / owner decisions D7 and round 2 (Q5 = b, Q6 = a): what a meter consumed in a bill window.

Only measured energy is billed. The readings store allocates the energy between two readings BY TIME and answers
`consumption(meter, start, end)` (additive; only covered time counts). A meter that has not reported up to the end of the
window is billed up to its last report, or up to the beginning of that quarter hour when a next bill goes on from there
(SILENT-METER-QUARTER-2810); the next bill of the account starts exactly where this one stopped ("carried"), so energy reported
late is billed once - in the next bill - never lost and never twice. Decimal Wh; nothing is estimated."""
from __future__ import annotations

import dataclasses
import datetime as dt
from collections.abc import Iterable
from dataclasses import dataclass, field
from decimal import Decimal
from typing import TYPE_CHECKING, Any

from .energy_billing_provider import BillingReadings

if TYPE_CHECKING:
    from .bill_removed import Removal

LONG_GAP = dt.timedelta(hours=24)  # a boundary allocated across a reporting gap this long gets a data note
TOLD_PART = 100  # METER-REPLAY-2820: a counter that may have fallen is told when all of them together can be more than a hundredth of what the meter used in the bill
RESET_KINDS = ("reset", "replaced", "level_down")


def iso(at: dt.datetime) -> str:
    return at.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def doubts_that_matter(steps: Iterable[Any], used: Decimal) -> list[Any]:
    """METER-REPLAY-2820: the steps of one meter in one bill at which its counter may have fallen (`maybe_fell`): all of them when together they can be more than
    a hundredth of what it used in the bill, and none otherwise. Many small ones add up."""
    found = [s for s in steps if getattr(s, "kind", "") == "maybe_fell" and s.detail_wh]
    return found if sum(s.detail_wh for s in found) * TOLD_PART > used else []


@dataclass
class Anchor:
    at: dt.datetime
    reading_wh: Decimal | None
    kind: str  # reading | interpolated | carried | last_report | first_reading | manual (set by the bill) | none | pruned (CU4-04: raw readings no longer kept)
    read_at: dt.datetime | None = None  # when the number was read, of a meter that was replaced at `at`; None: at `at`


@dataclass
class MeterWindow:
    meter_id: str
    pieces_wh: list[Decimal]  # energy per piece (the carried part is inside piece 0, unless carried_pieces_wh is set)
    carried_in_wh: Decimal
    start: Anchor
    end: Anchor
    resets: list[dt.datetime] = field(default_factory=list)
    reported_to_end: bool = True
    long_gaps: list[tuple[dt.datetime, dt.datetime]] = field(default_factory=list)
    partial: bool = False
    jumps: list[tuple[dt.datetime, int]] = field(default_factory=list)  # METER-FALSE-READING-2790: jumps of the counter, in the energy
    uncounted: list[tuple[dt.datetime, int]] = field(default_factory=list)  # and those that are not
    in_doubt: list[tuple[dt.datetime, int]] = field(default_factory=list)  # a low number that was dropped, and what is missing if the counter began again there
    over: list[tuple[dt.datetime, int]] = field(default_factory=list)  # what false numbers added beyond what the meter measured, until it was back at its level
    reset_wh: dict[dt.datetime, tuple[str, int]] = field(default_factory=dict)  # of `resets`: (reset, what was counted since it) or (level_down, by how much)
    carried_pieces_wh: list[Decimal] | None = None  # EL5: the carried energy split by `carried_bounds` (kept OUT of pieces_wh)
    removed: list[tuple[Removal, Decimal]] = field(default_factory=list)  # BILL-JUMP-REMOVE-2800: false jumps, and how much of each was taken off here

    @property
    def wh(self) -> Decimal:
        return sum(self.pieces_wh, Decimal(0)) + (sum(self.carried_pieces_wh, Decimal(0)) if self.carried_pieces_wh is not None else Decimal(0))


def _wh(c: Any) -> Decimal:
    v = getattr(c, "wh", None)
    return Decimal(int(v)) if v is not None else Decimal(0)


def _value(br: Any) -> Decimal | None:
    v = getattr(br, "value_wh", None)
    return Decimal(int(v)) if v is not None else None


def _gap(br: Any) -> tuple[dt.datetime, dt.datetime] | None:
    if getattr(br, "exact", False):
        return None  # a reading at the boundary: nothing was allocated across it
    b, a = getattr(br, "before_at", None), getattr(br, "after_at", None)
    if b is not None and a is not None and a - b >= LONG_GAP:
        return (b, a)
    return None


PRUNE_MARGIN = dt.timedelta(hours=1)  # CU4-04: data this close before the first raw row may be that row's own edge bucket


def measured_before(provider: BillingReadings, meter_id: str, start: dt.datetime, first_at: dt.datetime) -> bool:
    """CU4-04: is there measured consumption between the window start and the meter's oldest raw reading still kept? Yes = the raw
    readings were pruned (the quarter-hour buckets live 26 months, the raw rows `raw_retention_days`), not a meter added during the
    period. Read from the consumption data up to PRUNE_MARGIN before that row (its own edge bucket is prorated by time); a window
    older than the quarter-hour retention answers only for local-midnight edges (ValueError) - then the meter's counter life decides
    (it began before the window = it existed and its readings are gone). Anything that cannot be told counts as "not pruned"."""
    to = first_at - PRUNE_MARGIN
    if to <= start:
        return False  # the first kept row is at the very start: nothing worth a different note
    try:
        c = provider.consumption(meter_id, start, to)
        return getattr(c, "wh", None) is not None and getattr(c, "coverage", "none") != "none"
    except ValueError:
        pass
    epochs = getattr(provider, "epochs", None)
    if epochs is None:
        return False
    try:
        return any(e.started_at < start for e in epochs(meter_id, None, first_at))
    except Exception:  # noqa: BLE001 - see the docstring
        return False


def data_until(provider: BillingReadings, meter_id: str) -> dt.datetime | None:
    """How far the meter's energy is known: the last report, or a later manual reading that closed the gap since (EL6; a provider
    without `data_until` - the test doubles, NullReadings - answers with the last report)."""
    fn = getattr(provider, "data_until", None)
    return fn(meter_id) if fn is not None else provider.last_report_at(meter_id)


def is_held(provider: BillingReadings, meter_id: str) -> bool:
    """METER-FALSE-READING-2790: the meter's last reading may be false, and waits for the next one (the test doubles and NullReadings: never)."""
    fn = getattr(provider, "held", None)
    return bool(fn is not None and fn(meter_id))


def _consumptions(provider: BillingReadings, meter_id: str, windows: list[tuple[dt.datetime, dt.datetime]]) -> list[Any]:
    """`consumption` of every window. A provider with `consumption_windows` (the real store: one read of the quarter-hour
    buckets for many windows, EL5) answers in one call with the same semantics; any other provider is asked per window."""
    if not windows:
        return []
    batch = getattr(provider, "consumption_windows", None)
    if batch is not None and len(windows) > 1:
        return list(batch(meter_id, windows))
    return [provider.consumption(meter_id, a, b) for a, b in windows]


QUARTER_S = 900


def quarter(at: dt.datetime) -> dt.datetime:
    return at - dt.timedelta(seconds=at.timestamp() % QUARTER_S)


def between(provider: BillingReadings, meter_id: str, a: dt.datetime, b: dt.datetime) -> Any:
    """`consumption` of a window whose edge may be the instant of a turnover (TURNOVER-HOUR-AND-CARD-2800). The readings are kept by quarter
    hours, and one that is cut is split by time. Whoever leaves gets the rounded part before the instant, and whoever enters the rest of
    the same quarter, so the two always add up to what was measured, to the watt-hour."""
    qa, qb = quarter(a), quarter(b)
    c = provider.consumption(meter_id, a, b)
    if (qa, qb) == (a, b):
        return c
    parts = [(times, provider.consumption(meter_id, x, y).wh) for times, x, y in ((1, qa, qb), (1, qb, b), (-1, qa, a)) if x < y]
    known = [times * int(wh) for times, wh in parts if wh is not None]
    return dataclasses.replace(c, wh=max(0, sum(known))) if known and c.wh is not None else c


def reading_on(provider: BillingReadings, meter_id: str, at: dt.datetime) -> Anchor:
    """What a meter showed at `at`, as an opening reading of a bill says it: reading / interpolated / none."""
    return _anchor(at, provider.reading_at(meter_id, at))


def _anchor(at: dt.datetime, br: Any) -> Anchor:
    v = _value(br)
    return Anchor(at, v, "none" if v is None else ("reading" if getattr(br, "exact", False) else "interpolated"))


def _read_at(br: Any, at: dt.datetime) -> dt.datetime | None:
    read = getattr(br, "at", at)
    return read if read != at else None


def late_openings(provider: Any, begin: dt.datetime, meters: Iterable[tuple[str, bool, dt.datetime, Any, str]]) -> dict[str, dt.datetime]:
    """BILL-SUBTRACTED-SILENT-2820: the meters that the formula takes off and that have no reading at the beginning of the bill or before it, with their first one. What
    they measured until then is not known, and the first reading does not say it: it is not taken off, and the bill may be too high. Not when every other meter began
    then too: nothing was counted before it. `meters`: (id, taken off, when the bill begins to count it, what it showed then, the kind of that reading)."""
    def known(mid: str, at: dt.datetime, value: Any, kind: str) -> dt.datetime | None:
        if value is not None or kind == "pruned":
            return at
        br = provider.reading_at(mid, at)
        first = getattr(br, "after_at", None)
        return at if getattr(br, "before_at", None) is not None or first is not None and measured_before(provider, mid, at, first) else first

    listed = list(meters)
    since = {mid: known(mid, at, value, kind) for mid, _minus, at, value, kind in listed}
    added = [since[mid] for mid, minus, *_rest in listed if not minus]
    return {mid: first for mid, minus, at, _value, kind in listed
            if minus and (first := since[mid]) is not None and first > (at if kind == "carried" else begin) and any(a is not None and a < first - dt.timedelta(seconds=QUARTER_S) for a in added)}


def closing_on(provider: BillingReadings, meter_id: str, at: dt.datetime) -> Any:
    """The boundary reading a bill ends with. A meter that was replaced at that very instant ends with the last number of the old one: the
    first number of the new one is the opening reading of whoever comes next, and no line is drawn from the one to the other."""
    read = getattr(provider, "closing_at", None) or provider.reading_at  # METERS-RATIO-2790: the ratio of the period, not of what begins at its end
    br = read(meter_id, at)
    if at in (getattr(br, "before_at", None), getattr(br, "life_from", None)):
        old = read(meter_id, at - dt.timedelta(seconds=1))
        if getattr(old, "epoch_id", None) != getattr(br, "epoch_id", None):
            near = old.before_at is not None and at - old.before_at <= dt.timedelta(seconds=QUARTER_S)
            return dataclasses.replace(old, at=old.before_at or old.at, value_wh=old.before_wh, after_at=None, after_wh=None, exact=near)
    return br


def meter_window(provider: BillingReadings, meter_id: str, bounds: list[dt.datetime], carried_from: dt.datetime | None = None,
                 stop_at: dt.datetime | None = None, carried_bounds: list[dt.datetime] | None = None, removals: Iterable[Removal] = (),
                 next_goes_on: bool = False) -> MeterWindow:
    """Energy of one meter in [bounds[0], bounds[-1]) split into pieces bounds[i]..bounds[i+1].

    `carried_from` (< bounds[0]): where the previous bill of the account stopped for this meter; the energy from there to
    bounds[0] is added to the first piece and reported as carried_in. `stop_at` (< bounds[-1]): nothing after it is billed
    here (a correction whose successor bill already starts from that point).

    EL5 (time-of-use): `carried_bounds` = [carried_from, ..., bounds[0]] splits the carried energy by those instants into
    `carried_pieces_wh` (so each part can take the band of the time it was used) instead of adding it to piece 0.

    `removals` (BILL-JUMP-REMOVE-2800): false jumps that somebody took off the bill. Each leaves the pieces it was counted in.

    `next_goes_on` (SILENT-METER-QUARTER-2810): the next bill begins where this one stops. The energy is kept by quarter hours, and one that is cut is
    divided by time as it is at that moment. The quarter hour of the last report is not full yet: what comes into it later would be divided as well, and the part
    before the report would be on no bill. So the bill of a silent meter stops where that quarter hour begins, and the next bill has all of it."""
    w_start, w_end = bounds[0], bounds[-1]
    cut = {at for at in (w_start, w_end) if quarter(at) != at}  # the hour of a turnover: every other edge of a bill is a midnight
    stopped = stop_at is not None and stop_at < w_end
    if stopped:
        w_end = max(stop_at, w_start)
        bounds = [min(b, w_end) for b in bounds]
    eff_start = carried_from if carried_from is not None and carried_from < w_start else w_start
    last = data_until(provider, meter_id)
    if last is not None and last >= w_end:
        until = w_end
    elif last is not None:
        until = min(max(quarter(last) if next_goes_on and last < w_end else last, eff_start), w_end)
    else:
        until = eff_start
    pieces = [Decimal(0)] * (len(bounds) - 1)
    carried = Decimal(0)
    carried_pieces: list[Decimal] | None = None
    events: list[Any] = []
    partial = False
    off = [r for r in removals if r.meter_id == meter_id]

    def measured(a: dt.datetime, b: dt.datetime, c: Any) -> Decimal:
        return max(Decimal(0), _wh(c) - sum((r.inside(a, b) for r in off), Decimal(0))) if off else _wh(c)

    split = carried_bounds is not None and len(carried_bounds) >= 2 and eff_start < w_start
    if split:
        cb = [max(min(b, w_start), eff_start) for b in carried_bounds]  # type: ignore[union-attr]
        carried_pieces = [Decimal(0)] * (len(cb) - 1)
        wins = [(i, cb[i], min(cb[i + 1], until)) for i in range(len(cb) - 1)]
        wins = [w for w in wins if w[2] > w[1]]
        for (i, a, b), c in zip(wins, _consumptions(provider, meter_id, [(a, b) for _i, a, b in wins])):
            carried_pieces[i] = measured(a, b, c)
            events += list(getattr(c, "events", ()) or ())
        carried = sum(carried_pieces, Decimal(0))
    elif eff_start < w_start and until > eff_start:
        c = provider.consumption(meter_id, eff_start, min(w_start, until))
        carried = measured(eff_start, min(w_start, until), c)
        pieces[0] += carried
        events += list(getattr(c, "events", ()) or ())
    wins = [(i, bounds[i], min(bounds[i + 1], until)) for i in range(len(pieces))]
    wins = [w for w in wins if w[2] > w[1]]
    for (i, a, b), c in zip(wins, _consumptions(provider, meter_id, [(a, b) for _i, a, b in wins])):
        pieces[i] += measured(a, b, between(provider, meter_id, a, b) if a in cut or b in cut and not stopped else c)
        partial = partial or getattr(c, "coverage", "full") != "full"
        events += list(getattr(c, "events", ()) or ())
    gaps: list[tuple[dt.datetime, dt.datetime]] = []
    if eff_start < w_start:
        br = provider.reading_at(meter_id, eff_start)
        start = Anchor(eff_start, _value(br), "carried")
    else:
        br = provider.reading_at(meter_id, w_start)
        start = _anchor(w_start, br)
        first_at, first_wh = getattr(br, "after_at", None), getattr(br, "after_wh", None)
        if start.reading_wh is None and getattr(br, "before_at", None) is None and first_at is not None and first_wh is not None and first_at < w_end:
            # BILL-start-reading: the meter's first stored reading lies inside the window (a meter added during the period). Nothing
            # was measured before it, so the energy billed starts there: the opening reading IS that first reading, at its own
            # instant - end - start then equals the consumption, instead of an empty start column.
            start = Anchor(first_at, Decimal(int(first_wh)), "first_reading")
            if measured_before(provider, meter_id, w_start, first_at):
                # CAL-BILL-2580 (CU4-04): the raw readings around the period start were pruned (`raw_retention_days`), not missing:
                # the quarter-hour / daily data hold consumption before that "first" row, and the bill charges it. No opening reading
                # then - kind `pruned` (a note of its own on the bill), never "consumption before it was not measured and not billed".
                start = Anchor(w_start, None, "pruned")
        g = _gap(br)
        if g:
            gaps.append(g)
    reported = until >= w_end and not stopped
    if reported:
        br = closing_on(provider, meter_id, w_end)
        end = Anchor(w_end, _value(br), "reading" if getattr(br, "exact", False) else "interpolated", _read_at(br, w_end))
        g = _gap(br)
        if g and g not in gaps:
            gaps.append(g)
    else:
        br = closing_on(provider, meter_id, until)
        end = Anchor(until, _value(br), "last_report", _read_at(br, until))
    seen = [e for e in events if eff_start < e.at <= until]
    resets = sorted({e.at for e in seen if getattr(e, "kind", "") in RESET_KINDS or (getattr(e, "kind", "") == "rebase" and not getattr(e, "detail_wh", None))})
    jumps, uncounted, in_doubt, over = (sorted({(e.at, int(e.detail_wh)) for e in seen if getattr(e, "kind", "") == kind and getattr(e, "detail_wh", None)}) for kind in ("jump_accepted", "rebase", "maybe_reset", "overcounted"))
    reset_wh = {e.at: (e.kind, int(e.detail_wh)) for e in seen if getattr(e, "kind", "") in ("reset", "level_down") and getattr(e, "detail_wh", None)}
    removed = [(r, wh) for r in off if (wh := r.inside(eff_start, until)) > 0]
    gone = {step for r, _wh_off in removed for step in r.steps}
    jumps = [(at, wh) for at, wh in jumps if iso(at) not in gone]  # the bill says of these how much was taken off
    w = MeterWindow(meter_id, pieces, carried, start, end, resets, until >= w_end, gaps, partial, jumps, uncounted, in_doubt, over, reset_wh, carried_pieces, removed)
    w.in_doubt = sorted({*in_doubt, *((e.at, int(e.detail_wh)) for e in doubts_that_matter(seen, w.wh))})
    return w
