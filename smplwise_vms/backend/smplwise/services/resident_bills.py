"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md): the bills and the consumption of one customer as a resident may see them.

It computes no money: a bill is read as it was sealed (services/energy_billing.py, services/water_billing.py), consumption is those modules'
own reading of a period, and "paid" is only ever their own mark. The rule of what is seen is one: `Stay` - the billing customer and the days
of the stay - which the caller works out of the session's cards (services/tenants/gate_bills.py). Everything outside it does not exist here:
`find` answers None for another customer's bill, a draft, a cancelled bill, a bill of days outside the stay and an id nobody has, alike.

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
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from ..db import get_setting
from ..errors import conflict, not_found
from ..i18n import register, t
from . import account_span, bill_pdf_model
from . import bill_ledger as bl
from . import energy_billing as eb
from . import energy_billing_pdf as pdfseam
from . import energy_formula as fx
from . import energy_periods as per
from . import water_billing as wb
from . import water_settings as ws
from .energy_billing_provider import NullReadings, get_provider
from .energy_limits import ScopedLimiter
from .tenants import gate_unit_names as gun
from .tenants import settings_doc as sd

SWITCH = "bills.enabled"
REPORTED, DECLINED = "resident_reported", "resident_report_declined"
MEANS = ("cash", "cheque", "transfer", "app", "other")
OPEN_STATES = ("issued", "sent")
LIST_MAX = 120
USAGE_MONTHS = 13  # this month and the twelve before it
FILES_PER_DEVICE, FILES_TOTAL = 10, 30  # a minute
USAGE_PER_DEVICE, USAGE_TOTAL = 20, 60
DRAWING_MAX = 2  # files drawn for residents at the same moment
NEW_WITHIN_DAYS = 62  # an account that begins this long after the entry is a new resident's (two months: the bill before may be that long)
EVER, FOREVER = "0001-01-01", "9999-12-31"
_SEALED = ",".join("?" * len(eb.ISSUED_STATES))

register("resident_bills", {
    "not_found": ("החיוב לא נמצא.", "The bill was not found."),
    "not_waiting": ("אין בחיוב הזה דיווח תשלום שמחכה לתשובה.", "This bill has no payment report waiting for an answer."),
})


@dataclass(frozen=True)
class Kind:
    name: str  # what the page and the management say
    unit: str
    ledger: bl.BillKind
    period: Callable[..., dict[str, Any]]  # the kind's own reading of one period


KINDS: dict[str, Kind] = {"electricity": Kind("electricity", "kwh", eb.KIND, eb.period_kwh), "water": Kind("water", "m3", wb.KIND, wb.period_m3)}

Days = tuple[str, str]  # local calendar days, both included


@dataclass(frozen=True)
class Stay:
    """One billing customer as one person may see him. `any_place`: the days this person belonged to him (gate_bills._stay); `every_place`:
    of them, the days he held every place he ever held - while nobody said where a meter stands, only on those days are its readings surely
    his. `units`: his own days in each unit of his card that the customer held, for meters that do have a place. `open`: the days of which
    anything may be shown (`opened`)."""
    customer_id: str
    any_place: tuple[Days, ...]
    every_place: tuple[Days, ...]
    card_id: str = ""
    unit_id: str = ""
    building_id: str = ""
    entries: tuple[str, ...] = ()  # the days the customer entered his places
    units: Mapping[str, tuple[Days, ...]] = field(default_factory=dict)
    open: tuple[Days, ...] = ()


@dataclass(frozen=True)
class Where:
    """The units some meters stand in, as the meters' screen says today. `certain`: every one of them has a place. A meter that a whole floor
    shares has a place and no unit."""
    units: frozenset[str]
    certain: bool

    @property
    def unit(self) -> str | None:
        return next(iter(self.units)) if self.certain and len(self.units) == 1 else None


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

def merged(days: Iterable[Days]) -> tuple[Days, ...]:
    """The same days without overlaps, in order; a stay that goes on the day after another one ended is one stay."""
    out: list[Days] = []
    for start, end in sorted(d for d in days if d[0] <= d[1]):
        if out and start <= _next(out[-1][1]):
            out[-1] = (out[-1][0], max(out[-1][1], end))
        else:
            out.append((start, end))
    return tuple(out)


def common(a: Iterable[Days], b: Iterable[Days]) -> tuple[Days, ...]:
    return merged((max(x[0], y[0]), min(x[1], y[1])) for x in a for y in b)


