"""CR-WATER78 slice 3 (section 16, owner review 24.10 - mockup v4 APPROVED): water accounts, water + sewage tariffs, bills and tenant
chargeback, on the electricity billing engine's parts.

What is SHARED with electricity and read as it is (owner correction 24.10 - never a water copy):
- VAT (`energy_vat_rates`, energy_billing.vat_rates), the business details on the bill, the payment terms, the customer-number digits and
  the automatic-generation delay (the `energy.billing` settings document, energy_billing.read_settings), the bill retention keys
  (`energy.draft_retention_days`, `energy.bill_retention_years`);
- the customers (`energy_customers`): one tenant card for electricity and water (energy_billing's customer functions);
- the number space: a water bill takes the electricity format YYYY-MM-CCCC[/S][-R] and is registered in the same ledger of numbers ever
  used (`energy_bill_numbers`), so an electricity bill and a water bill never carry the same number.

What is reused as code: the period cycle (energy_periods), the signed meter formula (energy_formula: "+ / -", so "main minus every
sub-meter" = the losses account), the price / VAT pieces and rounding (energy_pricing), the meter window with carried late reports
(energy_consumption.meter_window). Water's own: the readings provider over water.db (`WaterReadings`, millilitres in the integer slots
the engine calls `wh`), two price components per m3 (water, sewage) and the m3 quantity (3 places).

The file of a bill is drawn at every request (BILL-PAPER-WATER-2800). Not built (recorded in the CR): time-of-use prices,
the tariff correction planner (a version a sealed bill used is never changed - a new version is added instead)."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
import time
from collections.abc import Generator, Iterable, Sequence
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from .. import __version__
from ..db import Database, has_table, new_id, now_iso
from ..errors import ApiError, conflict, not_found
from ..i18n import DEFAULT_LANG
from ..sysnote import note
from . import account_span, bill_gaps
from . import before_issue
from . import bill_catch_up
from . import bill_credit
from . import bill_ledger as bl
from . import bill_part_measured
from . import bill_readings
from . import bill_payments
from . import bill_removed
from . import bill_rounds
from . import energy_billing as eb
from . import energy_billing_pdf as pdfseam
from . import energy_counter as ec
from . import energy_formula as fx
from . import energy_periods as per
from . import energy_pricing as px
from . import energy_store as st
from . import final_reading
from . import how_to_pay
from . import water_meters as wm
from . import water_settings as ws
from .customer_span import among
from .energy_billing_provider import BoundaryReading, Consumption, MeterEvent, MeterInfo
from .energy_consumption import MeterWindow, between, data_until, is_held, meter_window
from .energy_provider import Back, as_2810, backs, climbed, coverage_of, odd_events
from .natural_name import by_name
from ..test_reset import register_reset

log = logging.getLogger("smplwise.water_billing")

SCHEMA = "arx.water.bill_snapshot/1"
ENGINE = "arx.water.billing/1"
VIEW, MANAGE, BILLS = "water.view", "water.manage", "water.bills"
ISSUED_STATES = eb.ISSUED_STATES
STATE_HE = eb.STATE_HE
# CR-BILL-LEDGER-A-2436: the sealed-bill lifecycle shared with electricity (services/bill_ledger.py); every name is a constant, never input
KIND = bl.BillKind(name="water", table="water_bills", events_table="water_bill_events", quantity="m3", resource_type="water_bill",
                   audit_prefix="infra.water.", state_he=STATE_HE, issued_states=ISSUED_STATES, correction_columns="id",
                   number_tables=("energy_bill_numbers", "energy_bills", "water_bills"), account_table=None,
                   accounts_table="water_accounts", runs_table="water_auto_runs", account_resource_type="water_account", log_word="water ",
                   pdf_column=None)
HISTORY_PERIODS = 12
AUTO_MAX_PER_ACCOUNT = 24
AUTO_RETRY = dt.timedelta(hours=6)
ML_PER_M3 = Decimal(1_000_000)
MAX_NOTES = 40
COMPONENT_HE = {"water": "צריכת מים", "sewage": "דמי ביוב"}

now_utc = eb.now_utc
_iso, _parse_iso, _date, _fmt_date, _fmt_local, _err = eb._iso, eb._parse_iso, eb._date, eb._fmt_date, eb._fmt_local, eb._err
read_settings = eb.read_settings  # the SHARED billing settings document
vat_rates = eb.vat_rates          # the SHARED VAT rates


def m3(ml: Decimal | int | None) -> Decimal:
    return Decimal(int(ml or 0)) / ML_PER_M3 if not isinstance(ml, Decimal) else ml / ML_PER_M3


def s3(x: Decimal) -> str:
    return str(px.r3(x))


# ====================================================================== the readings provider over water.db

class WaterReadings:
    """The billing subset of the readings protocol (energy_billing_provider) over the water store. Volumes are integer millilitres in the
    slots the engine names `*_wh`; nothing is estimated (the store's allocation by time between accepted readings, like electricity)."""

    def __init__(self, conn: sqlite3.Connection, store: st.EnergyStore, *, now: float | None = None):
        self.conn = conn
        self.store = store
        self.tz = wm.tz_of(conn)
        self._now = now

    def now(self) -> int:
        return int(self._now if self._now is not None else time.time())

    # test-only: no product caller; the name is read only by tests: tests/energy_billing_world.py, tests/energy_fake.py (+1 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def get_meter(self, meter_id: str) -> MeterInfo | None:
        r = wm.get(self.conn, meter_id)
        return MeterInfo(r["id"], r["display_name"], r["status"]) if r is not None else None

    def list_meters(self, *, include_retired: bool = False) -> list[MeterInfo]:
        return [MeterInfo(r["id"], r["display_name"], r["status"]) for r in wm.list_rows(self.conn, include_retired)]

    def last_report_at(self, meter_id: str) -> dt.datetime | None:
        return self.last_reports([meter_id]).get(meter_id)

    def last_reports(self, meter_ids: Iterable[str]) -> dict[str, dt.datetime | None]:
        """`last_report_at` of several meters in one read of the store; one that never reported is not in it."""
        return {m: _dt(c.seen_ts) for m, c in self.store.cursor_info(meter_ids).items()}

    def data_until(self, meter_id: str) -> dt.datetime | None:
        c = self.store.cursor_info([meter_id]).get(meter_id)
        if c is None:
            return None
        return _dt(c.last_ts if c.held else max([t for t in (c.seen_ts, c.last_ts) if t is not None], default=None))

    def usual_silence(self, meter_id: str, until: dt.datetime) -> int | None:
        return self.store.usual_silence(meter_id, int(until.timestamp()))

    def held(self, meter_id: str) -> bool:
        """METER-FALSE-READING-2790: a reading of the meter waits for the next one to say whether it was real."""
        c = self.store.cursor_info([meter_id]).get(meter_id)
        return c is not None and c.held

    def consumption(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> Consumption:
        a, b = int(start.timestamp()), int(end.timestamp())
        if b < a:
            raise ValueError("range_invalid")
        r = self.store.consumption(meter_id, a, b, tz=self.tz, interval_floor=wm.interval_floor(self.conn, self.now()),
                                   split=lambda m: account_span.split_at(self.conn, "water", m))
        return Consumption(meter_id, start, end, r["wh"], coverage_of(r["covered_s"], r["total_s"], r["wh"]), tuple(self.events(meter_id, a, b)))

    def events(self, meter_id: str, a: int, b: int) -> list[MeterEvent]:
        out = [MeterEvent(_dt(ts), "reset", value) for ts, value, flags in self.store.events(meter_id, a, b) if flags & ec.F_RESET and not flags & ec.F_MANUAL]
        out += [MeterEvent(_dt(ts), *ec.step_event(flags, p, held)) for ts, flags, p, held in self.store.steps(meter_id, a, b)]
        for e in wm.epochs(self.conn, meter_id):
            if e["reason"] != "first":
                at = _began(e)
                if a <= at.timestamp() < b:
                    out.append(MeterEvent(at, "replaced", e["start_reading_ml"]))
        return sorted(out, key=lambda e: e.at)

    def steps(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[MeterEvent]:
        return odd_events(self.store, meter_id, int(start.timestamp()), int(end.timestamp()), self._limit(meter_id))

    def _limit(self, meter_id: str) -> float:
        """Of the counter, a second."""
        limit = self.conn.execute("SELECT max_flow_lph FROM water_meters WHERE id = ?", (meter_id,)).fetchone()
        return float(limit["max_flow_lph"] or wm.DEFAULT_MAX_FLOW_LPH) / 3.6 if limit else 0

    def climbs(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[MeterEvent]:
        return climbed(self.store, meter_id, int(start.timestamp()), int(end.timestamp()), limit=self._limit(meter_id))

    def returns(self, meter_id: str, since: dt.datetime) -> list[Back]:
        return backs(self.store, meter_id, int(since.timestamp()))

    def as_2810(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> WaterReadings | None:
        return as_2810(self, meter_id, start, end, self._limit(meter_id))

    def kept_from(self, meter_id: str) -> dt.datetime | None:
        return _dt(self.store.kept_from(meter_id, self.now() - int(ws.value(self.conn, "water.raw_retention_days")) * 86400))

    def reading_at(self, meter_id: str, at: dt.datetime) -> BoundaryReading:
        t = int(at.timestamp())
        lives = wm.epochs(self.conn, meter_id)
        around, begins = self.store.reading_around(meter_id, t), [int(_began(e).timestamp()) for e in lives[1:]]
        if around[1] is not None and final_reading.is_at(self.conn, final_reading.WATER, meter_id, around[1][0]):
            begins.append(around[1][0])  # as in electricity (energy_provider._between)
        value, exact, before, after = ec.reading_between(*around, t, begins)
        life = next((e for e in reversed(lives) if _began(e).timestamp() <= t), None)
        return BoundaryReading(meter_id, at, _dt(before[0]) if before else None, before[1] if before else None,
                               _dt(after[0]) if after else None, after[1] if after else None, value, exact, life["id"] if life else None,
                               _began(life) if life else None)

    def manual_readings(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[tuple[dt.datetime, int, str]]:
        rows = self.conn.execute("""SELECT read_at, value_ml, effect FROM water_meter_manual_readings WHERE meter_id = ? AND voided_at IS NULL
                                    AND read_at >= ? AND read_at < ? ORDER BY read_at""", (meter_id, _iso(start), _iso(end))).fetchall()
        return [(_parse_iso(r["read_at"]), int(r["value_ml"]), r["effect"]) for r in rows]

    def finals_not_counted(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[final_reading.NotCounted]:
        """METER-REPLACE-REFUSED-READING-2810: electricity's rule. The last reading before it is the one that was counted last."""
        out = []
        for r in final_reading.rows(self.conn, final_reading.WATER, meter_id, start, end):
            at = final_reading.when(r)
            last = self.store.reading_around(meter_id, int(at.timestamp()) - 1)[0]
            life = self.conn.execute("SELECT started_at FROM water_meter_epochs WHERE id = ?", (r["epoch_id"],)).fetchone()
            known = last is not None and life is not None and last[0] >= int(_parse_iso(life["started_at"]).timestamp())
            out.append(final_reading.NotCounted(at, int(r["value_ml"]) - last[1] if known and last is not None else None, r["effect_reason"] == final_reading.ABOVE_LIMIT))
        return final_reading.left_out(out)


def _began(epoch: sqlite3.Row) -> dt.datetime:
    """When a counter life of a meter began."""
    at = epoch["started_at"]
    return _parse_iso(at) if at.endswith("Z") else dt.datetime.fromisoformat(at)


def _dt(ts: int | None) -> dt.datetime | None:
    return dt.datetime.fromtimestamp(int(ts), dt.timezone.utc) if ts is not None else None


_OVERRIDE: dict[str, Any] = {}


def provider_for(conn: sqlite3.Connection, settings: Any) -> WaterReadings:
    """The provider for one request / job (tests may pin `now` through set_now)."""
    return WaterReadings(conn, wm.store_for(settings), now=_OVERRIDE.get("now"))


# test-only: test seam / test double - product code never calls it; used by tests/test_water_billing_s3.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def set_now(ts: float | None) -> None:
    """Tests: pin the provider's clock (the retention floor of the quarter-hour data)."""
    if ts is None:
        _OVERRIDE.pop("now", None)
    else:
        _OVERRIDE["now"] = ts


def stale_after(conn: sqlite3.Connection) -> dt.timedelta:
    try:
        return dt.timedelta(minutes=int(ws.value(conn, "water.stale_after_minutes")))
    except (sqlite3.Error, KeyError, TypeError, ValueError):
        return dt.timedelta(minutes=120)


def billed_through(conn: sqlite3.Connection, meter_id: str) -> int | None:
    """FIX-UTIL3-2571 (review CU4-10): the point up to which the issued / sent / paid water bills billed THIS meter (the latest
    `meters[].end.at` of the meter in their snapshots); None = never billed. A meter silent before a period end was billed to its last report."""
    marks = ",".join("?" * len(ISSUED_STATES))
    try:
        row = conn.execute(
            f"""SELECT MAX(json_extract(j.value, '$.end.at')) FROM water_bills b, json_each(b.snapshot_json, '$.meters') j
                WHERE b.state IN ({marks}) AND json_extract(j.value, '$.meter_id') = ?""", (*ISSUED_STATES, meter_id)).fetchone()
    except sqlite3.Error:
        return None
    if not row or not row[0]:
        return None
    from .timeutil import epoch_or_none

    ts = epoch_or_none(row[0])
    return int(ts) if ts is not None else None


def billed_until(conn: sqlite3.Connection, meter_id: str) -> int | None:
    """FIX-UTIL-A-2570 (review CU2-07): electricity's billed guard for water (energy_calibration.billed_until). The end (UTC epoch seconds) of
    the last issued / sent / paid water bill whose sealed snapshot contains the meter; None = never billed. A manual reading may not move
    volume between quarter-hours before it, and an undo that would do so is refused: an issued bill stays reproducible."""
    marks = ",".join("?" * len(ISSUED_STATES))
    try:
        row = conn.execute(
            f"""SELECT MAX(json_extract(b.snapshot_json, '$.period.end_utc')) FROM water_bills b
                WHERE b.state IN ({marks})
                  AND EXISTS (SELECT 1 FROM json_each(b.snapshot_json, '$.meters') j WHERE json_extract(j.value, '$.meter_id') = ?)""",
            (*ISSUED_STATES, meter_id),
        ).fetchone()
    except sqlite3.Error:
        return None
    if not row or not row[0]:
        return None
    from .timeutil import epoch_or_none

    ts = epoch_or_none(row[0])
    return int(ts) if ts is not None else None


# ====================================================================== customers (the shared card, water's view of it)

def water_accounts_of(conn: sqlite3.Connection, cid: str, only: frozenset[str] | None = None) -> list[sqlite3.Row]:
    mine, args = among("id", only)
    return by_name(conn.execute(f"SELECT id, name, status FROM water_accounts WHERE customer_id = ? AND deleted_at IS NULL{mine}", (cid, *args)).fetchall(), "name")


def customer_dict(conn: sqlite3.Connection, row: sqlite3.Row, contact: bool, money: bool, only: frozenset[str] | None = None,
                  only_energy: frozenset[str] | None = None) -> dict[str, Any]:
    """The shared customer card as the water screens show it: the water accounts count, the open water balance (money only). `only`,
    `only_energy`: the accounts that are counted (services/customer_span.py); None: all."""
    out = eb.customer_dict(conn, row, contact, only_energy)
    out["energy_account_count"] = out.pop("account_count")
    out["account_count"] = len(water_accounts_of(conn, row["id"], only))
    if money:
        mine, args = among("account_id", only)
        billed = conn.execute(f"SELECT b.id, b.state, b.total, b.replaces_bill_id FROM water_bills b WHERE b.customer_id = ? AND {bl.to_count(KIND)}{mine}",
                              (row["id"], *args)).fetchall()
        sums = bl.balances(KIND, conn, billed).values()
        out["open_balance"] = str(px.r2(sum((b.left for b in sums if b.waits), Decimal("0.00"))))
        out.update(bl.both_sides(b.difference for b in sums if b.difference is not None))
        out.update(bl.traces(bl.refunds_marked(KIND, conn, billed).values(), bl.paid_voided(KIND, conn, billed).values()))
    return out


def delete_customer(conn: sqlite3.Connection, cid: str, base_revision: int) -> dict[str, int]:
    """The shared delete (energy_billing.delete_customer also refuses while a water account exists)."""
    eb.get_customer(conn, cid)
    if water_accounts_of(conn, cid):
        raise conflict("customer_has_accounts", "ללקוח יש קבוצות מונים פעילות. יש להעביר או למחוק אותן קודם.")
    return eb.delete_customer(conn, cid, base_revision)


# ====================================================================== tariffs (water + sewage per m3)

@dataclass(frozen=True)
class WaterPrice:
    id: str
    effective_from: dt.date
    water: Decimal
    sewage: Decimal
    mode: str


def parse_component(value: Any, field: str, *, allow_zero: bool) -> Decimal:
    """A price per m3 as typed: at most 4 decimals, at most 1000; > 0 for water, >= 0 for sewage."""
    try:
        d = Decimal(str(value).strip())
    except (InvalidOperation, AttributeError):
        d = Decimal("NaN")
    ok = d.is_finite() and (d >= 0 if allow_zero else d > 0) and d <= 1000 and d == d.quantize(px.Q4)
    if not ok:
        raise ApiError(422, "validation", "המחיר חייב להיות מספר " + ("אי-שלילי" if allow_zero else "חיובי") + " עם עד 4 ספרות אחרי הנקודה.",
                       details={"fields": [field], "message_en": "The price must be a number with up to 4 decimals."})
    return d.quantize(px.Q4)


def get_tariff(conn: sqlite3.Connection, tid: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM water_tariffs WHERE id = ? AND deleted_at IS NULL", (tid,)).fetchone()
    if not row:
        raise not_found("התעריף לא נמצא.")
    return row


def price_versions(conn: sqlite3.Connection, tid: str) -> list[WaterPrice]:
    return [WaterPrice(r["id"], _date(r["effective_from"]), Decimal(r["water_price"]), Decimal(r["sewage_price"]), r["price_mode"])
            for r in conn.execute("SELECT * FROM water_tariff_versions WHERE tariff_id = ? ORDER BY effective_from", (tid,)).fetchall()]


def _inc_vat(water: Decimal, sewage: Decimal, mode: str, rate: Decimal | None) -> str | None:
    if rate is None:
        return None
    unit = water + sewage
    return str(px.r2(unit if mode == "inc_vat" else unit * (1 + rate / px.HUNDRED)))


def tariff_dict(conn: sqlite3.Connection, row: sqlite3.Row, today: dt.date, sealed: set[str] | None = None) -> dict[str, Any]:
    """`sealed`: the locked version ids when the caller lists many tariffs (FIX-UTIL-A-2570, review CU2-27 c: computed once per request,
    not once per tariff - 20 tariffs x 2,000 bills was 40,000 JSON parses per listing)."""
    vat = px.in_force(vat_rates(conn), today)
    sealed = _sealed_version_ids(conn) if sealed is None else sealed
    vs = [{"id": v.id, "effective_from": v.effective_from.isoformat(), "water_price": str(v.water), "sewage_price": str(v.sewage), "price_mode": v.mode,
           "price_inc_vat": _inc_vat(v.water, v.sewage, v.mode, vat.rate if vat else None), "locked": v.id in sealed}
          for v in price_versions(conn, row["id"])]
    cur = None
    for v in vs:
        if v["effective_from"] <= today.isoformat():
            cur = v
    used = conn.execute("SELECT COUNT(*) FROM water_accounts WHERE tariff_id = ? AND deleted_at IS NULL", (row["id"],)).fetchone()[0]
    return {"id": row["id"], "name": row["name"], "currency": row["currency"], "versions": vs, "current": cur, "used_by": used,
            "vat_rate_percent": px.pct_str(vat.rate) if vat else None}


def sealed_version_ids(conn: sqlite3.Connection) -> set[str]:
    return _sealed_version_ids(conn)


def _sealed_version_ids(conn: sqlite3.Connection) -> set[str]:
    out: set[str] = set()
    for (snap,) in conn.execute("SELECT snapshot_json FROM water_bills WHERE number IS NOT NULL").fetchall():
        try:
            out |= {ln.get("tariff_version_id") for ln in (json.loads(snap).get("lines") or [])}
        except ValueError:
            continue
    return out


def create_tariff(conn: sqlite3.Connection, actor_id: str | None, name: str, effective_from: dt.date, water: Decimal, sewage: Decimal, mode: str) -> str:
    tid = new_id()
    now = now_iso()
    conn.execute("INSERT INTO water_tariffs(id, name, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", (tid, name.strip(), actor_id, now, now))
    add_version(conn, tid, actor_id, effective_from, water, sewage, mode)
    return tid


def add_version(conn: sqlite3.Connection, tid: str, actor_id: str | None, effective_from: dt.date, water: Decimal, sewage: Decimal, mode: str) -> str:
    if conn.execute("SELECT 1 FROM water_tariff_versions WHERE tariff_id = ? AND effective_from = ?", (tid, effective_from.isoformat())).fetchone():
        raise conflict("version_exists", "כבר קיים מחיר מאותו תאריך.")
    vid = new_id()
    conn.execute("""INSERT INTO water_tariff_versions(id, tariff_id, effective_from, water_price, sewage_price, price_mode, created_by, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)""", (vid, tid, effective_from.isoformat(), str(water), str(sewage), mode, actor_id, now_iso()))
    conn.execute("UPDATE water_tariffs SET updated_at = ? WHERE id = ?", (now_iso(), tid))
    return vid


def _version_row(conn: sqlite3.Connection, tid: str, vid: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM water_tariff_versions WHERE id = ? AND tariff_id = ?", (vid, tid)).fetchone()
    if not row:
        raise not_found("גרסת המחיר לא נמצאה.")
    return row


def update_version(conn: sqlite3.Connection, tid: str, vid: str, effective_from: dt.date, water: Decimal, sewage: Decimal, mode: str,
                   base: dict[str, Any] | None = None) -> int:
    """Correct a version no issued bill used (a sealed bill never changes: such a version is locked; add a later version instead).
    Returns the number of draft bills that should be recalculated (the caller recomputes them).

    FIX-UTIL-A-2570 (review CU2-24), electricity's two other guards: (1) moving the date EARLIER reprices days that the previous version
    priced - refused when an issued bill of the tariff covers any of them (its later corrections would be repriced silently); (2) `base` =
    the values the editor saw - a mismatch is a `revision_conflict` (two managers editing the same version: no silent last write)."""
    row = _version_row(conn, tid, vid)
    if vid in _sealed_version_ids(conn):
        raise conflict("tariff_period_sealed", "חשבונות שכבר הונפקו נשענים על המחיר הזה ולא ניתן לתקן אותו. הוסיפו מחיר חדש מתאריך מאוחר יותר.")
    if base is not None and (base.get("effective_from") != row["effective_from"] or base.get("price_mode") != row["price_mode"]
                             or _dec_or_none(base.get("water_price")) != Decimal(row["water_price"])
                             or _dec_or_none(base.get("sewage_price")) != Decimal(row["sewage_price"])):
        raise conflict("revision_conflict", "המחיר שונה בינתיים. יש לרענן ולנסות שוב.")
    old_from = row["effective_from"]
    if effective_from.isoformat() < old_from:
        sealed = conn.execute("""SELECT 1 FROM water_bills WHERE number IS NOT NULL AND json_extract(snapshot_json, '$.account.tariff.id') = ?
                                 AND period_start < ? AND period_end > ? LIMIT 1""", (tid, old_from, effective_from.isoformat())).fetchone()
        if sealed:
            raise conflict("tariff_period_sealed", "חשבונות שכבר הונפקו נשענים על המחיר הזה ולא ניתן לתקן אותו. הוסיפו מחיר חדש מתאריך מאוחר יותר.")
    clash = conn.execute("SELECT 1 FROM water_tariff_versions WHERE tariff_id = ? AND effective_from = ? AND id != ?", (tid, effective_from.isoformat(), vid)).fetchone()
    if clash:
        raise conflict("version_exists", "כבר קיים מחיר מהתאריך הזה. יש לערוך אותו במקום.")
    conn.execute("UPDATE water_tariff_versions SET effective_from = ?, water_price = ?, sewage_price = ?, price_mode = ? WHERE id = ?",
                 (effective_from.isoformat(), str(water), str(sewage), mode, vid))
    conn.execute("UPDATE water_tariffs SET updated_at = ? WHERE id = ?", (now_iso(), tid))
    return len(drafts_on_tariff(conn, tid))


def _dec_or_none(v: Any) -> Decimal | None:
    try:
        return Decimal(str(v).strip()) if v is not None else None
    except InvalidOperation:
        return None


def drafts_on_tariff(conn: sqlite3.Connection, tid: str) -> list[sqlite3.Row]:
    return conn.execute("""SELECT b.* FROM water_bills b JOIN water_accounts a ON a.id = b.account_id
                           WHERE b.state = 'draft' AND a.tariff_id = ? AND a.deleted_at IS NULL""", (tid,)).fetchall()


def delete_version(conn: sqlite3.Connection, tid: str, vid: str) -> None:
    _version_row(conn, tid, vid)
    if conn.execute("SELECT COUNT(*) FROM water_tariff_versions WHERE tariff_id = ?", (tid,)).fetchone()[0] <= 1:
        raise conflict("tariff_in_use", "זה המחיר היחיד של התעריף.")
    if vid in _sealed_version_ids(conn):
        raise conflict("tariff_in_use", "המחיר שימש בחשבון שהונפק ואינו ניתן למחיקה.")
    conn.execute("DELETE FROM water_tariff_versions WHERE id = ?", (vid,))


def delete_tariff(conn: sqlite3.Connection, tid: str) -> None:
    get_tariff(conn, tid)
    if conn.execute("SELECT 1 FROM water_accounts WHERE tariff_id = ? AND deleted_at IS NULL LIMIT 1", (tid,)).fetchone():
        raise conflict("tariff_in_use", "התעריף משמש קבוצת מונים פעילה.")
    conn.execute("UPDATE water_tariffs SET deleted_at = ?, updated_at = ? WHERE id = ?", (now_iso(), now_iso(), tid))


# ====================================================================== accounts

def get_account(conn: sqlite3.Connection, aid: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM water_accounts WHERE id = ? AND deleted_at IS NULL", (aid,)).fetchone()
    if not row:
        raise not_found("קבוצת המונים לא נמצאה.")
    return row


def get_account_any(conn: sqlite3.Connection, aid: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM water_accounts WHERE id = ?", (aid,)).fetchone()
    if not row:
        raise not_found("קבוצת המונים לא נמצאה.")
    return row


def _account_fields(conn: sqlite3.Connection, provider: WaterReadings, body: dict[str, Any], current: sqlite3.Row | None, installation_tz: str) -> dict[str, Any]:
    f: dict[str, Any] = {}
    if body.get("name") is not None:
        f["name"] = body["name"].strip()
    if body.get("customer_id") is not None:
        eb.get_customer(conn, body["customer_id"])
        f["customer_id"] = body["customer_id"]
    if body.get("tariff_id") is not None:
        get_tariff(conn, body["tariff_id"])
        f["tariff_id"] = body["tariff_id"]
    if body.get("formula") is not None:
        try:
            comp = eb.formula_from_input(provider, body["formula"])
        except fx.FormulaError as e:
            raise eb.formula_error(e) from None
        f["formula_json"] = fx.dumps(comp.ast)
        f["_meters"] = comp.meter_ids
    for k in ("period_months", "period_anchor_day", "period_anchor_month", "auto_mode", "status"):
        if body.get(k) is not None:
            f[k] = body[k]
    if body.get("first_period_start") is not None:
        v = body["first_period_start"]
        f["first_period_start"] = v.isoformat() if isinstance(v, dt.date) else v
    if body.get("timezone") is not None:
        if not per.valid_zone(body["timezone"]):
            raise _err(422, "validation", "אזור זמן לא מוכר.", fields=["timezone"])
        f["timezone"] = body["timezone"]
    elif current is None:
        f["timezone"] = installation_tz
    return f


def create_account(conn: sqlite3.Connection, provider: WaterReadings, actor_id: str | None, body: dict[str, Any], installation_tz: str) -> str:
    f = _account_fields(conn, provider, body, None, installation_tz)
    for k in ("name", "customer_id", "tariff_id", "formula_json", "period_months", "period_anchor_day", "first_period_start"):
        if k not in f:
            raise _err(422, "validation", "חסר שדה חובה.", fields=[k])
    account_span.refuse_second(conn, KIND.name, None, f)  # CUSTOMER-TURNOVER-2780
    aid = new_id()
    now = now_iso()
    meters = f.pop("_meters")
    conn.execute(
        """INSERT INTO water_accounts(id, name, customer_id, formula_json, tariff_id, period_months, period_anchor_day, period_anchor_month,
             first_period_start, timezone, auto_mode, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)""",
        (aid, f["name"], f["customer_id"], f["formula_json"], f["tariff_id"], f["period_months"], f["period_anchor_day"], f.get("period_anchor_month", 1),
         f["first_period_start"], f["timezone"], f.get("auto_mode", "draft"), actor_id, now, now))
    _set_meters(conn, aid, meters)
    return aid


def _set_meters(conn: sqlite3.Connection, aid: str, meters: list[str]) -> None:
    conn.execute("DELETE FROM water_account_meters WHERE account_id = ?", (aid,))
    conn.executemany("INSERT INTO water_account_meters(account_id, meter_id) VALUES (?, ?)", [(aid, m) for m in meters])


def update_account(conn: sqlite3.Connection, provider: WaterReadings, aid: str, body: dict[str, Any], installation_tz: str) -> list[str]:
    row = get_account(conn, aid)
    if body["base_revision"] != row["revision"]:
        raise conflict("revision_conflict", "קבוצת המונים השתנתה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["revision"])
    f = _account_fields(conn, provider, body, row, installation_tz)
    meters = f.pop("_meters", None)
    bl.guard_cycle_change(KIND, conn, row, f)  # DATA-RULES-2540 (review D-01): a cycle change never leaves days unbilled
    account_span.refuse_change(conn, KIND.name, row, f)  # CUSTOMER-TURNOVER-2780
    account_span.refuse_second(conn, KIND.name, row, f)
    changed = account_span.edited(conn, KIND.name, row, f, now_utc())
    if f:
        sets = ", ".join(f"{k} = ?" for k in f)
        conn.execute(f"UPDATE water_accounts SET {sets}, revision = revision + 1, updated_at = ? WHERE id = ?", (*f.values(), now_iso(), aid))
        account_span.moved(conn, KIND.name, row, changed, now_utc())
    if meters is not None:
        _set_meters(conn, aid, meters)
    return changed


def delete_account(conn: sqlite3.Connection, aid: str, base_revision: int) -> int:
    row = get_account(conn, aid)
    if base_revision != row["revision"]:
        raise conflict("revision_conflict", "קבוצת המונים השתנתה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["revision"])
    drafts = conn.execute("DELETE FROM water_bills WHERE account_id = ? AND state = 'draft'", (aid,)).rowcount
    conn.execute("UPDATE water_accounts SET deleted_at = ?, revision = revision + 1, updated_at = ? WHERE id = ?", (now_iso(), now_iso(), aid))
    conn.execute("DELETE FROM water_account_meters WHERE account_id = ?", (aid,))
    return drafts


def meters_in_use(conn: sqlite3.Connection, meter_id: str) -> list[str]:
    """Names of the live accounts whose formula uses the meter (the retire guard, `meter_in_use`)."""
    return [r["name"] for r in by_name(conn.execute("""SELECT a.id, a.name FROM water_account_meters m JOIN water_accounts a ON a.id = m.account_id
                                                       WHERE m.meter_id = ? AND a.deleted_at IS NULL""", (meter_id,)).fetchall(), "name")]


def account_dict(conn: sqlite3.Connection, provider: WaterReadings, row: sqlite3.Row, money: bool) -> dict[str, Any]:
    return account_dicts(conn, provider, [row], money)[0]


@dataclass
class _Shared:
    """What the accounts of a list have in common, read once for all of them."""
    names: dict[str, str]
    stale: set[str]
    tariffs: dict[str, tuple[sqlite3.Row | None, list[WaterPrice]]]
    vat: list[px.VatRate]


def account_dicts(conn: sqlite3.Connection, provider: WaterReadings, rows: Sequence[sqlite3.Row], money: bool) -> list[dict[str, Any]]:
    """The accounts of a list (CUSTOMERS-SPEED-2790), the counters opened once."""
    if not rows:
        return []
    meters = {m for r in rows for m in fx.meter_ids(json.loads(r["formula_json"]))}
    tariffs = {t: (conn.execute("SELECT id, name FROM water_tariffs WHERE id = ?", (t,)).fetchone(), price_versions(conn, t) if money else []) for t in {r["tariff_id"] for r in rows}}
    shared = _Shared(eb.meter_names(provider), _stale(conn, provider, meters), tariffs, vat_rates(conn) if money else [])
    return [_account_dict(conn, provider, r, money, shared) for r in rows]


def _account_dict(conn: sqlite3.Connection, provider: WaterReadings, row: sqlite3.Row, money: bool, shared: _Shared) -> dict[str, Any]:
    cust = conn.execute("SELECT id, customer_number, name, address FROM energy_customers WHERE id = ?", (row["customer_id"],)).fetchone()
    tar, prices = shared.tariffs[row["tariff_id"]]
    tariff: dict[str, Any] = {"id": row["tariff_id"], "name": tar["name"] if tar else ""}
    today = per.local_date(now_utc(), row["timezone"])
    if money:
        cur = _in_force(prices, today)
        vat = px.in_force(shared.vat, today)
        tariff.update({"water_price": str(cur.water) if cur else None, "sewage_price": str(cur.sewage) if cur else None, "price_mode": cur.mode if cur else None,
                       "vat_rate_percent": px.pct_str(vat.rate) if vat else None,
                       "price_inc_vat": _inc_vat(cur.water, cur.sewage, cur.mode, vat.rate if vat else None) if cur else None})
    c = eb.cycle_of(row)
    nxt = per.period_containing(c, max(today, c.first_start))
    last = conn.execute("SELECT * FROM water_bills WHERE account_id = ? ORDER BY period_end DESC, revision DESC, created_at DESC LIMIT 1", (row["id"],)).fetchone()
    ast = json.loads(row["formula_json"])
    return {
        "id": row["id"], "name": row["name"],
        "customer": {"id": cust["id"], "customer_number": cust["customer_number"], "name": cust["name"], "address": cust["address"]} if cust else None,
        "formula": eb.formula_api(provider, ast, shared.names),
        "tariff": tariff,
        "period_months": row["period_months"], "period_anchor_day": row["period_anchor_day"], "period_anchor_month": row["period_anchor_month"],
        "first_period_start": row["first_period_start"], "timezone": row["timezone"], "auto_mode": row["auto_mode"], "status": row["status"],
        "revision": row["revision"], "created_at": row["created_at"], "updated_at": row["updated_at"],
        "next_period": nxt.as_api() if nxt else None,
        "last_bill": bill_summary(conn, last, money) if last else None,
        "stale_meters": [{"meter_id": m, "name": shared.names.get(m, m)} for m in fx.meter_ids(ast) if m in shared.stale],
    }


def _in_force(items: list[WaterPrice], day: dt.date) -> WaterPrice | None:
    best = None
    for it in items:
        if it.effective_from <= day and (best is None or it.effective_from > best.effective_from):
            best = it
    return best


def _is_stale(conn: sqlite3.Connection, provider: WaterReadings, meter_id: str) -> bool:
    return bool(_stale(conn, provider, {meter_id}))


def _stale(conn: sqlite3.Connection, provider: WaterReadings, meter_ids: set[str]) -> set[str]:
    """Those that did not report for `stale_after`, or ever."""
    last, since = provider.last_reports(meter_ids), now_utc() - stale_after(conn)
    return {m for m in meter_ids if (at := last.get(m)) is None or at < since}


# ====================================================================== the computation

@dataclass
class Computed:
    snapshot: dict[str, Any]
    m3: str
    total: str
    readings: bill_readings.Readings = field(default_factory=bill_readings.Readings)  # what was unusual in them: whoever keeps or issues this has it
    removals: Sequence[bill_removed.Removal] = ()  # what was taken off in it


def _line(piece: px.Piece, component: str, m3_exact: Decimal, price: Decimal) -> dict[str, Any]:
    """One charge line, the electricity rounding (energy_pricing.line) with the quantity in m3 to 3 places."""
    qty = px.r3(m3_exact)
    rate = piece.vat.rate
    if piece.price.mode == "ex_vat":
        amount = px.r2(qty * price)
        vat = px.r2(amount * rate / px.HUNDRED)
        total = amount + vat
        unit = px.r4(price)
    else:
        total = px.r2(qty * price)
        amount = px.r2(total / (1 + rate / px.HUNDRED))
        vat = total - amount
        unit = px.r4(price / (1 + rate / px.HUNDRED))
    return {"component": component, "label_he": COMPONENT_HE[component], "from": piece.start.isoformat(), "to": (piece.end - dt.timedelta(days=1)).isoformat(),
            "m3": str(qty), "price_entered": str(price), "price_mode": piece.price.mode, "unit_price_ex_vat": str(unit), "amount_ex_vat": str(amount),
            "vat_rate_percent": px.pct_str(rate), "vat_amount": str(vat), "total": str(total), "tariff_version_id": piece.price.id, "vat_rate_id": piece.vat.id}


def _totals(lines: list[dict[str, Any]]) -> dict[str, Any]:
    z = Decimal("0.00")
    qty = sum((Decimal(ln["m3"]) for ln in lines if ln["component"] == "water"), Decimal("0.000"))
    amount = sum((Decimal(ln["amount_ex_vat"]) for ln in lines), z)
    vat = sum((Decimal(ln["vat_amount"]) for ln in lines), z)
    total = sum((Decimal(ln["total"]) for ln in lines), z)
    by_comp = {c: str(px.r2(sum((Decimal(ln["amount_ex_vat"]) for ln in lines if ln["component"] == c), z))) for c in ("water", "sewage")}
    breakdown: dict[str, dict[str, Decimal]] = {}
    for ln in lines:
        b = breakdown.setdefault(ln["vat_rate_percent"], {"base": z, "vat": z})
        b["base"] += Decimal(ln["amount_ex_vat"])
        b["vat"] += Decimal(ln["vat_amount"])
    return {"currency": "ILS", "m3": str(px.r3(qty)), "amount_ex_vat": str(px.r2(amount)), "vat_amount": str(px.r2(vat)), "total": str(px.r2(total)),
            "by_component_ex_vat": by_comp,
            "vat_breakdown": [{"rate_percent": k, "base": str(px.r2(v["base"])), "vat": str(px.r2(v["vat"]))} for k, v in breakdown.items()],
            "price_mode_note_he": "המחיר נקבע כולל מע״מ" if any(ln["price_mode"] == "inc_vat" for ln in lines) else None}


# test-only: no product caller; the name is read only by tests: tests/test_bill_ledger_lifecycle_b.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def _prev_bill(conn: sqlite3.Connection, aid: str, start: dt.date) -> sqlite3.Row | None:
    return bl.prev_bill(KIND, conn, aid, start)


def _carried_from(conn: sqlite3.Connection, aid: str, period: per.Period, w_start: dt.datetime) -> dict[str, dt.datetime]:
    return bl.carried_from(KIND, conn, aid, period, w_start)


def _end_caps(conn: sqlite3.Connection, aid: str, period: per.Period, replaces: sqlite3.Row | None, w_end: dt.datetime) -> dict[str, dt.datetime]:
    """A correction of a bill that already has a successor keeps the original's per-meter end points (never billed twice)."""
    return bl.end_caps(KIND, conn, aid, period, replaces, w_end)


def _reading(v: Decimal | None) -> str | None:
    return s3(m3(v)) if v is not None else None


def compute(conn: sqlite3.Connection, provider: WaterReadings, account: sqlite3.Row, period: per.Period, *, origin: str = "manual",
            replaces: sqlite3.Row | None = None, bill_id: str | None = None, now: dt.datetime | None = None, final: bool = False, until: dt.datetime | None = None,
            removals: Sequence[bill_removed.Removal] | None = None) -> Computed:
    """The draft snapshot of `account` for `period`: per price / VAT piece, the formula over the meters' measured m3, a water line and
    (when the sewage price is not 0) a sewage line, then VAT. Raises ApiError: formula_invalid / formula_negative / tariff_missing /
    vat_missing. Reads only. `final` and `until`: as in energy_billing.compute."""
    now = now or now_utc()
    final = final or account_span.of(conn, KIND.name, account["id"]).ends_with(period)
    tz = account["timezone"]
    customer = conn.execute("SELECT * FROM energy_customers WHERE id = ?", (bl.customer_of(account, replaces),)).fetchone()
    tariff = conn.execute("SELECT * FROM water_tariffs WHERE id = ?", (account["tariff_id"],)).fetchone()
    settings = read_settings(conn)
    tell_silent = bill_catch_up.tells_silent(KIND, conn)
    catch_up, first = bill_catch_up.choice(KIND, conn), bill_removed.first(KIND, conn, account["id"], period.start)
    customer = bl.details_of(account, customer)
    names_all = eb.meter_names(provider)
    try:
        comp = fx.compile_formula(json.loads(account["formula_json"]), known=names_all.keys())
    except fx.FormulaError as e:
        raise eb.formula_error(e) from None
    w_start, w_end = account_span.edges(conn, KIND.name, account, period)
    w_end = until or w_end
    prices = bl.prices_kept(KIND, conn, account, period, w_end, price_versions(conn, account["tariff_id"]))
    sewage_of = {p.id: p.sewage for p in prices}
    try:
        pieces = px.pieces(period.start, period.end, [px.PriceVersion(p.id, p.effective_from, p.water, p.mode) for p in prices], vat_rates(conn))
    except px.MissingRate as e:
        msg = "אין מחיר מים בתוקף לתאריך " if e.code == "tariff_missing" else "אין שיעור מע״מ בתוקף לתאריך "
        raise _err(422, e.code, msg + _fmt_date(e.day) + ".", date=e.day.isoformat()) from None
    bounds = [w_start, *(per.local_midnight_utc(p.start, tz) for p in pieces[1:]), w_end]
    carried = _carried_from(conn, account["id"], period, w_start)
    caps = _end_caps(conn, account["id"], period, replaces, w_end)
    if removals is None:
        removals = bill_removed.of(KIND, conn, account["id"], period, bill_id, replaces, provider)
    taken = bill_removed.elsewhere(KIND, conn, account["id"], bill_id, replaces["id"] if replaces is not None else None)
    windows: dict[str, MeterWindow] = {}
    for mid in comp.meter_ids:
        try:
            windows[mid] = meter_window(provider, mid, bounds, carried.get(mid), caps.get(mid), removals=removals, next_goes_on=not final)
        except ValueError:
            raise eb.edge_needs_intervals(mid) from None  # CAL-BILL-2580 (CU4-09): a clear 422, never an unhandled 500
    lines: list[dict[str, Any]] = []
    for i, piece in enumerate(pieces):
        exact = m3(comp.evaluate({mid: windows[mid].pieces_wh[i] for mid in comp.meter_ids}))
        if px.r3(exact) < 0:
            last = piece.end - dt.timedelta(days=1)
            found = eb.negative_by_gap(provider, comp, names_all, windows, comp.evaluate({mid: windows[mid].pieces_wh[i] for mid in comp.meter_ids}), eb.part_of(i, comp, windows), [(bounds[i], bounds[i + 1])], tz,
                                       {"from": piece.start.isoformat(), "to": last.isoformat()}, m3=s3(exact))
            if found is not None:
                raise found
            raise _err(422, "formula_negative", "התוצאה של נוסחת החישוב שלילית בתקופה " + _fmt_date(piece.start) + " - " + _fmt_date(last)
                       + ". יש לתקן את הנוסחה או את המונים.", period={"from": piece.start.isoformat(), "to": last.isoformat()}, m3=s3(exact))
        lines.append(_line(piece, "water", exact, piece.price.price))
        sewage = sewage_of.get(piece.price.id, Decimal(0))
        if sewage > 0:
            lines.append(_line(piece, "sewage", exact, sewage))
    totals = _totals(lines)
    notes: list[dict[str, Any]] = eb.hour_notes(period, w_start, w_end, tz, final)
    meters_out: list[dict[str, Any]] = []
    stale = stale_after(conn)
    opened = eb.opened_late(provider, comp, windows, w_start)
    for mid in fx.listed(comp, names_all):
        w = windows[mid]
        name = names_all.get(mid, mid)
        cons = m3(w.wh)
        held = is_held(provider, mid)
        patience = dt.timedelta(0) if held else stale  # METER-FALSE-READING-2790
        coef = comp.coefficients[mid]
        last_report = provider.last_report_at(mid)
        known_to = data_until(provider, mid)
        if known_to is None or (last_report is not None and last_report > known_to and not held):
            known_to = last_report
        manual = provider.manual_readings(mid, w.start.at, w_end + dt.timedelta(seconds=1))
        start_kind = w.start.kind
        if start_kind == "reading" and any(at == w.start.at and effect == "allocation" for at, _v, effect in manual):
            start_kind = "manual"  # typed for the first moment: a corrected bill may replace it (OPENING-READING-CORRECTED-2830)
        meters_out.append({
            "meter_id": mid, "name": name, "coefficient": fx._dec_str(coef),
            "start": {"at": _iso(w.start.at), "reading_m3": _reading(w.start.reading_wh), "kind": start_kind},
            "end": {"at": _iso(w.end.at), "reading_m3": _reading(w.end.reading_wh), "kind": w.end.kind},
            "consumption_m3": s3(cons), "contribution_m3": s3(cons * coef), "carried_in_m3": s3(m3(w.carried_in_wh)),
            "resets": [{"at": _iso(r)} for r in w.resets], "last_report_at": _iso(last_report),
            "reported_to_end": bool(known_to is not None and known_to >= w_end - patience),
            **({"removed": bill_removed.sealed(KIND, w.removed)} if w.removed else {}),
        })
        if w.start.kind == "pruned":  # CAL-BILL-2580 (CU4-04): raw readings pruned; the measured quarter-hour data are billed
            notes.append(eb.pruned_note(mid, name))
        elif mid in opened:
            notes.append(eb.subtracted_opening_note(mid, name, opened[mid], tz, tell_silent))
        elif w.start.kind == "first_reading":
            notes.append(eb.first_reading_note(mid, name, w.start.at, tz))
        notes.extend(eb.false_reading_note(provider, mid, name, w, eb.false_numbers(provider, mid, w)))
        # I18N-SYSNOTES-2631: catalogue notes (`text_he` as before + `text_i18n`; energy_billing.bill_note), the sentences shared with
        # the electricity bill from there
        if known_to is None or known_to < w_end - patience:
            notes.append(eb.not_reporting_note(mid, name, known_to, tz, final, coef < 0, tell_silent))
            if coef >= 0 and bill_part_measured.left_off(provider, mid, known_to, w_end):
                meters_out[-1]["stopped"] = True  # WATER-PART-MEASURED-HOLD-2830; one that is taken off waits for a reason of its own (`meter_silent`)
        if any(eff == "allocation" for _a, _v, eff in manual):
            at = next(a for a, _v, eff in manual if eff == "allocation")
            notes.append(eb.manual_reading_note(mid, name, at, tz))
        late = []
        if w.carried_in_wh > 0:
            late.append(eb.bill_note("carried_in", note("bill.carried_in_m3", amount=s3(m3(w.carried_in_wh)), name=name), meter_id=mid))
        bill_removed.tell_over(KIND, provider, w, w_start, taken)
        steps = [*late, *eb.reset_notes(mid, name, w, tz, "m3", lambda ml: s3(m3(Decimal(ml))), "bill.meter_reset_or_replaced"),
                 *eb.jump_notes(mid, name, w, tz, "m3", lambda ml: s3(m3(Decimal(ml))), bill_catch_up.found(provider, mid, w.jumps, w.start.at, w.end.at, first, catch_up.tell), catch_up.tell),
                 *eb.final_notes(provider, mid, name, w, tz, "m3", lambda ml: s3(m3(Decimal(ml))))]
        notes += [*steps, *eb.subtracted_note(mid, name, coef, steps)]
        notes.extend(eb.removed_notes(KIND, mid, name, w, tz))
    if len(pieces) > 1:
        notes.append(eb.period_split_note(pieces))
    terms = settings["payment_terms"]
    names = {mid: names_all.get(mid, mid) for mid in comp.meter_ids}
    biz = dict(settings["business"])
    biz["logo"] = settings["logo"]
    before = bl.paid_before(KIND, conn, replaces, totals["total"], settings["paid_correction_to_pay"])
    said = bl.sentence(before.get("paid_before"))  # what is sealed into this bill, not the setting: without a difference it asks for nothing
    if said:  # first, so that it is never the one that has no place left
        notes.insert(0, eb.bill_note("paid_before", said[0], text_in=said[1]))
    off = bill_credit.expected(KIND, conn, settings, customer["id"], totals["total"], replaces)
    snapshot = {
        "schema": SCHEMA, "medium": "water",
        "doc": {"title_he": "חשבון סופי לצריכת מים ודרישת תשלום" if final else "חשבון צריכת מים ודרישת תשלום", "subtitle_he": "אינו חשבונית מס", "is_tax_invoice": False},
        "bill": {"id": bill_id, "number": None, "revision": (replaces["revision"] + 1) if replaces is not None else 1,
                 "replaces": {"bill_id": replaces["id"], "number": replaces["number"]} if replaces is not None else None,
                 "state": "draft", "origin": origin, "issue_date": None, "due_date": None,
                 "expected_due_date": px.due_date(per.local_date(now, tz), terms).isoformat(), "payment_terms": terms, "issued_at": None, "issued_by": None},
        "period": {"from": period.start.isoformat(), "to": period.last_day.isoformat(), "end_exclusive": period.end.isoformat(), "days": period.days,
                   "timezone": tz, "start_utc": _iso(w_start), "end_utc": _iso(w_end), **eb.hours_of(period, w_start, w_end, tz)},
        "business": biz,
        "customer": {"id": customer["id"], "customer_number": customer["customer_number"], "name": customer["name"],
                     **{k: customer[k] for k in ("address", "phone", "email", "tax_id")}},
        "account": {"id": account["id"], "name": account["name"], "tariff": {"id": tariff["id"], "name": tariff["name"]},
                    "formula": {"ast": comp.ast, "text": fx.to_text(comp.ast, names), "sentence_he": fx.sentence_he(comp.ast, names)}},
        "meters": meters_out, "lines": lines, "totals": totals, "notes": eb.kept_notes(notes, MAX_NOTES),
        "rounding": {"rule": "half_up", "m3_places": 3, "unit_price_places": 4, "money_places": 2, "order": "per_line_then_sum", "vat": "per_line"},
        "meta": {"engine": ENGINE, "software_version": __version__, "computed_at": _iso(now)},
        **how_to_pay.for_paper(settings, off["credit"]["to_pay"] if off else totals["total"], bool(before) and not said), **before, **off,
    }
    return Computed(snapshot, totals["m3"], totals["total"], bill_readings.read(KIND, provider, snapshot, elsewhere=taken, first=first, hold_catch_up=catch_up.hold), removals)


# ====================================================================== status and history for the account page

def account_status(conn: sqlite3.Connection, provider: WaterReadings, acc: sqlite3.Row, money: bool) -> dict[str, Any]:
    """The open period so far: each meter of the formula with its opening and current reading, its consumption and whether it reports
    (a stale meter is not counted until it reports again - the electricity rule; the account says so)."""
    now = now_utc()
    tz = acc["timezone"]
    c = eb.cycle_of(acc)
    today = per.local_date(now, tz)
    p = per.period_containing(c, max(today, c.first_start))
    out: dict[str, Any] = {"period": p.as_api() if p else None, "day_of_period": None, "days": None, "m3_so_far": None, "meters": [], "stale": [],
                           **bill_gaps.status(KIND, conn, acc, money, provider, now)}
    if account_span.of(conn, KIND.name, acc["id"]).over(now, tz):  # CUSTOMER-TURNOVER-2780: the meter counts for the next customer now
        out["period"] = p = None
    if p is None:
        return out
    out["day_of_period"], out["days"] = min(p.days, (today - p.start).days + 1), p.days
    a, _end = account_span.edges(conn, KIND.name, acc, p)
    names = eb.meter_names(provider)
    try:
        comp = fx.compile_formula(json.loads(acc["formula_json"]), known=names.keys())
    except fx.FormulaError as e:
        raise eb.formula_error(e) from None
    carried = _carried_from(conn, acc["id"], p, a)
    off = bill_removed.before(KIND, conn, acc["id"], p.start, provider)
    values: dict[str, Decimal] = {}
    for mid in fx.listed(comp, names):
        w = meter_window(provider, mid, [a, max(a, now)], carried.get(mid), removals=off)
        values[mid] = w.wh
        stale = _is_stale(conn, provider, mid)
        cur = provider.reading_at(mid, now) if not stale else None
        last = provider.last_report_at(mid)
        out["meters"].append({"meter_id": mid, "name": names.get(mid, mid), "coefficient": fx._dec_str(comp.coefficients[mid]),
                              "start_m3": _reading(w.start.reading_wh), "current_m3": _reading(Decimal(cur.value_wh) if cur and cur.value_wh is not None else w.end.reading_wh),
                              "consumption_m3": s3(m3(w.wh)), "contribution_m3": s3(m3(w.wh) * comp.coefficients[mid]),
                              "reporting": not stale, "last_report_at": _iso(last)})
        if stale:
            out["stale"].append({"meter_id": mid, "name": names.get(mid, mid), "since": _iso(last)})
    total = m3(comp.evaluate(values))
    out["m3_so_far"] = s3(max(total, Decimal(0)))
    if out["day_of_period"]:
        out["m3_forecast"] = s3(max(total, Decimal(0)) / out["day_of_period"] * p.days)
    if money:
        cur = _in_force(price_versions(conn, acc["tariff_id"]), today)
        vat = px.in_force(vat_rates(conn), today)
        if cur and vat:
            out["amount_so_far"] = _amount_like_bill(Decimal(out["m3_so_far"]), cur, vat.rate)  # CU4-17: the bill's own rounding
            # UTIL-FOLLOWUPS-2580 (review CU2-28 d): the running amount is an ESTIMATE - today's price and VAT on the volume so far - and this
            # is the open period, which no bill covers yet (a bill is issued only after its period ended). The screens label it so; the bill
            # gives the amount.
            out["amount_estimate"] = True
    return out


def _amount_like_bill(m3_so_far: Decimal, price: WaterPrice, rate: Decimal) -> str:
    """CAL-BILL-2580 (CU4-17): the running "amount so far" rounded the way the bill rounds (`_line`: per component, the amount and its
    VAT each to agorot) - the old product of the volume and a unit price already rounded to agorot could be 0.50 ILS off the bill at
    100 m3. Still today's price and VAT on the volume so far (the screens call it an estimate)."""
    qty = px.r3(m3_so_far)
    total = Decimal("0.00")
    for p in (price.water, price.sewage):
        if p <= 0:
            continue
        if price.mode == "ex_vat":
            amount = px.r2(qty * p)
            total += amount + px.r2(amount * rate / px.HUNDRED)
        else:
            total += px.r2(qty * p)
    return str(px.r2(total))


def period_m3(conn: sqlite3.Connection, provider: WaterReadings, account: sqlite3.Row, p: per.Period, comp: fx.Compiled,
              sealed: dict[tuple[str, str], sqlite3.Row] | None = None, window: tuple[dt.datetime, dt.datetime] | None = None,
              removals: Sequence[bill_removed.Removal] | None = None) -> dict[str, Any]:
    """m3 of one period: from an issued bill of exactly that period, else from the store with the formula; missing stays null.
    `sealed`: the sealed bills already read for a list of periods (bill_ledger.period_bills, code review 04:F26). `window`, `removals`: as in period_kwh."""
    base = {"from": p.start.isoformat(), "to": p.last_day.isoformat()}
    if sealed is not None:
        row = sealed.get((p.start.isoformat(), p.end.isoformat()))
    else:
        row = conn.execute("SELECT m3 FROM water_bills WHERE account_id = ? AND period_start = ? AND period_end = ? AND state IN ('issued','sent','paid') ORDER BY revision DESC LIMIT 1",
                           (account["id"], p.start.isoformat(), p.end.isoformat())).fetchone()
    if row and row["m3"] is not None and window is None:
        return {**base, "m3": row["m3"], "status": "measured", "source": "bill"}
    a, b = window or account_span.edges(conn, KIND.name, account, p)
    if removals is None:
        removals = bill_removed.standing(KIND, conn, account["id"], p, provider)
    total, complete, got = Decimal(0), True, 0
    for mid, coef in comp.coefficients.items():
        try:
            c = between(provider, mid, a, b)
        except ValueError:
            continue
        if c.wh is None or c.coverage == "none":
            continue
        got += 1
        total += coef * bill_removed.without(removals, mid, int(c.wh), a, b)
        complete = complete and c.coverage == "full"
    if got == 0 or got < len(comp.coefficients) or total < 0:
        return {**base, "m3": None, "status": "missing", "source": None}
    return {**base, "m3": s3(m3(total)), "status": "measured" if complete else "partial", "source": "readings"}


def account_history(conn: sqlite3.Connection, provider: WaterReadings, account: sqlite3.Row, past: int, money: bool) -> dict[str, Any]:
    """m3 per billing period (ended periods and the open one marked partial), oldest first; each with its bill when there is one."""
    cycle = eb.cycle_of(account)
    today = per.local_date(now_utc(), account["timezone"])
    ref = per.period_containing(cycle, max(today, cycle.first_start))
    if ref is None:
        return {"periods": []}
    names = eb.meter_names(provider)
    try:
        comp = fx.compile_formula(json.loads(account["formula_json"]), known=names.keys())
    except (fx.FormulaError, ValueError):
        return {"periods": []}
    rows: list[dict[str, Any]] = []
    started = [p for p in per.previous_like(ref, cycle, past) + [ref] if p.start <= today]
    started = account_span.told_office(conn, KIND.name, account).clip(account_span.own(conn, KIND.name, account).clip(started))  # CUSTOMER-TURNOVER-2780
    sealed, shown, issued = bl.period_bills(KIND, conn, account["id"], started)  # one read of the account's bills, not two per period (04:F26)
    off = bill_removed.of_issued(conn, issued, provider)
    fixed = bl.after_payment(KIND, conn, shown.values()) if money else set()  # the payments behind the corrected bills once, not per period
    for p in started:
        entry = period_m3(conn, provider, account, p, comp, sealed, removals=off)
        if p.end > today:
            entry["status"] = "open"
        b = shown.get((p.start.isoformat(), p.end.isoformat()))
        entry["bill"] = bill_summary(conn, b, money, fixed) if b is not None else None
        rows.append(entry)
    while rows and rows[0]["m3"] is None and rows[0]["bill"] is None:
        rows.pop(0)
    return {"periods": rows}


# ====================================================================== bills

def get_bill(conn: sqlite3.Connection, bid: str) -> sqlite3.Row:
    return bl.get_bill(KIND, conn, bid)


def bill_actions(row: sqlite3.Row) -> list[str]:
    return {"draft": ["recalculate", "delete", "issue"], "issued": ["sent", "paid", "correct", "void"], "sent": ["paid", "correct", "void"],
            "paid": ["correct"]}.get(row["state"], [])


def bill_summary(conn: sqlite3.Connection, row: sqlite3.Row, money: bool = True, fixed: set[str] | None = None) -> dict[str, Any]:
    """`fixed`: what `bl.after_payment` said of a whole list of bills at once; None asks for this one."""
    acc = conn.execute("SELECT name FROM water_accounts WHERE id = ?", (row["account_id"],)).fetchone()
    snap_c = json.loads(row["snapshot_json"]).get("customer") or {}
    out = {"id": row["id"], "account_id": row["account_id"], "account_name": acc["name"] if acc else "",
           "customer": {"id": row["customer_id"], "customer_number": snap_c.get("customer_number"), "name": snap_c.get("name")},
           "number": row["number"], "revision": row["revision"], "state": row["state"], "origin": row["origin"],
           "period": {"from": row["period_start"], "to": (_date(row["period_end"]) - dt.timedelta(days=1)).isoformat()},
           "issue_date": row["issue_date"], "due_date": row["due_date"], "m3": row["m3"],
           "replaces_bill_id": row["replaces_bill_id"], "replaced_by_bill_id": row["replaced_by_bill_id"],
           "row_version": row["row_version"], "created_at": row["created_at"], "updated_at": row["updated_at"]}
    if money:
        out["total"] = row["total"]
        out.update(before_issue.waiting(KIND, conn, row))
        if row["id"] in (bl.after_payment(KIND, conn, [row]) if fixed is None else fixed):
            out["after_payment"] = True
    return out


def bill_dict(conn: sqlite3.Connection, row: sqlite3.Row, lang: str = DEFAULT_LANG) -> dict[str, Any]:
    """A water bill for the API: the sealed `snapshot` exactly as stored and, outside it, `notes` - its notes in the reader's language
    `lang` (I18N-SYSNOTES-2631, energy_billing.note_texts)."""
    out = bill_summary(conn, row)
    snapshot = json.loads(row["snapshot_json"])
    out.update({"snapshot": snapshot, "notes": eb.note_texts(snapshot.get("notes"), lang), "snapshot_sha256": row["snapshot_sha256"],
                "sent": {"at": row["sent_at"], "how": row["sent_how"], "note": row["sent_note"]} if row["sent_at"] else None,
                "paid": {"at": row["paid_at"], "reference": row["paid_ref"]} if row["paid_at"] else None,
                "void": {"at": row["voided_at"], "reason": row["void_reason"]} if row["state"] == "void" else None,
                "actions": bill_actions(row), "pdf": {"state": "ready", "error_code": None} if pdfseam.available() else {"state": "unavailable", "error_code": "pdf_unavailable"},
                **bill_payments.of(KIND, conn, row, snapshot), **bl.about_customer(KIND, conn, row)})
    return out


def _event(conn: sqlite3.Connection, bid: str, action: str, actor: Any | None, details: dict[str, Any] | None = None) -> None:
    bl.event(KIND, conn, bid, action, actor, details)


def _audit(conn: sqlite3.Connection, actor: Any | None, action: str, rid: str, request_id: str | None = None, details: dict[str, Any] | None = None) -> None:
    bl.audit(KIND, conn, actor, action, rid, request_id, details)


resolve_period = eb.resolve_period  # the account rows carry the same cycle columns


def overlapping(conn: sqlite3.Connection, aid: str, p: per.Period, exclude: tuple[str, ...] = ()) -> sqlite3.Row | None:
    return bl.overlapping(KIND, conn, aid, p, exclude)


def overlap_error(r: sqlite3.Row) -> ApiError:
    return bl.overlap_error(r)


def by_create_request(conn: sqlite3.Connection, client_request_id: str) -> sqlite3.Row | None:
    return bl.by_create_request(KIND, conn, client_request_id)


def insert_draft(conn: sqlite3.Connection, account: sqlite3.Row, p: per.Period, comp: Computed, *, actor: Any | None, origin: str,
                 request_id: str | None, client_request_id: str | None, replaces: sqlite3.Row | None = None) -> str:
    return bl.insert_draft(KIND, conn, account, p, comp, actor=actor, origin=origin, request_id=request_id, client_request_id=client_request_id,
                           replaces=replaces)


def store_recalculated(conn: sqlite3.Connection, bill: sqlite3.Row, comp: Computed, actor: Any | None, request_id: str | None, row_version: int) -> None:
    bl.store_recalculated(KIND, conn, bill, comp, actor, request_id, row_version)


def recompute_drafts(conn: sqlite3.Connection, provider: WaterReadings, tid: str, actor: Any | None, request_id: str | None) -> dict[str, Any]:
    """After a price correction: every draft on the tariff is recomputed (one savepoint each; a failure is reported, never a rollback)."""
    done, failed = 0, []
    for bill in drafts_on_tariff(conn, tid):
        conn.execute("SAVEPOINT water_recompute")
        try:
            acc = bl.owned(get_account(conn, bill["account_id"]), bill)
            p = per.Period(_date(bill["period_start"]), _date(bill["period_end"]))
            replaces = get_bill(conn, bill["replaces_bill_id"]) if bill["replaces_bill_id"] else None
            store_recalculated(conn, bill, compute(conn, provider, acc, p, origin=bill["origin"], replaces=replaces, bill_id=bill["id"]), actor, request_id, bill["row_version"])
            conn.execute("RELEASE SAVEPOINT water_recompute")
            done += 1
        except Exception as e:  # noqa: BLE001 - reported to the caller, the correction stays
            conn.execute("ROLLBACK TO SAVEPOINT water_recompute")
            conn.execute("RELEASE SAVEPOINT water_recompute")
            failed.append({"bill_id": bill["id"], "reason": getattr(e, "user_message", None) or "החישוב נכשל"})
    return {"recomputed": done, "failed": failed}


def delete_draft(conn: sqlite3.Connection, bid: str, row_version: int, actor: Any, request_id: str | None) -> None:
    bl.delete_draft(KIND, conn, bid, row_version, actor, request_id)


def number_for(conn: sqlite3.Connection, bill: sqlite3.Row, customer_number: str) -> tuple[str, str, int]:
    """(number, base, seq) in the SHARED number space: YYYY-MM-CCCC[/S][-R] (the electricity format, month of the period's last day);
    the sequence and the uniqueness are checked against the shared ledger and both bill tables."""
    return bl.number_for(KIND, conn, bill, customer_number)


def seal(conn: sqlite3.Connection, bill: sqlite3.Row, comp: Computed, *, actor: Any | None, issue_date: dt.date, request_id: str | None,
         client_request_id: str | None, found: before_issue.Found, seen: str | None = None, reason: str | None = None) -> None:
    """Issue a draft inside the caller's write transaction: overlap check, number (shared ledger), sealed snapshot + hash, the original of a
    correction cancelled."""
    bl.seal(KIND, conn, bill, comp, actor=actor, issue_date=issue_date, request_id=request_id, client_request_id=client_request_id,
            clock=lambda: now_utc(), found=found, seen=seen, reason=reason)


def mark_sent(conn: sqlite3.Connection, bid: str, at: str, how: str, note: str, actor: Any, request_id: str | None, row_version: int | None = None) -> None:
    bl.mark_sent(KIND, conn, bid, at, how, note, actor, request_id, row_version)


def mark_paid(conn: sqlite3.Connection, bid: str, at: str, reference: str, actor: Any, request_id: str | None, row_version: int | None = None,
              amount: str | None = None, client_request_id: str | None = None) -> None:
    bill_payments.pay(KIND, conn, bid, amount, at, reference, actor, request_id, row_version, client_request_id)


def void_bill(conn: sqlite3.Connection, bid: str, reason: str, actor: Any, request_id: str | None, row_version: int | None = None) -> None:
    bl.void_bill(KIND, conn, bid, reason, actor, request_id, row_version)


def check_correctable(conn: sqlite3.Connection, row: sqlite3.Row) -> None:
    bl.check_correctable(KIND, conn, row)


# ====================================================================== automatic generation and retention (the shared keys)

AutoOutcome = bl.AutoOutcome  # created / issued / failed / skipped of one pass (shared with electricity)


def auto_generate(db: Database, settings: Any, now: dt.datetime | None = None) -> AutoOutcome:
    """`auto_round` without a pause."""
    return bill_rounds.whole(auto_round(db, settings, now))


def auto_round(db: Database, settings: Any, now: dt.datetime | None = None) -> Generator[None, None, AutoOutcome]:
    """One pass (the electricity rule, services/bill_ledger.auto_round): idempotent per (account, period); the computation before the
    write lock; nothing while the module is off. The names below are looked up when the pass calls them (test seams)."""
    now = now or now_utc()
    return bl.auto_round(KIND, db, now, bl.AutoHooks(
        log=log,
        read_settings=lambda c: read_settings(c),
        provider=lambda c: provider_for(c, settings),
        compute=lambda c, prov, acc, p, at: compute(c, prov, acc, p, origin="auto", now=at),
        insert_draft=lambda *a, **k: insert_draft(*a, **k),
        seal=lambda *a, **k: seal(*a, **k),
        get_bill=lambda c, bid: get_bill(c, bid),
        max_per_account=AUTO_MAX_PER_ACCOUNT,
        retry=AUTO_RETRY,
        enabled=lambda c: ws.enabled(c),
        hold_climb=lambda c: bool(ws.value(c, ws.HOLD_CLIMB)),
        hold_part=lambda c, snapshot: bool(ws.value(c, ws.HOLD_PART) and bill_part_measured.meters(snapshot)),
        draft_ready=lambda c, bid, start, end, waits: _draft_ready(c, bid, start, end, waits),  # DATA-RULES-2540 (review D-05): a water draft is announced too
        bills_failed=lambda d: _bills_failed(d),
        days_not_billed=lambda d: _days_not_billed(d, lambda c: provider_for(c, settings), now),
    ))


def _bills_failed(db: Database) -> None:
    from . import energy_notify

    energy_notify.bills_failed(db, KIND, energy_notify.WATER_FAILED_SOURCE)


def _days_not_billed(db: Database, provider: Any, now: dt.datetime) -> None:
    from . import energy_notify

    energy_notify.days_not_billed(db, KIND, energy_notify.WATER_DAYS_SOURCE, provider, now)


def _draft_ready(conn: sqlite3.Connection, bid: str, start: dt.date, end: dt.date, waits: str | None) -> Any:
    from . import energy_notify

    return energy_notify.water_draft_ready(conn, bid, start, end, waits)


def retention(db: Database, now: dt.datetime | None = None) -> dict[str, int]:
    """The SHARED retention keys (energy.draft_retention_days, energy.bill_retention_years); the number ledger and the run rows stay."""
    return bl.retention(KIND, db, now or now_utc())


_LAST: dict[str, float] = {}
AUTO_EVERY_S = 300
RETENTION_EVERY_S = 3600


def janitor(db: Database, settings: Any) -> AutoOutcome | None:
    """main.janitor_tick: the automatic generation at most every 5 minutes, retention hourly; nothing while the module is off.
    A long round is done in parts, a part in every pass (services/bill_rounds.py)."""
    key = str(getattr(db, "path", ""))
    with db.connection(mode="read", label="water.billing.gate") as conn:
        try:
            if not ws.enabled(conn) or not has_table(conn, "water_bills"):  # CR-SCHEMA-PROBES-2440 (review 05:P2-10): the cached schema answer
                return AutoOutcome()  # nothing to do is an answer; None is "not due" (JOBS-FAIL-SILENT-2820)
        except sqlite3.Error:
            return None
    mono = time.monotonic()
    if mono - _LAST.get("ret:" + key, -1e9) >= RETENTION_EVERY_S:
        _LAST["ret:" + key] = mono
        retention(db)
    if not bill_rounds.running(KIND.name, key):
        if mono - _LAST.get("auto:" + key, -1e9) < AUTO_EVERY_S:
            return None
        _LAST["auto:" + key] = mono
        bill_rounds.begin(KIND.name, key, auto_round(db, settings))
    return bill_rounds.turn(KIND.name, key)


def reset() -> None:
    _LAST.clear()
    _OVERRIDE.clear()


def data_dir_of(settings: Any) -> Path:
    return Path(settings.data_dir)


register_reset(__name__, ("_LAST", "_OVERRIDE"), reset)  # SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
