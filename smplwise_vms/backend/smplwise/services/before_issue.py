"""BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: what a person decides on before a bill is issued, electricity and water.

Two things are told: other issued bills that charge the same meter for the same days (services/bill_same_days.py), and a step of a meter that
was not an ordinary reading (services/bill_readings.py). Nothing is refused for good: whoever manages the bills sees it and decides, for an
unusual reading with a reason, and `record` keeps who, when and why. `revision` names exactly what was told, so whatever changed between the
look and the click is seen too. `check` stands inside the issue itself (bill_ledger.seal), so no way of issuing a bill passes by it.

The automatic generation never decides alone: its bill stays a draft, and `waits_for` says why, as on every draft with an unusual reading. So
does one in which something unexpected went wrong (`failed`). A reading that the meter itself settled is no reason any more (`settle`).
Days that could not be checked, and jumps that are ordinary for the meter, are told and stop nothing.

BILL-NO-PAY-DETAILS-2830: while nobody wrote how to pay, a draft that asks for money says so (`pay_missing`). It is told, and it is no part of `revision`.

WATER-CLIMB-WARN-2810: a doubtful climb stops no person either. An automatic bill stays a draft when it is more than a tenth of the bill, unless the settings say
otherwise (water_settings.HOLD_CLIMB; `auto.hold_climb` of the billing settings for electricity, ELEC-CLIMB-WARN-2810); one that is issued with a climb keeps it in its events, because nobody saw the warning.

BILL-VOID-AFTER-PAID-2820: a payment that was marked on a bill for the same days, and whose bills were all voided, is told too: the new bill asks for its whole sum.

WATER-PART-MEASURED-HOLD-2830: an automatic water bill with a meter that was measured for a part of the period waits in the same way (water_settings.HOLD_PART)."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import sqlite3
from collections.abc import Callable, Generator, Mapping
from dataclasses import dataclass, field, replace
from decimal import Decimal
from typing import TYPE_CHECKING, Any

from ..errors import ApiError, conflict
from ..i18n import register, t
from . import bill_catch_up, bill_neighbours, bill_part_measured, bill_readings, bill_removed, bill_rounds, bill_unbilled, how_to_pay, meter_pace
from . import bill_same_days as same_days
from .bill_readings import LOW_LIMIT, OPENING, SILENT, Readings

if TYPE_CHECKING:
    from .bill_ledger import BillKind

log = logging.getLogger("smplwise.before_issue")

HELD = "auto_held"  # the event of an automatic bill that stayed a draft
WAITS = "reading_waits"  # the event of a draft with an unusual reading, however it was made; with an empty list: not any more
UNCHECKED = "readings_unchecked"  # the event of an issued bill with days whose readings were deleted already
BILLED_DAYS, METER_READING, METER_LIMIT = "billed_days", "meter_reading", "meter_limit"
METER_SILENT = "meter_silent"  # BILL-SUBTRACTED-SILENT-2820: a meter that the formula takes off did not report, so the bill may be too high
CLIMB = "meter_climb"  # WATER-CLIMB-WARN-2810: only of an automatic bill that was held for it
PART = "part_measured"  # WATER-PART-MEASURED-HOLD-2830: the same, for a meter that was measured for a part of the period
OF_THE_RUN = (CLIMB, PART)  # what only the automatic run holds a bill for
CLIMB_TOLD = "climb_told"  # the event of a bill that was issued automatically with a doubtful climb, one for each meter
PREVIOUS_BILL = "previous_bill"  # BILL-JUMP-REMOVE-2800: its jump was taken off the draft before it, and leaves this one too once that one is issued
PAYMENT_MARKED = "payment_marked"  # BILL-VOID-AFTER-PAID-2820: its days were paid by a bill that was voided since
AUTO_FAILED = "auto_failed"  # something unexpected went wrong while the bill was issued automatically: a person issues it
KEPT_LINES = 20  # of the readings, in the history of a bill and in the audit log

register("before_issue", {
    "confirm": ("לפני ההנפקה יש מה לראות: ימים שכבר חויבו בחשבון אחר, תשלום שכבר סומן, או קריאה חריגה של מונה. יש לעבור על הרשימה ולהחליט.",
                "There is something to see before the bill is issued: days already billed in another bill, a payment that was already marked, or an unusual reading of a meter. Look at the list and decide."),
    "reason": ("יש לכתוב למה מנפיקים את החשבון למרות הקריאה החריגה.", "Write why the bill is issued although a reading of the meter is unusual."),
    "reason_silent": ("יש לכתוב למה מנפיקים את החשבון למרות שמונה שמוחסר בו לא דיווח.", "Write why the bill is issued although a meter that it subtracts did not report."),
})


@dataclass(frozen=True)
class Found:
    billed: list[dict[str, Any]] = field(default_factory=list)
    readings: Readings = field(default_factory=Readings)
    parts: list[dict[str, Any]] = field(default_factory=list)  # the shares behind `billed`, for the record
    hours: list[dict[str, Any]] = field(default_factory=list)  # around a turnover, on nobody's bill (bill_unbilled): told, and stop nothing
    also: list[dict[str, Any]] = field(default_factory=list)  # BILL-JUMP-MIDNIGHT-2810: issued bills with another decision about the same jump; told, and not asked about
    payments: list[dict[str, Any]] = field(default_factory=list)  # BILL-VOID-AFTER-PAID-2820: marked as paid, and no bill in force remembers it
    also_unchecked: bool = False  # the bills beside an issued one could not be compared: unknown, which is not "none", and says nothing of `payments`
    draft: bool = True  # an issued bill has nothing left to decide on: what is said of it is said before its void
    pay_missing: bool = False  # BILL-NO-PAY-DETAILS-2830: the tenant will not see how to pay it; told, and not asked about
    named: frozenset[str] | None = None  # CUSTOMER-ROLE-BUILDING-2810: the accounts whose bills the caller reads; None: every one

    @property
    def why(self) -> list[str]:
        return [BILLED_DAYS] * bool(self.billed) + [PAYMENT_MARKED] * bool(self.payments and self.draft) + _why(self.readings)

    @property
    def revision(self) -> str | None:
        if not self.why:
            return None
        exact = [[i["bill_id"], i["from"], i["to"], i["multiplied"], sorted(m["id"] for m in i["meters"])] for i in self.billed]
        exact += [[r["meter"]["id"], r["kind"], r["at"], r["amount"]] for r in self.readings.odd]
        exact += [[p["number"], p["total"], p["on"]] for p in self.payments]
        return hashlib.sha256(json.dumps(exact).encode()).hexdigest()[:16]

    def api(self) -> dict[str, Any]:
        return {"billed": _nameless(self.billed, self.named), "readings": self.readings.odd, "small": self.readings.small, "unchecked_until": self.readings.unchecked_until,
                "removed": self.readings.removed, "unbilled_hours": self.hours, "revision": self.revision, "reason_required": bool(self.readings.odd), "also": self.also,
                **({"payments": self.payments} if self.payments else {}),
                **({"also_unchecked": True} if self.also_unchecked else {}), "pay_missing": self.pay_missing}

    def refusal(self) -> ApiError:
        return conflict("issue_needs_confirmation", t("before_issue.confirm"), **self.api())

    def check(self, seen: str | None, reason: str | None) -> None:
        """Raises until a person saw exactly this, and wrote why when a reading is unusual."""
        if self.why and self.revision != seen:
            raise self.refusal()
        if self.readings.odd and not (reason or "").strip():
            raise ApiError(422, "issue_reason_required", t("before_issue.reason_silent" if {r["kind"] for r in self.readings.odd} <= {SILENT, OPENING} else "before_issue.reason"), details={"fields": ["reason"]})


def _nameless(billed: list[dict[str, Any]], named: frozenset[str] | None) -> list[dict[str, Any]]:
    """The same days and meters. A bill the caller does not read is told without whose it is, and `bill_id` only tells such bills apart."""
    if named is None:
        return billed
    other = {b: f"other-{n}" for n, b in enumerate(dict.fromkeys(i["bill_id"] for i in billed if i["account_id"] not in named), 1)}
    return [i if i["bill_id"] not in other else
            {**i, "bill_id": other[i["bill_id"]], "account_id": "", "account_name": "", "customer": {"id": "", "customer_number": "", "name": ""}, "number": ""} for i in billed]


def as_read(kind: BillKind, conn: sqlite3.Connection, action: str, details: dict[str, Any] | None, named: frozenset[str] | None) -> dict[str, Any] | None:
    """The details of an event of a bill, for a caller who reads the bills of `named` alone (None: every one)."""
    if named is None or action != same_days.CONFIRMED or not details:
        return details
    bills = details.get("bills") or []
    account = dict(conn.execute(f"SELECT id, account_id FROM {kind.table} WHERE id IN ({','.join('?' * len(bills))})", [b["id"] for b in bills]).fetchall())
    return {**{k: v for k, v in details.items() if k != "parts"},
            "bills": [b if account.get(b["id"]) in named else {"id": f"other-{n}", "number": ""} for n, b in enumerate(bills, 1)]}


def _why(readings: Readings) -> list[str]:
    kinds = {r["kind"] for r in readings.odd}
    return [METER_SILENT] * bool(kinds & {SILENT, OPENING}) + [METER_READING] * bool(kinds - {LOW_LIMIT, SILENT, OPENING}) + [METER_LIMIT] * (LOW_LIMIT in kinds)


def _asked_before(kind: BillKind, conn: sqlite3.Connection, readings: Readings) -> Readings:
    """A meter that is far above its limit every day is asked about once: a confirmed bill in force, of any account, says that this is its pace. A
    pace that is unusual against that one is asked again."""
    low = {r["meter"]["id"]: r["pace"] for r in readings.odd if r["kind"] == LOW_LIMIT}
    known = set()
    for meter_id, pace in low.items():
        rows = conn.execute(f"SELECT bill_id, details_json FROM {kind.events_table} WHERE action = ? AND details_json LIKE ?", (same_days.CONFIRMED, f'%"{meter_id}"%')).fetchall()
        if any(r["meter_id"] == meter_id and r["kind"] == LOW_LIMIT and pace <= meter_pace.TIMES * r["pace"] and same_days.in_force(kind, conn, row["bill_id"])
               for row in rows for r in json.loads(row["details_json"]).get("readings", ())):
            known.add(meter_id)
    if not known:
        return readings
    settled = [r for r in readings.odd if r["kind"] == LOW_LIMIT and r["meter"]["id"] in known]
    return replace(readings, odd=[r for r in readings.odd if r not in settled], small=readings.small + settled)


def look(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any], readings: Readings, hours: list[dict[str, Any]] | None = None,
         named: frozenset[str] | None = None) -> Found:
    """`readings` are those of the computation (Computed.readings), read before the write lock, and so are `hours`. `named`: as in `Found`."""
    from . import bill_ledger as bl

    billed, parts = same_days.billed(kind, conn, bill, snapshot)
    return Found(billed, _asked_before(kind, conn, readings), parts, hours or [], payments=bl.payments_left(kind, conn, bill), named=named)


def _pay_missing(conn: sqlite3.Connection, snapshot: Mapping[str, Any]) -> bool:
    """The bill asks for money, and there is not one word on how to pay it. As `how_to_pay.for_paper`, but for `pay_on_paper`: details that the
    settings keep off the paper were written."""
    from . import bill_credit, energy_billing as eb  # the billing settings, one for both utilities

    before = snapshot.get("paid_before")
    asks = Decimal(bill_credit.asked(snapshot)) > 0 and (before is None or "to_pay" in before)
    return asks and how_to_pay.told(eb.read_settings(conn)["how_to_pay"]) is None


def preview(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, provider: Any, compute: bill_neighbours.Compute, corrects: bool, *,
            named: frozenset[str] | None = None) -> Found:
    """What the issue dialog says. Nothing about a draft that cannot be issued at all: there the click says why. Of an issued bill only `also`, which
    names another bill only to whoever corrects bills everywhere (`corrects`), and the payment that nothing remembers once it is voided."""
    from . import bill_ledger as bl

    if bill["state"] != "draft":
        payments = bl.payments_left(kind, conn, bill)
        try:
            return Found(also=bill_neighbours.also(kind, conn, bill, provider, compute, corrects), payments=payments, draft=False)
        except Exception:  # it reads the meters again; whether there is a payment is known without them, and has to be said before the void
            log.exception("the bills beside an issued bill were not checked", extra={"bill_id": bill["id"]})
            return Found(payments=payments, also_unchecked=True, draft=False)
    try:
        bl.refuse_days(kind, conn, bill)
    except ApiError:
        return Found()
    snapshot = json.loads(bill["snapshot_json"])
    readings = bill_removed.look(kind, conn, bill, snapshot, provider)
    for r in readings.odd:  # what was taken off the same jump in another bill is offered here too
        jump = readings.jumps.get((r["meter"]["id"], r["at"]))
        r["take_off"] = (bill_removed.suggested(kind, conn, r["meter"]["id"], jump) or r["take_off"]) if jump else None
    bill_neighbours.decided(kind, conn, readings.removed, corrects)
    hours = bill_unbilled.read(kind, conn, provider, bill, snapshot, named=named, compute=compute)
    return replace(look(kind, conn, bill, snapshot, readings, hours, named), also=bill_neighbours.also(kind, conn, bill, provider, compute, corrects),
                   pay_missing=_pay_missing(conn, snapshot))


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
    if found.payments:
        said["payments"] = found.payments
    if len(odd) > KEPT_LINES:
        said["more_readings"] = len(odd) - KEPT_LINES
    why = (reason or "").strip() if odd else ""
    bl.event(kind, conn, bill_id, same_days.CONFIRMED, actor, {**said, "parts": found.parts, **({"reason": why} if why else {})})
    bl.audit(kind, conn, actor, f"bill.{same_days.CONFIRMED}", bill_id, request_id, {**said, **({"reason_written": True} if why else {})})


def hold(kind: BillKind, conn: sqlite3.Connection, bill_id: str, found: Found, climb: bool = False, part: bool = False) -> str:
    """An automatic bill stays a draft: the first reason, which the notice says. `climb`, `part`: a doubtful climb, or a meter measured for a part of the period, is one of them."""
    from . import bill_ledger as bl

    why = [*found.why, *[CLIMB] * climb, *[PART] * part]
    bl.event(kind, conn, bill_id, HELD, None, {"why": why})
    return waits_for(kind, conn, bl.get_bill(kind, conn, bill_id)) or why[0]


def tell_climbs(kind: BillKind, conn: sqlite3.Connection, bill_id: str, found: Found) -> None:
    """An automatic bill was issued although a meter climbed and fell: its events say so."""
    from . import bill_ledger as bl

    for r in [r for r in found.readings.small if r["kind"] == "climbed"][:KEPT_LINES]:
        bl.event(kind, conn, bill_id, CLIMB_TOLD, None, {"meter": r["meter"]["name"], kind.quantity: r["amount"], "day": r["day"], "last_day": r["last_day"]})


def failed(kind: BillKind, conn: sqlite3.Connection, bill_id: str) -> str:
    """An automatic bill stays a draft because something unexpected went wrong in it."""
    from . import bill_ledger as bl

    bl.event(kind, conn, bill_id, HELD, None, {"why": [AUTO_FAILED]})
    return AUTO_FAILED


def _last(kind: BillKind, conn: sqlite3.Connection, bill_id: str, action: str) -> dict[str, Any]:
    row = conn.execute(f"SELECT details_json FROM {kind.events_table} WHERE bill_id = ? AND action = ? ORDER BY rowid DESC LIMIT 1", (bill_id, action)).fetchone()
    return json.loads(row["details_json"]) if row else {"why": []}


def _waits(kind: BillKind, conn: sqlite3.Connection, bill_id: str) -> dict[str, Any]:
    """What the last computation left to wait for, and what the automatic run alone held the bill for since."""
    said: dict[str, Any] = {"why": []}
    for action, details in conn.execute(f"SELECT action, details_json FROM {kind.events_table} WHERE bill_id = ? AND action IN (?, ?) ORDER BY rowid", (bill_id, WAITS, HELD)).fetchall():
        d = json.loads(details)
        if action == WAITS:
            said = d
        else:
            said = {**said, "why": [*said["why"], *[x for x in d["why"] if x in OF_THE_RUN]]}
    return said


def drafted(kind: BillKind, conn: sqlite3.Connection, readings: Readings) -> list[str]:
    """What a draft with these readings waits for."""
    return _why(_asked_before(kind, conn, readings))


def _changed(kind: BillKind, conn: sqlite3.Connection, bill_id: str, readings: Readings) -> dict[str, Any] | None:
    """What a draft with these readings waits for, when that is not what its history says."""
    readings = _asked_before(kind, conn, readings)
    held = _last(kind, conn, bill_id, HELD)["why"]
    climb = readings.doubtful and CLIMB in held
    part = PART in held and bool(bill_part_measured.meters(json.loads(conn.execute(f"SELECT snapshot_json FROM {kind.table} WHERE id = ?", (bill_id,)).fetchone()[0])))
    said: dict[str, Any] = {"why": [*_why(readings), *[CLIMB] * climb, *[PART] * part]}
    asked = {(r["meter"]["id"], r["at"]) for r in readings.odd}
    jumps = [[meter_id, *jump.steps] for (meter_id, at), jump in sorted(readings.jumps.items()) if (meter_id, at) in asked]  # a completion that is only told is not asked about
    if readings.odd and len(jumps) == len(readings.odd):  # nothing but jumps, which the bill before may have taken off
        said["jumps"] = jumps
    return said if said != _waits(kind, conn, bill_id) else None


def note(kind: BillKind, conn: sqlite3.Connection, bill_id: str, readings: Readings) -> None:
    """The meters of a draft were read. What it waits for is kept in its history, so that a list of bills never reads the meters."""
    from . import bill_ledger as bl

    said = _changed(kind, conn, bill_id, readings)
    if said is not None:
        bl.event(kind, conn, bill_id, WAITS, None, said)


def settle(kind: BillKind, db: Any, provider: Callable[[sqlite3.Connection], Any], log: logging.Logger) -> None:
    bill_rounds.whole(settling(kind, db, provider, log))


def settling(kind: BillKind, db: Any, provider: Callable[[sqlite3.Connection], Any], log: logging.Logger) -> Generator[None, None, None]:
    """The meters of the drafts that wait for a reading are read again: a held reading is settled by the next one, a limit is corrected in the
    settings of the meter, and nobody computes the draft again for that. Only what it waits for is kept: an issue computes the amount anyway.
    A draft with days whose readings were deleted goes on waiting: a reading that is not there any more was not settled. METER-REPLAY-2820: a draft that
    waits for a reading, and has one that this version asks about by itself, is not computed as in 2.81.0 as well: it would wait all the same.
    Not when a meter that is taken off reports by now, or stopped: the draft then says something else.
    BILLS-TIME-BUDGET-2830: a pause before every draft (services/bill_rounds.py)."""
    with db.connection(mode="read", label=f"{kind.name}.waiting.scan") as rconn:
        waiting_now = [r["id"] for r in rconn.execute(
            f"""SELECT b.id FROM {kind.table} b WHERE b.state = 'draft' AND json_array_length((SELECT e.details_json FROM {kind.events_table} e
                  WHERE e.bill_id = b.id AND e.action = ? ORDER BY e.rowid DESC LIMIT 1), '$.why') > 0 ORDER BY b.created_at""", (WAITS,)).fetchall()]
    for bill_id in waiting_now:
        yield
        try:
            with db.connection(mode="read", label=f"{kind.name}.waiting.read") as rconn:
                bill = rconn.execute(f"SELECT * FROM {kind.table} WHERE id = ?", (bill_id,)).fetchone()
                if bill is None:
                    continue
                taken = bill_removed.elsewhere(kind, rconn, bill["account_id"], bill_id, bill["replaces_bill_id"])  # as the computation reads it
                said = _waits(kind, rconn, bill_id)
                kept = METER_READING in said["why"] and "jumps" not in said  # a jump may be off the bill before, and a limit may have been approved
                readings = bill_readings.read(kind, provider(rconn), json.loads(bill["snapshot_json"]), elsewhere=taken,
                                              first=bill_removed.first(kind, rconn, bill["account_id"], dt.date.fromisoformat(bill["period_start"])),
                                              hold_catch_up=bill_catch_up.choice(kind, rconn).hold,
                                              enough=lambda r, kept=kept, why=said["why"]: kept and set(_why(r)) - {METER_LIMIT} == set(why) & {METER_SILENT, METER_READING}
                                              and any(x["kind"] not in (LOW_LIMIT, "jump", SILENT, OPENING) for x in r.odd))
                if readings is None or readings.unchecked_until or _changed(kind, rconn, bill_id, readings) is None:
                    continue
            with db.connection(label=f"{kind.name}.waiting.write") as conn:
                if conn.execute(f"SELECT 1 FROM {kind.table} WHERE id = ? AND state = 'draft' AND row_version = ?", (bill_id, bill["row_version"])).fetchone():
                    note(kind, conn, bill_id, readings)
        except Exception:  # noqa: BLE001 - one draft never stops the others, and it goes on waiting
            log.warning(f"the readings of a waiting {kind.log_word}draft could not be read again", exc_info=True)


def waits_for(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row) -> str | None:
    """Why a draft waits. What other bills say is asked again now: one with the same days may have been cancelled since."""
    return waiting(kind, conn, bill)["waits_for"]


def waiting(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row) -> dict[str, Any]:
    """`waits_for`, and the period of the bill it waits for when it is one (for a summary of a bill)."""
    from . import bill_ledger as bl

    def said(why: str | None, other: sqlite3.Row | None = None) -> dict[str, Any]:
        return {"waits_for": why, "waits_for_period": {"from": other["period_start"], "to": (dt.date.fromisoformat(other["period_end"]) - dt.timedelta(days=1)).isoformat()} if other is not None else None}

    if bill["state"] != "draft":
        return said(None)
    held = _last(kind, conn, bill["id"], HELD)["why"] if bill["origin"] == "auto" else []
    otherwise = AUTO_FAILED if AUTO_FAILED in held else None  # what a person has to approve is said first
    if BILLED_DAYS in held and same_days.billed(kind, conn, bill, json.loads(bill["snapshot_json"]))[0]:
        return said(BILLED_DAYS)
    if PAYMENT_MARKED in held and bl.payments_left(kind, conn, bill):
        return said(PAYMENT_MARKED)
    last = _waits(kind, conn, bill["id"])
    if "jumps" in last:
        if bill_removed.done(kind, conn, bill, last["jumps"]):
            return said(next((x for x in last["why"] if x in OF_THE_RUN), otherwise))
        other = bill_removed.by(kind, conn, bill, last["jumps"])
        if other is not None:
            return said(PREVIOUS_BILL, other)
    return said(next(iter(last["why"]), otherwise))
