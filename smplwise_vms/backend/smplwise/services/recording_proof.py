"""Recording proof (RECORDING-PROOF-2640, docs/changes/RECORDING-PROOF-2640.md; owner ideas page 12.12, idea 1): every night, for every
camera, did yesterday record without gaps, and does the recorder keep the number of days promised to the customer.

WHAT IT CHECKS (one row per camera and local day, `recording_proof_days`)
- Gaps: the recordings of yesterday (a local day of the installation's zone - 23 or 25 hours on a DST day) from the recorder's own search
  (services/recordings.search_segments: Hikvision ISAPI search, Provision `SearchByTime`), every kind joined; a hole longer than `gap_min`
  minutes is a gap. A camera expected to record all the time (`continuous`) is judged on every hole; a camera that records on events
  (`events`) only on a day with no recording at all. The expectation is the per-camera / per-recorder choice of recorder health
  (Settings > Health, services/recorder_health.camera_continuous) when one was made, else automatic: a day whose answer holds continuous
  recording is a continuous camera's day.
- Days kept: how far back the recorder still holds recordings (Hikvision: the oldest recording of one search page of one result, the
  query the storage screen makes; Provision: the oldest date of `SearchRecordDate`) against the required target (`required_days`, per
  camera in `targets`). Below the target by more than RETENTION_SLACK_DAYS = below.
- Honesty rule (AGENTS: partial coverage is not empty coverage): an answer the recorder marked partial (page cap, a guessed repeated
  autumn hour), a refused or failed read, a vendor without a record search or a recorder that is not connected is `unknown` - never
  "no gaps" and never "kept".

THE LOAD RULE (read-only, spread, the recorder's own limits)
- Only reads: record search, day list, oldest recording. Nothing is written to a device.
- The poller (`POLLER`, one daemon thread) wakes every TICK_S seconds from the check hour on and checks ONE camera per pass, so a
  site of 60 cameras takes about 15 minutes and the recorder never sees two of our searches at once. The searches go through the
  existing locks (Hikvision: one search at a time per process, KNOWN_QUIRKS S2; Provision: one per device).
- A busy or unreachable recorder (`nvr_busy`, timeouts, no connection) is left alone for a while (RECORDER_HOLD_S, growing per
  attempt) and the camera is tried again, at most MAX_ATTEMPTS times in the night; then its row says `unknown` with the reason.

ALERT AND HEALTH
- Notifications (source `recording.proof`, services/notify_policy.py): one row per camera and kind. A gap is announced once per checked
  day (the key carries the day, so the next morning's gap is a new alert and yesterday's resolves); a camera below its target keeps
  one open row until it keeps enough days again. Recipients and channels are the source's notification policy (default: the
  administrators). An `unknown` result keeps the open rows as they are.
- Health: the summary has an orange `recording_proof` item (a warning, never the red banner) while a camera has a gap or is below
  its target; the administrator's report has a `recording_proof` check.

Switch, required days, gap threshold, check hour, excluded cameras and per-camera targets are settings (system.configure). Results carry
names, states and numbers only - never an address, a credential or a picture."""
from __future__ import annotations

import datetime as dt
import json
import logging
import re
import sqlite3
import threading
import time
from dataclasses import asdict, dataclass, field
from typing import Any

from ..config import Settings
from ..db import Database, get_setting, set_setting
from ..error_text import tpl
from ..errors import ApiError, field_error
from ..sysnote import note as sysnote
from ..test_reset import register_reset
from .poller import PeriodicWorker
from .timeutil import UTC, iso_utc, local_day_bounds, nvr_wall_to_utc, utc_to_nvr_wall, zone

log = logging.getLogger("smplwise.recording_proof")

SOURCE = "recording.proof"
SETTING_KEY = "recording_proof.settings"
LINK = "#/system/storage"

# key -> (default, minimum, maximum). Defaults: the ideas page of 12.12 (question 2, recommended: 14 days) and recorder health's own
# 30-minute "not recording" rule for the gap threshold. Every value is editable in Settings.
NUMBERS: dict[str, tuple[int, int, int]] = {
    "required_days": (14, 1, 365),   # the days the recorder must keep (the promise to the customer); per camera in `targets`
    "gap_min": (30, 1, 720),         # a hole in yesterday's recording longer than this many minutes is a gap
    "check_hour": (4, 0, 23),        # the local hour from which the night's check runs (the alert goes out the same morning)
}
# cert_auto (RECORDING-CERT-2650): the signed monthly certificate of the previous month is issued by itself on the 1st (the ideas page:
# "once a month a certificate goes out"; services/recording_certificate.py). It only reads the stored nightly rows.
BOOLS: dict[str, bool] = {"enabled": True, "cert_auto": True}
EXCLUDED_KEY = "excluded"   # camera ids never checked (a camera that is switched off on purpose, say)
TARGETS_KEY = "targets"     # camera id -> required days of that camera (overrides `required_days`)
SITE_NAME_KEY = "cert_site_name"  # RECORDING-CERT-2650: the site name printed on the certificate (empty = the map's site names)
SITE_NAME_MAX = 80
CAMERA_MAX = 2000
_CAMERA_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")

