"""CUSTOMER-TWO-DOORS-2780: a customer is one customer from the moment he is created, whichever door he comes through
(docs/changes/CUSTOMER-TWO-DOORS-2780.md; the customer himself, his places and his people: services/customers.py).

The doors: a new customer of the electricity or of the water, and a new resident card. One plan (`_bills_plan`, `_resident_plan`) says what
the form's choices make. The preview shows that plan; a save refuses what is still open in it and carries it out whole or not at all.

* Nobody is joined to somebody else without an answer: who may be the same customer is asked about first (`_same`).
* A person who is added to a unit with a customer becomes a contact of that customer: no second customer is made, so nothing is asked.
* Each side's part follows its own permissions, also in a question. Whoever sees the residents only is never told about a number, an
  account or a detail of the bills; whoever sees the bills only is never told about a resident; a detail this caller may not read is
  neither shown nor said to fit.
* An account counts a meter of the place that no account counts yet. A shared meter of the floor is left out beside its units' meters."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, NoReturn

from ..audit import audit
from ..errors import ApiError, conflict, not_found
from ..i18n import Msg, register, t
from ..rbac import INSTALLATION, Principal, require
from . import account_span, customer_names
from . import customers as cs
from . import energy_billing as eb
from . import energy_billing_store as energy_store
from . import energy_periods as per
from . import water_billing as wb
from . import water_billing_store as water_store
from . import water_settings
from .customer_span import READS
from .natural_name import by_name
from .tenants import card_units
from .tenants import store as resident_cards
from .tenants.gate_unit_names import add_names
from .tenants.model import FieldInvalid

ELECTRICITY, WATER, RESIDENTS = "electricity", "water", "residents"
OPENS = {ELECTRICITY: "energy.manage", WATER: wb.MANAGE}
PLACE = ("unit_id", "floor_id", "label", "kind", "unit_name", "floor_name", "building_name")
STRENGTH = {"tax": 8, "phone": 4, "person": 3, "name": 2, "unit": 1}

register("customer_doors", {
    "choose": ("ביחידה הזו רשומים כמה לקוחות. יש לבחור למי מהם להצטרף.", "Several customers share this unit. Choose who to join."),
    "turnover_needed": ("ביחידה הזו כבר יש לקוח. כדי להכניס לקוח אחר במקומו משתמשים בהחלפת לקוח.", "This unit already has a customer. Another one takes its place by a customer turnover."),
    "holds_floor": ("הלקוח מחזיק בכל הקומה. החלפת לקוח אפשרית כרגע רק לכל הקומה, ולא ליחידה אחת ממנה.",
                    "This customer holds the whole floor. For now only the whole floor can pass to another customer, not one unit of it."),
    "meter_taken": ("אחד המונים כבר נמצא בקבוצת מונים, או שהוא לא שייך למקום הזה. יש לרענן ולבחור שוב.", "One of the meters is already in an account, or does not belong to this place. Refresh and choose again."),
    "start_needed": ("צריך תאריך התחלה, כי לקוח אחר היה כאן קודם.", "A start date is needed, because another customer was here before."),
    "tariff_needed": ("צריך לבחור תעריף לקבוצת המונים.", "Choose a tariff for the account."),
    "contact_unit": ("איש קשר נרשם ביחידה. יש לבחור יחידה, או לשמור בלי איש קשר.", "A contact is registered in a unit. Choose a unit, or save without a contact."),
})


def msg(name: str) -> Msg:
    return t(f"customer_doors.{name}")


def placed_meters(conn: sqlite3.Connection, *, unit_id: str | None = None, floor_id: str | None = None) -> list[Any]:
    """The meters that stand in a unit, or on a floor with its units. The one seam to services/meter_places.py
    (METERS-EASY-CONNECT-2780): while that service is not in the build nobody knows where a meter stands, and nothing is offered."""
    try:
        from .meter_places import placed_meters as read  # type: ignore[import-not-found,unused-ignore]
    except ImportError:
        return []
    return list(read(conn, unit_id=unit_id, floor_id=floor_id))


class Door(cs.Reach):
    """The caller at a door. The billing customers are shared by the electricity and the water, so while the water is on its permissions
    open them as they do on the water's own screens."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal):
        self.water = water_settings.enabled(conn)
        if self.water:
            self.EDITS, self.KNOWS = (*cs.Reach.EDITS, wb.MANAGE), (*cs.Reach.KNOWS, wb.BILLS)
        self.READS = (*cs.Reach.READS, *self.EDITS, *((wb.VIEW, wb.BILLS) if self.water else ()))
        super().__init__(conn, principal)
        self.opens = {ELECTRICITY: self.holds("energy.manage"), WATER: self.water and self.holds(wb.MANAGE)}

    def edits_bills(self) -> None:
        if not self.bills_edit:
            super().edits_bills()

    def may_open(self, medium: str) -> None:
        """Whoever may not open an account of this medium gets the audited 403."""
        if not self.opens[medium]:
            if medium == WATER and not self.water:
                raise not_found(cs.msg("not_found"))
            self.needs(OPENS[medium])

    def manages(self, building_id: str) -> bool:
        """The residents who are registered there may be linked to a customer."""
        return self.building(building_id) and self.keeps(building_id)

    def registers(self, building_id: str) -> bool:
        """A new resident may be registered there: that is the residents' manager alone, at both doors."""
        return self.building(building_id) and self.viewer.holds(cs.TENANTS_MANAGE, building_id)


