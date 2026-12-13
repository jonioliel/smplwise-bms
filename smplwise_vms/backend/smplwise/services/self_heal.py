"""SELF-HEAL-2660 (idea 3 of the 12.12 ideas page, "מצלמה שנפלה חוזרת לבד"; docs/changes/SELF-HEAL-2660.md): a camera that dropped
off its recorder is restarted by the system itself, inside limits the installer sets, and a service ticket is opened only when that
did not help.

SAFETY FIRST - what it never does
- Never runs unless the installer turned it on (`enabled`, default OFF; turning it on needs `confirm: true`, `system.configure` AND the
  sensitive `nvr.camera.reboot`; who turned it on is kept and named in every audit row of a restart).
- Never sends anything but the existing CAMERA-REBOOT-2407 request (`camera_reboot.reboot_path`, through the recorder; GET and the one
  documented PUT step), never to a vendor without a per-camera restart (Provision-ISR: `not_supported`, bulk_reboot.capabilities), never
  while the recorder's switch "אפשר שינויי הגדרות ב־NVR" is off, never to an opted-out camera.
- Acts only on POSITIVE, FRESH evidence: the recorder health poller's last reading (services/recorder_health.py) says the recorder
  ANSWERED and this channel is NOT connected. A recorder that is unreachable, or a reading that is stale or silent about the channel,
  is "not judged": nothing is done (a recorder that is down is a different fault - restarting its cameras cannot help).
- Unobserved time never counts: the offline clock starts at the first pass that SAW the camera offline and restarts after a gap in
  observation longer than GAP_S (an add-on restart, a recorder outage).
- Limits: the camera must be offline `offline_min` minutes; at most `attempts_per_day` restarts per camera in any 24 hours; at most
  `site_per_hour` restarts on the whole installation in any hour; `verify_min` minutes between a restart and its verdict; quiet hours
  (local time, IANA zone of the installation) when nothing is restarted; never while the camera is being played back or exported
  (when this process knows it: the playback registry, export jobs in progress); never while a bulk reboot of its recorder runs, the
  recorder itself was restarted, or the camera is inside its reboot window / 5-minute cooldown (someone restarted it by hand); never
  when many cameras of the same recorder are down at once (MASS_MIN and MASS_SHARE: a switch, a PoE budget or power - restarting
  cameras one by one would not help and would only add load).
- Never retried blindly: one command per attempt, the result is honest (sent / refused / not_sent / timeout / unknown as in
  services/bulk_reboot.classify); a refused command ends the attempts (escalation), a command that never left counts nothing.
- Gives up loudly, once: when the attempts did not help (or the daily limit was already used, or the recorder refused) the camera is
  `escalated`: ONE notification (`camera.self_heal`) and, only while the tickets module is on and a department is chosen, ONE service
  ticket - absorbed into an open ticket of the same camera (its own earlier one, or one a `camera.offline` ticket rule opened). Nothing
  more is tried until the camera comes back.

THE ENGINE
- One thread (`ENGINE`, a PeriodicWorker, every TICK_S) plus a process lock (`_RUN`): one pass at a time. A pass plans under one write
  transaction (observations, verdicts, holds, escalations), then restarts the chosen cameras ONE AT A TIME: each is claimed again under
  its own write transaction (every limit re-checked, the change-log row `sending` committed BEFORE the request, which also holds the
  camera's cooldown against any other path), the device call runs with no database lock held, then the outcome is settled.
- State is in the database (`self_heal_cameras`, `self_heal_events`; migration 0238) and survives a restart; instants are UTC.
- Every restart is a row of the NVR change log and an `nvr.write` audit row (kind camera_reboot, `self_heal: true`, no actor - the
  system - plus `enabled_by`); every restart outcome, escalation and recovery is also a `camera.self_heal` audit row; the history screen
  reads `self_heal_events`. No address, user name, password, serial or MAC anywhere."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import sqlite3
import threading
import time
from dataclasses import dataclass
from typing import Any, Callable

from ..audit import audit
from ..config import Settings
from ..db import Database, get_setting, new_id, set_setting
from ..errors import ApiError, field_error
from ..recorder_scope import PRIMARY, is_disabled, settings_for
from ..sysnote import note as sysnote, pack as pack_note, signal_params
from ..test_reset import register_reset
from .poller import PeriodicWorker
from .timeutil import iso_utc, parse_utc, site_zone

log = logging.getLogger("smplwise.self_heal")

SETTING_KEY = "self_heal.settings"
SOURCE = "camera.self_heal"  # the notification source (services/notify_policy.py)
AUDIT_ACTION = "camera.self_heal"  # a restart outcome, an escalation, a recovery
SETTINGS_ACTION = "self_heal.settings"  # a settings change (or its refusal)
CAMERA_ACTION = "self_heal.camera"  # one camera opted out / in
EDIT_PERMISSIONS = ("system.configure", "nvr.camera.reboot")  # both, at installation scope (the second is the sensitive restart permission)

# key -> (default, minimum, maximum)
NUMS: dict[str, tuple[int, int, int]] = {
    "offline_min": (10, 5, 240),       # minutes a camera must be seen offline before the first restart
    "verify_min": (10, 5, 60),         # minutes between a restart and its verdict (a camera takes 1-2 minutes; the reboot window is 10)
    "attempts_per_day": (2, 1, 5),     # restarts of one camera in any 24 hours
    "site_per_hour": (4, 1, 20),       # restarts on the whole installation in any hour
}
EXCLUDED_MAX = 2000
TIME_RE = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"

TICK_S = 60.0
FIRST_DELAY_S = 90.0  # the recorder health poller's first pass comes first (15 s + its read)
GAP_S = 300  # an observation gap longer than this restarts the offline clock (unobserved time never counts)
MASS_MIN = 3  # at least this many cameras of one recorder offline at once ...
MASS_SHARE = 0.5  # ... and at least this share of its observed cameras = a mass outage: no camera restarts on that recorder
STAGGER_S = 3.0  # pause between two restarts of one pass (PoE inrush, the recorder's own load; as the bulk reboot)
KEEP_DAYS = 90  # history rows kept
SENDING_STALE_S = 300  # a `sending` history row older than this (the process stopped mid-call) is `unknown`
DAY_S = 86400
HOUR_S = 3600

COUNTED = ("sending", "sent", "timeout", "unknown", "refused")  # restart results that count against the limits (they left Arx)
HOLD_REASONS = ("not_supported", "writes_off", "mass_outage", "recorder_busy", "recently_rebooted", "quiet_hours", "in_use", "site_cap",
                "recorder_offline", "no_reading")
ESCALATION_REASONS = ("attempts", "daily_cap", "refused")
TICKET_OUTCOMES = ("created", "absorbed", "tickets_off", "no_department", "failed")
EVENT_KINDS = ("reboot", "not_recovered", "recovered", "escalated", "held")
STATES = ("offline", "rebooting", "escalated")


def utcnow() -> dt.datetime:
    """The engine's clock (tests replace it)."""
    return dt.datetime.now(dt.timezone.utc)


