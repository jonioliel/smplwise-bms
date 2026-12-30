"""METER-TOTALS-2790: the sum of electricity meters. The one place that computes it: the meters page, the control page, the home page, the
monthly report and `GET /energy/totals` all show what is computed here (docs/changes/METER-TOTALS-2790.md).

Which meters make a sum is the rule of services/meter_parts.py: a meter is never added to the meter that feeds it. That gives three numbers: what
the main meters measured, the sum of the units (the meters that feed no other), and the difference. A number nobody knows is None and is in no
sum, and a sum says how many are missing from it: it is not shown as if it were whole, and not left empty.

Bills are of a meter and never of a sum: nothing here is read by them, and nothing here writes."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Mapping, Sequence
from typing import Any

from ..errors import ApiError
from ..rbac import Principal
from . import building_filter, floor_sub_areas, meter_tree
from . import energy_meters as em
from . import energy_settings as es
from . import meter_alerts as ma
from . import meter_measurements as mm
from .energy_provider import EnergyProvider
from .energy_store import BUCKET_S, day_bounds, local_date
from .meter_parts import Parts, parts, same, total, within
from .meter_places import Reader

HOUR_S, DAY_S = 3600, 86400
HOURS_MAX, DAYS_MAX = 240, 400
PERIODS = ("today", "yesterday", "month")
EARLIEST = 946684800                              # 2000: nothing was measured before it


# ---------------------------------------------------------------- the meters one request is about

def of_time(conn: sqlite3.Connection, rows: Sequence[Mapping[str, Any]], homes: Mapping[str, str], value: Mapping[str, float | None], start: int, end: int | None = None) -> Parts:
    """The parts of a time that began at `start`, in which each meter used `value`. `end`: when it is over; None = it runs until now. A meter that was
    retired before, or was connected after it, is in it only when something is known of it. The tree is the one of now, with the meters that were
    retired since where they stood, and without those that came later."""
    came_later = {r["id"] for r in rows if end is not None and value.get(r["id"]) is None and r["created_at"] >= iso(end)}
    there = [r for r in rows if r["id"] not in came_later and (r["status"] != "retired" or value.get(r["id"]) is not None)]
    known = [i for i in living(conn) if i not in came_later]
    return parts(there, meter_tree.load(conn, [*known, *(r["id"] for r in there if r["status"] == "retired")]), homes, iso(start))


def away(rows: Sequence[Mapping[str, Any]], start: int, end: int) -> set[str]:
    """The meters that were not there in a time: connected after it, or retired before it."""
    first, last = iso(start), iso(end)
    return {r["id"] for r in rows if r["created_at"] >= last or (r["status"] == "retired" and (r["retired_at"] or last) <= first)}


def stopped(p: EnergyProvider, rows: Sequence[Mapping[str, Any]], end: int | None = None) -> set[str]:
    """The meters that ceased to report before a time was over (`end`; None = now), so that their number ends there. A paused meter is not one of them,
    unless it is a main meter."""
    ids = [r["id"] for r in rows if r["status"] == "active" or (r["status"] == "paused" and r["is_main"])]
    until_ = min(end if end is not None else p.now(), p.now())
    return {i for i, s in p.statuses(ids).items() if s.last_report_at is None or until_ - s.last_report_at.timestamp() > 60 * s.stale_after_minutes}


def living(conn: sqlite3.Connection) -> list[str]:
    return [r[0] for r in conn.execute("SELECT id FROM energy_meters WHERE status <> 'retired'").fetchall()]


def iso(ts: float) -> str:
    return dt.datetime.fromtimestamp(int(ts), dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def unplaced_dash(conn: sqlite3.Connection) -> bool:
    """Several main meters that nobody placed are shown as a dash, and the sum of the units as a virtual meter (the setting `energy.unplaced_mains`)."""
    return es.value(conn, "energy.unplaced_mains") == "dash"


def until(now: float) -> int:
    """The end of the quarter hour that runs now: what is asked up to here has every reading there is."""
    return -(-int(now) // BUCKET_S) * BUCKET_S


class Scope:
    """The meters one request is about: every meter in use, or those of one building of the site."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, building: str | None, *, retired_since: str | None = None) -> None:
        rows = em.list_rows(conn, include_retired=retired_since is not None)
        rows = [r for r in rows if r["status"] != "retired" or (r["retired_at"] or "") >= (retired_since or "")]
        self.principal, self.reader = principal, Reader(conn, principal)
        self.places = {r["id"]: self.reader.out(r["place_floor_id"], r["place_unit_id"]) for r in rows}
        self.extra: dict[str, Any] = {}               # `building_filter`, when the answer carries it
        self.buildings: dict[str, list[str]] = {}
        view = building_filter.prepare(conn, building)
        if view is not None:
            items = [{"id": r["id"]} for r in rows]
            at = [{"areas": [r["eff_area_id"]], "floors": [(self.places[r["id"]] or {}).get("floor_id")]} for r in rows]
            # a retired meter offers no building to choose: only what is in use does
            served = [view.place(**x) if r["status"] != "retired" else view.served(view.direct(**x)) for r, x in zip(rows, at, strict=True)]
            kept = building_filter.apply(view, items, served, self.extra, "items")
            if self.extra.pop("items", None) is not None:
                self.buildings = {i["id"]: i["buildings"] for i in kept}
                rows = [r for r in rows if r["id"] in self.buildings]
        self.known = rows                             # with the meters that were retired since
        self.rows = [r for r in rows if r["status"] != "retired"]

    @property
    def ids(self) -> list[str]:
        return [r["id"] for r in self.rows]


