"""CUSTOMER-CARD-RESIDENT-VIEW-2810 (docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md): what the residents' app shows each person of a customer of
the bills, and why somebody sees nothing.

Nothing is decided here. Whose bills and of which days: `gate_bills.Known.stays`; which bills those days show: `resident_bills.seen` - the
functions that answer the resident himself. A reason is found by asking them again with one thing changed: as if he were marked, as if his number
were confirmed, as if the days after leaving never ended. So a reason is said only when it really stands in the way.

Who is told: the bills are for whoever sees the bills of the customer (`Reach.holds`, each kind by itself: the audited 403 without any), their
consumption for whoever also sees that on the card (`Reach.reads_use`), and the people for whoever sees the residents of their building. The number in
full is for whoever may ask its own route."""
from __future__ import annotations

from collections.abc import Sequence
from functools import cached_property
from pathlib import Path
from typing import Any

from ..errors import not_found
from ..i18n import t
from ..rbac import INSTALLATION, authorize
from . import customers as svc
from . import page_access
from . import resident_bills as rb
from .customer_span import Span
from .customers import Reach
from .tenants import gate_app, gate_bills, gate_bills_store, gate_card_units, gate_crypto, gate_devices, gate_number_watch, gate_payments, gate_session, new_number
from .tenants import settings_doc as sd
from .tenants.file import BILL_KEEPERS
from .tenants.model import MANAGE

NEW_NUMBER_ROUTE = "/resident-bills/new-number"
Cards = list[dict[str, Any]]


class _Card:
    """One customer's card for one caller: his people with what the rule needs of them, read once."""

    def __init__(self, reach: Reach, data_dir: Path, customer_id: str, card_id: str | None = None) -> None:
        self.reach, self.conn, self.customer_id = reach, reach.conn, customer_id
        on = rb.kinds_on(self.conn)
        held = [k for k in on if reach.holds(BILL_KEEPERS[k.name])]
        if not held:
            reach.needs(BILL_KEEPERS[on[0].name if on else "electricity"])  # the audited 403, before anything is said of this customer
        if not rb.enabled(self.conn):
            raise not_found(t("resident_bills.not_found"))
        self.billing = reach.customer(customer_id)["energy_customer_id"]
        # CUSTOMER-RESIDENT-VIEW-2830: the app's list is of all the customer's places. Whoever keeps the bills of some buildings is told it only of a
        # customer who has nothing outside them; a part of it would be said as if it were the whole, and a count would tell of the other building
        self.kinds = [k for k in held if self._whole(reach.span, BILL_KEEPERS[k.name])]
        self.without = [k for k in on if k not in self.kinds]
        everybody = svc.contacts(self.conn, customer_id)
        self.marked = {p["card_id"] for p in everybody if p["sees_bills"]}
        self.everybody = [p for p in everybody if card_id in (None, p["card_id"])]
        self.people = [p for p in self.everybody if self.kinds and reach.building(p["building_id"])]
        self.rows = gate_bills_store.cards(self.conn, [p["card_id"] for p in self.everybody])
        self.live = gate_devices.live_cards(self.conn, self.rows, waiting=True)
        self.day = gate_devices.today(self.conn)
        self.numbers = gate_devices.cards_of_numbers(self.conn, {self.rows[c]["phone_key"] for c in self.live})
        self.app = self._connected(data_dir)
        open_now = {c["id"]: c for cards in (*self.numbers.values(), list(self.live.values())) for c in cards if not self.waits(c["id"])}
        self.known = gate_bills.Known(self.conn, list(open_now.values()), every=True)
        self.today, self.doc = gate_payments.today(self.conn), sd.read(self.conn)

    def _whole(self, span: Span, permission: str) -> bool:
        return span.all_of(self.customer_id, None, permission)

    def counts(self, module: str) -> bool:
        """The consumption of every account of the customer is this caller's to see, as on the card itself."""
        return self.reach.reads_use(module) and (self.reach.used_accounts(module) is None or self._whole(self.reach.span.by_role, f"{module}.view"))

    def _connected(self, data_dir: Path) -> set[str]:
        try:
            key = gate_crypto.module_key(data_dir, create=False)
        except gate_crypto.GateKeyError:
            return set()  # no phone was ever connected
        return gate_session.connected(self.conn, key, self.numbers)

    @cached_property
    def issued(self) -> list[rb.Bill]:
        return rb.issued(self.conn, self.kinds, [self.billing] if self.billing else [])

    def waits(self, card_id: str) -> bool:
        """The first day on this card has not come: until then it opens nothing (gate_devices.cards_of_number)."""
        return card_id in self.live and (self.live[card_id]["lives_from"] or "") > self.day

    def cards(self, card_id: str) -> Cards:
        """The cards that a phone of this person signs in to today: those of his number. Without a number it is this card alone, as it will be."""
        if card_id not in self.live:
            return []
        if self.rows[card_id]["phone_key"]:
            return self.numbers.get(self.rows[card_id]["phone_key"], [])
        return [] if self.waits(card_id) else [self.live[card_id]]

    @cached_property
    def _places(self) -> tuple[list[dict[str, Any]], dict[str, list[dict[str, Any]]], dict[str, str]]:
        """What the customer holds since a written day, the further units of his people, and the floor of each unit of theirs."""
        extras = gate_card_units.extra_units(self.conn, list(self.live))
        units = {c["unit_id"] for c in self.live.values()} | {u["unit_id"] for of in extras.values() for u in of}
        held = [h for h in gate_bills_store.holdings_of(self.conn, [self.customer_id]) if h["starts_on"]]
        return held, extras, gate_bills_store.floors_of(self.conn, sorted(units))

    def begins(self, card_id: str) -> str | None:
        """The first day of this person at a place of the customer, by his card and by the customer's entry, while it is still ahead."""
        if card_id not in self.live:
            return None
        held, extras, floors = self._places
        own = [self.live[card_id], *extras.get(card_id, ())]
        last = self.rows[card_id]["lives_until"] or rb.FOREVER
        days = [max(h["starts_on"], u["lives_from"] or "") for h in held for u in own
                if (h["unit_id"] == u["unit_id"] or (not h["unit_id"] and h["floor_id"] == floors.get(u["unit_id"])))
                and max(h["starts_on"], u["lives_from"] or "") <= min(h["ends_on"] or rb.FOREVER, last)]
        return min((d for d in days if d > self.day), default=None)

    def stays(self, cards: Cards, **asked: Any) -> list[rb.Stay]:
        """His stays at this customer; what he has at another one is on that one's card."""
        return [s for s in self.known.stays(cards, **asked) if s.customer_id == self.billing]