def _pause(seconds: float) -> None:
    """The stagger between two restarts of one pass (interrupted by shutdown). Tests replace it."""
    ENGINE.stop_evt.wait(seconds)


# ------------------------------------------------------------------------------------------------ settings

def defaults() -> dict[str, Any]:
    return {"enabled": False, **{k: v[0] for k, v in NUMS.items()}, "quiet_enabled": False, "quiet_start": "22:00", "quiet_end": "07:00",
            "excluded": [], "ticket_department_id": None, "enabled_by": None, "enabled_at": None}


def ranges() -> dict[str, dict[str, int]]:
    return {k: {"default": v[0], "min": v[1], "max": v[2]} for k, v in NUMS.items()}


def _hm(value: Any) -> tuple[int, int] | None:
    if not isinstance(value, str) or len(value) != 5 or value[2] != ":":
        return None
    try:
        h, m = int(value[:2]), int(value[3:])
    except ValueError:
        return None
    return (h, m) if 0 <= h <= 23 and 0 <= m <= 59 else None


def read_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    """The stored document over the defaults; a value of the wrong type or out of range falls back to its default (never raises)."""
    out = defaults()
    try:
        raw = json.loads(get_setting(conn, SETTING_KEY) or "{}")
    except ValueError:
        raw = {}
    if not isinstance(raw, dict):
        return out
    if isinstance(raw.get("enabled"), bool):
        out["enabled"] = raw["enabled"]
    if isinstance(raw.get("quiet_enabled"), bool):
        out["quiet_enabled"] = raw["quiet_enabled"]
    for k, (_d, lo, hi) in NUMS.items():
        v = raw.get(k)
        if isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi:
            out[k] = v
    for k in ("quiet_start", "quiet_end"):
        if _hm(raw.get(k)) is not None:
            out[k] = raw[k]
    exc = raw.get("excluded")
    if isinstance(exc, list):
        out["excluded"] = sorted({str(x) for x in exc if isinstance(x, str) and x})[:EXCLUDED_MAX]
    for k in ("ticket_department_id", "enabled_by", "enabled_at"):
        if isinstance(raw.get(k), str) and raw[k]:
            out[k] = raw[k]
    return out


def _store_settings(conn: sqlite3.Connection, cfg: dict[str, Any]) -> None:
    set_setting(conn, SETTING_KEY, json.dumps(cfg, sort_keys=True, ensure_ascii=False))


def in_quiet(cfg: dict[str, Any], local: dt.time) -> bool:
    """Quiet hours: [start, end) in local time; start > end crosses midnight; start == end is no window."""
    if not cfg.get("quiet_enabled"):
        return False
    s, e = _hm(cfg.get("quiet_start")), _hm(cfg.get("quiet_end"))
    if s is None or e is None or s == e:
        return False
    t = (local.hour, local.minute)
    return s <= t < e if s < e else (t >= s or t < e)


def save_settings(conn: sqlite3.Connection, principal: Any, changes: dict[str, Any], *, confirm: bool, request_id: str | None) -> dict[str, Any]:
    """PUT /self-heal after the router's permission checks: a partial update. Turning it ON needs `confirm: true` (the screen's
    sensitive dialog); turning it OFF never does (a safety action) and forgets the live state (the history stays). Audited."""
    from .tickets import store as tstore

    previous = read_settings(conn)
    cfg = {**previous, **changes}

    def deny(code: str, status: int, message: str, fields: list[str] | None = None) -> ApiError:
        audit(conn, actor=principal, action=SETTINGS_ACTION, decision="denied", resource_type="settings", resource_id=SETTING_KEY, reason=code,
              request_id=request_id, details={"changed": sorted(changes)})
        if fields:
            return field_error(message, fields, code=code, status=status)
        return ApiError(status, code, message)

    turning_on = cfg["enabled"] and not previous["enabled"]
    if turning_on and confirm is not True:
        raise deny("confirm_required", 422, "יש לאשר את הפעלת האתחול האוטומטי של מצלמות.")
    if cfg["quiet_enabled"] and cfg["quiet_start"] == cfg["quiet_end"]:
        raise deny("validation", 422, "שעת ההתחלה ושעת הסיום של השעות השקטות זהות.", ["quiet_end"])
    if "ticket_department_id" in changes and changes["ticket_department_id"]:
        dept = tstore.department(conn, changes["ticket_department_id"])
        if dept is None or not dept["active"]:
            raise deny("validation", 422, "המחלקה שנבחרה אינה קיימת או אינה פעילה.", ["ticket_department_id"])
    if "excluded" in changes:
        ids = sorted(set(changes["excluded"]))
        if len(ids) > EXCLUDED_MAX:
            raise deny("validation", 422, "יותר מדי מצלמות ברשימה.", ["excluded"])
        known = {r[0] for r in conn.execute("SELECT id FROM cameras").fetchall()}
        if any(i not in known for i in ids):
            raise deny("validation", 422, "אחת המצלמות ברשימה אינה קיימת.", ["excluded"])
        cfg["excluded"] = ids
    now = utcnow()
    if turning_on:
        cfg["enabled_by"], cfg["enabled_at"] = getattr(principal, "username", None), iso_utc(now)
    _store_settings(conn, cfg)
    if not cfg["enabled"] and previous["enabled"]:
        forget_all(conn)
    elif "excluded" in changes:
        for cid in set(cfg["excluded"]) - set(previous["excluded"]):
            forget(conn, cid)
    changed = sorted(k for k in changes if previous.get(k) != cfg.get(k))
    audit(conn, actor=principal, action=SETTINGS_ACTION, decision="allowed", resource_type="settings", resource_id=SETTING_KEY, request_id=request_id,
          details={"changed": changed, "enabled": cfg["enabled"], "previous_enabled": previous["enabled"],
                   **{k: cfg[k] for k in changed if k in NUMS or k in ("quiet_enabled", "quiet_start", "quiet_end", "ticket_department_id")},
                   **({"excluded_count": len(cfg["excluded"])} if "excluded" in changed else {})})
    return cfg


