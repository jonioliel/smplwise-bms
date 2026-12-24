"""CUSTOMER-CARD-2780: what other modules keep about a customer - his bills, his consumption, the building's charges and the inquiries -
read for his card, for the customers list and beside his unit. Nothing is written or worked out a second time here:

* a bill is a row of the bills screens (electricity, and water while its module is on); a draft and a cancelled bill are left out, as they
  owe nothing. It is late only by the due date stored on it.
* the consumption is the one printed on his last bill, never a sum of meters made here.
* a meter has the days it counted for him: it goes on counting for the next customer, and that is not his (CUSTOMER-TURNOVER-2780).
* a charge of the building and an inquiry belong to whoever held the unit on their day. When the start of a stay is unknown, its day is the
  day it was written down: a new tenant never gets what belongs to the one before him.
* a part is None when its module is off or this caller may not open the screen it comes from. The customer himself: `customers.Reach`."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Iterable, Mapping
from decimal import Decimal
from typing import Any

from ..errors import not_found
from . import account_span, water_settings
from . import customers as svc
from . import energy_billing as eb
from . import water_billing as wb
from .customers import Reach
from .energy_billing_provider import get_provider
from .natural_name import name_key
from .tenants import gate_payments, inquiries, payments, residents
from .tenants.gate_unit_names import add_names

UTILITIES = {"power": ("energy", "kwh"), "water": ("water", "m3")}
BILLS_SHOWN = 60


def _open(reach: Reach, permission: str) -> list[str]:
    """The utilities whose screens this caller may open with `<module>.<permission>`: the bills, or (`view`) the meters and the consumption."""
    holds = reach.reads_use if permission == "view" else lambda module: reach.holds(f"{module}.{permission}")
    return [u for u, (module, _) in UTILITIES.items() if holds(module) and (u != "water" or water_settings.enabled(reach.conn))]


def _last_day(period_end: str) -> str:
    """A bill stores the day after its period."""
    return (dt.date.fromisoformat(period_end) - dt.timedelta(days=1)).isoformat()


def _state(b: Mapping[str, Any], today: str) -> str:
    return "paid" if b["state"] == "paid" else "late" if b["due_date"] and b["due_date"] < today else "open"


# ---------------------------------------------------------------- bills and consumption

def _owed(rows: Iterable[Mapping[str, Any]], today: str) -> dict[str, Any]:
    states = [(_state(b, today), Decimal(b["total"] or "0")) for b in rows]
    waiting = [x for s, x in states if s != "paid"]
    return {"to_pay": str(sum(waiting, Decimal("0.00"))), "open": len(waiting), "late": sum(s == "late" for s, _ in states)}


def owed(reach: Reach, today: str, customer: str | None = None) -> dict[str, dict[str, Any]] | None:
    """What waits for payment, by billing customer (one of them, or all)."""
    utilities = _open(reach, "bills")
    if not utilities:
        return None
    rows: dict[str, list[sqlite3.Row]] = {}
    for u in utilities:
        for b in reach.conn.execute(f"SELECT customer_id, state, total, due_date FROM {UTILITIES[u][0]}_bills WHERE state IN ('issued', 'sent') AND (? IS NULL OR customer_id = ?)",
                                    (customer, customer)).fetchall():
            rows.setdefault(b["customer_id"], []).append(b)
    return {eid: _owed(found, today) for eid, found in rows.items()}


def _bills(reach: Reach, eid: str | None, today: str) -> dict[str, Any] | None:
    utilities = _open(reach, "bills")
    if not utilities:
        return None
    items = [{"id": b["id"], "utility": u, "account_id": b["account_id"], "number": b["number"] or "", "starts_on": b["period_start"],
              "ends_on": _last_day(b["period_end"]), "due_date": b["due_date"], "total": b["total"] or "0", "state": _state(b, today)}
             for u in utilities if eid
             for b in reach.conn.execute(f"SELECT * FROM {UTILITIES[u][0]}_bills WHERE customer_id = ? AND state IN ('issued', 'sent', 'paid') "
                                         "ORDER BY state = 'paid', period_end DESC, revision DESC LIMIT ?", (eid, BILLS_SHOWN)).fetchall()]
    items.sort(key=lambda b: b["ends_on"], reverse=True)
    items.sort(key=lambda b: b["state"] == "paid")
    return {**((owed(reach, today, eid) or {}).get(eid or "") or _owed([], today)), "items": items}


def _use(reach: Reach, eid: str | None) -> dict[str, dict[str, str] | None]:
    out: dict[str, dict[str, str] | None] = dict.fromkeys(UTILITIES)
    for u in _open(reach, "view") if eid else []:
        module, amount = UTILITIES[u]
        b = reach.conn.execute(f"SELECT period_end, {amount} AS amount FROM {module}_bills WHERE customer_id = ? AND state IN ('issued', 'sent', 'paid') AND {amount} IS NOT NULL "
                               "ORDER BY period_end DESC, revision DESC LIMIT 1", (eid,)).fetchone()
        if b is not None:
            out[u] = {"ends_on": _last_day(b["period_end"]), "amount": b["amount"]}
    return out


_METERS = ("SELECT m.id, m.display_name, a.id AS account_id, a.customer_id, a.status, a.first_period_start, EXISTS (SELECT 1 FROM {0}_account_meters k JOIN {0}_accounts o "
           "ON o.id = k.account_id WHERE k.meter_id = m.id AND o.customer_id != a.customer_id AND o.deleted_at IS NULL AND o.status = 'active') AS taken "
           "FROM {0}_accounts a JOIN {0}_account_meters l ON l.account_id = a.id JOIN {0}_meters m ON m.id = l.meter_id "
           "WHERE a.customer_id = ? AND a.deleted_at IS NULL AND m.status != 'retired'")


def _meters(reach: Reach, eid: str | None, held: list[dict[str, Any]], today: str) -> list[dict[str, Any]]:
    """The meters of his accounts with the days each one counted for him; a meter of two accounts in the same days is one line."""
    out: list[dict[str, Any]] = []
    for u in _open(reach, "view") if eid else []:
        module = UTILITIES[u][0]
        rows = [(m, *_days_of(m, account_span.own(reach.conn, module, {**dict(m), "id": m["account_id"]}), held, today))
                for m in reach.conn.execute(_METERS.format(module), (eid,)).fetchall()]
        for m, first, last in sorted(rows, key=lambda r: (name_key(r[0]["display_name"]), r[0]["id"], r[1])):
            before = out[-1] if out and (out[-1]["utility"], out[-1]["id"]) == (u, m["id"]) else None
            if before and (before["ends_on"] is None or first <= before["ends_on"]):
                before["ends_on"] = None if None in (before["ends_on"], last) else max(before["ends_on"], last)
            else:
                out.append({"id": m["id"], "utility": u, "name": m["display_name"], "starts_on": first, "ends_on": last})
    return out


def _days_of(account: Mapping[str, Any], span: account_span.Span, held: list[dict[str, Any]], today: str) -> tuple[str, str | None]:
    """After a turnover the account knows its days. Without one it begins with the day he entered (account_span.own), and it ends with his
    last stay once he holds nothing, if the account rests or the meter is on an open account of somebody else. (Which place a meter is in is
    not known here, so whoever still holds a place keeps his meters.)"""
    first = span.first.isoformat() if span.first else account["first_period_start"]
    if span.last:
        return first, span.last.isoformat()
    gone = held and all(h["ends_on"] and h["ends_on"] < today for h in held)
    left = max(h["ends_on"] for h in held) if gone else None
    return first, left if left and left >= first and (account["status"] != "active" or account["taken"]) else None


# ---------------------------------------------------------------- whoever held the unit on that day

def _stay(h: Mapping[str, Any]) -> tuple[Any, ...]:
    """The arguments of `_IN_STAY`: the place, then the first and the last day."""
    return (h["unit_id"], h["floor_id"], h["starts_on"] or h["created_at"][:10], h["ends_on"], h["ends_on"])


_IN_STAY = "(u.id = ? OR u.floor_id = ?) AND {day} >= ? AND (? IS NULL OR {day} <= ?)"


def _dues(reach: Reach, held: list[dict[str, Any]], today: str) -> list[dict[str, Any]] | None:
    """The building's charges of the units he held on their due date; a closed demand waits for nobody."""
    conn, viewer = reach.conn, reach.viewer
    mine = [h for h in held if reach.tenants and h["building_id"] and gate_payments.payments_on(conn, h["building_id"], viewer.doc) and viewer.sees_payments(h["building_id"])]
    if not mine:
        return None
    found = {r["id"]: r for h in mine for r in conn.execute(
        "SELECT cu.*, c.title, c.amount_minor, c.currency, c.building_id, u.label FROM tenant_charge_units cu JOIN tenant_charges c ON c.id = cu.charge_id "
        f"JOIN tenant_units u ON u.id = cu.unit_id WHERE {_IN_STAY.format(day='cu.due_date')} AND (c.state = 'open' OR cu.state = 'paid')", _stay(h)).fetchall()}
    return [{"id": r["id"], "charge_id": r["charge_id"], "title": r["title"], "unit_id": r["unit_id"], "label": r["label"], "unit_name": r["unit_name"], "due_date": r["due_date"],
             "amount_minor": payments.row_amount(r, r["amount_minor"]), "currency": r["currency"], "state": gate_payments.shown_state(r["state"], r["due_date"], today)}
            for r in add_names(conn, [dict(r) for r in sorted(found.values(), key=lambda r: (r["due_date"], r["id"]), reverse=True)])]


