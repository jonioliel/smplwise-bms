"""METERS-RATIO-2790: correcting the transformer ratio of a meter that goes on counting, from a date on (services/meter_ratio.py says how it is read).

The date is a local midnight, not in the future, not before the counter began and not inside an issued bill: the bill is named and the
correction stops there - a bill that was sent is changed only by cancelling it. On a day that was split between two customers the bill of who left ends at an
hour, and a correction from that day begins there (METERS-RATIO-REST-2810). A correction holds from its date on, so one from an earlier
date takes the place of the ones after it. Setting the ratio back is a correction like any other.

A correction from the day a meter was put in begins at the replacement: what the meter before it counted that day stays as it was. The replacement wrote
down how much that was (energy_meter_epochs.before_*); for an older one it is worked out here (EnergyStore.held_before) and saved with the correction,
and when the quarter hours of that day are gone the correction can only start the day after."""
from __future__ import annotations

import datetime as dt
import sqlite3
from dataclasses import dataclass
from typing import Any

from ..db import new_id, now_iso
from ..error_text import tpl
from ..errors import ApiError, conflict
from . import account_span
from . import energy_billing as billing
from . import energy_calibration as cal
from . import energy_meters as em
from . import energy_store as st
from . import meter_connect as mc
from . import meter_discovery as md
from . import meter_ratio as mr
from .energy_provider import EnergyProvider

UTC = dt.timezone.utc
MAX_BILLS = 3  # named in an answer


@dataclass(frozen=True)
class Days:
    start: dt.date  # the first day of the counter
    first: dt.date  # the first day a correction may start on
    before: mr.Before | None = None  # what the day of the replacement held before the meter, where the replacement did not write it down
    at: int | None = None  # on the first day, the instant inside it at which a correction begins: the end of the bill of who left
    stays: dt.date | None = None  # the day of the replacement, when it cannot be divided between the two meters any more


@dataclass(frozen=True)
class Plan:
    epoch_id: str
    began: float  # the ratio the counter life began with
    at: int
    preview: dict[str, Any]
    before: mr.Before | None = None  # saved with it


def _kwh(wh: int) -> float:
    return round(wh / 1000, 3)


def _iso(ts: int) -> str:
    return dt.datetime.fromtimestamp(ts, UTC).isoformat().replace("+00:00", "Z")


def _day(day: dt.date) -> str:
    return f"{day:%d.%m.%Y}"


def issued_bills(conn: sqlite3.Connection, meter_id: str, after: int) -> list[dict[str, Any]]:
    """The issued, sent or paid bills with the meter whose period goes on after the instant, the earliest first."""
    return [{"id": r["id"], "number": r["number"], "account_name": r["name"], "from": r["period_start"],
             "to": (dt.date.fromisoformat(r["period_end"][:10]) - dt.timedelta(days=1)).isoformat()} for r in conn.execute(
        """SELECT b.id, b.number, a.name, b.period_start, b.period_end FROM energy_bills b JOIN energy_accounts a ON a.id = b.account_id
           WHERE b.state IN ('issued', 'sent', 'paid') AND json_extract(b.snapshot_json, '$.period.end_utc') > ?
             AND EXISTS (SELECT 1 FROM json_each(b.snapshot_json, '$.meters') j WHERE json_extract(j.value, '$.meter_id') = ?)
           ORDER BY b.period_start, b.number""", (_iso(after), meter_id)).fetchall()]


def days_of(conn: sqlite3.Connection, p: EnergyProvider, meter: sqlite3.Row) -> Days:
    lives = em.epochs(conn, meter["id"])
    began = cal._ts(lives[-1]["started_at"]) or 0
    start = first = st.local_date(began, p.tz)
    before = stays = at = None
    if len(lives) == 1:  # an opening reading may be older than the meter
        start = first = min(start, p.store.first_daily(meter["id"]) or start)
    elif began != cal.local_midnight(start, p.tz) and mr.before_of(lives[-1]) is None:
        held = p.store.held_before(meter["id"], began, p.tz)
        if held is None:
            stays, first = start, start + dt.timedelta(days=1)
        else:
            before = mr.Before(*held)
    billed = cal.billed_until(conn, meter["id"])
    if billed is not None and (len(lives) == 1 or billed > began):  # else nothing that this meter counted is in a bill
        day = st.local_date(billed, p.tz)
        whole = cal.local_midnight(day, p.tz) >= billed
        split = not whole and billed in account_span.split_at(conn, "energy", meter["id"])  # else a bill that ends at the midnight of another time zone
        first = max(first, day if whole or split else day + dt.timedelta(days=1))
        at = billed if split and first == day else None
    return Days(start, first, before, at, stays)