def without(days: Iterable[Days], holes: Iterable[Days]) -> tuple[Days, ...]:
    out = list(merged(days))
    for a, b in merged(holes):
        out = [d for start, end in out for d in ([(start, min(end, _before(a)))] if a > EVER else []) + ([(max(start, _next(b)), end)] if b < FOREVER else [])
               if d[0] <= d[1]]
    return tuple(out)


def inside(days: Sequence[Days], start: str, end: str) -> bool:
    return any(a <= start and end <= b for a, b in days)


def _next(day: str) -> str:
    return day if day >= FOREVER else (dt.date.fromisoformat(day) + dt.timedelta(days=1)).isoformat()


def _before(day: str) -> str:
    return (dt.date.fromisoformat(day) - dt.timedelta(days=1)).isoformat()


_last = _before  # of a period whose end is the first day after it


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
    """The first day the readings of an account speak of this customer: the account may have been somebody else's, or have counted another
    meter. A bill says by itself whose it is, so what was sealed in his own name is his before that day too."""
    others = conn.execute(f"SELECT MAX(period_end) FROM {kind.ledger.table} WHERE account_id = ? AND customer_id != ? AND state IN ({_SEALED})",
                          (account["id"], customer_id, *eb.ISSUED_STATES)).fetchone()[0]
    return max(others or EVER, account_span.since(conn, kind.ledger.name, account) or EVER)


def _days(stay: Stay, at: Where) -> tuple[tuple[Days, ...], tuple[Days, ...]]:
    """(the days of which a bill of these meters is his, the days on which their readings are). Meters that all have a place say it by
    themselves: his own days in their units, and none in a unit that is not his. While one of them has none, the days of the stay count."""
    if not at.units:
        return stay.any_place, stay.every_place
    own: tuple[Days, ...] = ((EVER, FOREVER),)
    for unit in at.units:
        own = common(own, stay.units.get(unit, ()))
    return (own, own) if at.certain else (common(stay.any_place, own), common(stay.every_place, own))


def opened(conn: sqlite3.Connection, stay: Stay) -> tuple[Days, ...]:
    """The days of which anything may be shown: those of the stay, and those of a meter that surely stands in his own unit."""
    return merged([*stay.any_place, *(d for kind in kinds_on(conn) for _a, at in _accounts(conn, kind, stay) if at.certain and at.units for d in _days(stay, at)[0])])


def _places(conn: sqlite3.Connection, unit_ids: Iterable[str | None]) -> dict[str | None, dict[str, Any]]:
    """{unit: what the resident is told of it}. Only units of his own card come here: `_days` opens nothing in another one."""
    ids = sorted({u for u in unit_ids if u})
    if not ids:
        return {}
    namer = gun.names(conn)
    out: dict[str | None, dict[str, Any]] = {}
    for r in conn.execute(f"SELECT id, label, kind, type_key FROM tenant_units WHERE id IN ({','.join('?' * len(ids))})", ids).fetchall():
        key = namer.type_of(r)
        base = r["kind"] if r["kind"] in gun.BASES else namer.types[key].base if key in namer.types else None
        out[r["id"]] = {"id": r["id"], "name": namer.of(r), "kind": base}
    return out


# ---------------------------------------------------------------- the bills of a stay

_ROW = ("id, account_id, customer_id, number, period_start, period_end, issue_date, due_date, total, state, paid_at, "
        "json_extract(snapshot_json, '$.customer.name') AS customer_name, "
        "(SELECT json_group_array(json_extract(m.value, '$.meter_id')) FROM json_each(snapshot_json, '$.meters') m) AS meters")


def _placed(row: Mapping[str, Any], standing: Mapping[str, str | None]) -> dict[str, Any]:
    return {**dict(row), "at": _where(standing, json.loads(row["meters"]))}


def _sees(stays: Sequence[Stay], row: Mapping[str, Any]) -> Stay | None:
    if row["state"] not in eb.ISSUED_STATES or not row["number"]:
        return None
    start, end = row["period_start"], _last(row["period_end"])
    return next((s for s in stays if s.customer_id == row["customer_id"] and inside(_days(s, row["at"])[0], start, end)), None)


