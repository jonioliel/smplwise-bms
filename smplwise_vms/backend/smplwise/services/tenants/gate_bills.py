"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md; docs/security/TENANTS_RESIDENT_GATE.md section 16): a resident's electricity
and water bills on the residents' gate. This module decides WHOSE bills and of WHICH days; services/resident_bills.py reads them.

The rule, in one place (`stays`), read again from the database on every request:
* the installation turned it on (`bills.enabled`, off until then), on top of the customer card and of the module;
* the session's own live card is marked "receives bills" (`sees_bills`) at a customer that has a billing customer;
* only the days this person belonged to the customer count, whatever the mark still says: his card is of a place the customer held, from the
  later of the customer's entry to it and his own first day there (the payments tab's rule: "lives from", else the day the card was made),
  until the earliest of the customer's exit, the one written on the card and the mark's own last day (`bills_until`). A place nobody dated
  opens nothing. Which unit a bill is of, and whether that is his: rb._shares;
* whoever left a unit sees nothing of it from the day after, not even the bills of his own days, unless the installation allows some more
  days (`bills.days_after_leaving`). A unit he still lives in is not touched by one that he left;
* a new number on the card may be another person's: the days until the change stay closed until somebody else than who wrote it says it is the
  same person (services/tenants/privacy.say_same_person). The other history of a card opens by itself after a week; bills do so only when the
  installation says so (`bills.new_number`), and never after that word was taken back (`number_state`);
* a new number on the card ends its mark (`card_hook`, in the transaction of the change): whoever keeps the bills marks it again;
* whoever has none of that, an id of somebody else and an id nobody has get the uniform 404, the same bytes.

"I paid" is a report: it marks nothing paid, once per client request id, and no answer says who of the household reported. Opening a bill or
its file is logged once a day per person and bill (ids only)."""
from __future__ import annotations

import datetime as dt
import json
import re
from collections.abc import Sequence
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import Response

from .. import resident_bills as rb
from . import activity, gate_card_units, gate_devices, gate_number_watch, registry
from . import gate_bills_store as store
from . import gate_payments as gp
from . import settings_doc as sd
from .gate_app import GateAnswer, Resident, resident, write_once

router = APIRouter()
router.gate_rules = {("POST", "/api/bills/{kind}/{bill_id}/report"): {"kind": "write", "body": "json", "max_body": 512}}  # type: ignore[attr-defined]

AFTER_LEAVING = "bills.days_after_leaving"
NEW_NUMBER = "bills.new_number"
MARKED = "marked"  # `Known.stays`: as if the cards had the mark, and of their numbers what is said today
CLOSED = ("waiting", "withdrawn")  # the words of `number_state` that close the days before the number
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")


def card_hook(conn: Any, event: str, before: dict[str, Any], after: dict[str, Any] | None) -> None:
    """registry's card hook. "Receives bills" was given to the person of the number on the card, by whoever keeps the bills; the number may
    be changed without that permission, and the new one may be another person's."""
    if event == "phone_changed" and before.get("phone_key") != (after or {}).get("phone_key"):
        for customer_id in store.end_marks(conn, before["id"]):
            store.say_ended(conn, (customer_id, before["id"]), "number")


registry.register_card_hook(card_hook)


# ---------------------------------------------------------------- whose, and which days

def stays(conn: Any, cards: Sequence[dict[str, Any]], *, also_left: bool = False, as_if: str | None = None) -> list[rb.Stay]:
    """The customers that the person of these live cards may see, with his days at each; empty when there are none (or the installation keeps
    it off). `also_left`, `as_if`: `Known.stays`; neither is ever for an answer to a resident."""
    return Known(conn, cards, every=as_if is not None).stays(cards, also_left=also_left, as_if=as_if)


