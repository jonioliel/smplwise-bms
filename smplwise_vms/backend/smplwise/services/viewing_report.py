"""VIEWING-REPORT-2640 (docs/changes/VIEWING-REPORT-2640.md; owner ideas page 12.12, card 7 "דוח צפייה במצלמות"): who watched which
camera, when, for how long, live or recorded, and what was exported - read from the audit rows the media routers already write:

* routers/media.py: `video.live.start` / `video.live.stop` (one pair per live socket; the stop row carries the session id and the length in
  seconds, the start row the session id);
* routers/playback.py: `video.playback.start` / `.seek` / `.stop` (session id in every row; the start and seek rows carry the recording
  position asked for, `start_at`);
* routers/playback_groups.py: `video.playback.group` / `.group.seek` / `.group.stop` (one row per synchronised group, the member cameras
  listed in the start row);
* routers/exports.py: `video.export.create` / `.download` / `.delete` / `.cancel` (the job id; the create row the recording range);
* rbac.require: a refusal is recorded under the permission's own name (`video.live`, `video.playback`, `video.export`, decision `denied`).

Nothing new is recorded for the viewing itself; this module only reads.

Sessions
* live: the stop row alone gives [stop - seconds, stop]. A start row without a stop row is a session still running (the media router's
  registry has it: `open`, counted until now) or one whose stop row was never written (the process ended under it: `unclosed`, no
  length - never guessed).
* playback: start / seek / stop rows paired by the session id. A session without a stop row that the playback registry no longer holds
  ended without one (the idle lease expired, the tab vanished): its end is the last row seen (`estimated`, a lower bound); with no row
  after the start it is `unclosed`.
* playback group: the start row names every member camera; each member that played is one playback session of the group's length.
* exports and refusals: one line per row.

Time: inside, every instant is UTC epoch seconds. The period is a span of LOCAL days of the installation's IANA zone (`time.zone`):
[00:00 of the first day, 24:00 of the last day), each edge converted by the zone's rules (a 23- or 25-hour day is exact; no fixed offset).
A session crossing an edge of the period is listed with its real start and end; its time inside the period is what the totals count.
One person's watching time on one camera is the UNION of their sessions there (two tabs on the same camera at once count once); a
camera's time is the sum over people; the totals are the sum over people.

Authorization (docs/security/HA_IDENTITY_RBAC_HE.md section 15 "audit": reading the audit stays `audit.read` at the installation):
the router requires it before anything is read; rows of a camera the reader is explicitly denied `audit.read` on (a deny binding of a
role holding it anywhere on the camera's chain) are left out everywhere - totals, lists, the filter choices - see `Reach`. A home-platform
camera (`ha_entity`) has no camera scope (the rule of routers/media.live_ha_ws): its rows follow the installation grant. Retention: rows
older than `audit.retention_days` are never read, even before the janitor pruned them.
"""
from __future__ import annotations

import datetime as dt
import heapq
import json
import re
import sqlite3
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Iterable, Iterator

from ..i18n import register
from ..rbac import Principal, authorize
from .timeutil import UTC, local_day_bounds
from .timeutil import zone as tz_zone

PERMISSION = "audit.read"
KINDS = ("live", "playback", "export", "refused")
RTYPES = ("camera", "ha_entity")
AREA_TYPES = ("site", "building", "floor")
MAX_DAYS = 366  # one year (a leap year included); the audit keeps 365 days by default
DEFAULT_DAYS = 7
LIST_LIMIT = 500  # the newest lines the screen receives (the CSV carries every line)
PB_LOOKBACK_S = 86400  # a playback stop inside the period whose start row is older than this counts from the period's start
DAY_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HA_CAMERA_RE = re.compile(r"^camera\.[A-Za-z0-9_]{1,200}$")  # = services/camera_cards.HA_CAMERA_RE (the live-ha route's id rule)

LIVE_START, LIVE_STOP = "video.live.start", "video.live.stop"
PB_START, PB_SEEK, PB_STOP = "video.playback.start", "video.playback.seek", "video.playback.stop"
PBG_START, PBG_SEEK, PBG_STOP = "video.playback.group", "video.playback.group.seek", "video.playback.group.stop"
EXPORT_ACTIONS = ("video.export.create", "video.export.download", "video.export.delete", "video.export.cancel")
REFUSED_ACTIONS = ("video.live", "video.playback", "video.export")