def set_camera_excluded(conn: sqlite3.Connection, principal: Any, camera_id: str, excluded: bool, *, request_id: str | None) -> dict[str, Any]:
    """PUT /cameras/{id}/self-heal: opt one camera out (or back in). The router checked the permissions and the camera scope. Audited."""
    cfg = read_settings(conn)
    ids = set(cfg["excluded"])
    before = camera_id in ids
    if excluded:
        if camera_id not in ids and len(ids) >= EXCLUDED_MAX:
            raise field_error("יותר מדי מצלמות ברשימה.", ["excluded"])
        ids.add(camera_id)
    else:
        ids.discard(camera_id)
    cfg["excluded"] = sorted(ids)
    _store_settings(conn, cfg)
    if excluded:
        forget(conn, camera_id)
    audit(conn, actor=principal, action=CAMERA_ACTION, decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
          details={"excluded": excluded, "previous": before})
    return cfg


# ------------------------------------------------------------------------------------------------ small helpers

def _iso(t: dt.datetime) -> str:
    return iso_utc(t)


def _parse(s: Any) -> dt.datetime | None:
    if not s:
        return None
    try:
        return parse_utc(str(s))
    except ValueError:
        return None


def _camera_name(row: Any) -> str:
    from .notify_sources import _camera_name as name_of

    return name_of(row)


def own_key(camera_id: str) -> str:
    """The dedupe key of this feature's ticket for one camera (bounded, no raw id in the ticket row)."""
    return "self_heal:camera:" + hashlib.sha256(camera_id.encode("utf-8")).hexdigest()[:24]


def _event(conn: sqlite3.Connection, *, at: dt.datetime, row: dict[str, Any], kind: str, result: str | None = None, reason: str | None = None,
           attempt: int | None = None, change_id: str | None = None, ticket_id: str | None = None, ticket_number: int | None = None,
           detail: str | None = None) -> str:
    eid = new_id()
    conn.execute("INSERT INTO self_heal_events(id, at, camera_id, recorder_id, episode_id, kind, result, reason, attempt, change_id, ticket_id, ticket_number, detail) "
                 "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                 (eid, _iso(at), row["camera_id"], row.get("recorder_id"), row.get("episode_id"), kind, result, reason, attempt, change_id, ticket_id,
                  ticket_number, detail))
    return eid


def count_attempts(conn: sqlite3.Connection, since: dt.datetime, camera_id: str | None = None) -> int:
    """Restarts that left Arx (COUNTED results) since `since` - of one camera, or of the whole installation."""
    marks = ",".join("?" * len(COUNTED))
    sql = f"SELECT COUNT(*) FROM self_heal_events WHERE kind = 'reboot' AND at >= ? AND result IN ({marks})"
    args: list[Any] = [_iso(since), *COUNTED]
    if camera_id is not None:
        sql += " AND camera_id = ?"
        args.append(camera_id)
    return int(conn.execute(sql, args).fetchone()[0])


def _cooldown_left(conn: sqlite3.Connection, camera_id: str, now: dt.datetime) -> int:
    """camera_reboot.cooldown_left at `now`: a restart of this camera by ANY path (a person, the bulk job, this engine) in the last
    CAMERA_COOLDOWN_S that was accepted, is in flight or has an unknown outcome."""
    from . import camera_reboot

    r = conn.execute("SELECT created_at FROM nvr_changes WHERE kind = ? AND camera_id = ? AND status IN ('applied', 'sending', 'unknown') "
                     "ORDER BY created_at DESC LIMIT 1", (camera_reboot.KIND, camera_id)).fetchone()
    at = _parse(r[0]) if r else None
    if at is None:
        return 0
    return max(0, camera_reboot.CAMERA_COOLDOWN_S - int((now - at).total_seconds()))


def _in_use(conn: sqlite3.Connection, camera_id: str) -> bool:
    """The camera is being played back (this process's playback registry) or exported (an export job not finished)."""
    from . import playback

    try:
        if any(str(s.camera_id) == camera_id for s in playback.REGISTRY.active()):
            return True
    except Exception:  # noqa: BLE001 - when in doubt, it is in use
        return True
    row = conn.execute("SELECT 1 FROM export_jobs WHERE camera_id = ? AND state IN ('queued', 'running', 'paused_disk_full') LIMIT 1",
                       (camera_id,)).fetchone()
    return row is not None


def observe(recorder_id: str, channel: int, now_ts: float, interval_s: int) -> str:
    """online | offline | recorder_offline | no_reading - from the recorder health poller's FRESH reading only (no device I/O)."""
    from . import recorder_health

    if is_disabled(recorder_id):
        return "no_reading"
    reach = recorder_health.recorder_reachable(recorder_id, now_ts, interval_s)
    if reach is None:
        return "no_reading"
    if reach is False:
        return "recorder_offline"
    connected = recorder_health.channel_connected(recorder_id, int(channel), now_ts, interval_s)
    if connected is None:
        return "no_reading"
    return "online" if connected else "offline"


def recorder_caps(settings: Settings, recorder_id: str) -> tuple[bool, bool, str]:
    """(supported, writes switch on, vendor) of one recorder: a per-camera restart exists for its vendor (bulk_reboot.capabilities)."""
    from . import bulk_reboot

    rs = settings_for(settings, recorder_id)
    vendor = bulk_reboot.vendor_of(rs)
    supported = bool(bulk_reboot.capabilities(vendor)["cameras"]["supported"]) and not is_disabled(recorder_id)
    return supported, (bulk_reboot.writes_on(rs) if supported else False), vendor or "hikvision"


# ------------------------------------------------------------------------------------------------ the decision (pure)

@dataclass(frozen=True)
class Facts:
    """Everything the decision needs about one camera that has been offline past the threshold."""
    supported: bool
    writes_on: bool
    mass_outage: bool
    recorder_busy: bool
    recently_rebooted: bool
    attempts_24h: int
    episode_attempts: int
    quiet: bool
    in_use: bool
    site_used_1h: int


def decide(f: Facts, cfg: dict[str, Any]) -> tuple[str, str | None]:
    """("reboot", None) | ("hold", reason) | ("escalate", reason). Order matters: what makes a restart impossible or unwise comes
    first; the daily limit escalates even in quiet hours (a ticket is not a restart); the site cap only delays."""
    if not f.supported:
        return "hold", "not_supported"
    if not f.writes_on:
        return "hold", "writes_off"
    if f.mass_outage:
        return "hold", "mass_outage"
    if f.recorder_busy:
        return "hold", "recorder_busy"
    if f.recently_rebooted:
        return "hold", "recently_rebooted"
    if f.attempts_24h >= int(cfg["attempts_per_day"]):
        return "escalate", ("attempts" if f.episode_attempts else "daily_cap")
    if f.quiet:
        return "hold", "quiet_hours"
    if f.in_use:
        return "hold", "in_use"
    if f.site_used_1h >= int(cfg["site_per_hour"]):
        return "hold", "site_cap"
    return "reboot", None


