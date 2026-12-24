"""BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: what a person decides on before a bill is issued, electricity and water.

Two things are told: other issued bills that charge the same meter for the same days (services/bill_same_days.py), and a step of a meter that
was not an ordinary reading (services/bill_readings.py). Nothing is refused for good: whoever manages the bills sees it and decides, for an
unusual reading with a reason, and `record` keeps who, when and why. `revision` names exactly what was told, so whatever changed between the
look and the click is seen too. `check` stands inside the issue itself (bill_ledger.seal), so no way of issuing a bill passes by it.

The automatic generation never decides alone: its bill stays a draft, and `waits_for` says why, as on every draft with an unusual reading.
Days that could not be checked, and jumps that are ordinary for the meter, are told and stop nothing.

WATER-CLIMB-WARN-2810: a doubtful climb stops no person either. An automatic bill stays a draft when it is more than a tenth of the bill, unless the settings say
otherwise (water_settings.HOLD_CLIMB; `auto.hold_climb` of the billing settings for electricity, ELEC-CLIMB-WARN-2810); one that is issued with a climb keeps it in its events, because nobody saw the warning."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import sqlite3
from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from typing import TYPE_CHECKING, Any

from ..errors import ApiError, conflict
from ..i18n import register, t
from . import bill_removed, meter_pace
from . import bill_same_days as same_days
from .bill_readings import LOW_LIMIT, Readings

if TYPE_CHECKING:
    from .bill_ledger import BillKind

HELD = "auto_held"  # the event of an automatic bill that stayed a draft
WAITS = "reading_waits"  # the event of a draft with an unusual reading, however it was made; with an empty list: not any more
UNCHECKED = "readings_unchecked"  # the event of an issued bill with days whose readings were deleted already
BILLED_DAYS, METER_READING, METER_LIMIT = "billed_days", "meter_reading", "meter_limit"
CLIMB = "meter_climb"  # WATER-CLIMB-WARN-2810: only of an automatic bill that was held for it
CLIMB_TOLD = "climb_told"  # the event of a bill that was issued automatically with a doubtful climb, one for each meter
PREVIOUS_BILL = "previous_bill"  # BILL-JUMP-REMOVE-2800: its jump was taken off the draft before it, and leaves this one too once that one is issued
KEPT_LINES = 20  # of the readings, in the history of a bill and in the audit log

register("before_issue", {
    "confirm": ("לפני ההנפקה יש מה לראות: ימים שכבר חויבו בחשבון אחר, או קריאה חריגה של מונה. יש לעבור על הרשימה ולהחליט.",
                "There is something to see before the bill is issued: days already billed in another bill, or an unusual reading of a meter. Look at the list and decide."),
    "reason": ("יש לכתוב למה מנפיקים את החשבון למרות הקריאה החריגה.", "Write why the bill is issued although a reading of the meter is unusual."),
})


@dataclass(frozen=True)
class Found:
    billed: list[dict[str, Any]] = field(default_factory=list)
    readings: Readings = field(default_factory=Readings)
    parts: list[dict[str, Any]] = field(default_factory=list)  # the shares behind `billed`, for the record

    @property
    def why(self) -> list[str]:
        return [BILLED_DAYS] * bool(self.billed) + _why(self.readings)

    @property
    def revision(self) -> str | None:
        if not self.why:
            return None
        exact = [[i["bill_id"], i["from"], i["to"], i["multiplied"], sorted(m["id"] for m in i["meters"])] for i in self.billed]
        exact += [[r["meter"]["id"], r["kind"], r["at"], r["amount"]] for r in self.readings.odd]
        return hashlib.sha256(json.dumps(exact).encode()).hexdigest()[:16]

    def api(self) -> dict[str, Any]:
        return {"billed": self.billed, "readings": self.readings.odd, "small": self.readings.small, "unchecked_until": self.readings.unchecked_until,
                "removed": self.readings.removed, "revision": self.revision, "reason_required": bool(self.readings.odd)}

    def refusal(self) -> ApiError:
        return conflict("issue_needs_confirmation", t("before_issue.confirm"), **self.api())

    def check(self, seen: str | None, reason: str | None) -> None:
        """Raises until a person saw exactly this, and wrote why when a reading is unusual."""
        if self.why and self.revision != seen:
            raise self.refusal()
        if self.readings.odd and not (reason or "").strip():
            raise ApiError(422, "issue_reason_required", t("before_issue.reason"), details={"fields": ["reason"]})


def _why(readings: Readings) -> list[str]:
    kinds = {r["kind"] for r in readings.odd}
    return [METER_READING] * bool(kinds - {LOW_LIMIT}) + [METER_LIMIT] * (LOW_LIMIT in kinds)


def _asked_before(kind: BillKind, conn: sqlite3.Connection, readings: Readings) -> Readings:
    """A meter that is far above its limit every day is asked about once: a confirmed bill of any account says that this is its pace. A pace that
    is unusual against that one is asked again."""
    low = {r["meter"]["id"]: r["pace"] for r in readings.odd if r["kind"] == LOW_LIMIT}
    known = set()
    for meter_id, pace in low.items():
        rows = conn.execute(f"SELECT details_json FROM {kind.events_table} WHERE action = ? AND details_json LIKE ?", (same_days.CONFIRMED, f'%"{meter_id}"%')).fetchall()
        if any(r["meter_id"] == meter_id and r["kind"] == LOW_LIMIT and pace <= meter_pace.TIMES * r["pace"] for row in rows for r in json.loads(row["details_json"]).get("readings", ())):
            known.add(meter_id)
    if not known:
        return readings
    settled = [r for r in readings.odd if r["kind"] == LOW_LIMIT and r["meter"]["id"] in known]
    return replace(readings, odd=[r for r in readings.odd if r not in settled], small=readings.small + settled)


def look(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any], readings: Readings) -> Found:
    """`readings` are those of the computation (Computed.readings), read before the write lock."""
    billed, parts = same_days.billed(kind, conn, bill, snapshot)
    return Found(billed, _asked_before(kind, conn, readings), parts)


def preview(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, provider: Any) -> Found:
    """What the issue dialog says. Nothing about a bill that is not a draft, or that cannot be issued at all: there the click says why."""
    from . import bill_ledger as bl

    if bill["state"] != "draft":
        return Found()
    try:
        bl.refuse_days(kind, conn, bill)
    except ApiError:
        return Found()
    snapshot = json.loads(bill["snapshot_json"])
    readings = bill_removed.look(kind, conn, bill, snapshot, provider)
    for r in readings.odd:  # what was taken off the same jump in another bill is offered here too
        jump = readings.jumps.get((r["meter"]["id"], r["at"]))
        r["take_off"] = (bill_removed.suggested(kind, conn, r["meter"]["id"], jump) or r["take_off"]) if jump else None
    return look(kind, conn, bill, snapshot, readings)


def record(kind: BillKind, conn: sqlite3.Connection, bill_id: str, found: Found, actor: Any, request_id: str | None, reason: str | None = None) -> None:
    """The bill was issued. The days that could not be checked, in its events; and when it was issued although something was told, who, when and
    why, in its events and in the audit log. Numbers and ids, no names: the audit log says that a reason was written, and the bill has it."""
    from . import bill_ledger as bl

    if found.readings.unchecked_until:
        bl.event(kind, conn, bill_id, UNCHECKED, actor, {"until": found.readings.unchecked_until})
    if not found.why:
        return
    bills = [{"id": i["bill_id"], "number": i["number"]} for i in found.billed]
    odd = found.readings.odd
    said = {"bills": [b for n, b in enumerate(bills) if b not in bills[:n]],
            "readings": [{"meter_id": r["meter"]["id"], "kind": r["kind"], "at": r["at"], "amount": r["amount"], "count": r["count"], "pace": r["pace"]}
                         for r in sorted(odd, key=lambda r: r["kind"] != LOW_LIMIT)[:KEPT_LINES]]}
    if len(odd) > KEPT_LINES:
        said["more_readings"] = len(odd) - KEPT_LINES
    why = (reason or "").strip() if odd else ""
    bl.event(kind, conn, bill_id, same_days.CONFIRMED, actor, {**said, "parts": found.parts, **({"reason": why} if why else {})})
    bl.audit(kind, conn, actor, f"bill.{same_days.CONFIRMED}", bill_id, request_id, {**said, **({"reason_written": True} if why else {})})


def hold(kind: BillKind, conn: sqlite3.Connection, bill_id: str, found: Found, climb: bool = False) -> str:
    """An automatic bill stays a draft: the first reason, which the notice says. `climb`: a doubtful climb is one of them."""
    from . import bill_ledger as bl

    why = [*found.why, *[CLIMB] * climb]
    bl.event(kind, conn, bill_id, HELD, None, {"why": why})
    return waits_for(kind, conn, bl.get_bill(kind, conn, bill_id)) or why[0]


def tell_climbs(kind: BillKind, conn: sqlite3.Connection, bill_id: str, found: Found) -> None:
    """An automatic bill was issued although a meter climbed and fell: its events say so."""
    from . import bill_ledger as bl

    for r in [r for r in found.readings.small if r["kind"] == "climbed"][:KEPT_LINES]:
        bl.event(kind, conn, bill_id, CLIMB_TOLD, None, {"meter": r["meter"]["name"], kind.quantity: r["amount"], "day": r["day"], "last_day": r["last_day"]})


def _last(kind: BillKind, conn: sqlite3.Connection, bill_id: str, action: str) -> dict[str, Any]:
    row = conn.execute(f"SELECT details_json FROM {kind.events_table} WHERE bill_id = ? AND action = ? ORDER BY rowid DESC LIMIT 1", (bill_id, action)).fetchone()
    return json.loads(row["details_json"]) if row else {"why": []}


def _waits(kind: BillKind, conn: sqlite3.Connection, bill_id: str) -> dict[str, Any]:
    """What the last computation left to wait for, and the climb that the automatic run held the bill for since."""
    said: dict[str, Any] = {"why": []}
    for action, details in conn.execute(f"SELECT action, details_json FROM {kind.events_table} WHERE bill_id = ? AND action IN (?, ?) ORDER BY rowid", (bill_id, WAITS, HELD)).fetchall():
        d = json.loads(details)
        if action == WAITS:
            said = d
        elif CLIMB in d["why"]:
            said = {**said, "why": [*said["why"], CLIMB]}
    return said


def drafted(kind: BillKind, conn: sqlite3.Connection, readings: Readings) -> list[str]:
    """What a draft with these readings waits for."""
    return _why(_asked_before(kind, conn, readings))


def note(kind: BillKind, conn: sqlite3.Connection, bill_id: str, readings: Readings) -> None:
    """A draft was computed. What it will wait for is kept in its history, so that a list of bills never reads the meters."""
    from . import bill_ledger as bl

    readings = _asked_before(kind, conn, readings)
    climb = readings.doubtful and CLIMB in _last(kind, conn, bill_id, HELD)["why"]
    said: dict[str, Any] = {"why": [*_why(readings), *[CLIMB] * climb]}
    if readings.odd and len(readings.jumps) == len(readings.odd):  # nothing but jumps, which the bill before may have taken off
        said["jumps"] = [[meter_id, *jump.steps] for (meter_id, _at), jump in sorted(readings.jumps.items())]
    if said != _waits(kind, conn, bill_id):
        bl.event(kind, conn, bill_id, WAITS, None, said)


def waits_for(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row) -> str | None:
    """Why a draft waits. What other bills say is asked again now: one with the same days may have been cancelled since."""
    return waiting(kind, conn, bill)["waits_for"]


def waiting(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row) -> dict[str, Any]:
    """`waits_for`, and the period of the bill it waits for when it is one (for a summary of a bill)."""
    def said(why: str | None, other: sqlite3.Row | None = None) -> dict[str, Any]:
        return {"waits_for": why, "waits_for_period": {"from": other["period_start"], "to": (dt.date.fromisoformat(other["period_end"]) - dt.timedelta(days=1)).isoformat()} if other is not None else None}

    if bill["state"] != "draft":
        return said(None)
    if bill["origin"] == "auto" and BILLED_DAYS in _last(kind, conn, bill["id"], HELD)["why"] and same_days.billed(kind, conn, bill, json.loads(bill["snapshot_json"]))[0]:
        return said(BILLED_DAYS)
    last = _waits(kind, conn, bill["id"])
    if "jumps" in last:
        if bill_removed.done(kind, conn, bill, last["jumps"]):
            return said(CLIMB if CLIMB in last["why"] else None)
        other = bill_removed.by(kind, conn, bill, last["jumps"])
        if other is not None:
            return said(PREVIOUS_BILL, other)
    return said(next(iter(last["why"]), None))
