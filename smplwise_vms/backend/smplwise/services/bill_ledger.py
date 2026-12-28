"""CR-BILL-LEDGER-A-2436 (code review 04:F04): the lifecycle of a sealed bill, written once for electricity and water.

A bill is a sealed money document; electricity (`energy_bills`) and water (`water_bills`) share one number space and one lifecycle. Until
this module the lifecycle was written twice (services/energy_billing.py and services/water_billing.py), differing only by table name,
quantity column and audit prefix - so a fix made on one side only was a real risk. Each kind is now a `BillKind` record, a module constant
of its own service; table and column names come from those two constants and never from input.

Carried over literally from the two copies: the text of every statement and their order, the audit actions
(`energy.bill.*` / `infra.water.bill.*`), the bill events, the error codes and their Hebrew messages. The public names of
energy_billing / water_billing stay as thin wrappers, so routers and tests do not change. Proof: tests/test_bill_ledger_cross_kind.py
(golden statement traces recorded from the two copies before the move).

Step A (CR-BILL-LEDGER-A-2436): the marks (sent / paid), the void, the correction check, then the numbering and the seal.
Step B (CR-BILL-LEDGER-B-2438): the drafts (insert, recalculate, delete, the carried end points), the automatic generation, retention, and
the one read of an account's bills for its history (code review 04:F26). Proof: tests/test_bill_ledger_lifecycle_b.py (golden traces of
drafts, automatic-generation passes and retention recorded from the two copies before the move). The janitor throttles stay in their
modules (their state is per module and the water one is behind the module switch)."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
from collections.abc import Callable, Generator, Iterable, Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from itertools import pairwise
from pathlib import Path
from typing import Any

from ..audit import audit as _audit_row
from ..db import new_id, now_iso
from ..errors import ApiError, conflict, not_found
from . import account_span, bill_gaps
from . import before_issue
from . import bill_removed
from . import bill_rounds
from . import energy_periods as per
from . import energy_pricing as px
from .energy_consumption import QUARTER_S, data_until, quarter
from ..error_text import tpl
from ..i18n import Msg, register, t
from ..sysnote import note as sysnote

register("bill_ledger", {
    "period_not_over": ("התקופה עוד לא הסתיימה; אפשר להנפיק רק אחרי סופה.", "The period is not over yet. The bill can be issued only after it ends."),
    "hour_not_over": ("אפשר להנפיק את החשבון האחרון מהשעה {at}, כשרבע השעה של ההחלפה יסתיים.",
                      "The last bill can be issued from {at}, when the quarter of an hour of the turnover is over."),
    "meter_not_reported": ("עוד לא התקבלה קריאה אחרי ההחלפה: {names}. אפשר להנפיק אחרי הקריאה הבאה, או ממחר.",
                           "No reading was received since the turnover: {names}. The bill can be issued after the next reading, or from tomorrow."),
})

DETAILS = ("address", "phone", "email", "tax_id")  # what a bill prints about its customer beside the name


@dataclass(frozen=True)
class BillKind:
    """One kind of sealed bill. Every name here is a constant of the owning service module, never input."""

    name: str                  # "energy" / "water"
    table: str                 # the bills table
    events_table: str          # the bill events table
    quantity: str              # the quantity column of the bills table (and the attribute of the computation): "kwh" / "m3"
    resource_type: str         # the audit resource type: "energy_bill" / "water_bill"
    audit_prefix: str          # prepended to "bill.<action>": "energy." / "infra.water."
    state_he: dict[str, str]   # the Hebrew state names used in the messages
    issued_states: tuple[str, ...]
    correction_columns: str    # what the open-correction lookup selects ("*" for electricity, "id" for water - as written before)
    number_tables: tuple[str, ...]  # where the next sequence and a taken number are looked up, in this order (the shared ledger first, then
                               # the bills of EVERY kind: one number space, and a restore to a new installation starts with an empty ledger)
    account_table: str | None  # the account row the seal reads first and names in its audit row (electricity); None = the bill's own
                               # account_id (water) - as written before
    accounts_table: str        # the accounts the automatic generation reads: "energy_accounts" / "water_accounts"
    runs_table: str            # one row per (account, period) of the automatic generation: "energy_auto_runs" / "water_auto_runs"
    account_resource_type: str  # the audit resource of a failed automatic run: "energy_account" / "water_account"
    log_word: str              # in the automatic generation's log lines: "" / "water " ("automatic water bill computation failed")
    pdf_column: str | None     # the stored PDF retention removes with a document: "pdf_path" (electricity) / None (water has none)


# ====================================================================== rows, events, audit

def get_bill(kind: BillKind, conn: sqlite3.Connection, bid: str) -> sqlite3.Row:
    row = conn.execute(f"SELECT * FROM {kind.table} WHERE id = ?", (bid,)).fetchone()
    if not row:
        raise not_found("החשבון הזה לא נמצא.")
    return row


def event(kind: BillKind, conn: sqlite3.Connection, bid: str, action: str, actor: Any | None, details: dict[str, Any] | None = None) -> None:
    conn.execute(f"INSERT INTO {kind.events_table}(id, bill_id, at, action, actor_kind, actor_id, actor_name, details_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                 (new_id(), bid, now_iso(), action, "user" if actor is not None else "system", getattr(actor, "user_id", None),
                  (getattr(actor, "display_name", None) or getattr(actor, "username", None)) if actor is not None else None,
                  json.dumps(details, ensure_ascii=False) if details else None))


def audit(kind: BillKind, conn: sqlite3.Connection, actor: Any | None, action: str, rid: str, request_id: str | None = None,
          details: dict[str, Any] | None = None) -> None:
    """`action` is the kind-free part ("bill.sent"); the row carries `<audit_prefix>bill.sent`."""
    _audit_row(conn, actor=actor, action=f"{kind.audit_prefix}{action}", decision="allowed", resource_type=kind.resource_type, resource_id=rid,
               request_id=request_id, details=details)


# ====================================================================== lifecycle marks

def check_version(row: sqlite3.Row, row_version: int | None) -> None:
    if row_version is not None and row["row_version"] != row_version:
        raise conflict("revision_conflict", "החשבון שונה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["row_version"])


def mark_day(row: sqlite3.Row, at: dt.date | None, today: dt.date, before_issue: bool) -> str:
    """BILL-DATES-CHECK-2830: the day that is written for "sent" and "paid"; none is today, where the account is. A day that has not come yet is refused.
    One before the bill was issued may be true (somebody paid ahead), so it is written once the worker confirmed it (`before_issue`)."""
    at = at or today
    if at > today:
        raise ApiError(422, "bill_day_future", tpl("התאריך הזה עוד לא הגיע. אפשר לרשום עד היום, {day}.", day=_eb()._fmt_date(today)),
                       details={"fields": ["at"], "today": today.isoformat()})
    if row["issue_date"] and at < dt.date.fromisoformat(row["issue_date"]) and not before_issue:
        raise conflict("bill_day_before_issue", tpl("החשבון הונפק רק ב-{day}. כדי לרשום תאריך מוקדם יותר צריך לאשר אותו.",
                                                    day=_eb()._fmt_date(dt.date.fromisoformat(row["issue_date"]))), fields=["at"], issue_date=row["issue_date"])
    return at.isoformat()


def mark_sent(kind: BillKind, conn: sqlite3.Connection, bid: str, at: str, how: str, note: str, actor: Any, request_id: str | None,
              row_version: int | None = None) -> None:
    row = get_bill(kind, conn, bid)
    check_version(row, row_version)
    if row["state"] not in ("issued", "sent"):
        raise conflict("bill_state", tpl("אי אפשר לסמן כנשלח חשבון במצב {state_he}.", state_he=kind.state_he[row['state']]), state=row["state"])
    conn.execute(f"UPDATE {kind.table} SET state = 'sent', sent_at = ?, sent_how = ?, sent_note = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?",
                 (at, how, note, now_iso(), bid))
    event(kind, conn, bid, "sent", actor, {"how": how})
    audit(kind, conn, actor, "bill.sent", bid, request_id, {"how": how})


def mark_paid(kind: BillKind, conn: sqlite3.Connection, bid: str, at: str, reference: str, actor: Any, request_id: str | None,
              row_version: int | None = None) -> None:
    row = get_bill(kind, conn, bid)
    check_version(row, row_version)
    if row["state"] not in ("issued", "sent"):
        raise conflict("bill_state", tpl("אי אפשר לסמן כשולם חשבון במצב {state_he}.", state_he=kind.state_he[row['state']]), state=row["state"])
    conn.execute(f"UPDATE {kind.table} SET state = 'paid', paid_at = ?, paid_ref = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?",
                 (at, reference, now_iso(), bid))
    event(kind, conn, bid, "paid", actor)
    audit(kind, conn, actor, "bill.paid", bid, request_id)


def void_bill(kind: BillKind, conn: sqlite3.Connection, bid: str, reason: str, actor: Any, request_id: str | None,
              row_version: int | None = None) -> None:
    row = get_bill(kind, conn, bid)
    check_version(row, row_version)
    if not reason or not reason.strip():
        raise ApiError(422, "reason_required", "חובה לציין סיבת ביטול.", details={})
    if row["state"] not in ("issued", "sent"):
        raise conflict("bill_state", tpl("אי אפשר לבטל חשבון במצב {state_he}.", state_he=kind.state_he[row['state']]), state=row["state"])
    _credit().release(kind, conn, bid, actor, request_id)
    paid = {"payments": left} if (left := payments_left(kind, conn, row)) else {}  # BILL-VOID-AFTER-PAID-2820: no bill in force remembers it from here on
    conn.execute(f"UPDATE {kind.table} SET state = 'void', void_reason = ?, voided_at = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?",
                 (reason.strip(), now_iso(), now_iso(), bid))
    event(kind, conn, bid, "void", actor, {"reason": reason.strip(), **paid})
    audit(kind, conn, actor, "bill.void", bid, request_id, paid or None)


def open_correction(kind: BillKind, conn: sqlite3.Connection, bid: str) -> sqlite3.Row | None:
    return conn.execute(f"SELECT {kind.correction_columns} FROM {kind.table} WHERE replaces_bill_id = ? AND state = 'draft'", (bid,)).fetchone()


def check_correctable(kind: BillKind, conn: sqlite3.Connection, row: sqlite3.Row) -> None:
    if row["state"] not in kind.issued_states:
        raise conflict("bill_state", tpl("אי אפשר לתקן חשבון במצב {state_he}.", state_he=kind.state_he[row['state']]), state=row["state"])
    existing = open_correction(kind, conn, row["id"])
    if existing:
        raise conflict("bill_state", "כבר קיימת טיוטת תיקון לחשבון זה.", bill_id=existing["id"], state=row["state"])


# ====================================================================== overlap, numbering and the seal

def _credit():
    """Imported late: it counts with this module."""
    from . import bill_credit

    return bill_credit


def _eb():
    """The shared helpers of the billing engine (the date / instant formats and the snapshot hash), imported late: energy_billing
    imports this module at load time."""
    from . import energy_billing

    return energy_billing


def overlapping(kind: BillKind, conn: sqlite3.Connection, aid: str, p: per.Period, exclude: tuple[str, ...] = ()) -> sqlite3.Row | None:
    rows = conn.execute(
        f"SELECT * FROM {kind.table} WHERE account_id = ? AND state IN ('issued','sent','paid') AND period_start < ? AND period_end > ?",
        (aid, p.end.isoformat(), p.start.isoformat()),
    ).fetchall()
    for r in rows:
        if r["id"] not in exclude:
            return r
    return None


def overlap_error(r: sqlite3.Row) -> ApiError:
    return conflict("period_overlap", tpl("התקופה חופפת לחשבון {number} שכבר הונפק.", number=r['number']), bill_id=r["id"], number=r["number"])


def refuse_days(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row) -> None:
    """The days of a draft that no confirmation lets through: the place passed on, or its own account already billed them."""
    eb = _eb()
    p = per.Period(eb._date(bill["period_start"]), eb._date(bill["period_end"]))
    account_span.refuse_bill(conn, kind.name, bill["account_id"], p)  # TURNOVER-SEAL-2790: the place may have passed on since the draft was made
    hit = overlapping(kind, conn, bill["account_id"], p, exclude=(bill["replaces_bill_id"],) if bill["replaces_bill_id"] else ())
    if hit:
        raise overlap_error(hit)


def number_for(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, customer_number: str) -> tuple[str, str, int]:
    """(number, base, seq) in the SHARED number space: YYYY-MM-CCCC[/S][-R]; month = month of the period's LAST day (owner round 2).
    The sequence and the uniqueness are checked against `kind.number_tables` (the ledger of numbers ever used first)."""
    last = _eb()._date(bill["period_end"]) - dt.timedelta(days=1)
    rev = int(bill["revision"])
    if bill["replaces_bill_id"]:
        root = get_bill(kind, conn, bill["replaces_bill_id"])
        while root["replaces_bill_id"]:
            root = get_bill(kind, conn, root["replaces_bill_id"])
        base, seq = root["number_base"], int(root["number_seq"])
    else:
        base = f"{last.year:04d}-{last.month:02d}-{customer_number}"
        seq = 1 + max(int(conn.execute(f"SELECT MAX(number_seq) FROM {table} WHERE number_base = ?", (base,)).fetchone()[0] or 0)
                      for table in kind.number_tables)
    number = base + (f"/{seq}" if seq > 1 else "") + (f"-{rev}" if rev > 1 else "")
    for table in kind.number_tables:
        if conn.execute(f"SELECT 1 FROM {table} WHERE number = ?", (number,)).fetchone():
            raise conflict("number_taken", "מספר החשבון כבר נוצל. יש לנסות שוב.", number=number)
    return number, base, seq


def seal(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, comp: Any, *, actor: Any | None, issue_date: dt.date, request_id: str | None,
         client_request_id: str | None, clock: Callable[[], dt.datetime], found: before_issue.Found, seen: str | None = None, reason: str | None = None) -> None:
    """Issue a draft inside the caller's write transaction: overlap check, number (shared ledger), sealed snapshot + hash, the original of a
    correction cancelled. `found` (before_issue.look) is what somebody has to decide on first: with anything in it only the person who saw
    exactly this (`seen`) gets through, and an unusual reading needs a `reason` too (BILL-JUMP-HOLD-2800). `comp` is the fresh computation the caller made before taking the write lock (its `kind.quantity` attribute and
    `total`); `clock` is the owning module's clock seam, looked up by the wrapper at call time."""
    eb = _eb()
    account = conn.execute(f"SELECT * FROM {kind.account_table} WHERE id = ?", (bill["account_id"],)).fetchone() if kind.account_table else None
    refuse_days(kind, conn, bill)  # said first: nothing to decide about a bill that cannot be issued
    found.check(seen, reason)
    snap = comp.snapshot
    _credit().refresh(kind, conn, bill, snap)  # by the state now, whatever was expected when it was computed
    number, base, seq = number_for(kind, conn, bill, snap["customer"]["customer_number"])
    due = px.due_date(issue_date, snap["bill"]["payment_terms"])
    at = clock()
    snap["bill"].update({
        "id": bill["id"], "number": number, "state": "issued", "issue_date": issue_date.isoformat(), "due_date": due.isoformat(),
        "expected_due_date": due.isoformat(), "issued_at": eb._iso(at),
        "issued_by": {"kind": "user", "display_name": getattr(actor, "display_name", "") or getattr(actor, "username", "")} if actor is not None else {"kind": "system"},
    })
    digest = eb.sha256_of(snap)
    conn.execute(
        f"""UPDATE {kind.table} SET state = 'issued', number = ?, number_base = ?, number_seq = ?, {kind.quantity} = ?, total = ?, snapshot_json = ?, snapshot_sha256 = ?,
             issue_date = ?, due_date = ?, issued_by = ?, issued_at = ?, issue_request_id = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?""",
        (number, base, seq, getattr(comp, kind.quantity), comp.total, json.dumps(snap, ensure_ascii=False), digest, issue_date.isoformat(), due.isoformat(),
         getattr(actor, "user_id", None), eb._iso(at), client_request_id, now_iso(), bill["id"]),
    )
    conn.execute("INSERT INTO energy_bill_numbers(number, number_base, number_seq, revision, bill_id, assigned_at) VALUES (?, ?, ?, ?, ?, ?)",
                 (number, base, seq, int(bill["revision"]), bill["id"], now_iso()))
    action = "issue" if actor is not None else "auto_issue"
    event(kind, conn, bill["id"], action, actor, {"number": number})
    account_id = (account["id"] if account else None) if kind.account_table else bill["account_id"]
    audit(kind, conn, actor, f"bill.{action}", bill["id"], request_id, {"number": number, "sha256": digest[:12], "account_id": account_id})
    before_issue.record(kind, conn, bill["id"], found, actor, request_id, reason)
    if bill["replaces_bill_id"]:
        orig = get_bill(kind, conn, bill["replaces_bill_id"])
        if orig["state"] != "void":
            reason = f"הוחלף ב-{number}"
            conn.execute(f"UPDATE {kind.table} SET state = 'void', void_reason = ?, voided_at = ?, replaced_by_bill_id = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?",
                         (reason, now_iso(), bill["id"], now_iso(), orig["id"]))
            event(kind, conn, orig["id"], "void", actor, {"reason": reason, "replaced_by": number})
            audit(kind, conn, actor, "bill.void", orig["id"], request_id, {"replaced_by": number})
        else:
            conn.execute(f"UPDATE {kind.table} SET replaced_by_bill_id = ? WHERE id = ?", (bill["id"], orig["id"]))
        _credit().fit(kind, conn, bill["id"], actor, request_id)
    else:
        _credit().take(kind, conn, bill["id"], snap.get("credit"), actor, request_id)