def spot_of(row: Mapping[str, Any], place: Mapping[str, Any] | None) -> str:
    """The place of a meter as the meters page has it in its address: its unit, the shared meters of its floor, or the area of its device."""
    if place is None:
        return row["eff_area_id"] or "_none"
    return f"unit:{place['unit_id']}" if place["unit_id"] else f"shared:{place['floor_id']}"


def floor_keys(conn: sqlite3.Connection, scope: Scope) -> dict[str, str]:
    """{meter: the floor it is listed under on the meters page}: a floor of the building is shown with the one of the same name in the
    infrastructure, where there is one."""
    named: dict[str, str] = {}
    for r in conn.execute("SELECT floor_id, name FROM ha_floors ORDER BY position, floor_id").fetchall():
        named.setdefault(r["name"], r["floor_id"])
    return {r["id"]: (named.get(at["floor_name"]) or f"place:{at['floor_id']}") if (at := scope.places[r["id"]]) else r["floor_id"] or r["floor_name"] or "_none" for r in scope.known}


def kind_of(row: Mapping[str, Any], place: Mapping[str, Any] | None, tree: meter_tree.Tree) -> str:
    """The kind the control page lists a meter under on its floor: `board`, the kind of its unit, or `shared`."""
    if row["is_main"] or tree.children.get(row["id"]):
        return "board"
    return (place["unit_kind"] or "") if place and place["unit_id"] else "shared"


def standing(conn: sqlite3.Connection, scope: Scope, area: str, tree: meter_tree.Tree) -> set[str]:
    """The meters that stand in a chosen place: a floor (`floor:<id>`), one kind of meters on it (`floor:<id>|<kind>`), a sub-area of a floor of the home
    platform (`sub:<id>`), or a spot."""
    if area.startswith("sub:"):  # FLOOR-SUBAREAS-2850: as the list says it, of the rooms; a meter with a place of its own is in none. One that is gone holds nothing
        names = floor_sub_areas.Names(conn, scope.principal, es.VIEW)
        return {r["id"] for r in scope.known if scope.places[r["id"]] is None and names.beside(r["eff_area_id"]).get("sub_area", {}).get("sub_area_id") == area[4:]}
    if not area.startswith("floor:"):
        return {r["id"] for r in scope.known if spot_of(r, scope.places[r["id"]]) == area}
    # METERS-LIST-SLOW-2820: the meters page knows the floors from the meters alone, so it may have a floor of the building by its own id
    floors, (floor, one, kind) = floor_keys(conn, scope), area[6:].partition("|")
    return {r["id"] for r in scope.known if floor in (floors[r["id"]], f"place:{(scope.places[r['id']] or {}).get('floor_id')}") and (not one or kind_of(r, scope.places[r["id"]], tree) == kind)}


# ---------------------------------------------------------------- what the meters measured

def measured(p: EnergyProvider, ids: Sequence[str], *times: tuple[int, int]) -> list[dict[str, int | None]]:
    """{meter: Wh} of each of the `times` (start, end), None when nothing is known of a meter. All of it is one read of the store, however many meters."""
    wh = iter(p.consumption_live_many([(i, a, b) for a, b in times for i in ids]))
    return [{i: next(wh) for i in ids} for _ in times]


def until_this_hour(p: EnergyProvider) -> tuple[int, int]:
    """Yesterday until this hour on the clock: on the two days of the year that have 23 or 25 hours too."""
    now = dt.datetime.fromtimestamp(int(p.now()), p.tz)
    before = dt.datetime.combine(now.date() - dt.timedelta(days=1), now.time(), tzinfo=p.tz)
    return day_bounds(before.date(), p.tz)[0], min(int(before.timestamp()), day_bounds(now.date(), p.tz)[0])