def log(conn: sqlite3.Connection, p: EnergyProvider, meter: sqlite3.Row) -> dict[str, Any]:
    days = days_of(conn, p, meter)
    start, first = days.start, days.first
    rows = conn.execute("SELECT * FROM energy_meter_ratio_changes WHERE meter_id = ? ORDER BY rowid DESC", (meter["id"],)).fetchall()
    names = cal._user_names(conn, {r["created_by"] for r in rows if r["created_by"]})
    before = cal.local_midnight(first - dt.timedelta(days=1), p.tz)
    found = md.find_for(conn, [meter["source_ref"]]).get(meter["source_ref"])
    return {
        "ratio": meter["ratio"], "included": md.included(conn, meter["source_ref"], found), "first_date": first.isoformat(), "first_from": None if days.at is None else _iso(days.at),
        "bills": issued_bills(conn, meter["id"], before)[:MAX_BILLS] if first > start or days.at is not None else [],
        "stays": None if days.stays is None else days.stays.isoformat(),
        "changes": [{"starts_at": None if cal._ts(r["effective_from"]) == cal.local_midnight(dt.date.fromisoformat(r["effective_date"]), p.tz) else r["effective_from"], **{k: r[k] for k in ("id", "effective_date", "ratio", "ratio_before", "note", "created_at", "voided_at")},
                     "created_by_name": names.get(r["created_by"] or "")} for r in rows],
    }


def plan(conn: sqlite3.Connection, p: EnergyProvider, meter: sqlite3.Row, *, ratio: float, day: dt.date) -> Plan:
    """What the correction does. Raises why it cannot be made; saves nothing."""
    life = em.current_epoch(conn, meter["id"])
    if meter["status"] == "retired" or life is None:
        raise conflict("meter_retired", "המונה הוצא משימוש.")
    mc.new_ratio(conn, meter, None, ratio)  # a device whose readings carry the ratio already
    if day > st.local_date(p.now(), p.tz):
        raise ApiError(422, "validation", "אפשר לתקן את יחס השנאי מהיום או מתאריך שעבר.", details={"fields": ["effective_date"]})
    days = days_of(conn, p, meter)
    start, first = days.start, days.first
    if day < start:
        raise ApiError(422, "ratio_before_counter", tpl("המונה הנוכחי נספר מ-{day}. אפשר לתקן מהתאריך הזה והלאה.", day=_day(start)),
                       details={"fields": ["effective_date"], "first_date": first.isoformat()})
    at = cal.local_midnight(day, p.tz)
    if day < first:
        bills = issued_bills(conn, meter["id"], at)
        if not bills:
            raise ApiError(422, "ratio_day_gone", tpl("המונה הוחלף ב-{day}, והנתונים של היום הזה לפי שעה כבר לא נשמרים. אפשר לתקן מ-{first}, והצריכה של יום ההחלפה תישאר ביחס הקודם.",
                                                      day=_day(start), first=_day(first)), details={"fields": ["effective_date"], "first_date": first.isoformat()})
        said = tpl("החשבון {number} של {account} ({start} - {end}) כבר הופק. אפשר לתקן את יחס השנאי מ-{first} והלאה.", number=bills[0]["number"] or "",
                   account=bills[0]["account_name"], start=_day(dt.date.fromisoformat(bills[0]["from"])), end=_day(dt.date.fromisoformat(bills[0]["to"])),
                   first=_day(first))
        raise conflict("ratio_billed", said, fields=["effective_date"], first_date=first.isoformat(), bills=bills[:MAX_BILLS])
    inside = day == first and days.at is not None
    if inside:
        assert days.at is not None
        at = days.at
    now = p.ratios(meter["id"])
    since = max(at, next(s.start for s in now.spans if s.epoch_id == life["id"]))  # the day of a replacement begins with the meter before it
    if all(s.ratio == ratio for s in now.spans if s.end is None or s.end > since):
        raise conflict("ratio_same", tpl("יחס השנאי של המונה הוא כבר {ratio} מהתאריך הזה.", ratio=mr.text(ratio)), fields=["ratio"])
    row = {"id": "new", "epoch_id": life["id"], "effective_from": _iso(at), "effective_date": day.isoformat(), "ratio": ratio, "ratio_before": now.at(since).ratio}
    kept = [r for r in mr.changes(conn, meter["id"]) if r["epoch_id"] != life["id"] or r["effective_from"] < row["effective_from"]]
    began = cal._ts(life["started_at"]) or 0
    before = days.before if at <= began else None
    q = p.with_ratios(meter["id"], mr.line(conn, meter["id"], rows=[*kept, row], before=None if before is None else {began: before}))
    return Plan(life["id"], now.spans[-1].began, at, _preview(conn, p, q, meter, row, day, at) | {"starts_at": _iso(at) if inside else None}, before)


