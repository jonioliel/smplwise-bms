"""METER-CONTROL-SERVER-2780: the reads of the meter control page (routers/energy_control.py).

Puts together what the other services know - the meters and their places, what they measure now (meter_measurements), who feeds whom
(meter_tree), what was measured (meter_history), the alerts (meter_alerts), the consumption (energy_provider) - and computes three things of
its own: the part each meter has in the building, its load against the meters it feeds, and the load of the building. The rule of every
number here: a value nobody read is None and is in no sum; a sum says how many are missing."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Mapping, Sequence
from typing import Any

from ..errors import ApiError, not_found
from ..rbac import INSTALLATION, Principal, authorize
from . import building_filter
from . import energy_meters as em
from . import energy_settings as es
from . import ha_sync
from . import meter_alerts as ma
from . import meter_history as mh
from . import meter_measurements as mm
from . import meter_tree
from .energy_provider import EnergyProvider
from .energy_store import day_bounds, local_date
from .meter_places import Reader
from .timeutil import parse_utc

COMPARE_MAX = 4
SLOTS_MAX = 7
RANGES = {"hour": 3600, "day": 86400, "week": 7 * 86400, "month": 30 * 86400}
QUARTER_S = mh.QUARTER_S


def _iso(ts: float) -> str:
    return dt.datetime.fromtimestamp(int(ts), dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _kwh(wh: int | None) -> float | None:
    return None if wh is None else round(wh / 1000, 3)


class Scope:
    """The meters one request is about: every meter in use, or those of one building of the site."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, building: str | None) -> None:
        self.rows = em.list_rows(conn)
        self.reader = Reader(conn, principal)
        self.places = {r["id"]: self.reader.out(r["place_floor_id"], r["place_unit_id"]) for r in self.rows}
        self.extra: dict[str, Any] = {}               # `building_filter`, when the answer carries it
        self.buildings: dict[str, list[str]] = {}
        view = building_filter.prepare(conn, building)
        if view is not None:
            items = [{"id": r["id"]} for r in self.rows]
            kept = building_filter.apply(view, items, [view.place(areas=[r["eff_area_id"]], floors=[(self.places[r["id"]] or {}).get("floor_id")]) for r in self.rows], self.extra, "items")
            if self.extra.pop("items", None) is not None:
                self.buildings = {i["id"]: i["buildings"] for i in kept}
                self.rows = [r for r in self.rows if r["id"] in self.buildings]

    @property
    def ids(self) -> list[str]:
        return [r["id"] for r in self.rows]


# ---------------------------------------------------------------- the parts of the building

def role_of(r: sqlite3.Row, tree: meter_tree.Tree) -> str:
    feeds = bool(tree.children.get(r["id"]))
    if feeds or r["is_main"]:
        return "board" if tree.above(r["id"]) else "main"
    return "unit" if r["place_unit_id"] else "shared"


def tops(rows: Sequence[sqlite3.Row], tree: meter_tree.Tree) -> tuple[str | None, list[str]]:
    """The meters whose sum is the load of all of them, and what they are: `main` meters, or simply the `meters` nothing feeds. No meter is
    counted twice: a board is never added to the meter that feeds it."""
    here = {r["id"] for r in rows}
    if tree.configured and any(r["id"] in tree.parent for r in rows):
        top = [r for r in rows if r["id"] in tree.parent and tree.above(r["id"]) not in here]
        source = "main" if all(r["is_main"] or tree.children.get(r["id"]) for r in top) else "meters"
    else:
        mains = [r for r in rows if r["is_main"]]
        top = mains if len(mains) == 1 else [r for r in rows if not r["is_main"]] or mains
        source = "main" if len(mains) == 1 else "meters"
    if source == "meters":
        top = [r for r in top if r["status"] == "active"]
    return (source, [r["id"] for r in top]) if top else (None, [])