class Known:
    """What the rule needs of some live cards, read once. The gate asks about the cards of one person; the office about everybody of a customer in
    one request (services/customer_resident_view.py), and gets of each the answer that his phone gets."""

    def __init__(self, conn: Any, cards: Sequence[dict[str, Any]], *, every: bool = False) -> None:
        """`every`: also the cards without the mark, for `as_if`."""
        self._links: dict[str, list[Any]] = {}
        for k in store.customers_of(conn, [c["id"] for c in cards], every=every) if cards and rb.enabled(conn) else ():
            self._links.setdefault(k["card_id"], []).append(k)
        if not self._links:
            return
        here = [c for c in cards if c["id"] in self._links]
        self._held: dict[str, list[Any]] = {}
        for h in store.holdings_of(conn, sorted({k["customer_id"] for links in self._links.values() for k in links})):
            self._held.setdefault(h["customer_id"], []).append(h)
        self._dates = {r["id"]: dict(r) for r in store.card_dates(conn, [c["id"] for c in here])}
        self._units: dict[str, list[dict[str, Any]]] = {}
        for u in gate_card_units.units_of_cards(conn, [c for c in here if c["id"] in self._dates]):
            self._units.setdefault(u["card"]["id"], []).append(u)
        self._floors = store.floors_of(conn, sorted({u["unit_id"] for units in self._units.values() for u in units}))
        self._doc, self._zone, self._today, self._conn = sd.read(conn), gp.zone(conn), gp.today(conn), conn

    @property
    def customers(self) -> set[str]:
        """The billing customers of these cards."""
        return {k["energy_customer_id"] for links in self._links.values() for k in links}

    def stays(self, cards: Sequence[dict[str, Any]], *, also_left: bool = False, as_if: str | None = None) -> list[rb.Stay]:
        """`stays` of the person of these cards, which are among the cards that were read. `also_left`: with the units he left, however long ago.
        `as_if`: as if the cards had the mark (`marked`), and also as if this were said of their numbers (a word of `number_state`)."""
        marked: dict[tuple[str, str], dict[str, dict[str, Any]]] = {}  # two cards of one person at the same customer: one stay
        for c in cards:
            for k in self._links.get(c["id"], ()):
                if k["sees_bills"] or as_if:
                    own = self._lived(c["id"], None if as_if == MARKED else as_if)
                    marked.setdefault((k["customer_id"], k["energy_customer_id"]), {})[c["id"]] = {**own, "until": min(own["until"], k["bills_until"] or rb.FOREVER)}
        if not marked:
            return []
        oldest = rb.EVER if also_left else (dt.date.fromisoformat(self._today) - dt.timedelta(days=int(sd.effective(self._conn, AFTER_LEAVING, doc=self._doc)))).isoformat()
        found = (_stay(cards, billed, self._held.get(customer, []), own, self._floors, (oldest, self._today)) for (customer, billed), own in marked.items())
        return [s for s in found if s is not None]

    def _lived(self, card_id: str, as_if: str | None) -> dict[str, Any]:
        """This person's own days by one card - `units`: the first day in each unit of the card, the home first; `until`: the last one."""
        r = self._dates[card_id]
        after = _after_change(r, as_if or number_state(self._conn, r, self._doc), self._zone)
        home = max(_day(r["lives_from"], r["created_at"], self._zone), after)
        units = {u["unit_id"]: max(_day(u["lives_from"], u["added_at"], self._zone), after) if u["extra"] else home for u in self._units.get(card_id, ())}
        return {"units": units, "until": r["lives_until"] or rb.FOREVER}


def _stay(cards: Sequence[dict[str, Any]], billed: str, held: list[Any], lived: dict[str, dict[str, Any]], floors: dict[str, str], open_: rb.Days) -> rb.Stay | None:
    """The places the customer held, and this person's own days in each. `open_`: his last day in a unit is one of these, or he is there now;
    otherwise the unit is closed to him."""
    places: dict[tuple[Any, Any], tuple[list[rb.Days], dict[str, list[rb.Days]]]] = {}  # held twice, one contract after the other, is one place
    doubted: list[rb.Days] = []
    entries, card_of = set(), {}
    for h in held:
        there = _days(h)
        days, mine = places.setdefault((h["unit_id"], h["floor_id"]), ([], {}))
        days.append(there)
        if h["merged"]:  # held beside the unit it became: the card does not tell which of the two it was of
            doubted += rb.common([there], [_days(o) for o in held if o is not h and o["unit_id"] == h["unit_id"]])
        for card, own in lived.items() if h["starts_on"] else ():
            for unit, first in own["units"].items():
                if unit == h["unit_id"] or (not h["unit_id"] and floors.get(unit) == h["floor_id"]):
                    mine.setdefault(unit, []).extend(rb.common([there], [(first, own["until"])]))
                    entries.add(h["starts_on"])
                    card_of.setdefault(unit, card)
    past = {unit: rb.common(rb.without([d for _held, mine in places.values() for d in mine.get(unit, ())], doubted), [(rb.EVER, open_[1])]) for unit in card_of}
    units = tuple(dict.fromkeys(u for own in lived.values() for u in own["units"] if past.get(u) and past[u][-1][1] >= open_[0]))
    if not units:
        return None
    card = next(c for c in cards if c["id"] == card_of[units[0]])
    kept = tuple(rb.Place(rb.merged(days), {u: own for u in mine if u in units and (own := rb.without(mine[u], doubted))}, unit)
                 for (unit, _floor), (days, mine) in places.items())
    return rb.Stay(billed, kept, units, card["id"], card["unit_id"], card["building_id"], tuple(sorted(entries)))


