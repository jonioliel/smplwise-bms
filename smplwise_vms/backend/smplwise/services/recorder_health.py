"""Recorder health monitoring (CR-026, docs/changes/CR-026-NVR-HEALTH.md): per recorder, API reachability and latency for
every vendor, and - for an adapter that declares `health_detail` (Provision-ISR first) - disks, recording per channel,
channel connectivity, clock drift and the pinned certificate's expiry. Conditions become notifications through the
notification core (services/notify.py) with the same reconcile step as the other monitors (services/notify_sources.reconcile).

THREE PARTS
- The poller (`POLLER`, one daemon thread): every `interval_s` it reads each ready recorder through its adapter, holding no
  database connection during device I/O (a short read connection only builds the adapters). Read-only: an adapter's
  `health()` and `read_health()` send reads only. The result is kept in memory (`STORE`); a restart starts empty, and
  the open notification rows are the durable state: a recorder that was not read yet since the start is NOT judged (its open rows stay
  as they are), and the first failed read goes on where the open alert began (`open_alerts`).
- `evaluate()` (pure apart from the band latches): one recorder's state + thresholds -> conditions.
- `tick()` (called by notify_sources.tick every 30 s inside its write transaction): conditions -> due / active sets ->
  `reconcile`. No flapping: a condition must hold for its policy's `after_s` before it is announced (notify_sources.held),
  numeric conditions have bands (on above the threshold, off only well below it), and a condition that ended is resolved
  only after it stayed clear for `recover_s`. A part that could not be read is NOT judged: its open rows stay open and no new
  row is made (an unreachable recorder does not resolve its disk alert). Camera connectivity is NOT a source here: the fresh
  channel states feed `camera.offline` (notify_sources.cameras_tick) so a disconnected camera is announced once.

ONE VERDICT (RECORDER-DOWN-2641). A recorder that stops answering is judged in one place (`outage()` + health_levels.recorder_problem) and
the health screen, the top bar, the recorder card, the notification and the cameras' status all say what that verdict says:
- it counts only after `offline_after_min` minutes AND OFFLINE_MIN_CHECKS failed checks in a row (a short silence changes nothing); a
  recorder that failed a check is read again within RECHECK_S, so the configured minutes hold with a long `interval_s` too;
- while a recorder is silent the poller asks for a picture of ITS OWN streams (services/video_evidence.check, through the video service,
  read only): its video plays -> a warning that says so; no video -> disconnected, an error and the critical notification;
- an open alert says that the recorder is silent until a check of ours finds it answering. A restart of Arx is no such check: the alert
  stays open, the outage goes on from the alert's start, and what was red stays red until a check says otherwise;
- a recorder that counts as silent and gives no video leaves its cameras `unknown`, not `online`; they are put back when its video is
  proven or when it answers (`_follow_cameras`).

Payloads carry the recorder's and the camera's NAMES only - never an address, a credential, a serial number or a MAC."""
from __future__ import annotations

import datetime as dt
import json
import logging
import re
import sqlite3
import threading
import time
from collections import deque
from collections.abc import Collection
from dataclasses import dataclass, field, replace
from typing import Any

from ..config import Settings
from ..db import Database, get_setting, set_setting
from .timeutil import iso_from_epoch_or_none, iso_utc, parse_utc, site_zone_name
from ..errors import ApiError, field_error
from .poller import PeriodicWorker
from .recorders.base import HealthReading
from ..test_reset import register_reset
from ..error_text import tpl
from ..i18n import register as register_texts, t
from ..sysnote import note as sysnote

log = logging.getLogger("smplwise.recorder_health")

SETTING_KEY = "recorder_health.thresholds"
# key -> (default, minimum, maximum). Defaults: CR-026 section 4 (owner may change them in Settings).
THRESHOLDS: dict[str, tuple[int, int, int]] = {
    "interval_s": (60, 30, 900),           # how often each recorder is read (6 reads per Provision recorder per pass)
    "latency_ms": (1500, 200, 10000),      # an answer slower than this is "slow" (clear below 70 % of it)
    "recording_gap_min": (30, 5, 1440),    # a connected camera of a continuous-recording recorder that has not recorded this long
    "clock_drift_s": (60, 5, 3600),        # device clock off the host's by more than this (clear below half of it)
    # owner 2026-10-05: off by default - an NVR that overwrites its oldest recordings is full all the time
    "disk_fill_days": (0, 0, 60),          # the disks will be full within this many days at the current rate (0 = off)
    "cert_days": (30, 1, 365),             # the pinned certificate expires within this many days
    "recover_s": (120, 0, 3600),           # a condition must stay clear this long before its notification is resolved
    # RECORDER-DOWN-2641: a recorder that has not answered for this long counts as not answering (alert, health level, its cameras'
    # status). 5: at the site of 14.12 two working recorders fell silent for 2-4 minutes five times in one morning
    "offline_after_min": (5, 2, 60),
}
OFFLINE_MIN_CHECKS = 3      # ... and this many failed checks in a row (a long `interval_s` never judges by one lost answer)
RECHECK_S = 60.0            # a recorder that failed a check and does not count as silent yet is read again this soon, whatever `interval_s`
VIDEO_CHECK_AFTER = 2       # failed checks in a row before the recorder's video is asked for
VIDEO_BUDGET_S = 30.0       # the video requests of one pass start within this long, so a pass with several dead recorders stays short
CAMERAS_UNPROVEN_S = 3600   # silent this long and nothing says whether its video plays: its cameras do not stay `online` for ever
CAMERAS_KEY = "recorder_health.cameras_unknown"  # {recorder id: [camera ids]} whose status WE set to `unknown` (kept across a restart)
NETWORK_ERRORS = frozenset({"source_unavailable", "source_timeout", "deadline_exceeded"})  # no contact at all (a refused login is contact)
# owner 2026-10-05: by default only the recording faults the recorder itself reports ("exception") are alerts; the expectation that
# every connected camera records all the time is a per-recorder choice, off by default (many units record on motion only)
CONTINUOUS_KEY = "continuous_recorders"
CONTINUOUS_MAX = 64
# NN6B: a per-camera choice on top of the recorder's: camera id -> "continuous" (expected to record all the time) or "events"
# (records on events only, never "not recording"). A camera without an entry follows its recorder. Empty by default.
CAMERA_KEY = "camera_recording"
CAMERA_MODES = ("continuous", "events")
CAMERA_MAX = 2000
_CAMERA_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")

SOURCES = ("recorder.unreachable", "recorder.slow", "recorder.disk", "recorder.disk_space", "recorder.recording", "recorder.clock", "recorder.certificate")
DETAIL_SOURCES = SOURCES[2:]
STALE_PASSES = 3            # a recorder whose last read is older than this many intervals is not judged
FUTURE_SLACK_S = 5  # SELF-HEAL-2660 (re-review L2): a reading more than this far in the future of the wall clock is no evidence
SAMPLE_EVERY_S = 600        # free-space samples for the fill trend
SAMPLE_KEEP_S = 48 * 3600
TREND_MIN_SPAN_S = 6 * 3600
CHECK_NOW_MIN_S = 15        # "check now" at most this often
BAD_DISK = {"read_only": "alert", "locked": "alert", "unformatted": "critical", "error": "critical", "missing": "critical"}

DISK_TEXT = {"ok": "תקין", "read_only": "לקריאה בלבד", "locked": "נעול", "unformatted": "לא מאותחל", "formatting": "באתחול", "error": "תקלה",
             "missing": "אין דיסק", "unknown": "לא ידוע"}
ERROR_TEXT = {"source_unavailable": "אין תקשורת", "source_timeout": "אין תשובה בזמן", "deadline_exceeded": "אין תשובה בזמן",
              "source_forbidden": "פרטי הגישה נדחו", "tls_pin_mismatch": "תעודת המקליט השתנתה", "tls_pin_missing": "לא נשמרה תעודה למקליט",
              "vendor_not_supported": "סוג המקליט אינו נתמך", "recorder_unavailable": "המקליט אינו מחובר"}


def _now_ts() -> float:
    """The notification core's clock (tests move it), so readings, holds and the screen agree on "now"."""
    from . import notify

    return notify.now_utc().timestamp()


def error_text(code: str | None) -> str:
    return ERROR_TEXT.get(code or "", "אין תשובה")


# FRIGATE-FORBIDDEN-2341: an error a person has to fix carries the exact step (the health card and the one notification say it; the
# reader itself only backs off). Only codes with a known, single fix are listed.
_FORBIDDEN_FIX = ("פתחו הגדרות › חיבורים, בחרו את המקליט, הזינו מחדש את שם המשתמש והסיסמה של משתמש קיים ב־{dev}, "
                  "לחצו על „בדיקת חיבור” ושמרו. אחרי השמירה יש להפעיל את המערכת מחדש.")
NOTIFY_DETAIL = {"source_forbidden": "פרטי הגישה נדחו - יש לעדכן שם משתמש וסיסמה בהגדרות › חיבורים"}


# I18N-SYSNOTES-2630: the notification's `detail` as a system note (smplwise/sysnote_text.py `recorder.*`; each value is the Hebrew of
# ERROR_TEXT / DISK_TEXT / NOTIFY_DETAIL it always was - the health screen keeps reading those tables)
_ERROR_NOTE = {"source_unavailable": "source_unavailable", "source_timeout": "timeout", "deadline_exceeded": "timeout", "source_forbidden": "source_forbidden",
               "tls_pin_mismatch": "tls_pin_mismatch", "tls_pin_missing": "tls_pin_missing", "vendor_not_supported": "vendor_not_supported",
               "recorder_unavailable": "recorder_unavailable"}