def bills(conn: sqlite3.Connection, stays: Sequence[Stay], today: str) -> dict[str, Any]:
    """The bills of these stays, the newest period first, with the newest id of each kind, and the days that wait for a bill."""
    ids = sorted({s.customer_id for s in stays})
    marks, states = ",".join("?" * len(ids)), ",".join("?" * len(eb.ISSUED_STATES))
    found: list[tuple[Kind, dict[str, Any]]] = []
    for kind in kinds_on(conn):
        rows = conn.execute(f"SELECT {_ROW}, {kind.ledger.quantity} AS quantity FROM {kind.ledger.table} WHERE customer_id IN ({marks}) AND state IN ({states})",
                            (*ids, *eb.ISSUED_STATES)).fetchall()
        standing = _standing(conn, kind)
        found += [(kind, r) for r in (_placed(row, standing) for row in rows) if _sees(stays, r)]
    found.sort(key=lambda f: (f[1]["period_end"], f[1]["issue_date"], f[1]["number"]), reverse=True)
    latest = {name: next((r["id"] for k, r in found if k.name == name), None) for name in KINDS}
    shown = found[:LIST_MAX]
    left = max(s.open[-1][1] for s in stays)
    return {"since": min(s.open[0][0] for s in stays), "until": left if left < today else None,
            "items": _views(conn, shown), "latest": latest, "more": len(found) > len(shown), "unbilled": unbilled(conn, stays, today)}


def unbilled(conn: sqlite3.Connection, stays: Sequence[Stay], today: str) -> list[dict[str, Any]]:
    """The first days of a new resident that are on no issued bill: periods that were over when his account was opened. The automatic run
    never makes those (bill_ledger.due_periods), so somebody does by hand. Of an account that began long after the entry nothing is said:
    bills of those days may have been made outside the system."""
    out = []
    for kind in kinds_on(conn):
        free: dict[str | None, list[Days]] = {}
        for s in stays:
            for a, at in _accounts(conn, kind, s):
                began = dt.date.fromisoformat(a["first_period_start"])
                if a["status"] == "active" and not a["deleted_at"] and any(0 <= (began - dt.date.fromisoformat(e)).days <= NEW_WITHIN_DAYS for e in s.entries):
                    since = _his_from(conn, kind, a, s.customer_id)
                    free.setdefault(at.unit, []).extend(d for d in _never_billed(conn, kind, a, today) if d[0] >= since and inside(_days(s, at)[0], *d))
        places = _places(conn, [unit for unit, days in free.items() if days])
        out += [{"kind": kind.name, "place": places.get(unit), "period": {"start": start, "end": end}} for unit, days in free.items() for start, end in merged(days)]
    return out


def _never_billed(conn: sqlite3.Connection, kind: Kind, account: Any, today: str) -> list[Days]:
    opened = per.local_date(eb._parse_iso(account["created_at"]), account["timezone"])
    return [(p.start.isoformat(), _last(p.end.isoformat())) for p in per.regular_periods(eb.cycle_of(account), min(opened, dt.date.fromisoformat(today)))
            if bl.overlapping(kind.ledger, conn, account["id"], p) is None]


def find(conn: sqlite3.Connection, stays: Sequence[Stay], kind_name: str, bill_id: str) -> tuple[Kind, dict[str, Any], Stay] | None:
    """The one door to a single bill."""
    kind = next((k for k in kinds_on(conn) if k.name == kind_name), None)
    row = conn.execute(f"SELECT {_ROW}, {kind.ledger.quantity} AS quantity FROM {kind.ledger.table} WHERE id = ?", (bill_id,)).fetchone() if kind else None
    if kind is None or row is None:
        return None
    placed = _placed(row, _standing(conn, kind))
    stay = _sees(stays, placed)
    return (kind, placed, stay) if stay is not None else None


def view(conn: sqlite3.Connection, kind: Kind, row: Mapping[str, Any]) -> dict[str, Any]:
    return _views(conn, [(kind, row)])[0]


def _views(conn: sqlite3.Connection, found: Sequence[tuple[Kind, Mapping[str, Any]]]) -> list[dict[str, Any]]:
    ids = {k.name: [r["id"] for kk, r in found if kk is k] for k in KINDS.values()}
    said = {k.name: _reports(conn, k, ids[k.name]) for k in KINDS.values()}
    before = {k.name: _paid_before(conn, k, ids[k.name]) for k in KINDS.values()}
    places, can_file = _places(conn, [r["at"].unit for _k, r in found]), pdfseam.available()
    return [_view(kind, r, places.get(r["at"].unit), said[kind.name].get(r["id"]), before[kind.name].get(r["id"]), can_file) for kind, r in found]


