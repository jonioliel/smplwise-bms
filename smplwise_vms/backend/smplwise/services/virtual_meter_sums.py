"""VIRTUAL-METER-2810 (docs/changes/VIRTUAL-METER-2810.md): what a virtual meter shows - now, today, yesterday until this hour, this month, the lines of the
last hours and its history. The numbers of the meters are the ones every screen shows (energy_provider, meter_measurements, meter_history).

A meter that is missing is never 0 and never left out in silence: every number says how many of its meters are whole in it and names the others.
When nothing is known of any meter that is added there is no number."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from ..errors import ApiError
from . import building_filter
from . import energy_formula as fx
from . import energy_settings as es
from . import meter_alerts as ma
from . import meter_control as mc
from . import meter_history as mh
from . import meter_measurements as mm
from . import virtual_meters as vm
from .energy_provider import EnergyProvider, MeterStatus
from .energy_store import BUCKET_S, day_bounds, local_date
from .meter_totals import DAYS_MAX, HOURS_MAX, iso, measured, until, until_this_hour
from .timeutil import parse_utc
from .virtual_meters import Factors, Site, Virtual, plain, side, sides

HOLD_S = 300                    # up to three hours a line has a point every five minutes
HOURLY_UP_TO = 2 * 86400        # the energy of up to two days is by the hour when nobody chose


@dataclass(frozen=True)
class Lack:
    """Why a meter is not whole in a number. `part`: what it did measure is in it."""
    reason: str
    since: str | None = None
    part: bool = False


def _sum(factors: Factors, value: Mapping[str, float | None]) -> float | None:
    """The sum of what is known; None when nothing is known of any meter that is added."""
    known = {m: Decimal(str(v)) for m in factors if (v := value.get(m)) is not None}
    if not any(factors[m] > 0 for m in known):
        return None
    return round(float(sum((factors[m] * v for m, v in known.items()), Decimal(0))), 3)


class Reading:
    """What the meters of some virtual meters measured, read once for all of them."""

    def __init__(self, site: Site, p: EnergyProvider, formulas: Iterable[Factors]) -> None:
        self.site, self.now, self.tz = site, p.now(), p.tz
        ids = list(dict.fromkeys(m for f in formulas for m in f))
        self.rows = {i: site.meters[i] for i in ids if i in site.meters}
        here = list(self.rows)
        self.told = p.statuses(here)
        using = [r for r in self.rows.values() if r["status"] != "retired"]
        items = mm.of_meters(site.conn, using, mh.NoPlaces(), states={i: s.state for i, s in self.told.items()}, general=es.stale_after_minutes(site.conn), now=self.now)
        self.shown = {i["meter_id"]: ma.Shown(i, self.now) for i in items}
        self.read = {i["meter_id"]: next((v["read_at"] for v in i["values"] if (v["key"], v["slot"]) == ("power", None)), None) for i in items}
        today = local_date(self.now, self.tz)
        end = until(self.now)
        self.times = {"today": (day_bounds(today, self.tz)[0], end), "month": (day_bounds(today.replace(day=1), self.tz)[0], end), "yesterday": until_this_hour(p)}
        self.wh = dict(zip(self.times, measured(p, here, *self.times.values()), strict=True))

    # ------------------------------------------------------------ one meter

    def load(self, meter_id: str) -> tuple[float | None, Lack | None]:
        """(its load now in kW, why there is none)."""
        row = self.rows.get(meter_id)
        if row is None or row["status"] == "retired":
            return None, Lack("removed", row["retired_at"] if row is not None else None)
        told, shown = self.told[meter_id], self.shown[meter_id]
        last = iso(told.last_report_at.timestamp()) if told.last_report_at else None
        if row["status"] == "paused":
            return None, Lack("paused", last)
        if shown.power is not None:
            return shown.power, None
        if ("power", None) not in shown.has:
            return None, Lack("not_measured")
        if last is None:
            return None, Lack("never_read")
        return (None, Lack("not_reporting", last)) if told.state == "not_reporting" else (None, Lack("late", self.read[meter_id]))

    def used(self, meter_id: str, period: str, first: str | None) -> tuple[float | None, Lack | None]:
        """(what it used in a period in kWh, why that is not all of it). `first`: when the first meter of the sum was connected."""
        row = self.rows.get(meter_id)
        if row is None:
            return None, Lack("removed")
        start, end = self.times[period]
        wh = self.wh[period][meter_id]
        value, part, runs = None if wh is None else wh / 1000, wh is not None, end >= self.now
        if row["status"] == "retired" and (runs or (row["retired_at"] or "") < iso(end)):
            return value, Lack("removed", row["retired_at"], part)
        told = self.told[meter_id]
        if told.last_report_at is None:
            return value, Lack("never_read", None, part)
        seen = told.last_report_at.timestamp()
        late = min(end, self.now) - seen > 60 * told.stale_after_minutes
        if row["status"] == "paused" and (runs or late):
            return value, Lack("paused", iso(seen), part)
        if late:
            return value, Lack("not_reporting", iso(seen), part)
        if row["created_at"] >= iso(end) or (row["created_at"] > iso(start) and first is not None and self._day(row["created_at"]) > self._day(first)):
            return value, Lack("connected_later", row["created_at"], part)
        return (value, None) if part else (None, Lack("no_reading"))

    def _day(self, at: str) -> dt.date:
        return local_date(int(parse_utc(at).timestamp()), self.tz)

    # ------------------------------------------------------------ one sum

    def _said(self, factors: Factors, got: Mapping[str, tuple[float | None, Lack | None]]) -> dict[str, Any]:
        """`VirtualSum`."""
        value = _sum(factors, {m: v for m, (v, _lack) in got.items()})
        missing = [{"meter_id": m, "name": self.rows[m]["display_name"] if m in self.rows else None, "side": side(factors[m]), "reason": lack.reason, "since": lack.since, "part": lack.part}
                   for m, (_v, lack) in got.items() if lack is not None]
        ways = {m["side"] for m in missing}
        actual = None if value is None or not ways else "unknown" if len(ways) > 1 else "higher" if ways == {"add"} else "lower"
        return {"value": value, "counted": len(factors) - len(missing), "of": len(factors), "missing": missing, "actual": actual}

    def values(self, factors: Factors) -> dict[str, Any]:
        """`VirtualValues`."""
        now = {m: self.load(m) for m in factors}
        read = [self.shown[m].at["power", None] for m, (v, _lack) in now.items() if v is not None]
        first = min((self.rows[m]["created_at"] for m in factors if m in self.rows), default=None)
        return {"now": {**self._said(factors, now), "read_at": iso(min(read)) if read else None},
                **{k: self._said(factors, {m: self.used(m, k, first) for m in factors}) for k in ("today", "yesterday", "month")}}

    def terms(self, factors: Factors) -> list[dict[str, Any]]:
        """`VirtualTerm` of each meter: what it measures itself."""
        out = []
        for m, f in factors.items():
            row, (kw, lack) = self.rows.get(m), self.load(m)
            gone = row is None or row["status"] == "retired"
            kwh = {k: None if row is None or (wh := self.wh[k][m]) is None else round(wh / 1000, 3) for k in ("today", "month")}
            out.append({"meter_id": m, "name": row["display_name"] if row is not None else None, "side": side(f), "factor": fx._dec_str(abs(f)),
                        "state": "removed" if gone else self.told[m].state, "now_kw": kw, "now_reason": lack.reason if lack else None, "today_kwh": kwh["today"], "month_kwh": kwh["month"]})
        return out


# ---------------------------------------------------------------- the answers

def _item(site: Site, read: Reading, v: Virtual, manages: bool) -> dict[str, Any]:
    add, less = sides(v.factors)
    return {"id": v.id, "name": v.name, "place": site.place(v.building_id, v.floor_id), "add": add, "subtract": less, "plain": plain(v.factors), **read.values(v.factors),
            "new_meters": site.new_meters(v) if manages else [], "revision": v.revision, "created_at": v.row["created_at"], "updated_at": v.row["updated_at"],
            "formula_changed_at": v.row["formula_changed_at"]}


def _of_building(site: Site, virtuals: list[Virtual], building: str | None) -> tuple[list[Virtual], dict[str, list[str]], dict[str, Any]]:
    """(the virtual meters that are shown under a building, {id: its buildings}, `building_filter` when the answer carries it)."""
    extra: dict[str, Any] = {}
    view = building_filter.prepare(site.conn, building)
    if view is None:
        return virtuals, {}, extra
    served = [view.place(buildings=[at["building_id"]] if (at := site.place(v.building_id, v.floor_id)) else []) for v in virtuals]
    kept = building_filter.apply(view, [{"id": v.id} for v in virtuals], served, extra, "items")
    if extra.pop("items", None) is None:
        return virtuals, {}, extra
    buildings = {i["id"]: i["buildings"] for i in kept}
    return [v for v in virtuals if v.id in buildings], buildings, extra


def page(site: Site, p: EnergyProvider, *, building: str | None, meter_id: str | None, manages: bool) -> dict[str, Any]:
    """`VirtualMeterList`."""
    some, buildings, extra = _of_building(site, site.virtuals(), building)
    some = [v for v in some if meter_id is None or meter_id in v.factors]
    read = Reading(site, p, [v.factors for v in some])
    items = [{**_item(site, read, v, manages), **({"buildings": buildings[v.id]} if v.id in buildings else {})} for v in some]
    return {"items": items, "can_manage": manages, "most": vm.MOST, **extra}


def _user_name(conn: sqlite3.Connection, user_id: str | None) -> str | None:
    r = conn.execute("SELECT display_name, username FROM users WHERE id = ?", (user_id,)).fetchone() if user_id else None
    return (r["display_name"] or r["username"] or None) if r is not None else None


def account_formula(site: Site, v: Virtual) -> dict[str, Any]:
    """`VirtualAccountFormula`: what an account copies when this virtual meter is chosen in it."""
    ids = list(v.factors)
    gone = any(m not in site.meters or site.meters[m]["status"] == "retired" for m in ids)
    return {"ast": v.formula.ast, "sentence_he": fx.sentence_he(v.formula.ast, site.names(ids)), "meter_ids": ids,
            "refused": "meter_removed" if gone else "too_many_meters" if len(ids) > fx.MAX_METERS else None}


def card(site: Site, p: EnergyProvider, v: Virtual, manages: bool) -> dict[str, Any]:
    """`VirtualMeter`."""
    read = Reading(site, p, [v.factors])
    return {**_item(site, read, v, manages), "can_manage": manages, "terms": read.terms(v.factors), "overlaps": vm.overlaps(site, v.factors), "formula": account_formula(site, v),
            "source": {"kind": v.source[0], "ref": v.source[1]} if v.source else None, "created_by_name": _user_name(site.conn, v.row["created_by"]),
            "formula_changed_by_name": _user_name(site.conn, v.row["formula_changed_by"])}


def check(site: Site, p: EnergyProvider, wanted: vm.Wanted, virtual_id: str | None) -> dict[str, Any]:
    """`VirtualCheck`."""
    held = site.one(virtual_id).factors if virtual_id else {}
    factors = vm.compiled(site, wanted, held).coefficients
    return {**Reading(site, p, [factors]).values(factors), "plain": plain(factors), "overlaps": vm.overlaps(site, factors)}


# ---------------------------------------------------------------- the lines of the last hours

def _settled(known: Sequence[set[str]], silent: Collection[str] = ()) -> int:
    """How many steps can be told when the last one still runs: all, or one less while a meter that was read in the step before it was not read in it yet.
    `silent`: the meters nobody waits for. One that stopped yesterday would hide today until midnight."""
    n = len(known)
    return n - 1 if n and (not known[-1] or (n > 1 and (known[-2] - known[-1]).difference(silent))) else n


def lines(site: Site, store: mh.MeasureStore | None, building: str | None, hours: int, now: float) -> dict[str, Any]:
    """`VirtualLines`."""
    some, _buildings, extra = _of_building(site, site.virtuals(), building)
    start, end = mc._window(now, hours)
    got = store.quarter_hours(start, end) if store is not None and some else {}
    many = (end - start) // BUCKET_S
    items = []
    for v in some:
        known = [{m for m in v.factors if b in got.get(m, {})} for b in range(many)]
        if not any(known):
            continue
        told = _settled(known)
        items.append({"virtual_meter_id": v.id, "of": len(v.factors),
                      "values": [_sum(v.factors, {m: got[m][b] / 1000 for m in known[b]}) if b < told else None for b in range(many)],
                      "missing": [len(v.factors) - len(known[b]) if b < told else 0 for b in range(many)]})
    return {"start": start, "step_seconds": BUCKET_S, "unit": "kW", "reason": "none" if not some else None if items else "no_history", "items": items, **extra}


# ---------------------------------------------------------------- the history

@dataclass
class Line:
    """The steps of a chart: `value[i]` holds what each meter had in step i, `part[i]` the meters whose number in it is not whole. `runs`: the last
    step is not over yet."""
    start: int
    step: int
    t: list[int]
    value: list[dict[str, float]]
    part: list[set[str]]
    until: list[int]
    runs: bool
    silent: Collection[str] = ()  # when it runs: the meters it does not wait for


def history(site: Site, p: EnergyProvider, store: mh.MeasureStore | None, v: Virtual, *, key: str, span: str, frm: str | None, to: str | None, by: str | None, now: float) -> dict[str, Any]:
    """`VirtualHistory`."""
    start, end = mc.asked_time(span, frm, to, now)
    kept, measures = None, True
    if key == "power":
        line, kept = _power(site, store, v, start, end, p, now)
        using = [site.meters[m] for m in v.factors if m in site.meters]
        measures = any(line.value) or any(("power", None) in ma.Shown(i, now).has for i in mm.of_meters(
            site.conn, using, mh.NoPlaces(), states=dict.fromkeys((r["id"] for r in using), ""), general=es.stale_after_minutes(site.conn), now=now))
    elif end - start <= mh.HOUR_S:
        raise mc._bad("range", "לשעה אחת יש רק עומס. בחרו יום או יותר.", "One hour has only the load. Choose a day or more.")
    else:
        by = by or ("hour" if end - start <= HOURLY_UP_TO else "day")
        line = (_hours if by == "hour" else _days)(p, list(v.factors), start, end)
    return {"virtual_meter_id": v.id, "key": key, "unit": "kW" if key == "power" else "kWh", "start": line.start, "end": end, "step_seconds": line.step, "kept_from": kept,
            **_told(site, v.factors, line, end, total=key == "energy"), "reason": None if any(line.value) else "no_history" if measures else "not_measured"}


def _told(site: Site, factors: Factors, line: Line, end: int, *, total: bool) -> dict[str, Any]:
    """The line of the sum with who was missing from it, from the first step in which anything is known."""
    first = next((i for i, one in enumerate(line.value) if one), len(line.value))
    told = _settled([set(one) for one in line.value], line.silent) if line.runs else len(line.value)
    value, t = line.value[first:told], line.t[first:told]
    ever = {m for one in value for m in one}
    whole = [m for m in factors if m not in ever] if value else []
    lacking = [{m for m in ever if m not in one or m in part} for one, part in zip(value, line.part[first:told], strict=True)]
    named = [m for m in factors if m in whole or any(m in who for who in lacking)]
    place = {m: i for i, m in enumerate(named)}
    gaps: list[dict[str, Any]] = []
    for at, till, who in zip(t, line.until[first:told], lacking, strict=True):
        ids = sorted(place[m] for m in who)
        if gaps and gaps[-1]["end"] == at and gaps[-1]["who"] == ids:
            gaps[-1]["end"] = min(till, end)
        elif ids:
            gaps.append({"start": at, "end": min(till, end), "who": ids})
    v = [_sum(factors, one) for one in value]
    known = [(at, x) for at, x in zip(t, v, strict=True) if x is not None]
    least, most = (min(known, key=lambda k: k[1]), max(known, key=lambda k: k[1])) if known else (None, None)
    added = sum(x for _at, x in known)
    return {"t": t, "v": v, "min": {"t": least[0], "v": least[1]} if least else None, "max": {"t": most[0], "v": most[1]} if most else None,
            "mean": round(added / len(known), 3) if known and not total else None, "total": round(added, 3) if known and total else None, "of": len(factors),
            "meters": [{"meter_id": m, "name": site.meters[m]["display_name"] if m in site.meters else None, "side": side(factors[m]), "whole": m in whole} for m in named], "gaps": gaps}


def _power(site: Site, store: mh.MeasureStore | None, v: Virtual, start: int, end: int, p: EnergyProvider, now: float) -> tuple[Line, int | None]:
    detail_from = int(now - es.value(site.conn, "energy.measure_detail_days") * 86400)
    step, col, ids = mh.step_of(start, end, detail_from), mh.COLUMNS["power", None], list(v.factors)
    if store is None:
        return Line(start, step or HOLD_S, [], [], [], [], False), None
    kept = store.first_at(ids)
    if step is None:
        return _held(store.readings(ids, [col], start - mh.GAP_S, end), col, ids, start, end), kept
    t: list[int] = []
    at = mh._step_start(start, step, p.tz)
    while at < end:
        t.append(at)
        at = mh._next_step(at, step, p.tz)
    bins: dict[int, dict[str, list[float]]] = {x: {} for x in t}  # step -> meter -> (sum, readings)
    found = store.steps(ids, [col], t[0], end, hourly=step >= mh.HOUR_S)
    for m in ids:
        for x, _lo, av, _hi, n in found[m, col]:
            b = bins.setdefault(mh._step_start(x, step, p.tz), {}).setdefault(m, [0.0, 0])
            b[0], b[1] = b[0] + av * n, b[1] + n
    scale = mh.SCALE["power"]
    return Line(start, step, t, [{m: b[0] / b[1] / scale for m, b in bins[x].items()} for x in t], [set() for _ in t], [*t[1:], at], at > now,
                _silent(p, p.statuses(ids), t[-1]) if at > now else ()), kept


def _held(found: Mapping[tuple[str, str], Sequence[tuple[int, int]]], col: str, ids: Sequence[str], start: int, end: int) -> Line:
    """Every five minutes the last reading of each meter, while it is not older than a gap."""
    t = list(range(-(-start // HOLD_S) * HOLD_S, end, HOLD_S))
    value: list[dict[str, float]] = [{} for _ in t]
    for m in ids:
        points, k = found[m, col], -1
        for i, at in enumerate(t):
            while k + 1 < len(points) and points[k + 1][0] <= at:
                k += 1
            if k >= 0 and at - points[k][0] <= mh.GAP_S:
                value[i][m] = points[k][1] / mh.SCALE["power"]
    return Line(start, HOLD_S, t, value, [set() for _ in t], [x + HOLD_S for x in t], False)


def _too_long() -> ApiError:
    return ApiError(422, "range_too_large", "טווח הזמן ארוך מדי לרזולוציה הזו.")


def _silent(p: EnergyProvider, told: Mapping[str, MeterStatus], began: int | None = None) -> set[str]:
    """The meters that do not report now: what is known of the step that still runs is not all of it. `began`: when that step began; a meter had its time
    to be read in it, also when only its counter reports."""
    now = p.now()
    return {m for m, s in told.items() if s.state in ("paused", "retired") or s.last_report_at is None
            or now - min(s.last_report_at.timestamp(), now if began is None else began) > 60 * s.stale_after_minutes}


def _began(p: EnergyProvider, ids: Sequence[str], day: dt.date) -> bool:
    """Whether none of the meters was read before this day. What it lacks is not held against anybody: they were being connected."""
    return all((first := p.store.first_daily(m)) is None or first >= day for m in ids)


def _hours(p: EnergyProvider, ids: Sequence[str], start: int, end: int) -> Line:
    start = start // mh.HOUR_S * mh.HOUR_S
    t = list(range(start, end, mh.HOUR_S))
    if len(t) > HOURS_MAX + 1:  # ten days back from the middle of an hour touch one hour more
        raise _too_long()
    got, last, runs = p.hours(ids, start, until(end)), t[-1], t[-1] + mh.HOUR_S > p.now()
    before, after = (p.hours(ids, x, x + mh.HOUR_S) for x in (start - mh.HOUR_S, last + mh.HOUR_S))
    known = {x: {m for m in ids if x in got[m]} for x in t} | {start - mh.HOUR_S: {m for m in ids if before[m]}, last + mh.HOUR_S: {m for m in ids if after[m]}}
    first = next((x for x in t if known[x]), None)
    began = first is not None and not known[start - mh.HOUR_S] and _began(p, ids, local_date(first, p.tz))
    now_hour = int(p.now()) // mh.HOUR_S * mh.HOUR_S  # the hour that runs now
    silent = _silent(p, p.statuses(ids)) if last + mh.HOUR_S >= now_hour else set()
    covered = p.store.hours_covered(ids, start, until(end))

    def partly(m: str, x: int) -> bool:
        """It was read in a part of the hour only."""
        if x == last and runs:
            return m in silent
        after = x + mh.HOUR_S
        waits = after == now_hour and m not in known[after] and m not in silent  # its next reading, that is not late yet, tells the rest of this hour
        if (waits and m in known[x - mh.HOUR_S]) or (began and x == first and (waits or m in known[after])):
            return False
        return covered[m].get(x, 0) < min(after, until(end)) - x - BUCKET_S

    return Line(start, mh.HOUR_S, t, [{m: got[m][x] / 1000 for m in ids if x in got[m]} for x in t], [{m for m in known[x] if partly(m, x)} for x in t], [x + mh.HOUR_S for x in t], runs, silent)


def _days(p: EnergyProvider, ids: Sequence[str], start: int, end: int) -> Line:
    d0, d1 = local_date(start, p.tz), local_date(end - 1, p.tz) + dt.timedelta(days=1)
    if (d1 - d0).days > DAYS_MAX:
        raise _too_long()
    days = [d0 + dt.timedelta(days=n) for n in range((d1 - d0).days)]
    at = {d: day_bounds(d, p.tz) for d in days}
    rows = {m: {d: r for d, r in p.daily_rows(m, d0, d1).items() if r[1] > 0} for m in ids}
    first = min((d for r in rows.values() for d in r), default=None)
    began = first is not None and _began(p, ids, first)
    today = local_date(p.now(), p.tz)
    yesterday = today - dt.timedelta(days=1)
    told = p.statuses(ids) if today in at or yesterday in at else {}
    read_today = {m for m in ids if p.daily_rows(m, today, today + dt.timedelta(days=1)).get(today, (0, 0, 0))[1] > 0} if yesterday in at else set()
    silent = _silent(p, told)

    def partly(m: str, d: dt.date) -> bool:
        """What is known of the day is not all of it."""
        if d not in rows[m]:
            return False
        if d == today and m in silent:
            return True
        _wh, covered, whole = rows[m][d]
        waits = d == yesterday and m not in read_today and m not in silent  # its next reading, that is not late yet, tells the rest of yesterday
        if (d == today or waits) and (seen := told[m].last_report_at) is not None:  # as long as the time until its last reading
            whole = int(min(seen.timestamp(), p.now())) - at[d][0]
        return not (began and d == first) and covered < whole - BUCKET_S

    return Line(at[d0][0], 86400, [at[d][0] for d in days], [{m: rows[m][d][0] / 1000 for m in ids if d in rows[m]} for d in days], [{m for m in ids if partly(m, d)} for d in days],
                [at[d][1] for d in days], at[days[-1]][1] > p.now(), silent)
