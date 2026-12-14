"""ALARM-STATS-2670 (idea 4, stage 2; docs/changes/ALARM-STATS-2670.md): what the incidents of a period say - which detector should
somebody look at, how long until somebody responded and until it was closed, by place and over time. Read from the rows the live incident
module already keeps (`incidents`, `incident_steps`, `incident_log`, the notification's acknowledges); nothing is stored here.

Which incidents: the ones OPENED in the period (local days of the installation's zone) that the reader may read (events.read at the
incident's floor, the installation when it has none) - the list's own rule.

The detector of an incident (detector_of): the one kept in the snapshot at opening (since this version: the alarm's zone, the event's
sensor or camera); for older incidents the event's camera or sensor, the map marker, the camera snapshot, and last the alarm panel itself
(`panel`: the zone was not kept). An incident somebody opened by hand has no detector - a person raised it - and is counted as such. A
trigger that joined an open incident (incident.merge_window_s) is not a second incident: the incident counts once, for its first detector.

Classes: only a classified closing counts. `rated` = real + false alarm + technical fault: a test is not an alarm, and an incident closed
without a class (before the procedure was on) is `unclassified`, never guessed. `false_share` = false alarms out of `rated`, None when
nothing was rated.

A detector is worth a look when at least LOOK_MIN of its alarms in the period were false or a technical fault and they are at least
LOOK_SHARE percent of its rated ones. Fewer than LOOK_MIN rated alarms in the whole period: there is not enough to say anything.

Times are medians ("the typical time": one alarm that waited a whole night does not hide thirty quick ones), each with the number of
incidents it was measured on:
* until seen - from the opening to the first recorded action of a person (responses): the acknowledge (here or of the notification),
  taking or handing it over, a step, a changed procedure, a note, the closing. Only incidents the system opened: whoever opened one by
  hand had seen it already. The ones still waiting for anybody are counted (`unseen`), since the median cannot show them;
* until closed - from the opening to the closing, for every closed incident.

Nothing measured is never a zero. `data` says since when there are incidents (the module's first switch-on that the audit still holds, or
the oldest incident; never before the retention edge), since when there are classes, and when the module was off inside the period; a span
before the data or inside such a gap has no counts (`measured: none`, `counts: null`), a partly covered one says `part`.

People: the answer names nobody. `handlers` (who responded first, who handled, who closed, and their times) is computed only for a reader
who may manage people - PEOPLE (`rbac.assign`, the permission that gives and takes roles) - and only from the incidents of the floors where
they hold it; everybody else gets null. That read is audited (routers/incident_stats.py)."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from dataclasses import dataclass
from statistics import median
from typing import Any, Iterable

from ..i18n import register
from ..rbac import INSTALLATION, Principal, authorize
from . import incidents as svc
from .timeutil import UTC, iso_utc, local_day_bounds, parse_utc
from .viewing_report import Period, PeriodError, period

READ = "events.read"
PEOPLE = "rbac.assign"
DEFAULT_DAYS = 30
LOOK_MIN = 3  # false alarms (or faults) of one detector in the period before it is worth a look; also the least rated alarms to say "fine"
LOOK_SHARE = 50  # ... and at least this percent of its rated alarms
LOOK_MAX = 3  # the detectors named at the top
MAX_ROWS = 20_000  # one report reads at most this many incidents (422 `period_too_large`)
AREA_TYPES = ("site", "building", "floor")
CLASSES = ("real", "false_alarm", "test", "technical_fault")

register("incstats", {
    "area": ("המקום צריך להיות site:<id>, building:<id> או floor:<id>.", "The place must be site:<id>, building:<id> or floor:<id>."),
    "area_unknown": ("המקום לא נמצא.", "The place was not found."),
    "period_too_large": ("בתקופה הזו יש יותר מדי אירועים לדוח אחד. אפשר לבחור תקופה קצרה יותר.",
                         "This period holds too many incidents for one report. Choose a shorter period."),
})


class TooLarge(Exception):
    """The period holds more than MAX_ROWS incidents."""


class UnknownArea(ValueError):
    """The place does not exist, or the reader reads no incident there (one answer for both)."""


# ---------------------------------------------------------------- the first response

@dataclass(frozen=True)
class Response:
    at: dt.datetime
    user_id: str | None


# every recorded action of a person on an incident; `{0}` = the incidents asked for. A trigger somebody added (`event_added`) is not here: the
# person reported another event, they did not respond to this incident. The system's own rows have no person and never count.
_RESPONSES = """
SELECT incident_id, at, actor_user_id FROM incident_steps WHERE kind IN ('acked', 'note', 'closed') AND actor_kind = 'user' AND incident_id IN ({0})
UNION ALL SELECT incident_id, at, actor_user_id FROM incident_log WHERE actor_user_id IS NOT NULL AND kind <> 'type_raised' AND incident_id IN ({0})
UNION ALL SELECT i.id, e.at, e.by_user_id FROM incidents i JOIN notification_events e ON e.notification_id = i.notification_id
  WHERE e.kind = 'acknowledged' AND e.by_user_id IS NOT NULL AND i.id IN ({0})