# ====================================================================== drafts (step B)

def by_create_request(kind: BillKind, conn: sqlite3.Connection, client_request_id: str) -> sqlite3.Row | None:
    return conn.execute(f"SELECT * FROM {kind.table} WHERE create_request_id = ?", (client_request_id,)).fetchone()


def customer_of(account: Any, replaces: Any | None) -> str:
    """Whose bill it is: the account's customer; a correction stays of the customer the first bill was made for, whoever has the account by
    now (RESIDENT-BILLS-2790)."""
    return str((account if replaces is None else replaces)["customer_id"])


def owned(account: Mapping[str, Any], bill: Mapping[str, Any]) -> dict[str, Any]:
    """BILL-CORRECT-CUSTOMER-2800: the account as a bill of it sees it. A bill stays with the customer it was made for, a correction with the
    customer of the bill it corrects, also when the account passed to somebody else by an edit and got another name."""
    printed = json.loads(bill["snapshot_json"])
    passed = {} if account["customer_id"] == bill["customer_id"] else {"customer_id": bill["customer_id"], "name": printed["account"]["name"]}
    return {**dict(account), **passed, "customer_printed": printed["customer"]}


def details_of(account: Mapping[str, Any], customer: Mapping[str, Any]) -> Mapping[str, Any]:
    """The customer as a bill prints it: the details of today. Those of one who was deleted are erased from the card, and a bill that was made
    before keeps the ones it has."""
    printed = account["customer_printed"] if "customer_printed" in account.keys() else None  # noqa: SIM118 - an sqlite3.Row iterates values
    return {**dict(customer), **{k: printed[k] for k in DETAILS}} if printed and customer["deleted_at"] else customer


