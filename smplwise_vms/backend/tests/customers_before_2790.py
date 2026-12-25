"""CUSTOMERS-SPEED-2790: how the customers, their form and the water meters were read before the row, copied as it was: every customer, resident
and meter was asked about one by one. `as_it_was` puts these functions in place of the product's, so a test asks one route twice and compares
the two answers byte for byte. Only names of the product that did not change are taken from it.

Where a later row changed the answer itself, the copy gives the new one, and says beside it which rule changed and why ("Rule:"). The rules are
in docs/changes/CUSTOMER-REVIEW-2790.md, and each has a test of its own that does not use this file."""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
import time
from collections.abc import Callable, Iterable, Mapping
from contextlib import contextmanager
from decimal import Decimal
from functools import partial
from typing import Any

import pytest

from smplwise.rbac import INSTALLATION, require
from smplwise.routers import water
from smplwise.routers.water import _err, previous_range
from smplwise.services import customer_doors as doors
from smplwise.services import customer_parts as parts
from smplwise.services import customers as cs
from smplwise.services import energy_billing as eb
from smplwise.services import energy_formula as fx
from smplwise.services import energy_periods as per
from smplwise.services import energy_pricing as px
from smplwise.services import water_billing as wb
from smplwise.services import water_meters as wm
from smplwise.services.customer_doors import (ELECTRICITY, PLACE, RESIDENTS, STRENGTH, WATER, Door, Plan, _accounts_counting, _last_readings, _marks, _tariffs)
from smplwise.services.customer_parts import _owed, owed
from smplwise.services.customer_turnover import turns
from smplwise.services.customers import (_SQL, DETAILS, Reach, _head, billing_details, bills_in_use, details, holdings, is_sure, joined_details, phone_digits,
                                         plain_name)
from smplwise.services.energy_provider import UTC, Consumption, EnergyProvider, _ts, coverage_of
from smplwise.services.energy_store import EVENT_FLAGS
from smplwise.services.natural_name import name_key
from smplwise.services.tenants.gate_unit_names import add_names
from smplwise.services.tenants.model import MANAGE as TENANTS_MANAGE

svc = cs


def _in_lists(reach: Reach, c: Mapping[str, Any]) -> bool:
    """Rule 1.1 (CUSTOMER-REVIEW-2790): removing the billing customer ends his stays, so he is in no list, in no part of a place and not in the
    question "is it the same customer?", unless residents who live there keep him. Before the rule he stayed in all of them."""
    return reach.sees(c) and not reach.gone(c)


# ---------------------------------------------------------------- services/customers.py
def sees(self, c: Mapping[str, Any]) -> bool:
    return self.bills_view or any(self.building(h["building_id"]) for h in holdings(self.conn, c["id"]))


def sees_details(self, c: Mapping[str, Any]) -> bool:
    return self.bills_contact or any(self.building(h["building_id"]) and self.viewer.sees_phones(h["building_id"]) for h in holdings(self.conn, c["id"]))


def changes(self, c: Mapping[str, Any]) -> list[str]:
    """The fields of his details this caller may change. The residents' managers of all his buildings keep the telephone and the mail,
    whether or not he has bills; what is written on the bills is theirs only while the installation has no billing customer at all."""
    if self.bills_edit:
        return sorted((*DETAILS, "kind"))
    places = {h["building_id"] for h in holdings(self.conn, c["id"])}
    if not (places and self.tenants and all(self.viewer.holds(TENANTS_MANAGE, b) for b in places)):
        return []
    return ["email", "phone"] if bills_in_use(self.conn) else ["email", "kind", "name", "phone"]


def _reasons(a: Mapping[str, Any], b: Mapping[str, Any]) -> list[str]:
    """Which facts two customers share: `tax`, `phone`, `name` - the strongest first. An empty field equals nothing."""
    keys = {"tax": lambda r: re.sub(r"\D", "", r.get("tax_id") or ""), "phone": lambda r: phone_digits(r.get("phone") or ""),
            "name": lambda r: plain_name(r.get("name") or "")}
    return [name for name, key in keys.items() if key(a) and key(a) == key(b)]