def _calibration(q: EnergyProvider, meter_id: str, at: int) -> dict[str, Any] | None:
    """The last calibration in force on or after the instant that changes the consumption: one that was set to make up for a wrong ratio counts twice
    once the ratio is right."""
    found = [s for s in q.segments(meter_id) if s.factor != cal.ONE and (s.end is None or s.end > at)]
    return None if not found else {"factor": cal.factor_text(found[-1].factor), "offset_kwh": _kwh(found[-1].offset_wh), "effective_date": found[-1].effective_date}


def _preview(conn: sqlite3.Connection, p: EnergyProvider, q: EnergyProvider, meter: sqlite3.Row, row: dict[str, Any], day: dt.date, at: int) -> dict[str, Any]:
    until = p.data_until(meter["id"])
    end = min(until, dt.datetime.fromtimestamp(p.now(), UTC)) if until is not None else None
    months: list[dict[str, Any]] = []
    a = day
    while end is not None and (lo := dt.datetime.fromtimestamp(max(at, cal.local_midnight(a, p.tz)), UTC)) < end:
        nxt = (a.replace(day=1) + dt.timedelta(days=32)).replace(day=1)
        hi = min(dt.datetime.fromtimestamp(cal.local_midnight(nxt, p.tz), UTC), end)
        was, will = (x.consumption(meter["id"], lo, hi).wh or 0 for x in (p, q))
        months.append({"month": f"{a:%Y-%m}", "before_kwh": _kwh(was), "after_kwh": _kwh(will)})
        a = nxt
    before, after = (round(sum((m[k] for m in months), 0.0), 3) for k in ("before_kwh", "after_kwh"))
    last = p.store.cursor_info([meter["id"]]).get(meter["id"])
    reading = None
    if last is not None and last.last_ts is not None and last.last_value_wh is not None:
        was, will = (x.reading_now(meter["id"], last.last_ts, last.last_value_wh) for x in (p, q))
        face = mr.face_wh(will or 0, q.ratios(meter["id"]).at(q.read_as_of(meter["id"], last.last_ts)).ratio)
        reading = {"face_kwh": _kwh(cal.round_int(face)), "before_kwh": _kwh(was or 0), "after_kwh": _kwh(will or 0)}
    return {"ratio": row["ratio"], "ratio_before": row["ratio_before"], "effective_date": row["effective_date"], "until": None if end is None else _iso(int(end.timestamp())),
            "before_kwh": before, "after_kwh": after, "added_kwh": round(after - before, 3), "months": months, "reading": reading,
            "estimated": any(s.before is not None and s.before.estimated for s in q.segments(meter["id"])[1:]),
            "calibration": _calibration(q, meter["id"], at), "max_kw_before": float(meter["max_kw"]), "max_kw": mc.raised_limit(meter, row["ratio"]), "drafts": len(billing.drafts_of_meter(conn, meter["id"], day))}


def save(conn: sqlite3.Connection, meter: sqlite3.Row, p: Plan, *, note: str | None, actor: str | None) -> str:
    """Save a correction: the ones after its date make room, the counter life keeps the ratio it began with, the meter has the ratio of now."""
    now, cid, v = now_iso(), new_id(), p.preview
    conn.execute("UPDATE energy_meter_ratio_changes SET voided_at = ?, voided_by = ?, void_reason = 'superseded' "
                 "WHERE meter_id = ? AND epoch_id = ? AND voided_at IS NULL AND effective_from >= ?", (now, actor, meter["id"], p.epoch_id, _iso(p.at)))
    conn.execute("""INSERT INTO energy_meter_ratio_changes(id, meter_id, epoch_id, effective_date, effective_from, ratio, ratio_before, note, created_by, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                 (cid, meter["id"], p.epoch_id, v["effective_date"], _iso(p.at), v["ratio"], v["ratio_before"], (note or "").strip()[:500] or None, actor, now))
    conn.execute("UPDATE energy_meter_epochs SET ratio = ? WHERE id = ?", (p.began, p.epoch_id))
    if p.before is not None:
        em.set_before(conn, p.epoch_id, p.before.quarter_wh, p.before.day_wh, p.before.estimated)
    conn.execute("UPDATE energy_meters SET measured_kw = NULL, measured_at = NULL, ratio = ?, max_kw = ?, revision = revision + 1, updated_at = ? WHERE id = ?", (v["ratio"], v["max_kw"], now, meter["id"]))
    return cid