def _paid_before(conn: sqlite3.Connection, kind: Kind, bill_ids: Sequence[str]) -> dict[str, dict[str, Any]]:
    """{bill id: the last payment} of those that replaced, at any distance, a bill this customer had already paid. The payment itself stays
    on that bill (bill_ledger.seal moves nothing), so the correction is no ordinary bill to pay."""
    out: dict[str, dict[str, Any]] = {}
    for i in range(0, len(bill_ids), 400):
        chunk = bill_ids[i:i + 400]
        out |= {r["id"]: {"paid_total": r["total"], "paid_on": r["paid_at"][:10]} for r in conn.execute(
            f"WITH RECURSIVE line(id, customer_id, prev) AS (SELECT id, customer_id, replaces_bill_id FROM {kind.ledger.table} "
            f"WHERE replaces_bill_id IS NOT NULL AND id IN ({','.join('?' * len(chunk))}) UNION SELECT line.id, line.customer_id, b.replaces_bill_id "
            f"FROM line JOIN {kind.ledger.table} b ON b.id = line.prev WHERE b.replaces_bill_id IS NOT NULL) "
            f"SELECT line.id, b.total, b.paid_at FROM line JOIN {kind.ledger.table} b ON b.id = line.prev AND b.customer_id = line.customer_id WHERE b.paid_at IS NOT NULL "
            "ORDER BY b.revision",
            chunk).fetchall()}
    return out


def _view(kind: Kind, r: Mapping[str, Any], place: Mapping[str, Any] | None, said: Mapping[str, Any] | None, paid_before: Mapping[str, Any] | None,
          can_file: bool) -> dict[str, Any]:
    state = "paid" if r["state"] == "paid" else "corrected_after_payment" if paid_before else "to_pay"
    is_open, waiting = state == "to_pay", said is not None and said["action"] == REPORTED
    receipt = None
    if r["state"] == "paid":
        receipt = {"paid_on": str(r["paid_at"] or "")[:10], "total": r["total"], "name": r["customer_name"] or "", "means": said["means"] if said and waiting else None}
    return {"kind": kind.name, "id": r["id"], "number": r["number"], "place": place, "period": {"start": r["period_start"], "end": _last(r["period_end"])},
            "issued_on": r["issue_date"], "due_on": None if state == "corrected_after_payment" else r["due_date"],
            "quantity": r["quantity"], "unit": kind.unit, "total": r["total"],
            "state": state, "corrected": paid_before if state == "corrected_after_payment" else None, "receipt": receipt,
            "report": {"state": "waiting" if waiting else "declined", "on": said["on"]} if said and is_open else None,
            "can_report": is_open and not waiting, "file": can_file}


def detail(conn: sqlite3.Connection, kind: Kind, row: Mapping[str, Any]) -> dict[str, Any]:
    """The bill with its lines, copied field by field from the sealed snapshot (what is not named here is not sent)."""
    snap = _snapshot(conn, kind, row["id"])
    qty = kind.ledger.quantity
    lines = [{"what": ln.get("component") or "energy", "label": (ln.get("band") or {}).get("name_he"), "period": {"start": ln["from"], "end": ln["to"]},
              "quantity": ln[qty], "unit_price": ln["unit_price_ex_vat"], "amount": ln["amount_ex_vat"], "vat": ln["vat_amount"], "total": ln["total"]}
             for ln in snap["lines"]]
    readings = [{end: (m.get(end) or {}).get(f"reading_{qty}") for end in ("start", "end")} for m in snap.get("meters") or []]
    return {"bill": view(conn, kind, row), "lines": lines, "readings": readings, "amount": snap["totals"]["amount_ex_vat"],
            "vat": snap["totals"]["vat_amount"]}


def _snapshot(conn: sqlite3.Connection, kind: Kind, bill_id: str) -> dict[str, Any]:
    return json.loads(bl.get_bill(kind.ledger, conn, bill_id)["snapshot_json"])


# ---------------------------------------------------------------- the file