def listing(reach: Reach, q: str | None = None) -> list[dict[str, Any]]:
    # Rule: the customers are in the order of natural_name, which counts numbers and does not tell capital letters apart (docs/changes/SENSOR-PICK-FAST-2810.md)
    rows = [dict(r) for r in sorted(reach.conn.execute(_SQL).fetchall(), key=lambda r: (name_key(r["name"]), r["id"]))]
    want = plain_name(q or "")
    return [_head(reach, c) for c in rows if (not want or want in plain_name(c["name"])) and _in_lists(reach, c)]


def same_as(reach: Reach, typed: Mapping[str, Any], skip: Iterable[str] = ()) -> list[dict[str, Any]]:
    """The customers this caller may see who share a phone, a tax number or a name with what was typed - the surest first."""
    conn, skip, out = reach.conn, set(skip), []
    if reach.bills_view:
        for r in conn.execute("SELECT e.* FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS "
                              "(SELECT 1 FROM customers c WHERE c.energy_customer_id = e.id) ORDER BY e.customer_number").fetchall():
            out.append((None, r["id"], {"name": r["name"], **(billing_details(reach, r))}))
    for r in conn.execute(f"{_SQL} ORDER BY c.rowid").fetchall():
        if _in_lists(reach, r):
            out.append((r["id"], r["energy_customer_id"], {"name": r["name"], **details(reach, r)}))
    found = []
    for cid, eid, row in out:
        reasons = _reasons(typed, row)
        if reasons and not {cid, eid} & skip:
            found.append({"id": cid, "energy_customer_id": eid if reach.bills_view else None, "name": row["name"], "reasons": reasons})
    order = {"tax": 4, "phone": 2, "name": 1}
    return sorted(found, key=lambda s: -sum(order[r] for r in s["reasons"]))


def _waiting(conn: sqlite3.Connection, unit_id: str) -> sqlite3.Row | None:
    """The customer of a unit who has no billing customer: the one a match with the unit joins."""
    return conn.execute("SELECT c.* FROM customer_holdings h JOIN customers c ON c.id = h.customer_id WHERE h.unit_id = ? AND h.ends_on IS NULL "
                        "AND c.energy_customer_id IS NULL ORDER BY h.rowid LIMIT 1", (unit_id,)).fetchone()


def suggestions(reach: Reach) -> list[dict[str, Any]]:
    """Billing customers without a customer that look like the people of a unit: by phone and by name; a unit number in the address only
    makes one of these stronger. Nothing is linked here. The surest first."""
    require(reach.conn, reach.principal, "energy.manage", INSTALLATION)
    conn = reach.conn
    if not reach.tenants:
        return []
    cards = [dict(r) for r in conn.execute(
        "SELECT t.id, t.name, t.phone, t.unit_id, u.label, u.kind, f.name AS floor_name, f.building_id, b.name AS building_name FROM tenant_cards t "
        "JOIN tenant_units u ON u.id = t.unit_id JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
        "WHERE t.removed_at IS NULL AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL ORDER BY b.name, u.sort_order, u.label, t.rowid"
    ).fetchall()]
    cards = add_names(conn, [c for c in cards if reach.viewer.holds(TENANTS_MANAGE, c["building_id"])])
    by_phone: dict[str, list[dict[str, Any]]] = {}
    by_name: dict[str, list[dict[str, Any]]] = {}
    for c in cards:
        by_phone.setdefault(c["phone"], []).append(c)
        by_name.setdefault(plain_name(c["name"]), []).append(c)
    no = {tuple(r) for r in conn.execute("SELECT energy_customer_id, unit_id FROM customer_not_same").fetchall()}
    out = []
    for e in conn.execute("SELECT e.* FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS "
                          "(SELECT 1 FROM customers c WHERE c.energy_customer_id = e.id) ORDER BY e.customer_number").fetchall():
        units: dict[str, dict[str, Any]] = {}
        phone, name = phone_digits(e["phone"]), plain_name(e["name"])
        for why, people in (("phone", by_phone.get(phone, []) if phone else []), ("name", by_name.get(name, []) if name else [])):
            for c in people:
                s = units.setdefault(c["unit_id"], {"card_ids": [], "reasons": [], "card": c})
                s["card_ids"] += [c["id"]] if c["id"] not in s["card_ids"] else []
                s["reasons"] += [why] if why not in s["reasons"] else []
        for unit_id, s in units.items():
            if (e["id"], unit_id) in no:
                continue
            c, holder = s["card"], _waiting(conn, unit_id)
            only_here, differs = joined_details(holder, e) if holder else ([], [])
            reasons = s["reasons"] + (["unit"] if c["label"].lower() in re.findall(r"[^\W_]+", e["address"].lower()) else [])
            out.append({"energy_customer_id": e["id"], "customer_number": e["customer_number"], "name": e["name"], "unit_id": unit_id, "label": c["label"],
                        "kind": c["kind"], "unit_name": c["unit_name"], "floor_name": c["floor_name"], "building_id": c["building_id"], "building_name": c["building_name"],
                        "card_ids": s["card_ids"], "people": [p["name"] for p in cards if p["id"] in s["card_ids"]], "reasons": reasons,
                        "adds": sorted(only_here), "differs": [{"field": k, "bills": e[k], "residents": holder[k]} for k in differs],
                        "sure": is_sure(reasons) and not set(differs) - {"name"}})
    return sorted(out, key=lambda s: not s["sure"])


