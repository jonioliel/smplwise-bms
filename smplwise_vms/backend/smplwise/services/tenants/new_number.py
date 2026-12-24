"""RESIDENT-BILLS-PHONE-OK-2800 (docs/changes/RESIDENT-BILLS-PHONE-OK-2800.md): the office's side of the bills of the days before a new number on
a resident's card. Whether they are shown is decided in one place, on the gate (gate_bills.number_state); that it is the same person is written in
one place, by privacy.say_same_person / unsay_same_person. Here: what the office reads about it, and who may say it."""
from __future__ import annotations

import sqlite3
from collections.abc import Sequence
from functools import cached_property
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
    return Told(conn, [card["id"]], kinds).bills(card["id"])


class Told:
    """The bills of the days before a new number on some cards, read once, and only when they are asked about: most cards have no new number.
    `cards`: the live ones of them that have a number."""

    def __init__(self, conn: sqlite3.Connection, card_ids: Sequence[str], kinds: Sequence[rb.Kind], known: gate_bills.Known | None = None) -> None:
        """`known`: what was read already of these cards and of all their customers."""
        self._conn, self._ids, self._kinds, self._given = conn, card_ids, kinds, known

    @cached_property
    def _cards(self) -> dict[str, dict[str, Any]]:
        return gate_devices.live_cards(self._conn, self._ids)

    @cached_property
    def _known(self) -> gate_bills.Known:
        return self._given or gate_bills.Known(self._conn, list(self._cards.values()), every=True)

    @cached_property
    def _issued(self) -> Sequence[rb.Bill]:
        return rb.issued(self._conn, self._kinds, self._known.customers)

    def bills(self, card_id: str) -> dict[str, Any]:
        card = self._cards.get(card_id)
        if card is None:
            return rb.count([], [])
        return rb.count(self._issued, self._known.stays([card], as_if="confirmed"), self._known.stays([card], as_if="waiting"))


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


def state_of(conn: sqlite3.Connection, card: dict[str, Any], doc: dict[str, Any] | None = None) -> str:
    """`gate_bills.number_state` of a whole card: nobody signs in to one without a number."""
    return gate_bills.number_state(conn, card, doc) if card["phone"] else "none"


def view(conn: sqlite3.Connection, card: dict[str, Any], principal: Principal, kinds: Sequence[rb.Kind]) -> dict[str, Any]:
    """wire/resident_bills.BillsNewNumber, for a caller who manages the residents of the building and keeps bills of these kinds."""
    return views(conn, [card], principal, Told(conn, [card["id"]], kinds))[card["id"]]


def views(conn: sqlite3.Connection, cards: Sequence[dict[str, Any]], principal: Principal, told: Told) -> dict[str, dict[str, Any]]:
    """{card: `view` of it}; `told` was read of all of them."""
    doc, keeps, receive = sd.read(conn), keeps_bills(conn, principal), store.marked(conn, [c["id"] for c in cards])
    names = user_names(conn, {by for c in cards for by in (c["phone_changed_by"], c["same_person_by"]) if by})
    viewer = Viewer(conn, principal)
    return {c["id"]: _view(conn, c, principal, told, doc, (keeps, c["id"] in receive, viewer.sees_phones(c["building_id"])), names) for c in cards}


def _view(conn: sqlite3.Connection, card: dict[str, Any], principal: Principal, told: Told, doc: dict[str, Any], may: tuple[bool, bool, bool],
          names: dict[str, str]) -> dict[str, Any]:
    """`may`: the caller keeps the bills; the card receives them; the caller sees its number."""
    keeps, receives, sees = may
    state = state_of(conn, card, doc)
    changed, rule = state != "none", sd.effective(conn, gate_bills.NEW_NUMBER, doc=doc)
    why = privacy.why_not_same_person(conn, card, principal.user_id) if state in ("waiting", "withdrawn", "open") else None
    return {"card_id": card["id"], "revision": int(card["revision"]), "rule": rule, "state": state,
            "opens_on": gate_number_watch.until(card["phone_changed_at"]) if state == "waiting" and rule == "after_week" else None,
            "changed_at": card["phone_changed_at"] if changed else None, "changed_by": names.get(card["phone_changed_by"]) if changed else None,
            "number": card["phone"][-2:] if sees else None,
            "number_before": _digits(store.number_before(conn, card["id"], tail2(card["phone"]))) if changed and sees else None,
            "said_at": card["same_person_at"] if changed else None, "said_by": names.get(card["same_person_by"]) if changed else None,
            "receives_bills": receives,
            "bills": told.bills(card["id"]) if changed else rb.count([], []),
            "may_confirm": keeps and why is None and state in ("waiting", "withdrawn", "open"), "may_withdraw": keeps and state == "confirmed", "why_not": why}


def confirm(conn: sqlite3.Connection, card: dict[str, Any], revision: int, actor: activity.Actor) -> dict[str, Any]:
    return privacy.say_same_person(conn, card, revision, actor, bills=_bills(conn, card, rb.kinds_on(conn))["count"])


def withdraw(conn: sqlite3.Connection, card: dict[str, Any], revision: int, actor: activity.Actor) -> dict[str, Any]:
    return privacy.unsay_same_person(conn, card, revision, actor, bills=_bills(conn, card, rb.kinds_on(conn))["count"])
