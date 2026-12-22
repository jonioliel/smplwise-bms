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
One person's watching time on one camera is the UNION of their sessions there, across the kinds (two tabs on the same camera at once,
or live and a recording of it at once, count once); the live and the recording columns are each that kind's own union, so they may add
up to more than the watching time. A camera's time is the sum over people; the totals are the sum over people. A playback stop whose
start row is not read (older than the scan, or never written) has an unknown start and counts no time. Stop rows are read up to a day
after the period (STOP_SLACK_S): a session ending later than that is listed without an end.

Authorization (docs/security/HA_IDENTITY_RBAC_HE.md section 15 "audit": reading the audit stays `audit.read` at the installation):
the router requires it before anything is read; rows of a camera the reader is explicitly denied `audit.read` on (a deny binding of a
role holding it anywhere on the camera's chain) are left out everywhere - totals, lists, the filter choices - see `Reach`. A home-platform
camera (`ha_entity`) has no camera scope of its own: its rows follow the installation grant, less a deny on a place it is anchored on.
A reader with any deny does not see removed cameras (their chain can no longer be checked: fail closed). Retention: rows older than
`audit.retention_days` are never read, even before the janitor pruned them (the playback lookback stops at the same edge). Cost: the
statements read the period's video rows through `idx_audit_action_at`; a period holding more than MAX_READ_ROWS of them is refused
before anything is read (`period_too_large`).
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
from ..rbac import Principal, _active_bindings, role_permissions
from .timeutil import UTC, local_day_bounds
from .timeutil import zone as tz_zone

PERMISSION = "audit.read"
KINDS = ("live", "playback", "export", "refused")
RTYPES = ("camera", "ha_entity")
AREA_TYPES = ("site", "building", "floor")
MAX_DAYS = 366  # one year (a leap year included); the audit keeps 365 days by default
DEFAULT_DAYS = 7
LIST_LIMIT = 500  # the newest lines the screen receives (the CSV carries every line)
PB_LOOKBACK_S = 86400  # playback rows are read from this long before the period (a session that started the evening before)
STOP_SLACK_S = 86400  # stop rows are read until this long after the period's end (a session that started inside it and ended later)
# the most video audit rows one report reads (the soft cap: a larger period is refused, `period_too_large`). Measured (review M5, the
# SW_PERF volume test on a loaded PC): 51-84 us a row, so a report at this cap takes ~25-42 s there - inside the screen's 60 s read
# deadline (frontend api.GET_DEADLINE_MS). Slower hardware: lower this one number. A site of 1,000 views a day reaches it in ~8 months.
MAX_READ_ROWS = 500_000
FIRST_DAY, LAST_DAY = dt.date(2000, 1, 1), dt.date(2100, 12, 31)  # a day outside these is refused (`range`)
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
    "period_range": ("התאריך צריך להיות בין 2000 ל־2100.", "The date must be between 2000 and 2100."),
    "period_too_large": ("בתקופה הזו יש יותר מדי רשומות צפייה לדוח אחד. אפשר לבחור תקופה קצרה יותר.",
                         "This period holds too many viewing records for one report. Choose a shorter period."),
    "kinds": ("סוג לא מוכר. הסוגים: live, playback, export, refused.", "Unknown kind. The kinds are: live, playback, export, refused."),
    "area": ("המקום צריך להיות site:<id>, building:<id> או floor:<id>.", "The place must be site:<id>, building:<id> or floor:<id>."),
    "area_unknown": ("המקום לא נמצא.", "The place was not found."),
    "pdf_unavailable": ("לא ניתן להפיק את דוח הצפייה כרגע.", "The viewing report cannot be produced right now."),
    "pdf_too_large": ("דוח הצפייה גדול מדי. אפשר לקצר את התקופה או לסנן ולנסות שוב.",
                      "The viewing report is too large. Choose a shorter period or a filter and try again."),
    "csv_too_large": ("בקובץ היו יותר מ־{rows} שורות. אפשר לקצר את התקופה או לסנן ולנסות שוב.",
                      "The file would have more than {rows} rows. Choose a shorter period or a filter and try again."),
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
    """A period the report refuses: `field` (from | to) and a closed `reason` (format | range | order | future | too_long | partial)."""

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
    cutoff: int  # the retention edge itself (epoch): no statement reads a row older than this, the playback lookback included

    @property
    def days(self) -> int:
        return (self.last - self.first).days + 1


def _day(text: str, name: str) -> dt.date:
    if not DAY_RE.fullmatch(text or ""):
        raise PeriodError(name, "format")
    try:
        day = dt.date.fromisoformat(text)
    except ValueError:
        raise PeriodError(name, "format") from None
    if not FIRST_DAY <= day <= LAST_DAY:
        raise PeriodError(name, "range")  # a far day would overflow the zone conversion (date value out of range)
    return day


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
    return Period(first, last, getattr(tz, "key", zone_name), start, hi, lo, now, int(retention_days), earliest, start < cutoff, cutoff)


# ---------------------------------------------------------------- the filters and the reader's reach

@dataclass(frozen=True)
class Filters:
    user_id: str | None = None
    camera: str | None = None  # a registered camera id or a home-platform camera entity id
    area: tuple[str, str] | None = None  # (site | building | floor, id)
    kinds: tuple[str, ...] = KINDS
    hidden: bool = False  # the camera or place asked for is unknown or denied to this reader: the report is empty (the same answer for both)

    def ids(self) -> dict[str, Any]:
        """The filter as ids only (the report's own audit row)."""
        return {"user": self.user_id, "camera": self.camera, "area": f"{self.area[0]}:{self.area[1]}" if self.area else None, "kinds": list(self.kinds)}


class Reach:
    """Which cameras' rows this reader may see in the report: `audit.read` on the camera (services/access.camera_scope - deny-overrides
    along the camera's chain, computed once per request). The router already required `audit.read` at the installation, so a reader
    without any deny binding sees everything (`unrestricted`). For a reader with a deny:
    * a registered camera: its scope (no deny on its chain);
    * a camera no longer registered (removed since): never - its chain cannot be checked any more, so it fails closed (VIEWING-REPORT-2640
      review M1: removing a camera must not widen what a restricted reader sees);
    * a home-platform camera (`ha_entity`): no deny on a place it is anchored on (its floor, that floor's building and site); one the
      installation no longer knows is left out like a removed camera;
    * a place: no deny on it or on a place above it (`place_denied`)."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, n: "Names | None" = None):
        from .access import camera_scope

        self.scope = camera_scope(conn, principal, PERMISSION)
        self.unrestricted = self.scope.everything
        self.registered = frozenset(r[0] for r in conn.execute("SELECT id FROM cameras").fetchall())
        self.denied = frozenset() if self.unrestricted else frozenset(self.registered - self.scope.ids)
        self.deny: frozenset[tuple[str, str]] = frozenset() if self.unrestricted else frozenset(
            (b["scope_type"], b["scope_id"]) for b in _active_bindings(conn, principal)
            if b["effect"] == "deny" and PERMISSION in role_permissions(conn, b["role_id"]))
        self._n = n
        self.denied_entities: frozenset[str] = frozenset()
        self.known_entities: frozenset[str] = frozenset()
        if not self.unrestricted:
            self._n = n or names(conn)
            self.known_entities = frozenset(self._n.entities)
            self.denied_entities = frozenset(rid for (rt, rid), places in self._n.places.items()
                                             if rt == "ha_entity" and any(self._anchor_chain(pl) & self.deny for pl in places))
            from .page_sources import Sources

            if not Sources(conn, principal).recorder(None, PERMISSION):  # PAGE-ACCESS-2770-SWEEP: the line of the cameras without a recorder is closed
                self.known_entities, self.denied_entities = frozenset(), self.known_entities

    @staticmethod
    def _anchor_chain(place: tuple[str, str, str]) -> set[tuple[str, str]]:
        """The places above an anchor (site, building, floor) - the chain services/access._chains gives a camera on that floor."""
        sid, bid, fid = place
        return {("floor", fid), ("building", bid)} | ({("site", sid)} if sid else set())

    def allows(self, rtype: str, rid: str | None) -> bool:
        if not rid or rtype not in RTYPES:
            return False
        if self.unrestricted:
            return True
        if rtype == "ha_entity":
            return rid in self.known_entities and rid not in self.denied_entities
        return rid in self.scope.ids  # a removed camera is not registered, so not in the scope: left out

    def place_denied(self, area: tuple[str, str]) -> bool:
        """True when a deny lies on the place or on a place above it (a floor's building and site, a building's site)."""
        if not self.deny:
            return False
        n = self._n
        kind, aid = area
        chain = {(kind, aid)}
        if n is not None and kind == "floor":
            kind, aid = "building", n.floors.get(aid, ("", ""))[1]
            chain.add((kind, aid))
        if n is not None and kind == "building":
            sid = n.buildings.get(aid, ("", ""))[1]
            if sid:
                chain.add(("site", sid))
        return bool(chain & self.deny)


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
        """The person's name; "" for a row with no actor at all (the system acted - the screen and the documents say so in words)."""
        u = self.users.get(uid or "")
        if u:
            return u[0] or u[1] or (username or uid or "")
        return username or uid or ""

    def user_removed(self, uid: str | None) -> bool:
        """A person who acted (an id in the row) and is no longer a user of the installation."""
        return bool(uid) and uid not in self.users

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
    start_before: bool = False  # playback: no start row was read (older than the scan, or never written) - the start is unknown;
    # `start` is then the stop's instant (the line's place in time order) and the session counts no time

    def inside(self, p: Period) -> int:
        """Seconds of this session inside the period (0 for a line without a length)."""
        if self.end is None or self.state in ("event", "unclosed") or self.start_before:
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
    for rt, denied in (("camera", reach.denied), ("ha_entity", reach.denied_entities)):
        if denied:
            ids = sorted(denied)
            parts.append(f"NOT (resource_type = '{rt}' AND resource_id IN ({','.join('?' * len(ids))}))")
            args += ids
    return " AND ".join(parts), args


def _remote(channel: Any) -> bool:
    return channel == "remote"


def _live_closed(conn: sqlite3.Connection, p: Period, where: str, args: list[Any]) -> Iterator[Session]:
    """Every live session with a stop row that overlaps the period, by start. The stop row says when it ended and how long it ran; stop
    rows from the period's start to a day after its end are read (a session that started inside the period may end after it; one that
    ended later than that is `_live_unpaired`'s `unclosed`)."""
    sql = f"""SELECT e - secs AS s, e, actor_user_id, actor_username, resource_type, resource_id, sid, ch, why FROM (
                SELECT {_EPOCH} AS e, CAST(COALESCE({_J.format('seconds')}, 0) AS INTEGER) AS secs, actor_user_id, actor_username,
                       resource_type, resource_id, {_J.format('session')} AS sid, {_J.format('channel')} AS ch, {_J.format('reason')} AS why
                FROM audit_log WHERE action = '{LIVE_STOP}' AND decision = 'allowed' AND at >= ? AND at < ? AND {where})
              WHERE e - secs < ? AND (e > ? OR secs = 0) ORDER BY s, e"""
    # half-open [lo, hi): a session that ended exactly at the period's first instant is not in it (an instant one starting there is)
    for s, e, uid, uname, rt, rid, sid, ch, why in conn.execute(sql, [iso(p.lo), iso(p.hi + STOP_SLACK_S), *args, p.hi, p.lo]):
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
                SELECT {_J.format('session')} FROM audit_log WHERE action = '{LIVE_STOP}' AND at >= ? AND at < ? AND {where}
                AND {_J.format('session')} IS NOT NULL)"""
    out: list[Session] = []
    seen: set[str] = set()
    for t, uid, uname, rt, rid, sid, ch in conn.execute(sql, [iso(p.lo), iso(p.hi), *args, iso(p.lo), iso(p.hi + STOP_SLACK_S), *args]):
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
    """Playback sessions paired by their id: start, seeks, stop. Rows from a day before the period (never before the retention edge) to a
    day after its end are read."""
    sql = f"""SELECT {_EPOCH}, action, actor_user_id, actor_username, resource_type, resource_id, {_J.format('session')}, {_J.format('channel')},
                     {_J.format('start_at')}
              FROM audit_log WHERE action IN ('{PB_START}', '{PB_SEEK}', '{PB_STOP}') AND decision = 'allowed' AND at >= ? AND at < ? AND {where}
              ORDER BY at, id"""
    scan_lo = _scan_lo(p)
    acc: dict[str, dict[str, Any]] = {}
    for t, action, uid, uname, rt, rid, sid, ch, media in conn.execute(sql, [iso(scan_lo), iso(p.hi + STOP_SLACK_S), *args]):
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
        elif a["stop"] is None:  # a repeated stop row never lengthens the session: the first one ends it
            a["stop"] = int(t)
    out: list[Session] = []
    for sid, a in acc.items():
        out.extend(_pb_session(p, sid, a, running.playback, group=False))
    return out


def _scan_lo(p: Period) -> int:
    """Where the playback statements start reading: a day before the period, never before the retention edge."""
    return max(p.lo - PB_LOOKBACK_S, p.cutoff)


def _pb_session(p: Period, sid: str, a: dict[str, Any], running_ids: frozenset[str], group: bool) -> list[Session]:
    start, stop = a["start"], a["stop"]
    if start is None and stop is None:
        return []  # seeks only: the start is older than the scan and the stop is missing - nothing reliable to show
    if start is None:  # a stop without a start row: the start is unknown, never invented - the line sits at the stop's instant, no time
        if stop <= p.lo:
            return []
        return [Session("playback", stop, stop, "closed", a["uid"], a["uname"], a["rt"], a["rid"], a["remote"], sid, media_from=a["media"] or "",
                        seeks=a["seeks"], group=group, start_before=True)]
    s = start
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
                    seeks=a["seeks"], group=group)]


def _groups(conn: sqlite3.Connection, p: Period, f: Filters, reach: Reach, members: set[tuple[str, str]] | None, running: Running) -> list[Session]:
    """Synchronised playback groups: each member camera that played is one playback session of the group's length."""
    user = "AND actor_user_id = ?" if f.user_id else ""
    sql = f"""SELECT {_EPOCH}, action, actor_user_id, actor_username, {_J.format('group')}, {_J.format('cameras')}, {_J.format('missing')},
                     {_J.format('channel')}, {_J.format('start_at')}
              FROM audit_log WHERE action IN ('{PBG_START}', '{PBG_SEEK}', '{PBG_STOP}') AND decision = 'allowed' AND at >= ? AND at < ? {user}
              ORDER BY at, id"""
    acc: dict[str, dict[str, Any]] = {}
    for t, action, uid, uname, gid, cams, missing, ch, media in conn.execute(sql, [iso(_scan_lo(p)), iso(p.hi + STOP_SLACK_S)] + ([f.user_id] if f.user_id else [])):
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
        elif a["stop"] is None:
            a["stop"] = int(t)
    out: list[Session] = []
    for gid, a in acc.items():
        for cam in a["cams"]:
            rt = rtype_of(cam)
            if not _matches(f, reach, members, a["uid"], rt, cam):
                continue
            for s in _pb_session(p, gid, {**a, "rt": rt, "rid": cam}, running.groups, group=True):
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
    if p.lo < p.hi and not f.hidden:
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
        if reach.allows(s.rtype, s.rid):  # the statement left out only the denied ones it knows; removed and unknown cameras fail closed here
            yield s


