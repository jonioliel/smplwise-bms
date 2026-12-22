"""SELF-HEAL-2660 (idea 3 of the 12.12 ideas page, "מצלמה שנפלה חוזרת לבד"; docs/changes/SELF-HEAL-2660.md): a camera that dropped
off its recorder is restarted by the system itself, inside limits the installer sets, and a service ticket is opened only when that
did not help.

SAFETY FIRST - what it never does
- Never runs unless the installer turned it on (`enabled`, default OFF; turning it on needs `confirm: true`, `system.configure` AND the
  sensitive `nvr.camera.reboot`; who turned it on is kept and named in every audit row of a restart).
- Never sends anything but the existing CAMERA-REBOOT-2407 request (`camera_reboot.reboot_path`, through the recorder; GET and the one
  documented PUT step), never to a vendor without a per-camera restart (Provision-ISR: `not_supported`, bulk_reboot.capabilities), never
  while the recorder's switch "אפשר שינויי הגדרות ב־NVR" is off, never to an opted-out camera.
- Acts only on POSITIVE, REPEATED, FRESH evidence from the recorder health poller (services/recorder_health.channel_evidence): the
  recorder ANSWERED and the device SAID this channel is not connected (a missing `<online>` is no evidence). Evidence is counted by the
  READING's own time, never by this engine's passes: a restart needs at least MIN_READINGS distinct readings that showed the camera
  offline, spanning `offline_min`, and the newest of them at most EVIDENCE_AGE_S old (a fixed bound, whatever the poller's interval).
  A recorder that is unreachable, a reading that is stale or silent about the channel, is "not judged": nothing is done.
- The offline clock restarts after a gap in readings (every camera, whatever it went through before), when a reading the engine did not
  see between two passes showed the camera connected, and whenever a hold that taints the evidence ends (CLOCK_HOLDS: a mass outage, the
  recorder busy restarting, the recorder unreachable, no reading): after a power return a camera that is still booting is not restarted.
  The first pass after a process start (add-on or host restart) holds every stored camera as `no_reading`: each needs MIN_READINGS fresh
  readings after the start. A reading that lies in the future of the wall clock (it went back) is no reading.
- Limits: at most `attempts_per_day` restarts per camera in any 24 hours; at most `site_per_hour` on the whole installation in any hour;
  `verify_min` minutes between a restart and its verdict (judged on a reading taken after that time); quiet hours (local time); never
  while the camera is played back or exported (when this process knows it); never while a bulk reboot of its recorder runs, the
  recorder itself was restarted, or the camera is inside its reboot window / cooldown (anyone's restart); never in a mass outage (MASS_*:
  many cameras of one recorder, every camera of a recorder, or CORRELATION_MIN cameras anywhere that dropped within CORRELATION_S of each
  other - a switch, a PoE budget or power: restarting cameras one by one would not help). Cameras already handed over are left out of
  those counts, so old dead channels never block a new fault. Cameras first seen in the first pass after the feature was turned on or
  the process started (`seeded`) share the engine's time, not a real drop time, so they are never part of the correlation rule. A mass
  outage has an end: a camera held as one for MASS_HANDOVER_S is handed over (no restart, no ticket) with ONE notification per recorder
  (`camera.self_heal_mass`), and leaves the counts.
- Two clocks: every restart and escalation is stored with the wall time AND the host's monotonic time (and boot id); a restart counts
  against a limit while EITHER clock says it is inside the window, and a wait ends only when BOTH say so. A pass whose wall clock moved
  more than CLOCK_SLACK_S away from the monotonic one, or that finds stored history in its future, is held (fail closed).
- Never retried blindly: one command per attempt, the result is honest (sent / refused / not_sent / timeout / unknown, as
  services/bulk_reboot.classify); a refused command ends the attempts (escalation); a command that never left counts nothing but backs
  the recorder off (NOT_SENT_WAIT_S and a newer good reading; after NOT_SENT_STREAK in a row an hour, doubling while it keeps failing).
- Gives up loudly, once: when the attempts did not help (or the daily limit was used, or the recorder refused) the camera is `escalated`:
  ONE notification (`camera.self_heal`) and, only while the tickets module is on and a department is chosen, ONE service ticket - absorbed
  into an open ticket of the same camera. At most one escalation per camera in any 24 hours; a later drop inside that window reopens
  the camera's notification quietly (no new row, no push). When those 24 hours end (both clocks) and the camera is still offline, it
  goes back to the normal path (clock restarted), so it can be restarted and handed over again. A camera of a mass hand-over waits
  until the shared fault is over (counted back in, its recorder is no mass outage any more); if it is still down then, it goes back to
  the normal path as a single fault.

THE ENGINE
- One thread (`ENGINE`, a PeriodicWorker, every TICK_S) plus a process lock (`_RUN`): one pass at a time. A pass checks the clocks
  first (a held pass prunes nothing and judges nothing; it is logged and audited once per hold), then plans under one write
  transaction (evidence, verdicts, holds, escalations), then restarts the chosen cameras ONE AT A TIME, newest drop first: each is
  claimed under its own write transaction - the clocks checked AGAIN, the camera observed AGAIN, the mass outage of its recorder and the
  site computed AGAIN, every limit re-checked - and the change-log row `sending` plus an `nvr.write` audit row are committed BEFORE the request; the device call runs
  with no database lock held, then the outcome is settled (a second audit row). A `sending` row left by a stopped process becomes
  `unknown` after SENDING_STALE_S (history and change log).
- State is in the database (`self_heal_cameras`, `self_heal_events`; migration 0238) and survives a restart; instants are UTC.
- No address, user name, password, serial or MAC anywhere."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import math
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
MASS_SOURCE = "camera.self_heal_mass"  # one notification per recorder when a mass outage is handed over (re-review M1)
AUDIT_ACTION = "camera.self_heal"  # a restart outcome, an escalation, a recovery
SETTINGS_ACTION = "self_heal.settings"  # a settings change (or its refusal)
CAMERA_ACTION = "self_heal.camera"  # one camera opted out / in
EDIT_PERMISSIONS = ("system.configure", "nvr.camera.reboot")  # both, at installation scope (the second is the sensitive restart permission)

# key -> (default, minimum, maximum)
NUMS: dict[str, tuple[int, int, int]] = {
    "offline_min": (10, 5, 240),       # minutes of readings that showed the camera offline before the first restart
    "verify_min": (10, 5, 60),         # minutes between a restart and its verdict (a camera takes 1-2 minutes; the reboot window is 10)
    "attempts_per_day": (2, 1, 5),     # restarts of one camera in any 24 hours
    "site_per_hour": (4, 1, 20),       # restarts on the whole installation in any hour
}
EXCLUDED_MAX = 2000
TIME_RE = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"

TICK_S = 60.0
FIRST_DELAY_S = 90.0  # the recorder health poller's first pass comes first (15 s + its read)
GAP_S = 300  # a gap between two offline readings longer than this (or two poller intervals) restarts the offline clock
MIN_READINGS = 3  # distinct health readings that showed the camera offline before a restart (one flapping read is never enough)
EVIDENCE_AGE_S = 120  # the newest of them is at most this old when the restart is decided (fixed: not scaled by the poller interval)
MASS_MIN = 3  # at least this many cameras of one recorder offline at once ...
MASS_SHARE = 0.5  # ... and at least this share of its cameras = a mass outage (as is every camera of a recorder that has 2 or more)
CORRELATION_MIN = 3  # ... and at least this many cameras anywhere on the site (or on one recorder) ...
CORRELATION_S = 180  # ... whose first offline readings fall within this many seconds of each other = one event, not N cameras
STAGGER_S = 3.0  # pause between two restarts of one pass (PoE inrush, the recorder's own load; as the bulk reboot)
KEEP_DAYS = 90  # history rows kept
SENDING_STALE_S = 300  # a `sending` history / change-log row older than this (the process stopped mid-call) is `unknown`
NOT_SENT_WAIT_S = 300  # after a command that never left: this long, and a newer good health reading, before that recorder is tried again
NOT_SENT_STREAK = 3  # ... and after this many in a row the recorder is paused for an hour, doubling while it keeps failing (at most a day)
CLOCK_SLACK_S = 120  # the wall clock may drift this far from the monotonic one between two passes before the pass is held
FUTURE_SLACK_S = 5  # a reading more than this far in the future of the wall clock is no evidence (the clock went back)
MASS_HANDOVER_S = 1800  # a camera held as a mass outage this long (both clocks) is handed over: one notification per recorder, no restart
DAY_S = 86400
HOUR_S = 3600

COUNTED = ("sending", "sent", "timeout", "unknown", "refused")  # restart results that count against the limits (they left Arx)
CLOCK_HOLDS = ("mass_outage", "recorder_busy", "recorder_offline", "no_reading")  # holds that restart the offline clock when they end
HOLD_REASONS = ("not_supported", "writes_off", "mass_outage", "recorder_busy", "recently_rebooted", "quiet_hours", "in_use", "site_cap",
                "recorder_offline", "no_reading", "few_readings", "send_backoff", "escalated_recently")
ESCALATION_REASONS = ("attempts", "daily_cap", "refused", "mass_outage")
TICKET_OUTCOMES = ("created", "absorbed", "tickets_off", "no_department", "failed", "repeat", "mass")
NOT_A_HANDOVER = ("repeat", "mass")  # escalation details that are not a camera's own hand-off (the 24-hour window counts only those)
EVENT_KINDS = ("reboot", "not_recovered", "recovered", "escalated", "held")
STATES = ("offline", "rebooting", "escalated")
# why a camera's live state is dropped -> (the notification's resolution code, its resolve text; English: services/notify_delivery_lang)
FORGET_WHY: dict[str, tuple[str, str]] = {
    "back": ("camera_back", "המצלמה חזרה"),
    "off": ("self_heal_off", "האתחול האוטומטי של מצלמות כובה"),
    "excluded": ("camera_excluded", "המצלמה הוצאה מהאתחול האוטומטי"),
    "removed": ("camera_removed", "המצלמה הוסרה או הושבתה"),
}
MASS_BACK = ("cameras_back", "המצלמות חזרו")  # the recorder's mass notification when its last handed-over camera answers again
MASS_ENDED = ("mass_ended", "התקלה המשותפת הסתיימה")  # ... when the shared fault is over and a camera still down is judged alone


def utcnow() -> dt.datetime:
    """The engine's wall clock (tests replace it)."""
    return dt.datetime.now(dt.timezone.utc)