# ------------------------------------------------------------------------------------------------ the engine

_RUN = threading.Lock()  # one pass at a time in this process (the worker; a test or a future "run now" never overlaps it)
STATS: dict[str, Any] = {"last_run_at": None, "passes": 0, "errors": 0, "last_error_at": None}
_PRUNE: dict[str, float] = {"at": 0.0}


def _reset() -> None:
    STATS.update({"last_run_at": None, "passes": 0, "errors": 0, "last_error_at": None})
    _PRUNE["at"] = 0.0


@dataclass
class Target:
    camera_id: str
    recorder_id: str
    channel: int
    name: str
    episode_id: str


def tick(db: Database, settings_src: Settings | Callable[[], Settings]) -> dict[str, int]:
    """One pass (the worker's tick; tests call it directly). `settings_src`: the settings, or a callable returning the live ones."""
    settings = settings_src() if callable(settings_src) else settings_src
    out = {"observed": 0, "reboots": 0, "recovered": 0, "not_recovered": 0, "escalated": 0, "held": 0, "busy": 0, "errors": 0}
    if not _RUN.acquire(blocking=False):
        out["busy"] = 1
        return out
    try:
        now = utcnow()
        with db.connection(mode="read", label="self_heal.switch") as conn:
            enabled = read_settings(conn)["enabled"]
        if not enabled:  # OFF (the default): one read, no write lock, nothing else
            return out
        with db.connection(label="self_heal.plan") as conn:
            _housekeeping(conn, now)
            cfg = read_settings(conn)
            targets = _plan(conn, settings, cfg, now, out) if cfg["enabled"] else []
        for i, t in enumerate(targets):
            if i:
                _pause(STAGGER_S)
                if ENGINE.thread is threading.current_thread() and ENGINE.stop_evt.is_set():
                    break  # the add-on is stopping: the worker sends nothing more (a direct call - the tests - is never cut short)
            try:
                _attempt(db, settings, t, out)
            except Exception:  # noqa: BLE001 - one camera never stops the others
                out["errors"] += 1
                log.exception("self-heal: restart of %s failed", t.camera_id)
        STATS["passes"] += 1
        STATS["last_run_at"] = _iso(now)
    except Exception:  # noqa: BLE001 - the worker logs and goes on
        out["errors"] += 1
        STATS["errors"] += 1
        STATS["last_error_at"] = _iso(utcnow())
        raise
    finally:
        _RUN.release()
    return out


def _housekeeping(conn: sqlite3.Connection, now: dt.datetime) -> None:
    """A `sending` history row left by a stopped process becomes `unknown`; history older than KEEP_DAYS goes (at most hourly)."""
    conn.execute("UPDATE self_heal_events SET result = 'unknown' WHERE kind = 'reboot' AND result = 'sending' AND at < ?",
                 (_iso(now - dt.timedelta(seconds=SENDING_STALE_S)),))
    ts = time.monotonic()
    if ts - _PRUNE["at"] >= HOUR_S or not _PRUNE["at"]:
        _PRUNE["at"] = ts
        conn.execute("DELETE FROM self_heal_events WHERE at < ?", (_iso(now - dt.timedelta(days=KEEP_DAYS)),))