TICK_S = 15.0                 # the poller wakes this often; one camera per pass
FIRST_DELAY_S = 45.0
MAX_ATTEMPTS = 3              # a camera whose recorder was busy / unreachable is tried this many times in the night
RECORDER_HOLD_S = 120.0       # after a busy / unreachable answer the recorder is left alone this long (times the attempt)
RETRYABLE = frozenset({"nvr_busy", "source_timeout", "deadline_exceeded", "source_unavailable", "source_error"})
RETENTION_SLACK_DAYS = 0.25   # a recorder that deletes whole files keeps a few hours less than its setting: not "below"
LOOKBACK_MIN_DAYS = 120       # the oldest-recording search looks this far back (or the target plus a month, if longer)
LOOKBACK_MAX_DAYS = 400
KEEP_DAYS = 400               # rows older than this are pruned (the certificate reads whole months)
GAPS_KEEP = 48
CHECK_NOW_MIN_S = 600         # "check again now" at most this often
STALE_DAYS = 2                # a camera's newest row older than this many days is not judged (the alert stays as it is)
SUPPORTED_VENDORS = ("hikvision", "provision_isr")


def _now() -> dt.datetime:
    """The notification core's clock (tests move it), so the check, the alert and the screen agree on "now"."""
    from . import notify

    return notify.now_utc()


# ---------------------------------------------------------------- settings

def defaults() -> dict[str, Any]:
    out: dict[str, Any] = {k: v[0] for k, v in NUMBERS.items()}
    out.update(BOOLS)
    out[EXCLUDED_KEY] = []
    out[TARGETS_KEY] = {}
    out[SITE_NAME_KEY] = ""
    return out


def _num_ok(key: str, v: Any) -> bool:
    lo, hi = NUMBERS[key][1], NUMBERS[key][2]
    return isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi


def _ids_ok(v: Any) -> bool:
    return isinstance(v, list) and len(v) <= CAMERA_MAX and all(isinstance(x, str) and _CAMERA_ID.fullmatch(x) for x in v)


def _targets_ok(v: Any) -> bool:
    lo, hi = NUMBERS["required_days"][1], NUMBERS["required_days"][2]
    return (isinstance(v, dict) and len(v) <= CAMERA_MAX
            and all(isinstance(k, str) and _CAMERA_ID.fullmatch(k) and isinstance(d, int) and not isinstance(d, bool) and lo <= d <= hi for k, d in v.items()))


def _site_name_ok(v: Any) -> bool:
    return isinstance(v, str) and len(v.strip()) <= SITE_NAME_MAX and not any(ord(ch) < 32 or 0x7f <= ord(ch) < 0xa0 for ch in v)


def load(conn: sqlite3.Connection) -> dict[str, Any]:
    """The effective settings: the stored values over the defaults (a corrupt or out-of-range value reads as its default)."""
    out = defaults()
    try:
        stored = json.loads(get_setting(conn, SETTING_KEY) or "{}")
    except (ValueError, sqlite3.Error):
        stored = {}
    if not isinstance(stored, dict):
        return out
    for k in NUMBERS:
        if _num_ok(k, stored.get(k)):
            out[k] = stored[k]
    for k in BOOLS:
        if isinstance(stored.get(k), bool):
            out[k] = stored[k]
    if _ids_ok(stored.get(EXCLUDED_KEY)):
        out[EXCLUDED_KEY] = sorted(set(stored[EXCLUDED_KEY]))
    if _targets_ok(stored.get(TARGETS_KEY)):
        out[TARGETS_KEY] = dict(sorted(stored[TARGETS_KEY].items()))
    if _site_name_ok(stored.get(SITE_NAME_KEY)):
        out[SITE_NAME_KEY] = stored[SITE_NAME_KEY].strip()
    return out


def validate(body: Any) -> dict[str, Any]:
    """A PUT body -> the values to store (unknown keys refused). ApiError 422 `validation` with the field."""
    if not isinstance(body, dict):
        raise ApiError(422, "validation", "ערכים לא תקינים.")
    out: dict[str, Any] = {}
    for k, v in body.items():
        if k in BOOLS:
            if not isinstance(v, bool):
                raise field_error("ערך לא תקין.", [k], legacy={"field": k})
            out[k] = v
        elif k in NUMBERS:
            if not _num_ok(k, v):
                lo, hi = NUMBERS[k][1], NUMBERS[k][2]
                raise field_error(tpl("הערך מחוץ לטווח ({lo} עד {hi}).", lo=lo, hi=hi), [k], legacy={"field": k}, extra={"min": lo, "max": hi})
            out[k] = v
        elif k == EXCLUDED_KEY:
            if not _ids_ok(v):
                raise field_error("רשימת מצלמות לא תקינה.", [k], legacy={"field": k})
            out[k] = sorted(set(v))
        elif k == TARGETS_KEY:
            if not _targets_ok(v):
                raise field_error("יעד לא תקין.", [k], legacy={"field": k})
            out[k] = dict(sorted(v.items()))
        elif k == SITE_NAME_KEY:
            if not _site_name_ok(v):
                raise field_error(tpl("עד {limit} תווים.", limit=SITE_NAME_MAX), [k], legacy={"field": k}, extra={"max": SITE_NAME_MAX})
            out[k] = v.strip()
        else:
            raise field_error("שדה לא מוכר.", [k], legacy={"field": k})
    return out