def monotime() -> float:
    """The host's monotonic clock (tests replace it). On Linux and Windows it counts from the host's boot, so it is comparable across
    add-on restarts within one boot (`boot_id`)."""
    return time.monotonic()


_BOOT: dict[str, str] = {}


def boot_id() -> str:
    """This boot of the host (Linux `boot_id`); elsewhere one id per process (the monotonic guard then holds within the process only)."""
    if "id" not in _BOOT:
        try:
            with open("/proc/sys/kernel/random/boot_id", encoding="ascii") as f:
                value = f.read().strip()
        except OSError:
            value = ""
        _BOOT["id"] = value or ("process-" + new_id())
    return _BOOT["id"]


@dataclass(frozen=True)
class Clk:
    """One instant on both clocks."""
    now: dt.datetime
    mono: float
    boot: str


def clock_now() -> Clk:
    return Clk(utcnow(), monotime(), boot_id())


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
    """The stored document over the defaults; a value of the wrong type or out of range falls back to its default (never raises).
    The opted-out list is never cut: a camera left out stays left out (the save path refuses a list over EXCLUDED_MAX)."""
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
        out["excluded"] = sorted({str(x) for x in exc if isinstance(x, str) and x})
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
    """PUT /self-heal after the router's permission checks: a partial update. The opted-out cameras change by `exclude_add` /
    `exclude_remove` only (a stale screen never puts back a camera someone else left out). Turning it ON needs `confirm: true` (the
    screen's sensitive dialog); turning it OFF never does (a safety action), is stored first and always succeeds, and forgets the live
    state (the history stays). Audited."""
    from .tickets import store as tstore

    previous = read_settings(conn)
    changes = dict(changes)
    add = set(changes.pop("exclude_add", None) or ())
    remove = set(changes.pop("exclude_remove", None) or ())
    cfg = {**previous, **changes}

    def deny(code: str, status: int, message: str, fields: list[str] | None = None) -> ApiError:
        audit(conn, actor=principal, action=SETTINGS_ACTION, decision="denied", resource_type="settings", resource_id=SETTING_KEY, reason=code,
              request_id=request_id, details={"changed": sorted([*changes, *(["excluded"] if add or remove else [])])})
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
    if add or remove:
        if add & remove:
            raise deny("validation", 422, "אותה מצלמה גם נוספה וגם הוסרה מהרשימה.", ["exclude_add"])
        known = {r[0] for r in conn.execute("SELECT id FROM cameras").fetchall()}
        if any(i not in known for i in add):
            raise deny("validation", 422, "אחת המצלמות ברשימה אינה קיימת.", ["exclude_add"])
        ids = (set(previous["excluded"]) | add) - remove
        if len(ids) > EXCLUDED_MAX:
            raise deny("validation", 422, "יותר מדי מצלמות ברשימה.", ["exclude_add"])
        cfg["excluded"] = sorted(ids)
    now = utcnow()
    if turning_on:
        cfg["enabled_by"], cfg["enabled_at"] = getattr(principal, "username", None), iso_utc(now)
    _store_settings(conn, cfg)
    if not cfg["enabled"] and previous["enabled"]:
        forget_all(conn, "off")
    else:
        for cid in set(cfg["excluded"]) - set(previous["excluded"]):
            forget(conn, cid, "excluded")
    changed = sorted(k for k in [*changes, "excluded"] if previous.get(k) != cfg.get(k))
    audit(conn, actor=principal, action=SETTINGS_ACTION, decision="allowed", resource_type="settings", resource_id=SETTING_KEY, request_id=request_id,
          details={"changed": changed, "enabled": cfg["enabled"], "previous_enabled": previous["enabled"],
                   **{k: cfg[k] for k in changed if k in NUMS or k in ("quiet_enabled", "quiet_start", "quiet_end", "ticket_department_id")},
                   **({"excluded_count": len(cfg["excluded"]), "excluded_added": len(add - set(previous["excluded"])),
                       "excluded_removed": len(remove & set(previous["excluded"]))} if "excluded" in changed else {})})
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
        forget(conn, camera_id, "excluded")
    audit(conn, actor=principal, action=CAMERA_ACTION, decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
          details={"excluded": excluded, "previous": before})
    return cfg


# ------------------------------------------------------------------------------------------------ small helpers

def _iso(t: dt.datetime) -> str:
    return iso_utc(t)


def _iso_ts(ts: float) -> str:
    return iso_utc(dt.datetime.fromtimestamp(math.floor(ts), dt.timezone.utc))


def _parse(s: Any) -> dt.datetime | None:
    if not s:
        return None
    try:
        return parse_utc(str(s))
    except ValueError:
        return None


def _ts(s: Any) -> float | None:
    at = _parse(s)
    return at.timestamp() if at else None


def _camera_name(row: Any) -> str:
    from .notify_sources import _camera_name as name_of

    return name_of(row)


def own_key(camera_id: str) -> str:
    """The dedupe key of this feature's ticket for one camera (bounded, no raw id in the ticket row)."""
    return "self_heal:camera:" + hashlib.sha256(camera_id.encode("utf-8")).hexdigest()[:24]


def _event(conn: sqlite3.Connection, *, clk: Clk, row: dict[str, Any], kind: str, result: str | None = None, reason: str | None = None,
           attempt: int | None = None, change_id: str | None = None, ticket_id: str | None = None, ticket_number: int | None = None,
           detail: str | None = None) -> str:
    eid = new_id()
    conn.execute("INSERT INTO self_heal_events(id, at, camera_id, recorder_id, episode_id, kind, result, reason, attempt, change_id, ticket_id, ticket_number, "
                 "detail, mono, boot) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                 (eid, _iso(clk.now), row["camera_id"], row.get("recorder_id"), row.get("episode_id"), kind, result, reason, attempt, change_id, ticket_id,
                  ticket_number, detail, clk.mono, clk.boot))
    return eid


def _window(clk: Clk, seconds: int) -> tuple[str, list[Any]]:
    """The SQL condition "inside the last `seconds`" on EITHER clock (fail closed: a wall-clock jump never drops a row out of a window)."""
    return "(at >= ? OR (boot = ? AND mono >= ?))", [_iso(clk.now - dt.timedelta(seconds=seconds)), clk.boot, clk.mono - seconds]


def count_attempts(conn: sqlite3.Connection, clk: Clk, seconds: int, camera_id: str | None = None) -> int:
    """Restarts that left Arx (COUNTED results) in the last `seconds` - of one camera, or of the whole installation."""
    cond, args = _window(clk, seconds)
    marks = ",".join("?" * len(COUNTED))
    sql = f"SELECT COUNT(*) FROM self_heal_events WHERE kind = 'reboot' AND result IN ({marks}) AND {cond}"
    params: list[Any] = [*COUNTED, *args]
    if camera_id is not None:
        sql += " AND camera_id = ?"
        params.append(camera_id)
    return int(conn.execute(sql, params).fetchone()[0])


def _elapsed(clk: Clk, at: Any, mono: Any, boot: Any) -> float:
    """Seconds since a stored instant: the SMALLER of the two clocks (a clock that went back counts as no time passed)."""
    t = _ts(at)
    values = [max(0.0, clk.now.timestamp() - t) if t is not None else 0.0]
    if boot == clk.boot and isinstance(mono, (int, float)):
        values.append(max(0.0, clk.mono - float(mono)))
    return min(values)