@dataclass(frozen=True)
class Known:
    """Who the typed customer is, after a "yes": a customer (`cid`), a billing customer nobody linked yet (`eid` alone), or a resident of
    no customer (`card`)."""
    cid: str | None = None
    eid: str | None = None
    card: dict[str, Any] | None = None


@dataclass
class Plan:
    typed: dict[str, Any]
    kind: str
    places: list[dict[str, Any]] = field(default_factory=list)     # what was chosen: a unit or a floor each, with the first day
    holders: list[dict[str, Any]] = field(default_factory=list)    # the stays there from the first day on
    left: bool = False                                             # somebody was there before, and the first day is not known
    cards: list[str] = field(default_factory=list)                 # residents who are registered already and are his
    contact: bool = False                                          # a new resident card
    accounts: list[dict[str, Any]] = field(default_factory=list)
    known: Known = Known()
    joins: str | None = None                                       # the unit's customer the person joins
    same: list[dict[str, Any]] = field(default_factory=list)       # who has to be asked about

    @property
    def customer(self) -> str | None:
        return self.joins or self.known.cid

    @property
    def did(self) -> str:
        return "joined" if self.joins else "known" if self.known.cid or self.known.eid else "created"

    @property
    def missing(self) -> list[dict[str, Any]]:
        """The chosen places he does not hold yet."""
        if self.joins:
            return []
        return [h for h in self.places if not any(o["customer_id"] == self.known.cid and (h["unit_id"] or o["floor_id"]) for o in h["over"])]

    @property
    def makes(self) -> list[str]:
        made = ["customer"] if self.did == "created" else ["place"] if self.missing else []
        opened = {a["medium"] for a in self.accounts}
        return made + ["contact"] * self.contact + ["resident"] * bool(self.cards) + [f"{m}_account" for m in (ELECTRICITY, WATER) if m in opened]


# ---------------------------------------------------------------- the place

def _marks(values: Iterable[Any]) -> str:
    return ",".join("?" * len(list(values)))