def _actions(kinds: Iterable[str]) -> list[str]:
    out: list[str] = []
    for k in kinds:
        out += {"live": [LIVE_START, LIVE_STOP], "playback": [PB_START, PB_SEEK, PB_STOP, PBG_START, PBG_SEEK, PBG_STOP],
                "export": list(EXPORT_ACTIONS), "refused": list(REFUSED_ACTIONS)}[k]
    return out


def read_rows(conn: sqlite3.Connection, p: Period, kinds: Iterable[str]) -> int:
    """How many video audit rows the report's statements read for this period (the soft cap's measure): the rows of the asked kinds from
    the playback lookback to a day after the period, counted on `idx_audit_action_at` alone (no table row is read). The person, camera and
    place filters are left out on purpose: the statements reach the table through the same index range whatever they filter."""
    acts = _actions(kinds)
    if p.lo >= p.hi or not acts:
        return 0
    row = conn.execute(f"SELECT COUNT(*) FROM audit_log WHERE action IN ({','.join('?' * len(acts))}) AND at >= ? AND at < ?",
                       [*acts, iso(_scan_lo(p)), iso(p.hi + STOP_SLACK_S)]).fetchone()
    return int(row[0])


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
    return {"sessions": 0, "live_sessions": 0, "playback_sessions": 0, "live_seconds": 0, "playback_seconds": 0, "watch_seconds": 0, "exports": 0,
            "downloads": 0, "refused": 0, "last_at": 0, **extra}