def _cameras(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute("SELECT id, recorder_id, channel, alias, name_source FROM cameras WHERE enabled = 1 AND channel IS NOT NULL "
                        "AND COALESCE(recorder_id, '') <> 'standalone' ORDER BY recorder_id, channel").fetchall()


def _rows(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    return {str(r["camera_id"]): dict(r) for r in conn.execute("SELECT * FROM self_heal_cameras").fetchall()}


def _plan(conn: sqlite3.Connection, settings: Settings, cfg: dict[str, Any], now: dt.datetime, out: dict[str, int]) -> list[Target]:
    """Observations -> verdicts, holds and escalations (stored), and the cameras to restart now (claimed later, one by one)."""
    from . import recorder_health, reboot_window

    now_ts = now.timestamp()
    interval = int(recorder_health.thresholds(conn)["interval_s"])
    cams = _cameras(conn)
    rows = _rows(conn)
    excluded = set(cfg["excluded"])
    watched = {str(c["id"]) for c in cams} - excluded
    for cid in [c for c in rows if c not in watched]:  # removed, disabled, moved off a recorder, opted out
        forget(conn, cid)
        rows.pop(cid, None)
    obs: dict[str, str] = {}
    per_rec: dict[str, list[int]] = {}
    for c in cams:
        o = observe(str(c["recorder_id"] or PRIMARY), int(c["channel"]), now_ts, interval)
        obs[str(c["id"])] = o
        if o in ("online", "offline"):
            n = per_rec.setdefault(str(c["recorder_id"] or PRIMARY), [0, 0])
            n[0] += 1
            n[1] += 1 if o == "offline" else 0
    mass = {rid for rid, (n, off) in per_rec.items() if off >= MASS_MIN and off >= MASS_SHARE * n}
    expected = reboot_window.expected(conn, now)
    site_used = count_attempts(conn, now - dt.timedelta(seconds=HOUR_S))
    zone = site_zone(conn)
    caps: dict[str, tuple[bool, bool, str]] = {}
    targets: list[Target] = []
    for c in cams:
        cid = str(c["id"])
        if cid in excluded:
            continue
        rid = str(c["recorder_id"] or PRIMARY)
        o = obs[cid]
        row = rows.get(cid)
        out["observed"] += 1
        if o == "online":
            if row is not None:
                _recovered(conn, row, c, now, out)
            continue
        if o in ("recorder_offline", "no_reading"):
            if row is not None and row["state"] == "offline" and _due(row, cfg, now):
                _hold(conn, row, o, now, out)
            continue
        row = _seen_offline(conn, c, row, now)
        if row["state"] == "escalated":
            continue
        if row["state"] == "rebooting":
            if now < (_parse(row["verify_after"]) or now):
                continue
            row = _not_recovered(conn, row, now, out)
        if not _due(row, cfg, now):
            continue
        if rid not in caps:
            caps[rid] = recorder_caps(settings, rid)
        supported, writes, _vendor = caps[rid]
        facts = _facts(conn, cfg, cid, rid, row, now, supported=supported, writes=writes, mass=rid in mass, expected=expected, site_used=site_used,
                       zone=zone)
        verdict, reason = decide(facts, cfg)
        if verdict == "hold":
            _hold(conn, row, reason or "", now, out)
        elif verdict == "escalate":
            _escalate(conn, cfg, c, row, reason or "attempts", facts.attempts_24h, now, out)
        else:
            site_used += 1  # reserved for this pass; the claim counts again from the database
            targets.append(Target(cid, rid, int(c["channel"]), _camera_name(c), str(row["episode_id"])))
    return targets


def _due(row: dict[str, Any], cfg: dict[str, Any], now: dt.datetime) -> bool:
    since = _parse(row["offline_since"])
    return since is not None and (now - since).total_seconds() >= int(cfg["offline_min"]) * 60


def _facts(conn: sqlite3.Connection, cfg: dict[str, Any], cid: str, rid: str, row: dict[str, Any], now: dt.datetime, *, supported: bool,
           writes: bool, mass: bool, expected: Any, site_used: int, zone: Any) -> Facts:
    from . import bulk_reboot, nvr_system

    busy = (bulk_reboot.running_job_id(rid) is not None or expected.recorder(rid) is not None
            or nvr_system.hold_left(conn, "reboot", rid, "system", ("applied", "unknown"), nvr_system.REBOOT_HOLD_S) > 0)
    recent = expected.camera(cid) is not None or _cooldown_left(conn, cid, now) > 0
    return Facts(supported=supported, writes_on=writes, mass_outage=mass, recorder_busy=busy, recently_rebooted=recent,
                 attempts_24h=count_attempts(conn, now - dt.timedelta(seconds=DAY_S), cid), episode_attempts=int(row["attempts"] or 0),
                 quiet=in_quiet(cfg, now.astimezone(zone).time()), in_use=_in_use(conn, cid), site_used_1h=site_used)


def _seen_offline(conn: sqlite3.Connection, cam: Any, row: dict[str, Any] | None, now: dt.datetime) -> dict[str, Any]:
    """Record that this pass SAW the camera offline: a new episode, or the clock of an untouched episode restarted after a gap."""
    stamp = _iso(now)
    cid, rid = str(cam["id"]), str(cam["recorder_id"] or PRIMARY)
    if row is None:
        row = {"camera_id": cid, "recorder_id": rid, "state": "offline", "episode_id": new_id(), "offline_since": stamp, "observed_at": stamp, "attempts": 0,
               "last_attempt_at": None, "verify_after": None, "hold_reason": None, "escalated_at": None, "ticket_id": None, "updated_at": stamp}
        conn.execute("INSERT INTO self_heal_cameras(camera_id, recorder_id, state, episode_id, offline_since, observed_at, attempts, updated_at) "
                     "VALUES (?,?,?,?,?,?,0,?)", (cid, rid, "offline", row["episode_id"], stamp, stamp, stamp))
        return row
    last = _parse(row["observed_at"])
    if row["state"] == "offline" and not row["attempts"] and (last is None or (now - last).total_seconds() > GAP_S):
        row.update(offline_since=stamp, hold_reason=None)  # unobserved time never counts toward the threshold
        conn.execute("UPDATE self_heal_cameras SET offline_since = ?, hold_reason = NULL WHERE camera_id = ?", (stamp, cid))
    row.update(observed_at=stamp, updated_at=stamp)
    conn.execute("UPDATE self_heal_cameras SET observed_at = ?, updated_at = ? WHERE camera_id = ?", (stamp, stamp, cid))
    return row


def _hold(conn: sqlite3.Connection, row: dict[str, Any], reason: str, now: dt.datetime, out: dict[str, int]) -> None:
    """Waiting although the threshold passed: the reason on the row, and a history line only when the reason changed."""
    if row.get("hold_reason") == reason:
        return
    row["hold_reason"] = reason
    conn.execute("UPDATE self_heal_cameras SET hold_reason = ?, updated_at = ? WHERE camera_id = ?", (reason, _iso(now), row["camera_id"]))
    _event(conn, at=now, row=row, kind="held", reason=reason, attempt=int(row["attempts"] or 0))
    out["held"] += 1


def _not_recovered(conn: sqlite3.Connection, row: dict[str, Any], now: dt.datetime, out: dict[str, int]) -> dict[str, Any]:
    _event(conn, at=now, row=row, kind="not_recovered", attempt=int(row["attempts"] or 0))
    row.update(state="offline", verify_after=None, hold_reason=None)
    conn.execute("UPDATE self_heal_cameras SET state = 'offline', verify_after = NULL, hold_reason = NULL, updated_at = ? WHERE camera_id = ?",
                 (_iso(now), row["camera_id"]))
    out["not_recovered"] += 1
    return row


def _recovered(conn: sqlite3.Connection, row: dict[str, Any], cam: Any, now: dt.datetime, out: dict[str, int]) -> None:
    """The camera answers again: the episode ends. A history line when the engine had done or decided something in it."""
    if row["attempts"] or row["state"] == "escalated" or row.get("hold_reason"):
        _event(conn, at=now, row=row, kind="recovered", attempt=int(row["attempts"] or 0), ticket_id=row.get("ticket_id"))
        audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=row["camera_id"],
              details={"phase": "recovered", "attempts": int(row["attempts"] or 0), "after": row["state"], "episode_id": row["episode_id"],
                       "recorder_id": row.get("recorder_id")})
        out["recovered"] += 1
    if row["state"] == "escalated" and row.get("ticket_id"):
        _ticket_note(conn, row["ticket_id"], sysnote("ticket.self_heal_back", name=_camera_name(cam)), now)
    forget(conn, row["camera_id"])


def forget(conn: sqlite3.Connection, camera_id: str) -> None:
    """Drop one camera's live state (it came back, was opted out, removed, or the feature was turned off); its open
    `camera.self_heal` notification is resolved. The history stays."""
    from . import notify

    row = conn.execute("SELECT state FROM self_heal_cameras WHERE camera_id = ?", (camera_id,)).fetchone()
    if row is None:
        return
    conn.execute("DELETE FROM self_heal_cameras WHERE camera_id = ?", (camera_id,))
    if row["state"] == "escalated":
        notify.emit_full(conn, notify.Signal(SOURCE, "camera", camera_id, resolve=True))


def forget_all(conn: sqlite3.Connection) -> None:
    for (cid,) in conn.execute("SELECT camera_id FROM self_heal_cameras").fetchall():
        forget(conn, str(cid))


# ------------------------------------------------------------------------------------------------ escalation (ticket + notification)

ESCALATION_NOTES = {"attempts": "bell.self_heal_attempts", "daily_cap": "bell.self_heal_daily_cap", "refused": "bell.self_heal_refused"}
TICKET_NOTES = {"attempts": "ticket.self_heal_attempts", "daily_cap": "ticket.self_heal_daily_cap", "refused": "ticket.self_heal_refused"}


def _since_text(conn: sqlite3.Connection, value: Any) -> str:
    at = _parse(value)
    return at.astimezone(site_zone(conn)).strftime("%d/%m/%Y %H:%M") if at else ""


def existing_ticket_key(conn: sqlite3.Connection, camera_id: str) -> str | None:
    """The dedupe key of an OPEN ticket about this camera: this feature's own, else one a `camera.offline` ticket rule opened."""
    from . import notify
    from .tickets import access as taccess, rule_engine, rules_doc

    key = own_key(camera_id)
    if taccess.open_by_dedupe_key_system(conn, key) is not None:
        return key
    alert = notify.dedupe_key_of(notify.Signal("camera.offline", "camera", camera_id))
    try:
        rules = rules_doc.read(conn).get("rules") or []
    except Exception:  # noqa: BLE001 - an unreadable rules document: our own key
        rules = []
    for rule in rules:
        if rule.get("source") != "camera.offline" or not rule.get("id"):
            continue
        k = rule_engine.stable_key(str(rule["id"]), alert)
        if taccess.open_by_dedupe_key_system(conn, k) is not None:
            return k
    return None


def _open_ticket(conn: sqlite3.Connection, cfg: dict[str, Any], cam: Any, row: dict[str, Any], reason: str, n: int) -> tuple[str, str | None, int | None]:
    """(outcome, ticket id, number): only while the tickets module is on (owner rule) and a department is chosen; one ticket per camera."""
    from .tickets import access as taccess, create as tcreate, store as tstore

    if not taccess.module_on(conn):
        return "tickets_off", None, None
    dept_id = cfg.get("ticket_department_id")
    dept = tstore.department(conn, dept_id) if dept_id else None
    if dept is None or not dept["active"]:
        return "no_department", None, None
    name = _camera_name(cam)
    since = _since_text(conn, row["offline_since"])
    body = sysnote(TICKET_NOTES[reason], name=name, n=n, since=since)
    spec = tcreate.TicketSpec(department_id=str(dept_id), title=str(sysnote("ticket.self_heal_title", name=name))[:120], description=str(body)[:4000],
                              origin="rule", rule_ref=f"self_heal:{row['camera_id']}",
                              dedupe_key=existing_ticket_key(conn, row["camera_id"]) or own_key(row["camera_id"]))
    conn.execute("SAVEPOINT self_heal_ticket")
    try:
        res = tcreate.create_by_rule(conn, spec, source_note=sysnote("ticket.self_heal_source"), absorb_note=body,
                                     data={"self_heal": True, "camera_id": row["camera_id"], "episode_id": row["episode_id"], "reason": reason})
    except Exception:  # noqa: BLE001 - the escalation is still recorded and notified
        conn.execute("ROLLBACK TO self_heal_ticket")
        conn.execute("RELEASE self_heal_ticket")
        log.warning("self-heal: the ticket of %s could not be opened", row["camera_id"], exc_info=True)
        return "failed", None, None
    conn.execute("RELEASE self_heal_ticket")
    return res.kind, res.ticket_id, res.number


def _ticket_note(conn: sqlite3.Connection, ticket_id: str, note: Any, now: dt.datetime) -> None:
    """A system note on the ticket (still open) - the camera came back by itself after the escalation."""
    from .tickets import create as tcreate, model as tmodel, store as tstore

    try:
        t = tstore.ticket_row_system(conn, ticket_id)
        if t is None or t["status"] in tmodel.FINAL:
            return
        stamp = _iso(now)
        tstore.insert_event(conn, ticket_id, "note", actor_kind="system", actor_name=tcreate.SYSTEM_NAME, via="system", body=str(note),
                            data={"self_heal": True, "camera_back": True, tstore.NOTE_KEY: pack_note(note)}, at=stamp)
        tstore.update_ticket(conn, ticket_id, {"last_activity_at": stamp}, bump=False)
    except Exception:  # noqa: BLE001 - a note never blocks the recovery
        log.warning("self-heal: the ticket note on %s failed", ticket_id, exc_info=True)


def _escalate(conn: sqlite3.Connection, cfg: dict[str, Any], cam: Any, row: dict[str, Any], reason: str, n: int, now: dt.datetime,
              out: dict[str, int]) -> None:
    """Give up on this episode: the ticket (when allowed), ONE notification, the history line and the audit row."""
    from . import notify

    outcome, ticket_id, number = _open_ticket(conn, cfg, cam, row, reason, n)
    stamp = _iso(now)
    conn.execute("UPDATE self_heal_cameras SET state = 'escalated', escalated_at = ?, hold_reason = NULL, verify_after = NULL, ticket_id = ?, updated_at = ? "
                 "WHERE camera_id = ?", (stamp, ticket_id, stamp, row["camera_id"]))
    row.update(state="escalated", escalated_at=stamp, hold_reason=None, ticket_id=ticket_id)
    _event(conn, at=now, row=row, kind="escalated", reason=reason, attempt=int(row["attempts"] or 0), ticket_id=ticket_id, ticket_number=number, detail=outcome)
    try:
        notify.emit_full(conn, notify.Signal(SOURCE, "camera", row["camera_id"], params=signal_params(name=_camera_name(cam), detail=sysnote(ESCALATION_NOTES[reason], n=n)),
                                             origin={"camera_id": row["camera_id"]}))
    except Exception:  # noqa: BLE001 - the history and the ticket stand
        log.warning("self-heal: the notification of %s failed", row["camera_id"], exc_info=True)
    audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=row["camera_id"],
          details={"phase": "escalated", "reason": reason, "attempts": int(row["attempts"] or 0), "attempts_24h": n, "ticket": outcome,
                   "ticket_id": ticket_id, "episode_id": row["episode_id"], "recorder_id": row.get("recorder_id")})
    out["escalated"] += 1