def since_restart(conn: sqlite3.Connection, camera_id: str, clk: Clk) -> float | None:
    """Seconds since this engine's last restart of the camera that left Arx (both clocks; None: never)."""
    marks = ",".join("?" * len(COUNTED))
    r = conn.execute(f"SELECT at, mono, boot FROM self_heal_events WHERE camera_id = ? AND kind = 'reboot' AND result IN ({marks}) "
                     "ORDER BY rowid DESC LIMIT 1", (camera_id, *COUNTED)).fetchone()
    return None if r is None else _elapsed(clk, r["at"], r["mono"], r["boot"])


def escalated_recently(conn: sqlite3.Connection, camera_id: str, clk: Clk) -> bool:
    """This camera was handed over on its own (its own notification) in the last 24 hours, on either clock. A `repeat` and a mass
    hand-over (one notification for the recorder) are not counted."""
    cond, args = _window(clk, DAY_S)
    return conn.execute(f"SELECT 1 FROM self_heal_events WHERE camera_id = ? AND kind = 'escalated' AND COALESCE(detail, '') NOT IN (?, ?) AND {cond} "
                        "LIMIT 1", (camera_id, *NOT_A_HANDOVER, *args)).fetchone() is not None


def backoff(conn: sqlite3.Connection, recorder_id: str, clk: Clk) -> dict[str, Any] | None:
    """The recorder is backed off after commands that never left: {"streak", "paused", "left_s", "until"} or None. After a `not_sent`:
    NOT_SENT_WAIT_S and a health reading newer than the failure that found the recorder answering; after NOT_SENT_STREAK in a row an hour,
    doubling with every further failure (at most a day)."""
    from . import recorder_health

    rows = conn.execute("SELECT at, result, mono, boot FROM self_heal_events WHERE recorder_id = ? AND kind = 'reboot' AND result <> 'sending' "
                        "ORDER BY rowid DESC LIMIT 16", (recorder_id,)).fetchall()
    streak = 0
    for r in rows:
        if r["result"] != "not_sent":
            break
        streak += 1
    if not streak:
        return None
    last = rows[0]
    wait = NOT_SENT_WAIT_S if streak < NOT_SENT_STREAK else min(DAY_S, HOUR_S * 2 ** (streak - NOT_SENT_STREAK))
    left = wait - _elapsed(clk, last["at"], last["mono"], last["boot"])
    fresh = recorder_health.reading_after(recorder_id, _ts(last["at"]) or 0.0)
    if left <= 0 and fresh:
        return None
    return {"streak": streak, "paused": streak >= NOT_SENT_STREAK and left > 0, "left_s": max(0, int(left)),
            "until": _iso(clk.now + dt.timedelta(seconds=max(0, int(left)))), "waiting_reading": not fresh}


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


def evidence(recorder_id: str, channel: int, now_ts: float, interval_s: int) -> tuple[str, float | None]:
    """(online | offline | recorder_offline | no_reading, the reading's own time) - recorder_health.channel_evidence; a recorder an
    administrator turned off is never judged. No device I/O."""
    from . import recorder_health

    if is_disabled(recorder_id):
        return "no_reading", None
    return recorder_health.channel_evidence(recorder_id, int(channel), now_ts, interval_s)


def recorder_caps(settings: Settings, recorder_id: str) -> tuple[bool, bool, str]:
    """(supported, writes switch on, vendor) of one recorder: a per-camera restart exists for its vendor (bulk_reboot.capabilities)."""
    from . import bulk_reboot

    rs = settings_for(settings, recorder_id)
    vendor = bulk_reboot.vendor_of(rs)
    supported = bool(bulk_reboot.capabilities(vendor)["cameras"]["supported"]) and not is_disabled(recorder_id)
    return supported, (bulk_reboot.writes_on(rs) if supported else False), vendor or "hikvision"


def _rid(cam: Any) -> str:
    return str(cam["recorder_id"] or PRIMARY)


def mass_outage(cams: list[Any], obs: dict[str, tuple[str, float | None]], rows: dict[str, dict[str, Any]], excluded: set[str]) -> set[str]:
    """The cameras that are part of a mass outage now (none of them is restarted). Cameras already handed over (escalated) and
    opted-out cameras are left out of every count, so old dead channels never block a new fault. Three rules:
    - per recorder: at least MASS_MIN offline AND at least MASS_SHARE of its cameras; or, with 2 or more cameras, all of them offline;
    - correlation: at least CORRELATION_MIN offline cameras anywhere (site-wide, so also per recorder) whose first offline readings
      (`dropped_at`) fall within CORRELATION_S of each other are one event. A `seeded` camera (first seen in the first pass after the
      feature was turned on or the process started) is left out of this rule: its `dropped_at` is the engine's time, shared by every
      camera that was already down, not the time it dropped."""
    per: dict[str, list[Any]] = {}
    dropped: list[tuple[float, str]] = []
    for c in cams:
        cid = str(c["id"])
        row = rows.get(cid)
        if cid in excluded or (row is not None and row["state"] == "escalated"):
            continue
        state = obs.get(cid, ("no_reading", None))[0]
        if state not in ("online", "offline"):
            continue
        n = per.setdefault(_rid(c), [0, []])
        n[0] += 1
        if state == "offline":
            n[1].append(cid)
            t = _ts(row["dropped_at"]) if row is not None and not row.get("seeded") else None
            if t is not None:
                dropped.append((t, cid))
    mass: set[str] = set()
    for total, offline in per.values():
        if (len(offline) >= MASS_MIN and len(offline) >= MASS_SHARE * total) or (total >= 2 and len(offline) == total):
            mass.update(offline)
    dropped.sort()
    for i, (t0, _cid) in enumerate(dropped):
        group = [cid for t, cid in dropped[i:] if t - t0 <= CORRELATION_S]
        if len(group) >= CORRELATION_MIN:
            mass.update(group)
    return mass


# ------------------------------------------------------------------------------------------------ the decision (pure)

@dataclass(frozen=True)
class Facts:
    """Everything the decision needs about one camera whose evidence passed the threshold."""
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
    send_backoff: bool = False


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
    if f.send_backoff:
        return "hold", "send_backoff"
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
_CLOCK: dict[str, Any] = {"wall": None, "mono": None, "jump_at": None, "behind_until": None}
# the first plan of this process (every stored camera is held `no_reading`) and the switch-on it saw (a new `enabled_at` = the first plan
# after turning it on: the cameras first seen then are `seeded`); updated only after a plan committed
_SEEN: dict[str, Any] = {"planned": False, "enabled_at": None}


def _reset() -> None:
    STATS.update({"last_run_at": None, "passes": 0, "errors": 0, "last_error_at": None})
    _PRUNE["at"] = 0.0
    _CLOCK.update({"wall": None, "mono": None, "jump_at": None, "behind_until": None})
    _SEEN.update({"planned": False, "enabled_at": None})
    _BOOT.clear()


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
    out = {"observed": 0, "reboots": 0, "recovered": 0, "not_recovered": 0, "escalated": 0, "held": 0, "busy": 0, "errors": 0, "clock": 0}
    if not _RUN.acquire(blocking=False):
        out["busy"] = 1
        return out
    try:
        clk = clock_now()
        with db.connection(mode="read", label="self_heal.switch") as conn:
            enabled = read_settings(conn)["enabled"]
        if not enabled:  # OFF (the default): one read, no write lock, nothing else
            return out
        planned: dict[str, Any] | None = None
        with db.connection(label="self_heal.plan") as conn:
            held = _clock_held(conn, clk)  # first: a pass on a clock that jumped prunes nothing and judges nothing
            _housekeeping(conn, clk, prune=not held)
            cfg = read_settings(conn)
            targets: list[Target] = []
            if cfg["enabled"]:
                if held:
                    out["clock"] = 1  # the wall clock jumped, or the history is in its future: nothing is judged or sent this pass
                else:
                    start = not _SEEN["planned"]
                    seed = start or _SEEN["enabled_at"] != cfg.get("enabled_at")
                    targets = _plan(conn, settings, cfg, clk, out, start=start, seed=seed)
                    planned = {"planned": True, "enabled_at": cfg.get("enabled_at")}
        if planned is not None:
            _SEEN.update(planned)  # committed: the next plan is an ordinary one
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
        STATS["last_run_at"] = _iso(clk.now)
    except Exception:  # noqa: BLE001 - the worker logs and goes on
        out["errors"] += 1
        STATS["errors"] += 1
        STATS["last_error_at"] = _iso(utcnow())
        raise
    finally:
        _RUN.release()
    return out


