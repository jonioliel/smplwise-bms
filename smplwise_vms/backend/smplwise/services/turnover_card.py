"""TURNOVER-HOUR-AND-CARD-2800: the resident card of whoever enters by a turnover (docs/changes/TURNOVER-HOUR-AND-CARD-2800.md).

It is a resident card like every other one, with the first day of the stay: until that day it opens nothing (gate_devices.cards_of_number).
The turnover itself sends nothing, makes no code and connects no phone, and it shows nobody a bill.

* One telephone has one card in a building. When there is one already it is offered (`missing` card_same) and no second one is made.
* A card belongs to one building, so a card in another one is only mentioned, and only when this caller reads that building. About a
  telephone in a building he does not read nothing is different: not the answer, not the statements, and nothing takes longer.
* A new card is made by whoever may register a resident in the building. One that is there can be linked by whoever may do the turnover.
* `customer_turnover` builds it into its plan, saves it with the rest or not at all, and takes it back while nobody touched it."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any

from ..i18n import register, t
from . import customers, customer_doors
from . import energy_billing as eb
from .customers import Reach
from .tenants import activity, card_units, privacy, store
from .tenants import settings_doc as tenants_settings
from .tenants.gate_unit_names import add_names
from .tenants.model import MANAGE as TENANTS_MANAGE

register("turnover_card", {
    "card_same": ("לטלפון או ללקוח הזה כבר יש כרטיס דייר בבניין: {name}. אפשר לשייך את הכרטיס ללקוח שנכנס. בלי שיוך לא ייפתח כרטיס נוסף.",
                  "There is already a resident card in this building for this telephone or customer: {name}. It can be linked to the entering customer. Without that no other card is made."),
    "card_taken": ("הטלפון הזה כבר רשום במקום הזה, ולכן לא ייפתח כרטיס דייר נוסף.", "This telephone is already registered in this place, so no other resident card is made."),
    "card_full": ("ביחידה אחת אפשר לרשום עד {limit} טלפונים, והמקום מלא. לכן לא ייפתח כרטיס דייר. אפשר להסיר כרטיס ישן ולבדוק שוב.",
                  "Up to {limit} phones can be registered in one unit, and there is no room left, so no resident card is made. Remove an old card and check again."),
    "card_phones": ("כללי הטלפונים של המקום לא מאפשרים לרשום בו את הכרטיס. מי שרואה את הטלפונים בבניין יכול לבדוק למה.",
                    "The phone rules of this place do not let this card in. Whoever sees the phones of the building can check why."),
    "card_no_room": ("הכרטיס של {name} ישויך ללקוח, אבל אי אפשר להוסיף לו את המקום הזה: {why}", "The card of {name} is linked to the customer, but this place cannot be added to it: {why}"),
    "card_no_unit": ("בקומה הזו אין יחידות, ולכן אין היכן לרשום דייר.", "This floor has no units, so there is nowhere to register a resident."),
    "card_elsewhere": ("ל{name} יש כרטיס דייר גם ב{building}. כרטיס שייך לבניין אחד, ולכן ייפתח כאן כרטיס נפרד.",
                       "{name} has a resident card in {building} too. A card belongs to one building, so a separate one is made here."),
    "card_kept": ("הכרטיס של {name} נשאר, כי כבר השתמשו בו מאז. אפשר להסיר אותו במסך הדיירים.", "The card of {name} stays, because it was used since. It can be removed on the residents screen."),
})

_CARDS = ("SELECT t.id AS card_id, t.name, t.phone, t.unit_id, NULL AS floor_id, u.label, u.kind, f.name AS floor_name, f.building_id, b.name AS building_name "
          "FROM tenant_cards t JOIN tenant_units u ON u.id = t.unit_id JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
          "WHERE t.removed_at IS NULL AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL")


@dataclass
class Card:
    """What the turnover does about a card. `make`: the fields of a new one; `link`: one that exists. `homes`: the units it gets."""
    view: dict[str, Any]
    make: dict[str, Any] | None = None
    link: str | None = None
    homes: list[dict[str, Any]] = field(default_factory=list)
    missing: list[dict[str, Any]] = field(default_factory=list)
    notes: list[dict[str, Any]] = field(default_factory=list)


def _said(code: str, card_id: str | None = None, **words: Any) -> dict[str, Any]:
    return {"code": code, "text": t(f"turnover_card.{code}", **words), **({"card_id": card_id} if card_id else {})}


def contacts_of(nxt: Mapping[str, Any]) -> list[str]:
    """The cards that enter: the ones that were chosen, and the one that was recognised."""
    linked = (nxt.get("resident") or {}).get("card_id")
    return list(dict.fromkeys([*nxt["contacts"], *([linked] if linked else [])]))


def plan(reach: Reach, h: Mapping[str, Any], nxt: Mapping[str, Any], first: str, out: set[str]) -> Card | None:
    """None: no word was said about a card. `out`: the cards that leave the place with this turnover."""
    said = nxt.get("resident")
    if said is None or not reach.tenants:
        return None
    who, kind = _who(reach, nxt)
    digits = customers.phone_digits(who["phone"])
    homes = customer_doors.units_of(reach.conn, [h])
    known = _known(reach, nxt, who, digits) if said["make"] or said["card_id"] else []
    near = [k for k in known if k["building_id"] == h["building_id"]]
    out_card = Card({"action": None, "name": None, "with_phone": False, "known": [
        {**{k: c[k] for k in ("card_id", "name", "unit_id", "building_name")}, "unit_label": c["label"], "unit_name": c["unit_name"], "can_link": c in near} for c in known]})
    if said["card_id"]:
        return _linked(reach, h, said["card_id"], homes, out, out_card)
    if not said["make"] or (kind == "company" and not said["name"]) or _here_already(reach, h, nxt, homes, digits, said["name"] or who["name"]):
        return out_card
    if near:
        out_card.missing = [_said("card_same", c["card_id"], name=c["name"]) for c in near]
        return out_card
    if not reach.viewer.holds(TENANTS_MANAGE, h["building_id"]):  # a new resident: only by the residents' manager, whoever else may turn a place over
        return out_card
    refusal = _said("card_no_unit") if not homes else _no_room(reach, homes, digits, out)
    if refusal:
        out_card.missing = [refusal]
        return out_card
    name = said["name"] or who["name"]
    out_card.make = {"name": name, "role": "business" if kind == "company" else "tenant", "phone": digits, "lives_from": first}
    out_card.homes = homes
    out_card.view |= {"action": "make", "name": name, "with_phone": bool(digits)}
    out_card.notes = [_said("card_elsewhere", c["card_id"], name=c["name"], building=c["building_name"]) for c in known]
    return out_card


def _who(reach: Reach, nxt: Mapping[str, Any]) -> tuple[dict[str, str], str]:
    """The details of whoever enters, as far as this caller may read them, and whether it is a business."""
    if nxt["customer_id"]:
        c = reach.customer(nxt["customer_id"])
        shown = {"name": c["name"], **customers.details(reach, c)}
        kind = c["kind"]
    else:
        e = eb.get_customer(reach.conn, nxt["energy_customer_id"]) if nxt["energy_customer_id"] else None
        shown = {"name": e["name"], **customers.billing_details(reach, e)} if e else {}
        shown |= {k: nxt[k] for k in ("phone", "email") if nxt[k]} | ({} if e else {"name": nxt["name"]})
        kind = nxt["kind"]
    return {k: (shown.get(k) or "").strip() for k in ("name", "phone", "email")}, kind or "person"


def _known(reach: Reach, nxt: Mapping[str, Any], who: Mapping[str, str], digits: str) -> list[dict[str, Any]]:
    """The cards that may be the same person: of the same telephone, or of the customer himself (the one who enters, or the one with the same
    mail). The buildings this caller reads are chosen before anything is compared, so a card in another one is never looked at."""
    conn = reach.conn
    read = [r[0] for r in conn.execute("SELECT id FROM buildings WHERE deleted_at IS NULL ORDER BY id").fetchall() if reach.building(r[0])]
    phones = [b for b in read if reach.viewer.sees_phones(b)]
    mine = [nxt["customer_id"]] if nxt["customer_id"] else []
    if who["email"] and not mine:
        same = conn.execute(f"{customers._SQL} WHERE lower(COALESCE(e.email, c.email)) = ?", (who["email"].lower(),)).fetchall()
        mine = [c["id"] for c in same if reach.sees(c) and not reach.gone(c) and customers.details(reach, c).get("email")]
    marks = customer_doors._marks
    rows = conn.execute(
        f"{_CARDS} AND ((t.phone = ? AND t.phone != '' AND f.building_id IN ({marks(phones)})) OR (f.building_id IN ({marks(read)}) "
        f"AND t.id IN (SELECT card_id FROM customer_contacts WHERE customer_id IN ({marks(mine)})))) ORDER BY t.rowid", (digits, *phones, *read, *mine)).fetchall()
    chosen = set(nxt["contacts"])
    return add_names(conn, [dict(r) for r in rows if r["card_id"] not in chosen])


def _here_already(reach: Reach, h: Mapping[str, Any], nxt: Mapping[str, Any], homes: list[dict[str, Any]], digits: str, name: str) -> bool:
    """One of the cards that were chosen is the person himself (his name, or his telephone), or a customer who exists has a card in this place.
    Whoever may not read the numbers is not told that one fits."""
    conn, blind = reach.conn, not digits or not reach.viewer.sees_phones(h["building_id"])
    his = {p["card_id"] for p in customers.contacts(conn, nxt["customer_id"]) if p["removed_at"] is None} if nxt["customer_id"] else set()
    place = {u["id"] for u in homes}
    links = card_units.extra_units(conn, sorted(his))
    if any(p["unit_id"] in place or place & {u["unit_id"] for u in links.get(p["card_id"], [])} for p in customers.contacts(conn, nxt["customer_id"]) if p["card_id"] in his):
        return True
    cards = [store.get_card(conn, card_id) for card_id in nxt["contacts"]]
    return any(c is not None and c["building_id"] == h["building_id"] and (blind or c["phone"] == digits or c["name"].split() == name.split()) for c in cards)


def _no_room(reach: Reach, homes: Iterable[Mapping[str, Any]], digits: str, out: set[str], card_id: str = "") -> dict[str, Any] | None:
    """What `store.check_phone_rules` would say after the turnover: once in a unit, and only so many telephones in one. Whoever may not see
    the telephones of the building is told that the rules do not let the card in, and not which one."""
    conn = reach.conn
    for u in homes if digits else ():
        rows = conn.execute("SELECT id, phone, phone_key FROM tenant_cards WHERE removed_at IS NULL AND phone_key != '' AND "
                            "(unit_id = ? OR id IN (SELECT card_id FROM tenant_card_units WHERE unit_id = ?))", (u["id"], u["id"])).fetchall()
        rows = [r for r in rows if r["id"] not in out and r["id"] != card_id]
        limit = int(tenants_settings.effective(conn, "pairing.phones_per_unit", u["building_id"]))
        taken, full = any(r["phone"] == digits for r in rows), len({r["phone_key"] for r in rows}) >= limit
        if (taken or full) and not reach.viewer.sees_phones(u["building_id"]):
            return _said("card_phones")
        if taken or full:
            return _said("card_taken") if taken else _said("card_full", limit=limit)
    return None


def _linked(reach: Reach, h: Mapping[str, Any], card_id: str, homes: list[dict[str, Any]], out: set[str], plan_: Card) -> Card:
    """A card of this building that is the same person. The place is added to it; the units it has stay until somebody says otherwise."""
    building = customers._card_building(reach, card_id)
    reach.edits(building)
    card = store.get_card(reach.conn, card_id)
    if card is None or building != h["building_id"]:
        raise customers.not_found(customers.msg("not_found"))
    held = {card["unit_id"], *(u["unit_id"] for u in card_units.extra_units(reach.conn, [card_id]).get(card_id, []))}
    plan_.link = card_id
    plan_.view |= {"action": "link", "name": card["name"], "with_phone": bool(card["phone_key"])}
    if held & {u["id"] for u in homes}:
        return plan_
    free = [u for u in homes if u["kind"] != "vacant"]
    why = (_said("card_no_unit") if not homes else {"text": card_units.msg("unit_vacant")} if not free
           else {"text": card_units.msg("units_full")} if len(held) - 1 + len(free) > card_units.EXTRA_UNITS_MAX else _no_room(reach, free, card["phone"], out, card_id))
    if why:
        plan_.missing = [_said("card_no_room", card_id, name=card["name"], why=why["text"])]
    else:
        plan_.homes = free
    return plan_


# ================================================================ with the save

def save(reach: Reach, card: Card, record: dict[str, Any], actor: activity.Actor) -> None:
    """After whoever leaves is gone from the place, and whoever enters is a customer. `record`: ids only."""
    conn = reach.conn
    if card.link:
        for u in card.homes:
            now = store.get_card(conn, card.link) or {}
            card_units.add(conn, card.link, now["revision"], u["id"], lives_from=record["starts_on"], actor=actor)
            record["added"].append({"card": card.link, "unit": u["id"]})
    elif card.make:
        [card_id] = customer_doors.register_person(reach, card.make, card.homes, actor)
        customers.set_contact(reach, record["to"], card_id)
        record["card"] = {"id": card_id, "revision": (store.get_card(conn, card_id) or {})["revision"]}


def touched(conn: sqlite3.Connection, record: Mapping[str, Any]) -> dict[str, Any] | None:
    """The card this turnover made, when it is there and somebody changed or used it since: an undo leaves it, with its customer."""
    made = record.get("card")
    card = store.get_card(conn, made["id"]) if made else None
    if made is None or card is None:
        return None
    ours = {"tenant_activity", "customer_contacts", "tenant_card_units"}  # its own log; the contact is asked below, a unit counts in the revision
    tables = [r[0] for r in conn.execute("SELECT m.name FROM sqlite_master m JOIN pragma_table_info(m.name) c ON c.name = 'card_id' WHERE m.type = 'table'").fetchall()]
    used = card["revision"] != made["revision"] or any(
        conn.execute(f"SELECT 1 FROM {name} WHERE card_id = ? LIMIT 1", (made["id"],)).fetchone() for name in tables if name not in ours)
    used = used or conn.execute("SELECT 1 FROM customer_contacts WHERE card_id = ? AND (customer_id != ? OR sees_bills = 1)", (made["id"], record["to"])).fetchone() is not None
    alone = card["phone_key"] and not conn.execute("SELECT 1 FROM tenant_cards WHERE phone_key = ? AND id != ? AND removed_at IS NULL", (card["phone_key"], made["id"])).fetchone()
    used = used or bool(alone and conn.execute("SELECT 1 FROM tenant_devices WHERE phone_key = ?", (card["phone_key"],)).fetchone())
    return card if used else None


def kept(conn: sqlite3.Connection, record: Mapping[str, Any]) -> list[dict[str, Any]]:
    card = touched(conn, record)
    return [_said("card_kept", card["id"], name=card["name"])] if card else []


def take_back(conn: sqlite3.Connection, record: Mapping[str, Any], actor: activity.Actor) -> None:
    """The place goes from a card that got it, and a card that was made is erased, unless somebody used it since."""
    for a in record.get("added", []):
        card = store.get_card(conn, a["card"])
        if card and any(u["unit_id"] == a["unit"] for u in card_units.extra_units(conn, [a["card"]]).get(a["card"], [])):
            card_units.remove(conn, a["card"], card["revision"], a["unit"], actor=actor)
    made = record.get("card")
    card = store.get_card(conn, made["id"]) if made else None
    if made and card and touched(conn, record) is None:
        conn.execute("DELETE FROM customer_contacts WHERE card_id = ?", (made["id"],))  # before the erasure, which takes a customer away with his last resident
        store.remove_card(conn, made["id"], card["revision"], actor=actor)
        privacy.purge_card(conn, made["id"], why="turnover_undone")