# ------------------------------------------------------------------------------------------------ one restart (claim, send, settle)

def _attempt(db: Database, settings: Settings, t: Target, out: dict[str, int]) -> None:
    from . import bulk_reboot, camera_reboot

    rs = settings_for(settings, t.recorder_id)
    with db.connection(label="self_heal.claim") as conn:
        claim = _claim(conn, settings, t, utcnow(), out)
    if claim is None:
        return
    try:
        ok, detail, status, transport = camera_reboot.send_detail(rs, claim["path"])
    except Exception:  # noqa: BLE001 - the request may have left: unknown, never "failed"
        log.exception("self-heal: send to %s failed", t.camera_id)
        ok, detail, status, transport = False, camera_reboot.UNKNOWN, 0, "error"
    result, reason = bulk_reboot.classify(ok, detail, status, transport)
    with db.connection(label="self_heal.settle") as conn:
        _settle(conn, t, claim, result, reason, ok, detail, status, transport, utcnow(), out)


def _claim(conn: sqlite3.Connection, settings: Settings, t: Target, now: dt.datetime, out: dict[str, int]) -> dict[str, Any] | None:
    """Every limit again under this write transaction, then the change-log row `sending` and the history row (committed before the
    request). None = not sent (a hold or an escalation was stored instead)."""
    from . import camera_reboot, reboot_window
    from .nvr_write import _record

    cfg = read_settings(conn)
    if not cfg["enabled"] or t.camera_id in cfg["excluded"]:
        return None
    row = conn.execute("SELECT * FROM self_heal_cameras WHERE camera_id = ?", (t.camera_id,)).fetchone()
    if row is None or row["state"] != "offline" or row["episode_id"] != t.episode_id:
        return None
    row = dict(row)
    cam = conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled FROM cameras WHERE id = ?", (t.camera_id,)).fetchone()
    if cam is None or not cam["enabled"] or str(cam["recorder_id"] or PRIMARY) != t.recorder_id or cam["channel"] is None or int(cam["channel"]) != t.channel:
        return None
    supported, writes, _vendor = recorder_caps(settings, t.recorder_id)
    facts = _facts(conn, cfg, t.camera_id, t.recorder_id, row, now, supported=supported, writes=writes, mass=False, expected=reboot_window.expected(conn, now),
                   site_used=count_attempts(conn, now - dt.timedelta(seconds=HOUR_S)), zone=site_zone(conn))
    verdict, reason = decide(facts, cfg)
    if verdict == "hold":
        _hold(conn, row, reason or "", now, out)
        return None
    if verdict == "escalate":
        _escalate(conn, cfg, cam, row, reason or "attempts", facts.attempts_24h, now, out)
        return None
    path = camera_reboot.reboot_path(t.channel)
    rec = _record(conn, None, kind=camera_reboot.KIND, permission=camera_reboot.PERMISSION, target=f"camera-{t.channel}", path=path, before=None, after=None,
                  status="sending", note=sysnote("nvr.camera_restart", channel=t.channel), recorder_id=t.recorder_id, camera_id=t.camera_id)
    attempt = int(row["attempts"] or 0) + 1
    stamp = _iso(now)
    verify_after = _iso(now + dt.timedelta(minutes=int(cfg["verify_min"])))
    conn.execute("UPDATE self_heal_cameras SET state = 'rebooting', attempts = ?, last_attempt_at = ?, verify_after = ?, hold_reason = NULL, updated_at = ? "
                 "WHERE camera_id = ?", (attempt, stamp, verify_after, stamp, t.camera_id))
    row.update(attempts=attempt)
    eid = _event(conn, at=now, row=row, kind="reboot", result="sending", attempt=attempt, change_id=rec["id"])
    return {"change_id": rec["id"], "event_id": eid, "path": path, "attempt": attempt, "enabled_by": cfg.get("enabled_by")}