register("viewing", {
    "period_format": ("התאריך צריך להיות בצורה YYYY-MM-DD.", "The date must be in the form YYYY-MM-DD."),
    "period_partial": ("צריך לבחור גם תאריך התחלה וגם תאריך סיום.", "Choose both a start date and an end date."),
    "period_order": ("תאריך ההתחלה מאוחר מתאריך הסיום.", "The start date is after the end date."),
    "period_future": ("תאריך הסיום עוד לא הגיע.", "The end date is in the future."),
    "period_too_long": ("אפשר להציג עד {days} ימים בדוח אחד.", "One report can show up to {days} days."),
    "kinds": ("סוג לא מוכר. הסוגים: live, playback, export, refused.", "Unknown kind. The kinds are: live, playback, export, refused."),
    "area": ("המקום צריך להיות site:<id>, building:<id> או floor:<id>.", "The place must be site:<id>, building:<id> or floor:<id>."),
    "area_unknown": ("המקום לא נמצא.", "The place was not found."),
    "pdf_unavailable": ("לא ניתן להפיק את דוח הצפייה כרגע.", "The viewing report cannot be produced right now."),
    "pdf_too_large": ("דוח הצפייה גדול מדי. אפשר לקצר את התקופה או לסנן ולנסות שוב.",
                      "The viewing report is too large. Choose a shorter period or a filter and try again."),
})

# a JSON field of the row's details; a row whose details are not JSON reads NULL (never an error that would stop the report)
_J = "CASE WHEN json_valid(details_json) THEN json_extract(details_json, '$.{0}') END"
_EPOCH = "CAST(strftime('%s', at) AS INTEGER)"