def _clock_held(conn: sqlite3.Connection, clk: Clk) -> bool:
    """Hold this pass (fail closed) when the wall clock moved more than CLOCK_SLACK_S away from the monotonic one since the last pass,
    or when the stored history lies in the future of this clock (it went back). Logged; the health line names it."""
    wall, mono = clk.now.timestamp(), clk.mono
    prev_wall, prev_mono = _CLOCK["wall"], _CLOCK["mono"]
    _CLOCK.update(wall=wall, mono=mono)
    if prev_wall is not None and prev_mono is not None and abs((wall - prev_wall) - (mono - prev_mono)) > CLOCK_SLACK_S:
        moved = (wall - prev_wall) - (mono - prev_mono)
        _CLOCK["jump_at"] = _iso(clk.now)
        log.warning("self-heal: the wall clock moved %.0f s against the monotonic clock since the last pass; this pass is held", moved)
        _clock_audit(conn, "jump", {"moved_s": int(moved)})
        return True
    newest = conn.execute("SELECT MAX(at) FROM self_heal_events").fetchone()[0]
    ahead = _ts(newest)
    if ahead is not None and ahead - wall > CLOCK_SLACK_S:
        if _CLOCK["behind_until"] != newest:  # once per hold, not every pass
            log.warning("self-heal: the history is ahead of the wall clock (until %s); passes are held until the clock passes it", newest)
            _clock_audit(conn, "behind", {"until": newest})
        _CLOCK["behind_until"] = newest
        return True
    _CLOCK["behind_until"] = None
    return False


def _clock_audit(conn: sqlite3.Connection, why: str, extra: dict[str, Any]) -> None:
    """A held pass in the audit log (re-review L6): once per jump, once per "history ahead" hold."""
    audit(conn, actor=None, action=AUDIT_ACTION, decision="denied", resource_type="settings", resource_id=SETTING_KEY, reason="clock_" + why,
          details={"phase": "clock_held", "why": why, **extra})


def _clock_moved(clk: Clk) -> bool:
    """The claim's own clock check (re-review L3): the wall clock moved against the monotonic one since this pass's plan."""
    wall, mono = _CLOCK["wall"], _CLOCK["mono"]
    if wall is None or mono is None:
        return True
    return abs((clk.now.timestamp() - wall) - (clk.mono - mono)) > CLOCK_SLACK_S


def clock_state(now: dt.datetime | None = None) -> dict[str, Any]:
    """For the health line: a jump in the last hour, or the clock behind the history."""
    now = now or utcnow()
    jump = _parse(_CLOCK["jump_at"])
    return {"jump_at": _CLOCK["jump_at"] if jump is not None and (now - jump).total_seconds() < HOUR_S else None,
            "behind_until": _CLOCK["behind_until"]}


def _housekeeping(conn: sqlite3.Connection, clk: Clk, *, prune: bool = True) -> None:
    """A `sending` history row left by a stopped process becomes `unknown`, and so does its change-log row (with an `nvr.write` audit
    row: the command may have left); history older than KEEP_DAYS goes (at most hourly, never on a pass the clock check held: a wall
    clock that jumped far ahead would delete the history the limits count)."""
    from . import camera_reboot

    stale = _iso(clk.now - dt.timedelta(seconds=SENDING_STALE_S))
    conn.execute("UPDATE self_heal_events SET result = 'unknown' WHERE kind = 'reboot' AND result = 'sending' AND at < ?", (stale,))
    left = conn.execute("SELECT n.id, n.camera_id, n.recorder_id FROM nvr_changes n WHERE n.status = 'sending' AND n.kind = ? AND n.actor_id IS NULL "
                        "AND n.created_at < ? AND n.id IN (SELECT change_id FROM self_heal_events WHERE change_id IS NOT NULL)",
                        (camera_reboot.KIND, stale)).fetchall()
    for r in left:
        conn.execute("UPDATE nvr_changes SET status = 'unknown' WHERE id = ? AND status = 'sending'", (r["id"],))
        audit(conn, actor=None, action="nvr.write", decision="allowed", resource_type="camera", resource_id=r["camera_id"],
              details={"kind": camera_reboot.KIND, "self_heal": True, "phase": "reconciled", "change_id": r["id"], "result": "unknown",
                       "recorder_id": r["recorder_id"]})
    ts = time.monotonic()
    if prune and (ts - _PRUNE["at"] >= HOUR_S or not _PRUNE["at"]):
        _PRUNE["at"] = ts
        conn.execute("DELETE FROM self_heal_events WHERE at < ?", (_iso(clk.now - dt.timedelta(days=KEEP_DAYS)),))


