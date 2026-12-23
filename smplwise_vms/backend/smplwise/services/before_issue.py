"""BILL-SAME-DAYS-WARN-2800: what a person is told before a bill is issued, electricity and water.

Two things are told: other issued bills that charge the same meter for the same days (services/bill_same_days.py), and a step of a meter that
was not an ordinary reading (services/bill_readings.py). Nothing is refused for good: the person sees it and decides, and `record` keeps who
and when. `revision` names exactly what was told, so whatever changed between the look and the click is seen too. The automatic generation
never decides alone: its bill stays a draft, and `waits_for` says why. Days that could not be checked are told and kept too, and stop
nothing."""
from __future__ import annotations

import hashlib
import json
import sqlite3
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any

from ..errors import ApiError, conflict
from ..i18n import register, t
from . import bill_readings
from . import bill_same_days as same_days
from .bill_readings import Readings

if TYPE_CHECKING:
    from .bill_ledger import BillKind

HELD = "auto_held"  # the event of an automatic bill that stayed a draft
UNCHECKED = "readings_unchecked"  # the event of an issued bill with days whose readings were deleted already
BILLED_DAYS, METER_READING = "billed_days", "meter_reading"

register("before_issue", {
    "confirm": ("לפני ההנפקה יש מה לראות: ימים שכבר חויבו בחשבון אחר, או קריאה חריגה של מונה. יש לעבור על הרשימה ולהחליט.",
                "There is something to see before the bill is issued: days already billed in another bill, or an unusual reading of a meter. Look at the list and decide."),
})


@dataclass(frozen=True)
class Found:
    billed: list[dict[str, Any]] = field(default_factory=list)
    readings: Readings = field(default_factory=Readings)
    parts: list[dict[str, Any]] = field(default_factory=list)  # the shares behind `billed`, for the record

    @property
    def why(self) -> list[str]:
        return [BILLED_DAYS] * bool(self.billed) + [METER_READING] * bool(self.readings.odd)

    @property
    def revision(self) -> str | None:
        if not self.why:
            return None
        exact = [[i["bill_id"], i["from"], i["to"], i["multiplied"], sorted(m["id"] for m in i["meters"])] for i in self.billed]
        exact += [[r["meter"]["id"], r["kind"], r["at"], r["amount"]] for r in self.readings.odd]
        return hashlib.sha256(json.dumps(exact).encode()).hexdigest()[:16]

    def api(self) -> dict[str, Any]:
        return {"billed": self.billed, "readings": self.readings.odd, "unchecked_until": self.readings.unchecked_until, "revision": self.revision}

    def refusal(self) -> ApiError:
        return conflict("issue_needs_confirmation", t("before_issue.confirm"), **self.api())


def look(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any], readings: Readings) -> Found:
    """`readings` are bill_readings.read, before the write lock."""
    billed, parts = same_days.billed(kind, conn, bill, snapshot)
    return Found(billed, readings, parts)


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
    return look(kind, conn, bill, snapshot, bill_readings.read(kind, provider, snapshot))


def record(kind: BillKind, conn: sqlite3.Connection, bill_id: str, found: Found, actor: Any, request_id: str | None) -> None:
    """The bill was issued. The days that could not be checked, in its events; and when it was issued although something was told, who and when,
    in its events and in the audit log. Numbers and ids, no names."""
    from . import bill_ledger as bl

    if found.readings.unchecked_until:
        bl.event(kind, conn, bill_id, UNCHECKED, actor, {"until": found.readings.unchecked_until})
    if not found.why:
        return
    bills = [{"id": i["bill_id"], "number": i["number"]} for i in found.billed]
    said = {"bills": [b for n, b in enumerate(bills) if b not in bills[:n]],
            "readings": [{"meter_id": r["meter"]["id"], "kind": r["kind"], "at": r["at"], "amount": r["amount"]} for r in found.readings.odd]}
    bl.event(kind, conn, bill_id, same_days.CONFIRMED, actor, {**said, "parts": found.parts})
    bl.audit(kind, conn, actor, f"bill.{same_days.CONFIRMED}", bill_id, request_id, said)


def hold(kind: BillKind, conn: sqlite3.Connection, bill_id: str, found: Found) -> str:
    """An automatic bill stays a draft: the first reason, which the notice says."""
    from . import bill_ledger as bl

    bl.event(kind, conn, bill_id, HELD, None, {"why": found.why})
    return found.why[0]


def waits_for(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row) -> str | None:
    """Why an automatic bill is still a draft. The billed days are asked again now: the other bill may have been cancelled since."""
    if bill["state"] != "draft" or bill["origin"] != "auto":
        return None
    held = conn.execute(f"SELECT details_json FROM {kind.events_table} WHERE bill_id = ? AND action = ? ORDER BY rowid DESC LIMIT 1", (bill["id"], HELD)).fetchone()
    why = json.loads(held["details_json"])["why"] if held else []
    if BILLED_DAYS in why and same_days.billed(kind, conn, bill, json.loads(bill["snapshot_json"]))[0]:
        return BILLED_DAYS
    return METER_READING if METER_READING in why else None