def _settle(conn: sqlite3.Connection, t: Target, claim: dict[str, Any], result: str, reason: str | None, ok: bool, detail: str, status: int,
            transport: str | None, now: dt.datetime, out: dict[str, int]) -> None:
    """The outcome on the change-log row, the history row and the audit rows. Refused = escalate now (another restart cannot help);
    not sent = nothing left Arx, the attempt does not count (the camera waits, held with why)."""
    from . import bulk_reboot, camera_reboot

    conn.execute("UPDATE nvr_changes SET status = ?, error = ? WHERE id = ?", (bulk_reboot.CHANGE_STATUS[result], None if ok else detail, claim["change_id"]))
    conn.execute("UPDATE self_heal_events SET result = ?, reason = ? WHERE id = ?", (result, None if ok else reason, claim["event_id"]))
    details: dict[str, Any] = {"kind": camera_reboot.KIND, "self_heal": True, "change_id": claim["change_id"], "path": claim["path"], "result": result,
                               "status": status, "recorder_id": t.recorder_id, "attempt": claim["attempt"], "enabled_by": claim.get("enabled_by")}
    if ok:
        details["method"] = detail
    if transport:
        details["transport"] = transport
    audit(conn, actor=None, action="nvr.write", decision="allowed" if result in ("sent", "timeout", "unknown") else "denied", resource_type="camera",
          resource_id=t.camera_id, reason=None if ok else reason, details=details)
    audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=t.camera_id,
          details={"phase": "reboot", "result": result, "attempt": claim["attempt"], "change_id": claim["change_id"], "episode_id": t.episode_id,
                   "recorder_id": t.recorder_id, "enabled_by": claim.get("enabled_by")})
    row = conn.execute("SELECT * FROM self_heal_cameras WHERE camera_id = ?", (t.camera_id,)).fetchone()
    if row is None:
        return
    row = dict(row)
    if result == "not_sent":
        attempts = max(0, int(row["attempts"] or 0) - 1)
        hold = "recorder_offline" if reason == "recorder_unreachable" else "no_reading"
        conn.execute("UPDATE self_heal_cameras SET state = 'offline', attempts = ?, verify_after = NULL, hold_reason = ?, updated_at = ? WHERE camera_id = ?",
                     (attempts, hold, _iso(now), t.camera_id))
        return
    out["reboots"] += 1
    if result == "refused":
        cam = conn.execute("SELECT id, recorder_id, channel, alias, name_source FROM cameras WHERE id = ?", (t.camera_id,)).fetchone()
        if cam is not None:
            _escalate(conn, read_settings(conn), cam, row, "refused", count_attempts(conn, now - dt.timedelta(seconds=DAY_S), t.camera_id), now, out)


ENGINE = PeriodicWorker(name="self-heal", env_flag="SW_SELF_HEAL", first_delay=FIRST_DELAY_S, tick=lambda db, s: tick(db, s),
                        interval=lambda db, s: TICK_S, default_interval=TICK_S, log=log, what="self-heal")


def _reset_all() -> None:
    _reset()
    ENGINE.shutdown(0.5)


register_reset(__name__, ("STATS", "_PRUNE", "ENGINE"), _reset_all)


# ------------------------------------------------------------------------------------------------ views

def summary(conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, int]:
    """Counts for the screen and the health line (no device I/O)."""
    now = now or utcnow()
    states = {s: 0 for s in STATES}
    for r in conn.execute("SELECT state, COUNT(*) AS n FROM self_heal_cameras GROUP BY state").fetchall():
        if r["state"] in states:
            states[r["state"]] = int(r["n"])
    since = _iso(now - dt.timedelta(seconds=DAY_S))
    ev = {k: 0 for k in ("recovered", "escalated")}
    for r in conn.execute("SELECT kind, COUNT(*) AS n FROM self_heal_events WHERE at >= ? AND kind IN ('recovered', 'escalated') GROUP BY kind", (since,)).fetchall():
        ev[r["kind"]] = int(r["n"])
    return {"watching": states["offline"], "rebooting": states["rebooting"], "escalated": states["escalated"],
            "attempts_24h": count_attempts(conn, now - dt.timedelta(seconds=DAY_S)), "recovered_24h": ev["recovered"], "escalated_24h": ev["escalated"]}