def about_customer(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any]) -> dict[str, Any]:
    """What whoever reads a draft should know about its customer before it is issued: the details that a correction has and the bill it
    corrects does not, and whose the account is today when that is somebody else."""
    if bill["state"] != "draft":
        return {}
    out: dict[str, Any] = {}
    if bill["replaces_bill_id"]:
        now, was = (json.loads(b["snapshot_json"])["customer"] for b in (bill, get_bill(kind, conn, bill["replaces_bill_id"])))
        out["changed_details"] = [{"field": k, "was": was.get(k) or "", "now": now.get(k) or ""} for k in ("name", *DETAILS) if (was.get(k) or "") != (now.get(k) or "")]
    today = conn.execute(f"SELECT c.id, c.name FROM {kind.accounts_table} a JOIN energy_customers c ON c.id = a.customer_id WHERE a.id = ? AND c.id != ?",
                         (bill["account_id"], bill["customer_id"])).fetchone()
    return {**out, "account_customer": dict(today)} if today else out


@dataclass(frozen=True)
class Mark:
    """A bill of a line that was paid, or paid in part. `total`: what was received for the line until it, the sum of the bill itself when it was marked as paid without
    one. `part`: nothing of the line was paid in full yet. `written`: the sums are known (BILL-PAID-AMOUNT-2830). `own`: what was received on this bill alone."""
    number: str
    total: Decimal
    on: str
    part: bool
    written: bool
    own: Decimal
    bill: str
    credit_in: Decimal = Decimal("0.00")  # of `total`: what came off the line's bills from other bills (services/bill_credit.py)
    credit_out: Decimal = Decimal("0.00")  # taken from the line for other bills, and not in `total` any more

    @property
    def said(self) -> dict[str, Any]:
        return {"number": self.number, "total": f"{self.total:.2f}", "on": self.on, **({"part": True} if self.part else {})}


def _counted(kind: BillKind, bill: str = "b") -> str:
    """The payments that count, of the bill of this row (services/bill_payments.py)."""
    return f"FROM bill_payments p WHERE p.kind = '{kind.name}' AND p.bill_id = {bill}.id AND p.cancelled_at IS NULL"


def _marks(kind: BillKind, conn: sqlite3.Connection, bill_ids: Sequence[str]) -> dict[str, list[Mark]]:
    """{bill id: every bill that was paid or paid in part} among each of these bills and the ones it replaced, at any distance, of the same customer, the first one first."""
    out: dict[str, list[Mark]] = {}
    for i in range(0, len(bill_ids), 400):
        chunk = bill_ids[i:i + 400]
        for r in conn.execute(
                f"WITH RECURSIVE line(start, customer_id, id) AS (SELECT id, customer_id, id FROM {kind.table} WHERE id IN ({','.join('?' * len(chunk))}) "
                f"UNION SELECT line.start, line.customer_id, b.replaces_bill_id FROM line JOIN {kind.table} b ON b.id = line.id WHERE b.replaces_bill_id IS NOT NULL) "
                f"SELECT line.start, b.id, b.number, b.total, b.paid_at, (SELECT SUM(CASE p.direction WHEN 'in' THEN p.amount_agorot ELSE -p.amount_agorot END) {_counted(kind)}) AS net, "
                f"(SELECT MAX(p.paid_on) {_counted(kind)}) AS last, "
                f"(SELECT SUM(p.amount_agorot) {_counted(kind)} AND p.credit_use IS NOT NULL AND p.direction = 'in') AS cin, "
                f"(SELECT SUM(p.amount_agorot) {_counted(kind)} AND p.credit_use IS NOT NULL AND p.direction = 'out') AS cout FROM line JOIN {kind.table} b ON b.id = line.id AND b.customer_id = line.customer_id "
                f"WHERE b.paid_at IS NOT NULL OR EXISTS (SELECT 1 {_counted(kind)}) ORDER BY b.revision", chunk).fetchall():
            before = out.setdefault(r["start"], [])
            was = before[-1] if before else None
            unwritten = r["net"] is None
            own = Decimal(r["total"] or "0") if unwritten else Decimal(r["net"]) / 100
            before.append(Mark(r["number"], own if unwritten or was is None else was.total + own, (r["paid_at"] or r["last"])[:10],
                               not r["paid_at"] and (was is None or was.part), (was is None or was.written) and (not unwritten or (was is not None and was.total == own)), own, r["id"],
                               (was.credit_in if was else Decimal("0.00")) + Decimal(r["cin"] or 0) / 100, (was.credit_out if was else Decimal("0.00")) + Decimal(r["cout"] or 0) / 100))
    return out


def marked_paid(kind: BillKind, conn: sqlite3.Connection, bill_ids: Sequence[str]) -> dict[str, dict[str, Any]]:
    """{bill id: number, sum and day of the last bill that was paid} among each of these bills and the ones it replaced, at any distance, of the same
    customer. The mark stays on the bill it was put on (seal moves nothing). The sum is what was received for the line; a mark without a sum counts as the sum of
    its bill. `part`: only a part was paid. The only place where it is read (BILL-CORRECTION-PAID-2810): the bill itself, its file and the residents' page all say
    what this returns."""
    return {bid: marks[-1].said for bid, marks in _marks(kind, conn, bill_ids).items()}


def refunds_marked(kind: BillKind, conn: sqlite3.Connection, bills: Iterable[Mapping[str, Any]]) -> dict[str, Decimal]:
    """{bill id: what was to refund when a correction in its line was marked as paid without a sum}, of these bills (each the last of its line). The mark does not say
    whether the money went back, and from then on the correction counts as paid, so the lists go on saying the sum (BILL-CORRECTED-LIST-2820). A refund that was
    written with its sum is money that went back, and leaves nothing to say."""
    lines = _marks(kind, conn, [b["id"] for b in bills if b["replaces_bill_id"] and b["state"] != "draft"])
    sums = {bid: sum((max(a.total - b.total, Decimal(0)) for a, b in pairwise(marks) if b.own == b.total and not b.written), Decimal("0.00")) for bid, marks in lines.items()}
    return {bid: gone for bid, gone in sums.items() if gone}


def ended(kind: BillKind, bill: str = "b") -> str:
    """The condition of a line of bills that ended with a void: no bill took the place of this one."""
    return f"({bill}.state = 'void' AND NOT EXISTS (SELECT 1 FROM {kind.table} n WHERE n.replaces_bill_id = {bill}.id AND n.state != 'draft'))"


def with_money(kind: BillKind, bill: str = "b") -> str:
    """The condition of a bill that can have money behind it beside its own sum: a correction, or one with payments."""
    return f"({bill}.replaces_bill_id IS NOT NULL OR EXISTS (SELECT 1 {_counted(kind, bill)}))"


def to_count(kind: BillKind, bill: str = "b") -> str:
    """The condition of the bills that every sum of debts reads: those that wait, and of the paid ones and the lines that ended with a void those with
    money behind them."""
    return f"({bill}.state IN ('issued', 'sent') OR ({with_money(kind, bill)} AND ({bill}.state = 'paid' OR {ended(kind, bill)})))"


def paid_voided(kind: BillKind, conn: sqlite3.Connection, bills: Iterable[Mapping[str, Any]]) -> dict[str, Decimal]:
    """{bill id: what was received in its line} of those among these bills (`ended`) whose line ended with a void: no bill in force remembers it, so the
    lists say it by itself (BILL-VOID-AFTER-PAID-2820)."""
    return {bid: Decimal(m["total"]) for bid, m in marked_paid(kind, conn, [b["id"] for b in bills if b["state"] == "void"]).items()}


def payments_left(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any]) -> list[dict[str, Any]]:
    """BILL-VOID-AFTER-PAID-2820: bills that were marked as paid (number, sum, day, and the days they were for) and that no bill in force remembers. Of an issued bill: the
    one that is left so when this bill is voided. Of a draft: those whose line ended with a void, on its days and of its customer; a draft that corrects a bill
    comes after that was decided. It is said and nothing more: no payment is moved to another bill. `received`: the sum is what arrived, and not the one of the bill."""
    if bill["state"] in ("issued", "sent"):
        ends = [bill]
    elif bill["state"] == "draft" and not bill["replaces_bill_id"]:
        ends = conn.execute(
            f"SELECT b.id, b.period_start, b.period_end FROM {kind.table} b WHERE b.account_id = ? AND b.customer_id = ? AND b.period_start < ? AND b.period_end > ? "
            f"AND {ended(kind)} ORDER BY b.period_start, b.created_at",
            (bill["account_id"], bill["customer_id"], bill["period_end"], bill["period_start"])).fetchall()
    else:
        return []
    lines = {bid: marks[-1] for bid, marks in _marks(kind, conn, [b["id"] for b in ends]).items()}
    marked = {bid: {"number": m.number, "total": f"{m.total - m.credit_in:.2f}", "on": m.on, **({"received": True} if m.written else {})}
              for bid, m in lines.items() if m.total > m.credit_in}  # a credit goes back to the bill it came from
    return [{**marked[b["id"]], "from": b["period_start"], "to": (dt.date.fromisoformat(b["period_end"]) - dt.timedelta(days=1)).isoformat()} for b in ends if b["id"] in marked]