# ---------------------------------------------------------------- the whole card

def card(reach: Reach, data_dir: Path, customer_id: str) -> dict[str, Any]:
    """wire/customer_resident_view.CustomerResidentView."""
    c = _Card(reach, data_dir, customer_id)
    numbers = _numbers(c)
    return {"customer_id": customer_id, "kinds": [k.name for k in c.kinds], "without": [k.name for k in c.without], "app_on": gate_app.is_open(c.conn), "issued": len(c.issued),
            "people": [_person(c, p["card_id"], numbers.get(p["card_id"])) for p in c.people], "elsewhere": len(c.people) < len(c.everybody), "hidden": _hidden(c)}


def _hidden(c: _Card) -> list[dict[str, Any]]:
    """The customer's part of GET /resident-bills/hidden (`gate_bills.people`): of all his people, whoever this caller may see - it is of the bills."""
    his = [(now[0], c.stays(cards, also_left=True)[0]) for cards in c.numbers.values() if (now := c.stays(cards))]
    return rb.hidden(c.conn, c.kinds, {c.billing: his}) if his else []


def _person(c: _Card, card_id: str, number: dict[str, Any] | None) -> dict[str, Any]:
    row, cards = c.rows[card_id], c.cards(card_id)
    marked = card_id in c.marked or any(x["id"] in c.marked for x in cards)
    stays, as_marked, whole = c.stays(cards), c.stays(cards, as_if=gate_bills.MARKED), c.stays(cards, as_if="confirmed")
    closed = rb.count(c.issued, whole, as_marked)  # what the word about his number would open, on whichever of his cards it is
    starts_on = None if whole else c.begins(card_id)
    left = card_id not in c.live or (not whole and not starts_on and bool(c.stays(cards, as_if="confirmed", also_left=True)))
    app = bool(row["phone_key"]) and row["phone_key"] in c.app
    why = ["left"] if left else [reason for reason, holds in (
        ("not_yet", starts_on is not None), ("not_marked", not marked), ("no_number", not row["phone_key"]),
        ("no_app", bool(row["phone_key"]) and not app and not starts_on), ("new_number", closed["count"] > 0)) if holds]
    if not left and not starts_on and not rb.seen(whole, c.issued):
        why.append(_nothing(c, whole))
    since, until = rb.span(stays, c.today, gate_payments.now_iso()) if stays else (None, None)
    return {"card_id": card_id, "app": app and not left, "starts_on": starts_on, "since": since, "until": until, "bills": rb.count(c.issued, stays),
            "with_mark": None if marked or left else rb.count(c.issued, as_marked), "waiting": rb.count([], []) if left else closed,
            "opens_on": _opens_on(c, cards) if closed["count"] and not left else None, "why": why, "new_number": number}