def _recorders(conn: sqlite3.Connection, settings: Settings, cams: list[sqlite3.Row]) -> list[dict[str, Any]]:
    names: dict[str, str] = {}
    try:
        names = {str(r["id"]): str(r["name"] or r["id"]) for r in conn.execute("SELECT id, name FROM recorders WHERE removed_at IS NULL").fetchall()}
    except sqlite3.Error:
        pass
    out = []
    for rid in sorted({str(c["recorder_id"] or PRIMARY) for c in cams}):
        supported, writes, vendor = recorder_caps(settings, rid)
        out.append({"id": rid, "name": names.get(rid, rid), "vendor": vendor, "supported": supported, "writes_enabled": writes})
    return out


def state_view(conn: sqlite3.Connection, settings: Settings, *, visible: Any, can_edit: bool) -> dict[str, Any]:
    """GET /self-heal: the settings, what each recorder allows, the cameras the reader may see with their live state, the counts."""
    from .tickets import access as taccess, store as tstore

    cfg = read_settings(conn)
    cams = _cameras(conn)
    recs = _recorders(conn, settings, cams)
    by_rec = {r["id"]: r for r in recs}
    rows = _rows(conn)
    excluded = set(cfg["excluded"])
    cameras = []
    for c in cams:
        cid = str(c["id"])
        if not visible(cid):
            continue
        row = rows.get(cid)
        rec = by_rec.get(str(c["recorder_id"] or PRIMARY), {})
        cameras.append({"id": cid, "name": _camera_name(c), "recorder_id": str(c["recorder_id"] or PRIMARY), "excluded": cid in excluded,
                        "supported": bool(rec.get("supported")), "state": row["state"] if row else "none", "hold_reason": row["hold_reason"] if row else None})
    module_on = taccess.module_on(conn)
    departments = [{"id": d["id"], "name": d["name"]} for d in tstore.departments(conn, include_inactive=False)] if (module_on and can_edit) else []
    dept_ok = bool(cfg["ticket_department_id"]) and any(d["id"] == cfg["ticket_department_id"] for d in departments) if (module_on and can_edit) else None
    values = {k: cfg[k] for k in ("enabled", *NUMS, "quiet_enabled", "quiet_start", "quiet_end", "excluded", "ticket_department_id")}
    if not can_edit:
        values["excluded"] = [i for i in values["excluded"] if visible(i)]
    return {"values": values, "ranges": ranges(), "enabled_by": cfg["enabled_by"], "enabled_at": cfg["enabled_at"], "can_edit": can_edit,
            "tickets": {"module_on": module_on, "departments": departments, "department_ok": dept_ok},
            "recorders": recs, "cameras": cameras, "summary": summary(conn),
            "engine": {"running": bool(ENGINE.thread and ENGINE.thread.is_alive()), "last_run_at": STATS["last_run_at"]},
            "limits": {"mass_min": MASS_MIN, "mass_share": MASS_SHARE, "keep_days": KEEP_DAYS, "gap_s": GAP_S}}


HISTORY_MAX = 100


def history(conn: sqlite3.Connection, *, scope: Any, camera_id: str | None, before: str | None, limit: int) -> dict[str, Any]:
    """GET /self-heal/history: newest first, keyset paging (`before` = the last row's `at|id`), the reader's cameras only."""
    sql = ("SELECT e.*, c.alias, c.name_source, c.channel FROM self_heal_events e LEFT JOIN cameras c ON c.id = e.camera_id WHERE 1 = 1")
    args: list[Any] = []
    if camera_id:
        sql += " AND e.camera_id = ?"
        args.append(camera_id)
    if not scope.everything:
        ids = sorted(scope.ids)
        if not ids:
            return {"items": [], "next_before": None}
        sql += f" AND e.camera_id IN ({','.join('?' * len(ids))})"
        args += ids
    if before:
        at, _sep, eid = before.partition("|")
        sql += " AND (e.at < ? OR (e.at = ? AND e.id < ?))"
        args += [at, at, eid]
    sql += " ORDER BY e.at DESC, e.id DESC LIMIT ?"
    args.append(limit + 1)
    rows = conn.execute(sql, args).fetchall()
    items = []
    for r in rows[:limit]:
        name = _camera_name(r) if r["channel"] is not None or r["alias"] or r["name_source"] else None
        items.append({"id": r["id"], "at": r["at"], "camera_id": r["camera_id"], "camera_name": name, "recorder_id": r["recorder_id"], "kind": r["kind"],
                      "result": r["result"], "reason": r["reason"], "attempt": r["attempt"], "ticket_number": r["ticket_number"], "detail": r["detail"]})
    nxt = f"{rows[limit - 1]['at']}|{rows[limit - 1]['id']}" if len(rows) > limit else None
    return {"items": items, "next_before": nxt}


def camera_row(conn: sqlite3.Connection, camera_id: str) -> sqlite3.Row | None:
    """The camera the per-camera routes act on (None: no such camera)."""
    return conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled FROM cameras WHERE id = ?", (camera_id,)).fetchone()


def camera_view(conn: sqlite3.Connection, settings: Settings, cam: Any, *, can_edit: bool) -> dict[str, Any]:
    """GET /cameras/{id}/self-heal: this camera's switch, limits and live state (nothing is sent)."""
    cfg = read_settings(conn)
    cid = str(cam["id"])
    rid = str(cam["recorder_id"] or PRIMARY)
    supported, writes, _vendor = recorder_caps(settings, rid)
    row = conn.execute("SELECT * FROM self_heal_cameras WHERE camera_id = ?", (cid,)).fetchone()
    now = utcnow()
    return {"camera_id": cid, "enabled": cfg["enabled"], "excluded": cid in cfg["excluded"], "supported": supported, "writes_enabled": writes,
            "state": row["state"] if row else "none", "hold_reason": row["hold_reason"] if row else None,
            "offline_since": row["offline_since"] if row else None, "attempts": int(row["attempts"]) if row else 0,
            "attempts_24h": count_attempts(conn, now - dt.timedelta(seconds=DAY_S), cid), "attempts_per_day": cfg["attempts_per_day"],
            "offline_min": cfg["offline_min"], "verify_after": row["verify_after"] if row else None, "escalated_at": row["escalated_at"] if row else None,
            "can_edit": can_edit}