def _error_note(code: str | None) -> Any:
    if code == "source_forbidden":
        return sysnote("recorder.err.forbidden_fix")
    return sysnote(f"recorder.err.{_ERROR_NOTE.get(code or '', 'no_answer')}")


def silence_text(prefix: str, prob: dict[str, Any], **params: Any) -> Any:
    """RECORDER-DOWN-2641: what is said about a recorder that does not answer, from the one verdict (health_levels.recorder_problem).
    `prefix`: the catalogue family (`health.sum`, `health.nvr`, `recorder_health`), each with the four texts below."""
    return t(f"{prefix}.{silence_word(prob)}", **params)


def silence_word(prob: dict[str, Any]) -> str:
    """`api_ok` (its own video was checked and plays), `api_unknown` (not known whether it plays), `down` (no contact and no video),
    `no_access` (it answers but refuses us, and no video) or `silent` (nothing can tell: no video service, no camera, no proof, or no
    check of ours found it silent - one failed session may be one dead camera)."""
    if not prob["blocking"]:
        return "api_ok" if prob["video"] == "ok" else "api_unknown"
    if prob["video"] != "failed" or prob.get("since") is None:
        return "silent"
    return "down" if (prob.get("error") or "source_unavailable") in NETWORK_ERRORS else "no_access"


def _silence_note(prob: dict[str, Any], error: str | None) -> Any:
    """The notification's `detail` for the same verdict."""
    word = silence_word(prob)
    if word in ("api_ok", "api_unknown", "down"):
        return sysnote(f"recorder.err.{word}")
    return _error_note(error)


def _disk_note(ref: Any, state: str) -> Any:
    if state == "missing":
        return sysnote("recorder.no_disk")
    return sysnote("recorder.disk", ref=ref, state=sysnote(f"recorder.disk.{state}") if state in DISK_TEXT else state)


def error_action(code: str | None, vendor: str | None = None) -> str | None:
    """The fix step for an API error, or None when there is no single step to name."""
    if code == "source_forbidden":
        dev = "Frigate" if vendor == "frigate" else "המקליט"
        return f"{dev} דוחה את שם המשתמש או הסיסמה השמורים. " + _FORBIDDEN_FIX.format(dev=dev)
    return None


# ---------------------------------------------------------------- thresholds (Settings)

def thresholds_defaults() -> dict[str, Any]:
    return {**{k: v[0] for k, v in THRESHOLDS.items()}, CONTINUOUS_KEY: [], CAMERA_KEY: {}}


def continuous(th: dict[str, Any], recorder_id: str) -> bool:
    """Whether every connected, enabled camera of this recorder is expected to record all the time (the recorder's choice)."""
    return recorder_id in (th.get(CONTINUOUS_KEY) or ())


def camera_continuous(th: dict[str, Any], recorder_id: str, camera_id: Any) -> bool:
    """NN6B: the camera's own choice when it has one, else its recorder's."""
    mode = (th.get(CAMERA_KEY) or {}).get(str(camera_id)) if camera_id is not None else None
    if mode in CAMERA_MODES:
        return mode == "continuous"
    return continuous(th, recorder_id)


def _valid_camera_map(v: Any) -> bool:
    return (isinstance(v, dict) and len(v) <= CAMERA_MAX
            and all(isinstance(k, str) and _CAMERA_ID.fullmatch(k) and m in CAMERA_MODES for k, m in v.items()))


def _valid_ids(v: Any) -> bool:
    from ..recorder_scope import valid_id

    return isinstance(v, list) and len(v) <= CONTINUOUS_MAX and all(valid_id(x) for x in v)


def thresholds(conn: sqlite3.Connection) -> dict[str, Any]:
    """The effective thresholds: the stored values over the defaults (a corrupt or out-of-range value reads as its default)."""
    out = thresholds_defaults()
    try:
        stored = json.loads(get_setting(conn, SETTING_KEY) or "{}")
    except (ValueError, sqlite3.Error):
        stored = {}
    if isinstance(stored, dict):
        for k, (_d, lo, hi) in THRESHOLDS.items():
            v = stored.get(k)
            if isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi:
                out[k] = v
        if _valid_ids(stored.get(CONTINUOUS_KEY)):
            out[CONTINUOUS_KEY] = sorted(set(stored[CONTINUOUS_KEY]))
        if _valid_camera_map(stored.get(CAMERA_KEY)):
            out[CAMERA_KEY] = dict(sorted(stored[CAMERA_KEY].items()))
    return out


def validate(body: Any) -> dict[str, Any]:
    """A PUT body -> the values to store (unknown keys refused). ApiError 422 `validation` with the field."""
    if not isinstance(body, dict):
        raise ApiError(422, "validation", "ערכים לא תקינים.")
    out: dict[str, Any] = {}
    for k, v in body.items():
        if k == CONTINUOUS_KEY:
            if not _valid_ids(v):
                raise field_error("רשימת מקליטים לא תקינה.", [k], legacy={"field": k})
            out[k] = sorted(set(v))
            continue
        if k == CAMERA_KEY:
            if not _valid_camera_map(v):
                raise field_error("בחירת מצלמות לא תקינה.", [k], legacy={"field": k})
            out[k] = dict(sorted(v.items()))
            continue
        spec = THRESHOLDS.get(k)
        if spec is None:
            raise field_error("שדה לא מוכר.", [k], legacy={"field": k})
        if isinstance(v, bool) or not isinstance(v, int) or not spec[1] <= v <= spec[2]:
            raise field_error(tpl("הערך מחוץ לטווח ({spec} עד {spec2}).", spec=spec[1], spec2=spec[2]), [k], legacy={"field": k}, extra={"min": spec[1], "max": spec[2]})
        out[k] = v
    return out


def save_thresholds(conn: sqlite3.Connection, changes: dict[str, Any]) -> dict[str, Any]:
    current = thresholds(conn)
    current.update(changes)
    set_setting(conn, SETTING_KEY, json.dumps(current, sort_keys=True))
    return current