def units_of(conn: sqlite3.Connection, places: Iterable[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """The units of the place, a home first: a resident lives in the apartment, and the storage room is his as well."""
    ids: list[str] = []
    for h in places:
        ids += [h["unit_id"]] if h["unit_id"] else [r[0] for r in conn.execute(
            "SELECT id FROM tenant_units WHERE floor_id = ? AND deleted_at IS NULL ORDER BY sort_order, label", (h["floor_id"],)).fetchall()]
    units = [u for u in (resident_cards.get_unit(conn, i) for i in dict.fromkeys(ids)) if u is not None]
    return sorted(units, key=lambda u: 2 if u["kind"] == "vacant" else int(u["kind"] in ("storage", "parking")))


def _put(reach: Door, plan: Plan, places: Iterable[dict[str, Any]]) -> None:
    """The chosen places, and who holds them."""
    today = cs._today(reach.conn)
    for h in places:
        over = cs.overlapping(reach.conn, h)
        gone = [o for o in over if h["starts_on"] is None and o["ends_on"] is not None and (o["ends_on"] < today or cs.left(o))]
        plan.left = plan.left or bool(gone)
        h = {**h, "over": [o for o in over if o not in gone]}
        plan.places.append(h)
        plan.holders += [o for o in h["over"] if all(o["id"] != p["id"] for p in plan.holders)]


def _chosen(reach: Door, place: Mapping[str, Any] | None) -> list[dict[str, Any]]:
    """The place a bills door chose. 404 for one that is not there."""
    if place is None:
        return []
    rest = {"starts_on": place["starts_on"], "ends_on": None, "together": place["together"]}
    out = [{"unit_id": u, "floor_id": None, **rest} for u in dict.fromkeys(place["unit_ids"])] or [{"unit_id": None, "floor_id": place["floor_id"], **rest}]
    for h in out:
        cs._may_hold(reach, h["unit_id"], h["floor_id"])
    return out


def _holder_views(reach: Door, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out, ids = [], list(dict.fromkeys(h["customer_id"] for h in rows))
    with reach.every_customer():
        seen = {c["id"]: c for c in reach.conn.execute(f"{cs._SQL} WHERE c.id IN ({_marks(ids)})", ids).fetchall() if reach.sees(c)}
    from .customer_turnover import turns

    for h in rows:
        c = seen.get(h["customer_id"])
        if c is not None:
            out.append({"id": c["id"], "kind": c["kind"], "name": reach.named(c)["name"], "customer_number": c["customer_number"] if reach.reads_bills(c) else None,
                        "holding_id": h["id"], **{k: h[k] for k in ("unit_id", "floor_id", "starts_on", "ends_on")}, "together": bool(h["together"]),
                        "turns": len(rows) == 1 and bool(turns(reach, c, [h]))})  # the form offers it for one stay
    return out


def _people(reach: Door, units: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The residents of the place this caller may see, and whose contacts they are."""
    ids = [u["id"] for u in units if reach.building(u["building_id"])]
    if not ids:
        return []
    rows = reach.conn.execute(
        f"SELECT t.id, t.name, t.role, CASE WHEN t.unit_id IN ({_marks(ids)}) THEN t.unit_id ELSE (SELECT l.unit_id FROM tenant_card_units l "
        f"WHERE l.card_id = t.id AND l.unit_id IN ({_marks(ids)}) LIMIT 1) END AS in_unit FROM tenant_cards t WHERE t.removed_at IS NULL ORDER BY t.rowid",
        (*ids, *ids)).fetchall()
    of = _customers_of(reach, [r["id"] for r in rows if r["in_unit"]])
    return [{"card_id": r["id"], "name": r["name"], "role": r["role"], "unit_id": r["in_unit"], "customer_ids": of.get(r["id"], [])} for r in rows if r["in_unit"]]


def _customers_of(reach: Door, card_ids: list[str]) -> dict[str, list[str]]:
    """The customers each of these residents belongs to, those this caller may see."""
    out: dict[str, list[str]] = {}
    with reach.every_customer():
        for r in reach.conn.execute(f"SELECT k.card_id, k.customer_id AS id FROM customer_contacts k WHERE k.card_id IN ({_marks(card_ids)}) ORDER BY k.rowid", card_ids).fetchall():
            if reach.sees(r):
                out.setdefault(r["card_id"], []).append(r["id"])
    return out


# ---------------------------------------------------------------- is it the same customer?

def _held_now(reach: Door, customer_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
    """The places each of them holds now or later, those this caller may see, as `cs.holdings` orders them. The units have no name yet."""
    out: dict[str, list[dict[str, Any]]] = {}
    for h in reach.conn.execute(f"{cs._HOLDING_SQL} WHERE h.customer_id IN ({_marks(customer_ids)}) AND (h.ends_on IS NULL OR h.ends_on >= ?) "
                                "ORDER BY h.ends_on IS NOT NULL, h.ends_on DESC, h.rowid", (*customer_ids, cs._today(reach.conn))).fetchall():
        if cs.left(h):
            continue
        if reach.edits_at(h["building_id"]) or reach.building(h["building_id"]):
            out.setdefault(h["customer_id"], []).append({k: h[k] for k in PLACE if k != "unit_name"})
    return out


def _same(reach: Door, plan: Plan, skip: Iterable[str], door: str) -> list[dict[str, Any]]:
    """Everybody who may be the customer that was typed, the surest first. Compared is only what this caller may read of him. For whoever has
    no part in the bills that is the name, the telephone, the mail and the number of a business, whether or not he has bills: the question
    does not tell the two apart."""
    conn, no, found = reach.conn, set(skip), []
    tied = {c for of in _customers_of(reach, plan.cards).values() for c in of} if plan.cards else set()
    typed = cs.facts(plan.typed)
    holders = {h["customer_id"] for h in plan.holders if not any(p["together"] for p in plan.places)}
    phone = cs.phone_digits(plan.typed.get("phone") or "")
    by_contact = {r["customer_id"] for r in conn.execute(
        "SELECT k.customer_id, f.building_id FROM customer_contacts k JOIN tenant_cards t ON t.id = k.card_id JOIN tenant_units u ON u.id = t.unit_id "
        "JOIN floors f ON f.id = u.floor_id WHERE t.phone = ? AND t.removed_at IS NULL", (phone,)).fetchall()
        if reach.building(r["building_id"]) and reach.viewer.sees_phones(r["building_id"])} if phone else set()

    def add(ids: dict[str, str | None], row: Mapping[str, Any], shown: Mapping[str, Any], more: list[str], can_link: bool,
            places: Iterable[dict[str, Any]] = (), bills: bool = True) -> None:
        reasons = sorted({*cs.shared(typed, {"name": row["name"], **shown}), *more}, key=lambda r: -STRENGTH[r])
        if reasons and not no & set(ids.values()):
            billing = bills and reach.bills_view and "customer_number" in row.keys()
            found.append({"id": None, "energy_customer_id": None, "card_id": None, **ids, "name": row["name"],
                          "customer_number": row["customer_number"] if billing else None, "reasons": reasons, "sure": cs.is_sure(reasons), "can_link": can_link,
                          "places": list(places), **({k: shown[k] for k in ("phone", "email", "tax_id") if k in shown} if reach.bills_contact else {})})

    with reach.every_customer():
        for c in conn.execute(f"{cs._SQL} ORDER BY c.rowid").fetchall():
            if not reach.sees(c) or reach.gone(c):
                continue
            shown = {**cs.details(reach, c), **({"tax_id": c["tax_id"]} if c["kind"] == "company" else {})}
            more = ["phone"] * (c["id"] in by_contact) + ["person"] * (c["id"] in tied) + ["unit"] * (door != RESIDENTS and holders == {c["id"]})
            bills = reach.reads_bills(c)
            add({"id": c["id"], "energy_customer_id": c["energy_customer_id"] if bills else None}, reach.named(c), shown, more, True, bills=bills)
    if reach.bills_view:
        for e in conn.execute("SELECT * FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM customers c "
                              "WHERE c.energy_customer_id = e.id) ORDER BY e.customer_number").fetchall():
            if reach.reads_billing(e["id"]):
                add({"energy_customer_id": e["id"]}, reach.named_billing(e), cs.billing_details(reach, e), [], reach.bills_edit and reach.span.all_of(None, e["id"], *reach.EDITS))
    if reach.tenants:
        for r in conn.execute(
                "SELECT t.id, t.name, t.phone, t.unit_id, u.label, u.kind, f.name AS floor_name, f.building_id, b.name AS building_name FROM tenant_cards t "
                "JOIN tenant_units u ON u.id = t.unit_id JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id WHERE t.removed_at IS NULL "
                "AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM customer_contacts k WHERE k.card_id = t.id) "
                "ORDER BY t.rowid").fetchall():
            if r["id"] in plan.cards or not reach.building(r["building_id"]):
                continue
            fits = ["phone"] if phone and r["phone"] == phone and reach.viewer.sees_phones(r["building_id"]) else []
            home = {"floor_id": None, **{k: r[k] for k in PLACE if k not in ("floor_id", "unit_name")}}
            add({"card_id": r["id"]}, r, {}, fits, reach.manages(r["building_id"]), [home])
    ids = [s["id"] for s in found if s["id"]]
    held = _held_now(reach, ids) if ids else {}
    for s in found:
        s["places"] += held.get(s["id"], [])
    add_names(conn, [h for s in found for h in s["places"]])
    return sorted(found, key=lambda s: -sum(STRENGTH[r] for r in s["reasons"]))


def _answered(reach: Door, plan: Plan, same_as: str | None) -> None:
    """The "yes": who he is. 404 for somebody this caller may not see, the audited 403 when joining him needs one more permission."""
    if same_as is None:
        return
    conn = reach.conn
    if conn.execute("SELECT 1 FROM customers WHERE id = ?", (same_as,)).fetchone():
        plan.known = Known(cid=reach.customer(same_as)["id"])
    elif (reach.bills_view and conn.execute("SELECT 1 FROM energy_customers WHERE id = ? AND deleted_at IS NULL", (same_as,)).fetchone()
          and reach.reads_billing(same_as)):
        reach.edits_bills()
        linked = conn.execute("SELECT id FROM customers WHERE energy_customer_id = ?", (same_as,)).fetchone()
        plan.known = Known(cid=linked["id"]) if linked else Known(eid=same_as)
    else:
        reach.edits(cs._card_building(reach, same_as))
        if conn.execute("SELECT 1 FROM customer_contacts WHERE card_id = ?", (same_as,)).fetchone():
            raise conflict("customer_moved", cs.msg("moved"))
        card = resident_cards.get_card(conn, same_as) or {}
        plan.known = Known(card=card)
        plan.cards = [*plan.cards, same_as] if same_as not in plan.cards else plan.cards
        home = {"unit_id": card["unit_id"], "floor_id": None, "starts_on": card["lives_from"], "ends_on": None, "together": False}
        if not cs.overlapping(conn, home) and all(h["unit_id"] != home["unit_id"] and h["floor_id"] != card["floor_id"] for h in plan.places):
            _put(reach, plan, [home])


def _new_links(conn: sqlite3.Connection, plan: Plan) -> None:
    """Residents who are this customer's already are not linked again."""
    if plan.customer:
        have = {p["card_id"] for p in cs.contacts(conn, plan.customer)}
        plan.cards = [c for c in plan.cards if c not in have]


# ---------------------------------------------------------------- the accounts

def _accounts_counting(conn: sqlite3.Connection, medium: str, meter_id: str, starts_on: str | None) -> list[dict[str, Any]]:
    """The accounts that count a meter from `starts_on`: one that was closed with a last day before it counts no more."""
    table = "energy" if medium == ELECTRICITY else "water"
    rows = by_name(conn.execute(f"SELECT a.id, a.name FROM {table}_account_meters m JOIN {table}_accounts a ON a.id = m.account_id "
                                "WHERE m.meter_id = ? AND a.deleted_at IS NULL", (meter_id,)).fetchall(), "name")
    last = {r["id"]: account_span.of(conn, table, r["id"]).last for r in rows}
    return [dict(r) for r in rows if starts_on is None or last[r["id"]] is None or last[r["id"]].isoformat() >= starts_on]  # type: ignore[union-attr]


def _last_readings(conn: sqlite3.Connection, settings: Any, medium: str, ids: list[str]) -> dict[str, tuple[float | None, str | None]]:
    """What the meters screen shows as the meter's value: kWh, or cubic metres."""
    if medium == ELECTRICITY:
        from .energy_provider import provider_for

        return {i: (None if s.last_value_wh is None else round(s.last_value_wh / 1000.0, 3), None if s.last_report_at is None else
                    s.last_report_at.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"))
                for i, s in provider_for(conn, settings).statuses(ids).items()}
    from . import water_meters as wm

    seen = wm.store_for(settings).cursor_info(ids)
    return {i: (None if c.seen_value_wh is None else round(c.seen_value_wh / 1_000_000.0, 3), wm.epoch_to_iso(c.seen_ts)) for i, c in seen.items()}


def _tariffs(conn: sqlite3.Connection, medium: str) -> tuple[list[dict[str, Any]], str | None]:
    """The tariffs, and the one to propose: the only one, else the one that most accounts use."""
    rows = (energy_store if medium == ELECTRICITY else water_store).tariffs(conn)
    names = [{"id": r["id"], "name": r["name"]} for r in rows]
    if len(names) == 1:
        return names, names[0]["id"]
    table = "energy" if medium == ELECTRICITY else "water"
    used = [r for r in conn.execute(f"SELECT tariff_id, COUNT(*) AS n FROM {table}_accounts WHERE deleted_at IS NULL AND status = 'active' GROUP BY tariff_id "
                                    "ORDER BY n DESC LIMIT 2").fetchall() if any(n["id"] == r["tariff_id"] for n in names)]
    return names, used[0]["tariff_id"] if used and (len(used) == 1 or used[0]["n"] > used[1]["n"]) else None


MONTHLY = {"period_months": 1, "period_anchor_day": 1, "period_anchor_month": 1}  # an account of a door


def _over_already(first_day: str | None, today: str) -> dict[str, str] | None:
    """The first days of an account opened now that no automatic run will bill (bill_ledger.due_periods; the turnover says it too)."""
    over = per.regular_periods(eb.cycle_of({**MONTHLY, "first_period_start": first_day}), dt.date.fromisoformat(today)) if first_day else []
    return {"from": over[0].start.isoformat(), "to": over[-1].last_day.isoformat()} if over else None


def offers(reach: Door, settings: Any, places: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """For each medium this caller may open accounts of there: the one account over the meters of the place."""
    stand, found, since = placed_meters(reach.conn) if places else [], {}, {}
    for h in places:
        for m in stand:
            if m.unit_id == h["unit_id"] if h["unit_id"] else m.floor_id == h["floor_id"]:
                found[m.id], since[m.id] = m, h["starts_on"]
    out = []
    for medium in (ELECTRICITY, WATER):
        module = "energy" if medium == ELECTRICITY else "water"
        mine = reach.span.meters(module, OPENS[medium]) if reach.opens[medium] else frozenset()  # `opens` is anywhere at all; a meter stands in one building
        meters = [m for m in found.values() if m.medium == medium and (mine is None or m.id in mine)]
        if not meters:
            continue
        reads = [p for p in READS[module] if reach.holds(p)]
        read = _last_readings(reach.conn, settings, medium, [m.id for m in meters])
        by_unit = any(m.unit_id is not None and m.status != "paused" for m in meters)
        alone = sum(m.unit_id is None for m in meters) == 1 and not by_unit
        take, left_out = [], []
        for m in meters:
            value, at = read.get(m.id, (None, None))
            row = {"id": m.id, "name": m.name, "unit_id": m.unit_id, "value": value, "read_at": at}
            counted = _accounts_counting(reach.conn, medium, m.id, since[m.id])
            named = [a for a in counted if reach.span.account(module, a["id"], *reads)]
            why = "charged" if counted else "paused" if m.status == "paused" else "shared" if m.unit_id is None and not alone else None
            if why:
                left_out.append({**row, "why": why, "account": named[0] if named else None})
            else:
                take.append(row)
        tariffs, tariff_id = _tariffs(reach.conn, medium)
        out.append({"medium": medium, "meters": take, "left_out": left_out, "tariffs": tariffs, "tariff_id": tariff_id,
                    "by_hand": _over_already(places[0]["starts_on"], cs._today(reach.conn)) if take else None})
    return out


def _check_accounts(reach: Door, settings: Any, plan: Plan) -> None:
    """Every account of the plan counts only what is offered in the place, and has a tariff."""
    offered = {o["medium"]: o for o in offers(reach, settings, plan.places)} if plan.accounts else {}
    taken: set[str] = set()
    for a in plan.accounts:
        offer = offered.get(a["medium"])
        a["meter_ids"] = list(dict.fromkeys(a["meter_ids"]))
        wrong = [m for m in a["meter_ids"] if m in taken or offer is None or all(o["id"] != m for o in offer["meters"])]
        if wrong or offer is None:
            raise conflict("customer_meter_taken", msg("meter_taken"), meter_ids=wrong)
        taken |= set(a["meter_ids"])
        if a["tariff_id"]:
            (eb if a["medium"] == ELECTRICITY else wb).get_tariff(reach.conn, a["tariff_id"])
        elif len(offer["tariffs"]) == 1:
            a["tariff_id"] = offer["tariffs"][0]["id"]
        else:
            raise ApiError(422, "customer_tariff_needed", msg("tariff_needed"), details={"medium": a["medium"]})


def _sum(meter_ids: list[str]) -> dict[str, Any]:
    """m1 + m2 + ... as a formula of the billing (services/energy_formula.py). Halved, because a formula may be 32 levels deep and a floor
    may have more meters than that."""
    if len(meter_ids) == 1:
        return {"m": meter_ids[0]}
    half = (len(meter_ids) + 1) // 2
    return {"op": "+", "args": [_sum(meter_ids[:half]), _sum(meter_ids[half:])]}


# ---------------------------------------------------------------- the plan of each door

def _bills_plan(reach: Door, typed: dict[str, Any], said: Mapping[str, Any], door: str) -> Plan:
    plan = Plan(typed, said["kind"] or "person", cards=list(said["contacts"]), contact=said["contact"] is not None, accounts=[dict(a) for a in said["accounts"]])
    _put(reach, plan, _chosen(reach, said["place"]))
    _answered(reach, plan, said["same_as"])
    if plan.known == Known():
        plan.same = _same(reach, plan, said["not_same"], door)
    _new_links(reach.conn, plan)
    return plan


def _resident_plan(reach: Door, typed: dict[str, Any], said: Mapping[str, Any], unit_id: str | None, starts_on: str | None, role: str) -> Plan:
    """A person in a unit. With one customer in it he joins him; `join` names one of several."""
    plan = Plan(typed, said["kind"] or ("company" if role == "business" else "person"), cards=list(said["contacts"]), contact=True,
                accounts=[dict(a) for a in said["accounts"]])
    if unit_id:
        _put(reach, plan, [{"unit_id": unit_id, "floor_id": None, "starts_on": starts_on, "ends_on": None, "together": False}])
    here = list(dict.fromkeys(h["customer_id"] for h in plan.holders))
    if said["join"] in here:
        plan.joins = said["join"]
    elif not said["same_as"] and len(here) == 1:
        plan.joins = here[0]
    if not plan.joins:
        _answered(reach, plan, said["same_as"])
        if plan.known == Known() and not here:
            plan.same = _same(reach, plan, said["not_same"], RESIDENTS)
    _new_links(reach.conn, plan)
    return plan


def _settle(reach: Door, plan: Plan, door: str) -> None:
    """What has to be answered before a save."""
    if plan.left and plan.missing:
        raise ApiError(422, "customer_start_needed", msg("start_needed"), details={"fields": ["starts_on"]})
    if plan.same:
        raise conflict("customer_same", cs.msg("same"), same=plan.same)
    for h in plan.missing:
        other = next((o for o in h["over"] if o["customer_id"] != plan.customer and not cs.shares(reach.conn, h, o)), None)
        if other:
            raise _held_by_another(reach, h, other)


def _held_by_another(reach: Door, h: Mapping[str, Any], stay: Mapping[str, Any]) -> ApiError:
    """Nobody's stay is ended here: only the turnover (CUSTOMER-TURNOVER-2780) passes a unit from one customer to the next, with the final
    bill. The refusal says which stay the screen opens it with. A turnover of a whole floor is not how one of its units is given away."""
    whole = bool(stay["floor_id"] and h["unit_id"])
    c = dict(reach.conn.execute(f"{cs._SQL} WHERE c.id = ?", (stay["customer_id"],)).fetchone())
    who = {"customer_id": c["id"], "holding_id": stay["id"], "held_by": reach.named(c)["name"]} if reach.sees(c) else {"customer_id": None, "holding_id": None, "held_by": None}
    return conflict("customer_holds_floor" if whole else "customer_turnover_needed", msg("holds_floor" if whole else "turnover_needed"),
                    unit_id=h["unit_id"] or stay["unit_id"], floor_id=stay["floor_id"], floor_name=stay["floor_name"] if stay["floor_id"] else None, **who)


# ---------------------------------------------------------------- the preview

def preview(reach: Door, settings: Any, door: str, typed: dict[str, Any], said: Mapping[str, Any], *, unit_id: str | None = None,
            starts_on: str | None = None) -> dict[str, Any]:
    """The plan of a form as it is filled in now. A choice this caller may not make, or that does not fit any more, is not in it."""
    if door == RESIDENTS:
        if not reach.tenants:
            raise not_found(cs.msg("not_found"))
        if unit_id:
            unit = resident_cards.get_unit(reach.conn, unit_id)
            if unit is None:
                raise not_found(cs.msg("not_found"))
            reach.edits(unit["building_id"])
    else:
        reach.may_open(door)
    may_link = [c for c in said["contacts"] if _may_link(reach, c)]
    said = {**said, "contacts": may_link}
    plan = _resident_plan(reach, typed, said, unit_id, starts_on, "") if door == RESIDENTS else _bills_plan(reach, typed, said, door)
    if door == RESIDENTS and said["replace"]:
        _instead(reach, plan, said["replace"])
    units = units_of(reach.conn, plan.places)
    can_contact = bool(units) and all(reach.registers(u["building_id"]) for u in units)
    plan.contact = plan.contact and (can_contact or door == RESIDENTS)
    offered = offers(reach, settings, plan.places)
    ids = {m["id"] for o in offered for m in o["meters"]}
    plan.accounts = [a for a in plan.accounts if set(a["meter_ids"]) <= ids]
    return {"makes": plan.makes, "customers": _holder_views(reach, plan.holders), "people": _people(reach, units),
            "more": reach.tenants and any(not reach.building(u["building_id"]) for u in units), "can_contact": can_contact, "accounts": offered, "same": plan.same}


def _may_link(reach: Door, card_id: str) -> bool:
    try:
        return reach.manages(cs._card_building(reach, card_id))
    except ApiError:
        return False


# ---------------------------------------------------------------- the save

@dataclass
class Saved:
    customer: dict[str, Any]          # the wire's CustomerDone
    billing_id: str | None
    card: dict[str, Any] | None = None


class _Log:
    """What was done, on which row and how many - never a name, a number or an address. Written after everything was saved."""

    def __init__(self, reach: Door, request_id: str | None):
        self.reach, self.request_id, self.rows = reach, request_id, []

    def add(self, action: str, kind: str, resource_id: str, **details: Any) -> None:
        self.rows.append((action, kind, resource_id, details or None))

    def write(self) -> None:
        for action, kind, resource_id, details in self.rows:
            audit(self.reach.conn, actor=self.reach.principal, action=action, decision="allowed", resource_type=kind, resource_id=resource_id,
                  request_id=self.request_id, details=details)


def save_bills(reach: Door, settings: Any, door: str, typed: dict[str, Any], said: Mapping[str, Any], actor: Any) -> Saved:
    """A new customer of the electricity (`energy.manage`) or of the water (`water.manage`; asked by the route)."""
    for card_id in said["contacts"]:
        reach.edits(cs._card_building(reach, card_id))
    for a in said["accounts"]:
        reach.may_open(a["medium"])
    plan = _bills_plan(reach, typed, said, door)
    homes = units_of(reach.conn, _only_chosen(plan)) if plan.contact else []
    if plan.contact and not homes:
        raise ApiError(422, "customer_contact_unit", msg("contact_unit"), details={"fields": ["customer.contact"]})
    for building_id in sorted({u["building_id"] for u in homes}):
        reach.edits(building_id)
        require(reach.conn, reach.principal, cs.TENANTS_MANAGE, ("building", building_id))
    _settle(reach, plan, door)
    known = reach.customer(plan.customer) if plan.customer else None
    if known and (known["energy_customer_id"] is None or known["billing_closed"]) and not reach.whole(known):  # he gets a number, and that is one for all his places
        reach.edits_bills()
        require(reach.conn, reach.principal, "energy.manage", INSTALLATION)
    _check_accounts(reach, settings, plan)
    log = _Log(reach, actor.request_id)
    with cs._whole(reach.conn):
        cards = _new_cards(reach, plan, said["contact"], homes, actor) if plan.contact else []
        cid = _carry_out(reach, settings, plan, said, cards, door, log)
    return _done(reach, plan, cid, log)


def _only_chosen(plan: Plan) -> list[dict[str, Any]]:
    """Without the home of a resident who turned out to be the customer: he is registered there already."""
    return [h for h in plan.places if plan.known.card is None or h["unit_id"] != plan.known.card["unit_id"]]


def save_resident(reach: Door, settings: Any, unit: Mapping[str, Any], fields: Mapping[str, Any], said: Mapping[str, Any], actor: Any) -> Saved:
    """A new resident card (`tenants.manage` on the building; asked by the route) with the customer it belongs to."""
    for card_id in said["contacts"]:
        reach.edits(cs._card_building(reach, card_id))
    for a in said["accounts"]:
        reach.may_open(a["medium"])
    typed = {"name": said["name"] or str(fields.get("name") or ""), "phone": str(fields.get("phone") or ""), "tax_id": said["tax_id"] or ""}
    _answered(reach, Plan(typed, "person"), said["same_as"])  # its refusals before anything is written: a denial stays in the log
    log = _Log(reach, actor.request_id)
    with cs._whole(reach.conn):
        plan = _resident_plan(reach, typed, said, unit["id"], _day(fields.get("lives_from")), str(fields.get("role") or ""))
        card = resident_cards.create_card(reach.conn, unit_id=unit["id"], fields=dict(fields), actor=actor)
        _resident_refusals(reach, plan, said)
        _settle(reach, plan, RESIDENTS)
        _check_accounts(reach, settings, plan)
        cid = _carry_out(reach, settings, plan, said, [card["id"]], RESIDENTS, log)
    done = _done(reach, plan, cid, log)
    done.card = resident_cards.get_card(reach.conn, card["id"])
    return done


def _day(raw: Any) -> str | None:
    """The card keeps the shape of a date; a stay needs a day of the calendar."""
    if not raw:
        return None
    try:
        return dt.date.fromisoformat(str(raw)).isoformat()
    except ValueError:
        raise FieldInvalid("lives_from", "date") from None


def _resident_refusals(reach: Door, plan: Plan, said: Mapping[str, Any]) -> None:
    here = {h["customer_id"] for h in plan.holders}
    if said["replace"]:
        _instead(reach, plan, said["replace"])
    if said["join"] and said["join"] not in here:
        raise conflict("customer_moved", cs.msg("moved"))
    if len(here) > 1 and not (plan.joins or said["same_as"]):
        raise conflict("customer_choose", msg("choose"), customers=_holder_views(reach, plan.holders))


def _instead(reach: Door, plan: Plan, customer_id: str) -> NoReturn:
    """"A new customer instead of this one": never made here."""
    stay = next((h for h in plan.holders if h["customer_id"] == customer_id), None)
    raise _held_by_another(reach, plan.places[0], stay) if stay else conflict("customer_moved", cs.msg("moved"))


def _new_cards(reach: Door, plan: Plan, contact: Mapping[str, Any], homes: list[dict[str, Any]], actor: Any) -> list[str]:
    own = plan.typed.get("phone") or ""
    fields = {"name": contact["name"] or plan.typed["name"], "role": contact["role"] or ("business" if plan.kind == "company" else "tenant"),
              "phone": contact["phone"] if contact["phone"] is not None else own if cs.phone_digits(own) else "", "lives_from": plan.places[0]["starts_on"]}
    return register_person(reach, fields, homes, actor)


def register_person(reach: cs.Reach, fields: Mapping[str, Any], homes: list[dict[str, Any]], actor: Any) -> list[str]:
    """The customer's own contact: one card in each building, and the other units of the place are his too."""
    out = []
    for building_id in dict.fromkeys(u["building_id"] for u in homes):
        home, *rest = [u for u in homes if u["building_id"] == building_id]
        card = resident_cards.create_card(reach.conn, unit_id=home["id"], fields=dict(fields), actor=actor)
        for u in [u for u in rest if u["kind"] != "vacant"][:card_units.EXTRA_UNITS_MAX]:
            card_units.add_current(reach.conn, card["id"], u["id"], actor=actor, via="management")
        out.append(card["id"])
    return out


def _carry_out(reach: Door, settings: Any, plan: Plan, said: Mapping[str, Any], new_cards: list[str], door: str, log: _Log) -> str:
    """The plan, inside the caller's savepoint. Returns the customer."""
    conn, cards = reach.conn, [*new_cards, *plan.cards]
    billing = door != RESIDENTS or bool(plan.accounts)
    places = [{k: h[k] for k in ("unit_id", "floor_id", "starts_on", "together")} for h in plan.missing]
    eid = plan.known.eid
    cid = plan.customer
    if cid is None:
        if eid is None and billing:
            eid = _new_billing(reach, plan.typed, door, plan, log)
        name = eb.get_customer(conn, eid)["name"] if eid else plan.typed["name"]
        cid = cs._create(reach, {**plan.typed, "name": name, "kind": plan.kind, "contacts": cards}, places, eid, list(said["not_same"]))
    else:
        c = reach.customer(cid)
        eid = c["energy_customer_id"]
        for h in places:
            cs.add_holding(reach, cid, **h)
        for card_id in cards:
            cs.set_contact(reach, cid, card_id)
        if eid is None and billing:
            known = {k: c[k] for k in cs.DETAILS if c[k]}
            eid = _new_billing(reach, {**(plan.typed if door != RESIDENTS else {}), **known}, door, plan, log)
            cs._link_billing(reach, cid, eid)
            cs._touch(conn, cid)
        elif billing and c["billing_closed"]:
            cs.reopen_billing(reach, c)
            cs._touch(conn, cid)
            log.add(_customer_action(door, "reopen"), "energy_customer", str(eid))
    if plan.did == "known":
        _fill_in(reach, cid, plan.typed, door, log)
    for a in plan.accounts:
        _open_account(reach, settings, a, str(eid), plan.places[0], log)
    log.add({"created": "customers.create", "known": "customers.known", "joined": "customers.join"}[plan.did], "customer", cid,
            holdings=len(places), contacts=len(cards), billing=billing)
    return cid


def _customer_action(door: str, verb: str) -> str:
    return f"infra.water.customer.{verb}" if door == WATER else f"energy.customer.{verb}"


def _new_billing(reach: Door, details: Mapping[str, Any], door: str, plan: Plan, log: _Log) -> str:
    eid = eb.create_customer(reach.conn, reach.principal.user_id, dict(details))
    only_water = door == RESIDENTS and all(a["medium"] == WATER for a in plan.accounts)
    log.add(_customer_action(WATER if only_water else door, "create"), "energy_customer", eid)
    return eid


def _fill_in(reach: Door, cid: str, typed: Mapping[str, Any], door: str, log: _Log) -> None:
    """What was typed and he did not have yet, wherever his details are. What he has stays: it is changed on his own card. From the residents'
    door by whoever keeps his telephone and mail there."""
    c = reach.customer(cid)
    if not reach.changes(c):
        return
    eid = c["energy_customer_id"]
    if eid and not c["billing_closed"]:
        fields = cs.fill_in(reach.conn, eid, typed)
        if fields:
            log.add(_customer_action(door, "update"), "energy_customer", eid, fields=fields)
    elif not eid:
        fresh = {k: typed[k].strip() for k in cs.DETAILS if (typed.get(k) or "").strip() and not c[k]}
        if fresh:
            reach.conn.execute(f"UPDATE customers SET {', '.join(f'{k} = ?' for k in fresh)} WHERE id = ?", (*fresh.values(), cid))
            cs._touch(reach.conn, cid)
            log.add("customers.update", "customer", cid, fields=sorted(fresh))


def _open_account(reach: Door, settings: Any, a: Mapping[str, Any], eid: str, place: Mapping[str, Any], log: _Log) -> None:
    """As the account wizard opens it: monthly, drafts made by themselves, from the customer's first day."""
    from .energy_billing_provider import get_provider
    from .settings_store import setting_value

    conn, zone = reach.conn, setting_value(reach.conn, "time.zone")
    body = {"name": a["name"] or customer_names.of_account(conn, eb.get_customer(conn, eid)["name"], place), "customer_id": eid, "formula": {"ast": _sum(a["meter_ids"])}, "tariff_id": a["tariff_id"],
            **MONTHLY, "first_period_start": place["starts_on"] or cs._today(conn), "auto_mode": "draft"}
    if a["medium"] == ELECTRICITY:
        aid = eb.create_account(conn, get_provider(conn, settings), reach.principal.user_id, body, zone)
        log.add("energy.account.create", "energy_account", aid, meters=a["meter_ids"])
    else:
        aid = wb.create_account(conn, wb.provider_for(conn, settings), reach.principal.user_id, body, zone)
        log.add("infra.water.account.create", "water_account", aid, meters=a["meter_ids"])


def _done(reach: Door, plan: Plan, cid: str, log: _Log) -> Saved:
    log.write()
    return Saved({**cs.view(reach, cid), "did": plan.did, "made": plan.makes},
                 reach.conn.execute("SELECT energy_customer_id FROM customers WHERE id = ?", (cid,)).fetchone()[0])
