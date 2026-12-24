"""BILL-JUMP-REMOVE-2800: a false jump that was counted is taken off a draft, electricity and water.

The reading stays as it was measured, and so do the charts of the meter. Whoever issues bills says how much and why. The paper says how much and
when; the log of the bill has the name and the reason too. The amount leaves the time it was counted in, so with a time-of-use tariff it leaves
the hours that had it, and a jump over the last midnight of a period leaves both periods, each its own part.

A removal of a draft is in its log (REMOVED, RESTORED), and an issued bill has it sealed in its document (`removed` of the meter). From there a
correction takes it over, and the next bill of the account takes off what lies in its own days. Whoever counts days of the account from the readings
(a month of a resident, a line of the account's history, the empty days of a turnover) takes it off too (`standing`, BILL-REVIEW-FIXES-2800).

The false part of a jump is something that the counter showed. So when the calibration of the meter or its transformer ratio is corrected afterwards, what is
taken off follows it exactly as the energy does (`today`), in all of these, also when the readings are not kept any more. The log of the bill says so."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass, replace
from decimal import Decimal, InvalidOperation
from typing import TYPE_CHECKING, Any

from ..errors import ApiError, conflict
from ..i18n import register, t
from . import bill_readings
from . import energy_calibration as cal
from .bill_readings import UNITS, Jump, at_of, scales
from .energy_consumption import iso

if TYPE_CHECKING:
    from .bill_ledger import BillKind
    from .energy_periods import Period

REMOVED, RESTORED = "jump_removed", "jump_restored"

register("bill_removed", {
    "reason": ("יש לכתוב סיבה.", "Write a reason."),
    "gone": ("הקפיצה הזאת כבר לא מחכה בחשבון. יש לרענן את הדף.", "This jump does not wait in the bill any more. Refresh the page."),
    "kept": ("הקפיצה הזאת לא הורדה מהחשבון. יש לרענן את הדף.", "This jump was not taken off the bill. Refresh the page."),
    "amount": ("אפשר להוריד יותר מאפס ועד {most}, גודל הקפיצה.", "Between zero and {most}, the size of the jump, can be taken off."),
    "below_zero": ("ההורדה הזאת מורידה את החשבון מתחת לאפס.", "This would bring the bill below zero."),
})


@dataclass(frozen=True)
class Removal:
    """What is taken off the jumps of one meter on one day, in the units of the readings (Wh, ml)."""
    meter_id: str
    amount: int
    jump: Jump
    bill: str | None = None  # the number of the bill it was decided in, when that is an earlier one of the account

    @property
    def steps(self) -> tuple[str, ...]:
        return self.jump.steps

    def inside(self, start: dt.datetime, end: dt.datetime) -> Decimal:
        """How much of it is taken off [start, end)."""
        return self.jump.inside(start, end) * self.amount / self.jump.counted if self.jump.counted else Decimal(0)

    def as_dict(self) -> dict[str, Any]:
        return {"at": self.jump.at, "amount": self.amount, "steps": list(self.jump.steps),
                "parts": [[iso(a), iso(b), wh] for a, b, wh in self.jump.parts], **({"scale": list(self.jump.scale)} if self.jump.scale else {})}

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
        return replace(self, amount=cal.round_int(Decimal(self.amount) * jump.counted / self.jump.counted), jump=jump)


def _read(meter_id: str, d: Mapping[str, Any], bill: str | None = None) -> Removal:
    parts = tuple((at_of(a), at_of(b), int(wh)) for a, b, wh in d["parts"])
    return Removal(meter_id, int(d["amount"]), Jump(d["at"], tuple(d["steps"]), parts, tuple(d.get("scale") or ())), d.get("bill") or bill)


def sealed_in(bill: sqlite3.Row | None) -> list[tuple[Removal, dt.datetime]]:
    """Of an issued bill, each with the time up to which that bill has its meter."""
    if bill is None:
        return []
    return [(_read(m["meter_id"], d), at_of(m["end"]["at"])) for m in json.loads(bill["snapshot_json"]).get("meters") or () for d in m.get("removed") or ()]


def of_draft(kind: BillKind, conn: sqlite3.Connection, bill_id: str) -> list[Removal]:
    out: dict[tuple[str, str], Removal] = {}
    for action, details in conn.execute(f"SELECT action, details_json FROM {kind.events_table} WHERE bill_id = ? AND action IN (?, ?) ORDER BY rowid",
                                        (bill_id, REMOVED, RESTORED)).fetchall():
        d = json.loads(details)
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
    return [replace(r, bill=r.bill or prev["number"]).today(conn, provider) for r, end in sealed_in(prev) if r.jump.goes_on(end)] if prev is not None else []


def of(kind: BillKind, conn: sqlite3.Connection, account_id: str, start: dt.date, bill_id: str | None, replaces: sqlite3.Row | None,
       provider: Any = None) -> list[Removal]:
    """Everything that a computation of this bill takes off, a jump once: what was decided in the bill itself comes first."""
    own = [r.today(conn, provider) for r in (of_draft(kind, conn, bill_id) if bill_id else [r for r, _end in sealed_in(replaces) if r.bill is None])]
    have = {(r.meter_id, step) for r in own for step in r.steps}
    return own + [r for r in before(kind, conn, account_id, start, provider) if not any((r.meter_id, step) in have for step in r.steps)]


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


def _put_back(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], have: list[Removal], one: Removal) -> list[Removal]:
    """What is left when `one` is put back. The bill before may have taken the same jump off, and that is put back only there."""
    left = [r for r in have if r is not one]
    gone = {(r.meter_id, step) for r in left for step in r.steps}
    return left + [r for r in before(kind, conn, bill["account_id"], dt.date.fromisoformat(bill["period_start"])) if not any((r.meter_id, step) in gone for step in r.steps)]


def pending(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any]) -> dict[str, list[dict[str, Any]]]:
    """By meter: what the bill before took off since this draft was computed, as `sealed` says it. The next computation takes it off here."""
    out: dict[str, list[dict[str, Any]]] = {}
    for r in before(kind, conn, bill["account_id"], dt.date.fromisoformat(bill["period_start"])):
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


def follow(kind: BillKind, conn: sqlite3.Connection, bill_id: str) -> None:
    """The draft was computed. When the scale of a meter changed since something was taken off it, the log says how much it is now."""
    from . import bill_ledger as bl

    moved = [now for r in of_draft(kind, conn, bill_id) if (now := r.today(conn)) is not r]
    names = {m["meter_id"]: m.get("name") for m in json.loads(bl.get_bill(kind, conn, bill_id)["snapshot_json"]).get("meters") or ()} if moved else {}
    for r in moved:
        bl.event(kind, conn, bill_id, REMOVED, None, {**_said(kind, r, names.get(r.meter_id) or r.meter_id), "rescaled": True})


def inherit(kind: BillKind, conn: sqlite3.Connection, bill_id: str, replaces: sqlite3.Row, actor: Any) -> None:
    """A correction begins with what was taken off the bill it corrects."""
    from . import bill_ledger as bl

    names = {m["meter_id"]: m.get("name") for m in json.loads(replaces["snapshot_json"]).get("meters") or ()}
    for r, _end in sealed_in(replaces):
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


def suggested(kind: BillKind, conn: sqlite3.Connection, meter_id: str, steps: Iterable[str]) -> str | None:
    """What was taken off the same jumps in another bill that stands: a meter that two accounts share jumped once."""
    steps = set(steps)
    for row in conn.execute(f"""SELECT DISTINCT e.bill_id FROM {kind.events_table} e JOIN {kind.table} b ON b.id = e.bill_id
                                WHERE e.action = ? AND e.details_json LIKE ? AND b.state != 'void' ORDER BY e.rowid DESC LIMIT 20""", (REMOVED, f'%"{meter_id}"%')).fetchall():
        for r in of_draft(kind, conn, row["bill_id"]):
            if r.meter_id == meter_id and steps == set(r.steps):
                return text(kind, r.today(conn).amount)
    return None


# ---------------------------------------------------------------- the act

@dataclass(frozen=True)
class Change:
    action: str
    details: dict[str, Any]
    comp: Any


def _amount(kind: BillKind, value: str, jump: Jump) -> int:
    whole, places = UNITS[kind.quantity]
    most = text(kind, jump.counted)
    try:
        asked = Decimal(value)
    except InvalidOperation:
        asked = Decimal(0)
    if not asked.is_finite() or asked <= 0 or asked > Decimal(most) or asked != asked.quantize(places):
        raise ApiError(422, "jump_amount", t("bill_removed.amount", most=most), details={"fields": ["amount"], "most": most})
    return min(int(asked * whole), jump.counted)


def change(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, provider: Any, meter_id: str, at: str, amount: str | None, reason: str | None,
           compute: Callable[[list[Removal]], Any]) -> Change:
    """`amount` is taken off the jump that `before-issue` named by its meter and time; None puts it back. `reason` None: nobody writes this one, it is a
    preview. Reads only; `store` writes."""
    why = (reason or "").strip()
    if reason is not None and not why:
        raise ApiError(422, "reason_required", t("bill_removed.reason"), details={"fields": ["reason"]})
    have = of(kind, conn, bill["account_id"], dt.date.fromisoformat(bill["period_start"]), bill["id"], None)
    snapshot = json.loads(bill["snapshot_json"])
    name = next((m["name"] for m in snapshot["meters"] if m["meter_id"] == meter_id), meter_id)
    mine = next((r for r in have if r.bill is None and (r.meter_id, r.jump.at) == (meter_id, at)), None)
    if amount is None:
        if mine is None:
            raise conflict("jump_not_removed", t("bill_removed.kept"))
        action, one, have = RESTORED, mine, _put_back(kind, conn, bill, have, mine)
    else:
        jump = bill_readings.read(kind, provider, snapshot, pending(kind, conn, bill, snapshot)).jumps.get((meter_id, at))
        if jump is None:
            raise conflict("jump_gone", t("bill_removed.gone"))
        action, one = REMOVED, Removal(meter_id, _amount(kind, amount, jump), jump)
        have = [*have, one]
    try:
        comp = compute(have)
    except ApiError as e:
        if e.code != "formula_negative":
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