def _inquiries(reach: Reach, held: list[dict[str, Any]], people: list[dict[str, Any]]) -> list[dict[str, Any]] | None:
    """What his people wrote, and what was written from a unit while he held it - of what this caller reads in the inbox."""
    buildings = {x["building_id"] for x in (*held, *people) if x["building_id"]}
    if not reach.tenants or not any(reach.viewer.holds(p, b) for b in buildings for p in inquiries.PERMISSION_OF.values()):
        return None
    cards = [p["card_id"] for p in people]
    where = [f"i.card_id IN ({', '.join('?' * len(cards))})"] if cards else []
    where += [f"({_IN_STAY.format(day='substr(i.created_at, 1, 10)')})" for _ in held]
    return [{"id": r["id"], "subject": r["subject"], "state": r["state"], "open": r["state"] != "closed", "created_at": r["created_at"]}
            for r in inquiries.matching(reach.viewer, " OR ".join(where), [*cards, *(x for h in held for x in _stay(h))])]


def _people(reach: Reach, people: list[dict[str, Any]]) -> list[dict[str, str]]:
    """How each of his people is reached, in the words of the residents screen (`app` / `wa` / `none`)."""
    seen = [p for p in people if reach.building(p["building_id"])]
    devices = residents.device_counts(reach.conn, [p["card_id"] for p in seen])
    cards = {p["card_id"]: dict(reach.conn.execute("SELECT phone, wa_consent, removed_at FROM tenant_cards WHERE id = ?", (p["card_id"],)).fetchone()) for p in seen}
    return [{"card_id": p["card_id"], "channel": residents.channel_for(cards[p["card_id"]], devices.get(p["card_id"], 0), reach.viewer.holds(residents.MANAGE, p["building_id"]))}
            for p in seen]