class Reading:
    """The sums of the meters of one request, read once. `shown`: what the caller read already."""

    def __init__(self, conn: sqlite3.Connection, p: EnergyProvider, scope: Scope, *, area: str | None = None,
                 shown: Mapping[str, ma.Shown] | None = None) -> None:
        self.conn, self.p, self.scope, self.now = conn, p, scope, p.now()
        self.tree = meter_tree.load(conn, living(conn))
        self.homes = meter_tree.buildings_of(conn)
        self.rows: Sequence[Mapping[str, Any]] = scope.known
        if area is not None:
            whole = meter_tree.load(conn, [*living(conn), *(r["id"] for r in scope.known if r["status"] == "retired")])
            self.rows = within(scope.known, standing(conn, scope, area, self.tree), whole, self.homes)
        self.living = [r for r in self.rows if r["status"] != "retired"]
        ids = [r["id"] for r in self.living]
        told = p.statuses(ids)
        self.states, self.last = {i: s.state for i, s in told.items()}, {i: s.last_report_at for i, s in told.items()}
        self.stopped = stopped(p, self.rows)
        self.shown = shown if shown is not None else shown_now(conn, scope, self.living, self.states, self.now)
        today = local_date(self.now, p.tz)
        self.day, self.month = day_bounds(today, p.tz)[0], day_bounds(today.replace(day=1), p.tz)[0]
        every, end = [r["id"] for r in self.rows], until(self.now)
        day, month, before = measured(p, every, (self.day, end), (self.month, end), until_this_hour(p))
        self.wh: dict[str, dict[str, int | None]] = {"today": day, "month": month, "yesterday": before}

    def load(self) -> tuple[Parts, dict[str, float | None]] | None:
        """The load now (kW) and its parts, or None when no meter here measures power. The load of a paused meter is not looked at."""
        if not any(("power", None) in self.shown[r["id"]].has for r in self.living):
            return None
        return parts(self.living, self.tree, self.homes), {r["id"]: self.shown[r["id"]].power if r["status"] == "active" or r["is_main"] else None for r in self.living}

    def period(self, name: str) -> dict[str, Any]:
        of, start = ("month", self.month) if name == "month" else ("today", self.day)
        p = of_time(self.conn, self.rows, self.homes, self.wh[of], start)
        if name == of:
            return total(p, self.wh[name], self.stopped, scale=1000)
        return total(same(p, self.wh[of], self.stopped), self.wh[name], away=away(self.rows, *until_this_hour(self.p)), scale=1000)

    def silent_since(self, mains: Sequence[str]) -> str | None:
        """The last report of the main meters that ceased to report: of the first of them. None when nobody knows it."""
        last = [self.last[i] for i in mains if i in self.stopped]
        known = [t.timestamp() for t in last if t is not None]
        return iso(min(known)) if known and len(known) == len(last) else None

    def out(self) -> dict[str, Any]:
        """`EnergyTotals`."""
        now, use = self.load(), parts(self.living, self.tree, self.homes)
        return {"reason": use.reason if self.living else "no_meters", "main_ids": list(use.mains), "unit_ids": list(use.units),
                "now": None if now is None else total(*now), **{k: self.period(k) for k in PERIODS}, "main_silent_since": self.silent_since(use.mains),
                "unplaced_dash": unplaced_dash(self.conn)}

    # ------------------------------------------------------------ one place at a time, and a time that was asked for

    def areas(self) -> list[dict[str, Any]]:
        """What the units of each place used today; together they are the units of the day."""
        value, by = self.wh["today"], {r["id"]: r for r in self.rows}
        p, out = of_time(self.conn, self.rows, self.homes, value, self.day), {}
        for i in p.units:
            at, row = self.scope.places[i], by[i]
            spot = out.setdefault(spot_of(row, at), {"floor_id": at["floor_id"] if at else row["floor_id"], "floor_name": at["floor_name"] if at else row["floor_name"], "name": None if at else row["area_name"],
                                                     "unit_kind": at["unit_kind"] if at else None, "unit_label": at["unit_label"] if at else None, "ids": []})
            spot["ids"].append(i)
        lines = []
        for key, spot in out.items():
            t = total(Parts(beside=tuple(spot.pop("ids")), quiet=p.quiet), value, scale=1000)
            lines.append({"id": key, **spot, "today": t["total"], "missing": t["missing"]})
        return sorted(lines, key=lambda a: (-(a["today"] or 0), a["id"]))

    def range(self, start: int, end: int, by: str | None) -> tuple[dict[str, Any], list[dict[str, Any]] | None]:
        """(`EnergyRangeTotal`, its points), up to the last reading there is. By the hour it begins with a whole hour, by the day it is whole local
        days; without points each meter is what `GET /energy/consumption` answers."""
        end = until(self.now) if end > self.now // BUCKET_S * BUCKET_S else end
        if end <= start:
            raise ApiError(422, "validation", "טווח הזמן אינו תקין.", details={"fields": ["from", "to"]})
        if by == "hour":
            start, end = start // HOUR_S * HOUR_S, until(end)
        elif by == "day":
            start = day_bounds(local_date(start, self.p.tz), self.p.tz)[0]
            end = min(day_bounds(local_date(end - 1, self.p.tz), self.p.tz)[1], until(self.now))
        ids, steps, lines = [r["id"] for r in self.rows], [], {}
        if by is None:
            when = [dt.datetime.fromtimestamp(t, dt.timezone.utc) for t in (start, end)]
            try:
                wh = {i: self.p.consumption(i, *when).wh for i in ids}
            except ValueError:
                raise ApiError(422, "validation", "מחוץ לתקופת נתוני הרבע שעה אפשר לשאול רק מחצות לחצות.", details={"fields": ["from", "to"]}) from None
        else:
            steps, lines = (self._hours if by == "hour" else self._days)(ids, start, end)
            wh = {i: sum(line.values()) if line else None for i, line in lines.items()}
        p = of_time(self.conn, self.rows, self.homes, wh, start, end if end < self.now else None)
        ceased = stopped(self.p, self.rows, end)
        out = {"start": iso(start), "end": iso(end), **total(p, wh, ceased, scale=1000)}
        if by is None:
            return out, None
        chosen = same(p, wh, ceased)
        said = [(t, total(chosen, {i: line.get(t) for i, line in lines.items()}, away=away(self.rows, t, till), scale=1000)) for t, till in zip(steps, [*steps[1:], end], strict=True)]
        return out, [{"t": iso(t), **{k: one[k] for k in ("total", "main", "units", "gap", "missing")}} for t, one in said]

    def _hours(self, ids: Sequence[str], start: int, end: int) -> tuple[list[int], dict[str, dict[int, int]]]:
        steps = list(range(start, end, HOUR_S))
        if len(steps) > HOURS_MAX + 1:  # ten days back from the middle of an hour touch one hour more
            raise ApiError(422, "range_too_large", "טווח הזמן ארוך מדי לרזולוציה הזו.")
        return steps, self.p.hours(ids, start, end)

    def _days(self, ids: Sequence[str], start: int, end: int) -> tuple[list[int], dict[str, dict[int, int]]]:
        tz = self.p.tz
        d0, d1 = local_date(start, tz), local_date(end - 1, tz) + dt.timedelta(days=1)
        if (d1 - d0).days > DAYS_MAX:
            raise ApiError(422, "range_too_large", "טווח הזמן ארוך מדי.")
        days = [d0 + dt.timedelta(days=n) for n in range((d1 - d0).days)]
        at = {d: day_bounds(d, tz)[0] for d in days}
        return [at[d] for d in days], {i: {at[d]: r[0] for d, r in self.p.daily_rows(i, d0, d1).items() if r[1] > 0} for i in ids}