def _for_resident(snap: dict[str, Any], stay: Stay, at: Where, since: str, own: Collection[Days]) -> tuple[dict[str, Any], bool]:
    """The sealed bill as a resident's file is drawn from it, and whether anything that is printed was left out: the chart keeps only
    periods of the stay, of those before `since` (`_his_from`) only the `own` bills. The contact details are not printed on a bill and do
    not travel. The footer still names the sealed bill."""
    mine = copy.deepcopy(snap)
    for key in ("tax_id", "phone", "email"):
        (mine.get("customer") or {}).pop(key, None)
    hist = mine.get("history") or {}
    billed, measured = _days(stay, at)

    def seen(p: Mapping[str, Any]) -> bool:
        bill, days = p.get("source") == "bill", (p["from"], p["to"])
        return inside(billed if bill else measured, *days) and (days[0] >= since or (bill and days in own))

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
        self.files = ScopedLimiter(FILES_PER_DEVICE, FILES_TOTAL)
        self.usage = ScopedLimiter(USAGE_PER_DEVICE, USAGE_TOTAL)
        self.slots = threading.BoundedSemaphore(DRAWING_MAX)


_CREATE_LOCK = threading.Lock()


def drawing(app: Any) -> Drawing:
    with _CREATE_LOCK:
        found = getattr(app.state, "resident_bills", None)
        if found is None:
            found = app.state.resident_bills = Drawing()
        return found


def file_source(conn: sqlite3.Connection, data_dir: Path, kind: Kind, row: Mapping[str, Any], stay: Stay) -> tuple[bytes | None, dict[str, Any], bytes | None]:
    """What the file is made of, read on `conn` so that it is drawn without a connection: (the stored file when it may be sent as it is,
    the snapshot to draw, the logo)."""
    if not pdfseam.available():
        raise FileRefused("file_unavailable")
    bill = bl.get_bill(kind.ledger, conn, row["id"])
    account = conn.execute(f"SELECT * FROM {kind.ledger.accounts_table} WHERE id = ?", (row["account_id"],)).fetchone()
    own = {(r["period_start"], _last(r["period_end"])) for r in conn.execute(
        f"SELECT period_start, period_end FROM {kind.ledger.table} WHERE account_id = ? AND customer_id = ? AND state IN ({_SEALED})",
        (row["account_id"], stay.customer_id, *eb.ISSUED_STATES)).fetchall()}
    mine, cut = _for_resident(json.loads(bill["snapshot_json"]), stay, row["at"], _his_from(conn, kind, account, stay.customer_id), own)
    stored = eb.stored_pdf(data_dir, bill) if kind.ledger.pdf_column and not cut else None  # a water bill has no stored file
    logo = eb.logo_bytes(conn, data_dir, ((mine.get("business") or {}).get("logo") or {}).get("sha256")) if stored is None else None
    return stored, mine, logo


def draw(drawing: Drawing, snapshot: dict[str, Any], logo: bytes | None) -> bytes:
    if not drawing.slots.acquire(blocking=False):
        raise FileRefused("busy")
    try:
        return pdfseam.render(snapshot, logo=logo, watermark=None)
    except pdfseam.PdfUnavailable:
        raise FileRefused("file_unavailable") from None
    except pdfseam.PdfFailed:
        raise FileRefused("file_failed") from None
    finally:
        drawing.slots.release()


# ---------------------------------------------------------------- consumption by month

def usage(conn: sqlite3.Connection, data_dir: Path, stays: Sequence[Stay], today: str) -> list[dict[str, Any]]:
    """Consumption by calendar month from the entry to the exit (or today), of the accounts in the customer's name: one item for a unit, and
    one for the accounts nobody can say the unit of."""
    out = []
    for kind in kinds_on(conn):
        by_unit: dict[str | None, list[_Counted]] = {}
        for s in stays:
            for a, at in _accounts(conn, kind, s):
                his, measured = _days(s, at)
                if his:
                    since = _his_from(conn, kind, a, s.customer_id)
                    by_unit.setdefault(at.unit, []).append(_Counted(s, a, his, common(measured, [(since, FOREVER)]), since))
        if by_unit:
            readings = get_provider(conn) if kind.name == "electricity" else wb.provider_for(conn, SimpleNamespace(data_dir=data_dir))
            places = _places(conn, by_unit)
            items = [(places.get(unit), _months(conn, kind, readings, accounts, today, len(by_unit) == 1)) for unit, accounts in by_unit.items()]
            out += [{"kind": kind.name, "place": place, "unit": kind.unit, "months": months} for place, months in items if months]
    return out


@dataclass(frozen=True)
class _Counted:
    """An account with the days of it that are his, those on which its readings are, and the first day they speak of him (`_his_from`)."""
    stay: Stay
    account: dict[str, Any]
    his: tuple[Days, ...]
    measured: tuple[Days, ...]
    since: str