UNION ALL SELECT id, acked_at, NULL FROM incidents WHERE acked_at IS NOT NULL AND id IN ({0})
"""
_CHUNK = 200


def responses(conn: sqlite3.Connection, ids: Iterable[str]) -> dict[str, Response]:
    """The first recorded action of a person on each incident (missing = nobody responded)."""
    todo = list(ids)
    out: dict[str, Response] = {}
    for k in range(0, len(todo), _CHUNK):
        part = todo[k:k + _CHUNK]
        for iid, at, uid in conn.execute(_RESPONSES.format(",".join("?" * len(part))), part * 4).fetchall():
            t = parse_utc(at)
            cur = out.get(iid)
            if cur is None or t < cur.at or (t == cur.at and cur.user_id is None and uid):
                out[iid] = Response(t, uid)
    return out


# ---------------------------------------------------------------- the detector

@dataclass(frozen=True)
class Detector:
    kind: str  # sensor | camera | panel
    id: str
    name: str

    @property
    def key(self) -> str:
        return f"{self.kind}:{self.id}"


class Detectors:
    """Finds the detector of an incident; the names are the current ones (a renamed sensor is one sensor), the kept ones when it is gone."""

    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn
        self.cameras = svc._camera_names(conn)
        self._entity: dict[str, str | None] = {}

    def entity(self, entity_id: str) -> str | None:
        if entity_id not in self._entity:
            r = self.conn.execute("SELECT name FROM ha_entities WHERE entity_id = ? AND removed_at IS NULL", (entity_id,)).fetchone()
            self._entity[entity_id] = (r["name"] or entity_id) if r else None
        return self._entity[entity_id]

    def gone(self, d: Detector) -> bool:
        return d.id not in self.cameras if d.kind == "camera" else self.entity(d.id) is None

    def _make(self, kind: str, rid: str, kept: str | None) -> Detector:
        if kind != "camera":
            kind = "panel" if rid.startswith("alarm_control_panel.") else "sensor"
        current = self.cameras.get(rid) if kind == "camera" else self.entity(rid)
        return Detector(kind, rid, current or kept or rid)

    def of(self, row: sqlite3.Row) -> Detector | None:
        facts = svc._facts(row)
        kept = facts.get("detector")
        if isinstance(kept, dict) and kept.get("id") and kept.get("kind"):
            return self._make(str(kept["kind"]), str(kept["id"]), str(kept.get("name") or "") or None)
        if row["source"] not in ("alarm", "event"):
            return None  # opened by hand: a person raised it
        if row["source"] == "event" and row["source_ref"]:
            ev = self.conn.execute("SELECT camera_id, details_json FROM events WHERE id = ?", (row["source_ref"],)).fetchone()
            if ev is not None and ev["camera_id"]:
                return self._make("camera", ev["camera_id"], None)
            eid = _entity_of(ev["details_json"]) if ev is not None else None
            if eid:
                return self._make("sensor", eid, None)
        if row["anchor_id"]:
            a = self.conn.execute("SELECT resource_type, resource_id, label FROM map_anchors WHERE id = ?", (row["anchor_id"],)).fetchone()
            if a is not None:
                return self._make("camera" if a["resource_type"] == "camera" else "sensor", a["resource_id"], a["label"])
        for c in facts.get("cameras") or []:
            if isinstance(c, dict) and c.get("relation") == "source" and c.get("camera_id"):
                return self._make("camera", str(c["camera_id"]), c.get("name"))
        return self._make("panel", row["source_ref"], None) if row["source"] == "alarm" and row["source_ref"] else None


def _entity_of(details: str | None) -> str | None:
    try:
        d = json.loads(details or "{}")
    except ValueError:
        return None
    return d.get("entity_id") if isinstance(d, dict) else None


# ---------------------------------------------------------------- counting

@dataclass(frozen=True)
class Item:
    """One incident of the period, as every table counts it."""
    row: sqlite3.Row
    opened: dt.datetime
    closed: dt.datetime | None
    first: Response | None
    detector: Detector | None

    @property
    def by_system(self) -> bool:
        return not self.row["opened_by_user_id"]

    @property
    def seen_s(self) -> int | None:
        return max(0, int((self.first.at - self.opened).total_seconds())) if self.by_system and self.first else None

    @property
    def close_s(self) -> int | None:
        return max(0, int((self.closed - self.opened).total_seconds())) if self.closed else None


def _typical(values: list[int]) -> int | None:
    return int(median(values)) if values else None


def count(items: list[Item]) -> dict[str, Any]:
    by = {c: sum(1 for i in items if i.row["classification"] == c) for c in CLASSES}
    rated = by["real"] + by["false_alarm"] + by["technical_fault"]
    seen = [i.seen_s for i in items if i.seen_s is not None]
    closed = [i.close_s for i in items if i.close_s is not None]
    return {"incidents": len(items), "open": sum(1 for i in items if i.closed is None), **by,
            "unclassified": sum(1 for i in items if i.closed is not None and not i.row["classification"]), "rated": rated,
            "false_share": round(100 * by["false_alarm"] / rated) if rated else None,
            "seen_s": _typical(seen), "seen_n": len(seen), "unseen": sum(1 for i in items if i.by_system and i.first is None),
            "close_s": _typical(closed), "close_n": len(closed), "last_at": max((i.row["opened_at"] for i in items), default=None)}


def _bad(c: dict[str, Any]) -> int:
    return c["false_alarm"] + c["technical_fault"]


def _detector_rows(items: list[Item], finder: Detectors, floors: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    groups: dict[str, list[Item]] = {}
    for i in items:
        if i.detector:
            groups.setdefault(i.detector.key, []).append(i)
    out = []
    for key, group in groups.items():
        d, c = group[-1].detector, count(group)
        assert d is not None
        look = _bad(c) >= LOOK_MIN and 100 * _bad(c) >= LOOK_SHARE * c["rated"]
        out.append({"key": key, "kind": d.kind, "name": d.name, "removed": finder.gone(d), "place": floor_label(floors, group[-1].row["floor_id"]), "look": look,
                    "reason": ("false_alarm" if c["false_alarm"] >= c["technical_fault"] else "technical_fault") if look else None, "counts": c})
    out.sort(key=lambda r: (not r["look"], -_bad(r["counts"]), -(r["counts"]["false_share"] or 0), -r["counts"]["incidents"], r["name"].casefold(), r["key"]))
    return out


# ---------------------------------------------------------------- the places

def _floors(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """Every floor, deleted ones too (an old incident keeps its floor), in the order of the places tree."""
    return {r["id"]: dict(r) for r in conn.execute(
        "SELECT f.id, f.name, f.building_id, b.name AS building, b.site_id, s.name AS site, f.deleted_at IS NOT NULL OR b.deleted_at IS NOT NULL AS gone "
        "FROM floors f JOIN buildings b ON b.id = f.building_id LEFT JOIN sites s ON s.id = b.site_id ORDER BY s.name, b.name, f.level DESC, f.sort_order, f.name").fetchall()}


def floor_label(floors: dict[str, dict[str, Any]], floor_id: str | None) -> str | None:
    f = floors.get(floor_id or "")
    return f"{f['building']} · {f['name']}" if f else None


class Reach:
    """Where the reader holds a permission, decided once per place."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal):
        self.conn, self.principal = conn, principal
        self._seen: dict[tuple[str, tuple[str, str]], bool] = {}

    def has(self, permission: str, floor_id: str | None) -> bool:
        key = (permission, ("floor", floor_id) if floor_id else INSTALLATION)
        if key not in self._seen:
            self._seen[key] = authorize(self.conn, self.principal, permission, key[1]).allowed
        return self._seen[key]