def _facts(conn: sqlite3.Connection) -> dict[str, tuple[str | None, int | None]]:
    """{meter: (its model, its address on the gateway)}."""
    out: dict[str, tuple[str | None, int | None]] = {}
    for r in conn.execute("""SELECT m.id, d.model, (SELECT x.state FROM energy_meter_sensors s JOIN ha_entities x ON x.entity_id = s.source_ref AND x.removed_at IS NULL
                                                    WHERE s.meter_id = m.id AND s.role = 'diagnostics') AS address
                             FROM energy_meters m LEFT JOIN ha_entities e ON e.entity_id = m.source_ref LEFT JOIN ha_devices d ON d.device_id = e.device_id
                             WHERE m.status <> 'retired'""").fetchall():
        said = str(r["address"] or "").strip()
        out[r["id"]] = (r["model"] or None, int(said) if said.isascii() and said.isdigit() and len(said) <= 5 else None)
    return out


def _accounts(conn: sqlite3.Connection, names: bool) -> tuple[dict[str, list[dict[str, str]]], dict[str, dict[str, str]]]:
    """The accounts of each meter, and - only with `names` - its customer. A meter in accounts of two customers belongs to neither."""
    accounts: dict[str, list[dict[str, str]]] = {}
    customers: dict[str, dict[str, str]] = {}
    for r in conn.execute("""SELECT am.meter_id, a.id, a.name, c.id AS customer_id, c.name AS customer_name FROM energy_account_meters am
                             JOIN energy_accounts a ON a.id = am.account_id JOIN energy_customers c ON c.id = a.customer_id WHERE a.deleted_at IS NULL ORDER BY a.name, a.id""").fetchall():
        accounts.setdefault(r["meter_id"], []).append({"id": r["id"], "name": r["name"]})
        customers.setdefault(r["meter_id"], {})[r["customer_id"]] = r["customer_name"]
    only = {m: {"id": i, "name": n} for m, of in customers.items() if len(of) == 1 for i, n in of.items()}
    return accounts, only if names else {}


# ---------------------------------------------------------------- the page

def _window(now: float, hours: int) -> tuple[int, int]:
    """The quarter hours up to the one that is running now."""
    end = int(now) // QUARTER_S * QUARTER_S + QUARTER_S
    return end - hours * 3600, end


def _sum_line(line: Mapping[str, Mapping[int, float]], ids: Sequence[str], b: int, *, every: bool) -> float | None:
    """The load of some meters together in one quarter hour (W). `every`: only when each of them was read."""
    got = [line.get(i, {}).get(b) for i in ids]
    known = [v for v in got if v is not None]
    return sum(known) if known and (len(known) == len(got) or not every) else None


def _summary(p: EnergyProvider, store: mh.MeasureStore | None, scope: Scope, tree: meter_tree.Tree, shown: Mapping[str, ma.Shown], values: Mapping[str, Mapping[str, Any]],
             now: float) -> dict[str, Any]:
    source, ids = tops(scope.rows, tree)
    if source == "meters":
        ids = [i for i in ids if ("power", None) in shown[i].has]
    if not ids or not any(("power", None) in s.has for s in shown.values()):
        source, ids = None, []
    out: dict[str, Any] = {"source": source, "meter_ids": ids, "power_kw": None, "power_reason": None, "power_read_at": None, "missing": 0, "yesterday_kw": None, "peak_kw": None,
                           "peak_at": None, "today_kwh": None, "yesterday_kwh": None}
    if source is None:
        return {**out, "power_reason": "no_power"}
    known = [i for i in ids if shown[i].power is not None]
    out["missing"] = len(ids) - len(known)
    if source == "main" and any(("power", None) not in shown[i].has for i in ids):
        out["power_reason"] = "no_power"
    elif not known or (source == "main" and out["missing"]):
        out["power_reason"] = "not_reporting"
    else:
        out["power_kw"] = round(sum(shown[i].value["power", None] for i in known), 3)
        out["power_read_at"] = _iso(min(shown[i].at["power", None] for i in known))
    if store is not None:
        start, end = _window(now, 48)
        line, day = store.quarter_hours(start, end), 86400 // QUARTER_S
        every = source == "main"
        last_day = [(b, w) for b in range(day, 2 * day) if (w := _sum_line(line, ids, b, every=every)) is not None]
        before = _sum_line(line, ids, day - 1, every=every)
        out["yesterday_kw"] = None if before is None else round(before / 1000, 3)
        if last_day:
            b, w = max(last_day, key=lambda x: x[1])
            out.update(peak_kw=round(w / 1000, 3), peak_at=_iso(start + b * QUARTER_S))
    for name, part in (("today_kwh", "today"), ("yesterday_kwh", "yesterday")):
        parts = [values[i][part] for i in ids]
        have = [v for v in parts if v is not None]
        if have and (source == "meters" or len(have) == len(parts)):
            out[name] = _kwh(sum(have))
    return out


