"""BILL-PAID-AMOUNT-2830 (docs/changes/BILL-PAID-AMOUNT-2830.md): how much was paid of a bill, and taking a payment back. Electricity and water.

Every payment is a row of `bill_payments`: whole agorot, received from the customer or gone back to them. A row is never deleted and never moves to another
bill, only cancelled with a reason. The mark on the bill itself (state `paid`, `paid_at`, `paid_ref`) says that nothing is left of it, and follows the rows. What
was received counts for the whole line of a bill: the bill and those it corrected. The sums are in one place, services/bill_ledger.balance.

A bill that was marked as paid without a sum (every bill until 2.83, and a client that sends none) has no rows. No sum is made up for it."""
from __future__ import annotations

import re
import sqlite3
from collections.abc import Mapping
from decimal import Decimal
from typing import Any

from ..db import new_id, now_iso
from ..error_text import tpl
from ..errors import ApiError, conflict, not_found
from . import bill_ledger as bl
from .bill_ledger import BillKind

_SUM = re.compile(r"[0-9]{1,8}(\.[0-9]{1,2})?")


def agorot(amount: str) -> int:
    """A sum of money above 0 as whole agorot; anything else is refused."""
    n = int(Decimal(amount) * 100) if _SUM.fullmatch(amount) else 0
    if n <= 0:
        raise ApiError(422, "validation", "יש לכתוב סכום גדול מאפס, עד שתי ספרות אחרי הנקודה.", details={"fields": ["amount"]})
    return n