def _area_floors(area: str | None, floors: dict[str, dict[str, Any]], reach: Reach) -> set[str] | None:
    """The floors of the place asked for that the reader reads (None = no filter). UnknownArea when there is none: the same answer for a
    place that does not exist and one that is not the reader's."""
    if not area:
        return None
    kind, _, aid = area.partition(":")
    if kind not in AREA_TYPES or not aid:
        raise ValueError("area")
    field = {"floor": "id", "building": "building_id", "site": "site_id"}[kind]
    ids = {fid for fid, f in floors.items() if f[field] == aid and reach.has(READ, fid)}
    if not ids:
        raise UnknownArea(area)
    return ids


def _area_options(floors: dict[str, dict[str, Any]], reach: Reach) -> list[dict[str, Any]]:
    """The places the reader may choose: the live floors they read, each building (and, with several, each site) above its floors."""
    mine = [f for f in floors.values() if not f["gone"] and reach.has(READ, f["id"])]
    sites = len({f["site_id"] for f in mine}) > 1
    out: list[dict[str, Any]] = []
    done: set[str] = set()
    for f in mine:
        for kind, key, name, level in (("site", "site_id", f["site"], 0), ("building", "building_id", f["building"], 1), ("floor", "id", f["name"], 2)):
            if (kind == "site" and not sites) or f"{kind}:{f[key]}" in done:
                continue
            done.add(f"{kind}:{f[key]}")
            out.append({"id": f"{kind}:{f[key]}", "name": name or "", "level": level - (not sites)})
    return out


