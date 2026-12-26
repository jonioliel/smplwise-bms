"""RESIDENT-BILLS-PHONE-OK-2800 (docs/changes/RESIDENT-BILLS-PHONE-OK-2800.md): the office's side of the bills of the days before a new number on
a resident's card. Whether they are shown is decided in one place, on the gate (gate_bills.number_state); that it is the same person is written in
one place, by privacy.say_same_person / unsay_same_person. Here: what the office reads about it, and who may say it."""
from __future__ import annotations

import sqlite3
from collections.abc import Sequence
from typing import Any

from ...rbac import INSTALLATION, Principal, authorize
from .. import customers
from .. import resident_bills as rb
from . import activity, gate_bills, gate_devices, gate_number_watch, privacy
from . import gate_bills_store as store
from . import settings_doc as sd
from .access import Viewer
from .file import user_names
from .model import tail2


def _bills(conn: sqlite3.Connection, card: dict[str, Any], kinds: Sequence[rb.Kind]) -> dict[str, Any]:
    """The bills that the word opens, or closes, on this card, as the gate knows it."""
    here = [c for c in gate_devices.cards_of_number(conn, card["phone_key"]) if c["id"] == card["id"]]
    return rb.more_with(conn, kinds, gate_bills.stays(conn, here, as_if="confirmed"), gate_bills.stays(conn, here, as_if="waiting"))


def _digits(tail: str | None) -> str | None:
    return tail.lstrip("·") if tail else tail


def keeps_bills(conn: sqlite3.Connection, principal: Principal) -> bool:
    """Keeps every kind of bills that is on, for the whole installation."""
    return all(authorize(conn, principal, p, INSTALLATION).allowed for p in customers.bill_permissions(conn))


def may_say_on_card(conn: sqlite3.Connection, card: dict[str, Any], principal: Principal) -> bool:
    """On the card itself any manager of the residents but the writer says it in the week. When the days were closed to the number, only who keeps
    the bills; but where residents see no bills, what only a restore closed is said like any new number."""
    closed = card["same_person_by"] and not card["same_person_at"]
    return not closed or keeps_bills(conn, principal) or (card["same_person_by"] == store.RESTORED and not rb.enabled(conn))


def view(conn: sqlite3.Connection, card: dict[str, Any], principal: Principal, kinds: Sequence[rb.Kind]) -> dict[str, Any]:
    """wire/resident_bills.BillsNewNumber, for a caller who manages the residents of the building and keeps bills of these kinds."""
    state = gate_bills.number_state(conn, card) if card["phone"] else "none"  # nobody signs in to a card without a number
    changed, rule = state != "none", sd.effective(conn, gate_bills.NEW_NUMBER)
    names = user_names(conn, {card["phone_changed_by"] or "", card["same_person_by"] or ""} - {""}) if changed else {}
    keeps, sees = keeps_bills(conn, principal), Viewer(conn, principal).sees_phones(card["building_id"])
    why = privacy.why_not_same_person(conn, card, principal.user_id) if state in ("waiting", "withdrawn", "open") else None
    return {"card_id": card["id"], "revision": int(card["revision"]), "rule": rule, "state": state,
            "opens_on": gate_number_watch.until(card["phone_changed_at"]) if state == "waiting" and rule == "after_week" else None,
            "changed_at": card["phone_changed_at"] if changed else None, "changed_by": names.get(card["phone_changed_by"]) if changed else None,
            "number": card["phone"][-2:] if sees else None,
            "number_before": _digits(store.number_before(conn, card["id"], tail2(card["phone"]))) if changed and sees else None,
            "said_at": card["same_person_at"] if changed else None, "said_by": names.get(card["same_person_by"]) if changed else None,
            "receives_bills": store.is_marked(conn, card["id"]),
            "bills": _bills(conn, card, kinds) if changed else {"count": 0, "first": None, "last": None},
            "may_confirm": keeps and why is None and state in ("waiting", "withdrawn", "open"), "may_withdraw": keeps and state == "confirmed", "why_not": why}


def confirm(conn: sqlite3.Connection, card: dict[str, Any], revision: int, actor: activity.Actor) -> dict[str, Any]:
    return privacy.say_same_person(conn, card, revision, actor, bills=_bills(conn, card, rb.kinds_on(conn))["count"])


def withdraw(conn: sqlite3.Connection, card: dict[str, Any], revision: int, actor: activity.Actor) -> dict[str, Any]:
    return privacy.unsay_same_person(conn, card, revision, actor, bills=_bills(conn, card, rb.kinds_on(conn))["count"])