def save(conn: sqlite3.Connection, changes: dict[str, Any]) -> dict[str, Any]:
    current = load(conn)
    current.update(changes)
    set_setting(conn, SETTING_KEY, json.dumps(current, sort_keys=True))
    return current


def ranges() -> dict[str, dict[str, int]]:
    return {k: {"default": d, "min": lo, "max": hi} for k, (d, lo, hi) in NUMBERS.items()}


def target_of(th: dict[str, Any], camera_id: str) -> int:
    return int((th.get(TARGETS_KEY) or {}).get(camera_id) or th["required_days"])


# ---------------------------------------------------------------- the judgement (pure)

def _ts(iso: str) -> float:
    return dt.datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp()


def coverage_gaps(spans: list[tuple[float, float]], lo: float, hi: float) -> tuple[int, list[tuple[float, float]]]:
    """(recorded seconds, every hole) of [lo, hi) given recorded spans (unix seconds, any order, may overlap; every kind joined)."""
    recorded = 0.0
    holes: list[tuple[float, float]] = []
    cursor = lo
    for s, e in sorted((max(lo, s), min(hi, e)) for s, e in spans):
        if e <= s:
            continue
        if s > cursor:
            holes.append((cursor, s))
        if e > cursor:
            recorded += e - max(s, cursor)
            cursor = e
    if cursor < hi:
        holes.append((cursor, hi))
    return int(round(recorded)), holes


@dataclass
class DayResult:
    camera_id: str
    day: str                      # local YYYY-MM-DD
    recorder_id: str = ""
    expect: str = "events"        # continuous | events
    gap_state: str = "unknown"    # ok | gap | unknown
    retention_state: str = "unknown"  # ok | below | unknown
    coverage: str = "unknown"     # complete | partial | unknown
    day_s: int = 0
    recorded_s: int | None = None
    gap_s: int | None = None
    longest_gap_s: int | None = None
    gaps: list[list[str]] = field(default_factory=list)
    days_kept: float | None = None
    days_source: str = ""         # oldest_recording | record_dates | ""
    oldest_at: str | None = None
    target_days: int = 14
    gap_min: int = 30
    error: str | None = None
    attempts: int = 1
    checked_at: str = ""


def judge_gaps(res: DayResult, segments: list[Any], coverage: str, lo: dt.datetime, hi: dt.datetime, gap_min: int, expect: str) -> DayResult:
    """Fill the gap part of `res` from the day's segments (recordings.Segment) and the answer's coverage."""
    a, b = lo.timestamp(), hi.timestamp()
    recorded, holes = coverage_gaps([(_ts(s.start_at), _ts(s.end_at)) for s in segments], a, b)
    res.coverage = coverage
    res.day_s = int(round(b - a))
    res.recorded_s = recorded
    res.expect = expect
    long_holes = [h for h in holes if h[1] - h[0] > gap_min * 60]
    if coverage != "complete":
        res.gap_state = "unknown"  # a partial answer proves neither a gap nor its absence
        res.gap_s = res.longest_gap_s = None
        return res
    if expect == "continuous":
        res.gaps = [[iso_utc(dt.datetime.fromtimestamp(s, UTC)), iso_utc(dt.datetime.fromtimestamp(e, UTC))] for s, e in long_holes[:GAPS_KEEP]]
        res.gap_s = int(round(sum(e - s for s, e in long_holes)))
        res.longest_gap_s = int(round(max((e - s for s, e in long_holes), default=0)))
        res.gap_state = "gap" if long_holes else "ok"
    else:
        nothing = recorded == 0
        res.gaps = [[iso_utc(lo), iso_utc(hi)]] if nothing else []
        res.gap_s = res.day_s if nothing else 0
        res.longest_gap_s = res.gap_s
        res.gap_state = "gap" if nothing else "ok"
    return res


def judge_retention(res: DayResult, days_kept: float | None, target: int) -> DayResult:
    res.target_days = target
    res.days_kept = None if days_kept is None else round(days_kept, 1)
    if days_kept is None:
        res.retention_state = "unknown"
    else:
        res.retention_state = "below" if days_kept < target - RETENTION_SLACK_DAYS else "ok"
    return res


def state_of(row: dict[str, Any] | None) -> str:
    """One word for a camera's newest result: warn (a gap or below the target), ok, unknown."""
    if row is None:
        return "unknown"
    if row["gap_state"] == "gap" or row["retention_state"] == "below":
        return "warn"
    if row["gap_state"] == "ok" and row["retention_state"] == "ok":
        return "ok"
    return "unknown"


# ---------------------------------------------------------------- the device reads (one camera)