def with_difference(marked: Mapping[str, Any], total: str) -> dict[str, Any]:
    """What was received beside the bill of `total` that corrects it: below 0 is to refund, above 0 is to add. It is said and nothing more: no
    bill is offset and no payment is made."""
    return {**marked, "difference": f"{Decimal(total) - Decimal(marked['total']):.2f}"}


@dataclass(frozen=True)
class Balance:
    """What was received for a bill and what is left of it: the one place where it is counted (BILL-PAID-AMOUNT-2830). A bill that was marked as paid
    without a sum counts as its own sum, and `written` is false then. `as_usual`: a correction that was sealed to be paid as any bill
    (`paid_correction_to_pay`), so it asks for its whole sum."""
    state: str
    total: Decimal
    received: Decimal  # for the bill and for those it corrected
    on: str | None  # the day of the last of it
    own: Decimal  # on this bill alone
    written: bool
    before: Mapping[str, Any] | None  # the last bill before it that was paid, or paid in part: number, sum and day
    part: bool  # no bill of the line was paid in full
    as_usual: bool
    credit_in: Decimal = Decimal("0.00")  # of `received`: a credit of other bills that came off this one
    credit_out: Decimal = Decimal("0.00")  # money that was received here and came off other bills; not in `received`

    @property
    def money(self) -> Decimal:
        """What arrived for the line, wherever it was used."""
        return self.received - self.credit_in + self.credit_out

    @property
    def waits(self) -> bool:
        return self.state in ("issued", "sent")

    @property
    def still(self) -> Decimal:
        """The bill less what was received; below 0 when more was."""
        return self.total - self.received

    @property
    def asks_all(self) -> bool:
        """It is to pay as any bill, and not all of it was."""
        return self.as_usual and self.own < self.total

    @property
    def settling(self) -> bool:
        """It waits, and only the difference to what was paid before it is left, or nothing: there is no day to pay by."""
        return self.waits and self.before is not None and not self.as_usual and not (self.part and self.still > 0)

    @property
    def left(self) -> Decimal | None:
        """What it still asks for; None: it asks for nothing any more, and it is not known how much was received."""
        if self.waits:
            return max(self.total - self.own if self.as_usual else self.still, Decimal("0.00"))
        return Decimal("0.00") if self.state == "paid" and self.written else None

    @property
    def over(self) -> Decimal | None:
        """What was received above the bill, to the customer's credit."""
        return max(-self.still, Decimal("0.00")) if self.written and (self.waits or self.state == "paid") else None

    @property
    def difference(self) -> Decimal | None:
        """What is to settle: below 0 is to refund, above 0 is to add. None: an ordinary bill, that only waits for what is left of it."""
        if self.waits:
            return self.still if self.before is not None and (self.as_usual or self.settling) or self.still < 0 else None
        return self.still if self.over else None

    @property
    def direction(self) -> str:
        """Which way the next payment goes: back to the customer (`out`) while more was received than the bill is for."""
        return "out" if self.still < 0 and not self.asks_all else "in"


def balances(kind: BillKind, conn: sqlite3.Connection, bills: Iterable[Mapping[str, Any]]) -> dict[str, Balance]:
    """{bill id: its balance}. `bills`: rows with id, state and total."""
    bills = list(bills)
    lines = _marks(kind, conn, [b["id"] for b in bills])
    out = {}
    for b in bills:
        marks = lines.get(b["id"], [])
        last, before = marks[-1] if marks else None, next((m for m in reversed(marks) if m.bill != b["id"]), None)
        zero = Decimal("0.00")
        out[b["id"]] = Balance(b["state"], Decimal(b["total"] or "0"), last.total if last else zero, last.on if last else None, last.own if last and last.bill == b["id"] else zero,
                               last is None or last.written, before.said if before else None, last is not None and last.part, before is not None and _as_usual(kind, conn, b["id"]),
                               last.credit_in if last else zero, last.credit_out if last else zero)
    return out


def paid_over(kind: BillKind, conn: sqlite3.Connection, bills: Iterable[Mapping[str, Any]]) -> set[str]:
    """Those of these bills with more received than they are for (`Balance.over`), without a query for each correction."""
    bills = [b for b in bills if b["state"] in ("issued", "sent", "paid")]
    lines = _marks(kind, conn, [b["id"] for b in bills])
    return {b["id"] for b in bills for last in lines.get(b["id"], [])[-1:] if last.written and last.total > Decimal(b["total"] or "0")}


def balance(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any]) -> Balance:
    return balances(kind, conn, [bill])[bill["id"]]


def _as_usual(kind: BillKind, conn: sqlite3.Connection, bid: str) -> bool:
    return bool(conn.execute(f"SELECT json_extract(snapshot_json, '$.paid_before.to_pay') FROM {kind.table} WHERE id = ?", (bid,)).fetchone()[0])


def after_payment(kind: BillKind, conn: sqlite3.Connection, bills: Iterable[Mapping[str, Any]]) -> set[str]:
    """The corrections among these bills that are no ordinary bill to pay: what is left of them is the difference when it is to add, else nothing,
    and they have no day to pay by, so they are never late (BILL-PAID-DIFFERENCE-2820)."""
    return {bid for bid, b in balances(kind, conn, [b for b in bills if b["replaces_bill_id"] and b["state"] in ("issued", "sent")]).items() if b.settling}


def both_sides(differences: Iterable[Decimal]) -> dict[str, str]:
    """What is to refund and what is to add, each by itself and never one against the other; a side with nothing in it is not said (BILL-CORRECTED-LIST-2820)."""
    all_ = list(differences)
    sides = {"to_refund": -sum((d for d in all_ if d < 0), Decimal("0.00")), "to_add": sum((d for d in all_ if d > 0), Decimal("0.00"))}
    return {k: str(v) for k, v in sides.items() if v}


def traces(refunds: Iterable[Decimal], voided: Iterable[Decimal]) -> dict[str, str]:
    """What the marks left behind, as the lists say it: `refunds_marked` and `paid_voided`, each as one number, and nothing when there is none."""
    sums = {"refund_marked": sum(refunds, Decimal("0.00")), "paid_voided": sum(voided, Decimal("0.00"))}
    return {k: str(v) for k, v in sums.items() if v}


def to_look_at_again(kind: BillKind, bill: Mapping[str, Any], comp: Any) -> bool:
    """Whether the bill as it is computed now is not the draft that was shown: other sums, or another word about a payment that was marked
    before it (it was marked since, or the setting `paid_correction_to_pay` changed), or another credit to take off."""
    return (comp.total, getattr(comp, kind.quantity)) != (bill["total"], bill[kind.quantity]) or \
        any(comp.snapshot.get(k) != json.loads(bill["snapshot_json"]).get(k) for k in ("paid_before", "credit"))


def paid_before(kind: BillKind, conn: sqlite3.Connection, replaces: sqlite3.Row | None, total: str, to_pay: bool) -> dict[str, dict[str, Any]]:
    """The section `paid_before` of a bill of `total` that replaces this one; nothing when no bill of the line was marked as paid.
    `to_pay` (the setting on the day of issue): it asks for its whole sum by its day as any bill, and still says the difference. Without a
    difference it never does: whoever paid the first one has nothing left to pay. Nor when only a part was paid (`part`): the rest is what it asks for."""
    marked = {}
    for m in (_marks(kind, conn, [replaces["id"]]) if replaces is not None else {}).values():  # of a credit, only what this bill needs stays with it
        stays = _credit().kept(Decimal(total), m[-1].total, m[-1].credit_in)
        if m[-1].credit_in and m[-1].total - m[-1].credit_in + stays == 0:
            continue  # all of it was a credit, and all of it goes back
        marked[m[-1].bill] = {**m[-1].said, "total": f"{m[-1].total - m[-1].credit_in + stays:.2f}"}
    return {"paid_before": {**said, **({"to_pay": True} if to_pay and not said.get("part") and Decimal(said["difference"]) else {})}
            for said in (with_difference(m, total) for m in marked.values())}


_SETTLES_MORE = {  # the residents' page speaks two more languages than the catalogue
    "refund": {"ar": "الفاتورة السابقة مدفوعة، لذلك يُسوّى الفرق فقط: للإرجاع {sum} ₪.", "ru": "Предыдущий счёт уже оплачен, поэтому остаётся только разница: к возврату {sum} ₪."},
    "part": {"ar": "تم استلام {paid} ₪ عن الفاتورة السابقة، لذلك يبقى للدفع {sum} ₪.", "ru": "По предыдущему счёту уже получено {paid} ₪, поэтому осталось оплатить {sum} ₪."},
    "add": {"ar": "الفاتورة السابقة مدفوعة، لذلك يُسوّى الفرق فقط: لاستكمال الدفع {sum} ₪.", "ru": "Предыдущий счёт уже оплачен, поэтому остаётся только разница: к доплате {sum} ₪."},
}