def _days(h: dict[str, Any]) -> rb.Days:
    """The days a place was the customer's, from the hour he entered and until the hour he left when a turnover split the day; nobody said since
    when: it may be since ever."""
    return rb.moment(h["starts_on"] or rb.EVER, h["starts_at"]), rb.moment(h["ends_on"] or rb.FOREVER, h["ends_at"])


def people(conn: Any) -> dict[str, list[tuple[rb.Stay, rb.Stay]]]:
    """{billing customer: of each person of his who receives bills, his stay now and the same stay with the units he left}, as the gate knows
    them by their phones: for the office (rb.hidden)."""
    out: dict[str, list[tuple[rb.Stay, rb.Stay]]] = {}
    for phone_key in store.marked_phones(conn):
        cards = gate_devices.cards_of_number(conn, phone_key)
        ever = {s.customer_id: s for s in stays(conn, cards, also_left=True)}
        for s in stays(conn, cards):
            out.setdefault(s.customer_id, []).append((s, ever[s.customer_id]))
    return out


def _day(lives_from: str | None, arrived_at: str | None, tz: Any) -> str:
    """The payments tab's rule (gate_payments.first_period), to the day; a card with neither has no first day."""
    return lives_from or gp.local_date(None, arrived_at, tz) or rb.FOREVER


def number_state(conn: Any, card: dict[str, Any], doc: dict[str, Any] | None = None) -> str:
    """What is said of the number that was written on the card: `none` - none was; `confirmed` - it is the same person's; `withdrawn` - that was
    taken back; `open` - nobody said it, the week is over and the installation lets the earlier bills open; otherwise `waiting`. `doc`: the
    settings, for whoever read them already."""
    if not card["phone_changed_at"]:
        return "none"
    if card["same_person_at"]:
        return "confirmed"
    if card["same_person_by"]:  # who took it back, or a restore that brought the number back; a new number on the card empties it
        return "withdrawn"
    return "open" if sd.effective(conn, NEW_NUMBER, doc=doc) == "after_week" and not gate_number_watch.open_now(card) else "waiting"


def _after_change(card: dict[str, Any], state: str, tz: Any) -> str:
    """The first day after a new number was written on the card, while the days before it are closed; "" when they are not."""
    if state not in CLOSED:
        return ""
    day = gp.local_date(None, card["phone_changed_at"], tz)
    return (dt.date.fromisoformat(day) + dt.timedelta(days=1)).isoformat() if day else rb.FOREVER


def _mine(conn: Any, request: Request) -> tuple[Resident, list[rb.Stay]]:
    who = resident(request, conn)
    found = stays(conn, who.cards)
    if not found:
        raise GateAnswer(404, "not_found")
    return who, found


def _bill(conn: Any, request: Request, kind: str, bill_id: str) -> tuple[Resident, rb.Kind, dict[str, Any]]:
    who, found = _mine(conn, request)
    hit = rb.find(conn, found, kind, bill_id)
    if hit is None:
        raise GateAnswer(404, "not_found")
    return who, *hit


# ---------------------------------------------------------------- answers, limits, the log

def _json(obj: Any, status: int = 200, headers: dict[str, str] | None = None) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=status, media_type="application/json",
                    headers=headers)


def _slow_down(wait: int) -> Response:
    return _json({"code": "rate_limited", "retry_after_s": wait}, 429, {"retry-after": str(wait)})


def _drawing(request: Request) -> rb.Drawing:
    return rb.drawing(request.app)


def _log(request: Request, who: Resident, stay: rb.Stay, action: str, kind: rb.Kind, bill_id: str) -> None:
    """One row a day for this person, this bill and this action: ids only."""
    fam = request.app.state.family
    detail = {"kind": kind.name, "bill": bill_id}
    written = json.dumps(detail, ensure_ascii=False, separators=(",", ":"))
    with fam.db.connection(mode="read", label="tenants.gate.bills.log") as conn:
        midnight = dt.datetime.fromisoformat(gp.today(conn)).replace(tzinfo=gp.zone(conn)).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        if store.logged_since(conn, stay.card_id, action, written, midnight):
            return
    with fam.db.connection(label="tenants.gate.bills.log") as conn:
        activity.record(conn, action=action, actor=who.actor(), card_id=stay.card_id, unit_id=stay.unit_id, building_id=stay.building_id, detail=detail)