class Retry(Exception):
    """A read the recorder could not answer now (busy, timeout, no connection): try the camera again later."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _expectation(rh: dict[str, Any], cam: Any, segments: list[Any]) -> str:
    from . import recorder_health

    mode = (rh.get(recorder_health.CAMERA_KEY) or {}).get(str(cam["id"]))
    if mode in recorder_health.CAMERA_MODES:
        return "continuous" if mode == "continuous" else "events"
    if recorder_health.continuous(rh, str(cam["recorder_id"])):
        return "continuous"
    return "continuous" if any(getattr(s, "kind", "") == "continuous" for s in segments) else "events"


def _days_kept(settings: Settings, cam: Any, tz_name: str, now: dt.datetime, target: int, had_recordings: bool) -> tuple[float | None, str, str | None]:
    """(days kept, source, oldest instant ISO) - read-only. None = unknown (a contradiction counts as unknown, never as a number)."""
    from . import nvr, recordings
    from ..recorder_scope import camera_settings
    from .recorders import vendor_io

    rs = camera_settings(settings, cam)
    tz = zone(tz_name)
    if vendor_io.handles(rs):
        dates = vendor_io.record_days(rs, cam["recorder_id"], cam["channel"], tz_name)
        today = now.astimezone(tz).date()
        past = [d for d in dates if d <= today]
        if not past:
            return (None, "record_dates", None) if had_recordings else (0.0, "record_dates", None)
        first = min(past)
        return float((today - first).days), "record_dates", first.isoformat()
    track = cam["main_track"]
    if not track:
        raise ApiError(409, "no_track", "למצלמה אין track הקלטה ידוע; הרץ סנכרון מצלמות.", details={"camera": cam["id"]})
    lookback = min(LOOKBACK_MAX_DAYS, max(LOOKBACK_MIN_DAYS, target + 30))
    start_wall = utc_to_nvr_wall(now - dt.timedelta(days=lookback), tz)
    end_wall = utc_to_nvr_wall(now, tz)
    with recordings._search_lock:  # KNOWN_QUIRKS S2: one search at a time (the storage screen's oldest-recording query)
        raw = nvr.oldest_recording(rs, int(track), start_wall, end_wall)
    if not raw:
        return (None, "oldest_recording", None) if had_recordings else (0.0, "oldest_recording", None)
    oldest = nvr_wall_to_utc(raw, tz)
    return max(0.0, (now - oldest).total_seconds() / 86400), "oldest_recording", iso_utc(oldest)


def check_camera(settings: Settings, cam: Any, day: dt.date, tz_name: str, th: dict[str, Any], rh: dict[str, Any], now: dt.datetime) -> DayResult:
    """One camera, one local day: the record search of the day, then how far back the recorder keeps recordings. Raises Retry for an
    answer worth trying again later; any other refusal is a result with `error` and the part it hides `unknown`."""
    from . import recordings
    from ..recorder_scope import camera_settings, is_disabled, ready

    cid = str(cam["id"])
    target = target_of(th, cid)
    res = DayResult(camera_id=cid, day=day.isoformat(), recorder_id=str(cam["recorder_id"] or ""), target_days=target, gap_min=th["gap_min"],
                    checked_at=iso_utc(now))
    lo, hi = local_day_bounds(day, zone(tz_name))
    res.day_s = int(round((hi - lo).total_seconds()))
    rs = camera_settings(settings, cam)
    if (rs.nvr_vendor or "hikvision") not in SUPPORTED_VENDORS:
        res.error = "vendor_not_supported"
        return res
    if is_disabled(res.recorder_id or None) or not ready(rs):
        res.error = "recorder_unavailable"
        return res
    try:
        found = recordings.search_segments(settings, None, cam, lo, hi, tz_name)
    except ApiError as exc:
        if exc.code in RETRYABLE:
            raise Retry(exc.code) from None
        res.error = exc.code
        return res
    expect = _expectation(rh, cam, found.segments)
    judge_gaps(res, found.segments, found.coverage, lo, hi, th["gap_min"], expect)
    try:
        kept, source, oldest = _days_kept(settings, cam, tz_name, now, target, bool(res.recorded_s))
    except ApiError as exc:
        if exc.code in RETRYABLE:
            raise Retry(exc.code) from None
        res.error = exc.code
        return judge_retention(res, None, target)
    res.days_source, res.oldest_at = source, oldest
    return judge_retention(res, kept, target)


# ---------------------------------------------------------------- results (recording_proof_days)

_COLS = ("camera_id", "day", "recorder_id", "expect", "gap_state", "retention_state", "coverage", "day_s", "recorded_s", "gap_s", "longest_gap_s",
         "gaps_json", "days_kept", "days_source", "oldest_at", "target_days", "gap_min", "error", "attempts", "checked_at")


def store_result(conn: sqlite3.Connection, res: DayResult) -> None:
    d = asdict(res)
    d["gaps_json"] = json.dumps(d.pop("gaps"))
    marks = ",".join("?" * len(_COLS))
    updates = ", ".join(f"{c} = excluded.{c}" for c in _COLS[2:])
    conn.execute(f"INSERT INTO recording_proof_days({', '.join(_COLS)}) VALUES ({marks}) ON CONFLICT(camera_id, day) DO UPDATE SET {updates}",
                 tuple(d[c] for c in _COLS))


def _row(r: sqlite3.Row) -> dict[str, Any]:
    d = dict(r)
    try:
        gaps = json.loads(d.pop("gaps_json") or "[]")
    except ValueError:
        gaps = []
    d["gaps"] = gaps if isinstance(gaps, list) else []
    return d


def newest_rows(conn: sqlite3.Connection, since_day: str) -> dict[str, dict[str, Any]]:
    """camera id -> its newest row on or after `since_day`."""
    rows = conn.execute("""SELECT d.* FROM recording_proof_days d
                           JOIN (SELECT camera_id, MAX(day) AS day FROM recording_proof_days WHERE day >= ? GROUP BY camera_id) m
                             ON m.camera_id = d.camera_id AND m.day = d.day""", (since_day,)).fetchall()
    return {str(r["camera_id"]): _row(r) for r in rows}


def day_rows(conn: sqlite3.Connection, day: str) -> dict[str, dict[str, Any]]:
    return {str(r["camera_id"]): _row(r) for r in conn.execute("SELECT * FROM recording_proof_days WHERE day = ?", (day,)).fetchall()}


def prune(conn: sqlite3.Connection, today: dt.date) -> int:
    cut = (today - dt.timedelta(days=KEEP_DAYS)).isoformat()
    return conn.execute("DELETE FROM recording_proof_days WHERE day < ?", (cut,)).rowcount


# ---------------------------------------------------------------- the cameras

def _cameras(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """The enabled cameras of a recorder (not standalone, not on a removed or disabled recorder), in recorder and channel order."""
    from ..recorder_scope import is_disabled

    try:
        gone = {r[0] for r in conn.execute("SELECT id FROM recorders WHERE removed_at IS NOT NULL").fetchall()}
    except sqlite3.OperationalError:
        gone = set()
    rows = conn.execute("SELECT id, recorder_id, channel, main_track, alias, name_source FROM cameras WHERE enabled = 1 AND recorder_id <> 'standalone' "
                        "ORDER BY recorder_id, channel LIMIT ?", (CAMERA_MAX,)).fetchall()
    return [dict(r) for r in rows if r["recorder_id"] not in gone and not is_disabled(r["recorder_id"])]


def _name(row: Any) -> str:
    return str(row["alias"] or row["name_source"] or f"#{row['channel']}")


def camera_choices(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    return [{"id": str(r["id"]), "name": _name(r), "recorder_id": str(r["recorder_id"])} for r in _cameras(conn)]


# ---------------------------------------------------------------- the night's sweep

@dataclass
class _Try:
    attempts: int = 0
    not_before: float = 0.0
    code: str = ""


_TRIES: dict[tuple[str, str], _Try] = {}           # (camera id, day) -> retry state of the night
_RECORDER_HOLD: dict[str, float] = {}              # recorder id -> not before (unix seconds)
_FORCE: dict[str, Any] = {"day": None, "since": None, "asked": 0.0}  # "check again now": rows of `day` checked before `since` are redone
_PASS: dict[str, Any] = {"at": None, "day": None}
_LOCK = threading.Lock()


def reset() -> None:
    """Tests: forget every retry, hold, forced re-check and pass."""
    with _LOCK:
        _TRIES.clear()
        _RECORDER_HOLD.clear()
        _FORCE.update({"day": None, "since": None, "asked": 0.0})
        _PASS.update({"at": None, "day": None})


def check_day(now: dt.datetime, tz_name: str, check_hour: int, forced: bool = False) -> dt.date | None:
    """The local day the sweep checks now: yesterday, once the local hour reached the check hour (or at once when forced)."""
    local = now.astimezone(zone(tz_name))
    if local.hour < check_hour and not forced:
        return None
    return local.date() - dt.timedelta(days=1)


def _site_zone(conn: sqlite3.Connection) -> str:
    from .timeutil import site_zone_name

    return site_zone_name(conn)


def pending(conn: sqlite3.Connection, th: dict[str, Any], day: dt.date, now_ts: float) -> list[dict[str, Any]]:
    """The cameras still to check for `day`, in order: no row yet (or a row older than a forced re-check), not excluded, not waiting
    for a retry, their recorder not on hold."""
    excluded = set(th[EXCLUDED_KEY])
    done = day_rows(conn, day.isoformat())
    since = _FORCE["since"] if _FORCE["day"] == day.isoformat() else None
    out = []
    with _LOCK:
        for cam in _cameras(conn):
            cid = str(cam["id"])
            if cid in excluded:
                continue
            row = done.get(cid)
            if row is not None and not (since and row["checked_at"] < since):
                continue
            t = _TRIES.get((cid, day.isoformat()))
            if t is not None and (t.attempts >= MAX_ATTEMPTS or t.not_before > now_ts):
                continue
            if _RECORDER_HOLD.get(str(cam["recorder_id"]), 0.0) > now_ts:
                continue
            out.append(cam)
    return out


def _final_unknown(cam: dict[str, Any], day: dt.date, th: dict[str, Any], code: str, attempts: int, now: dt.datetime) -> DayResult:
    cid = str(cam["id"])
    return DayResult(camera_id=cid, day=day.isoformat(), recorder_id=str(cam["recorder_id"] or ""), target_days=target_of(th, cid), gap_min=th["gap_min"],
                     error=code, attempts=attempts, checked_at=iso_utc(now))


def poll_once(db: Database, settings: Settings, now: dt.datetime | None = None, *, limit: int = 1) -> int:
    """One pass: the settings and the next camera under a short read connection, the device reads with NO connection held, the result
    under a short write connection. Returns how many cameras were checked (0 while off, before the check hour, or when the night is done)."""
    now = now or _now()
    with db.connection(mode="read", label="recording_proof.targets") as conn:
        th = load(conn)
        if not th["enabled"]:
            return 0
        tz_name = _site_zone(conn)
        day = check_day(now, tz_name, th["check_hour"])
        yesterday = check_day(now, tz_name, 0, forced=True)
        if _FORCE["day"] is not None and yesterday is not None:
            if _FORCE["day"] != yesterday.isoformat():
                _FORCE.update({"day": None, "since": None})  # the forced day is over: back to the check hour
            else:
                day = yesterday  # "check again now": yesterday at once, whatever the hour
        if day is None:
            return 0
        from . import recorder_health

        rh = recorder_health.thresholds(conn)
        targets = pending(conn, th, day, now.timestamp())[:limit]
    _PASS.update({"at": iso_utc(now), "day": day.isoformat()})
    done = 0
    for cam in targets:
        key = (str(cam["id"]), day.isoformat())
        with _LOCK:
            t = _TRIES.setdefault(key, _Try())
            t.attempts += 1
            attempt = t.attempts
        try:
            res = check_camera(settings, cam, day, tz_name, th, rh, now)
        except Retry as r:
            with _LOCK:
                t.code = r.code
                t.not_before = now.timestamp() + RECORDER_HOLD_S * attempt
                _RECORDER_HOLD[str(cam["recorder_id"])] = t.not_before
            if attempt < MAX_ATTEMPTS:
                log.info("recording proof: camera %s busy (%s), attempt %d - later", cam["id"], r.code, attempt)
                continue
            res = _final_unknown(cam, day, th, r.code, attempt, now)
        except Exception:  # noqa: BLE001 - one camera never stops the night
            log.exception("recording proof: camera %s failed", cam["id"])
            res = _final_unknown(cam, day, th, "internal", attempt, now)
        res.attempts = attempt
        with db.connection(label="recording_proof.result") as conn:
            store_result(conn, res)
        done += 1
    if done:
        with db.connection(label="recording_proof.prune") as conn:
            prune(conn, now.astimezone(zone(tz_name)).date())
    return done


def check_now(db: Database, now: dt.datetime | None = None) -> bool:
    """The screen's "check again now": yesterday's rows are redone from the next pass on, whatever the hour (at most every
    CHECK_NOW_MIN_S). False when skipped."""
    now = now or _now()
    if _FORCE["asked"] and time.monotonic() - _FORCE["asked"] < CHECK_NOW_MIN_S:
        return False
    with db.connection(mode="read", label="recording_proof.check_now") as conn:
        tz_name = _site_zone(conn)
    day = check_day(now, tz_name, 0, forced=True)
    assert day is not None
    with _LOCK:
        for k in [k for k in _TRIES if k[1] == day.isoformat()]:
            _TRIES.pop(k, None)
        _RECORDER_HOLD.clear()
        _FORCE.update({"day": day.isoformat(), "since": iso_utc(now), "asked": time.monotonic()})
    return True


POLLER = PeriodicWorker(name="recording-proof", env_flag="SW_RECORDING_PROOF", first_delay=FIRST_DELAY_S,
                        tick=lambda db, settings: poll_once(db, settings), interval=lambda db, settings: TICK_S,
                        default_interval=TICK_S, log=log, what="recording proof")


# ---------------------------------------------------------------- the notification pass (inside notify_sources.tick)

def _hours(seconds: int | None) -> Any:
    s = int(seconds or 0)
    h, m = divmod(s // 60, 60)
    return sysnote("recproof.hm", h=h, m=m) if h else sysnote("recproof.m", m=max(m, 1))


def _dm(day: str) -> str:
    """A local date as the Israeli short form DD.MM (a value, the same in both languages)."""
    return f"{day[8:10]}.{day[5:7]}"


def _days(v: Any) -> str:
    return f"{float(v or 0):.1f}".removesuffix(".0")


def gap_note(row: dict[str, Any]) -> Any:
    if row["expect"] == "events" or (row["recorded_s"] == 0):
        return sysnote("recproof.nothing", day=_dm(row["day"]))
    return sysnote("recproof.gap", day=_dm(row["day"]), longest=_hours(row["longest_gap_s"]), n=len(row["gaps"]))


def retention_note(row: dict[str, Any]) -> Any:
    return sysnote("recproof.below", days=_days(row["days_kept"]), target=row["target_days"])


def current_rows(conn: sqlite3.Connection, now: dt.datetime, tz_name: str) -> dict[str, dict[str, Any]]:
    """camera id -> its newest row that may still be judged (at most STALE_DAYS old)."""
    today = now.astimezone(zone(tz_name)).date()
    return newest_rows(conn, (today - dt.timedelta(days=STALE_DAYS)).isoformat())


def tick(conn: sqlite3.Connection, now: dt.datetime) -> dict[str, int]:
    """Every camera's newest result -> `reconcile` of `recording.proof`. Off: nothing is due or active, so every open row resolves. A camera
    with no current result, or with an `unknown` part, keeps that part's open rows (not judged)."""
    from . import notify
    from .notify_policy import get_policy
    from .notify_sources import held, reconcile

    ts = now.timestamp()
    th = load(conn)
    due: dict[str, notify.Signal] = {}
    active: set[str] = set()
    if th["enabled"]:
        hold = int((get_policy(conn, SOURCE) or {}).get("after_s") or 0)
        rows = current_rows(conn, now, _site_zone(conn))
        excluded = set(th[EXCLUDED_KEY])
        keep: list[str] = []
        for cam in _cameras(conn):
            cid = str(cam["id"])
            if cid in excluded:
                continue
            row = rows.get(cid)
            if row is None:
                keep.append(f"{SOURCE}:{cid}:")
                continue
            base = {"origin": {"camera_id": cid, "day": row["day"]}, "link": LINK}
            gap_key = f"{SOURCE}:{cid}:gap:{row['day']}"
            if row["gap_state"] == "unknown":
                keep.append(f"{SOURCE}:{cid}:gap:")
            on = row["gap_state"] == "gap"
            if on:
                active.add(gap_key)
            if held(gap_key, on, hold, ts):
                due[gap_key] = notify.Signal(SOURCE, "camera", cid, dedupe_key=gap_key, params={"name": _name(cam), "detail": gap_note(row)}, **base)
            ret_key = f"{SOURCE}:{cid}:retention"
            if row["retention_state"] == "unknown":
                keep.append(ret_key)
            on = row["retention_state"] == "below"
            if on:
                active.add(ret_key)
            if held(ret_key, on, hold, ts):
                due[ret_key] = notify.Signal(SOURCE, "camera", cid, dedupe_key=ret_key, params={"name": _name(cam), "detail": retention_note(row)}, **base)
        if keep:
            for (k,) in conn.execute("SELECT dedupe_key FROM notifications WHERE source = ? AND state != 'resolved'", (SOURCE,)).fetchall():
                if any(k == p or k.startswith(p) for p in keep):
                    active.add(k)
    return reconcile(conn, SOURCE, due, active, now)