# ---------------------------------------------------------------- the three reads

def parts(reach: Reach, customer_id: str) -> dict[str, Any]:
    c, today = reach.customer(customer_id), svc._today(reach.conn)
    held, people, eid = svc.holdings(reach.conn, customer_id), svc.contacts(reach.conn, customer_id), c["energy_customer_id"]
    here = {x["building_id"] for x in (*held, *people) if x["building_id"]}
    return {"can": {"details": reach.may_edit_details(c), "places": reach.bills_edit or any(reach.tenants and reach.keeps(b) for b in here)},
            "people": _people(reach, people), "bills": _bills(reach, eid, today), "bills_lost": reach.bills_view and eid is None and c["bills_lost_at"] is not None, "use": _use(reach, eid), "meters": _meters(reach, eid, held, today), "dues": _dues(reach, held, today),
            "inquiries": _inquiries(reach, held, people)}


def unit(reach: Reach, unit_id: str) -> dict[str, Any]:
    """The customer of a unit today, in short, and who held it before him. Of his meters only those that count for him today."""
    conn, today = reach.conn, svc._today(reach.conn)
    u = conn.execute("SELECT u.floor_id, f.building_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
                     "WHERE u.id = ? AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL", (unit_id,)).fetchone()
    if u is None or not reach.building(u["building_id"]):
        raise not_found(svc.msg("not_found"))
    stays = [dict(r) for r in conn.execute(f"{svc._HOLDING_SQL} WHERE h.unit_id = ? OR h.floor_id = ? ORDER BY h.ends_on DESC, h.rowid", (unit_id, u["floor_id"])).fetchall()]
    add_names(conn, stays)
    now = [h for h in stays if svc.running(h, today)]
    before = next((h for h in stays if h["ends_on"] and h["ends_on"] <= today and h not in now), None)
    c = reach.customer(now[0]["customer_id"]) if now else None
    eid = c["energy_customer_id"] if c else None
    bills = _bills(reach, eid, today) if c else None
    meters = [m for m in _meters(reach, eid, svc.holdings(conn, c["id"]), today) if m["ends_on"] is None or m["ends_on"] >= today] if c else []
    sharing = [reach.customer(i) for i in dict.fromkeys(h["customer_id"] for h in now[1:]) if i != now[0]["customer_id"]]
    return {"customer": svc._head(reach, c) if c else None, "holding": svc._holding_view(conn, now[0], today) if now else None, "others": len(sharing),
            "also": [svc._head(reach, x) for x in sharing],
            "bills": {k: bills[k] for k in ("to_pay", "open", "late")} if bills else None, "use": _use(reach, eid), "meters": meters,
            "before": {"id": before["customer_id"], "name": reach.customer(before["customer_id"])["name"], "starts_on": before["starts_on"], "ends_on": before["ends_on"]} if before else None}