def pay(kind: BillKind, conn: sqlite3.Connection, bid: str, amount: str | None, at: str, reference: str, actor: Any, request_id: str | None,
        row_version: int | None = None, client_request_id: str | None = None) -> None:
    """Write a payment of this bill: money from the customer, or back to them while more was received than the bill is for. The bill is marked as paid
    when nothing is left. The same press (`client_request_id`) sent again changes nothing. Without `amount`: the mark alone, as before there were sums. Not for the rest of
    a bill whose line has a credit: the credit can go back, and then nobody knows how much of the mark was money."""
    if amount is None:
        row = bl.get_bill(kind, conn, bid)
        b = bl.balance(kind, conn, row)
        if has_sums(kind, conn, bid) or (row["state"] in ("issued", "sent") and b.still and (b.credit_in or b.credit_out)):
            raise ApiError(422, "amount_required", "בחשבון הזה כבר נרשם תשלום, ולכן צריך לכתוב גם כמה שולם עכשיו.", details={"fields": ["amount"]})
        bl.mark_paid(kind, conn, bid, at, reference, actor, request_id, row_version)
        return
    n = agorot(amount)
    row = bl.get_bill(kind, conn, bid)
    was = conn.execute("SELECT * FROM bill_payments WHERE client_request_id = ?", (client_request_id,)).fetchone() if client_request_id else None
    if was is not None:
        if (was["kind"], was["bill_id"], was["amount_agorot"], was["paid_on"], was["reference"]) != (kind.name, bid, n, at, reference):
            raise conflict("payment_already_written", "התשלום כבר נרשם בניסיון הקודם, עם הפרטים שנשלחו אז. יש לרענן את החשבון לפני רישום נוסף.")
        return
    bl.check_version(row, row_version)
    b = bl.balance(kind, conn, row)
    if row["state"] not in ("issued", "sent") and not (row["state"] == "paid" and b.over):
        raise conflict("bill_state", tpl("אי אפשר לסמן כשולם חשבון במצב {state_he}.", state_he=kind.state_he[row['state']]), state=row["state"])
    direction = b.direction
    pid = new_id()
    conn.execute("INSERT INTO bill_payments(id, kind, bill_id, direction, amount_agorot, paid_on, reference, client_request_id, by_id, by_name, created_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (pid, kind.name, bid, direction, n, at, reference, client_request_id, getattr(actor, "user_id", None), name_of(actor), now_iso()))
    settle(kind, conn, bid)
    said = {"amount": _money(n), "direction": direction, "on": at}
    done = row["state"] != "paid" and bl.get_bill(kind, conn, bid)["state"] == "paid"
    bl.event(kind, conn, bid, "paid" if done else "payment", actor, said)
    bl.audit(kind, conn, actor, "bill.paid" if done else "bill.payment", bid, request_id, {**said, "payment": pid})


def cancel(kind: BillKind, conn: sqlite3.Connection, bid: str, payment_id: str, reason: str, actor: Any, request_id: str | None,
           row_version: int | None = None) -> None:
    """Take back a payment of this bill, or of one that it corrected. It stays written, with who, when and why; what is left is counted again."""
    bl.check_version(bl.get_bill(kind, conn, bid), row_version)
    p = next((p for p in _line(kind, conn, bid) if p["id"] == payment_id), None)
    if p is None:
        raise not_found("התשלום הזה לא נמצא.")
    if p["credit_use"]:
        raise conflict("payment_is_credit", "זו זכות מחשבון אחר, ולא תשלום. היא חוזרת לבד כשמבטלים את החשבון או את התשלום העודף.")
    reason = _reason(reason)
    if p["cancelled_at"]:
        raise conflict("payment_cancelled", "התשלום הזה כבר בוטל.")
    marks = alone(kind, conn, p["bill_id"])
    conn.execute("UPDATE bill_payments SET cancelled_at = ?, cancelled_by_id = ?, cancelled_by_name = ?, cancel_reason = ? WHERE id = ?",
                 (now_iso(), getattr(actor, "user_id", None), name_of(actor), reason, payment_id))
    _taken_back(kind, conn, p["bill_id"], {"reason": reason, "on": p["paid_on"], "amount": _money(p["amount_agorot"]), "direction": p["direction"]}, actor, request_id, marks)


def cancel_mark(kind: BillKind, conn: sqlite3.Connection, bid: str, reason: str, actor: Any, request_id: str | None, row_version: int | None = None) -> None:
    """Take back a mark that has no sum."""
    row = bl.get_bill(kind, conn, bid)
    bl.check_version(row, row_version)
    reason = _reason(reason)
    if not row["paid_at"] or _own(kind, conn, bid):
        raise conflict("bill_state", "אין בחשבון הזה סימון תשלום בלי סכום.", state=row["state"])
    marks = alone(kind, conn, bid)
    conn.execute(f"UPDATE {kind.table} SET paid_at = NULL, paid_ref = NULL WHERE id = ?", (bid,))
    _taken_back(kind, conn, bid, {"reason": reason, "on": row["paid_at"][:10]}, actor, request_id, marks)


def of(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, snapshot: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """The payments of a bill and of those it corrected, for its page, the first one first. `recorded`: every payment that counts has a sum; without one
    it is not said how much was received. `snapshot`: the sealed bill, that says what was paid before it; `paid_before_moved` when that is not so any more."""
    from . import bill_credit  # counts with this module

    b = bl.balance(kind, conn, bill)
    numbers = {r["id"]: r["number"] for r in bills_of(kind, conn, bill["id"])}
    items = [{"id": p["id"], "bill_id": p["bill_id"], "number": numbers[p["bill_id"]], "direction": p["direction"], "amount": _money(p["amount_agorot"]),
              "on": p["paid_on"], "reference": p["reference"], "by": p["by_name"], "at": p["created_at"],
              "cancelled": {"at": p["cancelled_at"], "by": p["cancelled_by_name"] or "", "reason": p["cancel_reason"]} if p["cancelled_at"] else None,
              "credit": {"bill_id": p["credit_bill_id"], "number": p["credit_number"]} if p["credit_use"] else None,
              "returns": bill_credit.returns(kind, conn, p["bill_id"], Decimal(p["amount_agorot"]) / 100)
              if b.credit_out and p["direction"] == "in" and not p["cancelled_at"] and not p["credit_use"] else []}
             for p in _line(kind, conn, bill["id"])]
    sealed = (snapshot or {}).get("paid_before")
    moved = b.waits and sealed is not None and (b.before is None or Decimal(b.before["total"]) != Decimal(sealed["total"]))
    return {"payments": {"items": items, "recorded": b.written, "received": _str(b.money if b.written else None), "credit_in": _str(b.credit_in or None), "credit_out": _str(b.credit_out or None), "over_goes_on": bill_credit.goes_on(conn, bill), "tell_to": 0, "left": _str(b.left), "over": _str(b.over),
                         "next": b.direction, "to_refund": _str(-b.still) if b.direction == "out" else None}, **bill_credit.of(kind, bill, snapshot or {}, b), **({"paid_before_moved": True} if moved else {})}


def _str(value: Decimal | None) -> str | None:
    return None if value is None else f"{value:.2f}"


def _money(n: int) -> str:
    return f"{Decimal(n) / 100:.2f}"


def name_of(actor: Any) -> str:
    return str(getattr(actor, "display_name", None) or getattr(actor, "username", None) or "")


def _reason(reason: str) -> str:
    if not reason or not reason.strip():
        raise ApiError(422, "reason_required", "חובה לכתוב למה מבטלים את התשלום.", details={"fields": ["reason"]})
    return reason.strip()


def bills_of(kind: BillKind, conn: sqlite3.Connection, bid: str) -> list[sqlite3.Row]:
    """The bill and those it corrected, of the same customer."""
    return conn.execute(f"WITH RECURSIVE line(id, customer_id) AS (SELECT id, customer_id FROM {kind.table} WHERE id = ? UNION "
                        f"SELECT b.replaces_bill_id, line.customer_id FROM line JOIN {kind.table} b ON b.id = line.id WHERE b.replaces_bill_id IS NOT NULL) "
                        f"SELECT b.id, b.number FROM line JOIN {kind.table} b ON b.id = line.id AND b.customer_id = line.customer_id", (bid,)).fetchall()


def _line(kind: BillKind, conn: sqlite3.Connection, bid: str) -> list[sqlite3.Row]:
    ids = [r["id"] for r in bills_of(kind, conn, bid)]
    return conn.execute(f"SELECT * FROM bill_payments WHERE kind = ? AND bill_id IN ({','.join('?' * len(ids))}) ORDER BY created_at, rowid", (kind.name, *ids)).fetchall()


def _own(kind: BillKind, conn: sqlite3.Connection, bid: str) -> list[sqlite3.Row]:
    """The payments that count, of this bill alone."""
    return conn.execute("SELECT * FROM bill_payments WHERE kind = ? AND bill_id = ? AND cancelled_at IS NULL ORDER BY created_at, rowid", (kind.name, bid)).fetchall()


def has_sums(kind: BillKind, conn: sqlite3.Connection, bid: str) -> bool:
    return bool(_own(kind, conn, bid))


def alone(kind: BillKind, conn: sqlite3.Connection, bid: str) -> set[str]:
    """The corrections after this bill that were marked without a sum when nothing was left to settle: such a mark is of no money. Of the same customer: the money of one
    is not counted for another (bill_ledger.balances)."""
    out, row = set(), bl.get_bill(kind, conn, bid)
    customer, had = row["customer_id"], bl.balance(kind, conn, row).received
    while row["replaced_by_bill_id"]:
        row = bl.get_bill(kind, conn, row["replaced_by_bill_id"])
        if row["customer_id"] != customer:
            continue
        if row["paid_at"] and not has_sums(kind, conn, row["id"]) and Decimal(row["total"]) == had:
            out.add(row["id"])
        had = bl.balance(kind, conn, row).received
    return out


def settle(kind: BillKind, conn: sqlite3.Connection, bid: str) -> None:
    """The mark of a bill after its payments changed. It is paid once its own payments left nothing to pay; what the customer paid above the sum is a
    credit, and a correction that waits for a refund is settled by the refund. Otherwise it goes back to where it was. One that was replaced or voided
    stays so, and its mark goes with its last payment."""
    row = bl.get_bill(kind, conn, bid)
    own = _own(kind, conn, bid)
    b, in_force = bl.balance(kind, conn, row), row["state"] in ("issued", "sent", "paid")
    done = bool(own) and (b.still == 0 or (b.still < 0 and not b.asks_all and any(p["direction"] == "in" for p in own))) and bool(in_force or row["paid_at"])
    last = next((p for p in reversed(own) if p["credit_use"] is None), own[-1] if own else None)  # a credit that was taken from the bill is not its day
    state = row["state"] if not in_force else "paid" if done else "sent" if row["sent_at"] else "issued"
    conn.execute(f"UPDATE {kind.table} SET state = ?, paid_at = ?, paid_ref = ?, row_version = row_version + 1, updated_at = ? WHERE id = ?",
                 (state, last["paid_on"] if done else None, last["reference"] if done else None, now_iso(), bid))


def touch(kind: BillKind, conn: sqlite3.Connection, bid: str) -> None:
    conn.execute(f"UPDATE {kind.table} SET row_version = row_version + 1, updated_at = ? WHERE id = ?", (now_iso(), bid))


def recount(kind: BillKind, conn: sqlite3.Connection, bid: str) -> None:
    """Count again: the bill whose payments changed, and the one that is in force instead of it."""
    settle(kind, conn, bid)
    row = bl.get_bill(kind, conn, bid)
    while row["replaced_by_bill_id"]:
        row = bl.get_bill(kind, conn, row["replaced_by_bill_id"])
    if row["id"] != bid and (row["state"] != "paid" or _own(kind, conn, row["id"])):  # one marked as paid without a sum stays: nothing says how much that was
        settle(kind, conn, row["id"])


def after_restore(conn: sqlite3.Connection) -> int:
    """After a restore whose bills and payments may be of two moments (a merge, or an archive from before this table): a payment of a bill that is not there,
    or is a draft again, goes, and with a use of a credit its other half too. Every other bill with payments that count is counted again (one that has none may be
    marked as paid without a sum). Returns how many went."""
    from . import bill_credit
    from . import energy_billing as eb
    from . import water_billing as wb

    gone = 0
    for kind in (eb.KIND, wb.KIND):
        lost = f"bill_id NOT IN (SELECT id FROM {kind.table} WHERE state != 'draft')"
        used = f"credit_use IN (SELECT credit_use FROM bill_payments WHERE kind = ? AND credit_use IS NOT NULL AND {lost})"
        halves = {r["bill_id"] for r in conn.execute(f"SELECT bill_id FROM bill_payments WHERE kind = ? AND {used} AND NOT ({lost})", (kind.name, kind.name)).fetchall()}
        gone += conn.execute(f"DELETE FROM bill_payments WHERE kind = ? AND ({lost} OR {used})", (kind.name, kind.name)).rowcount
        counted = {r["bill_id"] for r in conn.execute("SELECT DISTINCT bill_id FROM bill_payments WHERE kind = ? AND cancelled_at IS NULL", (kind.name,)).fetchall()}
        for bid in sorted(halves | counted):
            (bill_credit.again if bid in halves else recount)(kind, conn, bid)
        for r in conn.execute("SELECT DISTINCT bill_id FROM bill_payments WHERE kind = ? AND cancelled_at IS NULL AND credit_use IS NOT NULL AND direction = 'out' ORDER BY bill_id",
                              (kind.name,)).fetchall():
            bill_credit.uncover(kind, conn, r["bill_id"], None, None)  # no more is used of a credit than there is
    return gone


BILL_TABLES = {"energy": "energy_bills", "water": "water_bills"}


def money(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """BILL-RESTORE-COUNT-2830: the payments and refunds that count, by id. A credit that came off a bill is no money, so it is not here."""
    return {r["id"]: dict(r) for r in conn.execute("SELECT id, kind, bill_id, direction, amount_agorot FROM bill_payments WHERE cancelled_at IS NULL AND credit_use IS NULL").fetchall()}


def stays(now: Mapping[str, dict[str, Any]], archive: Mapping[str, list[dict[str, Any]]]) -> dict[str, dict[str, Any]]:
    """Which of them are there after a `replace` restore of an archive with these tables: those it has; and when it is from before the payments, those of
    a bill that it has and that is not a draft in it, or of a kind whose bills it does not have at all."""
    if "bill_payments" in archive:
        ids = {r["id"] for r in archive["bill_payments"]}
        return {i: p for i, p in now.items() if i in ids}
    bills = {kind: {r["id"] for r in archive[t] if r["state"] != "draft"} for kind, t in BILL_TABLES.items() if t in archive}
    return {i: p for i, p in now.items() if p["kind"] not in bills or p["bill_id"] in bills[p["kind"]]}


def lost(before: Mapping[str, dict[str, Any]], after: Mapping[str, dict[str, Any]]) -> dict[str, Any]:
    """How many of the payments and of the refunds went, and how much money they are. `kinds`: of which bills (`told` takes it out)."""
    gone = [p for i, p in before.items() if i not in after]
    received, back = ([p["amount_agorot"] for p in gone if p["direction"] == d] for d in ("in", "out"))
    return {"payments": len(received), "amount": _money(sum(received)), "refunds": len(back), "refunded": _money(sum(back)), "kinds": sorted({p["kind"] for p in gone})}


def not_added(conn: sqlite3.Connection, archive: list[dict[str, Any]] | None, before: Mapping[str, dict[str, Any]]) -> int:
    """How many payments of an archive a `merge` did not add, because their bill is not there or is a draft today."""
    here = {r["id"] for r in conn.execute("SELECT id FROM bill_payments").fetchall()} | set(before)
    return sum(1 for r in archive or [] if r["id"] not in here and not r.get("cancelled_at") and not r.get("credit_use"))


def seen_by(conn: sqlite3.Connection, principal: Any) -> set[str]:
    """The kinds of bills whose sums this user may see. Asked before a restore, which may replace the roles."""
    from ..rbac import INSTALLATION, authorize

    return {kind for kind in BILL_TABLES if any(authorize(conn, principal, f"{kind}.{p}", INSTALLATION).allowed for p in ("manage", "bills"))}


def told(what: Mapping[str, Any], seen: set[str]) -> dict[str, Any]:
    """`lost` for an answer: the sums only to somebody who may see all of them, how many to everybody who may restore."""
    sums = set(what["kinds"]) <= seen
    return {"payments": what["payments"], "amount": what["amount"] if sums else None, "refunds": what["refunds"], "refunded": what["refunded"] if sums else None}


def _taken_back(kind: BillKind, conn: sqlite3.Connection, bid: str, said: dict[str, Any], actor: Any, request_id: str | None, marks: set[str]) -> None:
    from . import bill_credit  # counts with this module

    bill_credit.again(kind, conn, bid, marks)
    bill_credit.uncover(kind, conn, bid, actor, request_id)
    bl.event(kind, conn, bid, "payment_cancelled", actor, said)
    bl.audit(kind, conn, actor, "bill.payment_cancelled", bid, request_id, {k: v for k, v in said.items() if k != "reason"})