# ---------------------------------------------------------------- services/customer_parts.py

def overview(reach: Reach) -> list[dict[str, Any]]:
    """Every customer this caller may see with his places of today and what he owes; from the bills' side also a billing customer nobody
    matched yet (`id` None)."""
    conn, today = reach.conn, svc._today(reach.conn)
    debts, places = owed(reach, today), {}
    for h in add_names(conn, [dict(r) for r in conn.execute(f"{svc._HOLDING_SQL} ORDER BY h.rowid").fetchall()]):
        v = svc._holding_view(conn, h, today)
        if v["running"] and (reach.bills_edit or reach.building(h["building_id"])):
            places.setdefault(h["customer_id"], []).append({k: v[k] for k in ("unit_id", "floor_id", "label", "kind", "unit_name", "floor_name", "building_name")})
    rows = [(c["id"], c["energy_customer_id"], c["kind"], c["name"]) for c in map(dict, conn.execute(f"{svc._SQL} ORDER BY c.rowid").fetchall()) if _in_lists(reach, c)]
    if reach.bills_view:
        rows += [(None, e["id"], None, e["name"]) for e in conn.execute("SELECT id, name FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS "
                                                                       "(SELECT 1 FROM customers c WHERE c.energy_customer_id = e.id)").fetchall()]
    return [{"id": cid, "energy_customer_id": eid if reach.bills_view else None, "kind": kind, "name": name, "places": places.get(cid, []),
             "bills": None if debts is None else debts.get(eid) or _owed([], today)} for cid, eid, kind, name in sorted(rows, key=lambda r: name_key(r[3]))]  # Rule: as in `listing`


# ---------------------------------------------------------------- services/customer_doors.py