def _opens_on(c: _Card, cards: Cards) -> str | None:
    """When all that waits for the word opens by itself; None when somebody has to say it."""
    if sd.effective(c.conn, gate_bills.NEW_NUMBER, doc=c.doc) != "after_week":
        return None
    closed = [(row, state) for x in cards if (row := c.rows.get(x["id"])) and (state := new_number.state_of(c.conn, row, c.doc)) in gate_bills.CLOSED]
    return max((gate_number_watch.until(row["phone_changed_at"]) for row, _state in closed), default=None) if all(s == "waiting" for _row, s in closed) else None


def _nothing(c: _Card, stays: Sequence[rb.Stay]) -> str:
    """Why there is no bill for him also once he is marked and his number is confirmed."""
    if not c.issued:
        return "no_bills"
    if not stays:
        return "no_days"
    return "no_unit" if any(rb.inside(s.days, *b.days) for s in stays for b in c.issued) else "other_days"


def _numbers(c: _Card) -> dict[str, dict[str, Any]]:
    """The new numbers in full (wire/resident_bills.BillsNewNumber), of the cards about which this caller may ask GET /resident-bills/new-number:
    whoever manages the residents of the building, has their page and keeps bills himself."""
    kinds = [k for k in rb.kinds_on(c.conn) if authorize(c.conn, c.reach.principal, BILL_KEEPERS[k.name], INSTALLATION).allowed]
    changed = [c.rows[p["card_id"]] for p in c.people if p["card_id"] in c.live and c.reach.viewer.holds(MANAGE, p["building_id"])
               and new_number.state_of(c.conn, c.rows[p["card_id"]], c.doc) != "none"]
    if not kinds or not changed or not page_access.routes_open(c.conn, c.reach.principal, (NEW_NUMBER_ROUTE,)):
        return {}
    told = new_number.Told(c.conn, [r["id"] for r in changed], kinds, c.known)
    return new_number.views(c.conn, changed, c.reach.principal, told)


# ---------------------------------------------------------------- one of his people

def one(reach: Reach, data_dir: Path, customer_id: str, card_id: str) -> dict[str, Any]:
    """wire/customer_resident_view.ResidentViewOne: what the app answers this person about this customer."""
    c = _Card(reach, data_dir, customer_id, card_id)
    if not c.people:
        raise not_found(svc.msg("not_found"))
    stays, counted = c.stays(c.cards(card_id)), [k for k in c.kinds if c.counts(BILL_KEEPERS[k.name].partition(".")[0])]
    return {"card_id": card_id, "kinds": [k.name for k in c.kinds], "without": [k.name for k in c.without], "usage_kinds": [k.name for k in counted],
            "other_customer": _elsewhere(c, card_id),
            "bills": rb.bills(c.conn, stays, c.today, gate_payments.now_iso(), c.kinds) if stays else None, "usage": rb.usage(c.conn, data_dir, stays, c.today, counted) if stays else []}


def _elsewhere(c: _Card, card_id: str) -> bool:
    """His app shows bills of another customer too, whose bills are all this caller's to see: they are on that one's card."""
    others = [s for s in c.known.stays(c.cards(card_id)) if s.customer_id != c.billing]
    return any(rb.seen(others, rb.issued(c.conn, [k], [s.customer_id for s in others if c.reach.span.all_of(None, s.customer_id, BILL_KEEPERS[k.name])])) for k in c.kinds)