def overview(reach: Reach) -> list[dict[str, Any]]:
    """Every customer this caller may see with his places of today and what he owes; from the bills' side also a billing customer nobody
    matched yet (`id` None)."""
    conn, today = reach.conn, svc._today(reach.conn)
    debts, places = owed(reach, today), {}
    for h in add_names(conn, [dict(r) for r in conn.execute(f"{svc._HOLDING_SQL} ORDER BY h.rowid").fetchall()]):
        v = svc._holding_view(reach.conn, h, today)
        if v["running"] and (reach.bills_edit or reach.building(h["building_id"])):
            places.setdefault(h["customer_id"], []).append({k: v[k] for k in ("unit_id", "floor_id", "label", "kind", "unit_name", "floor_name", "building_name")})
    with reach.every_customer():
        rows = [(c["id"], c["energy_customer_id"], c["kind"], c["name"]) for c in map(dict, conn.execute(f"{svc._SQL} ORDER BY c.rowid").fetchall()) if reach.sees(c) and not reach.gone(c)]
    if reach.bills_view:
        rows += [(None, e["id"], None, e["name"]) for e in conn.execute("SELECT id, name FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS "
                                                                       "(SELECT 1 FROM customers c WHERE c.energy_customer_id = e.id)").fetchall()]
    return [{"id": cid, "energy_customer_id": eid if reach.bills_view else None, "kind": kind, "name": name, "places": places.get(cid, []),
             "bills": None if debts is None else debts.get(eid) or _owed([], today)} for cid, eid, kind, name in sorted(rows, key=lambda r: name_key(r[3]))]


# ---------------------------------------------------------------- the form of an account

def account_choices(reach: Reach, settings: Any, medium: str) -> dict[str, list[dict[str, str]]]:
    """What an account is made of, for whoever keeps the accounts and has neither the prices nor the meters' own screens (CUSTOMER-ROLE-2800):
    the tariffs, and the meters a formula may name, by name. What a tariff costs and where a meter reads from is not here."""
    module = UTILITIES["power" if medium == "electricity" else "water"][0]
    reach.needs(f"{module}.manage")
    if module == "water" and not water_settings.enabled(reach.conn):
        raise not_found(svc.msg("not_found"))
    provider = wb.provider_for(reach.conn, settings) if module == "water" else get_provider(reach.conn, settings)
    tariffs = reach.conn.execute(f"SELECT id, name FROM {module}_tariffs WHERE deleted_at IS NULL ORDER BY name, id").fetchall()
    meters = eb.meter_names(provider, include_retired=False)
    return {"tariffs": [{"id": r["id"], "name": r["name"]} for r in tariffs],
            "meters": [{"id": m, "name": name} for m, name in sorted(meters.items(), key=lambda x: (name_key(x[1]), x[0]))]}