# ---------------------------------------------------------------- since when there is data

def _off_windows(conn: sqlite3.Connection) -> tuple[dt.datetime | None, list[tuple[dt.datetime, dt.datetime | None]]]:
    """(the first switch-on of the module the audit holds, the windows it was off: a switch-off to the next switch-on)."""
    first_on, off, since = None, [], None
    for action, at in conn.execute("SELECT action, at FROM audit_log WHERE action IN ('incident.module.enable', 'incident.module.disable') AND decision = 'allowed' ORDER BY at, id").fetchall():
        t = parse_utc(at)
        if action == "incident.module.enable":
            first_on = first_on or t
            if since is not None:
                off.append((since, t))
                since = None
        elif since is None:
            since = t
    if since is not None:
        off.append((since, None))
    return first_on, off


@dataclass(frozen=True)
class Coverage:
    """Since when incidents were recorded, and when they were not."""
    start: dt.datetime | None  # None = never (no incident, no switch-on on record)
    off: list[tuple[dt.datetime, dt.datetime]]
    now: dt.datetime

    def measured(self, lo: dt.datetime, hi: dt.datetime) -> str:
        """full | part | none: how much of [lo, hi) was recorded; what has not happened yet is not missing."""
        hi = min(hi, self.now)
        if self.start is None or hi <= lo:
            return "none"
        a = max(lo, self.start)
        have = max(0.0, (hi - a).total_seconds())
        for b, e in self.off:
            have -= max(0.0, (min(e, hi) - max(b, a)).total_seconds())
        if have < 1:
            return "none"
        return "full" if have >= (hi - lo).total_seconds() - 1 else "part"


def _coverage(conn: sqlite3.Connection, oldest: str | None, p: Period) -> Coverage:
    first_on, off = _off_windows(conn)
    known = [t for t in (first_on, parse_utc(oldest) if oldest else None) if t is not None]
    now = dt.datetime.fromtimestamp(p.now, UTC)
    edge = dt.datetime.fromtimestamp(p.cutoff, UTC)
    return Coverage(max(min(known), edge) if known else None, [(b, e or now) for b, e in off], now)