def _months(conn: sqlite3.Connection, kind: Kind, readings: Any, accounts: Sequence[_Counted], today: str, alone: bool) -> list[dict[str, Any]]:
    """`alone`: the only item of its kind. It tells every month of the stay; one of several leaves out the months it had no account in."""
    names = eb.meter_names(readings)
    formulas = {c.account["id"]: _formula(c.account, names) for c in accounts}
    out: list[dict[str, Any]] = []
    for month in _calendar(today):
        lived = merged(d for c in accounts for d in common(c.his, [month]))
        if not lived:
            continue
        got = [(c.stay, d, q, whole) for c in accounts for d in common(common(c.his, [month]), [_account_days(c.account)])
               for q, whole in [_quantity(conn, kind, readings, formulas[c.account["id"]], c, d)] if q is not None or d[1] >= c.since]
        if not got and not alone:
            continue
        known = [q for _s, _d, q, _whole in got if q is not None]
        covered = all(inside(merged(d for by, d, _q, _whole in got if by is c.stay), *day) for c in accounts for day in common(c.his, [month]))
        out.append({"month": month[0][:7], "period": {"start": lived[0][0], "end": lived[-1][1]}, "quantity": str(sum(known)) if known else None,
                    "complete": bool(got) and covered and all(whole for _s, _d, _q, whole in got)})
    return out


def _account_days(account: Mapping[str, Any]) -> Days:
    """The days the account was open: from its first period until it was deleted."""
    closed = per.local_date(eb._parse_iso(account["deleted_at"]), account["timezone"]).isoformat() if account["deleted_at"] else FOREVER
    return account["first_period_start"], closed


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
    """(what the account measured on these days, every day of them was measured): the bill sealed in his name for exactly these days when
    there is one, else the readings."""
    if formula is None:
        return None, False
    start, end = days
    key = (start, _next(end))
    sealed = conn.execute(f"SELECT {kind.ledger.quantity} FROM {kind.ledger.table} WHERE account_id = ? AND customer_id = ? AND period_start = ? AND period_end = ? "
                          f"AND state IN ({_SEALED}) ORDER BY revision DESC LIMIT 1", (counted.account["id"], counted.stay.customer_id, *key, *eb.ISSUED_STATES)).fetchone()
    period = per.Period(dt.date.fromisoformat(start), dt.date.fromisoformat(_next(end)))
    got = kind.period(conn, readings if inside(counted.measured, start, end) else NullReadings(), counted.account, period, formula, {key: sealed} if sealed else {})
    value = got[kind.ledger.quantity]
    return (Decimal(value) if value is not None else None), value is not None and got["status"] == "measured"


# ---------------------------------------------------------------- "I paid"

def _reports(conn: sqlite3.Connection, kind: Kind, bill_ids: Sequence[str]) -> dict[str, dict[str, Any]]:
    """{bill id: its last report or the answer to it}."""
    out: dict[str, dict[str, Any]] = {}
    zone = _zone(conn)
    for i in range(0, len(bill_ids), 400):
        chunk = bill_ids[i:i + 400]
        for e in conn.execute(f"SELECT bill_id, action, at, details_json FROM {kind.ledger.events_table} WHERE action IN (?, ?) "
                              f"AND bill_id IN ({','.join('?' * len(chunk))}) ORDER BY at, rowid", (REPORTED, DECLINED, *chunk)).fetchall():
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
            f"SELECT b.id, b.number, b.period_start, b.period_end, b.total, b.due_date, b.row_version, b.snapshot_json FROM {kind.ledger.table} b "
            f"WHERE b.state IN (?, ?) AND EXISTS (SELECT 1 FROM {kind.ledger.events_table} e WHERE e.bill_id = b.id AND e.action = ?)",
            (*OPEN_STATES, REPORTED)).fetchall()
        said = _reports(conn, kind, [r["id"] for r in rows])
        for r in rows:
            if said[r["id"]]["action"] == REPORTED:
                customer = json.loads(r["snapshot_json"])["customer"]
                out.append({"kind": kind.name, "bill_id": r["id"], "number": r["number"], "customer_number": customer["customer_number"],
                            "customer_name": customer["name"], "period": {"start": r["period_start"], "end": _last(r["period_end"])}, "total": r["total"],
                            "due_on": r["due_date"], "means": said[r["id"]]["means"], "reported_at": said[r["id"]]["at"], "row_version": r["row_version"]})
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