def page(conn: sqlite3.Connection, principal: Principal, p: EnergyProvider, store: mh.MeasureStore | None, building: str | None) -> dict[str, Any]:
    now = float(p.now())
    scope = Scope(conn, principal, building)
    limits = ma.Limits.of(es.values(conn))
    tree = meter_tree.load(conn, em_ids(conn))
    states = p.statuses(scope.ids)
    items = mm.of_meters(conn, scope.rows, scope.reader, states={i: s.state for i, s in states.items()}, stale_s=60 * limits.silent_after, now=now)
    shown = {i["meter_id"]: ma.Shown(i, now) for i in items}
    beyond = _below_elsewhere(conn, scope, tree, limits, now)
    names = any(authorize(conn, principal, perm, INSTALLATION).allowed for perm in (es.BILLS, es.MANAGE))
    accounts, customers = _accounts(conn, names)
    facts, connected = _facts(conn), ha_sync.connected()
    today = local_date(int(now), p.tz)
    t0, y0 = day_bounds(today, p.tz)[0], day_bounds(today - dt.timedelta(days=1), p.tz)[0]
    used = {i: {"today": p.consumption_live(i, t0, int(now)), "yesterday": p.consumption_live(i, y0, y0 + int(now) - t0)} for i in scope.ids}
    alerts = ma.open_alerts(conn, set(scope.ids))
    kinds: dict[str, set[str]] = {}
    for a in alerts:
        kinds.setdefault(a["meter_id"], set()).add(a["kind"])
    meters = []
    for r in scope.rows:
        mid, below = r["id"], tree.children.get(r["id"], [])
        meters.append({"meter_id": mid, "name": r["display_name"], "role": role_of(r, tree), "parent_id": tree.above(mid), "placed": mid in tree.parent, "feeds": len(below),
                       "model": facts[mid][0], "address": facts[mid][1], "customer": customers.get(mid), "accounts": accounts.get(mid, []),
                       "yesterday_kwh": _kwh(used[mid]["yesterday"]),
                       "gap": ma.gap_of(shown[mid].power, [(shown.get(c) or beyond[c]).power for c in below]) if below else None,
                       "alerts": [k for k in ma.KINDS if k in kinds.get(mid, ())], **({"buildings": scope.buildings[mid]} if mid in scope.buildings else {})})
    more = any(s.has - {("energy_import", None), ("energy_export", None)} for s in shown.values())
    reason = "no_meters" if not scope.rows else "disconnected" if not connected else None if more else "no_measurements"
    state = [states[i].state for i in scope.ids]
    return {"now": _iso(now), "connected": connected, "reason": reason,
            "tree": {"configured": tree.configured, "revision": tree.revision, "not_placed": sum(1 for i in scope.ids if i not in tree.parent)},
            "limits": limits.out(), "customers_visible": names,
            "summary": {**_summary(p, store, scope, tree, shown, used, now),
                        "meters": {"total": len(state), "reporting": state.count("reporting"), "not_reporting": state.count("not_reporting"), "paused": state.count("paused")},
                        "alerts": ma.counts(alerts)},
            "meters": meters, "alerts": alerts, **scope.extra}


def em_ids(conn: sqlite3.Connection) -> list[str]:
    """Every meter in use: the tree is of the whole site, also when the page shows one building."""
    return [r[0] for r in conn.execute("SELECT id FROM energy_meters WHERE status <> 'retired'").fetchall()]


def _below_elsewhere(conn: sqlite3.Connection, scope: Scope, tree: meter_tree.Tree, limits: ma.Limits, now: float) -> dict[str, ma.Shown]:
    """What the meters of another building show that are fed by a meter of this one: they belong to its sum."""
    here = set(scope.ids)
    away = {c for i in here for c in tree.children.get(i, []) if c not in here}
    if not away:
        return {}
    rows = [r for r in em.list_rows(conn) if r["id"] in away]
    return {i["meter_id"]: ma.Shown(i, now) for i in mm.of_meters(conn, rows, scope.reader, states=dict.fromkeys(away, ""), stale_s=60 * limits.silent_after, now=now)}


