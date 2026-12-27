"""BILL-CREDIT-NEXT-2830 (docs/changes/BILL-CREDIT-NEXT-2830.md): what was paid above a bill comes off the next bill of the same customer. Electricity to electricity,
water to water.

A use of a credit is two rows of `bill_payments` with one `credit_use`: money that left the bill that was paid too much and came to the next one. So the sums stay in one
place (services/bill_ledger.balances) and the money is counted once. It is taken inside the write transaction that issues the bill, by the state at that moment, and only what
nobody took: two bills at once never take the same credit. The draft says what is expected and takes nothing.

Only money that was written with its sum makes a credit. A line whose bill in force is a correction makes none (what a correction leaves is settled by a person), and a
correction takes none: it keeps what the bill before it had."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from ..db import new_id, now_iso
from . import bill_ledger as bl
from . import bill_payments as pays
from . import how_to_pay
from .bill_ledger import BillKind

NEXT_BILL, SHOW = "next_bill", "show"  # the setting `overpaid`: comes off the next bill, or is only shown
ZERO = Decimal("0.00")


def _settings(conn: sqlite3.Connection) -> dict[str, Any]:
    from . import energy_billing  # imports this module at load time

    return energy_billing.read_settings(conn)


# ====================================================================== what there is to take

def _open(kind: BillKind, conn: sqlite3.Connection, customer_id: str, total: Decimal) -> list[tuple[str, str, Decimal]]:
    """[(the bill that was paid too much, its number, what comes off a bill of `total`)], the oldest first."""
    rows = conn.execute(f"SELECT b.id, b.number, b.state, b.total FROM {kind.table} b JOIN bill_payments p ON p.kind = ? AND p.bill_id = b.id AND p.cancelled_at IS NULL "
                        "AND p.direction = 'in' WHERE b.customer_id = ? AND b.replaces_bill_id IS NULL AND b.replaced_by_bill_id IS NULL AND b.state IN ('issued', 'sent', 'paid') "
                        "GROUP BY b.id ORDER BY MAX(p.paid_on), MAX(p.created_at), b.number", (kind.name, customer_id)).fetchall()
    sums, out = bl.balances(kind, conn, rows), []
    for r in rows:
        take = min(sums[r["id"]].over or ZERO, total)
        if take > 0:
            out.append((r["id"], r["number"], take))
            total -= take
    return out


def held(kind: BillKind, conn: sqlite3.Connection, before: str) -> set[str]:
    """BILL-CREDIT-KEPT-2830: of the bills whose period ended before this day, those that the retention years do not take yet: more was received in their line than the bill
    is for, and it neither came off another bill nor went back; or it came off a bill that is inside the years, which gives it back when it is voided or corrected. One that came
    off a bill that is over too holds nothing, so a row of credits ends. The line of corrections stays whole, because the payment may be written on any bill of it. A fixed
    number of queries, however many bills there are."""
    rows = conn.execute(f"SELECT b.id, b.state, b.total FROM {kind.table} b WHERE b.period_end < ? AND b.state != 'draft' AND {bl.with_money(kind)}", (before,)).fetchall()
    if not rows:
        return set()
    keep = bl.paid_over(kind, conn, rows)
    keep |= {r["id"] for r in conn.execute(
        f"SELECT DISTINCT s.id FROM bill_payments o JOIN {kind.table} s ON s.id = o.bill_id AND s.period_end < ? JOIN bill_payments t ON t.credit_use = o.credit_use "
        f"AND t.direction = 'in' JOIN {kind.table} b ON b.id = t.bill_id AND b.period_end >= ? WHERE o.kind = ? AND o.direction = 'out' AND o.cancelled_at IS NULL",
        (before, before, kind.name)).fetchall()}
    beside: dict[str, list[str]] = {}
    for r in conn.execute(f"SELECT id, replaces_bill_id FROM {kind.table} WHERE period_end < ? AND state != 'draft' AND replaces_bill_id IS NOT NULL", (before,)).fetchall():
        beside.setdefault(r["id"], []).append(r["replaces_bill_id"])
        beside.setdefault(r["replaces_bill_id"], []).append(r["id"])
    ask = list(keep)
    while ask:
        more = {n for bid in ask for n in beside.get(bid, ())} - keep
        keep |= more
        ask = list(more)
    return keep


def goes_on(conn: sqlite3.Connection, bill: Mapping[str, Any]) -> bool:
    """Whether what is paid above this bill will come off the next one, for the window that asks how much was paid."""
    return not bill["replaces_bill_id"] and _settings(conn)["overpaid"] == NEXT_BILL


def expected(kind: BillKind, conn: sqlite3.Connection, settings: Mapping[str, Any], customer_id: str, total: str, replaces: Any | None) -> dict[str, dict[str, Any]]:
    """The section `credit` of a bill that is computed now, or nothing. The bill itself and its VAT are whole; `to_pay` is what it asks for."""
    if replaces is not None or settings["overpaid"] != NEXT_BILL or Decimal(total) <= 0:
        return {}
    items = _open(kind, conn, customer_id, Decimal(total))
    off = sum((n for _id, _no, n in items), ZERO)
    return {"credit": {"items": [{"bill_id": i, "number": no, "amount": f"{n:.2f}"} for i, no, n in items], "total": f"{off:.2f}", "to_pay": f"{Decimal(total) - off:.2f}"}} if items else {}


def refresh(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: dict[str, Any]) -> bool:
    """Inside the write transaction: the section by the state now. True when it is not what was computed before it."""
    if bill["replaces_bill_id"]:
        return False
    settings, was = _settings(conn), snapshot.pop("credit", None)
    now = expected(kind, conn, settings, bill["customer_id"], snapshot["totals"]["total"], None)
    snapshot.update(now)
    if now.get("credit") == was:
        return False
    snapshot.pop("how_to_pay", None)
    snapshot.update(how_to_pay.for_paper(settings, asked(snapshot), False))
    return True


def asked(snapshot: Mapping[str, Any]) -> str:
    """What the bill asks for."""
    return str(snapshot["credit"]["to_pay"] if snapshot.get("credit") else snapshot["totals"]["total"])


# ====================================================================== taking, and giving back

def _pair(kind: BillKind, conn: sqlite3.Connection, source: tuple[str, str], target: tuple[str, str], n: Decimal, on: str, actor: Any, at: str, gone: bool = False) -> None:
    """`gone`: the bill that it came from is older than the retention years, and only the bill it came off is there to write on."""
    use = new_id()
    for bid, direction, other in ((source[0], "out", target), (target[0], "in", source))[gone:]:
        conn.execute("INSERT INTO bill_payments(id, kind, bill_id, direction, amount_agorot, paid_on, reference, by_id, by_name, created_at, credit_use, credit_bill_id, credit_number) "
                     "VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?)",
                     (new_id(), kind.name, bid, direction, int(n * 100), on, getattr(actor, "user_id", None), pays.name_of(actor), at, use, *other))


def take(kind: BillKind, conn: sqlite3.Connection, bid: str, credit: Mapping[str, Any] | None, actor: Any, request_id: str | None) -> None:
    """Right after the bill was issued, in the same transaction: what its section `credit` says is taken. A bill that comes to nothing is paid."""
    if not credit:
        return
    row = bl.get_bill(kind, conn, bid)
    for x in credit["items"]:
        _pair(kind, conn, (x["bill_id"], x["number"]), (bid, row["number"]), Decimal(x["amount"]), row["issue_date"], actor, now_iso())
        pays.touch(kind, conn, x["bill_id"])  # whoever has it open looks at it again before he changes its payments
        bl.event(kind, conn, x["bill_id"], "credit_used", actor, {"amount": x["amount"], "number": row["number"]})
    pays.settle(kind, conn, bid)
    said = {"amount": credit["total"], "numbers": [x["number"] for x in credit["items"]]}
    bl.event(kind, conn, bid, "credit_covered" if Decimal(credit["to_pay"]) == 0 else "credit_taken", actor, said)
    bl.audit(kind, conn, actor, "bill.credit_taken", bid, request_id, said)


@dataclass(frozen=True)
class Cut:
    """This much of a use is over."""
    use: sqlite3.Row  # its row on the bill it came off
    amount: Decimal


def _uses(kind: BillKind, conn: sqlite3.Connection, bid: str, direction: str) -> list[sqlite3.Row]:
    """The uses that count, of the line of this bill, the newest first: `out`, what left it; `in`, what came to it. Each by its row on the bill it came off."""
    ids = [r["id"] for r in pays.bills_of(kind, conn, bid)]
    return conn.execute(f"SELECT t.* FROM bill_payments p JOIN bill_payments t ON t.credit_use = p.credit_use AND t.direction = 'in' WHERE p.kind = ? AND p.direction = ? "
                        f"AND p.credit_use IS NOT NULL AND p.cancelled_at IS NULL AND p.bill_id IN ({','.join('?' * len(ids))}) ORDER BY p.created_at DESC, p.rowid DESC",
                        (kind.name, direction, *ids)).fetchall()


def in_force(kind: BillKind, conn: sqlite3.Connection, bid: str) -> sqlite3.Row:
    row = bl.get_bill(kind, conn, bid)
    while row["replaced_by_bill_id"]:
        row = bl.get_bill(kind, conn, row["replaced_by_bill_id"])
    return row


def _uncovered(kind: BillKind, conn: sqlite3.Connection, bid: str, less: Decimal, lost: dict[str, Decimal]) -> Iterator[Cut]:
    """What was taken from the line of this bill and has no money behind it once the line has `less`: the newest use first, and what the bills it came off gave on to
    others after it. Writes nothing."""
    row = in_force(kind, conn, bid)
    b = bl.balance(kind, conn, row)
    lost[row["id"]] = lost.get(row["id"], ZERO) + less
    cover = max(b.received + b.credit_out - lost[row["id"]] - (b.total if row["state"] != "void" else ZERO), ZERO)
    missing = b.credit_out - cover
    for use in _uses(kind, conn, bid, "out"):
        n = min(missing, Decimal(use["amount_agorot"]) / 100)
        if n <= 0:
            break
        missing -= n
        yield Cut(use, n)
        yield from _uncovered(kind, conn, use["bill_id"], n, lost)


def returns(kind: BillKind, conn: sqlite3.Connection, bid: str, amount: Decimal) -> list[dict[str, Any]]:
    """What the other bills will ask for again when a payment of this sum is taken back from the line, for the window that asks."""
    parts: dict[str, Decimal] = {}
    for cut in _uncovered(kind, conn, bid, amount, {}):
        parts[cut.use["bill_id"]] = parts.get(cut.use["bill_id"], ZERO) + cut.amount
    out = []
    for target, n in parts.items():
        row = in_force(kind, conn, target)
        out.append({"bill_id": row["id"], "number": row["number"], "amount": f"{n:.2f}", "reopens": row["state"] == "paid" and bl.balance(kind, conn, row).still + n > 0})
    return out


def _give_back(kind: BillKind, conn: sqlite3.Connection, cut: Cut, action: str, actor: Any, request_id: str | None) -> None:
    """The use is cancelled, and what is still taken of it is written anew. `action`: what the history of the bill it came off says."""
    t, n = cut.use, Decimal(cut.use["amount_agorot"]) / 100
    s = conn.execute("SELECT * FROM bill_payments WHERE credit_use = ? AND direction = 'out'", (t["credit_use"],)).fetchone()
    number = s["credit_number"] if s else bl.get_bill(kind, conn, t["bill_id"])["number"]  # None: the bill it came from is older than the retention years
    conn.execute("UPDATE bill_payments SET cancelled_at = ?, cancelled_by_id = ?, cancelled_by_name = ?, cancel_reason = '' WHERE credit_use = ?",
                 (now_iso(), getattr(actor, "user_id", None), pays.name_of(actor), t["credit_use"]))
    if cut.amount < n:
        _pair(kind, conn, (t["credit_bill_id"], t["credit_number"]), (t["bill_id"], number), n - cut.amount, t["paid_on"], actor, t["created_at"], gone=s is None)
    said = {"amount": f"{cut.amount:.2f}", "number": t["credit_number"]}
    bl.event(kind, conn, t["bill_id"], action, actor, said)
    if s:
        bl.event(kind, conn, t["credit_bill_id"], "credit_back", actor, {**said, "number": number})
    bl.audit(kind, conn, actor, f"bill.{action}", t["bill_id"], request_id, said)


def again(kind: BillKind, conn: sqlite3.Connection, bid: str, only: set[str] | None = None) -> None:
    """Count again a bill whose money or credit changed, with the corrections after it (BILL-CREDIT-MARK-2830). A mark without a sum on one of them said that nothing was left
    when it was written, and it counts as the sum of its bill. When the line does not have that sum any more it says nothing, and it goes. `only`: the marks to look at,
    where one can also be of money that nobody wrote (bill_payments.alone); in a line with a credit there is none (bill_payments.pay)."""
    pays.settle(kind, conn, bid)
    row = bl.get_bill(kind, conn, bid)
    customer, had = row["customer_id"], bl.balance(kind, conn, row).received
    while row["replaced_by_bill_id"]:
        row = bl.get_bill(kind, conn, row["replaced_by_bill_id"])
        if row["customer_id"] != customer:  # one from before BILL-CORRECT-CUSTOMER-2800, of an account that passed to somebody else
            continue
        if (only is None or row["id"] in only) and row["paid_at"] and not pays.has_sums(kind, conn, row["id"]) and Decimal(row["total"]) != had:
            pays.settle(kind, conn, row["id"])
            row = bl.get_bill(kind, conn, row["id"])
        had = bl.balance(kind, conn, row).received
    pays.recount(kind, conn, bid)


def uncover(kind: BillKind, conn: sqlite3.Connection, bid: str, actor: Any, request_id: str | None) -> None:
    """After a payment was taken back: what came off other bills and has no money behind it any more is asked for there again, by their own day."""
    cuts = list(_uncovered(kind, conn, bid, ZERO, {}))
    for cut in cuts:
        _give_back(kind, conn, cut, "credit_returned", actor, request_id)
    for target in dict.fromkeys(cut.use["bill_id"] for cut in cuts):
        again(kind, conn, target)
    if cuts:
        again(kind, conn, bid)  # what came back to this bill may be all it was short of


def fit(kind: BillKind, conn: sqlite3.Connection, bid: str, actor: Any, request_id: str | None) -> None:
    """A correction that is smaller than its line had: the credit pays only what the money on the bill leaves, and the rest is of the bill it came from again."""
    b = bl.balance(kind, conn, bl.get_bill(kind, conn, bid))
    _release(kind, conn, bid, b.credit_in - kept(b.total, b.received, b.credit_in), actor, request_id)


def kept(total: Decimal, received: Decimal, credit_in: Decimal) -> Decimal:
    """How much of the credit a bill of `total` needs beside the money that was received for it."""
    return min(credit_in, max(total - (received - credit_in), ZERO))


def release(kind: BillKind, conn: sqlite3.Connection, bid: str, actor: Any, request_id: str | None) -> None:
    """The bill is voided: all of it is of the bill it came from again, and the next bill takes it."""
    _release(kind, conn, bid, bl.balance(kind, conn, bl.get_bill(kind, conn, bid)).credit_in, actor, request_id)


def _release(kind: BillKind, conn: sqlite3.Connection, bid: str, back: Decimal, actor: Any, request_id: str | None) -> None:
    moved = []
    for use in _uses(kind, conn, bid, "in") if back > 0 else ():
        n = min(back, Decimal(use["amount_agorot"]) / 100)
        if n > 0:
            _give_back(kind, conn, Cut(use, n), "credit_released", actor, request_id)
            moved += [use["bill_id"], use["credit_bill_id"]]  # BILL-CREDIT-ONCE-2830: the mark of the bill that lost it goes too, or it counts as paid without a sum
            back -= n
    for touched in dict.fromkeys(moved):
        if conn.execute(f"SELECT 1 FROM {kind.table} WHERE id = ?", (touched,)).fetchone():  # one that is older than the retention years is gone
            again(kind, conn, touched)


def of(kind: BillKind, bill: Mapping[str, Any], snapshot: Mapping[str, Any], b: bl.Balance) -> dict[str, Any]:
    """The section of the bill, as it was sealed or as the draft expects it. `credit_moved`: what comes off it now is something else."""
    said = snapshot.get("credit")
    moved = said is not None and bill["state"] in ("issued", "sent", "paid") and Decimal(said["total"]) != b.credit_in
    return {"credit": said, **({"credit_moved": True} if moved else {})}


__all__ = ["NEXT_BILL", "SHOW", "again", "asked", "expected", "fit", "goes_on", "held", "kept", "of", "refresh", "release", "returns", "take", "uncover"]
