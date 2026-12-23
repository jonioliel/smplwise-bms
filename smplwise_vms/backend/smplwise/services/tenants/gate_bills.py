"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md; docs/security/TENANTS_RESIDENT_GATE.md section 16): a resident's electricity
and water bills on the residents' gate. This module decides WHOSE bills and of WHICH days; services/resident_bills.py reads them.

The rule, in one place (`stays`), read again from the database on every request:
* the installation turned it on (`bills.enabled`, off until then), on top of the customer card and of the module;
* the session's own live card is marked "receives bills" (`sees_bills`) at a customer that has a billing customer;
* only the days this person belonged to the customer count, whatever the mark still says: his card is of a place the customer held, from the
  later of the customer's entry to it and his own first day there (the payments tab's rule: "lives from", else the day the card was made),
  until the earliest of the customer's exit, the one written on the card and the mark's own last day (`bills_until`). A place nobody dated
  opens nothing, and a day on which the customer held another place too, that is not of this person's card, opens nothing - unless the
  meters of the bill all have a place: then his days in that unit decide, and a unit that is not his opens nothing at all. In the week
  after the card's number changed, only days after the change;
* a new number on the card ends its mark (`card_hook`, in the transaction of the change): whoever keeps the bills marks it again;
* whoever has none of that, an id of somebody else and an id nobody has get the uniform 404, the same bytes.

"I paid" is a report: it marks nothing paid, once per client request id, and no answer says who of the household reported. Opening a bill or
its file is logged once a day per person and bill (ids only)."""
from __future__ import annotations

import datetime as dt
import json
import re
from dataclasses import replace
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import Response

from .. import resident_bills as rb
from . import activity, gate_card_units, registry
from . import gate_bills_store as store
from . import gate_payments as gp
from .gate_app import GateAnswer, Resident, resident, write_once

router = APIRouter()
router.gate_rules = {("POST", "/api/bills/{kind}/{bill_id}/report"): {"kind": "write", "body": "json", "max_body": 512}}  # type: ignore[attr-defined]

_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")


def card_hook(conn: Any, event: str, before: dict[str, Any], after: dict[str, Any] | None) -> None:
    """registry's card hook. "Receives bills" was given to the person of the number on the card, by whoever keeps the bills; the number may
    be changed without that permission, and the new one may be another person's."""
    if event == "phone_changed" and before.get("phone_key") != (after or {}).get("phone_key"):
        store.end_marks(conn, before["id"])


registry.register_card_hook(card_hook)


# ---------------------------------------------------------------- whose, and which days

def stays(conn: Any, who: Resident) -> list[rb.Stay]:
    """The customers this person may see with the days of each; empty when there are none (or the installation keeps it off)."""
    if not rb.enabled(conn) or not who.card_ids:
        return []
    links = store.customers_of(conn, who.card_ids)
    if not links:
        return []
    held: dict[str, list[Any]] = {}
    for h in store.holdings_of(conn, sorted({k["customer_id"] for k in links})):
        held.setdefault(h["customer_id"], []).append(h)
    lived = _lived(conn, who, sorted({k["card_id"] for k in links}))
    marked: dict[tuple[str, str], dict[str, dict[str, Any]]] = {}  # two cards of one person at the same customer: one stay
    for k in links:
        own = lived[k["card_id"]]
        marked.setdefault((k["customer_id"], k["energy_customer_id"]), {})[k["card_id"]] = {**own, "until": min(own["until"], k["bills_until"] or rb.FOREVER)}
    found = (_stay(who, billed, held.get(customer, []), cards) for (customer, billed), cards in marked.items())
    shown = (replace(s, open=rb.opened(conn, s)) for s in found if s is not None)
    return [s for s in shown if s.open]


def _stay(who: Resident, billed: str, held: list[Any], lived: dict[str, dict[str, Any]]) -> rb.Stay | None:
    """The days this person belonged to the customer: he lived in a place the customer held. A bill whose meters have no place does not say
    which one it is of, so for it a day on which the customer held a place that was not this person's too is not his; a bill whose meters do
    is judged by his days in that unit alone (`units`, rb._days)."""
    his: dict[tuple[Any, Any], list[rb.Days]] = {}  # held twice, one contract after the other, is one place
    units: dict[str, list[rb.Days]] = {}
    foreign: list[rb.Days] = []
    doubted: list[rb.Days] = []
    entries, cards = set(), []
    for h in held:
        own = {c: d for c in lived if (d := _own_days(h, lived[c])) is not None}
        cards += [c for c in own if c not in cards]
        there = (h["starts_on"] or rb.EVER, h["ends_on"] or rb.FOREVER)  # nobody said since when: it may be since ever
        foreign += rb.without([there], own.values())
        if h["merged"]:  # held beside the unit it became: the card does not tell which of the two it was of
            doubted += rb.common([there], [(o["starts_on"] or rb.EVER, o["ends_on"] or rb.FOREVER) for o in held if o is not h and o["unit_id"] == h["unit_id"]])
        days = his.setdefault((h["unit_id"], h["floor_id"]), [])
        if h["starts_on"] and own:
            days += rb.common([there], own.values())
            entries.add(h["starts_on"])
            for c in own:
                for unit, first in lived[c]["units"].items():
                    if unit == h["unit_id"] or (not h["unit_id"] and lived[c]["floor_of"].get(unit) == h["floor_id"]):
                        units.setdefault(unit, []).extend(rb.common([there], [(first, lived[c]["until"])]))
    mine = {unit: d for unit, days in units.items() if (d := rb.without(days, doubted))}
    if not mine:
        return None
    some = rb.without([d for days in his.values() for d in days], [*foreign, *doubted])
    every: tuple[rb.Days, ...] = some
    for days in his.values():  # a place without a date leaves none: nobody knows on which days he held all of them
        every = rb.common(every, rb.merged(days))
    card = next(c for c in who.cards if c["id"] == cards[0])
    return rb.Stay(billed, some, every, card["id"], card["unit_id"], card["building_id"], tuple(sorted(entries)), mine)