def _holder_views(reach: Door, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Rule (CUSTOMER-ROLE-MIXED-RIGHTS-2810): `turns`, a new key: the one stay there is may be turned over by this caller."""
    out = []
    for h in rows:
        c = dict(reach.conn.execute(f"{cs._SQL} WHERE c.id = ?", (h["customer_id"],)).fetchone())
        if reach.sees(c):
            out.append({"id": c["id"], "kind": c["kind"], "name": c["name"], "customer_number": c["customer_number"] if reach.bills_view else None,
                        "holding_id": h["id"], **{k: h[k] for k in ("unit_id", "floor_id", "starts_on", "ends_on")}, "together": bool(h["together"]),
                        "turns": len(rows) == 1 and bool(turns(reach, c, [h]))})
    return out


def _held_now(reach: Door, customer_id: str) -> list[dict[str, Any]]:
    """The places he holds now or later, those this caller may see."""
    today = cs._today(reach.conn)
    held = [h for h in cs.holdings(reach.conn, customer_id)
            if (h["ends_on"] is None or h["ends_on"] >= today) and (reach.bills_edit or reach.building(h["building_id"]))]
    return [{k: h[k] for k in PLACE} for h in add_names(reach.conn, held)]


def _people(reach: Door, units: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The residents of the place this caller may see, and whose contacts they are."""
    ids = [u["id"] for u in units if reach.building(u["building_id"])]
    if not ids:
        return []
    rows = reach.conn.execute(
        f"SELECT t.id, t.name, t.role, CASE WHEN t.unit_id IN ({_marks(ids)}) THEN t.unit_id ELSE (SELECT l.unit_id FROM tenant_card_units l "
        f"WHERE l.card_id = t.id AND l.unit_id IN ({_marks(ids)}) LIMIT 1) END AS in_unit FROM tenant_cards t WHERE t.removed_at IS NULL ORDER BY t.rowid",
        (*ids, *ids)).fetchall()
    return [{"card_id": r["id"], "name": r["name"], "role": r["role"], "unit_id": r["in_unit"], "customer_ids": _customers_of(reach, [r["id"]])}
            for r in rows if r["in_unit"]]


def _customers_of(reach: Door, card_ids: list[str]) -> list[str]:
    """The customers these residents belong to, those this caller may see."""
    rows = reach.conn.execute(f"SELECT DISTINCT c.* FROM ({cs._SQL}) c JOIN customer_contacts k ON k.customer_id = c.id WHERE k.card_id IN ({_marks(card_ids)})",
                              card_ids).fetchall()
    return [r["id"] for r in rows if reach.sees(r)]


def _same(reach: Door, plan: Plan, skip: Iterable[str], door: str) -> list[dict[str, Any]]:
    """Everybody who may be the customer that was typed, the surest first. Compared is only what this caller may read of him. For whoever has
    no part in the bills that is the name, the telephone, the mail and the number of a business, whether or not he has bills: the question
    does not tell the two apart."""
    conn, no, found = reach.conn, set(skip), []
    tied = set(_customers_of(reach, plan.cards)) if plan.cards else set()
    holders = {h["customer_id"] for h in plan.holders if not any(p["together"] for p in plan.places)}
    phone = cs.phone_digits(plan.typed.get("phone") or "")
    by_contact = {r["customer_id"] for r in conn.execute(
        "SELECT k.customer_id, f.building_id FROM customer_contacts k JOIN tenant_cards t ON t.id = k.card_id JOIN tenant_units u ON u.id = t.unit_id "
        "JOIN floors f ON f.id = u.floor_id WHERE t.phone = ? AND t.removed_at IS NULL", (phone,)).fetchall()
        if reach.building(r["building_id"]) and reach.viewer.sees_phones(r["building_id"])} if phone else set()

    def add(ids: dict[str, str | None], row: Mapping[str, Any], shown: Mapping[str, Any], more: list[str], can_link: bool,
            places: Callable[[], list[dict[str, Any]]] = list) -> None:
        reasons = sorted({*_reasons(plan.typed, {"name": row["name"], **shown}), *more}, key=lambda r: -STRENGTH[r])
        if reasons and not no & set(ids.values()):
            billing = reach.bills_view and "customer_number" in row.keys()
            found.append({"id": None, "energy_customer_id": None, "card_id": None, **ids, "name": row["name"],
                          "customer_number": row["customer_number"] if billing else None, "reasons": reasons, "sure": cs.is_sure(reasons), "can_link": can_link,
                          "places": places(), **({k: shown[k] for k in ("phone", "email", "tax_id") if k in shown} if reach.bills_contact else {})})

    for c in conn.execute(f"{cs._SQL} ORDER BY c.rowid").fetchall():
        if not _in_lists(reach, c):
            continue
        shown = {**cs.details(reach, c), **({"tax_id": c["tax_id"]} if c["kind"] == "company" else {})}
        more = ["phone"] * (c["id"] in by_contact) + ["person"] * (c["id"] in tied) + ["unit"] * (door != RESIDENTS and holders == {c["id"]})
        add({"id": c["id"], "energy_customer_id": c["energy_customer_id"] if reach.bills_view else None}, c, shown, more,
            True, partial(_held_now, reach, c["id"]))
        # `can_link`, rule 1.1 (CUSTOMER-REVIEW-2790): who is still shown after his number was removed is chosen also at the door of the bills, and
        # has the number he had, so his old bills stay his. Before the rule he could be chosen only at the door of the residents
    if reach.bills_view:
        for e in conn.execute("SELECT * FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM customers c "
                              "WHERE c.energy_customer_id = e.id) ORDER BY e.customer_number").fetchall():
            add({"energy_customer_id": e["id"]}, e, cs.billing_details(reach, e), [], reach.bills_edit)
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
            add({"card_id": r["id"]}, r, {}, fits, reach.manages(r["building_id"]), partial(add_names, conn, [home]))
    return sorted(found, key=lambda s: -sum(STRENGTH[r] for r in s["reasons"]))


def offers(reach: Door, settings: Any, places: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """For each medium this caller may open accounts of: the one account over the meters of the place."""
    found, since = {}, {}
    for h in places:
        for m in doors.placed_meters(reach.conn, unit_id=h["unit_id"], floor_id=h["floor_id"]):
            found[m.id], since[m.id] = m, h["starts_on"]
    out = []
    for medium in (ELECTRICITY, WATER):
        meters = [m for m in found.values() if m.medium == medium]
        if not meters or not reach.opens[medium]:
            continue
        read = _last_readings(reach.conn, settings, medium, [m.id for m in meters])
        by_unit = any(m.unit_id is not None and m.status != "paused" for m in meters)
        alone = sum(m.unit_id is None for m in meters) == 1 and not by_unit
        take, left_out = [], []
        for m in meters:
            value, at = read.get(m.id, (None, None))
            row = {"id": m.id, "name": m.name, "unit_id": m.unit_id, "value": value, "read_at": at}
            counted = _accounts_counting(reach.conn, medium, m.id, since[m.id])
            why = "charged" if counted else "paused" if m.status == "paused" else "shared" if m.unit_id is None and not alone else None
            if why:
                left_out.append({**row, "why": why, "account": counted[0] if counted else None})
            else:
                take.append(row)
        tariffs, tariff_id = _tariffs(reach.conn, medium)
        out.append({"medium": medium, "meters": take, "left_out": left_out, "tariffs": tariffs, "tariff_id": tariff_id,
                    "by_hand": doors._over_already(places[0]["starts_on"], cs._today(reach.conn)) if take else None})
        # `by_hand`, rule 1.6 (CUSTOMER-REVIEW-2790): the form says which days are over already, because the automatic run makes no bill for them.
        # A new field; the others are as they were
    return out


# ---------------------------------------------------------------- services/energy_billing.py, services/water_billing.py

def _formula_api(provider: Any, ast: dict[str, Any]) -> dict[str, Any]:
    ids = fx.meter_ids(ast)
    names = eb.meter_names(provider, ids)
    return {"ast": ast, "text": fx.to_text(ast, names), "sentence_he": fx.sentence_he(ast, names), "meter_ids": ids}


def _energy_account(conn: sqlite3.Connection, provider: Any, row: sqlite3.Row, money: bool, today: dt.date | None = None) -> dict[str, Any]:
    cust = conn.execute("SELECT id, customer_number, name FROM energy_customers WHERE id = ?", (row["customer_id"],)).fetchone()
    tar = conn.execute("SELECT id, name, kind FROM energy_tariffs WHERE id = ?", (row["tariff_id"],)).fetchone()
    tariff: dict[str, Any] = {"id": row["tariff_id"], "name": tar["name"] if tar else "", "kind": tar["kind"] if tar else "fixed"}
    today = today or per.local_date(eb.now_utc(), row["timezone"])
    if money:
        cur = px.in_force([px.PriceVersion(r["id"], eb._date(r["effective_from"]), Decimal(r["price"]), r["price_mode"], bool(r["definition_json"]))
                           for r in conn.execute("SELECT * FROM energy_tariff_versions WHERE tariff_id = ?", (row["tariff_id"],)).fetchall()], today)
        tariff.update({"price": str(cur.price) if cur and not cur.definition else None, "price_mode": cur.mode if cur else None})
    c = eb.cycle_of(row)
    nxt = per.period_containing(c, max(today, c.first_start))
    last = conn.execute("SELECT * FROM energy_bills WHERE account_id = ? ORDER BY period_end DESC, revision DESC, created_at DESC LIMIT 1", (row["id"],)).fetchone()
    return {
        "id": row["id"], "name": row["name"],
        "customer": {"id": cust["id"], "customer_number": cust["customer_number"], "name": cust["name"]} if cust else None,
        "formula": _formula_api(provider, json.loads(row["formula_json"])),
        "tariff": tariff,
        "period_months": row["period_months"], "period_anchor_day": row["period_anchor_day"], "period_anchor_month": row["period_anchor_month"],
        "first_period_start": row["first_period_start"], "timezone": row["timezone"], "auto_mode": row["auto_mode"], "status": row["status"],
        "revision": row["revision"], "created_at": row["created_at"], "updated_at": row["updated_at"],
        "next_period": nxt.as_api() if nxt else None,
        "last_bill": eb.bill_summary(conn, last, money) if last else None,
    }


def _is_stale(conn: sqlite3.Connection, provider: Any, meter_id: str) -> bool:
    c = provider.store.cursor_info([meter_id]).get(meter_id)
    last = wb._dt(c.seen_ts) if c else None
    return last is None or last < wb.now_utc() - wb.stale_after(conn)


def _water_account(conn: sqlite3.Connection, provider: Any, row: sqlite3.Row, money: bool, today: dt.date | None = None) -> dict[str, Any]:
    cust = conn.execute("SELECT id, customer_number, name, address FROM energy_customers WHERE id = ?", (row["customer_id"],)).fetchone()
    tar = conn.execute("SELECT id, name FROM water_tariffs WHERE id = ?", (row["tariff_id"],)).fetchone()
    tariff: dict[str, Any] = {"id": row["tariff_id"], "name": tar["name"] if tar else ""}
    today = today or per.local_date(wb.now_utc(), row["timezone"])
    if money:
        cur = wb._in_force(wb.price_versions(conn, row["tariff_id"]), today)
        vat = px.in_force(wb.vat_rates(conn), today)
        tariff.update({"water_price": str(cur.water) if cur else None, "sewage_price": str(cur.sewage) if cur else None, "price_mode": cur.mode if cur else None,
                       "vat_rate_percent": px.pct_str(vat.rate) if vat else None,
                       "price_inc_vat": wb._inc_vat(cur.water, cur.sewage, cur.mode, vat.rate if vat else None) if cur else None})
    c = eb.cycle_of(row)
    nxt = per.period_containing(c, max(today, c.first_start))
    last = conn.execute("SELECT * FROM water_bills WHERE account_id = ? ORDER BY period_end DESC, revision DESC, created_at DESC LIMIT 1", (row["id"],)).fetchone()
    names = eb.meter_names(provider)
    stale_ids = [m for m in fx.meter_ids(json.loads(row["formula_json"])) if _is_stale(conn, provider, m)]
    return {
        "id": row["id"], "name": row["name"],
        "customer": {"id": cust["id"], "customer_number": cust["customer_number"], "name": cust["name"], "address": cust["address"]} if cust else None,
        "formula": _formula_api(provider, json.loads(row["formula_json"])),
        "tariff": tariff,
        "period_months": row["period_months"], "period_anchor_day": row["period_anchor_day"], "period_anchor_month": row["period_anchor_month"],
        "first_period_start": row["first_period_start"], "timezone": row["timezone"], "auto_mode": row["auto_mode"], "status": row["status"],
        "revision": row["revision"], "created_at": row["created_at"], "updated_at": row["updated_at"],
        "next_period": nxt.as_api() if nxt else None,
        "last_bill": wb.bill_summary(conn, last, money) if last else None,
        "stale_meters": [{"meter_id": m, "name": names.get(m, m)} for m in stale_ids],
    }


def _energy_accounts(conn: sqlite3.Connection, provider: Any, rows: Iterable[sqlite3.Row], money: bool) -> list[dict[str, Any]]:
    return [_energy_account(conn, provider, r, money) for r in rows]


def _water_accounts(conn: sqlite3.Connection, provider: Any, rows: Iterable[sqlite3.Row], money: bool) -> list[dict[str, Any]]:
    return [_water_account(conn, provider, r, money) for r in rows]


# ---------------------------------------------------------------- routers/water.py, services/energy_provider.py

def _consumption(conn: sqlite3.Connection, store: Any, tz: Any, meter_id: str, a: int, b: int, floor: int | None) -> dict[str, Any]:
    try:
        return store.consumption(meter_id, a, b, tz=tz, interval_floor=floor)
    except ValueError:
        raise _err(422, "period_invalid", "מחוץ לתקופת נתוני הרבע שעה אפשר לשאול רק מחצות לחצות.",
                   "Outside the quarter-hour retention only midnight-to-midnight ranges can be asked.", fields=["from", "to"]) from None


def _consumption_rows(request: Any, conn: sqlite3.Connection, principal: Any, meter_ids: str | None, a: int, b: int) -> list[dict[str, Any]]:
    reach = wm.Reach(conn, principal)
    if meter_ids:
        ids = [m for m in dict.fromkeys(x.strip() for x in meter_ids.split(",")) if m]
        if not ids or len(ids) > 200:
            raise _err(422, "validation", "רשימת המונים אינה תקינה (עד 200).", "The meter list is invalid (up to 200).", fields=["meter_ids"])
        rows = [reach.require(conn, m) for m in ids]
    else:
        rows = [r for r in wm.list_rows(conn) if reach.sees(r)]
    store = wm.store_for(water.settings_of(request))
    tz = wm.tz_of(conn)
    floor = wm.interval_floor(conn, int(time.time()))
    pa, pb = previous_range(a, b, tz)
    places = water.mp.Reader(conn, principal)  # METERS-RATIO-2790 added the place of a meter to the answer
    out = []
    for r in rows:
        c = _consumption(conn, store, tz, r["id"], a, b, floor)
        try:
            prev = store.consumption(r["id"], pa, pb, tz=tz, interval_floor=floor)["wh"]
        except ValueError:
            prev = None
        out.append({"meter_id": r["id"], "display_name": r["display_name"], "kind": r["kind"], "area_name": r["area_name"], "floor_name": r["floor_name"],
                    **water._placed(places, r), "ml": c["wh"], "litres": wm.litres(c["wh"]), "value": wm.display(c["wh"]), "coverage": coverage_of(c["covered_s"], c["total_s"], c["wh"]),
                    "source": c["source"], "previous_litres": wm.litres(prev)})
    return out


def _used(store: Any, tz: Any, rows: list[Any], now: int) -> dict[str, tuple[int | None, int | None]]:
    """As `_meter_out` asked for each meter."""
    return {r["id"]: (store.consumption(r["id"], wm.day_start(now, tz), now, tz=tz, interval_floor=None)["wh"],
                      store.consumption(r["id"], wm.month_start(now, tz), now, tz=tz, interval_floor=None)["wh"]) for r in rows if r["status"] != "retired"}


def _daily(self: Any, ext_id: str, start: dt.date, end: dt.date) -> dict[dt.date, tuple[int, int, int]]:
    """{local date: (wh, covered_s, day_s)} for start <= date < end (only dates with a row)."""
    with self.db.connection(mode="read", label="energy.daily") as conn:
        mid = self._mid(conn, ext_id, create=False)
        if mid is None:
            return {}
        rows = conn.execute("SELECT date, wh, covered_s, day_s FROM daily WHERE meter_id = ? AND date >= ? AND date < ? ORDER BY date",
                            (mid, start.isoformat(), end.isoformat())).fetchall()
    return {dt.date.fromisoformat(r["date"]): (r["wh"], r["covered_s"], r["day_s"]) for r in rows}


def _events(self: Any, ext_id: str, start: int, end: int) -> list[tuple[int, int, int]]:
    """Raw rows inside [start, end) that carry an event flag: [(ts, value_wh, flags)]."""
    with self.db.connection(mode="read", label="energy.events") as conn:
        mid = self._mid(conn, ext_id, create=False)
        if mid is None:
            return []
        rows = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts < ? AND (flags & ?) != 0 ORDER BY ts",
                            (mid, start, end, EVENT_FLAGS)).fetchall()
    return [(r[0], r[1], r[2]) for r in rows]


def _daily_many(store: Any, ids: Iterable[str], start: Any, end: Any) -> dict[str, Any]:
    return {m: store.daily(m, start, end) for m in ids}


def _hours(store: Any, ids: Iterable[str], start: int, end: int) -> dict[str, dict[int, int]]:
    """The hours of the total, read as the route read them. Rule 1.7 (CUSTOMER-REVIEW-2790): each meter by itself, because the chart of the electricity
    needs the main meter apart from the units (METER-TOTALS-2790) and there is one such function; the route of the water adds them up. What the
    route answers did not change."""
    out: dict[str, dict[int, int]] = {}
    for m in ids:
        sums = out.setdefault(m, {})
        for bk, ml, cov, _q in store.intervals(m, start, end):
            if cov > 0:
                h = bk // 3600 * 3600
                sums[h] = sums.get(h, 0) + ml
    return out


def _one_consumption(self: EnergyProvider, meter_id: str, start: dt.datetime, end: dt.datetime) -> Consumption:
    a, b = _ts(start), _ts(end)
    if b < a:
        raise ValueError("range_invalid")
    res = self._calibrated(meter_id, a, b, self.interval_floor())
    return Consumption(meter_id, start.astimezone(UTC), end.astimezone(UTC), res["wh"], coverage_of(res["covered_s"], res["total_s"], res["wh"]),
                       int(res["covered_s"]), int(res["total_s"]), res["source"], tuple(self.events(meter_id, start, end)))


def _consumption_many(self: EnergyProvider, meter_ids: Iterable[str], start: Any, end: Any) -> dict[str, Any]:
    return {m: self.consumption(m, start, end) for m in meter_ids}


@contextmanager
def as_it_was() -> Any:
    from smplwise.services.energy_store import EnergyStore

    with pytest.MonkeyPatch.context() as m:
        for name in ("sees", "sees_details", "changes"):
            m.setattr(Reach, name, globals()[name])
        for module, names in ((cs, ("listing", "same_as", "suggestions")), (parts, ("overview",)), (doors, ("_holder_views", "_held_now", "_people", "_customers_of", "_same", "offers")),
                              (water, ("_consumption_rows", "_used"))):
            for name in names:
                m.setattr(module, name, globals()[name], raising=False)  # a name the code of before does not have
        m.setattr(eb, "account_dicts", _energy_accounts, raising=False)
        m.setattr(wb, "account_dicts", _water_accounts, raising=False)
        m.setattr(EnergyStore, "daily_many", _daily_many, raising=False)
        m.setattr(EnergyStore, "hours", _hours, raising=False)
        m.setattr(EnergyStore, "daily", _daily)
        m.setattr(EnergyStore, "events", _events)
        m.setattr(EnergyProvider, "consumption", _one_consumption)
        m.setattr(EnergyProvider, "consumption_many", _consumption_many)
        yield