def iso(ts: float) -> str:
    return dt.datetime.fromtimestamp(int(ts), UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def rtype_of(resource_id: str) -> str:
    """A home-platform camera entity id (`camera.x`) or a registered camera id."""
    return "ha_entity" if HA_CAMERA_RE.fullmatch(resource_id or "") else "camera"


# ---------------------------------------------------------------- the period

class PeriodError(ValueError):
    """A period the report refuses: `field` (from | to) and a closed `reason` (format | order | future | too_long | partial)."""

    def __init__(self, field_name: str, reason: str):
        super().__init__(f"{field_name}: {reason}")
        self.field = field_name
        self.reason = reason


@dataclass(frozen=True)
class Period:
    first: dt.date  # the first local day
    last: dt.date  # the last local day (included)
    zone: str
    start: int  # 00:00 of `first` (epoch)
    hi: int  # 24:00 of `last` (epoch, excluded)
    lo: int  # the instant rows are read from: `start`, or the retention edge when that is later
    now: int
    retention_days: int
    earliest: dt.date  # the local day of the retention edge: no row before it is read
    clamped: bool  # the period starts before the retention edge

    @property
    def days(self) -> int:
        return (self.last - self.first).days + 1


def _day(text: str, name: str) -> dt.date:
    if not DAY_RE.fullmatch(text or ""):
        raise PeriodError(name, "format")
    try:
        return dt.date.fromisoformat(text)
    except ValueError:
        raise PeriodError(name, "format") from None


def period(first_text: str | None, last_text: str | None, zone_name: str, now_ts: float, retention_days: int) -> Period:
    """The report's period from two local days `YYYY-MM-DD` (both, or neither = the last DEFAULT_DAYS days ending today)."""
    tz = tz_zone(zone_name)
    now = int(now_ts)
    today = dt.datetime.fromtimestamp(now, UTC).astimezone(tz).date()
    if first_text is None and last_text is None:
        first, last = today - dt.timedelta(days=DEFAULT_DAYS - 1), today
    elif first_text is None or last_text is None:
        raise PeriodError("from" if first_text is None else "to", "partial")
    else:
        first, last = _day(first_text, "from"), _day(last_text, "to")
    if last > today:
        raise PeriodError("to", "future")
    if first > last:
        raise PeriodError("from", "order")
    if (last - first).days + 1 > MAX_DAYS:
        raise PeriodError("from", "too_long")
    start = int(local_day_bounds(first, tz)[0].timestamp())
    hi = int(local_day_bounds(last, tz)[1].timestamp())
    cutoff = now - max(1, int(retention_days)) * 86400  # services/audit.prune deletes rows with `at` before this instant
    lo = min(max(start, cutoff), hi)
    earliest = dt.datetime.fromtimestamp(cutoff, UTC).astimezone(tz).date()
    return Period(first, last, getattr(tz, "key", zone_name), start, hi, lo, now, int(retention_days), earliest, start < cutoff)


# ---------------------------------------------------------------- the filters and the reader's reach

@dataclass(frozen=True)
class Filters:
    user_id: str | None = None
    camera: str | None = None  # a registered camera id or a home-platform camera entity id
    area: tuple[str, str] | None = None  # (site | building | floor, id)
    kinds: tuple[str, ...] = KINDS

    def ids(self) -> dict[str, Any]:
        """The filter as ids only (the report's own audit row)."""
        return {"user": self.user_id, "camera": self.camera, "area": f"{self.area[0]}:{self.area[1]}" if self.area else None, "kinds": list(self.kinds)}


class Reach:
    """Which cameras' rows this reader may see in the report: `audit.read` on the camera (services/access.camera_scope - deny-overrides
    along the camera's chain, computed once per request). A camera no longer registered (removed since) is decided on its own id
    (rbac.authorize on ("camera", id): only an explicit deny on that id or on the installation takes it away). A home-platform camera
    follows the installation grant the router already required."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal):
        from .access import camera_scope

        self._conn = conn
        self._principal = principal
        self.scope = camera_scope(conn, principal, PERMISSION)
        self.registered = frozenset(r[0] for r in conn.execute("SELECT id FROM cameras").fetchall())
        self.denied = frozenset() if self.scope.everything else frozenset(self.registered - self.scope.ids)
        self._memo: dict[str, bool] = {}

    def allows(self, rtype: str, rid: str | None) -> bool:
        if not rid:
            return False
        if rtype == "ha_entity":
            return True
        if rtype != "camera":
            return False
        if self.scope.everything:
            return True
        if rid in self.registered:
            return rid in self.scope.ids
        if rid not in self._memo:
            self._memo[rid] = authorize(self._conn, self._principal, PERMISSION, ("camera", rid)).allowed
        return self._memo[rid]


# ---------------------------------------------------------------- names and places

@dataclass
class Names:
    users: dict[str, tuple[str, str, bool]] = field(default_factory=dict)  # id -> (display name, username, active)
    cameras: dict[str, tuple[str, bool]] = field(default_factory=dict)  # id -> (name, enabled)
    entities: dict[str, str] = field(default_factory=dict)  # home-platform camera entity id -> name
    places: dict[tuple[str, str], list[tuple[str, str, str]]] = field(default_factory=dict)  # (rtype, id) -> [(site, building, floor)]
    sites: dict[str, str] = field(default_factory=dict)
    buildings: dict[str, tuple[str, str]] = field(default_factory=dict)  # id -> (name, site id)
    floors: dict[str, tuple[str, str]] = field(default_factory=dict)  # id -> (name, building id)

    def user(self, uid: str | None, username: str | None) -> str:
        u = self.users.get(uid or "")
        if u:
            return u[0] or u[1] or (username or uid or "")
        return username or uid or ""

    def username(self, uid: str | None, username: str | None) -> str:
        u = self.users.get(uid or "")
        return (u[1] if u else "") or username or ""

    def camera(self, rtype: str, rid: str) -> str:
        if rtype == "ha_entity":
            return self.entities.get(rid) or rid
        c = self.cameras.get(rid)
        return c[0] if c else ""

    def removed(self, rtype: str, rid: str) -> bool:
        return rtype == "camera" and rid not in self.cameras

    def place(self, rtype: str, rid: str) -> str:
        out: list[str] = []
        many_sites = len(self.sites) > 1
        for sid, bid, fid in self.places.get((rtype, rid), []):
            parts = [self.sites.get(sid, "")] if many_sites else []
            parts += [self.buildings.get(bid, ("", ""))[0], self.floors.get(fid, ("", ""))[0]]
            label = " · ".join(p for p in parts if p)
            if label and label not in out:
                out.append(label)
        return ", ".join(out)


def names(conn: sqlite3.Connection) -> Names:
    n = Names()
    for r in conn.execute("SELECT id, username, display_name, active FROM users").fetchall():
        n.users[r[0]] = (r[2] or "", r[1] or "", bool(r[3]))
    for r in conn.execute("SELECT id, alias, name_source, channel, enabled FROM cameras").fetchall():
        n.cameras[r[0]] = (r[1] or r[2] or f"#{r[3]}", bool(r[4]))
    for r in conn.execute("SELECT entity_id, name, original_name FROM ha_entities WHERE domain = 'camera'").fetchall():
        n.entities[r[0]] = r[1] or r[2] or r[0]
    for r in conn.execute("SELECT id, name FROM sites WHERE deleted_at IS NULL").fetchall():
        n.sites[r[0]] = r[1]
    for r in conn.execute("SELECT id, name, site_id FROM buildings WHERE deleted_at IS NULL").fetchall():
        n.buildings[r[0]] = (r[1], r[2])
    for r in conn.execute("SELECT id, name, building_id FROM floors WHERE deleted_at IS NULL").fetchall():
        n.floors[r[0]] = (r[1], r[2])
    anchored = conn.execute("SELECT DISTINCT resource_type, resource_id, floor_id FROM map_anchors WHERE effective_to IS NULL AND resource_type IN ('camera', 'ha_entity')").fetchall()
    from .shared_spaces import mirrored_anchor_floors  # CR-009: a camera in a shared room hangs on every floor that shows the room

    pairs = [(r[0], r[1], r[2]) for r in anchored] + [(rt, rid, fid) for (rt, rid), fl in mirrored_anchor_floors(conn).items() if rt in RTYPES for fid, _home in fl]
    for rt, rid, fid in pairs:
        if fid not in n.floors:
            continue
        bid = n.floors[fid][1]
        sid = n.buildings.get(bid, ("", ""))[1]
        entry = (sid, bid, fid)
        lst = n.places.setdefault((rt, rid), [])
        if entry not in lst:
            lst.append(entry)
    return n


def area_exists(n: Names, area: tuple[str, str]) -> bool:
    kind, aid = area
    return aid in (n.sites if kind == "site" else n.buildings if kind == "building" else n.floors)


def area_members(n: Names, area: tuple[str, str]) -> set[tuple[str, str]]:
    """Every camera (and home-platform camera) placed in the area: a floor, a building's floors, a site's buildings' floors."""
    kind, aid = area
    idx = {"site": 0, "building": 1, "floor": 2}[kind]
    return {key for key, places in n.places.items() if any(p[idx] == aid for p in places)}


# ---------------------------------------------------------------- sessions

@dataclass(slots=True)
class Session:
    kind: str  # live | playback | export | refused
    start: int  # epoch; for an export / refusal line: the row's instant
    end: int | None  # epoch; None = no end (an `unclosed` session, an export / refusal line)
    state: str  # closed | open | unclosed | estimated | event
    uid: str
    uname: str
    rtype: str
    rid: str
    remote: bool = False
    sid: str = ""
    action: str = ""  # export: create | download | delete | cancel; refusal: the permission
    reason: str = ""  # live: why the session ended (when not plainly); refusal: the refusal's reason
    media_from: str = ""  # playback: the first recording position asked for; export: the range's start
    media_to: str = ""  # export: the range's end
    seeks: int = 0
    group: bool = False
    start_before: bool = False  # playback: the start row is older than the scan; `start` is that bound

    def inside(self, p: Period) -> int:
        """Seconds of this session inside the period (0 for a line without a length)."""
        if self.end is None or self.state in ("event", "unclosed"):
            return 0
        return max(0, min(self.end, p.hi, p.now) - max(self.start, p.lo))


@dataclass(frozen=True)
class Running:
    """What the media registries hold right now (routers pass it in: the registries live there)."""
    live: dict[str, tuple[str, str, str, float]] = field(default_factory=dict)  # session id -> (resource id, user id, username, started epoch)
    playback: frozenset[str] = frozenset()  # playback session ids still running
    groups: frozenset[str] = frozenset()  # playback group ids still running


def _resource_sql(f: Filters, reach: Reach, members: set[tuple[str, str]] | None) -> tuple[str, list[Any]]:
    """The WHERE fragment shared by the per-camera statements: the camera kinds, the filters, the reader's denied cameras."""
    parts = ["resource_type IN ('camera', 'ha_entity')"]
    args: list[Any] = []
    if f.user_id:
        parts.append("actor_user_id = ?")
        args.append(f.user_id)
    if f.camera:
        parts.append("resource_type = ? AND resource_id = ?")
        args += [rtype_of(f.camera), f.camera]
    if members is not None:
        sub = []
        for rt in RTYPES:
            ids = sorted(r for t, r in members if t == rt)
            if ids:
                sub.append(f"(resource_type = '{rt}' AND resource_id IN ({','.join('?' * len(ids))}))")
                args += ids
        parts.append("(" + " OR ".join(sub) + ")" if sub else "0")
    if reach.denied:
        ids = sorted(reach.denied)
        parts.append(f"NOT (resource_type = 'camera' AND resource_id IN ({','.join('?' * len(ids))}))")
        args += ids
    return " AND ".join(parts), args


def _remote(channel: Any) -> bool:
    return channel == "remote"


def _live_closed(conn: sqlite3.Connection, p: Period, where: str, args: list[Any]) -> Iterator[Session]:
    """Every live session with a stop row that overlaps the period, by start. The stop row says when it ended and how long it ran; rows
    from the period's start to now are read (a session that started inside the period may end long after it)."""
    sql = f"""SELECT e - secs AS s, e, actor_user_id, actor_username, resource_type, resource_id, sid, ch, why FROM (
                SELECT {_EPOCH} AS e, CAST(COALESCE({_J.format('seconds')}, 0) AS INTEGER) AS secs, actor_user_id, actor_username,
                       resource_type, resource_id, {_J.format('session')} AS sid, {_J.format('channel')} AS ch, {_J.format('reason')} AS why
                FROM audit_log WHERE action = '{LIVE_STOP}' AND decision = 'allowed' AND at >= ? AND {where})
              WHERE e - secs < ? AND (e > ? OR secs = 0) ORDER BY s, e"""
    # half-open [lo, hi): a session that ended exactly at the period's first instant is not in it (an instant one starting there is)
    for s, e, uid, uname, rt, rid, sid, ch, why in conn.execute(sql, [iso(p.lo), *args, p.hi, p.lo]):
        yield Session("live", int(s), int(e), "closed", uid or "", uname or "", rt, rid or "", _remote(ch), str(sid or ""),
                      reason=why if why in ("access_lost", "upstream_failure") else "")


def _live_unpaired(conn: sqlite3.Connection, p: Period, where: str, args: list[Any], running: Running, f: Filters, reach: Reach,
                   members: set[tuple[str, str]] | None) -> list[Session]:
    """Live sessions with no stop row: a start row inside the period whose session never stopped (running now: `open`; otherwise
    `unclosed`), and sessions the registry holds that started before the period (their start row is older than the period)."""
    sql = f"""SELECT {_EPOCH}, actor_user_id, actor_username, resource_type, resource_id, sid, ch FROM (
                SELECT at, actor_user_id, actor_username, resource_type, resource_id, {_J.format('session')} AS sid, {_J.format('channel')} AS ch
                FROM audit_log WHERE action = '{LIVE_START}' AND decision = 'allowed' AND at >= ? AND at < ? AND {where})
              WHERE sid IS NOT NULL AND sid NOT IN (
                SELECT {_J.format('session')} FROM audit_log WHERE action = '{LIVE_STOP}' AND at >= ? AND {where} AND {_J.format('session')} IS NOT NULL)"""
    out: list[Session] = []
    seen: set[str] = set()
    for t, uid, uname, rt, rid, sid, ch in conn.execute(sql, [iso(p.lo), iso(p.hi), *args, iso(p.lo), *args]):
        sid = str(sid)
        seen.add(sid)
        is_open = sid in running.live
        out.append(Session("live", int(t), p.now if is_open else None, "open" if is_open else "unclosed", uid or "", uname or "", rt, rid or "",
                           _remote(ch), sid))
    for sid, (rid, uid, uname, started) in running.live.items():
        if sid in seen or started >= p.lo or p.now <= p.lo:
            continue  # a session that started inside the period has its start row there (found above)
        rt = rtype_of(rid)
        if not _matches(f, reach, members, uid, rt, rid):
            continue
        out.append(Session("live", int(started), p.now, "open", uid, uname, rt, rid, False, sid))
    out.sort(key=lambda x: (x.start, x.end or 0))
    return out


def _matches(f: Filters, reach: Reach, members: set[tuple[str, str]] | None, uid: str, rt: str, rid: str) -> bool:
    """The Python form of `_resource_sql` (for the lines a statement cannot filter: group members, running sessions)."""
    if rt not in RTYPES or not reach.allows(rt, rid):
        return False
    if f.user_id and uid != f.user_id:
        return False
    if f.camera and (rt, rid) != (rtype_of(f.camera), f.camera):
        return False
    return members is None or (rt, rid) in members


def _playback(conn: sqlite3.Connection, p: Period, where: str, args: list[Any], running: Running) -> list[Session]:
    """Playback sessions paired by their id: start, seeks, stop. Rows from a day before the period to now are read."""
    sql = f"""SELECT {_EPOCH}, action, actor_user_id, actor_username, resource_type, resource_id, {_J.format('session')}, {_J.format('channel')},
                     {_J.format('start_at')}
              FROM audit_log WHERE action IN ('{PB_START}', '{PB_SEEK}', '{PB_STOP}') AND decision = 'allowed' AND at >= ? AND {where}
              ORDER BY at, id"""
    scan_lo = p.lo - PB_LOOKBACK_S
    acc: dict[str, dict[str, Any]] = {}
    for t, action, uid, uname, rt, rid, sid, ch, media in conn.execute(sql, [iso(scan_lo), *args]):
        if not sid:
            continue
        a = acc.setdefault(str(sid), {"start": None, "stop": None, "last": int(t), "uid": uid or "", "uname": uname or "", "rt": rt, "rid": rid or "",
                                      "remote": False, "media": "", "seeks": 0})
        a["last"] = max(a["last"], int(t))
        a["remote"] = a["remote"] or _remote(ch)
        if action == PB_START:
            a["start"] = int(t)
            a["media"] = media or a["media"]
        elif action == PB_SEEK:
            a["seeks"] += 1
            if not a["media"]:
                a["media"] = media or ""
        else:
            a["stop"] = int(t)
    out: list[Session] = []
    for sid, a in acc.items():
        out.extend(_pb_session(p, sid, a, running.playback, scan_lo, group=False))
    return out


def _pb_session(p: Period, sid: str, a: dict[str, Any], running_ids: frozenset[str], scan_lo: int, group: bool) -> list[Session]:
    start, stop = a["start"], a["stop"]
    if start is None and stop is None:
        return []  # seeks only: the start is older than the scan and the stop is missing - nothing reliable to show
    before = start is None
    s = scan_lo if before else start
    if stop is not None:
        end, state = stop, "closed"
    elif sid in running_ids:
        end, state = p.now, "open"
    elif a["last"] > s:
        end, state = a["last"], "estimated"
    else:
        end, state = None, "unclosed"
    if s >= p.hi or (end is not None and (end < p.lo or (end == p.lo and s < p.lo))) or (end is None and s < p.lo):
        return []
    return [Session("playback", s, end, state, a["uid"], a["uname"], a["rt"], a["rid"], a["remote"], sid, media_from=a["media"] or "",
                    seeks=a["seeks"], group=group, start_before=before)]


def _groups(conn: sqlite3.Connection, p: Period, f: Filters, reach: Reach, members: set[tuple[str, str]] | None, running: Running) -> list[Session]:
    """Synchronised playback groups: each member camera that played is one playback session of the group's length."""
    user = "AND actor_user_id = ?" if f.user_id else ""
    sql = f"""SELECT {_EPOCH}, action, actor_user_id, actor_username, {_J.format('group')}, {_J.format('cameras')}, {_J.format('missing')},
                     {_J.format('channel')}, {_J.format('start_at')}
              FROM audit_log WHERE action IN ('{PBG_START}', '{PBG_SEEK}', '{PBG_STOP}') AND decision = 'allowed' AND at >= ? {user} ORDER BY at, id"""
    scan_lo = p.lo - PB_LOOKBACK_S
    acc: dict[str, dict[str, Any]] = {}
    for t, action, uid, uname, gid, cams, missing, ch, media in conn.execute(sql, [iso(scan_lo)] + ([f.user_id] if f.user_id else [])):
        if not gid:
            continue
        a = acc.setdefault(str(gid), {"start": None, "stop": None, "last": int(t), "uid": uid or "", "uname": uname or "", "remote": False, "media": "",
                                      "seeks": 0, "cams": []})
        a["last"] = max(a["last"], int(t))
        a["remote"] = a["remote"] or _remote(ch)
        if action == PBG_START:
            a["start"] = int(t)
            a["media"] = media or ""
            a["cams"] = _members(cams, missing)
        elif action == PBG_SEEK:
            a["seeks"] += 1
        else:
            a["stop"] = int(t)
    out: list[Session] = []
    for gid, a in acc.items():
        for cam in a["cams"]:
            rt = rtype_of(cam)
            if not _matches(f, reach, members, a["uid"], rt, cam):
                continue
            for s in _pb_session(p, gid, {**a, "rt": rt, "rid": cam}, running.groups, scan_lo, group=True):
                s.sid = f"{gid}:{cam}"
                out.append(s)
    return out


def _members(cams: Any, missing: Any) -> list[str]:
    try:
        ids = json.loads(cams) if isinstance(cams, str) else []
        gone = json.loads(missing) if isinstance(missing, str) else {}
    except ValueError:
        return []
    if not isinstance(ids, list):
        return []
    gone = gone if isinstance(gone, dict) else {}
    return [str(c) for c in ids if isinstance(c, str) and c not in gone]


def _exports(conn: sqlite3.Connection, p: Period, where: str, args: list[Any]) -> Iterator[Session]:
    marks = ", ".join(f"'{a}'" for a in EXPORT_ACTIONS)
    sql = f"""SELECT {_EPOCH}, action, actor_user_id, actor_username, resource_type, resource_id, {_J.format('job')}, {_J.format('from')}, {_J.format('to')},
                     {_J.format('channel')}
              FROM audit_log WHERE action IN ({marks}) AND decision = 'allowed' AND at >= ? AND at < ? AND {where} ORDER BY at, id"""
    for t, action, uid, uname, rt, rid, job, frm, to, ch in conn.execute(sql, [iso(p.lo), iso(p.hi), *args]):
        yield Session("export", int(t), None, "event", uid or "", uname or "", rt, rid or "", _remote(ch), str(job or ""), action=action.rsplit(".", 1)[1],
                      media_from=frm or "", media_to=to or "")


def _refused(conn: sqlite3.Connection, p: Period, where: str, args: list[Any]) -> Iterator[Session]:
    marks = ", ".join(f"'{a}'" for a in REFUSED_ACTIONS)
    sql = f"""SELECT {_EPOCH}, action, actor_user_id, actor_username, resource_type, resource_id, reason, {_J.format('channel')}
              FROM audit_log WHERE action IN ({marks}) AND decision = 'denied' AND at >= ? AND at < ? AND {where} ORDER BY at, id"""
    for t, action, uid, uname, rt, rid, reason, ch in conn.execute(sql, [iso(p.lo), iso(p.hi), *args]):
        yield Session("refused", int(t), None, "event", uid or "", uname or "", rt, rid or "", _remote(ch), action=action, reason=reason or "")


def sessions(conn: sqlite3.Connection, p: Period, f: Filters, reach: Reach, n: Names, running: Running) -> Iterator[Session]:
    """Every line of the report in time order (by start; a line without a length by its instant), the reader's reach applied."""
    members = area_members(n, f.area) if f.area else None
    where, args = _resource_sql(f, reach, members)
    streams: list[Iterable[Session]] = []
    if p.lo < p.hi:
        if "live" in f.kinds:
            streams += [_live_closed(conn, p, where, args), _live_unpaired(conn, p, where, args, running, f, reach, members)]
        if "playback" in f.kinds:
            pb = _playback(conn, p, where, args, running) + _groups(conn, p, f, reach, members, running)
            pb.sort(key=lambda x: (x.start, x.end or 0))
            streams.append(pb)
        if "export" in f.kinds:
            streams.append(_exports(conn, p, where, args))
        if "refused" in f.kinds:
            streams.append(_refused(conn, p, where, args))
    for s in heapq.merge(*streams, key=lambda x: (x.start, x.end or 0)):
        if reach.allows(s.rtype, s.rid):  # a camera removed since: decided on its own id (the statement left only the registered denied ones out)
            yield s


# ---------------------------------------------------------------- the summary

class _Union:
    """The union of one person's intervals on one camera, fed in start order."""
    __slots__ = ("a", "b", "total")

    def __init__(self) -> None:
        self.a = self.b = -1
        self.total = 0

    def add(self, a: int, b: int) -> None:
        if a > self.b:
            if self.b > self.a:
                self.total += self.b - self.a
            self.a, self.b = a, b
        elif b > self.b:
            self.b = b

    def value(self) -> int:
        return self.total + (self.b - self.a if self.b > self.a else 0)


def _blank(**extra: Any) -> dict[str, Any]:
    return {"sessions": 0, "live_sessions": 0, "playback_sessions": 0, "live_seconds": 0, "playback_seconds": 0, "exports": 0, "downloads": 0,
            "refused": 0, "last_at": 0, **extra}


def summarize(lines: Iterable[Session], p: Period, list_limit: int = LIST_LIMIT) -> dict[str, Any]:
    """Totals, per person, per camera and the newest `list_limit` lines (the stream is in time order: the newest are the last ones)."""
    unions: dict[tuple[str, str, str, str], _Union] = {}
    users: dict[str, dict[str, Any]] = {}
    cams: dict[tuple[str, str], dict[str, Any]] = {}
    user_cams: dict[str, set[tuple[str, str]]] = {}
    cam_users: dict[tuple[str, str], set[str]] = {}
    recent: deque[Session] = deque(maxlen=max(0, list_limit))
    states = {"open": 0, "unclosed": 0, "estimated": 0}
    total = 0
    deletions = 0
    for s in lines:
        total += 1
        recent.append(s)
        u = users.setdefault(s.uid, _blank(uname=s.uname))
        c = cams.setdefault((s.rtype, s.rid), _blank())
        last = s.start if s.end is None else min(s.end, p.now)
        for agg in (u, c):
            agg["last_at"] = max(agg["last_at"], last)
        if s.kind in ("live", "playback"):
            for agg in (u, c):
                agg["sessions"] += 1
                agg[f"{s.kind}_sessions"] += 1
            if s.state in states:
                states[s.state] += 1
            a, b = max(s.start, p.lo), (min(s.end, p.hi, p.now) if s.end is not None and s.state != "unclosed" else None)
            if b is not None and b > a:
                unions.setdefault((s.uid, s.rtype, s.rid, s.kind), _Union()).add(a, b)
            user_cams.setdefault(s.uid, set()).add((s.rtype, s.rid))
            cam_users.setdefault((s.rtype, s.rid), set()).add(s.uid)
        elif s.kind == "export":
            if s.action == "create":
                u["exports"] += 1
                c["exports"] += 1
            elif s.action == "download":
                u["downloads"] += 1
                c["downloads"] += 1
            elif s.action == "delete":
                deletions += 1
        elif s.kind == "refused":
            u["refused"] += 1
            c["refused"] += 1
    for (uid, rt, rid, kind), un in unions.items():
        secs = un.value()
        users[uid][f"{kind}_seconds"] += secs
        cams[(rt, rid)][f"{kind}_seconds"] += secs
    for uid, agg in users.items():
        agg["cameras"] = len(user_cams.get(uid, ()))
    for key, agg in cams.items():
        agg["users"] = len(cam_users.get(key, ()))
    totals = {
        "sessions": sum(a["sessions"] for a in users.values()),
        "live_sessions": sum(a["live_sessions"] for a in users.values()),
        "playback_sessions": sum(a["playback_sessions"] for a in users.values()),
        "live_seconds": sum(a["live_seconds"] for a in users.values()),
        "playback_seconds": sum(a["playback_seconds"] for a in users.values()),
        "exports": sum(a["exports"] for a in users.values()),
        "downloads": sum(a["downloads"] for a in users.values()),
        "deletions": deletions,
        "refused": sum(a["refused"] for a in users.values()),
        "users": sum(1 for a in users.values() if a["sessions"] or a["exports"] or a["downloads"]),
        "cameras": sum(1 for a in cams.values() if a["sessions"] or a["exports"] or a["downloads"]),
        **states,
        "lines": total,
    }
    totals["watch_seconds"] = totals["live_seconds"] + totals["playback_seconds"]
    return {"totals": totals, "users": users, "cameras": cams, "recent": list(reversed(recent))}


# ---------------------------------------------------------------- the model (what the screen, the CSV and the PDF are made from)

def _local(ts: int | None, tz: Any) -> str:
    if ts is None:
        return ""
    return dt.datetime.fromtimestamp(ts, UTC).astimezone(tz).strftime("%Y-%m-%dT%H:%M:%S")


def line(s: Session, p: Period, n: Names) -> dict[str, Any]:
    """One line of the list, as the screen and the CSV read it."""
    out: dict[str, Any] = {
        "kind": s.kind, "state": s.state, "start": iso(s.start), "end": iso(s.end) if s.end is not None else None,
        "seconds": (s.end - s.start) if s.end is not None and s.state not in ("event", "unclosed") else None, "inside_seconds": s.inside(p),
        "user_id": s.uid, "user": n.user(s.uid, s.uname), "camera": s.rid, "camera_kind": s.rtype, "camera_name": n.camera(s.rtype, s.rid),
        "place": n.place(s.rtype, s.rid), "removed": n.removed(s.rtype, s.rid), "remote": s.remote,
    }
    if s.action:
        out["action"] = s.action
    if s.reason:
        out["reason"] = s.reason
    if s.media_from:
        out["media_from"] = s.media_from
    if s.media_to:
        out["media_to"] = s.media_to
    if s.kind == "playback":
        out["seeks"] = s.seeks
        out["group"] = s.group
        out["start_before"] = s.start_before
    return out


def options(conn: sqlite3.Connection, n: Names, reach: Reach) -> dict[str, Any]:
    """The filter's choices: people (everyone the installation knows), cameras and places the reader reaches."""
    users = sorted(({"id": uid, "name": u[0] or u[1] or uid, "active": u[2]} for uid, u in n.users.items() if not uid.startswith("automation:")),
                   key=lambda x: (not x["active"], x["name"].casefold()))
    cams = [{"id": cid, "name": c[0], "kind": "camera", "place": n.place("camera", cid)} for cid, c in n.cameras.items() if reach.allows("camera", cid)]
    cams += [{"id": eid, "name": name, "kind": "ha_entity", "place": n.place("ha_entity", eid)} for eid, name in n.entities.items()]
    cams.sort(key=lambda x: (x["name"] or x["id"]).casefold())
    used: set[tuple[str, str]] = set()
    for (rt, rid), places in n.places.items():
        if reach.allows(rt, rid):
            for sid, bid, fid in places:
                used |= {("site", sid), ("building", bid), ("floor", fid)}
    areas: list[dict[str, Any]] = []
    for sid, sname in sorted(n.sites.items(), key=lambda x: x[1].casefold()):
        if ("site", sid) not in used:
            continue
        areas.append({"id": f"site:{sid}", "name": sname, "level": 0})
        for bid, (bname, _s) in sorted(((k, v) for k, v in n.buildings.items() if v[1] == sid), key=lambda x: x[1][0].casefold()):
            if ("building", bid) not in used:
                continue
            areas.append({"id": f"building:{bid}", "name": bname, "level": 1})
            for fid, (fname, _b) in sorted(((k, v) for k, v in n.floors.items() if v[1] == bid), key=lambda x: x[1][0].casefold()):
                if ("floor", fid) in used:
                    areas.append({"id": f"floor:{fid}", "name": fname, "level": 2})
    return {"users": users, "cameras": cams, "areas": areas}


def build(conn: sqlite3.Connection, principal: Principal, p: Period, f: Filters, running: Running, *, list_limit: int = LIST_LIMIT,
          reach: Reach | None = None, n: Names | None = None) -> dict[str, Any]:
    reach = reach or Reach(conn, principal)
    n = n or names(conn)
    tz = tz_zone(p.zone)
    summ = summarize(sessions(conn, p, f, reach, n, running), p, list_limit)
    by_user = []
    for uid, a in summ["users"].items():
        if not (a["sessions"] or a["exports"] or a["downloads"] or a["refused"]):
            continue
        by_user.append({"user_id": uid, "name": n.user(uid, a["uname"]), "username": n.username(uid, a["uname"]),
                        "active": n.users.get(uid, ("", "", True))[2], **_figures(a), "cameras": a["cameras"]})
    by_user.sort(key=lambda x: (-x["watch_seconds"], -x["sessions"], x["name"].casefold()))
    by_camera = []
    for (rt, rid), a in summ["cameras"].items():
        if not (a["sessions"] or a["exports"] or a["downloads"] or a["refused"]):
            continue
        by_camera.append({"camera": rid, "camera_kind": rt, "name": n.camera(rt, rid), "place": n.place(rt, rid), "removed": n.removed(rt, rid),
                          **_figures(a), "users": a["users"]})
    by_camera.sort(key=lambda x: (-x["watch_seconds"], -x["sessions"], (x["name"] or x["camera"]).casefold()))
    return {
        "period": {"from": p.first.isoformat(), "to": p.last.isoformat(), "zone": p.zone, "from_utc": iso(p.start), "to_utc": iso(p.hi), "days": p.days,
                   "read_from_utc": iso(p.lo), "clamped": p.clamped, "earliest": p.earliest.isoformat(), "retention_days": p.retention_days,
                   "generated_at": iso(p.now), "generated_local": _local(p.now, tz)},
        "filters": f.ids(),
        "totals": summ["totals"],
        "by_user": by_user,
        "by_camera": by_camera,
        "lines": [line(s, p, n) for s in summ["recent"]],
        "lines_total": summ["totals"]["lines"],
        "truncated": summ["totals"]["lines"] > len(summ["recent"]),
    }


def _figures(a: dict[str, Any]) -> dict[str, Any]:
    return {"sessions": a["sessions"], "live_sessions": a["live_sessions"], "playback_sessions": a["playback_sessions"],
            "live_seconds": a["live_seconds"], "playback_seconds": a["playback_seconds"], "watch_seconds": a["live_seconds"] + a["playback_seconds"],
            "exports": a["exports"], "downloads": a["downloads"], "refused": a["refused"], "last_at": iso(a["last_at"]) if a["last_at"] else None}
