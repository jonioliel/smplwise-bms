"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md): the bills and the consumption of one customer as a resident may see them.

It computes no money: a bill is read as it was sealed (services/energy_billing.py, services/water_billing.py), consumption is those modules'
own reading of a period, and "paid" is only ever their own mark. The rule of what is seen is one: `Stay` - the billing customer, the places he
held and this person's own days in them - which the caller works out of the session's cards (services/tenants/gate_bills.py), and `_shares`:
which unit a bill is of. A bill nobody can say the unit of is not sent (`hidden` tells the office of it). The office asks the same functions what one
person is shown (services/customer_resident_view.py). Everything else does not exist here
either: `find` answers None for another customer's bill, a draft, a cancelled bill, a bill of days outside the stay and an id nobody has, alike.

"I paid" is an event on the bill (`resident_reported`, `resident_report_declined` in the bill's own log): it changes no state. Neutral on
purpose: no operator identity and no permission is known here, so the residents' gate may import it."""
from __future__ import annotations

import calendar
import copy
import datetime as dt
import json
import sqlite3
import threading
from collections.abc import Callable, Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from ..db import get_setting
from ..errors import conflict, not_found
from ..i18n import register, t
from . import account_span, bill_catch_up, bill_gaps, bill_pdf_model, how_to_pay
from . import bill_ledger as bl
from . import energy_billing as eb
from . import energy_billing_pdf as pdfseam
from . import energy_formula as fx
from . import energy_periods as per
from . import water_billing as wb
from . import water_settings as ws
from .energy_billing_provider import NullReadings, get_provider
from .energy_limits import ScopedLimiter
from .natural_name import by_name, name_key
from .tenants import gate_unit_names as gun
from .tenants import settings_doc as sd

SWITCH = "bills.enabled"
REPORTED, DECLINED = "resident_reported", "resident_report_declined"
PART_PAID, TAKEN_BACK = "payment", "payment_cancelled"  # services/bill_payments.py
MEANS = ("cash", "cheque", "transfer", "app", "other")
OPEN_STATES = ("issued", "sent")
LIST_MAX = 120
USAGE_MONTHS = 13  # this month and the twelve before it
FILES_PER_PERSON, FILES_TOTAL = 10, 60  # a minute; a person is a number, with all its phones
USAGE_PER_PERSON, USAGE_TOTAL = 20, 60
DRAWING_MAX = 2  # files drawn for residents at the same moment, one for each person
NEW_WITHIN_DAYS = 62  # an account that begins this long after the entry is a new resident's (two months: the bill before may be that long)
EVER, FOREVER = "0001-01-01", "9999-12-31"
_SEALED = ",".join("?" * len(eb.ISSUED_STATES))

register("resident_bills", {
    "not_found": ("החשבון הזה לא נמצא.", "The bill was not found."),
    "not_waiting": ("אין בחשבון הזה דיווח תשלום שמחכה לתשובה.", "This bill has no payment report waiting for an answer."),
})


@dataclass(frozen=True)
class Kind:
    name: str  # what the page and the management say
    unit: str
    ledger: bl.BillKind
    period: Callable[..., dict[str, Any]]  # the kind's own reading of one period


KINDS: dict[str, Kind] = {"electricity": Kind("electricity", "kwh", eb.KIND, eb.period_kwh), "water": Kind("water", "m3", wb.KIND, wb.period_m3)}

Days = tuple[str, str]  # local calendar days, both included; a first or a last one that a turnover split has the instant with it (`moment`)
HOUR = "@"


@dataclass(frozen=True)
class Place:
    """A place the customer held at any time: a unit, or a whole floor. `held`: its days, since ever when nobody dated it. `mine`: of them, this
    person's own in each unit of his card there; empty when it is not his, and when what he had there is closed by now."""
    held: tuple[Days, ...]
    mine: Mapping[str, tuple[Days, ...]]
    unit: str | None  # None: a whole floor


@dataclass(frozen=True)
class Stay:
    """One billing customer as one person may see him (gate_bills._stay). `units`: the units of his card that are open to him, the home first."""
    customer_id: str
    places: tuple[Place, ...]
    units: tuple[str, ...]
    card_id: str = ""
    unit_id: str = ""
    building_id: str = ""
    entries: tuple[str, ...] = ()  # the days the customer entered his places

    @property
    def days(self) -> tuple[Days, ...]:
        """His own days here. Nothing of another day is ever told."""
        return merged(d for unit in self.units for d in self.own(unit))

    def own(self, unit: str) -> tuple[Days, ...]:
        return merged(d for place in self.places for d in place.mine.get(unit, ()))


@dataclass(frozen=True)
class Share:
    """What some meters tell of him: the units it is of, the days of which a bill of theirs is his, and the days on which their readings are."""
    units: tuple[str, ...]
    billed: tuple[Days, ...]
    measured: tuple[Days, ...]


@dataclass(frozen=True)
class Where:
    """The units some meters stand in, as the meters' screen says today. `certain`: every one of them has a place. A meter that a whole floor
    shares has a place and no unit."""
    units: frozenset[str]
    certain: bool

    def elsewhere(self, units: Collection[str]) -> bool:
        """They surely stand in another unit than these."""
        return self.certain and not self.units <= set(units)


class FileRefused(Exception):
    """`file_unavailable`: this installation cannot make the file; `file_failed`: it did not work this time; `busy`: too many at once."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


# ---------------------------------------------------------------- the switch

def enabled(conn: sqlite3.Connection) -> bool:
    """Off until the installation turns it on, and only on top of the customer card (services/customers.py) and of the residents' module."""
    return sd.module_on(conn) and get_setting(conn, "customers.enabled", "false") == "true" and bool(sd.effective(conn, SWITCH))


def kinds_on(conn: sqlite3.Connection) -> list[Kind]:
    return [k for k in KINDS.values() if k.name != "water" or ws.enabled(conn)]


# ---------------------------------------------------------------- days

def moment(day: str, instant: str | None) -> str:
    """A first day that begins, or a last day that ends, at an instant inside it (UTC, as it is stored): the hour of a turnover
    (RESIDENT-BILLS-TURNOVER-HOUR-2810). Without one it is the whole day. First days sort as they are; last ones by what comes after them
    (`_next`), since a whole day ends after every hour of it."""
    return f"{day}{HOUR}{instant}" if instant else day


def merged(days: Iterable[Days]) -> tuple[Days, ...]:
    """The same days without overlaps, in order; a stay that goes on the day after another one ended, or at its very hour, is one stay."""
    out: list[Days] = []
    for start, end in sorted(d for d in days if d[0] < _next(d[1])):
        if out and start <= _next(out[-1][1]):
            out[-1] = (out[-1][0], max(out[-1][1], end, key=_next))
        else:
            out.append((start, end))
    return tuple(out)


def common(a: Iterable[Days], b: Iterable[Days]) -> tuple[Days, ...]:
    return merged((max(x[0], y[0]), min(x[1], y[1], key=_next)) for x in a for y in b)


def without(days: Iterable[Days], holes: Iterable[Days]) -> tuple[Days, ...]:
    out = list(merged(days))
    for a, b in merged(holes):
        out = [d for start, end in out for d in ([(start, min(end, _before(a), key=_next))] if a > EVER else []) + ([(max(start, _next(b)), end)] if b < FOREVER else [])
               if d[0] < _next(d[1])]
    return tuple(out)


def inside(days: Iterable[Days], start: str, end: str) -> bool:
    return any(a <= start and _next(end) <= _next(b) for a, b in days)


def _next(day: str) -> str:
    """When what comes after a last day begins: the day after it, or the hour it ends at."""
    return day if day >= FOREVER or HOUR in day else (dt.date.fromisoformat(day) + dt.timedelta(days=1)).isoformat()


def _before(day: str) -> str:
    """The last day of whatever ends where a first day begins."""
    return day if HOUR in day else (dt.date.fromisoformat(day) - dt.timedelta(days=1)).isoformat()


_last = _before  # of a period whose end is the first day after it


def day_of(day: str) -> str:
    return day.partition(HOUR)[0]


def _instant(day: str) -> dt.datetime | None:
    said = day.partition(HOUR)[2]
    return eb._parse_iso(said) if said else None


def _told(days: Days, zone: str) -> dict[str, str]:
    """wire ResidentPeriod: the days, and the hour of one that is split."""
    start, end = days
    return {"start": day_of(start), "end": day_of(end),
            **{name: at_.astimezone(per.zone(zone)).strftime("%H:%M") for name, at_ in (("start_time", _instant(start)), ("end_time", _instant(end))) if at_}}


def _split(span: account_span.Span, days: Days) -> Days:
    """Whole days of an account as they are its customer's: an account that a turnover opened, or closed, inside a day has only its part of it."""
    first, last = days
    return (moment(first, account_span.said(span.starts_at)) if span.first and span.first.isoformat() == first else first,
            moment(last, account_span.said(span.ends_at)) if span.last and span.last.isoformat() == last else last)


# ---------------------------------------------------------------- the unit of a meter

def _standing(conn: sqlite3.Connection, kind: Kind) -> dict[str, str | None]:
    """{meter: its unit, None for a shared one}, read as services/meter_places.py reads it: a unit that was merged is the unit it became. A
    meter without a place, or of a unit that was removed, is not here."""
    gone = {r["id"]: r["merged_into"] for r in conn.execute("SELECT id, merged_into FROM tenant_units WHERE deleted_at IS NOT NULL").fetchall()}
    out: dict[str, str | None] = {}
    for r in conn.execute(f"SELECT id, unit_id, floor_id FROM {kind.ledger.name}_meters WHERE unit_id IS NOT NULL OR floor_id IS NOT NULL").fetchall():
        unit, seen = r["unit_id"], set()
        while unit in gone and unit not in seen:
            seen.add(unit)
            unit = gone[unit]
        if unit or not r["unit_id"]:
            out[r["id"]] = unit
    return out


def _where(standing: Mapping[str, str | None], meters: Iterable[str]) -> Where:
    ids = list(meters)
    return Where(frozenset(u for m in ids if (u := standing.get(m))), all(m in standing for m in ids))


def _accounts(conn: sqlite3.Connection, kind: Kind, stay: Stay) -> list[tuple[dict[str, Any], Where]]:
    """Every account of the customer, closed ones too, and where its meters stand."""
    standing = _standing(conn, kind)
    return [(dict(a), _where(standing, [r[0] for r in conn.execute(f"SELECT meter_id FROM {kind.ledger.name}_account_meters WHERE account_id = ?", (a["id"],)).fetchall()]))
            for a in conn.execute(f"SELECT * FROM {kind.ledger.accounts_table} WHERE customer_id = ? ORDER BY created_at, id", (stay.customer_id,)).fetchall()]


def _his_from(conn: sqlite3.Connection, kind: Kind, account: Mapping[str, Any], customer_id: str) -> str:
    """`account_span.since` for this customer, whoever holds the account today."""
    return account_span.since(conn, kind.ledger.name, {**account, "customer_id": customer_id}) or EVER


def _shares(stay: Stay, at: Where) -> list[Share]:
    """Which units the bills of these meters are of, and on which days: the rule in one place.

    On the days the customer held one place, that is the place of his bills, also when the meter stands in a unit he did not have by then: the
    bill was sealed in his name, and where a meter stands is not dated. A meter that stands in a unit he already had before is of that unit,
    and of several units each must be his. On the days he held more than one place, every meter must say its unit, and each of those must be
    this person's own on those days.

    Readings are not sealed in anybody's name, so they are his only while the meters surely stand in his unit, or while the customer never
    held another place."""
    found: dict[tuple[str, ...], tuple[list[Days], list[Days]]] = {}

    def tell(units: Collection[str], days: tuple[Days, ...], read: bool) -> None:
        billed, measured = found.setdefault(tuple(u for u in stay.units if u in units), ([], []))
        billed += days
        measured += days if read else ()

    one: list[Days] = []
    for place in stay.places:
        others = [other for other in stay.places if other is not place]
        alone = without(place.held, [d for other in others for d in other.held])
        one += alone
        units, days = _units_there(place, at, others, alone)
        if units:
            for unit in units:
                days = common(days, place.mine[unit])
            tell(units, days, at.units <= set(units) and (len(stay.places) == 1 or (at.certain and bool(at.units))))
    if at.certain and at.units:
        days = without([(EVER, FOREVER)], one)
        for unit in at.units:
            days = common(days, stay.own(unit))
        tell(at.units, days, True)
    return [Share(units, merged(billed), merged(measured)) for units, (billed, measured) in found.items() if billed]


def _units_there(place: Place, at: Where, others: Sequence[Place], alone: tuple[Days, ...]) -> tuple[Collection[str], tuple[Days, ...]]:
    """The units of a bill while the customer held only this place (`alone`), and on which of those days; no unit when it is not this person's.
    Of a whole floor, a meter that says no unit is told as the unit he has there the longest."""
    if at.units and at.units <= place.mine.keys():
        return at.units, alone
    if not place.mine or len(at.units) > 1 or (at.units and place.unit is None):
        return (), alone
    had = [start for other in others if at.units and (other.unit is None or other.unit in at.units) for start, _end in other.held]
    return [min(place.mine, key=lambda unit: place.mine[unit])], without(alone, [(min(had), FOREVER)] if had else [])


def _places(conn: sqlite3.Connection, shares: Iterable[Sequence[str]]) -> dict[str, dict[str, Any]]:
    """{unit: what the resident is told of it}. Only units of his own card come here: `_shares` opens nothing in another one."""
    ids = sorted({u for units in shares for u in units})
    if not ids:
        return {}
    namer = gun.names(conn)
    out: dict[str, dict[str, Any]] = {}
    for r in conn.execute(f"SELECT id, label, kind, type_key FROM tenant_units WHERE id IN ({','.join('?' * len(ids))})", ids).fetchall():
        key = namer.type_of(r)
        base = r["kind"] if r["kind"] in gun.BASES else namer.types[key].base if key in namer.types else None
        out[r["id"]] = {"id": r["id"], "name": namer.of(r), "kind": base}
    return out


# ---------------------------------------------------------------- the bills of a stay

_HOURS = ", ".join(f"CASE WHEN json_extract(snapshot_json, '$.period.{time}') IS NOT NULL THEN json_extract(snapshot_json, '$.period.{instant}') END AS {name}"
                   for time, instant, name in (("from_time", "start_utc", "starts_at"), ("to_time", "end_utc", "ends_at")))  # sealed with the bill
_ROW = (f"id, account_id, customer_id, number, period_start, period_end, {_HOURS}, json_extract(snapshot_json, '$.period.timezone') AS zone, "
        "issue_date, due_date, total, state, paid_at, paid_ref, "
        "json_extract(snapshot_json, '$.customer.name') AS customer_name, json_extract(snapshot_json, '$.customer.id') AS sealed_for, "
        "CASE WHEN json_extract(snapshot_json, '$.paid_before.to_pay') THEN json_extract(snapshot_json, '$.paid_before') END AS asks, "
        "(SELECT n.value FROM json_each(snapshot_json, '$.notes') n WHERE json_extract(n.value, '$.code') = 'paid_before' LIMIT 1) AS settles, "
        "(SELECT json_group_array(json_extract(m.value, '$.meter_id')) FROM json_each(snapshot_json, '$.meters') m) AS meters")


def _days_of(row: Mapping[str, Any]) -> Days:
    """The days of an issued bill, with the hours it was sealed with."""
    return moment(row["period_start"], row["starts_at"]), moment(_last(row["period_end"]), row["ends_at"])


@dataclass(frozen=True)
class Bill:
    """One bill as it is judged for whoever asks: its row, its days, the meters it counts and where they stand."""
    kind: Kind
    row: Mapping[str, Any]
    days: Days
    meters: tuple[str, ...]
    at: Where


def _judged(kind: Kind, row: Mapping[str, Any], standing: Mapping[str, str | None]) -> Bill:
    meters = tuple(json.loads(row["meters"]))
    return Bill(kind, row, _days_of(row), meters, _where(standing, meters))


def issued(conn: sqlite3.Connection, kinds: Iterable[Kind], customer_ids: Iterable[str]) -> list[Bill]:
    """Every issued bill of these customers, whoever may see it: read once, and asked about each person with `seen`."""
    ids, out = sorted(set(customer_ids)), []
    for kind in kinds if ids else ():
        standing = _standing(conn, kind)
        out += [_judged(kind, row, standing) for row in conn.execute(
            f"SELECT {_ROW}, {kind.ledger.quantity} AS quantity FROM {kind.ledger.table} WHERE customer_id IN ({','.join('?' * len(ids))}) "
            f"AND state IN ({_SEALED})", (*ids, *eb.ISSUED_STATES)).fetchall()]
    return out


def seen(stays: Sequence[Stay], bills: Iterable[Bill]) -> list[tuple[Kind, dict[str, Any]]]:
    """Those of these bills that are seen in these stays, each with the stay it is seen in (`stay`) and its units (`share`). A bill whose paper
    names another customer than its row is nobody's."""
    out, shares = [], dict[tuple[int, Where], list[Share]]()
    for b in bills:
        if b.row["state"] not in eb.ISSUED_STATES or not b.row["number"] or b.row["sealed_for"] != b.row["customer_id"]:
            continue
        for n, stay in enumerate(stays):
            if stay.customer_id != b.row["customer_id"]:
                continue
            if (n, b.at) not in shares:
                shares[n, b.at] = _shares(stay, b.at)
            share = next((x for x in shares[n, b.at] if inside(x.billed, *b.days)), None)
            if share is not None:
                out.append((b.kind, {**dict(b.row), "stay": stay, "share": share}))
                break
    return out


def span(stays: Sequence[Stay], today: str, now: str | None = None) -> tuple[str, str | None]:
    """The first day of these stays, and their last one once they are over. `now`: the instant (UTC), so that a stay that ended at an hour of
    today is over."""
    left = max((s.days[-1][1] for s in stays), key=_next)
    return day_of(min(s.days[0][0] for s in stays)), day_of(left) if _next(left) <= moment(today, now) else None


def bills(conn: sqlite3.Connection, stays: Sequence[Stay], today: str, now: str | None = None, kinds: Sequence[Kind] | None = None) -> dict[str, Any]:
    """The bills of these stays, the newest period first, with the newest id of each kind, and the days that wait for a bill. `now`: `span`. `kinds`: only of
    these (the office's reader may keep one kind alone); a resident gets every kind that is on."""
    kinds = kinds_on(conn) if kinds is None else kinds
    found = seen(stays, issued(conn, kinds, {s.customer_id for s in stays}))
    found.sort(key=lambda f: (f[1]["period_end"], f[1]["issue_date"], f[1]["number"]), reverse=True)
    latest = {name: next((r["id"] for k, r in found if k.name == name), None) for name in KINDS}
    shown = found[:LIST_MAX]
    since, until = span(stays, today, now)
    return {"since": since, "until": until,
            "items": _views(conn, shown), "latest": latest, "more": len(found) > len(shown), "unbilled": unbilled(conn, stays, today, kinds)}


def count(bills: Iterable[Bill], with_: Sequence[Stay], without_: Sequence[Stay] = ()) -> dict[str, Any]:
    """How many of these bills are seen in the first stays and not in the others, and their first and last day (wire BillsBeforeNumber)."""
    bills = list(bills)
    but = {(k.name, r["id"]) for k, r in seen(without_, bills)}
    days = [_days_of(r) for k, r in seen(with_, bills) if (k.name, r["id"]) not in but]
    return {"count": len(days), "first": min((day_of(a) for a, _ in days), default=None), "last": max((day_of(b) for _, b in days), default=None)}


def unbilled(conn: sqlite3.Connection, stays: Sequence[Stay], today: str, kinds: Sequence[Kind]) -> list[dict[str, Any]]:
    """The first days of a new resident that are on no issued bill: periods that were over when his account was opened. The automatic run
    never makes those (bill_ledger.due_periods), so somebody does by hand. Of an account that began long after the entry nothing is said:
    bills of those days may have been made outside the system."""
    out = []
    for kind in kinds:
        free: dict[tuple[str, ...], list[Days]] = {}
        for s in stays:
            for a, at in _accounts(conn, kind, s):
                began = dt.date.fromisoformat(a["first_period_start"])
                if a["status"] == "active" and not a["deleted_at"] and any(0 <= (began - dt.date.fromisoformat(e)).days <= NEW_WITHIN_DAYS for e in s.entries):
                    since, span = _his_from(conn, kind, a, s.customer_id), account_span.of(conn, kind.ledger.name, a["id"])
                    days = [_split(span, d) for d in _never_billed(conn, kind, a, today) if d[0] >= since]
                    for share in _shares(s, at):
                        if not at.elsewhere(share.units):
                            free.setdefault(share.units, []).extend(d for d in days if inside(share.billed, *d))
        places, zone = _places(conn, free), _zone(conn)
        out += [{"kind": kind.name, "places": [places[u] for u in units], "period": _told(d, zone)} for units, days in free.items() for d in merged(days)]
    return out


def _never_billed(conn: sqlite3.Connection, kind: Kind, account: Any, today: str) -> list[Days]:
    """Without the days that the office said need no bill (services/bill_gaps.py): nobody waits for those."""
    opened = per.local_date(eb._parse_iso(account["created_at"]), account["timezone"])
    days = [(p.start.isoformat(), _last(p.end.isoformat())) for p in per.regular_periods(eb.cycle_of(account), min(opened, dt.date.fromisoformat(today)))
            if bl.overlapping(kind.ledger, conn, account["id"], p) is None]
    no_bill = [(p.start.isoformat(), p.last_day.isoformat()) for p in bill_gaps.given_up_days(kind.ledger, conn, account["id"])]
    return [left for d in days for left in without([d], no_bill)]


def find(conn: sqlite3.Connection, stays: Sequence[Stay], kind_name: str, bill_id: str) -> tuple[Kind, dict[str, Any]] | None:
    """The one door to a single bill (with `stay` and `share`, as `_seen` tells them)."""
    kind = next((k for k in kinds_on(conn) if k.name == kind_name), None)
    row = conn.execute(f"SELECT {_ROW}, {kind.ledger.quantity} AS quantity FROM {kind.ledger.table} WHERE id = ?", (bill_id,)).fetchone() if kind else None
    if kind is None or row is None:
        return None
    return next(iter(seen(stays, [_judged(kind, row, _standing(conn, kind))])), None)


def view(conn: sqlite3.Connection, kind: Kind, row: Mapping[str, Any]) -> dict[str, Any]:
    return _views(conn, [(kind, row)])[0]


def _views(conn: sqlite3.Connection, found: Sequence[tuple[Kind, Mapping[str, Any]]]) -> list[dict[str, Any]]:
    ids = {k.name: [r["id"] for kk, r in found if kk is k] for k in KINDS.values()}
    said = {k.name: _reports(conn, k, ids[k.name]) for k in KINDS.values()}
    sums = {k.name: bl.balances(k.ledger, conn, [r for kk, r in found if kk is k]) for k in KINDS.values()}
    places, can_file = _places(conn, [r["share"].units for _k, r in found]), pdfseam.available()
    return [_view(kind, r, [places[u] for u in r["share"].units], said[kind.name].get(r["id"]), sums[kind.name][r["id"]], can_file) for kind, r in found]


def _view(kind: Kind, r: Mapping[str, Any], places: Sequence[Mapping[str, Any]], said: Mapping[str, Any] | None, sums: bl.Balance, can_file: bool) -> dict[str, Any]:
    """`sums`: what was received. A correction of a paid bill is no ordinary bill to pay (`settling`), unless it was sealed as one (`asks`,
    BILL-CORRECTION-PAID-2810): then what was sealed is told beside its day, and stays once it is marked as paid. When a payment before it was
    cancelled since, what is known now is told instead."""
    state = "paid" if r["state"] == "paid" else "corrected_after_payment" if sums.settling else "to_pay"
    is_open, waiting = state == "to_pay", said is not None and said["action"] == REPORTED
    corrected, was = None, json.loads(r["asks"]) if r["asks"] else None
    if was and (not sums.waits or (sums.before and Decimal(sums.before["total"]) == Decimal(was["total"]))):
        corrected = {"number": was["number"], "paid_total": was["total"], "paid_on": was["on"], "difference": was["difference"], "settles": bl.settles_sealed(r["settles"], was["difference"])}
    elif sums.settling or (was and sums.before):
        corrected = {"number": sums.before["number"], "paid_total": f"{sums.received:.2f}", "paid_on": sums.on, "difference": f"{sums.still:.2f}", "settles": None}
    receipt = None
    if r["state"] == "paid" and (sums.money or not sums.credit_in):  # nothing was received for a bill that a credit covered; the office confirmed what he said; when it wrote a reference of its own, that one counts, and it is not sent
        receipt = {"paid_on": str(r["paid_at"] or "")[:10], "total": f"{sums.money:.2f}" if sums.written else r["total"], "name": r["customer_name"] or "",
                   "means": said["means"] if said and said["action"] == REPORTED and not r["paid_ref"] else None}
    return {"kind": kind.name, "id": r["id"], "number": r["number"], "places": list(places), "period": _told(_days_of(r), r["zone"]),
            "issued_on": r["issue_date"], "due_on": None if state == "corrected_after_payment" else r["due_date"],
            "quantity": r["quantity"], "unit": kind.unit, "total": r["total"],
            "state": state, "corrected": corrected, "receipt": receipt,
            "received": f"{sums.money:.2f}" if sums.written else None, "credit": f"{sums.credit_in:.2f}" if sums.credit_in else None, "received_on": sums.on if sums.written and sums.money else None,
            "left": f"{sums.left:.2f}" if is_open else None, "payment_cancelled": said is not None and said["action"] == TAKEN_BACK and state != "paid",
            "report": {"state": "waiting" if waiting else "declined", "on": said["on"]} if said and is_open and said["action"] in (REPORTED, DECLINED) else None,
            "can_report": is_open and not waiting, "file": can_file}


def detail(conn: sqlite3.Connection, kind: Kind, row: Mapping[str, Any]) -> dict[str, Any]:
    """The bill with its lines, copied field by field from the sealed snapshot (what is not named here is not sent), and how to pay it while
    there is something to pay: as it was printed on the bill (how_to_pay.on_bill)."""
    snap = _snapshot(conn, kind, row["id"])
    qty, (first, last) = kind.ledger.quantity, _days_of(row)
    lines = [{"what": ln.get("component") or "energy", "label": (ln.get("band") or {}).get("name_he"),
              "period": _told((first if ln["from"] == day_of(first) else ln["from"], last if ln["to"] == day_of(last) else ln["to"]), row["zone"]),
              "quantity": ln[qty], "unit_price": ln["unit_price_ex_vat"], "amount": ln["amount_ex_vat"], "vat": ln["vat_amount"], "total": ln["total"]}
             for ln in snap["lines"]]
    readings = [{end: (m.get(end) or {}).get(f"reading_{qty}") for end in ("start", "end")} for m in snap.get("meters") or []]
    bill = view(conn, kind, row)
    to_pay = bill["state"] == "to_pay" and Decimal(bill["total"]) > 0
    return {"bill": bill, "lines": lines, "readings": readings, "amount": snap["totals"]["amount_ex_vat"], "vat": snap["totals"]["vat_amount"],
            "how_to_pay": how_to_pay.on_bill(snap, eb.read_settings(conn)) if to_pay else None}


def _snapshot(conn: sqlite3.Connection, kind: Kind, bill_id: str) -> dict[str, Any]:
    return json.loads(bl.get_bill(kind.ledger, conn, bill_id)["snapshot_json"])


# ---------------------------------------------------------------- the file

def _for_resident(snap: dict[str, Any], share: Share, told: account_span.Told, span: account_span.Span) -> tuple[dict[str, Any], bool]:
    """The sealed bill as a resident's file is drawn from it, and whether anything that is printed was left out: the chart keeps only
    periods that are his in the units of this bill and that the account tells of his customer. The contact details are not printed on a bill
    and do not travel, and neither do the notes for the office. The footer still names the sealed bill. `span`: the hours of the account's turnovers, which its past was read with."""
    mine = copy.deepcopy(snap)
    for key in ("tax_id", "phone", "email"):
        (mine.get("customer") or {}).pop(key, None)
    if "notes" in mine:
        hidden = bill_catch_up.silent_hidden(mine["notes"])  # without its note the file would say itself that the meter did not report, and since when
        for m in mine.get("meters") or ():
            if m.get("meter_id") in hidden:
                m.pop("reported_to_end", None)
                m.pop("last_report_at", None)
        mine["notes"] = bill_catch_up.for_customer(mine["notes"])
    hist = mine.get("history") or {}

    def seen(p: Mapping[str, Any]) -> bool:
        bill, days = p.get("source") == "bill", (p["from"], p["to"])
        return inside(share.billed if bill else share.measured, *_split(span, days)) and told.shows(*days, bill)

    before = [p for p in hist.get("previous") or [] if not seen(p)]
    year = hist.get("same_period_last_year")
    if before:
        hist["previous"] = [p for p in hist["previous"] if seen(p)]
    if year and not seen(year):
        hist["same_period_last_year"] = None
        before.append(year)
    mine["sealed_id"] = bill_pdf_model.sealed_id(snap)
    return mine, bool(before)


class Drawing:
    """The limits of what costs work, for one gate (like energy_limits.Guards): files and consumption a minute, files drawn at once."""

    def __init__(self) -> None:
        self.files = ScopedLimiter(FILES_PER_PERSON, FILES_TOTAL)
        self.usage = ScopedLimiter(USAGE_PER_PERSON, USAGE_TOTAL)
        self._lock = threading.Lock()
        self._people: set[str] = set()  # whose file is drawn now

    def begin(self, person: str) -> bool:
        with self._lock:
            if person in self._people or len(self._people) >= DRAWING_MAX:
                return False
            self._people.add(person)
            return True

    def end(self, person: str) -> None:
        with self._lock:
            self._people.discard(person)


_CREATE_LOCK = threading.Lock()


def drawing(app: Any) -> Drawing:
    with _CREATE_LOCK:
        found = getattr(app.state, "resident_bills", None)
        if found is None:
            found = app.state.resident_bills = Drawing()
        return found


def file_source(conn: sqlite3.Connection, data_dir: Path, kind: Kind, row: Mapping[str, Any], lang: str = "he") -> tuple[bytes | None, dict[str, Any], bytes | None]:
    """What the file is made of, read on `conn` so that it is drawn without a connection: (the stored file when it may be sent as it is,
    the snapshot to draw, the logo). Only the bill itself is stored: its English translation (`lang` "en") is always drawn."""
    if not pdfseam.available():
        raise FileRefused("file_unavailable")
    bill = bl.get_bill(kind.ledger, conn, row["id"])
    account = dict(conn.execute(f"SELECT * FROM {kind.ledger.accounts_table} WHERE id = ?", (row["account_id"],)).fetchone())
    told = account_span.told(conn, kind.ledger.name, account, row["customer_id"])
    mine, cut = _for_resident(json.loads(bill["snapshot_json"]), row["share"], told, account_span.of(conn, kind.ledger.name, account["id"]))
    stored = eb.stored_pdf(data_dir, bill) if kind.ledger.pdf_column and not cut and lang == "he" else None  # a water bill has no stored file
    logo = eb.logo_bytes(conn, data_dir, ((mine.get("business") or {}).get("logo") or {}).get("sha256")) if stored is None else None
    return stored, mine, logo


def draw(drawing: Drawing, person: str, snapshot: dict[str, Any], logo: bytes | None, lang: str = "he") -> bytes:
    if not drawing.begin(person):
        raise FileRefused("busy")
    try:
        return pdfseam.render(snapshot, logo=logo, watermark=None, lang=lang)
    except pdfseam.PdfUnavailable:
        raise FileRefused("file_unavailable") from None
    except pdfseam.PdfFailed:
        raise FileRefused("file_failed") from None
    finally:
        drawing.end(person)


# ---------------------------------------------------------------- the bills nobody is shown

def hidden(conn: sqlite3.Connection, kinds: Iterable[Kind], people: Mapping[str, Sequence[tuple[Stay, Stay]]]) -> list[dict[str, Any]]:
    """For whoever keeps the bills: the issued bills of days that were some person's own, which nobody of the customer's is shown because of
    their unit, and the meters to be given their place. `people`: {billing customer: of each person who receives bills, his stay as it is
    open to him and the same stay with the units he left} - a bill that only leaving closed is not told: there is nothing to correct."""
    cards = {r["energy_customer_id"]: r for r in conn.execute(
        "SELECT c.id, c.energy_customer_id, e.customer_number, e.name FROM customers c JOIN energy_customers e ON e.id = c.energy_customer_id").fetchall()}
    out = []
    for kind in kinds:
        standing, found = _standing(conn, kind), {}
        for b in issued(conn, [kind], people):
            row, days, meters = b.row, b.days, b.meters
            theirs = [ever for now, ever in people[row["customer_id"]] if inside(now.days, *days)]
            if not theirs or row["sealed_for"] != row["customer_id"] or seen([ever for _now, ever in people[row["customer_id"]]], [b]):
                continue
            loose = [m for m in meters if m not in standing] or [m for m in meters if not any(standing.get(x) for x in meters)]
            foreign = [m for m in meters if (unit := standing.get(m)) and not any(inside(s.own(unit), *days) for s in theirs)]
            group = found.setdefault((row["customer_id"], "no_place" if loose else "other_unit"), [0, set()])
            group[0] += 1
            group[1].update(loose or foreign or meters)
        names = {r["id"]: r["display_name"] for r in conn.execute(f"SELECT id, display_name FROM {kind.ledger.name}_meters").fetchall()} if found else {}
        for (customer, reason), (n, meters) in found.items():
            card = cards[customer]
            out.append({"kind": kind.name, "customer_id": card["id"], "customer_number": card["customer_number"], "customer_name": card["name"], "bills": n,
                        "reason": reason, "meters": by_name(({"id": m, "name": names.get(m) or ""} for m in meters), "name")})
    return sorted(out, key=lambda x: (name_key(x["customer_name"]), x["customer_number"], x["kind"], x["reason"]))


# ---------------------------------------------------------------- consumption by month

def usage(conn: sqlite3.Connection, data_dir: Path, stays: Sequence[Stay], today: str, kinds: Sequence[Kind] | None = None) -> list[dict[str, Any]]:
    """Consumption by calendar month from the entry to the exit (or today), of the accounts in the customer's name: one item for a unit (or for
    the units one account counts together). `kinds`: as in `bills`."""
    out = []
    for kind in kinds_on(conn) if kinds is None else kinds:
        by_units: dict[tuple[str, ...], list[_Counted]] = {}
        for s in stays:
            for a, at in _accounts(conn, kind, s):
                since = _his_from(conn, kind, a, s.customer_id)
                for share in _shares(s, at):
                    by_units.setdefault(share.units, []).append(
                        _Counted(s, a, share.billed, common(share.measured, [(since, FOREVER)]), since, at.elsewhere(share.units)))
        if by_units:
            readings = get_provider(conn) if kind.name == "electricity" else wb.provider_for(conn, SimpleNamespace(data_dir=data_dir))
            places = _places(conn, by_units)
            items = [([places[u] for u in units], _months(conn, kind, readings, accounts, today, len(by_units) == 1)) for units, accounts in by_units.items()]
            out += [{"kind": kind.name, "places": found, "unit": kind.unit, "months": months} for found, months in items if months]
    return out


@dataclass(frozen=True)
class _Counted:
    """An account with the days of it that are his, those on which its readings are, and the first day they speak of him (`_his_from`).
    `elsewhere`: its meters stand in another unit by now, so only the bills sealed in his name say anything of this one."""
    stay: Stay
    account: dict[str, Any]
    his: tuple[Days, ...]
    measured: tuple[Days, ...]
    since: str
    elsewhere: bool = False


def _months(conn: sqlite3.Connection, kind: Kind, readings: Any, accounts: Sequence[_Counted], today: str, alone: bool) -> list[dict[str, Any]]:
    """`alone`: the only item of its kind. It tells every month of the stay; one of several leaves out the months it had no account in."""
    names = eb.meter_names(readings)
    formulas = {c.account["id"]: _formula(c.account, names) for c in accounts}
    here = [c for c in accounts if not c.elsewhere] or accounts  # who must say something for a month to be whole
    open_, zone = {c.account["id"]: _account_days(conn, kind, c.account) for c in accounts}, _zone(conn)
    out: list[dict[str, Any]] = []
    for month in _calendar(today):
        lived = merged(d for c in accounts for d in common(c.his, [month]))
        if not lived:
            continue
        got = [(c.stay, d, q, whole) for c in accounts for d in common(common(c.his, [month]), [open_[c.account["id"]]])
               for q, whole in [_quantity(conn, kind, readings, formulas[c.account["id"]], c, d)] if q is not None or (c in here and d[1] >= c.since)]
        if not got and not alone:
            continue
        known = [q for _s, _d, q, _whole in got if q is not None]
        covered = all(inside(merged(d for by, d, _q, _whole in got if by is c.stay), *day) for c in here for day in common(c.his, [month]))
        out.append({"month": month[0][:7], "period": _told((lived[0][0], lived[-1][1]), zone), "quantity": str(sum(known)) if known else None,
                    "complete": len(lived) == 1 and bool(got) and covered and all(whole for _s, _d, _q, whole in got)})  # two stays: not every day between them is his
    return out


def _account_days(conn: sqlite3.Connection, kind: Kind, account: Mapping[str, Any]) -> Days:
    """The days the account counts for its customer: from its first period until a turnover closed it, or until it was deleted. After its
    last day the same meters count for whoever came next, and for this customer only on another account."""
    span = account_span.of(conn, kind.ledger.name, account["id"])
    closed = per.local_date(eb._parse_iso(account["deleted_at"]), account["timezone"]).isoformat() if account["deleted_at"] else FOREVER
    first, last = (d.isoformat() if d else None for d in (span.first, span.last))
    return _split(span, (max(account["first_period_start"], first or EVER), min(closed, last or FOREVER)))


def _window(days: Days, zone: str) -> tuple[dt.datetime, dt.datetime]:
    """The instants the days begin and end at: local midnights, or the hours that split them."""
    start, end = days
    return (_instant(start) or per.local_midnight_utc(dt.date.fromisoformat(start), zone),
            _instant(end) or per.local_midnight_utc(dt.date.fromisoformat(_next(end)), zone))


def _calendar(today: str) -> list[Days]:
    """The last months, the oldest first; this one until today."""
    day = dt.date.fromisoformat(today)
    out: list[Days] = []
    y, m = day.year, day.month
    for _ in range(USAGE_MONTHS):
        out.append((f"{y:04d}-{m:02d}-01", min(today, f"{y:04d}-{m:02d}-{calendar.monthrange(y, m)[1]:02d}")))
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return out[::-1]


def _formula(account: Mapping[str, Any], names: Mapping[str, str]) -> Any:
    try:
        return fx.compile_formula(json.loads(account["formula_json"]), known=names.keys())
    except (fx.FormulaError, ValueError):
        return None


def _quantity(conn: sqlite3.Connection, kind: Kind, readings: Any, formula: Any, counted: _Counted, days: Days) -> tuple[Decimal | None, bool]:
    """(what the account measured on these days, every day of them was measured): the bill sealed in his name for exactly these days and
    hours when there is one, else the readings between them."""
    if formula is None:
        return None, False
    key = (day_of(days[0]), _next(day_of(days[1])))
    sealed = conn.execute(f"SELECT {kind.ledger.quantity}, period_start, period_end, {_HOURS} FROM {kind.ledger.table} WHERE account_id = ? AND customer_id = ? AND period_start = ? AND period_end = ? "
                          f"AND state IN ({_SEALED}) ORDER BY revision DESC LIMIT 1", (counted.account["id"], counted.stay.customer_id, *key, *eb.ISSUED_STATES)).fetchone()
    billed = sealed is not None and _days_of(sealed) == days
    got = kind.period(conn, readings if inside(counted.measured, *days) else NullReadings(), counted.account, per.Period(*(dt.date.fromisoformat(d) for d in key)), formula,
                      {key: sealed} if billed else {}, None if billed else _window(days, counted.account["timezone"]))
    value = got[kind.ledger.quantity]
    return (Decimal(value) if value is not None else None), value is not None and got["status"] == "measured"


# ---------------------------------------------------------------- "I paid"

def _reports(conn: sqlite3.Connection, kind: Kind, bill_ids: Sequence[str]) -> dict[str, dict[str, Any]]:
    """{bill id: its last report or the answer to it}. A payment that was written answers it too, and so does one that was cancelled."""
    out: dict[str, dict[str, Any]] = {}
    zone = _zone(conn)
    for i in range(0, len(bill_ids), 400):
        chunk = bill_ids[i:i + 400]
        for e in conn.execute(f"SELECT bill_id, action, at, details_json FROM {kind.ledger.events_table} WHERE action IN (?, ?, ?, ?) "
                              f"AND bill_id IN ({','.join('?' * len(chunk))}) ORDER BY at, rowid", (REPORTED, DECLINED, PART_PAID, TAKEN_BACK, *chunk)).fetchall():
            said = json.loads(e["details_json"] or "{}")
            means = said.get("means")
            out[e["bill_id"]] = {"action": e["action"], "at": e["at"], "on": per.local_date(eb._parse_iso(e["at"]), zone).isoformat(),
                                 "means": means if means in MEANS else None, "card": said.get("card") or ""}
    return out


def _zone(conn: sqlite3.Connection) -> str:
    from .settings_store import setting_value

    return setting_value(conn, "time.zone")


def report(conn: sqlite3.Connection, kind: Kind, row: Mapping[str, Any], card_id: str, means: str | None) -> bool:
    """"I paid" on a bill `find` gave, on the write connection. False when there is nothing to say: it is paid or replaced a paid one, or a
    report already waits."""
    if not view(conn, kind, row)["can_report"]:
        return False
    bl.event(kind.ledger, conn, row["id"], REPORTED, None, {"card": card_id, **({"means": means} if means else {})})
    return True


def waiting(conn: sqlite3.Connection, kinds: Iterable[Kind]) -> list[dict[str, Any]]:
    """The reports nobody answered yet, the oldest first. Approving one is the bill's own paid mark, which ends the wait by itself."""
    out = []
    for kind in kinds:
        rows = conn.execute(
            f"SELECT b.id, b.number, b.state, b.period_start, b.period_end, b.total, b.due_date, b.row_version, b.snapshot_json FROM {kind.ledger.table} b "
            f"WHERE b.state IN (?, ?) AND EXISTS (SELECT 1 FROM {kind.ledger.events_table} e WHERE e.bill_id = b.id AND e.action = ?)",
            (*OPEN_STATES, REPORTED)).fetchall()
        said, known = _reports(conn, kind, [r["id"] for r in rows]), bl.balances(kind.ledger, conn, rows)
        for r in rows:
            if said[r["id"]]["action"] == REPORTED:
                sealed = json.loads(r["snapshot_json"])
                customer, sums = sealed["customer"], known[r["id"]]
                out.append({"kind": kind.name, "bill_id": r["id"], "number": r["number"], "customer_number": customer["customer_number"],
                            "customer_name": customer["name"], "period": {"start": r["period_start"], "end": _last(r["period_end"])}, "total": r["total"],
                            "due_on": r["due_date"], "means": said[r["id"]]["means"], "reported_at": said[r["id"]]["at"], "row_version": r["row_version"],
                            "paid_total": f"{sums.received:.2f}" if sums.before else None,
                            "difference": f"{sums.difference:.2f}" if sums.difference else None, "left": f"{sums.left:.2f}"})
    return sorted(out, key=lambda x: (x["reported_at"], x["number"]))


def decline(conn: sqlite3.Connection, kind: Kind, bill_id: str, actor: Any, request_id: str | None) -> str:
    """The money did not arrive: the bill stays as it is and may be reported again. Returns the card that reported."""
    row = conn.execute(f"SELECT id, state FROM {kind.ledger.table} WHERE id = ?", (bill_id,)).fetchone()
    if row is None:
        raise not_found(t("resident_bills.not_found"))
    said = _reports(conn, kind, [bill_id]).get(bill_id)
    if row["state"] not in OPEN_STATES or said is None or said["action"] != REPORTED:
        raise conflict("report_not_waiting", t("resident_bills.not_waiting"))
    bl.event(kind.ledger, conn, bill_id, DECLINED, actor)
    bl.audit(kind.ledger, conn, actor, "bill.report_declined", bill_id, request_id)
    return str(said["card"])
