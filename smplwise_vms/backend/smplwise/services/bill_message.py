"""BILL-PAYMENT-TELL-2830 (docs/changes/BILL-PAYMENT-TELL-2830.md): a message to the residents of a bill that a payment of it was cancelled, when the
worker who cancels it asks for it. It goes the way of every message to residents (services/tenants/messages.py: the app, and WhatsApp by the settings
and the consent), and says which bill, never why nor how much. The messages screen does not show it (messages.BILL): a committee reads there too."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..db import new_id
from . import bill_ledger as bl
from . import resident_bills as rb
from .tenants import audience, delivery, gate_bills, gate_devices, messages
from .tenants import gate_bills_store as store

TOLD = "payment_told"
_WHAT = {"electricity": ("חשבון החשמל", "electricity bill"), "water": ("חשבון המים", "water bill")}


def _text(kind: rb.Kind, bill: sqlite3.Row, lang: str) -> tuple[str, str]:
    he, en = _WHAT[kind.name]
    if lang == "he":
        said = (f"אישור התשלום על {he} {bill['number']} בוטל, והחשבון שוב לתשלום." if bill["state"] in rb.OPEN_STATES
                else f"אישור תשלום על {he} {bill['number']} בוטל.")
        return "אישור התשלום בוטל", f"{said} הפרטים נמצאים במסך החשבונות."
    said = (f"The payment confirmation of {en} {bill['number']} was cancelled, and the bill is to pay again." if bill["state"] in rb.OPEN_STATES
            else f"A payment confirmation of {en} {bill['number']} was cancelled.")
    return "Payment confirmation cancelled", f"{said} The details are on the bills screen."


def _plans(conn: sqlite3.Connection, kind: rb.Kind, bill: sqlite3.Row) -> list[tuple[str, delivery.Plan]]:
    """(language, whom it reaches) for each building and language of the people who see this bill in their app, one card for each person."""
    cards: list[str] = []
    for phone in store.phones_of(conn, bill["customer_id"]):
        found = rb.find(conn, gate_bills.stays(conn, gate_devices.cards_of_number(conn, phone)), kind.name, bill["id"])
        if found is not None:
            cards.append(found[1]["stay"].card_id)
    groups: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for c in audience.resolve_cards(conn, cards):
        groups.setdefault((c["building_id"], c["lang"] or "he"), []).append(c)
    out = []
    for (building, lang), people in groups.items():
        plan = delivery.build(conn, building, people, urgent=False, whatsapp=True, board=False, publishing=False)
        plan.entries = [e for e in plan.entries if e.app or e.whatsapp]
        if plan.entries:
            out.append((lang, plan))
    return out


def _kind(ledger: bl.BillKind) -> rb.Kind:
    return next(k for k in rb.KINDS.values() if k.ledger is ledger)


def with_people(ledger: bl.BillKind, conn: sqlite3.Connection, bill: dict[str, Any]) -> dict[str, Any]:
    """`payments.tell_to` of a bill's page: how many people a message about it reaches; counted only where there is a payment to cancel."""
    paid = bill.get("payments")
    if paid and (bill["paid"] or any(p["direction"] == "in" and not p["cancelled"] and not p["credit"] for p in paid["items"])):
        kind = _kind(ledger)
        paid["tell_to"] = sum(plan.people for _lang, plan in _plans(conn, kind, bl.get_bill(ledger, conn, bill["id"])))
    return bill


def is_told(conn: sqlite3.Connection, payment_id: str) -> bool:
    """A refund that is taken back was never confirmed to the resident as a payment of his."""
    row = conn.execute("SELECT direction FROM bill_payments WHERE id = ?", (payment_id,)).fetchone()
    return row is not None and row[0] == "in"


def payment_cancelled(ledger: bl.BillKind, conn: sqlite3.Connection, bid: str, actor: Any, request_id: str | None) -> list[tuple[str, list[messages.Job]]]:
    """Write the message, in the write that cancelled the payment. Returns what `dispatch` hands over once that is committed."""
    kind, bill = _kind(ledger), bl.get_bill(ledger, conn, bid)
    sent, people = [], 0
    for lang, plan in _plans(conn, kind, bill):
        title, body = _text(kind, bill, lang)
        content = {"title": title, "body": body, "urgent": False, "board": False, "whatsapp": True, "publishing": False}
        rule = {"rule": "all", "floors": [], "units": sorted({e.unit_id for e in plan.entries}), "roles": []}
        m, jobs = messages.create(conn, building_id=plan.building_id, rule=rule, content=content, plan=plan,
                                  plan_hash=delivery.plan_token(plan.building_id, rule, content, plan), send_key=f"{messages.BILL}{new_id()}",
                                  author_id=str(getattr(actor, "user_id", None) or ""), author_kind="management", notice_id=None)
        sent.append((m["id"], jobs))
        people += plan.people
    if sent:
        bl.event(ledger, conn, bid, TOLD, actor, {"people": people})
        bl.audit(ledger, conn, actor, "bill.payment_told", bid, request_id, {"people": people})
    return sent


def dispatch(db: Any, sent: list[tuple[str, list[messages.Job]]]) -> None:
    """WhatsApp, after the answer went out and so after the commit (main.CommitBeforeSend); a write that was refused left no message to send."""
    for message_id, jobs in sent:
        messages.dispatch(db, message_id, jobs, urgent=False, publishing=False)