# ---------------------------------------------------------------- the screen and health

def summary_counts(conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, int] | None:
    """Cheap counts for the health summary and report (None while switched off): cameras with a gap, below the target, unknown, ok."""
    try:
        th = load(conn)
    except sqlite3.Error:
        return None
    if not th["enabled"]:
        return None
    now = now or _now()
    try:
        rows = current_rows(conn, now, _site_zone(conn))
    except sqlite3.Error:
        return None
    excluded = set(th[EXCLUDED_KEY])
    out = {"gap": 0, "below": 0, "warn": 0, "ok": 0, "unknown": 0, "cameras": 0}
    for cam in _cameras(conn):
        cid = str(cam["id"])
        if cid in excluded:
            continue
        out["cameras"] += 1
        row = rows.get(cid)
        st = state_of(row)
        out[st] += 1
        if row is not None:
            out["gap"] += row["gap_state"] == "gap"
            out["below"] += row["retention_state"] == "below"
    return out


def _next_check(now: dt.datetime, tz_name: str, check_hour: int) -> str:
    tz = zone(tz_name)
    local = now.astimezone(tz)
    day = local.date() if local.hour < check_hour else local.date() + dt.timedelta(days=1)
    at = dt.datetime.combine(day, dt.time(check_hour, 0), tzinfo=tz)
    return iso_utc(at.astimezone(UTC))


