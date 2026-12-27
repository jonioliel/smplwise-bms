"""BILL-JUMP-REMOVE-2800: a false jump that was counted is taken off a draft, electricity and water.

The reading stays as it was measured, and so do the charts of the meter. Whoever issues bills says how much and why. The paper says how much and
when; the log of the bill has the name and the reason too. The amount leaves the time it was counted in, so with a time-of-use tariff it leaves
the hours that had it, and a jump over the last midnight of a period leaves both periods, each its own part.

A removal of a draft is in its log (REMOVED, RESTORED), and an issued bill has it sealed in its document (`removed` of the meter). From there a
correction takes it over, and the next bill of the account takes off what lies in its own days. Whoever counts days of the account from the readings
(a month of a resident, a line of the account's history, the empty days of a turnover) takes it off too (`standing`, BILL-REVIEW-FIXES-2800).

The false part of a jump is something that the counter showed. So when the calibration of the meter or its transformer ratio is corrected afterwards, what is
taken off follows it exactly as the energy does (`today`), in all of these, also when the readings are not kept any more. The log of the bill says so.

A jump among false numbers is in the sum that the counter gives when it is back at its level, and is not taken off as well (`settled`,
METER-LEVEL-MEMORY-2800). The log of the bill says that too. A bill that was issued before stays as it is, and the one that has the time when the counter
was back asks about it (`elsewhere`)."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field, replace
from decimal import Decimal, InvalidOperation
from functools import cache
from typing import TYPE_CHECKING, Any

from ..errors import ApiError, conflict
from ..i18n import register, t
from . import account_span, bill_catch_up, bill_readings
from . import energy_calibration as cal
from .bill_readings import UNITS, Elsewhere, Jump, at_of, scales
from .energy_consumption import iso, quarter
from .energy_periods import Period

if TYPE_CHECKING:
    from .bill_ledger import BillKind
    from .energy_consumption import MeterWindow

REMOVED, RESTORED = "jump_removed", "jump_restored"

register("bill_removed", {
    "reason": ("יש לכתוב סיבה.", "Write a reason."),
    "gone": ("הקפיצה הזאת כבר לא מחכה בחשבון. יש לרענן את הדף.", "This jump does not wait in the bill any more. Refresh the page."),
    "kept": ("הקפיצה הזאת לא הורדה מהחשבון. יש לרענן את הדף.", "This jump was not taken off the bill. Refresh the page."),
    "amount": ("אפשר להוריד יותר מאפס ועד {most}, גודל הקפיצה.", "Between zero and {most}, the size of the jump, can be taken off."),
    "amount_left": ("אפשר להוריד יותר מאפס ועד {most}. השאר כבר קוזז כשהמונה חזר לרמה שלו.",
                    "Between zero and {most} can be taken off. The rest was taken into account when the meter was back at its level."),
    "below_zero": ("ההורדה הזאת מורידה את החשבון מתחת לאפס.", "This would bring the bill below zero."),
})


@dataclass(frozen=True)
class Removal:
    """What is taken off the jumps of one meter on one day, in the units of the readings (Wh, ml)."""
    meter_id: str
    amount: int
    jump: Jump
    bill: str | None = None  # the number of the bill it was decided in, when that is an earlier one of the account
    back: tuple[tuple[str, int, int], ...] = ()  # each time the counter was back and less of it stayed: when, how much of `amount` that is, and of the jump

    @property
    def steps(self) -> tuple[str, ...]:
        return self.jump.steps

    def inside(self, start: dt.datetime, end: dt.datetime) -> Decimal:
        """How much of it is taken off [start, end)."""
        return self.jump.inside(start, end) * self.amount / self.jump.counted if self.jump.counted else Decimal(0)

    def as_dict(self) -> dict[str, Any]:
        return {"at": self.jump.at, "amount": self.amount, "steps": list(self.jump.steps),
                "parts": [[iso(a), iso(b), wh] for a, b, wh in self.jump.parts], **({"scale": list(self.jump.scale)} if self.jump.scale else {}),
                **({"back": [list(b) for b in self.back]} if self.back else {})}

    def today(self, conn: sqlite3.Connection, provider: Any = None) -> Removal:
        """The same on the scale that the meter has now. `provider`: the readings of a computation; without them, what is saved."""
        if not self.jump.scale:
            return self
        segments = getattr(provider, "segments", None)
        segs = segments(self.meter_id) if segments else cal.segments(conn, self.meter_id)
        if scales(segs, self.jump.parts) == self.jump.scale:
            return self
        now = [p for (a, b, wh), was in zip(self.jump.parts, self.jump.scale) for p in cal.spread(segs, int(a.timestamp()), int(b.timestamp()), Decimal(wh) / Decimal(was))]
        parts = tuple((dt.datetime.fromtimestamp(a, dt.timezone.utc), dt.datetime.fromtimestamp(b, dt.timezone.utc), wh) for a, b, wh in now)
        jump = replace(self.jump, parts=parts, scale=scales(segs, parts))
        new = lambda wh: cal.round_int(Decimal(wh) * jump.counted / self.jump.counted)  # noqa: E731
        return replace(self, amount=new(self.amount), jump=jump, back=tuple((at, new(kept), new(wh)) for at, kept, wh in self.back))


def _read(meter_id: str, d: Mapping[str, Any], bill: str | None = None) -> Removal:
    parts = tuple((at_of(a), at_of(b), int(wh)) for a, b, wh in d["parts"])
    return Removal(meter_id, int(d["amount"]), Jump(d["at"], tuple(d["steps"]), parts, tuple(d.get("scale") or ())), d.get("bill") or bill,
                   tuple((at, int(kept), int(wh)) for at, kept, wh in d.get("back") or ()))


def _sealed(bill: sqlite3.Row | None) -> list[tuple[Removal, dt.datetime]]:
    """Of an issued bill, each with the time up to which that bill has its meter."""
    if bill is None:
        return []
    return [(_read(m["meter_id"], d), at_of(m["end"]["at"])) for m in json.loads(bill["snapshot_json"]).get("meters") or () for d in m.get("removed") or ()]


def of_draft(kind: BillKind, conn: sqlite3.Connection, bill_id: str, decided: bool = False) -> list[Removal]:
    """`decided`: as people decided it, without what the draft changed by itself, because the counter was back or with the scale of the meter."""
    out: dict[tuple[str, str], Removal] = {}
    for action, details in conn.execute(f"SELECT action, details_json FROM {kind.events_table} WHERE bill_id = ? AND action IN (?, ?) ORDER BY rowid",
                                        (bill_id, REMOVED, RESTORED)).fetchall():
        d = json.loads(details)
        if decided and (d.get("returned") or d.get("rescaled")):
            continue
        key = (d["meter_id"], d["at"])
        if action == REMOVED:
            out[key] = _read(d["meter_id"], d)
        else:
            out.pop(key, None)
    return list(out.values())


def before(kind: BillKind, conn: sqlite3.Connection, account_id: str, start: dt.date, provider: Any = None) -> list[Removal]:
    """Of the issued bill just before `start`: what of its jumps lies in later days is taken off there."""
    from . import bill_ledger as bl

    prev = bl.prev_bill(kind, conn, account_id, start)
    return [replace(r, bill=r.bill or prev["number"]).today(conn, provider) for r, end in _sealed(prev) if r.jump.goes_on(end)] if prev is not None else []


def settled(kind: BillKind, removals: list[Removal], provider: Any, issued: Issued) -> list[Removal]:
    """What of them still stands now that the counter was back at its level: no more than the false numbers added beyond what it measured, less what the
    issued bills took off (BILL-REMOVED-TWICE-2820). `issued`: `beside`, asked only when a counter was back."""
    whole, places = UNITS[kind.quantity]
    all_of: dict[str, tuple[str, ...]] = {}
    for r in removals:
        all_of[r.meter_id] = (*all_of.get(r.meter_id, ()), *r.steps)
    hits = []
    for n, r in enumerate(removals):
        for back in bill_readings.returns(provider, r.meter_id, r.jump.parts[0][0]) if r.jump.counted else ():
            took, wh = bill_readings.among(back, r.amount, r.jump.parts, r.back)
            if took:  # and what issued bills took off other jumps, and off this one
                other, but_this = issued.took(r.meter_id, back, all_of[r.meter_id]), tuple(x for x in all_of[r.meter_id] if x not in r.steps)
                hits.append((n, back, took, wh, other, sum(issued.took(r.meter_id, back, but_this), Decimal(0)) - sum(other, Decimal(0))))
    hits.sort(key=lambda h: not h[5])  # a jump that an issued bill has a part of comes first: that part is off already, and the others get what is left
    free: dict[tuple[str, dt.datetime], Decimal] = {}
    lost: dict[int, list[tuple[str, int, int, int]]] = {}
    for n, back, took, wh, other, theirs in hits:
        key = (removals[n].meter_id, back.at)
        left = free.setdefault(key, back.over - sum(other, Decimal(0))) - theirs
        part = issued.part(removals[n].jump, back) if theirs else Decimal(1)  # BILL-REMOVED-CHAIN-2820: theirs stays whole, and only the part of this bill gives way
        # a bill rounds what it took off, and that is not a difference
        keep = took if took * part - left <= (len(other) + bool(theirs)) * places * whole / 2 else max(0, cal.round_int(left / part))
        free[key] = left - keep * part
        if keep < took:
            lost.setdefault(n, []).append((iso(back.at), keep, wh, took - keep))
    out = []
    for n, r in enumerate(removals):
        less = lost.get(n, [])
        amount = r.amount - sum(x[3] for x in less)
        if amount > 0:
            at = {x[0] for x in less}
            out.append(replace(r, amount=amount, back=(*(b for b in r.back if b[0] not in at), *(x[:3] for x in less))) if less else r)
    return out


def elsewhere(kind: BillKind, conn: sqlite3.Connection, account_id: str, *but: str | None) -> Callable[..., Elsewhere]:
    """For `bill_readings.read`: what the bills that stand, without `but`, took off a meter among the false numbers before it was back. The other bills of
    the account, and those of whoever had the meter before it or after it (the bill itself begins at `since`). `steps`: without what was taken off these.

    BILL-REMOVED-TAKER-2810: the turnovers say who that was. A neighbour who shares the meter pays the same hours a second time, so what he took off is not off
    here. BILL-REMOVED-CHAIN-2820: of the time before the first turnover that is known, or before the first bill of this account, nobody can tell the two apart.
    Whoever came one after the other counts, and of those who paid the same hours only one: together the ones that took off the most.

    LATE-BILL-WORDS-2810: a draft too, so that a later bill that is issued first does not say of what is off the draft already that it was counted too much. When
    it is put back there, or the draft is deleted, the jump waits for a person in that bill again. A draft that corrects a bill that stands has the same
    removals, and is not asked."""
    @cache
    def line() -> tuple[set[str], set[str]]:
        from .customer_turnover import in_line

        return in_line(conn, kind.name, account_id)

    def taken(meter_id: str, back: Any, since: dt.datetime, steps: Iterable[str] = ()) -> Elsewhere:
        day = dt.timedelta(days=1)  # whatever the time zone is
        begins, found = since, []
        for bill in conn.execute(f"SELECT id, account_id, state, snapshot_json FROM {kind.table} WHERE (state IN ('issued','sent','paid') OR (state = 'draft' AND replaces_bill_id IS NULL)) "
                                 "AND period_end >= ? AND period_start <= ?", ((back.then - day).date().isoformat(), (back.at + day).date().isoformat())).fetchall():
            snapshot = json.loads(bill["snapshot_json"]) if bill["id"] not in but else {}
            for m in snapshot.get("meters") or ():
                if m["meter_id"] == meter_id and _whole_quarter(at_of(m["end"]["at"])) > back.then:
                    span = (at_of(snapshot["period"]["start_utc"]), at_of(snapshot["period"]["end_utc"]))
                    start = min(span[0], at_of(m["start"]["at"])) if m["start"]["kind"] == "carried" else span[0]
                    found.append((bill, m, start, span))
                    if bill["account_id"] == account_id:
                        begins = min(begins, start)
        if not found:
            return Elsewhere()
        earlier, later = line()
        begins = min((begins, *(_begins(kind, conn, a) for a in earlier)))
        took: dict[str, _Took] = {}
        for bill, m, start, span in found:
            whose = bill["account_id"]
            known = whose == account_id or whose in earlier or whose in later
            if not known and start >= begins:
                continue
            off = [d for d in m.get("removed") or () if not set(steps) & set(d["steps"])]
            if not known:
                off = [{**d, kind.quantity: Decimal(d[kind.quantity]) * _until(d, start, at_of(m["end"]["at"]), begins)} for d in off]
                span = (span[0], min(span[1], begins))
            one = took.setdefault(whose, _Took(known))
            one.spans.append(span)
            (one.drafts if bill["state"] == "draft" else one.issued).extend(n for n in bill_readings.taken_off(kind, back, off) if n)
        mine = took.pop(account_id, _Took(True))
        others = [x for x in took.values() if (x.issued or x.drafts) and not (x.known and x.meets(mine))]
        count = [mine, *(x for known in (True, False) for x in _in_turn([x for x in others if x.known == known]))]
        return Elsewhere([n for x in count for n in x.issued], [n for x in count for n in x.drafts])
    return taken


def first(kind: BillKind, conn: sqlite3.Connection, account_id: str, start: dt.date) -> Callable[[], bool | None]:
    """For `bill_readings.read` (METER-CATCH-UP-HOLD-2820): None: the account has a bill before this one, so the days before are his too. Otherwise whether
    another customer had the place before him."""
    @cache
    def said() -> bool | None:
        from .customer_turnover import in_line

        if conn.execute(f"SELECT 1 FROM {kind.table} WHERE account_id = ? AND period_start < ? AND state != 'void' LIMIT 1", (account_id, start.isoformat())).fetchone():
            return None
        return bool(in_line(conn, kind.name, account_id)[0])
    return said


@dataclass
class _Took:
    """What the bills of one account took off the same false numbers, and the time of these bills. `known`: a recorded turnover leads to it."""
    known: bool
    spans: list[tuple[dt.datetime, dt.datetime]] = field(default_factory=list)
    issued: list[Decimal] = field(default_factory=list)
    drafts: list[Decimal] = field(default_factory=list)

    def meets(self, other: _Took) -> bool:
        return any(a < d and c < b for a, b in self.spans for c, d in other.spans)


def _in_turn(them: list[_Took]) -> list[_Took]:
    """Of these accounts the ones that took off the most together, and no two of them have bills of the same time."""
    if not them:
        return []
    one, rest = them[0], them[1:]
    most = lambda some: (sum((n for x in some for n in x.issued), Decimal(0)), sum((n for x in some for n in x.drafts), Decimal(0)))  # noqa: E731
    return max([one, *_in_turn([x for x in rest if not x.meets(one)])], _in_turn(rest), key=most)


def _begins(kind: BillKind, conn: sqlite3.Connection, account_id: str) -> dt.datetime:
    """When whoever has this account got the meter: at the turnover, or on the first day of the account or of its bills."""
    account = conn.execute(f"SELECT * FROM {kind.accounts_table} WHERE id = ?", (account_id,)).fetchone()
    if account is None:
        return dt.datetime.max.replace(tzinfo=dt.timezone.utc)
    first = account_span.of(conn, kind.name, account_id).first
    if first is None:
        billed = conn.execute(f"SELECT min(period_start) FROM {kind.table} WHERE account_id = ? AND state IN ('issued','sent','paid')", (account_id,)).fetchone()[0]
        first = dt.date.fromisoformat(min(account["first_period_start"], billed or account["first_period_start"]))
    return account_span.edges(conn, kind.name, account, Period(first, first + dt.timedelta(days=1)))[0]


def _whole_quarter(at: dt.datetime) -> dt.datetime:
    """The end of the last quarter of an hour that a bill until `at` has a part of."""
    first = quarter(at)
    return at if first == at else first + bill_readings.QUARTER


def _until(d: Mapping[str, Any], start: dt.datetime, end: dt.datetime, at: dt.datetime) -> Decimal:
    """Of what a bill of [start, end) took off, the part that is before `at`."""
    if end <= at:
        return Decimal(1)
    jump = _read("", d).jump
    whole = jump.inside(start, end)
    return jump.inside(start, at) / whole if whole else Decimal(0)


class Issued:
    """`elsewhere` for `settled`: of the issued bills only, for the bill of `days`. Not its own, and not the one it corrects."""

    def __init__(self, kind: BillKind, conn: sqlite3.Connection, account_id: str, days: Period, bill_id: str | None, replaces_id: str | None) -> None:
        @cache
        def ask() -> tuple[Callable[..., Elsewhere], dt.datetime, dt.datetime]:
            row = conn.execute(f"SELECT replaces_bill_id FROM {kind.table} WHERE id = ?", (bill_id,)).fetchone() if bill_id and not replaces_id else None
            account = conn.execute(f"SELECT * FROM {kind.accounts_table} WHERE id = ?", (account_id,)).fetchone()
            return (elsewhere(kind, conn, account_id, bill_id, replaces_id or (row["replaces_bill_id"] if row is not None else None)), *account_span.edges(conn, kind.name, account, days))

        @cache
        def took(meter_id: str, back: Any, steps: tuple[str, ...]) -> Sequence[Decimal]:
            taken, since, _end = ask()
            return taken(meter_id, back, since, steps).issued
        self._ask, self.took = ask, took

    def part(self, jump: Jump, back: Any) -> Decimal:
        """How much of a jump is in the days of the bill, of what was counted while the numbers were false. 1: all of it, or none, and then there is nothing to divide."""
        _taken, start, end = self._ask()
        there = replace(jump, parts=tuple(p for p in jump.parts if back.has(p[0])))
        return there.inside(start, end) / there.counted or Decimal(1)


def days_of(bill: Mapping[str, Any]) -> Period:
    return Period(dt.date.fromisoformat(bill["period_start"]), dt.date.fromisoformat(bill["period_end"]))


def beside(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any]) -> Issued:
    return Issued(kind, conn, bill["account_id"], days_of(bill), bill["id"], bill["replaces_bill_id"])


def tell_over(kind: BillKind, provider: Any, w: MeterWindow, start: dt.datetime, taken: Callable[[str, Any, dt.datetime], Elsewhere]) -> None:
    """The paper says of false numbers only what they added too much and nobody took off. `start`: of the bill; `taken`: `elsewhere`."""
    if w.over:
        since, off = min(start, w.start.at) if w.start.kind == "carried" else start, sealed(kind, w.removed)
        most = {b.at: bill_readings.left(kind, b, off, taken(w.meter_id, b, since)) for b in bill_readings.returns(provider, w.meter_id, since)}
        w.over = [(at, n) for at, wh in w.over if (n := min(wh, most.get(at, wh))) > 0]


def of(kind: BillKind, conn: sqlite3.Connection, account_id: str, days: Period, bill_id: str | None, replaces: sqlite3.Row | None,
       provider: Any = None) -> list[Removal]:
    """Everything that a computation of this bill takes off, a jump once: what was decided in the bill itself comes first."""
    own = [r.today(conn, provider) for r in (of_draft(kind, conn, bill_id) if bill_id else [r for r, _end in _sealed(replaces) if r.bill is None])]
    have = {(r.meter_id, step) for r in own for step in r.steps}
    return settled(kind, own + [r for r in before(kind, conn, account_id, days.start, provider) if not any((r.meter_id, step) in have for step in r.steps)], provider,
                   Issued(kind, conn, account_id, days, bill_id, replaces["id"] if replaces is not None else None))


def of_issued(conn: sqlite3.Connection, bills: Iterable[sqlite3.Row], provider: Any = None) -> list[Removal]:
    """Everything that these issued bills took off, a jump once: as the bill that decided it says, before one that only took off its own part."""
    found = [r for b in bills if '"removed"' in b["snapshot_json"] for r, _end in _sealed(b)]
    out: dict[tuple[str, tuple[str, ...]], Removal] = {}
    for r in sorted(found, key=lambda r: r.bill is not None):
        if not any(r.meter_id == mid and set(r.steps) & set(steps) for mid, steps in out):
            out[r.meter_id, r.steps] = r.today(conn, provider)
    return list(out.values())


def standing(kind: BillKind, conn: sqlite3.Connection, account_id: str, days: Period, provider: Any = None) -> list[Removal]:
    """What the issued bills of the account took off, for whoever counts these days from the readings. The bill that ends where they begin is
    asked too: a jump may go on after it."""
    return of_issued(conn, conn.execute(f"SELECT snapshot_json FROM {kind.table} WHERE account_id = ? AND state IN ({','.join('?' * len(kind.issued_states))}) "
                                        "AND period_start < ? AND period_end >= ? AND instr(snapshot_json, '\"removed\"') > 0 ORDER BY period_start, revision DESC",
                                        (account_id, *kind.issued_states, days.end.isoformat(), days.start.isoformat())).fetchall(), provider)


def without(removals: Iterable[Removal], meter_id: str, wh: int, start: dt.datetime, end: dt.datetime) -> Decimal:
    """What a meter counted in [start, end), less what was taken off it there. Never below zero, as in a bill."""
    return max(Decimal(0), Decimal(wh) - sum((r.inside(start, end) for r in removals if r.meter_id == meter_id), Decimal(0)))


def _without(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], have: list[Removal], one: Removal, provider: Any) -> list[Removal]:
    """BILL-PUT-BACK-LIMIT-2830: `have` without `one`. What this bill took off other jumps of the same false numbers may have given way to it, a part or all of it, and
    is again as a person decided it, for `settled` to say how much of it stands now. Without the readings nobody can say that, and it stays as it is."""
    def among(r: Removal) -> tuple[set[str], set[str]]:
        """When the counter was back after it, and which of these times end the false numbers that it is among."""
        backs = bill_readings.returns(provider, r.meter_id, r.jump.parts[0][0]) if r.jump.counted else []
        return {iso(b.at) for b in backs}, {iso(b.at) for b in backs if bill_readings.among(b, r.amount, r.jump.parts, r.back)[1]}

    here, out = among(one)[1], [r for r in have if r is not one]
    for r in of_draft(kind, conn, bill["id"], decided=True) if here else ():
        if r.meter_id != one.meter_id or set(r.steps) & set(one.steps):
            continue
        now = next((n for n, x in enumerate(out) if x.meter_id == r.meter_id and set(x.steps) & set(r.steps)), None)
        if now is not None and (out[now].bill is not None or out[now].jump.at != r.jump.at):
            continue  # another decision about the same jump
        r = r.today(conn, provider)
        known, mine = among(r)
        if not mine & here:
            continue
        if now is None:
            out.append(r)
        elif all(b[0] in known for b in out[now].back):
            out[now] = r
    return out


def _put_back(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], have: list[Removal], one: Removal, provider: Any) -> list[Removal]:
    """What is left when `one` is put back. The bill before may have taken the same jump off, and that is put back only there."""
    left = _without(kind, conn, bill, have, one, provider)
    gone = {(r.meter_id, step) for r in left for step in r.steps}
    theirs = before(kind, conn, bill["account_id"], dt.date.fromisoformat(bill["period_start"]), provider)
    return settled(kind, left + [r for r in theirs if not any((r.meter_id, step) in gone for step in r.steps)], provider, beside(kind, conn, bill))


def pending(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any], provider: Any = None) -> dict[str, list[dict[str, Any]]]:
    """By meter: what the bill before took off since this draft was computed, as `sealed` says it. The next computation takes it off here."""
    out: dict[str, list[dict[str, Any]]] = {}
    for r in settled(kind, before(kind, conn, bill["account_id"], dt.date.fromisoformat(bill["period_start"])), provider, beside(kind, conn, bill)):
        for m in snapshot.get("meters") or ():
            wh = r.inside(at_of(m["start"]["at"]), at_of(m["end"]["at"])) if m["meter_id"] == r.meter_id else Decimal(0)
            if wh and not any(set(d["steps"]) & set(r.steps) for d in m.get("removed") or ()):
                out.setdefault(r.meter_id, []).extend(sealed(kind, [(r, wh)]))
    return out


def by(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], jumps: Iterable[Iterable[str]]) -> sqlite3.Row | None:
    """The draft just before this one, when all these jumps (meter, step, step...) were taken off it: once it is issued, this one takes off its part."""
    prev = conn.execute(f"SELECT * FROM {kind.table} WHERE account_id = ? AND period_end = ? AND state = 'draft' ORDER BY revision DESC LIMIT 1",
                        (bill["account_id"], bill["period_start"])).fetchone()
    return prev if prev is not None and _cover(of_draft(kind, conn, prev["id"]), jumps) else None


def done(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], jumps: Iterable[Iterable[str]]) -> bool:
    """The bill just before this one was issued without them."""
    return _cover(before(kind, conn, bill["account_id"], dt.date.fromisoformat(bill["period_start"])), jumps)


def _cover(removals: Iterable[Removal], jumps: Iterable[Iterable[str]]) -> bool:
    gone = {(r.meter_id, step) for r in removals for step in r.steps}
    return all((meter_id, step) in gone for meter_id, *steps in jumps for step in steps)


def follow(kind: BillKind, conn: sqlite3.Connection, bill_id: str, used: Iterable[Removal] = ()) -> None:
    """The draft was computed, and `used` was taken off it. When the scale of a meter changed since something was taken off it, or the counter was back at
    its level, the log says how much it is now; and so of what is off again, because the jump that it gave way to was put back (`_without`)."""
    from . import bill_ledger as bl

    stands = {(r.meter_id, r.jump.at): r for r in used if r.bill is None}
    moved, back = [], []
    for r in of_draft(kind, conn, bill_id):
        now, kept = r.today(conn), stands.pop((r.meter_id, r.jump.at), None)
        moved += [now] if now is not r else []
        back += [(RESTORED, now)] if kept is None else [(REMOVED, kept)] if text(kind, kept.amount) != text(kind, now.amount) else []
    back += [(REMOVED, r) for r in stands.values()]
    names = {m["meter_id"]: m.get("name") for m in json.loads(bl.get_bill(kind, conn, bill_id)["snapshot_json"]).get("meters") or ()} if moved or back else {}
    for r in moved:
        bl.event(kind, conn, bill_id, REMOVED, None, {**_said(kind, r, names.get(r.meter_id) or r.meter_id), "rescaled": True})
    for action, r in back:
        bl.event(kind, conn, bill_id, action, None, {**_said(kind, r, names.get(r.meter_id) or r.meter_id), "returned": True})


def inherit(kind: BillKind, conn: sqlite3.Connection, bill_id: str, replaces: sqlite3.Row, actor: Any) -> None:
    """A correction begins with what was taken off the bill it corrects."""
    from . import bill_ledger as bl

    names = {m["meter_id"]: m.get("name") for m in json.loads(replaces["snapshot_json"]).get("meters") or ()}
    for r, _end in _sealed(replaces):
        if r.bill is None:
            bl.event(kind, conn, bill_id, REMOVED, actor, {**_said(kind, r, names.get(r.meter_id) or r.meter_id), "from_bill": replaces["number"]})


def text(kind: BillKind, amount: Decimal | int) -> str:
    whole, places = UNITS[kind.quantity]
    return str((Decimal(amount) / whole).quantize(places))


def _said(kind: BillKind, r: Removal, name: str) -> dict[str, Any]:
    return {"meter_id": r.meter_id, "meter": name, **r.as_dict(), kind.quantity: text(kind, r.amount), "jump": text(kind, r.jump.counted)}


def sealed(kind: BillKind, removed: Iterable[tuple[Removal, Decimal]]) -> list[dict[str, Any]]:
    """Of one meter, for the document of the bill: `kwh` or `m3` is what was taken off this bill."""
    return [{**r.as_dict(), "bill": r.bill, kind.quantity: text(kind, wh), "jump": text(kind, r.jump.counted)} for r, wh in removed]


def suggested(kind: BillKind, conn: sqlite3.Connection, meter_id: str, jump: Jump) -> str | None:
    """What was taken off the same jumps in another bill that stands: a meter that two accounts share jumped once."""
    steps = set(jump.steps)
    for row in conn.execute(f"""SELECT DISTINCT e.bill_id FROM {kind.events_table} e JOIN {kind.table} b ON b.id = e.bill_id
                                WHERE e.action = ? AND e.details_json LIKE ? AND b.state != 'void' ORDER BY e.rowid DESC LIMIT 20""", (REMOVED, f'%"{meter_id}"%')).fetchall():
        for r in of_draft(kind, conn, row["bill_id"]):
            if r.meter_id == meter_id and steps == set(r.steps):
                return text(kind, min(r.today(conn).amount, jump.counted if jump.most is None else jump.most))
    return None


def look(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any], provider: Any) -> bill_readings.Readings:
    """What is unusual in a draft as it is now, with whatever other bills took off."""
    return bill_readings.read(kind, provider, snapshot, pending(kind, conn, bill, snapshot, provider), elsewhere(kind, conn, bill["account_id"], bill["id"], bill["replaces_bill_id"]),
                              first(kind, conn, bill["account_id"], dt.date.fromisoformat(bill["period_start"])), bill_catch_up.choice(kind, conn).hold)


# ---------------------------------------------------------------- the act

@dataclass(frozen=True)
class Change:
    action: str
    details: dict[str, Any]
    comp: Any


def _amount(kind: BillKind, value: str, jump: Jump) -> int:
    whole, places = UNITS[kind.quantity]
    limit = jump.counted if jump.most is None else jump.most
    most = text(kind, limit)
    try:
        asked = Decimal(value)
    except InvalidOperation:
        asked = Decimal(0)
    if not asked.is_finite() or asked <= 0 or asked > Decimal(most) or asked != asked.quantize(places):
        raise ApiError(422, "jump_amount", t("bill_removed.amount" if jump.most is None else "bill_removed.amount_left", most=most), details={"fields": ["amount"], "most": most})
    return min(int(asked * whole), limit)


def change(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, provider: Any, meter_id: str, at: str, amount: str | None, reason: str | None,
           compute: Callable[[list[Removal]], Any]) -> Change:
    """`amount` is taken off the jump that `before-issue` named by its meter and time; None puts it back. `reason` None: nobody writes this one, it is a
    preview. Reads only; `store` writes."""
    why = (reason or "").strip()
    if reason is not None and not why:
        raise ApiError(422, "reason_required", t("bill_removed.reason"), details={"fields": ["reason"]})
    have = of(kind, conn, bill["account_id"], days_of(bill), bill["id"], None, provider)
    snapshot = json.loads(bill["snapshot_json"])
    name = next((m["name"] for m in snapshot["meters"] if m["meter_id"] == meter_id), meter_id)
    mine = next((r for r in have if r.bill is None and (r.meter_id, r.jump.at) == (meter_id, at)), None)
    if amount is None:
        if mine is None:
            raise conflict("jump_not_removed", t("bill_removed.kept"))
        action, one, have = RESTORED, mine, _put_back(kind, conn, bill, have, mine, provider)
    else:
        jump = look(kind, conn, bill, snapshot, provider).jumps.get((meter_id, at))
        if jump is None:
            raise conflict("jump_gone", t("bill_removed.gone"))
        action, one = REMOVED, Removal(meter_id, _amount(kind, amount, jump), jump)
        have = settled(kind, [*have, one], provider, beside(kind, conn, bill))  # BILL-REMOVED-CHAIN-2820: as the next computation reads it, so that the sum that is shown is the one that is issued
    try:
        comp = compute(have)
    except ApiError as e:
        if e.code not in ("formula_negative", "formula_negative_gap"):
            raise
        raise ApiError(422, "jump_amount", t("bill_removed.below_zero"), details={"fields": ["amount"]}) from None
    return Change(action, {**_said(kind, one, name), "reason": why}, comp)


def store(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, change: Change, actor: Any, request_id: str | None, row_version: int) -> None:
    """Inside the caller's write transaction. The audit log has who, which meter and how much; the reason is in the log of the bill, as of a cancelled one."""
    from . import bill_ledger as bl

    bl.store_recalculated(kind, conn, bill, change.comp, actor, request_id, row_version, said=(change.action, change.details))
    d = change.details
    bl.audit(kind, conn, actor, f"bill.{change.action}", bill["id"], request_id,
             {"meter_id": d["meter_id"], "at": d["at"], kind.quantity: d[kind.quantity], "jump": d["jump"], "reason_written": True})