def _lived(conn: Any, who: Resident, card_ids: list[str]) -> dict[str, dict[str, Any]]:
    """{card id: this person's own days} - `units` / `floors`: the first day in each place of the card; `until`: the last one; `floor_of`:
    the floor of a unit."""
    cards = {r["id"]: r for r in store.card_dates(conn, card_ids)}
    own = gate_card_units.units_of_cards(conn, [c for c in who.cards if c["id"] in cards])
    floors = store.floors_of(conn, sorted({u["unit_id"] for u in own}))
    out: dict[str, dict[str, Any]] = {}
    for card_id, r in cards.items():
        after = _after_change(conn, who, card_id)
        home = max(_day(conn, r["lives_from"], r["created_at"]), after)
        units, by_floor = {}, {}
        for u in own:
            if u["card"]["id"] == card_id:
                first = max(_day(conn, u["lives_from"], u["added_at"]), after) if u["extra"] else home
                units[u["unit_id"]] = first
                floor = floors.get(u["unit_id"], "")
                by_floor[floor] = min(first, by_floor.get(floor, first))
        out[card_id] = {"units": units, "floors": by_floor, "floor_of": floors, "until": r["lives_until"] or rb.FOREVER}
    return out


def _day(conn: Any, lives_from: str | None, arrived_at: str | None) -> str:
    """The payments tab's rule (gate_payments.first_period), to the day; a card with neither has no first day."""
    return lives_from or gp.local_date(conn, arrived_at) or rb.FOREVER


def _after_change(conn: Any, who: Resident, card_id: str) -> str:
    cut = who.hidden.get(card_id)
    if cut is None:
        return ""
    day = gp.local_date(conn, cut.at)
    return (dt.date.fromisoformat(day) + dt.timedelta(days=1)).isoformat() if day else rb.FOREVER


def _own_days(h: Any, lived: dict[str, Any]) -> rb.Days | None:
    """The days of one card in the place of a holding; None when the card is not of that place."""
    first = lived["units"].get(h["unit_id"]) if h["unit_id"] else lived["floors"].get(h["floor_id"])
    return None if first is None else (first, lived["until"])


def _mine(conn: Any, request: Request) -> tuple[Resident, list[rb.Stay]]:
    who = resident(request, conn)
    found = stays(conn, who)
    if not found:
        raise GateAnswer(404, "not_found")
    return who, found


def _bill(conn: Any, request: Request, kind: str, bill_id: str) -> tuple[Resident, rb.Kind, dict[str, Any], rb.Stay]:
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
        return _json(rb.bills(conn, _mine(conn, request)[1], gp.today(conn)))


@router.get("/api/bills/usage")
def my_usage(request: Request) -> Response:
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.bills.usage") as conn:
        who, found = _mine(conn, request)
        wait, _scope = _drawing(request).usage.take(who.device_id)
        if wait:
            return _slow_down(wait)
        return _json({"items": rb.usage(conn, fam.data_dir, found, gp.today(conn))})


@router.get("/api/bills/{kind}/{bill_id}")
def my_bill(request: Request, kind: str, bill_id: str) -> Response:
    with request.app.state.family.db.connection(mode="read", label="tenants.gate.bills.one") as conn:
        who, k, row, stay = _bill(conn, request, kind, bill_id)
        out = rb.detail(conn, k, row)
    _log(request, who, stay, "bill.opened", k, bill_id)
    return _json(out)


@router.get("/api/bills/{kind}/{bill_id}/file")
def my_bill_file(request: Request, kind: str, bill_id: str) -> Response:
    """The PDF. A file that cannot be made is a 409 with a code (never a 5xx: nothing is wrong with the gate)."""
    fam, drawing = request.app.state.family, _drawing(request)
    try:
        with fam.db.connection(mode="read", label="tenants.gate.bills.file") as conn:
            who, k, row, stay = _bill(conn, request, kind, bill_id)
            wait, _scope = drawing.files.take(who.device_id)
            if wait:
                return _slow_down(wait)
            content, snapshot, logo = rb.file_source(conn, fam.data_dir, k, row, stay)
        if content is None:
            content = rb.draw(drawing, snapshot, logo)
    except rb.FileRefused as exc:
        return _slow_down(2) if exc.code == "busy" else _json({"code": exc.code}, 409)
    _log(request, who, stay, "bill.file", k, bill_id)
    return Response(content, media_type="application/pdf", headers={"cache-control": "private, no-store"})


@router.post("/api/bills/{kind}/{bill_id}/report")
def report_paid(request: Request, kind: str, bill_id: str) -> Response:
    """"I paid": for the management to confirm. Again on a bill that waits or is paid: the bill as it is."""
    body = _body(request)
    with request.app.state.family.db.connection(label="tenants.gate.bills.report") as conn:
        who, k, row, stay = _bill(conn, request, kind, bill_id)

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