def view(conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, Any]:
    """GET /recording-proof: the settings that shape the check, the night's progress and per camera its newest result (names, states,
    numbers; the screen puts them in words)."""
    now = now or _now()
    th = load(conn)
    tz_name = _site_zone(conn)
    rows = current_rows(conn, now, tz_name)
    excluded = set(th[EXCLUDED_KEY])
    # the night the screen reports: yesterday once the check hour came, else the night before (still the newest finished one)
    day = check_day(now, tz_name, th["check_hour"]) or (now.astimezone(zone(tz_name)).date() - dt.timedelta(days=2))
    cams: list[dict[str, Any]] = []
    counts = {"ok": 0, "warn": 0, "unknown": 0, "excluded": 0, "off": 0, "gap": 0, "below": 0}
    checked_today = 0
    for cam in _cameras(conn):
        cid = str(cam["id"])
        row = rows.get(cid) if th["enabled"] else None
        if not th["enabled"]:
            state = "off"
        elif cid in excluded:
            state = "excluded"
        else:
            state = state_of(row)
        counts[state] += 1
        if row is not None and state not in ("off", "excluded"):
            counts["gap"] += row["gap_state"] == "gap"
            counts["below"] += row["retention_state"] == "below"
            checked_today += row["day"] == day.isoformat()
        entry: dict[str, Any] = {"id": cid, "name": _name(cam), "recorder_id": str(cam["recorder_id"]), "state": state, "target_days": target_of(th, cid)}
        keys = ("day", "expect", "gap_state", "retention_state", "coverage", "day_s", "recorded_s", "gap_s", "longest_gap_s", "gaps", "days_kept",
                "days_source", "oldest_at", "error", "checked_at")
        entry.update({k: (row[k] if row is not None and state not in ("off", "excluded") else None) for k in keys})
        if entry["gaps"] is None:
            entry["gaps"] = []
        cams.append(entry)
    total = counts["ok"] + counts["warn"] + counts["unknown"]
    return {"enabled": th["enabled"], "required_days": th["required_days"], "gap_min": th["gap_min"], "check_hour": th["check_hour"],
            "timezone": tz_name, "day": day.isoformat(), "next_check_at": _next_check(now, tz_name, th["check_hour"]),
            "progress": {"checked": checked_today, "total": total}, "last_pass_at": _PASS["at"], "counts": counts, "cameras": cams}