def _cameras(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute("SELECT id, recorder_id, channel, alias, name_source FROM cameras WHERE enabled = 1 AND channel IS NOT NULL "
                        "AND COALESCE(recorder_id, '') <> 'standalone' ORDER BY recorder_id, channel").fetchall()


def _rows(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    return {str(r["camera_id"]): dict(r) for r in conn.execute("SELECT * FROM self_heal_cameras").fetchall()}


def _observations(cams: list[Any], now_ts: float, interval: int) -> dict[str, tuple[str, float | None]]:
    return {str(c["id"]): evidence(_rid(c), int(c["channel"]), now_ts, interval) for c in cams}


def _recorder_busy(conn: sqlite3.Connection, rid: str, expected: Any) -> bool:
    from . import bulk_reboot, nvr_system

    return (bulk_reboot.running_job_id(rid) is not None or expected.recorder(rid) is not None
            or nvr_system.hold_left(conn, "reboot", rid, "system", ("applied", "unknown"), nvr_system.REBOOT_HOLD_S) > 0)


def _clock_hold(conn: sqlite3.Connection, rid: str, state: str, in_mass: bool, expected: Any) -> str | None:
    """A hold that taints the evidence (CLOCK_HOLDS): when it ends, the offline clock starts again."""
    if state in ("recorder_offline", "no_reading"):
        return state
    if in_mass:
        return "mass_outage"
    if _recorder_busy(conn, rid, expected):
        return "recorder_busy"
    return None


def _plan(conn: sqlite3.Connection, settings: Settings, cfg: dict[str, Any], clk: Clk, out: dict[str, int], *, start: bool = False,
          seed: bool = False) -> list[Target]:
    """Evidence -> verdicts, holds and escalations (stored), and the cameras to restart now, newest drop first (claimed later, one by
    one, with everything checked again). `start`: the first plan of this process - every stored camera is held `no_reading` (its clock
    starts again on the next pass: MIN_READINGS fresh readings after the start). `seed`: the first plan after a start or after turning it
    on - a camera first seen now is `seeded` (left out of the correlation rule)."""
    from . import recorder_health, reboot_window

    now = clk.now
    now_ts = now.timestamp()
    interval = int(recorder_health.thresholds(conn)["interval_s"])
    cams = _cameras(conn)
    rows = _rows(conn)
    excluded = set(cfg["excluded"])
    present = {str(c["id"]) for c in cams}
    for cid in [c for c in rows if c not in present or c in excluded]:  # removed, disabled, moved off a recorder, opted out
        forget(conn, cid, "excluded" if cid in excluded else "removed")
        rows.pop(cid, None)
    stored = set(rows) if start else set()
    obs = _observations(cams, now_ts, interval)
    # 1. evidence: every new reading counted once, by its own time; a camera that answers ends its episode
    for c in cams:
        cid = str(c["id"])
        if cid in excluded:
            continue
        out["observed"] += 1
        state, at = obs[cid]
        row = rows.get(cid)
        if state == "online":
            if row is not None:
                _recovered(conn, row, c, clk, out)
                rows.pop(cid, None)
        elif state == "offline" and at is not None:
            rows[cid] = _count_reading(conn, c, row, at, interval, now, seed=seed)
    # 2. verdicts
    mass = mass_outage(cams, obs, rows, excluded)
    # the cameras of a mass hand-over counted back in: still one event? (when not, each is a single fault again and is judged alone)
    group_on = mass_outage(cams, obs, {k: ({**r, "state": "offline"} if _mass_row(r) else r) for k, r in rows.items()}, excluded) \
        if any(_mass_row(r) for r in rows.values()) else set()
    ended: set[str] = set()
    expected = reboot_window.expected(conn, now)
    zone = site_zone(conn)
    caps: dict[str, tuple[bool, bool, str]] = {}
    candidates: list[tuple[dict[str, Any], Any, str]] = []
    handover: dict[str, list[tuple[dict[str, Any], Any]]] = {}
    for c in cams:
        cid = str(c["id"])
        row = rows.get(cid)
        if row is None or cid in excluded:
            continue
        rid = _rid(c)
        state, at = obs[cid]
        if row["state"] == "escalated":
            if state == "offline" and at is not None:
                if _mass_row(row):
                    if cid not in group_on:  # the shared fault is over but this camera is still down: a single fault now
                        _resume(conn, row, at, clk, why="mass_ended")
                        ended.add(rid)
                elif not escalated_recently(conn, cid, clk):
                    _resume(conn, row, at, clk)  # its 24 hours ended and it is still offline: the normal path again (re-review M2)
            continue
        if cid in stored:
            _hold(conn, row, "no_reading", clk, out)  # the first plan after a process start: nothing stored is judged (re-review M3)
            continue
        held = _clock_hold(conn, rid, state, cid in mass, expected)
        if held:
            _hold(conn, row, held, clk, out)
            if held == "mass_outage" and _held_for(conn, row, "mass_outage", clk) >= MASS_HANDOVER_S:
                handover.setdefault(rid, []).append((row, c))
            continue
        if row.get("hold_reason") in CLOCK_HOLDS:
            _restart_clock(conn, row, at or now_ts, now)  # the hold ended: the offline clock starts again from this reading
            continue
        if state != "offline" or at is None:
            continue
        if row["state"] == "rebooting":
            if not _verify_due(conn, row, at, clk, cfg):
                continue
            row = _not_recovered(conn, row, clk, out)
        due, why = _due(row, cfg, at, now_ts)
        if not due:
            if why:
                _hold(conn, row, why, clk, out)
            continue
        if rid not in caps:
            caps[rid] = recorder_caps(settings, rid)
        supported, writes, _vendor = caps[rid]
        facts = _facts(conn, cfg, cid, rid, row, clk, supported=supported, writes=writes, mass=False, expected=expected, site_used=0, zone=zone)
        verdict, reason = decide(facts, cfg)
        if verdict == "hold":
            _hold(conn, row, reason or "", clk, out)
        elif verdict == "escalate":
            _escalate(conn, cfg, c, row, reason or "attempts", facts.attempts_24h, clk, out)
        else:
            candidates.append((row, c, rid))
    for rid in ended:
        _end_mass_notice(conn, rid, MASS_ENDED)
    for rid, group in handover.items():
        _mass_handover(conn, rid, group, clk, out)
    # 3. the site budget, newest drop first (a fresh drop is the one a restart can help; long-dead cameras wait behind it)
    candidates.sort(key=lambda x: (str(x[0]["dropped_at"]), str(x[0]["offline_since"])), reverse=True)
    site_used = count_attempts(conn, clk, HOUR_S)
    targets: list[Target] = []
    for row, c, rid in candidates:
        if site_used >= int(cfg["site_per_hour"]):
            _hold(conn, row, "site_cap", clk, out)
            continue
        site_used += 1  # reserved for this pass; the claim counts again from the database
        targets.append(Target(str(c["id"]), rid, int(c["channel"]), _camera_name(c), str(row["episode_id"])))
    return targets


def _count_reading(conn: sqlite3.Connection, cam: Any, row: dict[str, Any] | None, at: float, interval: int, now: dt.datetime, *,
                   seed: bool = False) -> dict[str, Any]:
    """A reading that showed the camera offline: a new episode (`seeded` in the first plan after a start or after turning it on), or one
    more distinct reading (the same reading is counted once). The offline clock starts again from this reading - whatever the camera went
    through before, attempts included (re-review M3) - after a gap in readings longer than GAP_S / two poller intervals (unobserved time
    never counts), and when a reading this engine did not see between two passes said the camera is connected (re-review L1)."""
    from . import recorder_health

    stamp, upd = _iso_ts(at), _iso(now)
    cid = str(cam["id"])
    if row is None:
        row = {"camera_id": cid, "recorder_id": _rid(cam), "state": "offline", "episode_id": new_id(), "dropped_at": stamp, "offline_since": stamp,
               "observed_at": stamp, "readings": 1, "attempts": 0, "last_attempt_at": None, "verify_after": None, "hold_reason": None,
               "escalated_at": None, "ticket_id": None, "seeded": 1 if seed else 0, "updated_at": upd}
        conn.execute("INSERT INTO self_heal_cameras(camera_id, recorder_id, state, episode_id, dropped_at, offline_since, observed_at, readings, attempts, "
                     "seeded, updated_at) VALUES (?,?,?,?,?,?,?,1,0,?,?)",
                     (cid, row["recorder_id"], "offline", row["episode_id"], stamp, stamp, stamp, row["seeded"], upd))
        return row
    last = _ts(row["observed_at"])
    if last is not None and math.floor(at) <= last:
        return row  # the poller has not read again: no new evidence
    seen_online = recorder_health.last_online(_rid(cam), int(cam["channel"]))
    gap = last is None or at - last > max(GAP_S, 2 * interval + 30)
    if gap or (seen_online is not None and last is not None and seen_online > last):
        keep = row["state"] == "escalated" or row.get("hold_reason") in CLOCK_HOLDS  # a hand-off keeps its mark; a clock hold ends on its own
        row.update(offline_since=stamp, readings=1, hold_reason=row.get("hold_reason") if keep else None)
    else:
        row["readings"] = int(row.get("readings") or 0) + 1
    row.update(observed_at=stamp, updated_at=upd)
    conn.execute("UPDATE self_heal_cameras SET offline_since = ?, observed_at = ?, readings = ?, hold_reason = ?, updated_at = ? WHERE camera_id = ?",
                 (row["offline_since"], stamp, row["readings"], row.get("hold_reason"), upd, cid))
    return row


def _restart_clock(conn: sqlite3.Connection, row: dict[str, Any], at: float, now: dt.datetime) -> None:
    stamp = _iso_ts(at)
    row.update(offline_since=stamp, observed_at=stamp, readings=1, hold_reason=None)
    conn.execute("UPDATE self_heal_cameras SET offline_since = ?, observed_at = ?, readings = 1, hold_reason = NULL, updated_at = ? WHERE camera_id = ?",
                 (stamp, stamp, _iso(now), row["camera_id"]))


def _due(row: dict[str, Any], cfg: dict[str, Any], at: float, now_ts: float) -> tuple[bool, str | None]:
    """(due, why not): MIN_READINGS distinct offline readings spanning `offline_min`, the newest at most EVIDENCE_AGE_S old.
    `few_readings` when the time has passed but the readings have not come (a long poller interval)."""
    since, last = _ts(row["offline_since"]), _ts(row["observed_at"])
    if since is None or last is None:
        return False, None
    span_ok = last - since >= int(cfg["offline_min"]) * 60
    if not span_ok:
        return False, None
    if int(row.get("readings") or 0) < MIN_READINGS:
        return False, "few_readings"
    return -FUTURE_SLACK_S <= now_ts - at <= EVIDENCE_AGE_S, None  # a reading "from the future" (the clock went back) is never fresh


def _verify_due(conn: sqlite3.Connection, row: dict[str, Any], at: float, clk: Clk, cfg: dict[str, Any]) -> bool:
    """The verdict on a restart: on a reading taken after `verify_after`, and `verify_min` passed on both clocks."""
    va = _ts(row["verify_after"])
    if va is not None and at < va:
        return False
    since = since_restart(conn, str(row["camera_id"]), clk)
    return since is None or since >= int(cfg["verify_min"]) * 60


def _facts(conn: sqlite3.Connection, cfg: dict[str, Any], cid: str, rid: str, row: dict[str, Any], clk: Clk, *, supported: bool,
           writes: bool, mass: bool, expected: Any, site_used: int, zone: Any) -> Facts:
    from . import reboot_window

    since = since_restart(conn, cid, clk)
    recent = (expected.camera(cid) is not None or _cooldown_left(conn, cid, clk.now) > 0
              or (since is not None and since < reboot_window.CAMERA_WINDOW_S))  # the monotonic guard: a clock jump never shortens it
    return Facts(supported=supported, writes_on=writes, mass_outage=mass, recorder_busy=_recorder_busy(conn, rid, expected), recently_rebooted=recent,
                 attempts_24h=count_attempts(conn, clk, DAY_S, cid), episode_attempts=int(row["attempts"] or 0),
                 quiet=in_quiet(cfg, clk.now.astimezone(zone).time()), in_use=_in_use(conn, cid), site_used_1h=site_used,
                 send_backoff=backoff(conn, rid, clk) is not None)


def _held_for(conn: sqlite3.Connection, row: dict[str, Any], reason: str, clk: Clk) -> float:
    """Seconds this camera has been held for `reason` without a break in this episode (both clocks; `_hold` writes a history line each
    time the reason changes, so the newest such line is where the current hold began)."""
    r = conn.execute("SELECT at, mono, boot FROM self_heal_events WHERE camera_id = ? AND episode_id = ? AND kind = 'held' AND reason = ? "
                     "ORDER BY rowid DESC LIMIT 1", (row["camera_id"], row["episode_id"], reason)).fetchone()
    return 0.0 if r is None else _elapsed(clk, r["at"], r["mono"], r["boot"])


def _resume(conn: sqlite3.Connection, row: dict[str, Any], at: float, clk: Clk, *, why: str = "day_over") -> None:
    """Back to the normal path, audited. `day_over` (re-review M2): the 24 hours after this camera's own hand-off ended (both clocks) and
    it is still offline - the restarts of the last 24 hours decide again; its notification and ticket stay as they are (a new hand-off
    folds into an open notification and is absorbed into an open ticket). `mass_ended` (M1): the camera was handed over in a mass
    outage that is over, and it is still down - a single fault now. Either way the offline clock starts again from this reading."""
    stamp = _iso_ts(at)
    row.update(state="offline", hold_reason=None, verify_after=None, offline_since=stamp, observed_at=stamp, readings=1)
    conn.execute("UPDATE self_heal_cameras SET state = 'offline', hold_reason = NULL, verify_after = NULL, offline_since = ?, observed_at = ?, readings = 1, "
                 "updated_at = ? WHERE camera_id = ?", (stamp, stamp, _iso(clk.now), row["camera_id"]))
    audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=row["camera_id"],
          details={"phase": "resumed", "why": why, "attempts": int(row["attempts"] or 0), "episode_id": row["episode_id"],
                   "recorder_id": row.get("recorder_id")})


def _mass_row(row: dict[str, Any]) -> bool:
    """A camera handed over in a mass outage (it waits for the shared fault to end)."""
    return row.get("state") == "escalated" and row.get("hold_reason") == "mass_outage"


def _end_mass_notice(conn: sqlite3.Connection, rid: str, why: tuple[str, str]) -> None:
    """The recorder's mass notification is resolved when no camera of it waits in a mass hand-over any more. Never raises."""
    from . import notify

    if conn.execute("SELECT 1 FROM self_heal_cameras WHERE recorder_id = ? AND state = 'escalated' AND hold_reason = 'mass_outage' LIMIT 1",
                    (rid,)).fetchone() is not None:
        return
    conn.execute("SAVEPOINT self_heal_mass_end")
    try:
        notify.emit_full(conn, notify.Signal(MASS_SOURCE, "system", rid, resolve=True, params={"resolution": why[0], "resolve_text": why[1]}))
    except Exception:  # noqa: BLE001 - the state change never depends on the notification centre
        conn.execute("ROLLBACK TO self_heal_mass_end")
        log.warning("self-heal: resolving the mass-outage notification of recorder %s failed", rid, exc_info=True)
    conn.execute("RELEASE self_heal_mass_end")


def _recorder_name(conn: sqlite3.Connection, rid: str) -> str:
    try:
        r = conn.execute("SELECT name FROM recorders WHERE id = ?", (rid,)).fetchone()
    except sqlite3.Error:
        r = None
    return str(r[0]) if r is not None and r[0] else rid


def _mass_handover(conn: sqlite3.Connection, rid: str, group: list[tuple[dict[str, Any], Any]], clk: Clk, out: dict[str, int]) -> None:
    """Re-review M1: a mass outage held MASS_HANDOVER_S ends here. Every camera of the group is handed over WITHOUT a restart and without
    a ticket (state `escalated`, hold `mass_outage`: it leaves every mass count, so a later single fault on the recorder is judged on
    its own) and the recorder gets ONE notification - an open one of the same recorder is folded into, never a second push. A history
    line and an audit row per camera. A camera waits here until it comes back or the shared fault is over (`mass_ended`: then, still
    down, it is a single fault again); the notification is resolved when no camera of the recorder waits here any more."""
    from . import notify

    stamp = _iso(clk.now)
    for row, _cam in group:
        conn.execute("UPDATE self_heal_cameras SET state = 'escalated', escalated_at = ?, hold_reason = 'mass_outage', verify_after = NULL, updated_at = ? "
                     "WHERE camera_id = ?", (stamp, stamp, row["camera_id"]))
        row.update(state="escalated", escalated_at=stamp, hold_reason="mass_outage", verify_after=None)
        _event(conn, clk=clk, row=row, kind="escalated", reason="mass_outage", attempt=int(row["attempts"] or 0), detail="mass")
        audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=row["camera_id"],
              details={"phase": "escalated", "reason": "mass_outage", "attempts": int(row["attempts"] or 0), "ticket": "mass", "group": len(group),
                       "episode_id": row["episode_id"], "recorder_id": rid})
        out["escalated"] += 1
    conn.execute("SAVEPOINT self_heal_mass")
    try:
        notify.emit_full(conn, notify.Signal(MASS_SOURCE, "system", rid, params={"name": _recorder_name(conn, rid)}, origin={"recorder_id": rid}))
    except Exception:  # noqa: BLE001 - the hand-over and its history stand
        conn.execute("ROLLBACK TO self_heal_mass")
        log.warning("self-heal: the mass-outage notification of recorder %s failed", rid, exc_info=True)
    conn.execute("RELEASE self_heal_mass")