def lines(conn: sqlite3.Connection, principal: Principal, store: mh.MeasureStore | None, building: str | None, hours: int, now: float) -> dict[str, Any]:
    """The load of every meter by quarter hour; a meter nothing was ever read of in these hours has no line."""
    scope = Scope(conn, principal, building)
    start, end = _window(now, hours)
    got = store.quarter_hours(start, end) if store is not None else {}
    many = (end - start) // QUARTER_S
    items = [{"meter_id": i, "values": [None if (w := got[i].get(b)) is None else round(w / 1000, 3) for b in range(many)]} for i in scope.ids if i in got]
    return {"start": start, "step_seconds": QUARTER_S, "unit": "kW", "reason": "no_meters" if not scope.rows else None if items else "no_history", "items": items, **scope.extra}


def _bad(field: str, message: str, message_en: str) -> ApiError:
    return ApiError(422, "validation", message, details={"fields": [field], "message_en": message_en})


def _instant(field: str, text: str) -> int:
    try:
        return int(parse_utc(text).timestamp())
    except (ValueError, OverflowError):
        raise _bad(field, "זמן לא תקין.", "The time is not valid.") from None


def history(conn: sqlite3.Connection, store: mh.MeasureStore | None, tz: Any, *, meter_ids: str, key: str, slots: str | None, span: str, frm: str | None, to: str | None,
            now: float) -> dict[str, Any]:
    ids = list(dict.fromkeys(i.strip() for i in meter_ids.split(",") if i.strip()))
    if not 0 < len(ids) <= COMPARE_MAX:
        raise _bad("meter_ids", "אפשר להשוות עד ארבעה מונים.", "Up to four meters can be compared.")
    rows = {r["id"]: r for r in em.list_rows(conn)}
    if any(i not in rows for i in ids):
        raise not_found("המונה לא נמצא.")
    chosen: list[str | None] = list(dict.fromkeys(s.strip() for s in slots.split(",") if s.strip())) if slots else [None]
    if not chosen or len(chosen) > SLOTS_MAX or any((key, s) not in mh.COLUMNS for s in chosen):
        raise _bad("slots", "הפאזה שנבחרה לא קיימת.", "The chosen phase does not exist.")
    if (frm is None) != (to is None):
        raise _bad("from" if frm is None else "to", "יש לבחור התחלה וסוף.", "Choose a beginning and an end.")
    if frm is not None and to is not None:
        start, end = _instant("from", frm), min(_instant("to", to), int(now) + 1)
        if not 0 < end - start <= mh.MAX_SPAN_S:
            raise _bad("from", "טווח הזמן לא תקין.", "The time range is not valid.")
    else:
        end = int(now) + 1
        start = end - RANGES[span]
    vals = es.values(conn)
    items = mm.of_meters(conn, [rows[i] for i in ids], mh.NoPlaces(), states=dict.fromkeys(ids, ""), stale_s=60 * int(vals["energy.stale_after_minutes"]), now=now)
    measured = {(i["meter_id"], s) for i in items for k, s in ma.Shown(i, now).has if k == key}
    if store is None:
        return {"key": key, "unit": mh.UNITS[key], "start": start, "end": end, "step_seconds": mh.step_of(start, end, 0), "kept_from": None,
                "items": [mh.nothing(i, s, (i, s) in measured) for i in ids for s in chosen]}
    return mh.lines(store, ids, key, chosen, start, end, detail_from=int(now - vals["energy.measure_detail_days"] * 86400), tz=tz, measured=measured)


def alerts(conn: sqlite3.Connection, principal: Principal, building: str | None, *, state: str, kind: str | None, meter_id: str | None, limit: int, before: str | None) -> dict[str, Any]:
    scope = Scope(conn, principal, building)
    only = set(scope.ids) if scope.extra else None
    if meter_id is not None:
        only = {meter_id} if only is None or meter_id in only else set()
    return {**ma.page(conn, state=state, kind=kind, only=only, limit=limit, before=before), **scope.extra}