def settles(difference: str, part: str | None = None) -> Msg:
    """The sentence beside the sum of a corrected bill that is to pay: only the difference is settled (sysnote_text.py `bill.paid_before_*`). `part`: what was
    received, when it was only a part of the bill before it and there is more to pay."""
    if part is not None:
        return sysnote("bill.paid_before_part", paid=f"{Decimal(part):,.2f}", sum=f"{Decimal(difference):,.2f}")
    return sysnote("bill.paid_before_refund" if Decimal(difference) < 0 else "bill.paid_before_add", sum=f"{abs(Decimal(difference)):,.2f}")


def settles_in(difference: str, part: str | None = None) -> dict[str, str]:
    """The same in the four languages of the residents' page."""
    said, more = settles(difference, part), _SETTLES_MORE["part" if part is not None else "refund" if Decimal(difference) < 0 else "add"]
    sums = {"sum": f"{abs(Decimal(difference)):,.2f}", "paid": f"{Decimal(part or 0):,.2f}"}
    return {"he": said.render("he"), "en": said.render("en"), **{k: v.format(**sums) for k, v in more.items()}}


def sentence(sealed: Mapping[str, Any] | None) -> tuple[Msg, dict[str, str]] | None:
    """What a bill with this section `paid_before` says beside its sum, and the same in the page's languages: one that is sealed to be paid, or one that asks for the
    rest after a part was paid. None: it asks for nothing."""
    if not sealed:
        return None
    part = sealed["total"] if sealed.get("part") and Decimal(sealed["difference"]) > 0 else None
    if part is None and not sealed.get("to_pay"):
        return None
    return settles(sealed["difference"], part), settles_in(sealed["difference"], part)


def settles_sealed(note: str | None, difference: str) -> dict[str, str]:
    """What the residents' page says: the words that were sealed. A bill of 2.81 has only the Hebrew, and its other languages are the ones of today."""
    was = json.loads(note) if note else {}
    return {**settles_in(difference), **({"he": was["text_he"]} if was.get("text_he") else {}), **(was.get("text_in") or {})}


def insert_draft(kind: BillKind, conn: sqlite3.Connection, account: sqlite3.Row, p: per.Period, comp: Any, *, actor: Any | None, origin: str,
                 request_id: str | None, client_request_id: str | None, replaces: sqlite3.Row | None = None) -> str:
    """The write half of "create a draft" (inside the caller's write transaction; the computation was done before). `comp` carries the
    snapshot, `total` and the `kind.quantity` attribute; they are stored exactly as computed."""
    account_span.refuse_bill(conn, kind.name, account["id"], p)  # CUSTOMER-TURNOVER-2780: never the days of the next or the previous customer
    if replaces is None:
        hit = overlapping(kind, conn, account["id"], p)
        if hit:
            raise overlap_error(hit)
    dup = conn.execute(f"SELECT id FROM {kind.table} WHERE account_id = ? AND period_start = ? AND period_end = ? AND state = 'draft'",
                       (account["id"], p.start.isoformat(), p.end.isoformat())).fetchone()
    if dup:
        raise conflict("draft_exists", "כבר קיימת טיוטה לתקופה זו.", bill_id=dup["id"])
    bid = new_id()
    snap = comp.snapshot
    snap["bill"]["id"] = bid
    now = now_iso()
    conn.execute(
        f"""INSERT INTO {kind.table}(id, account_id, customer_id, revision, replaces_bill_id, period_start, period_end, state, origin, {kind.quantity}, total,
             snapshot_json, create_request_id, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?)""",
        (bid, account["id"], customer_of(account, replaces), snap["bill"]["revision"], replaces["id"] if replaces is not None else None,
         p.start.isoformat(), p.end.isoformat(), origin, getattr(comp, kind.quantity), comp.total, json.dumps(snap, ensure_ascii=False), client_request_id,
         getattr(actor, "user_id", None), now, now),
    )
    action = "correct" if replaces is not None else ("auto_draft" if origin == "auto" and actor is None else "draft")
    event(kind, conn, bid, action, actor, {"replaces": replaces["number"]} if replaces is not None else None)
    audit(kind, conn, actor, f"bill.{action}", bid, request_id, {"account_id": account["id"], "period": p.as_api()})
    if replaces is not None:
        bill_removed.inherit(kind, conn, bid, replaces, actor)
        bill_removed.follow(kind, conn, bid, comp.removals)
    before_issue.note(kind, conn, bid, comp.readings)
    return bid


def store_recalculated(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, comp: Any, actor: Any | None, request_id: str | None,
                       row_version: int, said: tuple[str, dict[str, Any]] | None = None) -> None:
    """`said`: the event (its action and details) of an act that changed the draft, instead of a plain computation; its caller audits it."""
    cur = get_bill(kind, conn, bill["id"])
    if cur["state"] != "draft":
        raise conflict("bill_not_draft", "החשבון אינו טיוטה.", state=cur["state"])
    if cur["row_version"] != row_version:
        raise conflict("revision_conflict", "החשבון שונה בינתיים. יש לרענן ולנסות שוב.", current_revision=cur["row_version"])
    eb = _eb()  # TURNOVER-SEAL-2790: a draft that cannot be issued gets no new total to look at
    account_span.refuse_bill(conn, kind.name, cur["account_id"], per.Period(eb._date(cur["period_start"]), eb._date(cur["period_end"])))
    snap = comp.snapshot
    snap["bill"]["id"] = bill["id"]
    conn.execute(f"UPDATE {kind.table} SET {kind.quantity} = ?, total = ?, snapshot_json = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?",
                 (getattr(comp, kind.quantity), comp.total, json.dumps(snap, ensure_ascii=False), now_iso(), bill["id"]))
    if said is None:
        event(kind, conn, bill["id"], "recalculate", actor)
        audit(kind, conn, actor, "bill.recalculate", bill["id"], request_id)
    else:
        event(kind, conn, bill["id"], said[0], actor, said[1])
    bill_removed.follow(kind, conn, bill["id"], comp.removals)
    before_issue.note(kind, conn, bill["id"], comp.readings)