# ---------------------------------------------------------------- over time

def span_days(first: dt.date, last: dt.date) -> list[tuple[dt.date, dt.date]]:
    """The rows of the table over time: days up to two weeks, seven-day spans ending on the last day up to four months, else calendar months."""
    n = (last - first).days + 1
    if n <= 14:
        return [(first + dt.timedelta(days=i),) * 2 for i in range(n)]  # type: ignore[misc]
    out: list[tuple[dt.date, dt.date]] = []
    end = last
    while end >= first:
        begin = max(first, end - dt.timedelta(days=6) if n <= 122 else end.replace(day=1))
        out.append((begin, end))
        end = begin - dt.timedelta(days=1)
    return out[::-1]


# ---------------------------------------------------------------- the people (PEOPLE only)

def _handlers(conn: sqlite3.Connection, items: list[Item]) -> list[dict[str, Any]]:
    """Per person: the incidents they were the first to respond to (and the typical time until they did), the ones assigned to them at the
    end, the ones they closed (and the typical time until then)."""
    ids = [i.row["id"] for i in items]
    closer: dict[str, str] = {}
    for k in range(0, len(ids), _CHUNK):
        part = ids[k:k + _CHUNK]
        for r in conn.execute(f"SELECT incident_id, actor_user_id FROM incident_steps WHERE kind = 'closed' AND actor_user_id IS NOT NULL AND incident_id IN ({','.join('?' * len(part))})", part).fetchall():
            closer[r[0]] = r[1]
    who: dict[str, dict[str, Any]] = {}

    def of(uid: str) -> dict[str, Any]:
        return who.setdefault(uid, {"first": [], "closed": [], "assigned": 0, "kept": ""})

    for i in items:
        if i.first and i.first.user_id and i.seen_s is not None:
            of(i.first.user_id)["first"].append(i.seen_s)
        if i.closed and i.close_s is not None and closer.get(i.row["id"]):
            of(closer[i.row["id"]])["closed"].append(i.close_s)
        if i.row["assignee_user_id"]:
            h = of(i.row["assignee_user_id"])
            h["assigned"] += 1
            h["kept"] = i.row["assignee_name"] or h["kept"]
    active = {r["id"] for r in conn.execute("SELECT id FROM users WHERE active = 1").fetchall()}
    names = svc._user_names(conn, list(who))
    out = [{"user_id": uid, "name": names.get(uid) or h["kept"] or "", "active": uid in active, "first": len(h["first"]), "first_s": _typical(h["first"]),
            "assigned": h["assigned"], "closed": len(h["closed"]), "close_s": _typical(h["closed"])} for uid, h in who.items()]
    out.sort(key=lambda h: (-(h["first"] + h["assigned"] + h["closed"]), h["name"].casefold(), h["user_id"]))
    return out


# ---------------------------------------------------------------- the answer

def ask_period(conn: sqlite3.Connection, first: str | None, last: str | None, now_ts: float) -> Period:
    """The period of the question: both local days, or neither = the last DEFAULT_DAYS days ending today (PeriodError otherwise)."""
    from .settings_store import setting_value

    zone_name, keep = str(setting_value(conn, "time.zone")), int(svc.read_settings(conn)["incidents.retention_days"])
    p = period(first, last, zone_name, now_ts, keep)
    if first is None:
        p = period((p.last - dt.timedelta(days=DEFAULT_DAYS - 1)).isoformat(), p.last.isoformat(), zone_name, now_ts, keep)
    return p


_COLUMNS = ("id, source, source_ref, floor_id, anchor_id, opened_at, opened_by_user_id, closed_at, classification, assignee_user_id, assignee_name, facts_json")