def counted(a: dict[str, Any]) -> bool:
    """THE rule for who and what the report counts (the people and cameras figures, the two tables and their tabs): a person or a camera
    with a view, an export, a download or a refusal in the period. A line that is none of these (an export deleted or cancelled) is listed
    but makes no one counted."""
    return bool(a["sessions"] or a["exports"] or a["downloads"] or a["refused"])


def summarize(lines: Iterable[Session], p: Period, list_limit: int = LIST_LIMIT) -> dict[str, Any]:
    """Totals, per person, per camera and the newest `list_limit` lines (the stream is in time order: the newest are the last ones).
    Live and recording seconds are each kind's own union per person and camera; the watching time is the union across the kinds (live and
    a recording of the same camera at once count once)."""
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
            a, b = max(s.start, p.lo), (min(s.end, p.hi, p.now) if s.end is not None and s.state != "unclosed" and not s.start_before else None)
            if b is not None and b > a:
                unions.setdefault((s.uid, s.rtype, s.rid, s.kind), _Union()).add(a, b)
                unions.setdefault((s.uid, s.rtype, s.rid, "watch"), _Union()).add(a, b)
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
        "watch_seconds": sum(a["watch_seconds"] for a in users.values()),
        "users": sum(1 for a in users.values() if counted(a)),
        "cameras": sum(1 for a in cams.values() if counted(a)),
        **states,
        "lines": total,
    }
    return {"totals": totals, "users": users, "cameras": cams, "recent": list(reversed(recent))}