def _hold(conn: sqlite3.Connection, row: dict[str, Any], reason: str, clk: Clk, out: dict[str, int]) -> None:
    """Waiting: the reason on the row, and a history line only when the reason changed."""
    if row.get("hold_reason") == reason:
        return
    row["hold_reason"] = reason
    conn.execute("UPDATE self_heal_cameras SET hold_reason = ?, updated_at = ? WHERE camera_id = ?", (reason, _iso(clk.now), row["camera_id"]))
    _event(conn, clk=clk, row=row, kind="held", reason=reason, attempt=int(row["attempts"] or 0))
    out["held"] += 1


def _not_recovered(conn: sqlite3.Connection, row: dict[str, Any], clk: Clk, out: dict[str, int]) -> dict[str, Any]:
    _event(conn, clk=clk, row=row, kind="not_recovered", attempt=int(row["attempts"] or 0))
    row.update(state="offline", verify_after=None, hold_reason=None)
    conn.execute("UPDATE self_heal_cameras SET state = 'offline', verify_after = NULL, hold_reason = NULL, updated_at = ? WHERE camera_id = ?",
                 (_iso(clk.now), row["camera_id"]))
    out["not_recovered"] += 1
    return row


def _recovered(conn: sqlite3.Connection, row: dict[str, Any], cam: Any, clk: Clk, out: dict[str, int]) -> None:
    """The camera answers again: the episode ends. A history line when the engine had done or decided something in it (a camera that
    dropped again inside the 24 hours after its escalation ends with no history line; its reopened notification is resolved)."""
    quiet = row.get("hold_reason") == "escalated_recently"
    if not quiet and (row["attempts"] or row["state"] == "escalated" or row.get("hold_reason")):
        _event(conn, clk=clk, row=row, kind="recovered", attempt=int(row["attempts"] or 0), ticket_id=row.get("ticket_id"))
        audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=row["camera_id"],
              details={"phase": "recovered", "attempts": int(row["attempts"] or 0), "after": row["state"], "episode_id": row["episode_id"],
                       "recorder_id": row.get("recorder_id")})
        out["recovered"] += 1
    if row["state"] == "escalated" and row.get("ticket_id"):
        _ticket_note(conn, row["ticket_id"], sysnote("ticket.self_heal_back", name=_camera_name(cam)), clk.now)
    forget(conn, row["camera_id"], "back")


def forget(conn: sqlite3.Connection, camera_id: str, why: str = "back") -> None:
    """Drop one camera's live state (`why`: back | off | excluded | removed); its open `camera.self_heal` notification is resolved with a
    resolution that says why (a camera of a mass hand-over: the recorder's `camera.self_heal_mass` one, when it was the last of them). Never raises for the notification: turning the feature off, or opting a camera out, always works. The
    history stays."""
    from . import notify

    row = conn.execute("SELECT state, hold_reason, recorder_id FROM self_heal_cameras WHERE camera_id = ?", (camera_id,)).fetchone()
    if row is None:
        return
    conn.execute("DELETE FROM self_heal_cameras WHERE camera_id = ?", (camera_id,))
    if row["state"] != "escalated":
        return
    code, text = FORGET_WHY.get(why, FORGET_WHY["back"])
    if row["hold_reason"] == "mass_outage":  # the recorder's one notification ends with the last camera of its mass hand-over
        _end_mass_notice(conn, str(row["recorder_id"] or PRIMARY), MASS_BACK if why == "back" else (code, text))
        return
    conn.execute("SAVEPOINT self_heal_resolve")
    try:
        notify.emit_full(conn, notify.Signal(SOURCE, "camera", camera_id, resolve=True, params={"resolution": code, "resolve_text": text}))
    except Exception:  # noqa: BLE001 - the switch and the opt-out never depend on the notification centre
        conn.execute("ROLLBACK TO self_heal_resolve")
        log.warning("self-heal: resolving the notification of %s failed", camera_id, exc_info=True)
    conn.execute("RELEASE self_heal_resolve")


def forget_all(conn: sqlite3.Connection, why: str = "off") -> None:
    for (cid,) in conn.execute("SELECT camera_id FROM self_heal_cameras").fetchall():
        forget(conn, str(cid), why)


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
    since = _since_text(conn, row["dropped_at"])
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