def camera_choices(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """NN6B: the enabled cameras the per-camera choice can name (id, name, recorder), in recorder and channel order."""
    return [{"id": str(r["id"]), "name": _camera_name(r, int(r["channel"])), "recorder_id": str(r["recorder_id"]), "channel": int(r["channel"])}
            for r in conn.execute("SELECT id, recorder_id, channel, alias, name_source FROM cameras WHERE enabled = 1 AND recorder_id <> 'standalone' ORDER BY recorder_id, channel LIMIT ?",
                                  (CAMERA_MAX,)).fetchall()]  # CAMERA-STREAM-SOURCES-2410: a camera without a recorder records nothing


def ranges() -> dict[str, dict[str, int]]:
    return {k: {"default": d, "min": lo, "max": hi} for k, (d, lo, hi) in THRESHOLDS.items()}


# ---------------------------------------------------------------- in-memory state per recorder

@dataclass
class RecState:
    recorder_id: str
    name: str = ""
    vendor: str = ""
    checked_at: float | None = None
    reachable: bool | None = None
    error: str | None = None
    latency_ms: int | None = None
    model: str | None = None
    firmware: str | None = None
    detail_supported: bool = False
    reading: HealthReading | None = None
    reading_at: float | None = None
    samples: deque = field(default_factory=lambda: deque(maxlen=SAMPLE_KEEP_S // SAMPLE_EVERY_S + 2))  # (ts, free_mb, total_mb)
    rec_seen: dict[int, float] = field(default_factory=dict)    # channel -> last time seen recording
    idle_since: dict[int, float] = field(default_factory=dict)  # channel -> first time seen not recording (since the last recording)
    online_at: dict[int, float] = field(default_factory=dict)   # SELF-HEAL-2660: channel -> the last reading that SAID it is connected
    down_since: float | None = None  # RECORDER-DOWN-2641: since when it does not answer (an open alert's start, else the first failed check)
    quiet_from: float | None = None  # ... and the first failed check THIS process saw: evidence and holds count from here
    fails: int = 0                   # ... and how many failed in a row
    alert: dict[str, Any] | None = None  # the open alert of before the restart this outage belongs to (`open_alerts`): it counted already
    was_blocking: bool | None = None  # what that alert said, until this process has evidence of its own: True no video, False a warning


STORE: dict[str, RecState] = {}
_LOCK = threading.Lock()
_LATCH: dict[str, bool] = {}        # band conditions: key -> currently on
_LAST_ACTIVE: dict[str, float] = {}  # key -> last time the condition was active (the recover hold)
_CHECKED = {"at": 0.0}
# the poller's own pass: when the next full one is due (monotonic, 0: now), how long the last one took, and the grace period it read
_PASS = {"full_at": 0.0, "took_s": 0.0, "grace_s": THRESHOLDS["offline_after_min"][0] * 60.0}


def reset() -> None:
    """Tests: forget every reading, latch and hold."""
    with _LOCK:
        STORE.clear()
        _LATCH.clear()
        _LAST_ACTIVE.clear()
    _CHECKED["at"] = 0.0
    _PASS.update(full_at=0.0, took_s=0.0, grace_s=THRESHOLDS["offline_after_min"][0] * 60.0)


def record(state: RecState, *, reachable: bool, error: str | None, latency_ms: int | None, reading: HealthReading | None, now_ts: float,
           model: str | None = None, firmware: str | None = None) -> None:
    """Store one probe result (the poller; tests call it directly with a reading)."""
    if reachable and state.down_since is not None:
        from . import video_evidence

        video_evidence.recovered(state.recorder_id)
    with _LOCK:
        back = (state.checked_at or 0.0) - now_ts
        if back > FUTURE_SLACK_S and state.down_since is not None:  # the wall clock went back: the outage keeps its length
            state.down_since -= back
            state.quiet_from = min(state.quiet_from or now_ts, now_ts)
        state.checked_at, state.reachable, state.error, state.latency_ms = now_ts, reachable, error, latency_ms
        state.model, state.firmware = model or state.model, firmware or state.firmware
        if reachable:
            state.down_since, state.quiet_from, state.fails, state.alert, state.was_blocking = None, None, 0, None, None
        elif state.down_since is None:
            state.down_since, state.quiet_from, state.fails = now_ts, now_ts, 1
            if state.alert is not None:  # the first check since the start, and its alert is open: the same outage (Arx was restarted)
                state.down_since, state.fails, state.was_blocking = min(state.alert["since"], now_ts), OFFLINE_MIN_CHECKS, state.alert["blocking"]
        else:
            state.fails += 1
        if reading is None:
            return
        state.reading, state.reading_at = reading, now_ts
        if reading.disks is not None:
            free = sum(d.free_mb or 0 for d in reading.disks if d.state != "missing")
            total = sum(d.total_mb or 0 for d in reading.disks if d.state != "missing")
            if total and (not state.samples or now_ts - state.samples[-1][0] >= SAMPLE_EVERY_S):
                state.samples.append((now_ts, free, total))
            while state.samples and now_ts - state.samples[0][0] > SAMPLE_KEEP_S:
                state.samples.popleft()
        for ch in reading.channels or ():
            if ch.connected is True and getattr(ch, "stated", True):
                state.online_at[ch.channel] = now_ts
            if ch.record_state == "recording":
                state.rec_seen[ch.channel] = now_ts
                state.idle_since.pop(ch.channel, None)
            elif ch.record_state in ("idle", "exception"):
                state.idle_since.setdefault(ch.channel, now_ts)


def state_of(recorder_id: str) -> RecState:
    with _LOCK:
        st = STORE.get(recorder_id)
        if st is None:
            st = STORE[recorder_id] = RecState(recorder_id)
        return st


def recent_online(recorder_id: str, max_age_s: float, now_ts: float | None = None) -> dict[str, Any] | None:
    """CR-HEALTH-POLLERS (03:F14): the poller's last check of this recorder when it answered and is younger than `max_age_s`:
    model, firmware, latency_ms, checked_at. None otherwise - the caller then asks the device itself, as it always did. An
    unreachable reading is never served from here (the poller also marks a recorder unreachable when its detail read fails,
    which a plain health check would not)."""
    now_ts = _now_ts() if now_ts is None else now_ts
    with _LOCK:
        st = STORE.get(recorder_id)
        if st is None or st.checked_at is None or st.reachable is not True or not 0 <= now_ts - st.checked_at < max_age_s:
            return None
        return {"model": st.model, "firmware": st.firmware, "latency_ms": st.latency_ms, "checked_at": st.checked_at}


def fresh(state: RecState, interval_s: int, now_ts: float) -> bool:
    """The last check is recent enough to judge by. A long pass (several recorders that do not answer) is no reason to forget its own
    readings; a check "in the future" (the wall clock went back since) is no evidence."""
    return state.checked_at is not None and -FUTURE_SLACK_S <= now_ts - state.checked_at <= STALE_PASSES * interval_s + 5 + _PASS["took_s"]


_WARNING_WORDS = frozenset({"recorder.err.api_ok", "recorder.err.api_unknown"})


def open_alerts(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """recorder id -> the open alert that says it does not answer: {"since": epoch, "blocking": it said more than "its video plays" / "not
    known"}. The durable state of an outage: `recorder.unreachable`, and `nvr.offline` for the first recorder (2.63.2 could open both)."""
    from ..recorder_scope import PRIMARY

    out: dict[str, dict[str, Any]] = {}
    for r in conn.execute("SELECT source, subject_id, severity, first_at, origin_json, params_json FROM notifications "
                          "WHERE source IN ('recorder.unreachable', 'nvr.offline') AND state != 'resolved'").fetchall():
        unnamed = r["source"] == "nvr.offline"
        try:
            since = parse_utc(str((json.loads(r["origin_json"] or "{}") or {}).get("since") or r["first_at"])).timestamp()
            detail = ((json.loads(r["params_json"] or "{}").get("_i18n") or {}).get("keys") or {}).get("detail")
        except (ValueError, TypeError, AttributeError):
            continue
        word = detail.get("k") if isinstance(detail, dict) else None
        blocking = unnamed or (r["severity"] != "info" and word not in _WARNING_WORDS)
        rid = PRIMARY if unnamed else str(r["subject_id"])
        was = out.get(rid)
        out[rid] = {"since": min(since, was["since"]) if was else since, "blocking": blocking or bool(was and was["blocking"])}
    return out


def switched_off(conn: sqlite3.Connection) -> set[str]:
    """The recorders an administrator disabled or removed: nobody reads them, so nothing is said about them."""
    try:
        return {str(r[0]) for r in conn.execute("SELECT id FROM recorders WHERE enabled = 0 OR removed_at IS NOT NULL").fetchall()}
    except sqlite3.OperationalError:
        return set()


def _unread(conn: sqlite3.Connection, settings: Settings | None) -> tuple[set[str], set[str]]:
    """The recorders nobody read since this process started: (those the poller is going to read, those it cannot: no connection can be
    built for them). By the poller's own list (`_connections`)."""
    from .recorders import registry

    if settings is None or not POLLER.enabled:
        return set(), set()
    try:
        ids = {str(r[0]) for r in conn.execute("SELECT id FROM recorders WHERE enabled = 1 AND removed_at IS NULL AND id <> ?", (registry.STANDALONE,)).fetchall()}
    except sqlite3.OperationalError:
        return set(), set()
    with _LOCK:
        ids = {rid for rid in ids if (st := STORE.get(rid)) is None or st.checked_at is None}
    can = {rid for rid, _name, _adapter in _connections(conn, settings, ids)} if ids else set()
    return can, ids - can


def awaited(conn: sqlite3.Connection, settings: Settings | None) -> set[str]:
    """The recorders that were not read yet since this process started: nothing is known about them, so their open rows are neither
    resolved nor announced again."""
    return _unread(conn, settings)[0]


def unwatched(conn: sqlite3.Connection, settings: Settings | None) -> set[str]:
    """The recorders nobody is going to read: switched off, or without a connection that can be built (an unreadable password). No alert
    about them can ever end by a check, so `close_gone` closes theirs, and their state is "not known"."""
    return switched_off(conn) | _unread(conn, settings)[1]


def outage(conn: sqlite3.Connection, recorder_id: str, now_ts: float | None = None, settings: Settings | None = None) -> dict[str, Any] | None:
    """RECORDER-DOWN-2641: the recorder does not answer now (the poller's fresh checks): {"since": epoch it began, "error": code, "settled":
    it counts - `offline_after_min` passed and OFFLINE_MIN_CHECKS failed in a row, or it counted before a restart - and it is not being
    rebooted by Arx, "seen_from": the first failed check of this process (evidence counts from here), "was_blocking": what its open alert
    said before this process had evidence of its own (None: nothing)}. A recorder that was not read yet since the start is what its open alert says. None when it answers, no
    fresh check says or nobody watches it (`unwatched`). Cache and the open alerts only, no device I/O."""
    now_ts = _now_ts() if now_ts is None else now_ts
    if recorder_id in unwatched(conn, settings):
        return None
    with _LOCK:
        st = STORE.get(recorder_id)
        st = replace(st) if st is not None else None
    if st is None or st.checked_at is None:
        alert = open_alerts(conn).get(recorder_id) if POLLER.enabled else None
        if alert is None:
            return None
        out = {"since": alert["since"], "error": None, "settled": True, "seen_from": 0.0, "was_blocking": alert["blocking"]}
    else:
        if st.reachable is not False or st.down_since is None:
            return None
        th = thresholds(conn)
        if not fresh(st, th["interval_s"], now_ts):
            return None
        out = {"since": float(st.down_since), "error": st.error, "seen_from": float(st.quiet_from or st.down_since), "was_blocking": st.was_blocking,
               "settled": st.alert is not None or (st.fails >= OFFLINE_MIN_CHECKS and now_ts - st.down_since >= th["offline_after_min"] * 60)}
    if out["settled"]:
        from . import reboot_window  # BULK-REBOOT-2631: a recorder Arx is rebooting is expected to be silent

        out["settled"] = reboot_window.expected(conn, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)).recorder(recorder_id) is None
    return out


def counts(conn: sqlite3.Connection, recorder_id: str, settings: Settings | None = None) -> bool:
    """The recorder does not answer and that counts (`outage`)."""
    out = outage(conn, recorder_id, settings=settings)
    return bool(out and out["settled"])


def last_check(conn: sqlite3.Connection, recorder_id: str, now_ts: float | None = None) -> dict[str, Any] | None:
    """The poller's last check of this recorder while it is fresh: {"reachable", "error", "model", "firmware"}; None without one. Cache only."""
    now_ts = _now_ts() if now_ts is None else now_ts
    interval = thresholds(conn)["interval_s"]
    with _LOCK:
        st = STORE.get(recorder_id)
        if st is None or st.reachable is None or not fresh(st, interval, now_ts):
            return None
        return {"reachable": st.reachable, "error": st.error, "model": st.model, "firmware": st.firmware}


def silent(recorder_id: str) -> bool:
    """The poller's last check found the recorder not answering (cache only): its cameras' states cannot be read now, and no alert about
    it may end."""
    with _LOCK:
        st = STORE.get(recorder_id)
        return st is not None and st.reachable is False


def channel_evidence(recorder_id: str, channel: int, now_ts: float, interval_s: int) -> tuple[str, float | None]:
    """SELF-HEAL-2660: the poller's last word on one channel, for a decision that may restart the camera - (verdict, the reading's own
    time). online | offline (the recorder ANSWERED and the device SAID the channel is not connected) | recorder_offline (the last fresh
    check found the recorder unreachable; the time is that check's) | no_reading (no fresh check, no channel list, the channel is not in
    it, or the device did not say - a missing `<online>` is never "offline" here). Cache only, no device I/O. The caller judges the
    reading's age and counts each reading once (by its time)."""
    with _LOCK:
        st = STORE.get(recorder_id)
        if st is None or st.checked_at is None or st.reachable is None:
            return "no_reading", None
        limit = STALE_PASSES * (interval_s or THRESHOLDS["interval_s"][0]) + 5
        if now_ts - st.checked_at > limit or st.checked_at - now_ts > FUTURE_SLACK_S:
            return "no_reading", None  # stale, or taken "in the future" (the wall clock went back since): never fresh evidence
        if not st.reachable:
            return "recorder_offline", st.checked_at
        if (st.reading is None or st.reading.channels is None or st.reading_at is None or now_ts - st.reading_at > limit
                or st.reading_at - now_ts > FUTURE_SLACK_S):
            return "no_reading", None
        for ch in st.reading.channels:
            if ch.channel == channel:
                if ch.connected is None or not ch.stated:
                    return "no_reading", st.reading_at
                return ("online" if ch.connected else "offline"), st.reading_at
    return "no_reading", None


def last_online(recorder_id: str, channel: int) -> float | None:
    """SELF-HEAL-2660 (re-review L1): the time of the last reading that said this channel is connected (cache only). The self-heal engine
    passes once a minute and the poller may read more often: a camera that answered in a reading the engine never saw starts its offline
    clock again."""
    with _LOCK:
        st = STORE.get(recorder_id)
        return None if st is None else st.online_at.get(int(channel))


def reading_after(recorder_id: str, after_ts: float) -> bool:
    """SELF-HEAL-2660: the poller found the recorder answering in a check made after `after_ts` (cache only)."""
    with _LOCK:
        st = STORE.get(recorder_id)
        return bool(st is not None and st.reachable and st.checked_at is not None and st.checked_at > after_ts)


def channel_connected(recorder_id: str, channel: int, now_ts: float | None = None, interval_s: int | None = None) -> bool | None:
    """The fresh connectivity of one channel (None: no fresh reading says). Used by notify_sources.cameras_tick."""
    now_ts = now_ts or _now_ts()
    with _LOCK:
        st = STORE.get(recorder_id)
        if st is None or not st.reachable or st.reading is None or st.reading.channels is None or st.reading_at is None:
            return None
        if now_ts - st.reading_at > STALE_PASSES * (interval_s or THRESHOLDS["interval_s"][0]) + 5:
            return None
        for ch in st.reading.channels:
            if ch.channel == channel:
                return ch.connected
    return None


def fill_projection(samples: list[tuple[float, int, int]]) -> float | None:
    """Days until the disks are full at the current rate (least squares over the samples), or None: too short a history, free
    space not shrinking, or already full (an NVR that overwrites its oldest recordings stays full - not a fault by itself)."""
    if len(samples) < 2 or samples[-1][0] - samples[0][0] < TREND_MIN_SPAN_S:
        return None
    n = len(samples)
    mx = sum(s[0] for s in samples) / n
    my = sum(s[1] for s in samples) / n
    den = sum((s[0] - mx) ** 2 for s in samples)
    if den <= 0:
        return None
    slope = sum((s[0] - mx) * (s[1] - my) for s in samples) / den  # MB per second
    free, total = samples[-1][1], samples[-1][2]
    if slope >= 0 or free <= 0 or (total and free / total < 0.01):
        return None
    return round(free / -slope / 86400, 1)


# ---------------------------------------------------------------- conditions

@dataclass
class Cond:
    source: str
    key: str
    subject_kind: str
    subject_id: str
    params: dict[str, Any]
    active: bool
    severity: str | None = None
    origin: dict[str, Any] = field(default_factory=dict)
    link: str | None = None


LINK = "#/system/diagnostics?tab=health"


def _band(key: str, value: float | None, on_above: float, off_below: float) -> bool:
    """A latched band: on when value > on_above, off only when value < off_below (no flapping around one threshold)."""
    if value is None:
        return _LATCH.get(key, False)
    was = _LATCH.get(key, False)
    now = value > on_above if not was else value >= off_below
    _LATCH[key] = now
    return now


def _camera_name(row: Any, channel: int) -> str:
    if row is None:
        return f"ערוץ {channel}"
    return str(row["alias"] or row["name_source"] or f"ערוץ {channel}")


def evaluate(state: RecState, th: dict[str, Any], now_ts: float, cameras: dict[int, Any]) -> tuple[list[Cond], set[str]]:
    """One recorder -> (conditions, the sources that cannot be judged now). `cameras` = channel -> camera row (id, alias,
    name_source, enabled) of this recorder; a channel without an enabled camera is not watched for recording."""
    rid = state.recorder_id
    name = state.name or rid
    conds: list[Cond] = []
    unjudged: set[str] = set()
    sys = dict(subject_kind="system", subject_id=rid, link=LINK, origin={"recorder_id": rid})
    if not fresh(state, th["interval_s"], now_ts):
        return conds, set(SOURCES)
    silent_since = {"since": _iso(state.down_since)} if state.down_since is not None else {}  # the outage goes on from here after a restart
    conds.append(Cond("recorder.unreachable", f"recorder.unreachable:{rid}:api", params={"name": name, "detail": _error_note(state.error)},
                      active=state.reachable is False, **{**sys, "origin": {"recorder_id": rid, **silent_since}}))
    if state.reachable is False:
        return conds, set(DETAIL_SOURCES) | {"recorder.slow"}
    lim = th["latency_ms"]
    slow = _band(f"recorder.slow:{rid}:api", state.latency_ms, lim, lim * 0.7)
    conds.append(Cond("recorder.slow", f"recorder.slow:{rid}:api", params={"name": name, "detail": sysnote("recorder.latency", ms=state.latency_ms or 0)}, active=slow, **sys))
    r = state.reading
    if r is None or not state.detail_supported:
        return conds, set(DETAIL_SOURCES)
    # disks
    if r.disks is None:
        unjudged |= {"recorder.disk", "recorder.disk_space"}
    else:
        for d in r.disks:
            sev = BAD_DISK.get(d.state)
            label = _disk_note(d.ref, d.state)
            conds.append(Cond("recorder.disk", f"recorder.disk:{rid}:{d.ref}", params={"name": name, "detail": label}, active=sev is not None,
                              severity=sev, **sys))
        conds.append(Cond("recorder.disk", f"recorder.disk:{rid}:alarm", params={"name": name, "detail": sysnote("recorder.disk_alarm")},
                          active=bool(r.disk_alarms), severity="critical", **sys))
        days = fill_projection(list(state.samples))
        limit = th["disk_fill_days"]
        on = bool(limit) and _band(f"recorder.disk_space:{rid}:fill", -days if days is not None else -10_000.0, -limit, -limit * 1.5)
        conds.append(Cond("recorder.disk_space", f"recorder.disk_space:{rid}:fill", params={"name": name, "detail": sysnote("recorder.fill_days", days=days) if days is not None else sysnote("recorder.filling")},
                          active=on, **sys))
    # recording
    if r.channels is None or all(c.record_state is None for c in r.channels):
        unjudged.add("recorder.recording")
    else:
        gap = th["recording_gap_min"] * 60
        for c in r.channels:
            cam = cameras.get(c.channel)
            if cam is None or not cam["enabled"] or c.record_state is None:
                continue
            stopped = False
            if c.connected is not False:  # a disconnected camera is `camera.offline`, not a recording fault
                if c.record_state == "exception":
                    stopped = True
                elif camera_continuous(th, rid, cam["id"]) and c.record_state == "idle":
                    stopped = now_ts - state.idle_since.get(c.channel, now_ts) >= gap
            cname = _camera_name(cam, c.channel)
            detail = sysnote("recorder.record_fault") if c.record_state == "exception" else sysnote("recorder.not_recording", minutes=th["recording_gap_min"])
            conds.append(Cond("recorder.recording", f"recorder.recording:{rid}:{c.channel}", subject_kind="camera", subject_id=str(cam["id"]),
                              params={"name": cname, "place": name, "detail": detail}, active=stopped, origin={"recorder_id": rid, "camera_id": cam["id"]}))
    # clock
    if r.clock_drift_s is None:
        if "clock" in r.errors:
            unjudged.add("recorder.clock")
    else:
        lim_s = th["clock_drift_s"]
        on = _band(f"recorder.clock:{rid}:drift", abs(r.clock_drift_s), lim_s, lim_s / 2)
        drift = sysnote("recorder.clock_ahead" if r.clock_drift_s > 0 else "recorder.clock_behind", seconds=abs(round(r.clock_drift_s)))
        conds.append(Cond("recorder.clock", f"recorder.clock:{rid}:drift", params={"name": name, "detail": drift}, active=on, **sys))
    # certificate (pinned HTTPS only)
    if "certificate" in r.errors:
        unjudged.add("recorder.certificate")
    elif r.certificate and r.certificate.get("not_after"):
        left = cert_days_left(str(r.certificate["not_after"]), now_ts)
        if left is not None:
            on = left < th["cert_days"]
            detail = sysnote("recorder.cert_expired") if left <= 0 else sysnote("recorder.cert_days", days=int(left))
            conds.append(Cond("recorder.certificate", f"recorder.certificate:{rid}:tls", params={"name": name, "detail": detail}, active=on,
                              severity="critical" if left <= 0 else None, **sys))
    return conds, unjudged


def cert_days_left(not_after: str, now_ts: float) -> float | None:
    try:
        end = dt.datetime.fromisoformat(not_after.replace("Z", "+00:00"))
    except ValueError:
        return None
    if end.tzinfo is None:
        end = end.replace(tzinfo=dt.timezone.utc)
    return (end.timestamp() - now_ts) / 86400


# ---------------------------------------------------------------- the notification pass (inside notify_sources.tick)

def _cameras_by_recorder(conn: sqlite3.Connection) -> dict[str, dict[int, Any]]:
    out: dict[str, dict[int, Any]] = {}
    for row in conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled FROM cameras ORDER BY recorder_id, channel LIMIT 2000").fetchall():
        out.setdefault(str(row["recorder_id"]), {})[int(row["channel"])] = row
    return out


def tick(conn: sqlite3.Connection, now: dt.datetime, settings: Settings | None = None) -> dict[str, dict[str, int]]:
    """Every recorder's conditions -> `reconcile` per source. A recorder no longer monitored has no conditions, so its open rows are closed
    (without "it is back": nobody saw that); one that was not read since the start keeps them. A recorder that does not answer is
    announced once it counts (`outage`), by the verdict the health screen shows (health_levels.recorder_problem; `settings` needed): its
    video plays -> a normal notice (severity info), not known -> alert, no video -> the policy's critical one. A verdict that gets worse
    while the row is open raises that row (RECORDER-DOWN-2641)."""
    from . import notify
    from .notify_policy import get_policy
    from .notify_sources import held, reconcile

    ts = now.timestamp()
    th = thresholds(conn)
    cams = _cameras_by_recorder(conn)
    gone = close_gone(conn, settings)  # (before the states are read: it forgets them)
    with _LOCK:
        states = list(STORE.values())
    conds: list[Cond] = []
    keep: list[tuple[str, str]] = []  # (source, key prefix) whose open rows stay open (not judged this pass)
    settled: set[str] = set()  # the `recorder.unreachable` keys of recorders whose silence counts
    proven: set[str] = set()   # ... and whose verdict rests on evidence (_raise_open)
    unasked: set[str] = set()  # ... and whose verdict is still what their alert said before the restart
    unread = awaited(conn, settings)
    keep.extend((s, f"{s}:{rid}:") for rid in unread for s in SOURCES)
    marked = _marked_cameras(conn)
    before = json.dumps(marked, sort_keys=True)
    for st in states:
        if st.recorder_id in unread or st.recorder_id in gone:
            continue
        c, unjudged = evaluate(st, th, ts, cams.get(st.recorder_id, {}))
        out = outage(conn, st.recorder_id, ts, settings)
        judged = bool(out is not None and out["settled"])
        if judged:
            settled.update(x.key for x in c if x.source == "recorder.unreachable")
        prob = _problem(settings, conn, st.recorder_id) if settings is not None and st.reachable is False else None
        if prob is not None:
            c = [replace(x, severity=_SILENCE_SEVERITY.get(silence_word(prob)), params={**x.params, "detail": _silence_note(prob, st.error)})
                 if x.source == "recorder.unreachable" else x for x in c]
        if prob is None or prob["video"] in ("ok", "failed"):
            proven.update(x.key for x in c if x.source == "recorder.unreachable")
        if prob is not None and prob["video"] in ("ok", "failed"):
            st.was_blocking = None  # evidence of this process: what the alert said before the restart is history
        if st.was_blocking is not None:
            unasked.update(x.key for x in c if x.source == "recorder.unreachable")
        _follow_cameras(conn, st, marked, gone=judged and out is not None and _video_gone(prob, ts - out["seen_from"], th),
                        plays=prob is not None and prob["video"] == "ok", th=th, now=now)
        conds.extend(c)
        keep.extend((s, f"{s}:{st.recorder_id}:") for s in unjudged)
    if json.dumps(marked, sort_keys=True) != before:
        set_setting(conn, CAMERAS_KEY, json.dumps(marked, sort_keys=True))
    # the primary NVR's "not answering" is already told by nvr.offline (its alert stream): one announcement per root cause
    primary_offline = conn.execute("SELECT 1 FROM notifications WHERE source = 'nvr.offline' AND state != 'resolved' LIMIT 1").fetchone() is not None
    recover = th["recover_s"]
    # BULK-REBOOT-2631: a recorder / camera inside the bounded window of a reboot Arx sent stays active here but is not announced
    from . import reboot_window

    rebooting = reboot_window.expected(conn, now)

    def expected_down(c: Cond) -> bool:
        if not rebooting:
            return False
        o = c.origin or {}
        return rebooting.recorder(o.get("recorder_id")) is not None or (c.subject_kind == "camera" and rebooting.camera(c.subject_id) is not None)

    res: dict[str, dict[str, int]] = {}
    for source in SOURCES:
        hold = int((get_policy(conn, source) or {}).get("after_s") or 0)
        due: dict[str, notify.Signal] = {}
        active: set[str] = set()
        for c in (x for x in conds if x.source == source):
            if c.active:
                _LAST_ACTIVE[c.key] = ts
                active.add(c.key)
            elif ts - _LAST_ACTIVE.get(c.key, -1e12) < recover:
                active.add(c.key)  # cleared, but not for long enough to resolve (no flapping)
            sig = notify.Signal(source, c.subject_kind, c.subject_id, severity=c.severity, dedupe_key=c.key, params=c.params, origin=c.origin, link=c.link)
            if not held(c.key, c.active, hold, ts) or expected_down(c):
                continue
            if source == "recorder.unreachable" and (c.key not in settled or (c.subject_id == "nvr-1" and primary_offline)):
                continue
            due[c.key] = sig
        prefixes = [p for s, p in keep if s == source]
        if prefixes:
            for (k,) in conn.execute("SELECT dedupe_key FROM notifications WHERE source = ? AND state != 'resolved'", (source,)).fetchall():
                if any(k.startswith(p) for p in prefixes):
                    active.add(k)
                if k.split(":")[1] in unread:
                    _LAST_ACTIVE[k] = ts  # the first good read starts the recover hold, it does not end the alert at once
        if source == "recorder.unreachable":
            _raise_open(conn, {c.key: None if c.key in unasked else due.get(c.key) for c in conds if c.source == source}, proven, hold, ts)
        res[source] = reconcile(conn, source, due, active, now)
    return res


_SILENCE_SEVERITY: dict[str, str | None] = {"api_ok": "info", "api_unknown": "alert"}  # every other word: the policy's severity


def _raise_open(conn: sqlite3.Connection, due: dict[str, Any], proven: set[str], hold_s: int, ts: float) -> None:
    """RECORDER-DOWN-2641: `reconcile` announces a condition once and leaves its open row as it was, so a recorder first seen with its
    video playing (a quiet notice) stayed a quiet notice when the video went too. An open row follows the verdict (`due`: key -> the signal
    that is due now, or None):
    - worse: the row takes the higher severity and its recipients are told again. At once when a check found it (`proven`); a verdict
      without evidence - the video is not known any more, the video service is down - after the policy's own hold, because a restart of
      the video service is over within a minute;
    - other words only (the video came back): the row's text, silently, and only on evidence - "not known" takes nothing back."""
    from . import notify
    from .notify_policy import get_policy, render
    from .notify_sources import held

    usual = str((get_policy(conn, "recorder.unreachable") or {}).get("severity") or "critical")
    for key, sig in due.items():
        row = conn.execute("SELECT severity, body FROM notifications WHERE dedupe_key = ? AND state != 'resolved'", (key,)).fetchone() if sig is not None else None
        worse = row is not None and notify.SEVERITY_RANK[sig.severity or usual] > notify.SEVERITY_RANK[row["severity"]]
        lasts = held(f"{key}:worse", worse, hold_s, ts)
        if row is None:
            continue
        if (worse and lasts) or (key in proven and (worse or str(render(sig.source, sig.params)[1]) != row["body"])):
            notify.emit_full(conn, sig)


def close_quietly(conn: sqlite3.Connection, row: Any) -> None:
    """Close an open row without "it is back" (a partner's webhook does get its `resolved`)."""
    from . import notify

    notify.emit_full(conn, notify.Signal(row["source"], row["subject_kind"], row["subject_id"], dedupe_key=row["dedupe_key"], resolve=True, params={"resolution": "superseded"}))


def close_gone(conn: sqlite3.Connection, settings: Settings | None = None) -> set[str]:
    """The recorders nobody watches (`unwatched`; returned): their open rows are closed without a notice, because nobody saw them answer,
    and their last readings are forgotten now - not at the poller's next full pass, until which the same "does not answer" would open a
    new alert at every pass of the monitor."""
    gone = unwatched(conn, settings)
    if gone:
        with _LOCK:
            for rid in gone:
                STORE.pop(rid, None)
        marks = ",".join("?" * len(SOURCES))
        for r in conn.execute(f"SELECT source, subject_kind, subject_id, dedupe_key FROM notifications WHERE source IN ({marks}) AND state != 'resolved'", SOURCES).fetchall():
            if str(r["dedupe_key"]).split(":")[1] in gone:
                close_quietly(conn, r)
    return gone


def one_alert(conn: sqlite3.Connection) -> None:
    """One outage of the first recorder, one open alert. Until 2.63.2 its silence could open both `recorder.unreachable` (by name, a quiet
    notice while its video was taken to play) and `nvr.offline` (no name): the same people were told twice, and would be told twice that
    it is back. The one that says more stays - the more severe, then the one somebody acknowledged, then the one with the name - and
    the other is closed without a notice. Nobody is told again: they were."""
    from ..recorder_scope import PRIMARY
    from . import health_levels, notify
    from .notify_policy import get_policy, render

    rows = {r["source"]: r for r in conn.execute("SELECT * FROM notifications WHERE state != 'resolved' AND ((source = 'recorder.unreachable' AND subject_id = ?) "
                                                 "OR source = 'nvr.offline')", (PRIMARY,)).fetchall()}
    if len(rows) < 2:
        return
    live = (get_policy(conn, "recorder.unreachable") or {}).get("enabled")

    def weight(r: Any) -> tuple[Any, ...]:
        named = r["source"] == "recorder.unreachable"
        return (bool(live) if named else True, notify.SEVERITY_RANK[r["severity"]], r["state"] == "acknowledged", named)

    other, stays = sorted(rows.values(), key=weight)
    close_quietly(conn, other)
    if other["first_at"] < stays["first_at"]:
        conn.execute("UPDATE notifications SET first_at = ? WHERE id = ?", (other["first_at"], stays["id"]))
    params, name = json.loads(stays["params_json"] or "{}"), health_levels.recorder_name(conn, PRIMARY)
    if stays["source"] == "nvr.offline" and name and params.get("name") != name:  # the same row, now by the recorder's name
        params["name"] = name
        ((params.get("_i18n") or {}).get("keys") or {}).pop("name", None)
        title, body = render("nvr.offline", params)
        conn.execute("UPDATE notifications SET params_json = ?, title = ?, body = ? WHERE id = ?", (json.dumps(params, ensure_ascii=False), title, body, stays["id"]))


def _video_gone(prob: dict[str, Any] | None, silent_for_s: float, th: dict[str, Any]) -> bool:
    """Whether the cameras of a recorder that counts as silent lose their `online`: its video was checked and there is none; nothing can
    prove it (a recorder whose streams are the same service as its API) and WE saw it silent for the whole grace period; or nothing is
    known for CAMERAS_UNPROVEN_S. A viewer cannot open an `unknown` camera, so "not known" alone takes nothing from the wall at once."""
    if prob is None or prob["video"] == "failed":
        return True
    if prob["video"] == "ok":
        return False
    return silent_for_s >= (th["offline_after_min"] * 60 if prob["video"] == "unproven" else CAMERAS_UNPROVEN_S)


def _marked_cameras(conn: sqlite3.Connection) -> dict[str, list[str]]:
    """recorder id -> the cameras whose status we set to `unknown` (CAMERAS_KEY)."""
    try:
        stored = json.loads(get_setting(conn, CAMERAS_KEY) or "{}")
    except (ValueError, sqlite3.Error):
        stored = {}
    return {str(k): [str(x) for x in v] for k, v in stored.items() if isinstance(v, list)} if isinstance(stored, dict) else {}


def _follow_cameras(conn: sqlite3.Connection, st: RecState, marked: dict[str, list[str]], *, gone: bool, plays: bool, th: dict[str, Any], now: dt.datetime) -> None:
    """RECORDER-DOWN-2641: `cameras.status` is written by a successful discovery only, so the cameras of a recorder that died stayed
    `online` from the last good one. `gone` (the silence counts and its video is gone, _video_gone): its `online` cameras become `unknown`
    - not `offline`: nothing says the cameras themselves failed, and one dead recorder is not sixteen camera alerts. Which ones is kept
    in the database (`marked`), so they are put back as they were when its video is proven (`plays`) while its API is still silent, in
    this process or the next. When it answers again the fresh channel reading gives the status back at once, and the next discovery
    (asked for now) settles the rest. A camera with a stream address of its own does not depend on the recorder, and one that a discovery
    saw online DURING the silence (the recorder answers some queries only) keeps that word until the next discovery is overdue.

    No camera change has a push of its own: the walls and the kiosk read the camera list once a minute, and see it there."""
    from . import autosync

    rid, stamp = st.recorder_id, iso_utc(now)
    if gone:
        began = dt.datetime.fromtimestamp(st.quiet_from or now.timestamp(), dt.timezone.utc)
        overdue = now - dt.timedelta(seconds=autosync.INTERVAL_S + 120)
        ids = [str(r[0]) for r in conn.execute("SELECT id FROM cameras WHERE recorder_id = ? AND status = 'online' AND (last_seen_at IS NULL OR last_seen_at < ?) "
                                               "AND id NOT IN (SELECT camera_id FROM camera_stream_sources)", (rid, max(iso_utc(began), iso_utc(overdue)))).fetchall()]
        conn.executemany("UPDATE cameras SET status = 'unknown', updated_at = ? WHERE id = ?", [(stamp, i) for i in ids])
        if ids or rid not in marked:
            marked[rid] = sorted({*marked.get(rid, []), *ids})
        return
    if rid not in marked:
        return
    if st.reachable:
        for row in conn.execute("SELECT id, channel FROM cameras WHERE recorder_id = ? AND status = 'unknown'", (rid,)).fetchall():
            connected = channel_connected(rid, int(row["channel"]), now.timestamp(), th["interval_s"])
            if connected is not None:
                conn.execute("UPDATE cameras SET status = ?, updated_at = ? WHERE id = ?", ("online" if connected else "offline", stamp, row["id"]))
        autosync.PERIODIC.last = 0.0  # the janitor's next pass runs the discovery (and the stream sync with it)
    elif plays:
        conn.executemany("UPDATE cameras SET status = 'online', updated_at = ? WHERE id = ? AND recorder_id = ? AND status = 'unknown'", [(stamp, i, rid) for i in marked[rid]])
    else:
        return
    marked.pop(rid, None)


# ---------------------------------------------------------------- the poller

def _connections(conn: sqlite3.Connection, settings: Settings, only: str | Collection[str] | None = None) -> list[tuple[str, str | None, Any]]:
    """(recorder id, its saved name, adapter) of every recorder that can be read now (or of `only` these): ready, not removed or disabled,
    and its connection can be built. The one list of what the poller reads and of what is "not read yet" (`_unread`). No device I/O."""
    from ..recorder_scope import ready_ids
    from .recorders import registry

    out: list[tuple[str, str | None, Any]] = []
    names = {}
    try:
        names = {r["id"]: (r["name"], r["enabled"], r["removed_at"]) for r in conn.execute("SELECT id, name, enabled, removed_at FROM recorders").fetchall()}
    except sqlite3.OperationalError:
        pass
    for rid in ready_ids(settings):
        if only and rid not in ((only,) if isinstance(only, str) else only):
            continue
        meta = names.get(rid)
        if meta and (meta[2] or meta[1] == 0):
            continue  # removed or disabled
        try:
            out.append((rid, meta[0] if meta else None, registry.adapter_for(conn, settings, rid)))
        except Exception:  # noqa: BLE001 - one connection that cannot be built never stops the others (its card says "not known")
            log.debug("recorder %s: its connection cannot be built", rid, exc_info=True)
    return out


def _targets(db: Database, settings: Settings, only: str | Collection[str] | None = None) -> list[tuple[str, str, str, Any]]:
    """(recorder id, name, vendor, adapter) for every recorder of `_connections`, built under a short read connection (no device I/O)."""
    out = []
    with db.connection(mode="read", label="recorder_health.targets") as conn:
        for rid, name, adapter in _connections(conn, settings, only):
            if hasattr(adapter, "health_zone"):
                adapter.health_zone = _zone_of(conn, rid)
            if hasattr(adapter, "channel_map"):  # NN5: Frigate's synthetic channel numbers are the cameras table's
                from .recorders import frigate_io

                adapter.channel_map = frigate_io.channel_map(conn, rid)
            out.append((rid, name or rid, getattr(adapter, "vendor", ""), adapter))
    return out


def _zone_of(conn: sqlite3.Connection, rid: str) -> str | None:
    """The recorder's IANA zone (recorders.time_zone), else the installation's; None when neither can be read."""
    from .recorder_clock import recorder_zones

    try:
        fallback = site_zone_name(conn)
    except sqlite3.Error:  # a settings table that cannot be read: the clock is not judged
        return None
    return recorder_zones(conn, [rid], fallback).get(rid) or None


def probe(rid: str, name: str, vendor: str, adapter: Any, now_ts: float | None = None) -> RecState:
    """One recorder: `health()` (reachability, latency), then `read_health()` when the adapter declares it. Read-only."""
    from . import nvr

    st = state_of(rid)
    st.name, st.vendor = name, vendor
    try:
        detail = bool(adapter.capabilities().health_detail)
    except Exception:  # noqa: BLE001
        detail = False
    st.detail_supported = detail
    t0 = time.monotonic()
    with nvr.deadline(30.0):
        try:
            h = adapter.health()
            online, error, model, firmware = h.online, h.error, h.model, h.firmware
        except ApiError as exc:
            online, error, model, firmware = False, exc.code, None, None
        latency = int((time.monotonic() - t0) * 1000)
        reading = None
        if online and detail:
            try:
                reading = adapter.read_health()
            except ApiError as exc:
                online, error = False, exc.code
    record(st, reachable=bool(online), error=error, latency_ms=latency if online else None, reading=reading, now_ts=now_ts or _now_ts(),
           model=model, firmware=firmware)
    return st


def poll_once(db: Database, settings: Settings, only: str | Collection[str] | None = None, *, video: bool = True) -> int:
    targets = _targets(db, settings, only)
    try:
        _recall(db, [t[0] for t in targets])
    except sqlite3.Error:  # the readings stand; a silence then counts from its first failed check
        log.exception("recorder health: the open alerts could not be read")
    if only is None:
        ids = {t[0] for t in targets}
        with _LOCK:
            for rid in [r for r in STORE if r not in ids]:
                STORE.pop(rid, None)  # removed, disabled, no connection: `close_gone` closes its rows
    for rid, name, vendor, adapter in targets:
        try:
            probe(rid, name, vendor, adapter)
        except Exception:  # noqa: BLE001 - one recorder never stops the others
            log.exception("recorder health probe %s failed", rid)
    if video:
        try:
            _check_video(db, settings, [t[0] for t in targets])
        except Exception:  # noqa: BLE001 - the evidence is missing, the readings stand
            log.exception("recorder video check failed")
    return len(targets)


def _recall(db: Database, ids: list[str]) -> None:
    """What the open alerts say about the recorders that were not read yet since the start: when one of them fails its first check, that is
    the outage the alert is about (`record`). Only those: an alert can also be open while the recorder answers (its alert stream alone is
    down), and then a silence of two minutes is a new one, with its grace period."""
    with db.connection(mode="read", label="recorder_health.alerts") as conn:
        alerts = open_alerts(conn)
    for rid in ids:
        st = state_of(rid)
        if st.checked_at is None:
            st.alert = alerts.get(rid)


def _check_video(db: Database, settings: Settings, ids: list[str]) -> None:
    """RECORDER-DOWN-2641: does the video of the recorders whose API is silent play? After the probes, so a dead recorder never delays the
    reading of the others; no database connection during the requests (services/video_evidence.check)."""
    from ..capabilities import go2rtc_url
    from . import go2rtc, media_reach, video_evidence

    with _LOCK:
        quiet = [rid for rid in ids if (st := STORE.get(rid)) is not None and st.reachable is False and st.fails >= VIDEO_CHECK_AFTER]
        answering = [rid for rid, st in STORE.items() if st.reachable]
    quiet = sorted((rid for rid in quiet if video_evidence.check_due(rid)), key=video_evidence.last_checked)
    if not quiet or not go2rtc_url(settings) or media_reach.REACH.unreachable(settings):
        return
    streams: dict[str, list[str]] = {}
    with db.connection(mode="read", label="recorder_health.video") as conn:
        for rid in quiet:
            # a camera already known to be off proves nothing; one with a stream address of its own is not the recorder's video
            rows = conn.execute("SELECT channel FROM cameras WHERE recorder_id = ? AND enabled = 1 AND status <> 'offline' "
                                "AND id NOT IN (SELECT camera_id FROM camera_stream_sources) ORDER BY channel", (rid,)).fetchall()
            streams[rid] = [go2rtc.stream_name(rid, int(r["channel"]), "sub") for r in rows]
        # a camera of every recorder that answers, then a second one of each: is it the video service that gives no picture?
        rows = conn.execute("SELECT recorder_id, channel, ROW_NUMBER() OVER (PARTITION BY recorder_id ORDER BY last_seen_at DESC, channel) AS n FROM cameras WHERE enabled = 1 "
                            "AND status = 'online' AND id NOT IN (SELECT camera_id FROM camera_stream_sources) ORDER BY n, recorder_id LIMIT 2000").fetchall()
        reference = [go2rtc.stream_name(str(r["recorder_id"]), int(r["channel"]), "sub") for r in rows if r["n"] <= 2 and str(r["recorder_id"]) in answering]
    until = time.monotonic() + VIDEO_BUDGET_S
    for rid in quiet:
        if time.monotonic() >= until:
            break  # the next pass takes the rest (the one that waited longest goes first)
        word = video_evidence.check(settings, rid, streams[rid], reference=reference, until=until)
        st = state_of(rid)
        if st.was_blocking is False and word == "unknown":
            st.was_blocking = None  # it was asked and nothing confirms the old "its video plays": the usual rule judges again
        log.info("recorder %s does not answer; a picture from its streams: %s", rid, word)


def check_now(db: Database, settings: Settings) -> bool:
    """The health screen's "check now": one pass over the recorders, at most every CHECK_NOW_MIN_S. False when skipped. Without the video
    checks: a person waits for this request, and they can take a minute (the poller makes them)."""
    if time.monotonic() - _CHECKED["at"] < CHECK_NOW_MIN_S and _CHECKED["at"]:
        return False
    _CHECKED["at"] = time.monotonic()
    poll_once(db, settings, video=False)
    return True


def _pass_interval(db: Database, settings: Settings) -> float:
    with db.connection(mode="read", label="recorder_health.interval") as conn:
        th = thresholds(conn)
    _PASS["grace_s"] = th["offline_after_min"] * 60.0
    return th["interval_s"]


def _undecided() -> list[str]:
    """The recorders that failed a check and whose silence is not judged yet: it does not count so far, or its video check waits for the
    second one. A long `interval_s` must not stretch the configured minutes to three intervals."""
    from . import video_evidence

    now_ts = _now_ts()
    with _LOCK:
        down = [(rid, st.alert is None and (st.fails < OFFLINE_MIN_CHECKS or now_ts - (st.down_since or now_ts) < _PASS["grace_s"]))
                for rid, st in STORE.items() if st.reachable is False]
    return [rid for rid, early in down if early or video_evidence.pending(rid)]


def _pass(db: Database, settings: Settings) -> None:
    """One turn of the poller: every recorder when the interval is over, else only the undecided ones."""
    if _PASS["full_at"] and time.monotonic() < _PASS["full_at"] - 0.5:
        early = _undecided()
        if early:
            poll_once(db, settings, only=early)
        return
    t0 = time.monotonic()
    poll_once(db, settings)
    _PASS.update(full_at=0.0, took_s=time.monotonic() - t0)


def _wait_after(interval: float) -> float:
    """The wait after a turn: to the next full pass, or RECHECK_S while a recorder is undecided."""
    now = time.monotonic()
    if not _PASS["full_at"]:
        _PASS["full_at"] = now + interval
    left = max(1.0, _PASS["full_at"] - now)
    return min(left, RECHECK_S) if _undecided() else left


# CR-HEALTH-POLLERS: the shared thread shape (services/poller.py); name, switch, first wait and pass are as they were
POLLER = PeriodicWorker(name="recorder-health", env_flag="SW_RECORDER_HEALTH", first_delay=15.0,
                        tick=lambda db, settings: _pass(db, settings), interval=_pass_interval, wait_after=_wait_after,
                        default_interval=THRESHOLDS["interval_s"][0], log=log, what="recorder health")


# ---------------------------------------------------------------- the health screen

def _section(state: str, **kw: Any) -> dict[str, Any]:
    return {"state": state, **kw}


def view(conn: sqlite3.Connection, settings: Settings, now_ts: float | None = None) -> list[dict[str, Any]]:
    """One entry per monitored recorder for GET /recorder-health. Section states: ok | warn | error | unknown | off (the vendor
    does not report it). Names only, never an address. A recorder with cameras that nobody can read (no connection can be built for it)
    is listed too, as not known."""
    from ..mode import is_ha_only
    from ..recorder_scope import ready_ids

    now_ts = now_ts or _now_ts()
    th = thresholds(conn)
    cams = _cameras_by_recorder(conn)
    with _LOCK:
        states = {k: v for k, v in STORE.items()}
    try:
        names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM recorders WHERE removed_at IS NULL").fetchall()}
    except sqlite3.OperationalError:
        names = {}
    off = switched_off(conn)
    ids = [rid for rid in ready_ids(settings)] + [rid for rid in states if rid not in ready_ids(settings) and rid not in off]
    if not is_ha_only(settings):
        ids += [rid for rid in sorted(_unread(conn, settings)[1]) if rid not in ids and rid in cams]
    out = []
    for rid in ids:
        st = states.get(rid)
        if st is None:
            out.append({"id": rid, "name": names.get(rid) or rid, "status": "unknown", "checked_at": None, "detail_supported": False,
                        "api": _section("unknown"), "disks": None, "recording": None, "channels": None, "clock": None, "certificate": None})
            continue
        out.append(_recorder_view(st, th, now_ts, cams.get(rid, {}), names.get(rid), judge=lambda r: _problem(settings, conn, r)))
    _mark_rebooting(conn, out, cams, now_ts)
    return out


def _mark_rebooting(conn: sqlite3.Connection, out: list[dict[str, Any]], cams: dict[str, dict[int, Any]], now_ts: float) -> None:
    """BULK-REBOOT-2631: a recorder inside the window of a reboot Arx sent (itself, or some of its cameras) carries `rebooting`
    {recorder, until, cameras: [{channel, name, until}]} so the screen says "rebooting" instead of showing the outage as a fault. Only
    set while a window is open (the key is absent otherwise)."""
    from . import reboot_window

    exp = reboot_window.expected(conn, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    if not exp:
        return
    for entry in out:
        rid = str(entry["id"])
        rec_until = exp.recorder(rid)
        down = []
        for ch, row in sorted(cams.get(rid, {}).items()):
            until = exp.camera(str(row["id"]))
            if until is not None and rec_until is None:
                down.append({"channel": ch, "name": _camera_name(row, ch), "until": reboot_window.until_iso(until)})
        if rec_until is None and not down:
            continue
        ends = [u for u in (exp.camera(str(r["id"])) for r in cams.get(rid, {}).values()) if u is not None]
        latest = max(ends + ([rec_until] if rec_until is not None else []))
        entry["rebooting"] = {"recorder": rec_until is not None, "until": reboot_window.until_iso(latest), "cameras": down}


def _problem(settings: Settings, conn: sqlite3.Connection, recorder_id: str) -> dict[str, Any]:
    """HEALTH-WARN-2620: is a recorder's API failure blocking? (services/health_levels.recorder_problem; never raises)"""
    from . import health_levels

    try:
        return health_levels.recorder_problem(settings, conn, recorder_id)
    except Exception:  # noqa: BLE001 - the screen never fails because of it; unknown = as before (an error)
        return {"blocking": True, "video": "unknown", "settled": False, "since": None, "error": None}


_iso = iso_from_epoch_or_none  # CR-TIMEUTIL-2436 (04:F14): the shared helper under this module's name, same text


def _recorder_view(st: RecState, th: dict[str, Any], now_ts: float, cams: dict[int, Any], name: str | None, judge: Any = None) -> dict[str, Any]:
    is_fresh = fresh(st, th["interval_s"], now_ts)
    prob = judge(st.recorder_id) if (judge is not None and is_fresh and st.reachable is False) else None
    if not is_fresh:
        api = _section("unknown", latency_ms=None, error=None)
    elif st.reachable is False and prob is not None and not prob["blocking"]:
        # HEALTH-WARN-2620 (owner 10.12): the API does not answer, its video plays or is not judged yet - a warning that says which
        api = _section("warn", latency_ms=None, error=st.error, text=silence_text("recorder_health", prob), degraded=True, since=_iso(st.down_since),
                       **({"action": act} if (act := error_action(st.error, st.vendor)) else {}))
    elif st.reachable is False:
        down = prob is not None and silence_word(prob) == "down"
        api = _section("error", latency_ms=None, error=st.error, text=silence_text("recorder_health", prob) if down else error_text(st.error),
                       since=_iso(st.down_since), **({"down": True} if down else {}),
                       **({"action": act} if (act := error_action(st.error, st.vendor)) else {}))
    else:
        slow = (st.latency_ms or 0) > th["latency_ms"]
        api = _section("warn" if slow else "ok", latency_ms=st.latency_ms, error=None)
    r = st.reading if (st.detail_supported and is_fresh and st.reachable) else None
    off = None if st.detail_supported else _section("off")
    disks = recording = channels = clock = cert = off
    if r is not None:
        recording_ok = True
        if r.channels is not None:
            watched = [c for c in r.channels if (cams.get(c.channel) is not None and cams[c.channel]["enabled"]) or not cams]
            stopped, exception = [], []
            for c in watched:
                if c.connected is False or c.record_state is None:
                    continue
                nm = _camera_name(cams.get(c.channel), c.channel)
                if c.record_state == "exception":
                    exception.append({"channel": c.channel, "name": nm})
                elif c.record_state == "idle" and camera_continuous(th, st.recorder_id, cams[c.channel]["id"] if cams.get(c.channel) is not None else None) and now_ts - st.idle_since.get(c.channel, now_ts) >= th["recording_gap_min"] * 60:
                    stopped.append({"channel": c.channel, "name": nm, "since": _iso(st.idle_since.get(c.channel))})
            rec_n = sum(1 for c in watched if c.record_state == "recording")
            reported = [c for c in watched if c.record_state is not None and c.connected is not False]
            recording_ok = not stopped and not exception
            recording = _section("error" if exception else "warn" if stopped else "ok" if reported else "unknown", recording=rec_n, watched=len(reported),
                                 stopped=stopped, exception=exception, continuous=continuous(th, st.recorder_id),
                                 expected=sum(1 for c in reported if camera_continuous(th, st.recorder_id, cams[c.channel]["id"] if cams.get(c.channel) is not None else None)))
            down = [{"channel": c.channel, "name": _camera_name(cams.get(c.channel), c.channel)} for c in watched if c.connected is False]
            known = [c for c in watched if c.connected is not None]
            channels = _section("warn" if down else "ok" if known else "unknown", total=len(known), connected=sum(1 for c in known if c.connected), disconnected=down)
        elif "recording" in r.errors or "channels" in r.errors:
            recording = channels = _section("unknown")
        if r.disks is not None:
            bad = [d for d in r.disks if d.state in BAD_DISK]
            free = sum(d.free_mb or 0 for d in r.disks)
            total = sum(d.total_mb or 0 for d in r.disks)
            pct = round(free * 100 / total, 1) if total else None
            days = fill_projection(list(st.samples))
            full = pct is not None and pct < 1
            filling = days is not None and th["disk_fill_days"] and days < th["disk_fill_days"]
            state = "error" if bad or r.disk_alarms else "warn" if filling or (full and not recording_ok) else "ok"
            disks = _section(state, items=[{"ref": d.ref, "state": d.state, "text": DISK_TEXT.get(d.state, d.state), "total_mb": d.total_mb, "free_mb": d.free_mb} for d in r.disks],
                             free_mb=free, total_mb=total, free_pct=pct, full=full, fill_days=days, alarms=list(r.disk_alarms))
        elif "disks" in r.errors:
            disks = _section("unknown")
        if r.clock_drift_s is not None:
            d = r.clock_drift_s
            clock = _section("warn" if abs(d) > th["clock_drift_s"] else "ok", drift_s=d, sync=r.clock_sync)
        else:
            clock = _section("unknown")
        if r.certificate and r.certificate.get("not_after"):
            left = cert_days_left(str(r.certificate["not_after"]), now_ts)
            cert = _section("error" if left is not None and left <= 0 else "warn" if left is not None and left < th["cert_days"] else "ok",
                            not_after=r.certificate.get("not_after"), days_left=None if left is None else int(left), self_signed=r.certificate.get("self_signed"))
        else:
            cert = None  # not a pinned HTTPS connection: nothing to show
    elif st.detail_supported:
        disks = recording = channels = clock = _section("unknown")
        cert = None
    events = events_section(st.recorder_id)
    parts = [api] + [p for p in (disks, recording, channels, clock, cert, events) if p]
    states = [p["state"] for p in parts]
    status = "error" if "error" in states else "warn" if "warn" in states else "unknown" if api["state"] == "unknown" else "ok"
    return {"id": st.recorder_id, "name": name or st.name or st.recorder_id, "vendor": st.vendor, "status": status, "checked_at": _iso(st.checked_at),
            "detail_supported": st.detail_supported, "model": st.model, "firmware": st.firmware,
            "api": api, "disks": disks, "recording": recording, "channels": channels, "clock": clock, "certificate": cert,
            "events": events,
            "vendor_details": (r.details if r is not None and getattr(r, "details", None) else None)}


# SEC-2590-FIXES (security review 2.59 finding 1): the events row of a recorder that takes its alarms by push, in the owner's words
EVENT_TEXTS = {
    "push_silent": ("לא מתקבלים אירועים מהמקליט; בדקו את הגדרת שרת ההתראות במקליט ואת מיפוי הפורט",
                    "No events are arriving from the recorder; check the alarm server setting on the recorder and the port mapping"),
    # SEC-2590-FIXES finding 2: the push listener refused connections for load (too many at once, or too fast) in the last minutes
    "push_limited": ("שרת ההתראות דחה חיבורים בגלל עומס בדקות האחרונות; ייתכן שהתראות מהמקליט לא התקבלו",
                     "The alarm server refused connections because of load in the last few minutes; alarms from the recorder may not have arrived"),
    # RECORDER-DOWN-2641: a recorder whose API does not answer (silence_word) - never a word about recordings nobody can check
    "api_ok": ("המקליט לא עונה לשאילתות, אבל הווידאו החי שלו נבדק ופועל. אם הוא מקליט יהיה אפשר לדעת רק כשיחזור לענות",
               "The recorder does not answer queries, but its live video was checked and plays. Whether it is recording can be known only when it answers again"),
    "api_unknown": ("המקליט לא עונה לשאילתות. עדיין לא ידוע אם הווידאו שלו פועל", "The recorder does not answer queries. It is not known yet whether its video works"),
    "down": ("המקליט מנותק: אין ממנו וידאו חי, וייתכן שהוא לא מקליט. יש לבדוק באתר את החשמל ואת הרשת",
             "The recorder is disconnected: no live video from it, and it may not be recording. Check its power and network on site"),
}
register_texts("recorder_health", EVENT_TEXTS)
PUSH_SILENT = "push_silent"  # = services/recorders/provision_events.PUSH_SILENT


def events_section(recorder_id: str) -> dict[str, Any] | None:
    """SEC-2590-FIXES finding 1: how a recorder's alarms reach Arx, for a recorder that takes them by push (None otherwise): `error`
    when its event loop reports `push_silent` (a push-only recorder whose push path is silent - no alarm can arrive; the channel
    poll still reports offline cameras), `ok` otherwise. The live state of this process's event loop, not the poller's reading.
    Codes and counts only, never an address or the token. `text` is a catalogue text (the routes render it in the reader's
    language)."""
    from . import events_ingest
    from .recorders import provision_events as pe

    push = pe.push_health(recorder_id)
    err = (events_ingest.recorder_states().get(recorder_id) or {}).get("last_error")
    if push is None and err != PUSH_SILENT:
        return None
    age = push["last_message_age_s"] if push else None
    limited = int(push["limited"]) if push else 0  # SEC-2590-FIXES finding 2: the listener's load refusals since the start
    if err == PUSH_SILENT:
        # HEALTH-WARN-2620: a missing event channel is a warning (live video and recordings are not affected); the card links the help
        return _section("warn", mode="push", error=PUSH_SILENT, text=t("recorder_health.push_silent"), last_message_age_s=age, limited=limited)
    if push and push["limited_recently"]:
        return _section("warn", mode="push", error="push_limited", text=t("recorder_health.push_limited"), last_message_age_s=age, limited=limited)
    return _section("ok", mode="push", error=None, last_message_age_s=age, limited=limited)


register_reset(__name__, ("STORE", "_LATCH", "_LAST_ACTIVE", "_CHECKED", "_PASS"), reset)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