# ---------------------------------------------------------------- the routes

@router.get("/api/bills")
def my_bills(request: Request) -> Response:
    with request.app.state.family.db.connection(mode="read", label="tenants.gate.bills") as conn:
        return _json(rb.bills(conn, _mine(conn, request)[1], gp.today(conn), gp.now_iso()))


@router.get("/api/bills/usage")
def my_usage(request: Request) -> Response:
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.bills.usage") as conn:
        who, found = _mine(conn, request)
        wait, _scope = _drawing(request).usage.take(who.device["phone_key"])
        if wait:
            return _slow_down(wait)
        return _json({"items": rb.usage(conn, fam.data_dir, found, gp.today(conn))})


@router.get("/api/bills/{kind}/{bill_id}")
def my_bill(request: Request, kind: str, bill_id: str) -> Response:
    with request.app.state.family.db.connection(mode="read", label="tenants.gate.bills.one") as conn:
        who, k, row = _bill(conn, request, kind, bill_id)
        out = rb.detail(conn, k, row)
    _log(request, who, row["stay"], "bill.opened", k, bill_id)
    return _json(out)


@router.get("/api/bills/{kind}/{bill_id}/file")
def my_bill_file(request: Request, kind: str, bill_id: str) -> Response:
    """The PDF. A file that cannot be made is a 409 with a code (never a 5xx: nothing is wrong with the gate)."""
    return _file(request, kind, bill_id, "he")


@router.get("/api/bills/{kind}/{bill_id}/file/en")
def my_bill_file_in_english(request: Request, kind: str, bill_id: str) -> Response:
    """BILL-PDF-ENGLISH-2810: the English translation of the same file, for the same person and by the same limits (an address of its own: the gate
    takes no query)."""
    return _file(request, kind, bill_id, "en")


def _file(request: Request, kind: str, bill_id: str, lang: str) -> Response:
    fam, drawing = request.app.state.family, _drawing(request)
    try:
        with fam.db.connection(mode="read", label="tenants.gate.bills.file") as conn:
            who, k, row = _bill(conn, request, kind, bill_id)
            wait, _scope = drawing.files.take(who.device["phone_key"])
            if wait:
                return _slow_down(wait)
            content, snapshot, logo = rb.file_source(conn, fam.data_dir, k, row, lang)
        if content is None:
            content = rb.draw(drawing, who.device["phone_key"], snapshot, logo, lang)
    except rb.FileRefused as exc:
        return _slow_down(2) if exc.code == "busy" else _json({"code": exc.code}, 409)
    _log(request, who, row["stay"], "bill.file", k, bill_id)
    return Response(content, media_type="application/pdf", headers={"cache-control": "private, no-store"})


@router.post("/api/bills/{kind}/{bill_id}/report")
def report_paid(request: Request, kind: str, bill_id: str) -> Response:
    """"I paid": for the management to confirm. Again on a bill that waits or is paid: the bill as it is."""
    body = _body(request)
    with request.app.state.family.db.connection(label="tenants.gate.bills.report") as conn:
        who, k, row = _bill(conn, request, kind, bill_id)
        stay = row["stay"]

        def do() -> tuple[int, dict[str, Any]]:
            if rb.report(conn, k, row, stay.card_id, body.get("means")):
                activity.record(conn, action="bill.reported", actor=who.actor(), card_id=stay.card_id, unit_id=stay.unit_id, building_id=stay.building_id,
                                detail={"kind": k.name, "bill": bill_id, **({"means": body["means"]} if body.get("means") else {})})
            return 200, {"bill": rb.view(conn, k, row)}

        return write_once(request, f"bills.report:{k.name}:{bill_id}", body, conn, who, do)


def _body(request: Request) -> dict[str, Any]:
    raw: bytes = request.scope["gate"].body
    try:
        obj = json.loads(raw.decode("utf-8")) if raw else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) - {"client_request_id", "means"} or not _REQUEST_ID.match(str(obj.get("client_request_id") or "")):
        raise GateAnswer(422, "invalid_body")
    if obj.get("means") is not None and obj["means"] not in rb.MEANS:
        raise GateAnswer(422, "invalid", fields=["means"])
    return obj