# ---------------------------------------------------------------- the month (the certificate and the building report)

class MonthError(ValueError):
    pass


def month_span(month: str) -> tuple[dt.date, dt.date]:
    """(first day, first day of the next month) of `YYYY-MM`; MonthError when it is not one."""
    m = re.fullmatch(r"(\d{4})-(0[1-9]|1[0-2])", month or "")
    if not m:
        raise MonthError(month)
    y, mo = int(m.group(1)), int(m.group(2))
    if not 2000 <= y <= 2100:
        raise MonthError(month)
    first = dt.date(y, mo, 1)
    return first, dt.date(y + (mo == 12), mo % 12 + 1, 1)


def previous_month(now: dt.datetime, tz_name: str) -> str:
    first = now.astimezone(zone(tz_name)).date().replace(day=1)
    p = first - dt.timedelta(days=1)
    return f"{p.year:04d}-{p.month:02d}"


def month_summary(conn: sqlite3.Connection, month: str | None, now: dt.datetime | None = None) -> dict[str, Any]:
    """The month's evidence per camera from the stored nightly rows: days checked, days without a gap, gaps and their length, recorded
    hours, and the days kept against the target (the lowest of the month and the last night's). Finished days only (up to yesterday).
    A camera checked on fewer days than the month has is not "clean": the certificate says how many nights were checked."""
    now = now or _now()
    tz_name = _site_zone(conn)
    month = month or previous_month(now, tz_name)
    first, nxt = month_span(month)
    yesterday = now.astimezone(zone(tz_name)).date() - dt.timedelta(days=1)
    last = min(nxt - dt.timedelta(days=1), yesterday)
    th = load(conn)
    names = {str(r["id"]): _name(r) for r in conn.execute("SELECT id, alias, name_source, channel FROM cameras").fetchall()}
    by: dict[str, list[dict[str, Any]]] = {}
    if last >= first:
        for r in conn.execute("SELECT * FROM recording_proof_days WHERE day >= ? AND day <= ? ORDER BY camera_id, day", (first.isoformat(), last.isoformat())).fetchall():
            by.setdefault(str(r["camera_id"]), []).append(_row(r))
    excluded = set(th[EXCLUDED_KEY])
    for cam in _cameras(conn):
        if str(cam["id"]) not in excluded:
            by.setdefault(str(cam["id"]), [])
    days = max(0, (last - first).days + 1)
    cams = []
    for cid, rows in by.items():
        kept = [r["days_kept"] for r in rows if r["days_kept"] is not None]
        cams.append({
            "id": cid, "name": names.get(cid, cid), "days_checked": len(rows),
            "days_ok": sum(r["gap_state"] == "ok" for r in rows), "days_gap": sum(r["gap_state"] == "gap" for r in rows),
            "days_unknown": sum(r["gap_state"] == "unknown" for r in rows),
            "recorded_s": int(sum(r["recorded_s"] or 0 for r in rows)), "gap_s": int(sum(r["gap_s"] or 0 for r in rows)),
            "gaps": sum(len(r["gaps"]) for r in rows if r["gap_state"] == "gap"),
            "longest_gap_s": int(max((r["longest_gap_s"] or 0 for r in rows), default=0)),
            "days_kept_min": min(kept) if kept else None, "days_kept_last": rows[-1]["days_kept"] if rows else None,
            "target_days": int(rows[-1]["target_days"]) if rows else target_of(th, cid),
            "below_days": sum(r["retention_state"] == "below" for r in rows),
        })
    cams.sort(key=lambda c: (c["name"], c["id"]))
    gaps = sum(c["gaps"] for c in cams)
    below = sum(1 for c in cams if c["below_days"])
    unknown_days = sum(c["days_unknown"] + max(0, days - c["days_checked"]) for c in cams)
    totals = {"cameras": len(cams), "days": days, "gaps": gaps, "gap_s": sum(c["gap_s"] for c in cams), "below": below, "unknown_days": unknown_days,
              "clean": bool(cams) and days > 0 and gaps == 0 and below == 0 and unknown_days == 0}
    return {"month": month, "timezone": tz_name, "first_day": first.isoformat(), "last_day": last.isoformat(), "required_days": th["required_days"],
            "gap_min": th["gap_min"], "cameras": cams, "totals": totals}


register_reset(__name__, ("_TRIES", "_RECORDER_HOLD", "_FORCE", "_PASS"), reset)  # tests/test_singletons_registered.py