# ---------------------------------------------------------------- the model (what the screen, the CSV and the PDF are made from)

def _local(ts: int | None, tz: Any) -> str:
    if ts is None:
        return ""
    return dt.datetime.fromtimestamp(ts, UTC).astimezone(tz).strftime("%Y-%m-%dT%H:%M:%S")


def line(s: Session, p: Period, n: Names) -> dict[str, Any]:
    """One line of the list, as the screen and the CSV read it."""
    out: dict[str, Any] = {
        "kind": s.kind, "state": s.state, "start": None if s.start_before else iso(s.start), "end": iso(s.end) if s.end is not None else None,
        "seconds": (s.end - s.start) if s.end is not None and s.state not in ("event", "unclosed") and not s.start_before else None,
        "inside_seconds": s.inside(p),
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
    cams += [{"id": eid, "name": name, "kind": "ha_entity", "place": n.place("ha_entity", eid)} for eid, name in n.entities.items()
             if reach.allows("ha_entity", eid)]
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
    n = n or names(conn)
    reach = reach or Reach(conn, principal, n)
    tz = tz_zone(p.zone)
    summ = summarize(sessions(conn, p, f, reach, n, running), p, list_limit)
    by_user = []
    for uid, a in summ["users"].items():
        if not counted(a):
            continue
        by_user.append({"user_id": uid, "name": n.user(uid, a["uname"]), "username": n.username(uid, a["uname"]),
                        "active": n.users.get(uid, ("", "", False))[2], "removed": n.user_removed(uid), **_figures(a), "cameras": a["cameras"]})
    by_user.sort(key=lambda x: (-x["watch_seconds"], -x["sessions"], x["name"].casefold()))
    by_camera = []
    for (rt, rid), a in summ["cameras"].items():
        if not counted(a):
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
            "live_seconds": a["live_seconds"], "playback_seconds": a["playback_seconds"], "watch_seconds": a["watch_seconds"],
            "exports": a["exports"], "downloads": a["downloads"], "refused": a["refused"], "last_at": iso(a["last_at"]) if a["last_at"] else None}