def _escalate(conn: sqlite3.Connection, cfg: dict[str, Any], cam: Any, row: dict[str, Any], reason: str, n: int, clk: Clk,
              out: dict[str, int]) -> None:
    """Give up on this episode: the ticket (when allowed), ONE notification, the history line and the audit row. At most once per camera
    in any 24 hours: a camera handed over inside that window is marked (a `repeat` history line and an audit row; no ticket) and its
    notification, resolved when it came back, is reopened quietly - one open notification, no new row, no push (re-review M2)."""
    from . import notify

    stamp = _iso(clk.now)
    if escalated_recently(conn, row["camera_id"], clk):
        conn.execute("UPDATE self_heal_cameras SET state = 'escalated', escalated_at = ?, hold_reason = 'escalated_recently', verify_after = NULL, "
                     "ticket_id = NULL, updated_at = ? WHERE camera_id = ?", (stamp, stamp, row["camera_id"]))
        row.update(state="escalated", escalated_at=stamp, hold_reason="escalated_recently", ticket_id=None)
        _event(conn, clk=clk, row=row, kind="escalated", reason=reason, attempt=int(row["attempts"] or 0), detail="repeat")
        reopened: str | None = None
        conn.execute("SAVEPOINT self_heal_reopen")
        try:
            reopened = notify.reopen_quietly(conn, notify.Signal(SOURCE, "camera", row["camera_id"]), resolutions=(FORGET_WHY["back"][0],),
                                             within_s=DAY_S + HOUR_S)
        except Exception:  # noqa: BLE001 - the mark and its history stand
            conn.execute("ROLLBACK TO self_heal_reopen")
            log.warning("self-heal: reopening the notification of %s failed", row["camera_id"], exc_info=True)
        conn.execute("RELEASE self_heal_reopen")
        audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=row["camera_id"],
              details={"phase": "repeat", "reason": reason, "attempts": int(row["attempts"] or 0), "attempts_24h": n,
                       "notification": "reopened" if reopened else "unchanged", "episode_id": row["episode_id"], "recorder_id": row.get("recorder_id")})
        return
    outcome, ticket_id, number = _open_ticket(conn, cfg, cam, row, reason, n)
    conn.execute("UPDATE self_heal_cameras SET state = 'escalated', escalated_at = ?, hold_reason = NULL, verify_after = NULL, ticket_id = ?, updated_at = ? "
                 "WHERE camera_id = ?", (stamp, ticket_id, stamp, row["camera_id"]))
    row.update(state="escalated", escalated_at=stamp, hold_reason=None, ticket_id=ticket_id)
    _event(conn, clk=clk, row=row, kind="escalated", reason=reason, attempt=int(row["attempts"] or 0), ticket_id=ticket_id, ticket_number=number, detail=outcome)
    conn.execute("SAVEPOINT self_heal_notify")
    try:
        notify.emit_full(conn, notify.Signal(SOURCE, "camera", row["camera_id"], params=signal_params(name=_camera_name(cam), detail=sysnote(ESCALATION_NOTES[reason], n=n)),
                                             origin={"camera_id": row["camera_id"]}))
    except Exception:  # noqa: BLE001 - the history and the ticket stand
        conn.execute("ROLLBACK TO self_heal_notify")
        log.warning("self-heal: the notification of %s failed", row["camera_id"], exc_info=True)
    conn.execute("RELEASE self_heal_notify")
    audit(conn, actor=None, action=AUDIT_ACTION, decision="allowed", resource_type="camera", resource_id=row["camera_id"],
          details={"phase": "escalated", "reason": reason, "attempts": int(row["attempts"] or 0), "attempts_24h": n, "ticket": outcome,
                   "ticket_id": ticket_id, "episode_id": row["episode_id"], "recorder_id": row.get("recorder_id")})
    out["escalated"] += 1


# ------------------------------------------------------------------------------------------------ one restart (claim, send, settle)

def _attempt(db: Database, settings: Settings, t: Target, out: dict[str, int]) -> None:
    from . import bulk_reboot, camera_reboot

    rs = settings_for(settings, t.recorder_id)
    with db.connection(label="self_heal.claim") as conn:
        claim = _claim(conn, settings, t, clock_now(), out)
    if claim is None:
        return
    try:
        ok, detail, status, transport = camera_reboot.send_detail(rs, claim["path"])
    except Exception:  # noqa: BLE001 - the request may have left: unknown, never "failed"
        log.exception("self-heal: send to %s failed", t.camera_id)
        ok, detail, status, transport = False, camera_reboot.UNKNOWN, 0, "error"
    result, reason = bulk_reboot.classify(ok, detail, status, transport)
    with db.connection(label="self_heal.settle") as conn:
        _settle(conn, t, claim, result, reason, ok, detail, status, transport, clock_now(), out)


def _claim(conn: sqlite3.Connection, settings: Settings, t: Target, clk: Clk, out: dict[str, int]) -> dict[str, Any] | None:
    """Right before the send, under this write transaction: the camera observed AGAIN (still offline, on a reading at most
    EVIDENCE_AGE_S old), the mass outage of its recorder and the site computed AGAIN from the current readings, every limit re-checked;
    then the change-log row `sending`, the history row and the first `nvr.write` audit row (committed before the request).
    None = not sent (a hold or an escalation was stored instead, or the evidence is gone)."""
    from . import camera_reboot, reboot_window, recorder_health
    from .nvr_write import _record

    cfg = read_settings(conn)
    if not cfg["enabled"] or t.camera_id in cfg["excluded"]:
        return None
    if _clock_moved(clk):
        return None  # the wall clock moved against the monotonic one since the plan: the next pass checks it (and is held)
    row = conn.execute("SELECT * FROM self_heal_cameras WHERE camera_id = ?", (t.camera_id,)).fetchone()
    if row is None or row["state"] != "offline" or row["episode_id"] != t.episode_id:
        return None
    row = dict(row)
    cam = conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled FROM cameras WHERE id = ?", (t.camera_id,)).fetchone()
    if cam is None or not cam["enabled"] or _rid(cam) != t.recorder_id or cam["channel"] is None or int(cam["channel"]) != t.channel:
        return None
    now_ts = clk.now.timestamp()
    interval = int(recorder_health.thresholds(conn)["interval_s"])
    cams = _cameras(conn)
    obs = _observations(cams, now_ts, interval)
    state, at = obs.get(t.camera_id, ("no_reading", None))
    expected = reboot_window.expected(conn, clk.now)
    mass = mass_outage(cams, obs, _rows(conn), set(cfg["excluded"]))
    held = _clock_hold(conn, t.recorder_id, state, t.camera_id in mass, expected)
    if held:
        _hold(conn, row, held, clk, out)
        return None
    if state != "offline" or at is None or not -FUTURE_SLACK_S <= now_ts - at <= EVIDENCE_AGE_S:
        return None  # it may be back, or the newest reading is too old (or "from the future") to act on: the next pass judges again
    supported, writes, _vendor = recorder_caps(settings, t.recorder_id)
    facts = _facts(conn, cfg, t.camera_id, t.recorder_id, row, clk, supported=supported, writes=writes, mass=False, expected=expected,
                   site_used=count_attempts(conn, clk, HOUR_S), zone=site_zone(conn))
    verdict, reason = decide(facts, cfg)
    if verdict == "hold":
        _hold(conn, row, reason or "", clk, out)
        return None
    if verdict == "escalate":
        _escalate(conn, cfg, cam, row, reason or "attempts", facts.attempts_24h, clk, out)
        return None
    path = camera_reboot.reboot_path(t.channel)
    rec = _record(conn, None, kind=camera_reboot.KIND, permission=camera_reboot.PERMISSION, target=f"camera-{t.channel}", path=path, before=None, after=None,
                  status="sending", note=sysnote("nvr.camera_restart", channel=t.channel), recorder_id=t.recorder_id, camera_id=t.camera_id)
    attempt = int(row["attempts"] or 0) + 1
    stamp = _iso(clk.now)
    verify_after = _iso(clk.now + dt.timedelta(minutes=int(cfg["verify_min"])))
    conn.execute("UPDATE self_heal_cameras SET state = 'rebooting', attempts = ?, last_attempt_at = ?, verify_after = ?, hold_reason = NULL, updated_at = ? "
                 "WHERE camera_id = ?", (attempt, stamp, verify_after, stamp, t.camera_id))
    row.update(attempts=attempt)
    eid = _event(conn, clk=clk, row=row, kind="reboot", result="sending", attempt=attempt, change_id=rec["id"])
    audit(conn, actor=None, action="nvr.write", decision="allowed", resource_type="camera", resource_id=t.camera_id,
          details={"kind": camera_reboot.KIND, "self_heal": True, "phase": "sending", "change_id": rec["id"], "path": path, "recorder_id": t.recorder_id,
                   "attempt": attempt, "enabled_by": cfg.get("enabled_by")})
    return {"change_id": rec["id"], "event_id": eid, "path": path, "attempt": attempt, "enabled_by": cfg.get("enabled_by")}