def build(conn: sqlite3.Connection, principal: Principal, p: Period, area: str | None) -> dict[str, Any]:
    """The whole answer of GET /incident-stats for this reader. The caller has checked the switches and that the reader reads somewhere."""
    reach = Reach(conn, principal)
    floors = _floors(conn)
    asked = _area_floors(area, floors, reach)

    def mine(floor_id: str | None) -> bool:
        return (asked is None or floor_id in asked) and reach.has(READ, floor_id)

    places = [r[0] for r in conn.execute("SELECT DISTINCT floor_id FROM incidents").fetchall() if mine(r[0])]
    start, hi = (dt.datetime.fromtimestamp(t, UTC) for t in (p.start, p.hi))
    inside = (iso_utc(start), iso_utc(hi))
    where = f"(floor_id IN ({','.join('?' * len([f for f in places if f]))})" + (" OR floor_id IS NULL)" if None in places else ")")
    args = [f for f in places if f]
    oldest, classified = conn.execute(f"SELECT MIN(opened_at), MIN(CASE WHEN classification IS NOT NULL THEN closed_at END) FROM incidents WHERE {where}", args).fetchone()
    if conn.execute(f"SELECT COUNT(*) FROM incidents WHERE opened_at >= ? AND opened_at < ? AND {where}", (*inside, *args)).fetchone()[0] > MAX_ROWS:
        raise TooLarge()
    rows = conn.execute(f"SELECT {_COLUMNS} FROM incidents WHERE opened_at >= ? AND opened_at < ? AND {where} ORDER BY opened_at, rowid", (*inside, *args)).fetchall()
    first = responses(conn, [r["id"] for r in rows])
    finder = Detectors(conn)
    items = [Item(r, parse_utc(r["opened_at"]), parse_utc(r["closed_at"]) if r["closed_at"] else None, first.get(r["id"]), finder.of(r)) for r in rows]

    cover = _coverage(conn, oldest, p)
    measured = cover.measured(start, hi)
    totals = count(items) if measured != "none" or items else None
    detectors = _detector_rows(items, finder, floors)
    look = [d["key"] for d in detectors if d["look"]][:LOOK_MAX]
    state = "look" if look else "fine" if totals and totals["rated"] >= LOOK_MIN else "not_enough"

    by_floor: dict[str | None, list[Item]] = {}
    for i in items:
        by_floor.setdefault(i.row["floor_id"], []).append(i)
    areas = [{"floor_id": fid, "name": floor_label(floors, fid), "counts": count(group)} for fid, group in by_floor.items()]
    areas.sort(key=lambda a: (-_bad(a["counts"]), -a["counts"]["incidents"], a["name"] or "￿"))

    spans = []
    tz = _tz(p)
    for a, b in span_days(p.first, p.last):
        lo, end = local_day_bounds(a, tz)[0], local_day_bounds(b, tz)[1]
        group = [i for i in items if lo <= i.opened < end]
        how = cover.measured(lo, end)
        spans.append({"from": a.isoformat(), "to": b.isoformat(), "measured": how, "counts": count(group) if how != "none" or group else None})

    people = reach.has(PEOPLE, None) or any(reach.has(PEOPLE, f) for f in (asked if asked is not None else floors) if mine(f))
    return {
        "period": {"from": p.first.isoformat(), "to": p.last.isoformat(), "zone": p.zone, "days": p.days, "generated_at": iso_utc(cover.now)},
        "area": area,
        "data": {"incidents_from": iso_utc(cover.start) if cover.start else None, "classified_from": classified, "measured": measured,
                 "off": [{"from": iso_utc(b), "to": iso_utc(e)} for b, e in cover.off if e > max(start, cover.start or start) and b < min(hi, cover.now)],
                 "auto_open": bool(svc.read_settings(conn)["incident.auto_open.alarm"]), "retention_days": p.retention_days},
        "rule": {"min": LOOK_MIN, "share": LOOK_SHARE},
        "totals": totals, "no_detector": sum(1 for i in items if i.detector is None),
        "advice": {"state": state, "detectors": look},
        "detectors": detectors, "areas": areas, "spans": spans,
        "handlers": _handlers(conn, [i for i in items if reach.has(PEOPLE, i.row["floor_id"])]) if people else None,
        "options": {"areas": _area_options(floors, reach)},
    }


def _tz(p: Period) -> Any:
    from .timeutil import zone

    return zone(p.zone)


__all__ = ["Period", "PeriodError", "TooLarge", "UnknownArea", "ask_period", "build", "responses", "span_days"]