def delete_draft(kind: BillKind, conn: sqlite3.Connection, bid: str, row_version: int, actor: Any, request_id: str | None) -> None:
    row = get_bill(kind, conn, bid)
    if row["state"] != "draft":
        raise conflict("bill_not_draft", "אפשר למחוק רק טיוטה.", state=row["state"])
    if row["row_version"] != row_version:
        raise conflict("revision_conflict", "החשבון שונה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["row_version"])
    conn.execute(f"DELETE FROM {kind.table} WHERE id = ?", (bid,))
    conn.execute(f"DELETE FROM {kind.events_table} WHERE bill_id = ?", (bid,))
    audit(kind, conn, actor, "bill.delete", bid, request_id, {"account_id": row["account_id"]})


# ====================================================================== the end points carried between bills

def prev_bill(kind: BillKind, conn: sqlite3.Connection, aid: str, start: dt.date) -> sqlite3.Row | None:
    """The sealed bill of the account whose period ends where `start` begins (the highest revision, then the latest issue)."""
    return conn.execute(
        f"SELECT * FROM {kind.table} WHERE account_id = ? AND period_end = ? AND state IN ('issued','sent','paid') ORDER BY revision DESC, issued_at DESC LIMIT 1",
        (aid, start.isoformat()),
    ).fetchone()


def _meter_ends(snapshot_json: str, before: dt.datetime) -> dict[str, dt.datetime]:
    out: dict[str, dt.datetime] = {}
    for m in json.loads(snapshot_json).get("meters") or []:
        at = _eb()._parse_iso((m.get("end") or {}).get("at"))
        if at is not None and at < before:
            out[m["meter_id"]] = at
    return out


def carried_from(kind: BillKind, conn: sqlite3.Connection, aid: str, period: per.Period, w_start: dt.datetime) -> dict[str, dt.datetime]:
    """Per meter, the end point of the previous sealed bill when it lies before this window's start (a late report it already billed)."""
    prev = prev_bill(kind, conn, aid, period.start)
    if not prev:
        return {}
    return _meter_ends(prev["snapshot_json"], w_start)


def _meter_starts(snapshot_json: str, before: dt.datetime) -> dict[str, dt.datetime]:
    """Per meter, the start point of a sealed bill's window when it lies before `before` (the bill carried a late report from there)."""
    out: dict[str, dt.datetime] = {}
    for m in json.loads(snapshot_json).get("meters") or []:
        at = _eb()._parse_iso((m.get("start") or {}).get("at"))
        if at is not None and at < before:
            out[m["meter_id"]] = at
    return out


def end_caps(kind: BillKind, conn: sqlite3.Connection, aid: str, period: per.Period, replaces: sqlite3.Row | None,
             w_end: dt.datetime) -> dict[str, dt.datetime]:
    """A correction of a bill that already has a successor keeps the original's per-meter end points, so the quantity the successor
    carried is never billed twice. FIX-UTIL3-2571 (review CU3-04): a FRESH bill of a period whose sealed successor carried quantity from
    it (the original was voided and a new draft made instead of a correction) ends each such meter where the successor's window starts -
    the carried stretch stays billed once, by the successor."""
    if replaces is None:
        nxt = conn.execute(f"SELECT snapshot_json FROM {kind.table} WHERE account_id = ? AND period_start = ? AND state IN ('issued','sent','paid') "
                           "ORDER BY revision DESC, issued_at DESC LIMIT 1", (aid, period.end.isoformat())).fetchone()
        return _meter_starts(nxt["snapshot_json"], w_end) if nxt else {}
    succ = conn.execute(f"SELECT 1 FROM {kind.table} WHERE account_id = ? AND period_start = ? AND state IN ('issued','sent','paid') LIMIT 1",
                        (aid, period.end.isoformat())).fetchone()
    if not succ:
        return {}
    return _meter_ends(replaces["snapshot_json"], w_end)


# ====================================================================== a bill that ends inside a day (TURNOVER-HOUR-REST-2810)

def prices_kept(kind: BillKind, conn: sqlite3.Connection, account: Mapping[str, Any], period: per.Period, w_end: dt.datetime, versions: list[Any]) -> list[Any]:
    """The prices of a bill. One that ended at the hour of a turnover keeps the price it was issued with for its part of that day: a price that was
    added later for the same day is of the hours after it, also when the bill is corrected, or cancelled and made again."""
    day = period.last_day
    if w_end >= per.local_midnight_utc(period.end, account["timezone"]) or not any(v.effective_from == day for v in versions):
        return versions
    row = conn.execute(f"SELECT snapshot_json FROM {kind.table} WHERE account_id = ? AND period_end = ? AND number IS NOT NULL "
                       "AND json_extract(snapshot_json, '$.period.to_time') IS NOT NULL ORDER BY revision DESC, issued_at DESC LIMIT 1",
                       (account["id"], period.end.isoformat())).fetchone()
    his = {ln.get("tariff_version_id") for ln in json.loads(row["snapshot_json"]).get("lines") or [] if ln.get("to") == day.isoformat()} if row else set()
    if not his & {v.id for v in versions}:
        return versions  # not issued yet, or with another tariff
    return [v for v in versions if v.effective_from != day or v.id in his]


def first_issue_day(kind: BillKind, conn: sqlite3.Connection, provider: Any, account: Mapping[str, Any], snapshot: Mapping[str, Any], period: per.Period,
                    now: dt.datetime) -> dt.date:
    """The first day a draft of `period` can be issued on, once it can: the day after it, or its last day itself when the bill ends at an hour of
    it. On that day the quarter of an hour of the turnover must be over and known, because it is split between the two customers."""
    tz = account["timezone"]
    end = account_span.edges(conn, kind.name, account, period)[1]
    inside = end < per.local_midnight_utc(period.end, tz)
    if per.local_date(now, tz) >= period.end:
        return period.last_day if inside else period.end
    known = quarter(end + dt.timedelta(seconds=QUARTER_S - 1))
    if not inside or now < known:
        raise ApiError(422, "period_invalid", t("bill_ledger.hour_not_over", at=known.astimezone(per.zone(tz)).strftime("%H:%M")) if inside and per.local_date(now, tz) == period.last_day
                       else t("bill_ledger.period_not_over"))
    silent = [m["name"] for m in snapshot.get("meters") or [] if (until := data_until(provider, m["meter_id"])) is None or until < known]
    if silent:
        raise conflict("meter_not_reported", t("bill_ledger.meter_not_reported", names=", ".join(silent)), meters=silent)
    return period.last_day


# ====================================================================== a change of an account's billing cycle (DATA-RULES-2540: review D-01)

CYCLE_FIELDS = ("period_months", "period_anchor_day", "period_anchor_month", "first_period_start")


def _cycle_changed(row: sqlite3.Row, f: dict[str, Any]) -> list[str]:
    """The cycle fields the update really changes (the screen sends the whole form back). The anchor month only matters for a 2-month cycle."""
    out = [k for k in CYCLE_FIELDS if k in f and str(f[k]) != str(row[k])]
    months = int(f.get("period_months", row["period_months"]))
    if "period_anchor_month" in out and months == 1 and int(row["period_months"]) == 1:
        out.remove("period_anchor_month")
    return out


def guard_cycle_change(kind: BillKind, conn: sqlite3.Connection, row: sqlite3.Row, f: dict[str, Any]) -> str | None:
    """Keep an account's bills continuous when its billing cycle changes after bills were issued (inside the caller's write transaction;
    `f` are the fields about to be written and may be completed here). Before this check the regular periods were simply re-laid from the
    account's first start on the new grid: the period overlapping the last issued bill was skipped for good and the days between that
    bill's end and the next new boundary were in no bill, silently.

    Rule (the safest of the review's options): when the account has a sealed bill (issued / sent / paid), the new cycle starts where the
    LAST sealed bill ends - `first_period_start` is set to that day (a partial first period up to the next boundary of the new cycle, like
    the first period of a new account), or kept when it already lies later. A different start the request names explicitly is refused
    (409 `cycle_start_mismatch`, details `last_billed_end` and `first_period_start`), and so is a change while the account has an open
    draft or correction (409 `cycle_change_open_draft`, details `bill_id`): issue or delete it first. Returns the start that was set, else
    None. An account without sealed bills changes freely, as before."""
    changed = _cycle_changed(row, f)
    if not changed:
        return None
    last = conn.execute(f"SELECT MAX(period_end) FROM {kind.table} WHERE account_id = ? AND state IN ('issued','sent','paid')", (row["id"],)).fetchone()[0]
    if last is None:
        return None
    draft = conn.execute(f"SELECT id FROM {kind.table} WHERE account_id = ? AND state = 'draft' ORDER BY created_at LIMIT 1", (row["id"],)).fetchone()
    if draft is not None:
        raise conflict("cycle_change_open_draft", "אי אפשר לשנות כל כמה זמן מופק חשבון כשיש לקבוצת המונים טיוטה פתוחה. יש להנפיק או למחוק אותה קודם.",
                       bill_id=draft["id"])
    if "first_period_start" in changed:
        if str(f["first_period_start"]) != str(last):
            raise conflict("cycle_start_mismatch", tpl("אחרי שהונפקו חשבונות, המחזור החדש מתחיל ביום שבו הסתיים החשבון האחרון ({last_billed_end}).",
                                                       last_billed_end=str(last)),
                           last_billed_end=str(last), first_period_start=str(f["first_period_start"]))
        return str(last)
    start = max(str(last), str(row["first_period_start"]))
    f["first_period_start"] = start
    return start


# ====================================================================== the bills of an account's history (code review 04:F26)

PeriodKey = tuple[str, str]


def period_bills(kind: BillKind, conn: sqlite3.Connection, aid: str, periods: list[per.Period]) -> tuple[dict[PeriodKey, sqlite3.Row], dict[PeriodKey, sqlite3.Row], list[sqlite3.Row]]:
    """One statement for the bills of account `aid` whose period is exactly one of `periods` (the history used to look each period up
    twice). Returns (sealed, shown, issued), the first two keyed by (period_start, period_end):
    - sealed: the highest revision among issued / sent / paid - what the per-period quantity lookup returned;
    - shown: the highest revision that is not void - what the history row shows as the period's bill;
    - issued: every issued bill inside the time of `periods`, also of other days than theirs (bill_removed.of_issued).
    The code never leaves two rows of one exact period with the same revision in these states (a second draft, an overlapping issue and a
    second open correction are refused); on such legacy data the earlier-written row wins."""
    keys = {(p.start.isoformat(), p.end.isoformat()) for p in periods}
    if not keys:
        return {}, {}, []
    lo, hi = min(k[0] for k in keys), max(k[1] for k in keys)
    rows = conn.execute(f"SELECT * FROM {kind.table} WHERE account_id = ? AND state != 'void' AND period_start >= ? AND period_end <= ? ORDER BY revision DESC, rowid",
                        (aid, lo, hi)).fetchall()
    sealed: dict[PeriodKey, sqlite3.Row] = {}
    shown: dict[PeriodKey, sqlite3.Row] = {}
    for r in rows:
        k = (r["period_start"], r["period_end"])
        if k not in keys:
            continue
        shown.setdefault(k, r)
        if r["state"] in kind.issued_states:
            sealed.setdefault(k, r)
    return sealed, shown, [r for r in rows if r["state"] in kind.issued_states]


# ====================================================================== automatic generation (owner round 2)

@dataclass
class AutoOutcome:
    created: int = 0
    issued: int = 0
    failed: int = 0
    skipped: int = 0


@dataclass(frozen=True)
class AutoHooks:
    """What differs between the kinds in a pass, resolved by the owning module AT CALL TIME (its names stay the test seams: a test that
    replaces energy_billing.insert_draft or water_billing.compute replaces what the pass calls)."""

    log: logging.Logger
    read_settings: Callable[[sqlite3.Connection], dict[str, Any]]             # the SHARED billing settings document (the delay)
    provider: Callable[[sqlite3.Connection], Any]                              # the readings provider, inside the compute connection
    compute: Callable[[sqlite3.Connection, Any, sqlite3.Row, per.Period, dt.datetime], Any]  # origin "auto"
    insert_draft: Callable[..., str]
    seal: Callable[..., None]
    get_bill: Callable[[sqlite3.Connection, str], sqlite3.Row]
    max_per_account: int
    retry: dt.timedelta
    enabled: Callable[[sqlite3.Connection], bool] | None = None               # the module switch (water); None = always on
    hold_climb: Callable[[sqlite3.Connection], bool] | None = None            # WATER-CLIMB-WARN-2810: whether a large doubtful climb waits; None = never, and not told
    hold_part: Callable[[sqlite3.Connection, dict[str, Any]], bool] | None = None  # WATER-PART-MEASURED-HOLD-2830: whether a bill with this snapshot waits; None = never
    draft_ready: Callable[[sqlite3.Connection, str, dt.date, dt.date, str | None], Any] | None = None  # told once per new draft, with why it was not issued
    bills_failed: Callable[[Any], None] | None = None  # BILL-FAIL-SHOWN-2820: told of the failed bills at the end of every pass; finds by itself what was not told; never raises
    days_not_billed: Callable[[Any], None] | None = None  # DAYS-NOT-BILLED-ALERT-2830: and of the days that no bill will have; the same


AUTO_RETRY_CAP = dt.timedelta(hours=24)  # LOWS-BACKEND-2550 (D-08): the longest wait between two attempts of a failing (account, period)


def failure_retry(retry: dt.timedelta, attempts: int) -> dt.timedelta:
    """LOWS-BACKEND-2550 (D-08): the wait after the `attempts`-th failure in a row - `retry` (6 h), doubled per failure, at most a day (or
    `retry` itself when that is longer). A permanent error (a retired meter, a tariff without a price for a date) used to be recomputed
    every 6 h for ever; it is now at most daily, and audited only when it first fails or its error changes."""
    return min(retry * (2 ** max(0, attempts - 1)), max(retry, AUTO_RETRY_CAP))


def _run_row(kind: BillKind, conn: sqlite3.Connection, acc_id: str, p: per.Period) -> sqlite3.Row | None:
    return conn.execute(f"SELECT status, next_attempt_at, attempts, error_code FROM {kind.runs_table} WHERE account_id = ? AND period_start = ? AND period_end = ?",
                        (acc_id, p.start.isoformat(), p.end.isoformat())).fetchone()


def _settled(run: sqlite3.Row | None, now: dt.datetime) -> bool:
    """True when the (account, period) needs no pass now: it has a run row that is not a failure whose retry time came."""
    return run is not None and not (run["status"] == "failed" and (run["next_attempt_at"] or "") <= _eb()._iso(now))


def due_periods(kind: BillKind, conn: sqlite3.Connection, acc: sqlite3.Row, now: dt.datetime, delay: dt.timedelta,
                max_per_account: int) -> list[per.Period]:
    eb = _eb()
    tz = acc["timezone"]
    c = eb.cycle_of(acc)
    created_local = per.local_date(eb._parse_iso(acc["created_at"]) or now, tz)
    out: list[per.Period] = []
    for p in per.regular_periods(c, per.local_date(now, tz)):
        if p.end <= created_local:
            continue  # periods that ended before the account existed are never generated automatically
        if per.local_midnight_utc(p.end, tz) + delay > now:
            continue
        if _settled(_run_row(kind, conn, acc["id"], p), now):
            continue
        out.append(p)
        if len(out) >= max_per_account:
            break
    return out


def record_run(kind: BillKind, conn: sqlite3.Connection, acc_id: str, p: per.Period, status: str, bill_id: str | None, error: str | None,
               now: dt.datetime, retry: dt.timedelta) -> None:
    nxt = _eb()._iso(now + retry) if status == "failed" else None
    conn.execute(
        f"""INSERT INTO {kind.runs_table}(account_id, period_start, period_end, status, bill_id, error_code, attempts, next_attempt_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
           ON CONFLICT(account_id, period_start, period_end) DO UPDATE SET status = excluded.status, bill_id = excluded.bill_id,
             error_code = excluded.error_code, attempts = {kind.runs_table}.attempts + 1, next_attempt_at = excluded.next_attempt_at, updated_at = excluded.updated_at""",
        (acc_id, p.start.isoformat(), p.end.isoformat(), status, bill_id, error, nxt, now_iso(), now_iso()),
    )


def reopen_runs(kind: BillKind, conn: sqlite3.Connection, acc_id: str, start: str, end: str) -> int:
    """DATA-RULES-2-2550: forget the `skipped` run rows of a live automatic account whose period overlaps [start, end) - the pass found
    that period taken by a draft which is gone now - so the next pass looks at the period again (and skips it again when a bill still
    covers it). Rows of a created / issued / failed run are never touched. Returns how many rows were removed."""
    cur = conn.execute(
        f"DELETE FROM {kind.runs_table} WHERE account_id = ? AND status = 'skipped' AND period_start < ? AND period_end > ? "
        f"AND account_id IN (SELECT id FROM {kind.accounts_table} WHERE deleted_at IS NULL AND auto_mode != 'off')",
        (acc_id, end, start))
    return cur.rowcount or 0


def _auto_failed(kind: BillKind, conn: sqlite3.Connection, account_id: str, p: per.Period, error: str, **more: Any) -> None:
    _audit_row(conn, actor=None, action=f"{kind.audit_prefix}bill.auto_failed", decision="allowed", resource_type=kind.account_resource_type,
               resource_id=account_id, request_id=None, details={"period": p.as_api(), "error": error, **more})


def _auto_issue(kind: BillKind, conn: sqlite3.Connection, account: sqlite3.Row, p: per.Period, bill: sqlite3.Row, comp: Any, now: dt.datetime,
                hooks: AutoHooks) -> tuple[str, str | None]:
    """(the status of the run, what the draft waits for). Whatever goes wrong in this bill costs this bill only: it stays the draft that it was."""
    conn.execute("SAVEPOINT auto_issue")
    try:
        found = before_issue.look(kind, conn, bill, comp.snapshot, comp.readings)
        climb = found.readings.doubtful and hooks.hold_climb is not None and hooks.hold_climb(conn)
        part = hooks.hold_part is not None and hooks.hold_part(conn, comp.snapshot)
        if found.why or climb or part:
            out = "created", before_issue.hold(kind, conn, bill["id"], found, climb, part)  # BILL-SAME-DAYS-WARN-2800: a person decides
        else:
            hooks.seal(conn, bill, comp, actor=None, issue_date=per.local_date(now, account["timezone"]), request_id=None, client_request_id=None, found=found)
            if hooks.hold_climb is not None:
                before_issue.tell_climbs(kind, conn, bill["id"], found)
            out = "issued", None
    except ApiError as e:
        conn.execute("ROLLBACK TO SAVEPOINT auto_issue")
        hooks.log.warning(f"automatic {kind.log_word}issue refused: %s", e.code)
        out = "created", None
    except sqlite3.OperationalError:
        raise  # the database itself, not this bill: nothing of it is kept, and the next pass makes it
    except Exception:  # noqa: BLE001 - BILL-SAME-DAYS-REST-2810: one bill never stops the others
        conn.execute("ROLLBACK TO SAVEPOINT auto_issue")
        hooks.log.warning(f"automatic {kind.log_word}issue failed, the bill stays a draft", exc_info=True)
        _auto_failed(kind, conn, account["id"], p, "internal", bill_id=bill["id"])
        out = "created", before_issue.failed(kind, conn, bill["id"])
    conn.execute("RELEASE SAVEPOINT auto_issue")
    return out


def _not_stored(kind: BillKind, conn: sqlite3.Connection, acc: sqlite3.Row, p: per.Period, now: dt.datetime, hooks: AutoHooks, out: AutoOutcome) -> None:
    """BILL-FAIL-SHOWN-2820: something unexpected took the draft with everything that was written of it. That is kept as a failure, in a write of its own, so
    that the bill is among those that were not made. The next pass tries at once; a failure after that waits like any other (D-08)."""
    prev = _run_row(kind, conn, acc["id"], p)
    if _settled(prev, now):
        return
    again = prev is not None and prev["status"] == "failed"
    record_run(kind, conn, acc["id"], p, "failed", None, "internal", now, failure_retry(hooks.retry, int(prev["attempts"] or 0) + 1) if again else dt.timedelta(0))
    if not again or prev["error_code"] != "internal":
        _auto_failed(kind, conn, acc["id"], p, "internal")
    out.failed += 1


def _auto_store(kind: BillKind, conn: sqlite3.Connection, acc: sqlite3.Row, p: per.Period, comp: Any, error: str | None, now: dt.datetime,
                hooks: AutoHooks, out: AutoOutcome) -> None:
    """The write half of one (account, period) of a pass, inside its transaction."""
    prev = _run_row(kind, conn, acc["id"], p)
    if _settled(prev, now):
        return  # another pass got here first
    if error == "exists":
        record_run(kind, conn, acc["id"], p, "skipped", None, None, now, hooks.retry)
        out.skipped += 1
        return
    if comp is None:
        again = prev is not None and prev["status"] == "failed"
        record_run(kind, conn, acc["id"], p, "failed", None, error, now, failure_retry(hooks.retry, int(prev["attempts"] or 0) + 1 if again else 1))
        if not again or prev["error_code"] != error:  # D-08: one audit row per failure that is new or whose reason changed
            _auto_failed(kind, conn, acc["id"], p, error or "internal")
        out.failed += 1
        return
    cur = conn.execute(f"SELECT * FROM {kind.accounts_table} WHERE id = ? AND deleted_at IS NULL", (acc["id"],)).fetchone()
    if cur is None or cur["revision"] != acc["revision"]:
        return  # changed meanwhile: the next pass computes it again
    try:
        bid = hooks.insert_draft(conn, cur, p, comp, actor=None, origin="auto", request_id=None, client_request_id=None)
    except ApiError as e:
        there = e.code in ("draft_exists", "period_overlap")
        record_run(kind, conn, acc["id"], p, "skipped" if there else "failed", None, e.code, now, hooks.retry)
        out.skipped += 1
        return
    status, waits = _auto_issue(kind, conn, cur, p, hooks.get_bill(conn, bid), comp, now, hooks) if cur["auto_mode"] == "issue" else ("created", None)
    if status == "created" and hooks.draft_ready is not None:  # a draft waits for review: told once, in this transaction
        hooks.draft_ready(conn, bid, p.start, p.end, waits)
    record_run(kind, conn, acc["id"], p, status, bid, None, now, hooks.retry)
    out.issued += status == "issued"
    out.created += 1


def auto_generate(kind: BillKind, db: Any, now: dt.datetime, hooks: AutoHooks) -> AutoOutcome:
    """`auto_round` without a pause."""
    return bill_rounds.whole(auto_round(kind, db, now, hooks))


def auto_round(kind: BillKind, db: Any, now: dt.datetime, hooks: AutoHooks) -> Generator[None, None, AutoOutcome]:
    """One pass of the automatic generation. Idempotent: the (account, period) run row is written in the same transaction as the draft,
    and the write re-checks it, so a second process, a double tick or a restart in the middle never makes a second bill. The computation
    runs before the write lock, on a read connection; an account changed meanwhile is left for the next pass. Something unexpected in one bill
    is the end of that bill only: a draft that a person issues. When even the draft could not be stored nothing of it is left but that it failed
    (`_not_stored`), and the pass fails after the other bills, so that it is known and the next one tries again. However the pass ends, the bills
    that failed are told. BILLS-TIME-BUDGET-2830: a pause before every bill (services/bill_rounds.py); a round that was dropped in a pause tells
    nothing, and the next one does."""
    out = AutoOutcome()
    with db.connection(mode="read", label=f"{kind.name}.auto.scan") as rconn:
        if hooks.enabled is not None and not hooks.enabled(rconn):
            return out
        delay = dt.timedelta(hours=int(hooks.read_settings(rconn)["auto"]["delay_hours"]))
        accounts = rconn.execute(f"SELECT * FROM {kind.accounts_table} WHERE deleted_at IS NULL AND status = 'active' AND auto_mode != 'off' ORDER BY created_at").fetchall()
        work = [(acc, due_periods(kind, rconn, acc, now, delay, hooks.max_per_account)) for acc in accounts]
    dropped = False
    try:
        yield from _auto_pass(kind, db, now, hooks, work, out)
    except GeneratorExit:
        dropped = True
        raise
    finally:
        if hooks.bills_failed is not None and not dropped:
            hooks.bills_failed(db)
        if hooks.days_not_billed is not None and not dropped:
            hooks.days_not_billed(db)
    return out


def _auto_pass(kind: BillKind, db: Any, now: dt.datetime, hooks: AutoHooks, work: list[tuple[sqlite3.Row, list[per.Period]]], out: AutoOutcome) -> Generator[None, None, None]:
    """The bills of `auto_round`, one after the other, each in a transaction of its own."""
    yield from before_issue.settling(kind, db, hooks.provider, hooks.log)
    broken: Exception | None = None
    for acc, periods in work:
        for p in periods:
            yield
            try:
                with db.connection(mode="read", label=f"{kind.name}.auto.compute") as rconn:
                    if rconn.execute(f"SELECT 1 FROM {kind.table} WHERE account_id = ? AND period_start < ? AND period_end > ? AND state != 'void' LIMIT 1",
                                     (acc["id"], p.end.isoformat(), p.start.isoformat())).fetchone():
                        comp, error = None, "exists"
                    else:
                        comp, error = hooks.compute(rconn, hooks.provider(rconn), acc, p, now), None
            except ApiError as e:
                comp, error = None, e.code
            except Exception:  # noqa: BLE001 - one account never stops the others
                hooks.log.warning(f"automatic {kind.log_word}bill computation failed", exc_info=True)
                comp, error = None, "internal"
            try:
                with db.connection(label=f"{kind.name}.auto.write") as conn:
                    _auto_store(kind, conn, acc, p, comp, error, now, hooks, out)
            except sqlite3.OperationalError:
                raise  # the database itself, not this bill: everything waits for the next pass
            except Exception as e:  # noqa: BLE001 - BILL-SAME-DAYS-REST-2810: one bill never stops the others
                hooks.log.warning(f"automatic {kind.log_word}bill could not be stored", exc_info=True)
                broken = broken or e
                try:
                    with db.connection(label=f"{kind.name}.auto.failed") as conn:
                        _not_stored(kind, conn, acc, p, now, hooks, out)
                except sqlite3.OperationalError:
                    raise
                except Exception:  # noqa: BLE001 - the group itself may be gone by now
                    hooks.log.warning(f"the failure of an automatic {kind.log_word}bill could not be kept", exc_info=True)
    if broken is not None:
        raise broken


# ====================================================================== retention (the SHARED keys)

def _waits(kind: BillKind, conn: sqlite3.Connection, draft: sqlite3.Row, cut: str) -> bool:
    """A draft that is the only one to bill its days: the account ended with its customer, or a bill of these days was cancelled. A draft over
    days of an issued bill, like a correction whose bill was not cancelled, can go."""
    if draft["origin"] == "auto" or draft["period_end"] < cut:
        return False
    days = per.Period(dt.date.fromisoformat(draft["period_start"]), dt.date.fromisoformat(draft["period_end"]))
    if account_span.of(conn, kind.name, draft["account_id"]).last is not None:
        return overlapping(kind, conn, draft["account_id"], days) is None
    return bill_gaps.only_draft(kind, conn, draft["account_id"], days)


def retention(kind: BillKind, db: Any, now: dt.datetime, data_dir: Path | None = None) -> dict[str, int]:
    """Drafts not changed for `energy.draft_retention_days` (30) and documents whose period ended before the first of the month
    `energy.bill_retention_years` (7) back are deleted with their events (and, for a kind with stored PDFs, the files after the commit).
    A document inside the retention years is never deleted, whatever its state or last change, and an older one stays while a credit of the
    customer hangs on it (bill_credit.held). The ledger of used numbers and the automatic-run rows stay, so a number is never reused and an old period is never generated again.

    DATA-RULES-2540 (review D-05): an AUTOMATIC draft (origin `auto`) is not a draft somebody left: its run row settles the period for good,
    so deleting it would leave the period unbilled for ever, silently. It waits for review instead - it is kept until a person issues or
    deletes it, and only the retention years remove it (a period that ended before the cut, as for an issued bill).

    DATA-RULES-2-2550 (DATA-RULES-2540 open question 4, recommendation a): a draft a PERSON made on an automatic account settled the
    automatic pass's period as `skipped` (the period was taken). When the 30 days remove that draft, the period's skipped run rows are
    removed with it, in the same transaction, so the next pass makes the automatic draft (`reopen_runs`). The pass checks for an
    overlapping bill again first, so a period an issued bill covers is skipped again - never a second bill. Corrections are not reopened
    (their issued original covers the period).

    CUSTOMER-TURNOVER-2780: a closed account has no next pass, so there a draft a person made waits like an automatic one.
    BILL-DRAFT-CLEANUP-2800: so does one whose days were on a bill that was cancelled. The pass that made that bill settled the period."""
    eb = _eb()
    with db.connection(label=f"{kind.name}.billing.retention") as conn:
        days = eb._int_setting(conn, "energy.draft_retention_days", 30, 7, 365)
        years = eb._int_setting(conn, "energy.bill_retention_years", 7, 1, 15)
        draft_cut = eb._iso(now - dt.timedelta(days=days))
        today = per.local_date(now, "UTC")
        bill_cut = today.replace(year=today.year - years, day=1).isoformat()
        rows = conn.execute(
            f"SELECT id, account_id, period_start, period_end, origin, replaces_bill_id FROM {kind.table} WHERE state = 'draft' "
            f"AND ((origin != 'auto' AND updated_at < ?) OR (origin = 'auto' AND period_end < ?))",
            (draft_cut, bill_cut)).fetchall()
        rows = [r for r in rows if not _waits(kind, conn, r, bill_cut)]
        drafts = [r["id"] for r in rows]
        cols = f"id, {kind.pdf_column}" if kind.pdf_column else "id"
        old = conn.execute(f"SELECT {cols} FROM {kind.table} WHERE state != 'draft' AND period_end < ?", (bill_cut,)).fetchall()
        held = _credit().held(kind, conn, bill_cut) if old else ()  # BILL-CREDIT-KEPT-2830: money of the customer that can still be asked for
        old = [r for r in old if r["id"] not in held]
        ids = drafts + [r["id"] for r in old]
        for bid in ids:
            conn.execute(f"DELETE FROM {kind.events_table} WHERE bill_id = ?", (bid,))
            conn.execute(f"DELETE FROM {kind.table} WHERE id = ?", (bid,))
        if old:
            conn.execute(f"DELETE FROM bill_payments WHERE kind = ? AND bill_id NOT IN (SELECT id FROM {kind.table})", (kind.name,))
        reopened = sum(reopen_runs(kind, conn, r["account_id"], r["period_start"], r["period_end"])
                       for r in rows if r["origin"] != "auto" and r["replaces_bill_id"] is None)
        if ids:
            details: dict[str, int] = {"drafts": len(drafts), "bills": len(old)}
            if reopened:
                details["reopened"] = reopened
            audit(kind, conn, None, "bill.retention", "*", None, details)
    if data_dir is not None and kind.pdf_column:
        for r in old:
            if r[kind.pdf_column]:
                try:
                    (data_dir / r[kind.pdf_column]).unlink(missing_ok=True)
                except OSError:
                    pass
    return {"drafts": len(drafts), "bills": len(old)}