def _settle(conn: sqlite3.Connection, t: Target, claim: dict[str, Any], result: str, reason: str | None, ok: bool, detail: str, status: int,
            transport: str | None, clk: Clk, out: dict[str, int]) -> None:
    """The outcome on the change-log row, the history row and the second audit rows. Refused = escalate now (another restart cannot
    help); not sent = nothing left Arx, the attempt does not count, and the recorder is backed off (`backoff`)."""
    from . import bulk_reboot, camera_reboot

    conn.execute("UPDATE nvr_changes SET status = ?, error = ? WHERE id = ?", (bulk_reboot.CHANGE_STATUS[result], None if ok else detail, claim["change_id"]))
    conn.execute("UPDATE self_heal_events SET result = ?, reason = ? WHERE id = ?", (result, None if ok else reason, claim["event_id"]))
    details: dict[str, Any] = {"kind": camera_reboot.KIND, "self_heal": True, "phase": "settled", "change_id": claim["change_id"], "path": claim["path"],
                               "result": result, "status": status, "recorder_id": t.recorder_id, "attempt": claim["attempt"],
                               "enabled_by": claim.get("enabled_by")}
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
        conn.execute("UPDATE self_heal_cameras SET state = 'offline', attempts = ?, verify_after = NULL, hold_reason = 'send_backoff', updated_at = ? "
                     "WHERE camera_id = ?", (attempts, _iso(clk.now), t.camera_id))
        return
    out["reboots"] += 1
    if result == "refused":
        cam = conn.execute("SELECT id, recorder_id, channel, alias, name_source FROM cameras WHERE id = ?", (t.camera_id,)).fetchone()
        if cam is not None:
            _escalate(conn, read_settings(conn), cam, row, "refused", count_attempts(conn, clk, DAY_S, t.camera_id), clk, out)


ENGINE = PeriodicWorker(name="self-heal", env_flag="SW_SELF_HEAL", first_delay=FIRST_DELAY_S, tick=lambda db, s: tick(db, s),
                        interval=lambda db, s: TICK_S, default_interval=TICK_S, log=log, what="self-heal")


def _reset_all() -> None:
    _reset()
    ENGINE.shutdown(0.5)


register_reset(__name__, ("STATS", "_PRUNE", "_CLOCK", "_SEEN", "_BOOT", "ENGINE"), _reset_all)


# ------------------------------------------------------------------------------------------------ views

def summary(conn: sqlite3.Connection, clk: Clk | None = None) -> dict[str, int]:
    """Counts for the screen and the health line (no device I/O)."""
    clk = clk or clock_now()
    states = {s: 0 for s in STATES}
    for r in conn.execute("SELECT state, COUNT(*) AS n FROM self_heal_cameras GROUP BY state").fetchall():
        if r["state"] in states:
            states[r["state"]] = int(r["n"])
    since = _iso(clk.now - dt.timedelta(seconds=DAY_S))
    ev = {k: 0 for k in ("recovered", "escalated")}
    for r in conn.execute("SELECT kind, COUNT(*) AS n FROM self_heal_events WHERE at >= ? AND kind IN ('recovered', 'escalated') "
                          "AND COALESCE(detail, '') <> 'repeat' GROUP BY kind", (since,)).fetchall():
        ev[r["kind"]] = int(r["n"])
    return {"watching": states["offline"], "rebooting": states["rebooting"], "escalated": states["escalated"],
            "attempts_24h": count_attempts(conn, clk, DAY_S), "recovered_24h": ev["recovered"], "escalated_24h": ev["escalated"]}


def offline_now(conn: sqlite3.Connection, cfg: dict[str, Any] | None = None, now_ts: float | None = None) -> int:
    """Watched cameras the poller's fresh reading shows offline right now (the confirmation dialog says how many; cache only)."""
    from . import recorder_health

    cfg = cfg or read_settings(conn)
    now_ts = now_ts if now_ts is not None else utcnow().timestamp()
    interval = int(recorder_health.thresholds(conn)["interval_s"])
    excluded = set(cfg["excluded"])
    return sum(1 for c in _cameras(conn) if str(c["id"]) not in excluded and evidence(_rid(c), int(c["channel"]), now_ts, interval)[0] == "offline")


def readings_slow(conn: sqlite3.Connection, cfg: dict[str, Any] | None = None) -> tuple[bool, int, int]:
    """(slow, the poller interval in seconds, the shortest time to a restart in minutes): the poller's interval is so long that
    MIN_READINGS readings do not fit inside `offline_min`, so a restart waits for more readings."""
    from . import recorder_health

    cfg = cfg or read_settings(conn)
    interval = int(recorder_health.thresholds(conn)["interval_s"])
    need = max(int(cfg["offline_min"]) * 60, (MIN_READINGS - 1) * interval)
    return (MIN_READINGS - 1) * interval > int(cfg["offline_min"]) * 60, interval, math.ceil(need / 60)


def _recorders(conn: sqlite3.Connection, settings: Settings, cams: list[sqlite3.Row]) -> list[dict[str, Any]]:
    names: dict[str, str] = {}
    try:
        names = {str(r["id"]): str(r["name"] or r["id"]) for r in conn.execute("SELECT id, name FROM recorders WHERE removed_at IS NULL").fetchall()}
    except sqlite3.Error:
        pass
    out = []
    for rid in sorted({_rid(c) for c in cams}):
        supported, writes, vendor = recorder_caps(settings, rid)
        out.append({"id": rid, "name": names.get(rid, rid), "vendor": vendor, "supported": supported, "writes_enabled": writes})
    return out


def paused_recorders(conn: sqlite3.Connection, recorder_ids: list[str], clk: Clk | None = None) -> list[dict[str, Any]]:
    """Recorders paused after NOT_SENT_STREAK commands in a row that never left (for the health line)."""
    clk = clk or clock_now()
    out = []
    for rid in recorder_ids:
        b = backoff(conn, rid, clk)
        if b is not None and b["paused"]:
            out.append({"id": rid, "until": b["until"], "streak": b["streak"]})
    return out


def state_view(conn: sqlite3.Connection, settings: Settings, *, visible: Any, can_edit: bool, show_actor: bool, recorder_ok: Any = lambda _rid: True,
               closed: frozenset[str] = frozenset()) -> dict[str, Any]:
    """GET /self-heal: the settings, what each recorder allows, the cameras the reader may see with their live state, the counts. Who
    turned it on only for a caller with `system.configure` (`show_actor`). `recorder_ok` / `closed`: the recorders and the cameras his
    recorder choice leaves (PAGE-ACCESS-2770-SWEEP); an excluded camera he does not see stays excluded - the list is edited by adding and removing."""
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
        rec = by_rec.get(_rid(c), {})
        cameras.append({"id": cid, "name": _camera_name(c), "recorder_id": _rid(c), "excluded": cid in excluded,
                        "supported": bool(rec.get("supported")), "state": row["state"] if row else "none", "hold_reason": row["hold_reason"] if row else None})
    module_on = taccess.module_on(conn)
    departments = [{"id": d["id"], "name": d["name"]} for d in tstore.departments(conn, include_inactive=False)] if (module_on and can_edit) else []
    dept_ok = bool(cfg["ticket_department_id"]) and any(d["id"] == cfg["ticket_department_id"] for d in departments) if (module_on and can_edit) else None
    values = {k: cfg[k] for k in ("enabled", *NUMS, "quiet_enabled", "quiet_start", "quiet_end", "excluded", "ticket_department_id")}
    if not can_edit:
        values["excluded"] = [i for i in values["excluded"] if visible(i)]
    values["excluded"] = [i for i in values["excluded"] if i not in closed]
    clk = clock_now()
    return {"values": values, "ranges": ranges(), "enabled_by": cfg["enabled_by"] if show_actor else None,
            "enabled_at": cfg["enabled_at"], "can_edit": can_edit,
            "tickets": {"module_on": module_on, "departments": departments, "department_ok": dept_ok},
            "recorders": [r for r in recs if recorder_ok(r["id"])], "cameras": cameras, "summary": summary(conn, clk), "offline_now": offline_now(conn, cfg, clk.now.timestamp()),
            "engine": {"running": bool(ENGINE.thread and ENGINE.thread.is_alive()), "last_run_at": STATS["last_run_at"]},
            "limits": {"mass_min": MASS_MIN, "mass_share": MASS_SHARE, "keep_days": KEEP_DAYS, "gap_s": GAP_S, "min_readings": MIN_READINGS,
                       "correlation_min": CORRELATION_MIN, "correlation_s": CORRELATION_S, "mass_handover_min": MASS_HANDOVER_S // 60}}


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
    rid = _rid(cam)
    supported, writes, _vendor = recorder_caps(settings, rid)
    row = conn.execute("SELECT * FROM self_heal_cameras WHERE camera_id = ?", (cid,)).fetchone()
    return {"camera_id": cid, "enabled": cfg["enabled"], "excluded": cid in cfg["excluded"], "supported": supported, "writes_enabled": writes,
            "state": row["state"] if row else "none", "hold_reason": row["hold_reason"] if row else None,
            "offline_since": row["dropped_at"] if row else None, "attempts": int(row["attempts"]) if row else 0,
            "attempts_24h": count_attempts(conn, clock_now(), DAY_S, cid), "attempts_per_day": cfg["attempts_per_day"],
            "offline_min": cfg["offline_min"], "verify_after": row["verify_after"] if row else None, "escalated_at": row["escalated_at"] if row else None,
            "can_edit": can_edit}