def shown_now(conn: sqlite3.Connection, scope: Scope, rows: Sequence[sqlite3.Row], states: Mapping[str, str], now: float) -> dict[str, ma.Shown]:
    return {i["meter_id"]: ma.Shown(i, now) for i in mm.of_meters(conn, rows, scope.reader, states=states, general=es.stale_after_minutes(conn), now=now)}


def month_start(p: EnergyProvider) -> str:
    """The first moment of the month that runs now, as the tables keep an instant."""
    return iso(day_bounds(local_date(p.now(), p.tz).replace(day=1), p.tz)[0])


def page(conn: sqlite3.Connection, principal: Principal, p: EnergyProvider, *, building: str | None, area: str | None, start: int | None, end: int | None, by: str | None,
         as_set: bool = False) -> dict[str, Any]:
    """`EnergyTotalsPage`. `as_set`: of the whole building also when a place is chosen, if the setting `energy.place_sums` says so."""
    whole = as_set and area is not None and es.value(conn, "energy.place_sums") == "building"
    area = None if whole else area
    if start is not None and start < EARLIEST:
        raise ApiError(422, "validation", "טווח הזמן אינו תקין.", details={"fields": ["from", "to"]})
    since = month_start(p)
    if start is not None:
        since = min(since, iso(start - DAY_S))  # a range by the day begins at its midnight
    scope = Scope(conn, principal, building, retired_since=since)
    read = Reading(conn, p, scope, area=area)
    span, points = (None, None) if start is None else read.range(start, end if end is not None else until(p.now()), by)
    return {**read.out(), "area": area, "whole_building": whole, "range": span, "points": points, "areas": read.areas(), **scope.extra}
