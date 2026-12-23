"""Recording proof (RECORDING-PROOF-2640, docs/changes/RECORDING-PROOF-2640.md; owner ideas page 12.12, idea 1): every night, for every
camera, did yesterday record without gaps, and does the recorder keep the number of days promised to the customer.

WHAT IT CHECKS (one row per camera and local day, `recording_proof_days`)
- Gaps: the recordings of yesterday (a local day of the installation's zone - 23 or 25 hours on a DST day) from the recorder's own search
  (services/recordings.search_segments: Hikvision ISAPI search, Provision `SearchByTime`), every kind joined; a hole longer than `gap_min`
  minutes is a gap. A camera expected to record all the time (`continuous`) is judged on every hole; a camera that records on events
  (`events`) only on a day with no recording at all. The expectation is the per-camera / per-recorder choice of recorder health
  (Settings > Health, services/recorder_health.camera_continuous) when one was made, else automatic (PROOF-FIX-2641, `_expectation`): a
  camera is judged by the weaker events check only when nothing speaks for continuous recording - no continuous recording in the answer,
  the day not covered almost fully, most of its recent nights not covered almost fully either, and the recorder's own recording plan of that
  weekday not continuous (`_planned`, read only when nothing else decides: at most one answer per recorder and night). A record type we do
  not know is no evidence either way: alone it gives the weaker check, never an alert every morning for a camera that records on motion.
  Where no plan can be read, a camera of an unknown type that was judged strictly stays so while it keeps losing hours (`strict_so_far`).
- A night that had only the weaker check is counted and said as such everywhere (`weaker_check`): a state of its own on the screen
  (`weaker`), a mark of its own outside the fine days in the certificate, a remark in the building report and in health. "No gaps" and
  "fine" are never claimed for it. A night stored as `events` whose whole unrecorded time is shorter than the gap threshold is proven.
- Days kept: how far back the recorder still holds recordings (Hikvision: the oldest recording of one search page of one result, the
  query the storage screen makes; Provision: the oldest date of `SearchRecordDate`) against the required target (`required_days`, per
  camera in `targets`). Below the target by more than RETENTION_SLACK_DAYS = below. A recorder that keeps few days because it is new is
  `filling` (PROOF-FIX-2641, `still_filling`): its disk has room (a fresh reading of recorder health) and the camera never had an older
  recording on this recorder (a replaced or formatted disk is `below` until the target is met). Not a warning and not an alert, but
  never "kept" either: the certificate and the building report count such a night as below the target and say why.
- Honesty rule (AGENTS: partial coverage is not empty coverage): an answer the recorder marked partial (page cap, a guessed repeated
  autumn hour), a refused or failed read, a vendor without a record search or a recorder that is not connected is `unknown` - never
  "no gaps" and never "kept".

THE LOAD RULE (read-only, spread, the recorder's own limits)
- Only reads: record search, day list, oldest recording. Nothing is written to a device.
- The poller (`POLLER`, one daemon thread) wakes every TICK_S seconds from the check hour on and checks ONE camera per pass, so a
  site of 60 cameras takes about 15 minutes and the recorder never sees two of our searches at once. The searches go through the
  existing locks (Hikvision: one search at a time per process, KNOWN_QUIRKS S2; Provision: one per device).
- After an install or an upgrade the first check waits for the next check hour (PROOF-FIX-2641, `first_check`); "check again now" and a
  night that was already begun do not wait, and a plain restart still catches up a check hour it missed.
- A busy or unreachable recorder (`nvr_busy`, timeouts, no connection) is left alone for a while (RECORDER_HOLD_S, growing per
  attempt) and the camera is tried again, at most MAX_ATTEMPTS times in the night; then its row says `unknown` with the reason.

ALERT AND HEALTH
- Notifications (source `recording.proof`, services/notify_policy.py), PROOF-FIX-2641: one cause on one recorder = one row. The cameras
  below their target are one row per recorder (its name, how many cameras, the lowest one), updated in place without a push while the
  numbers change, resolved when every camera keeps enough days again. A gap is a row of its camera and checked day (the next morning's gap
  is a new alert and yesterday's resolves), except when at least SHARED_GAP_MIN cameras of the recorder share it or more than
  OWN_GAPS_MAX cameras of the recorder have gaps that day: then one row of the recorder and day. Nothing is announced or changed while a
  recorder's night is still being checked. A recorder's row remembers its cameras (`origin.cameras`): it stays while one of them does not
  answer, and a camera of it whose gap turns out to be its own after a second check gets its own row without another message. The
  per-camera rows 2.64.0 opened are taken over (one goes on as the recorder's row, the others close as `superseded`), without a push; an
  alert whose cameras are now `filling` closes the same way: it did not end, so no "all clear". Recipients and channels are the source's
  notification policy (default: the administrators). An `unknown` result keeps the open rows as they are.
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
from bisect import bisect_right
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from typing import Any

from .. import __version__
from ..config import Settings
from ..db import Database, get_setting, set_setting
from ..error_text import tpl
from ..errors import ApiError, field_error
from ..sysnote import note as sysnote
from ..test_reset import register_reset
from .poller import PeriodicWorker
from .timeutil import UTC, iso_utc, local_day_bounds, nvr_wall_to_utc, parse_utc, utc_to_nvr_wall, zone

log = logging.getLogger("smplwise.recording_proof")

SOURCE = "recording.proof"
SETTING_KEY = "recording_proof.settings"
FIRST_KEY = "recording_proof.first_check"  # {"version", "at"}: when this version's poller first ran (PROOF-FIX-2641, `first_check`)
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
# PROOF-FIX-2641
FULL_DAY_SHARE = 0.97         # a day recorded at least this much is a continuous camera's day, whatever the recorder calls the recordings
HABIT_NIGHTS = 7              # ... and so is the next day of a camera most of whose nights of the last week were
PLAN_SLACK_S = 60             # a plan whose day ends at 23:59:59 covers the whole day
FILLING = "filling"           # the retention state of a recorder that is still filling; stored as `below` + error FILLING_MARK (no table
FILLING_MARK = "still_filling"  # change; a version before 2.64.1 reads the stricter `below`), read back by `_row`
NOT_KEPT = ("below", FILLING)  # the target was not kept that night
WEAKER = "weaker"             # the state of a camera whose newest night had only the weaker events check (`weaker_check`)
DISK_FULL_PCT = 1.0           # less free space than this = full (recorder health's own rule)
DISK_FRESH_S = 6 * 3600       # a disk reading older than this says nothing
OLDEST_MOVED_S = 3600         # the oldest recording is newer by more than this than on an earlier night = the recorder deleted some
SWEEP_QUIET_S = 1200          # a recorder's night with cameras missing is over when no camera of it was checked for this long
SHARED_GAP_MIN = 3            # this many cameras of one recorder with the same gap = one alert of the recorder
SHARED_GAP_TOL_S = 600        # "the same gap": it starts and ends within this many seconds
OWN_GAPS_MAX = 5              # more cameras of one recorder than this with gaps of their own on one day = one alert of the recorder too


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
    retention_state: str = "unknown"  # ok | below | filling | unknown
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
    """One word for a camera's newest result: warn (a gap or below the target), ok, filling (no gap, the recorder is still filling), weaker
    (the target is kept, but gaps within the day were not checked), unknown."""
    if row is None:
        return "unknown"
    if row["gap_state"] == "gap" or row["retention_state"] == "below":
        return "warn"
    if row["gap_state"] == "ok" and row["retention_state"] == FILLING:
        return FILLING
    if row["gap_state"] == "ok" and row["retention_state"] == "ok":
        return WEAKER if weaker_check(row) else "ok"
    return "unknown"


def recorded_fully(recorded_s: int | None, day_s: int) -> bool:
    return day_s > 0 and (recorded_s or 0) >= FULL_DAY_SHARE * day_s


def weaker_check(row: dict[str, Any]) -> bool:
    """PROOF-FIX-2641: the night had only the events check ("was anything recorded at all") and may hide a gap: more time than the gap
    threshold is unrecorded. A night stored as `events` (2.64.0 judged a timed camera so) with less than that is proven gap-free."""
    if row["expect"] != "events" or row["gap_state"] != "ok":
        return False
    return row["recorded_s"] is None or row["day_s"] - row["recorded_s"] > row["gap_min"] * 60


# ---------------------------------------------------------------- the device reads (one camera)

class Retry(Exception):
    """A read the recorder could not answer now (busy, timeout, no connection): try the camera again later."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _expectation(rh: dict[str, Any], cam: Any, segments: list[Any], full_day: bool = False, habit: bool = False,
                 planned: Callable[[], bool | None] = lambda: None, so_far: bool = False) -> str:
    """PROOF-FIX-2641 (D2): the choice of recorder health, else the strict check whenever something says that the camera records all the
    time: the recorder's own plan (`planned`), a continuous recording, a day recorded almost fully (`full_day`), or recent nights that were
    (`habit`: a ten-hour hole must not turn it into an events camera). None of them speaks against another, so the plan is asked last: it
    costs a device read. A record type we do not know (`unknown`) says nothing: without other evidence the night gets the weaker check and
    is counted and worded as such (`weaker_check`); recordings._kind logs the type. Only when no plan can be read either (`planned` gives
    None) a camera that was judged strictly until now stays so (`so_far`): its own holes must not end the check that finds them."""
    from . import recorder_health

    mode = (rh.get(recorder_health.CAMERA_KEY) or {}).get(str(cam["id"]))
    if mode in recorder_health.CAMERA_MODES:
        return "continuous" if mode == "continuous" else "events"
    if recorder_health.continuous(rh, str(cam["recorder_id"])):
        return "continuous"
    kinds = {getattr(s, "kind", "unknown") for s in segments}
    if full_day or habit or "continuous" in kinds:
        return "continuous"
    plan = planned()
    if plan or (plan is None and so_far and (not kinds or "unknown" in kinds)):
        return "continuous"
    return "events"


def plan_continuous(track: Any, weekday: int) -> bool:
    """The recorder's plan records this weekday (0 = Monday) all day long and only continuously (`blocks` of nvr.TrackSchedule; the track's
    default mode says nothing about what is recorded). A day that is planned for some hours only does not count."""
    from .nvr_schedule import _day_index, _split_action
    from .recordings import KIND_BY_TYPE

    spans: list[tuple[float, float]] = []
    for b in track.blocks:
        d0, t0, t1 = _day_index(b["day"]), b["start"] or "00:00:00", b["end"] or "24:00:00"
        if not b["record"] or d0 is None:
            continue
        d1 = _day_index(b["end_day"])
        whole = d1 in (None, d0) and t0 == t1 == "00:00:00"  # how the lab's recorder writes a whole day (storage.schedule_summary)
        for day, begin, end in [(d0, t0, "24:00:00")] if whole else _split_action(d0, t0, d1, t1):
            if day != weekday:
                continue
            if KIND_BY_TYPE.get(str(b["mode"]).upper()) != "continuous":
                return False
            try:
                spans.append((_seconds(begin), _seconds(end)))
            except ValueError:
                return False
    return coverage_gaps(spans, 0.0, 86400.0)[0] >= 86400 - PLAN_SLACK_S


def _seconds(clock: str) -> float:
    h, m, s = (int(x) for x in clock.split(":"))
    return float(h * 3600 + m * 60 + s)


def _planned(rs: Settings, cam: Any, day: dt.date, attempt: int) -> bool | None:
    """Whether the recorder's own plan records this camera continuously on that weekday; None = no plan to read (another vendor, a refusal, no
    track). Every camera of the recorder is in the one answer, kept for the night. A recorder that does not answer now puts the camera
    off (Retry), except on its last attempt and after MAX_ATTEMPTS failed reads of the night: then the plan is not known."""
    from . import nvr
    from .recorders import vendor_io

    rid = str(cam["recorder_id"] or "")
    if vendor_io.handles(rs) or not cam["main_track"]:
        return None
    with _LOCK:
        known = _PLANS.get(rid)
        if known is None or known["day"] != day.isoformat():
            known = _PLANS[rid] = {"day": day.isoformat(), "tracks": None, "failed": 0}
    if known["tracks"] is None and known["failed"] < MAX_ATTEMPTS:
        try:
            known["tracks"] = {t.track_id: t for t in nvr.record_schedules(rs)}
        except Exception as exc:  # noqa: BLE001 - an unreadable plan is missing evidence, never a failed night
            code = exc.code if isinstance(exc, ApiError) else type(exc).__name__
            known["failed"] = known["failed"] + 1 if code in RETRYABLE else MAX_ATTEMPTS
            log.info("recording proof: the recording plan of recorder %s was not read (%s)", rid, code)
            if attempt < MAX_ATTEMPTS and known["failed"] < MAX_ATTEMPTS:
                raise Retry(code) from None
    track = (known["tracks"] or {}).get(int(cam["main_track"]))
    return None if track is None else plan_continuous(track, day.weekday())


def continuous_habit(conn: sqlite3.Connection, camera_id: str, day: dt.date) -> bool:
    """Most of the camera's answered nights of the week before `day` were recorded almost fully. The evidence is what was recorded, never
    the earlier judgement (a camera moved to events recording loses the habit within the week); a day without any recording says nothing."""
    rows = conn.execute("SELECT recorded_s, day_s FROM recording_proof_days WHERE camera_id = ? AND day >= ? AND day < ? AND gap_state <> 'unknown' "
                        "AND recorded_s > 0", (camera_id, (day - dt.timedelta(days=HABIT_NIGHTS)).isoformat(), day.isoformat())).fetchall()
    return sum(recorded_fully(r["recorded_s"], r["day_s"]) for r in rows) * 2 > len(rows)


def strict_so_far(conn: sqlite3.Connection, camera_id: str, day: dt.date) -> bool:
    """The camera was judged strictly until now: on its last answered night that was not recorded fully, with a full day or a gap within the
    week before `day`. Its habit (`continuous_habit`) wears off after about four nights with a hole; this does not, so the alerts go on. A
    single full day of an events camera does not start it. It ends after a week with neither a full day nor a gap."""
    rows = conn.execute("SELECT expect, gap_state, recorded_s, day_s FROM recording_proof_days WHERE camera_id = ? AND day >= ? AND day < ? "
                        "AND gap_state <> 'unknown' ORDER BY day DESC", (camera_id, (day - dt.timedelta(days=HABIT_NIGHTS)).isoformat(), day.isoformat())).fetchall()
    full = [recorded_fully(r["recorded_s"], r["day_s"]) for r in rows]
    last = next((r for r, f in zip(rows, full, strict=True) if not f), None)
    return last is not None and last["expect"] == "continuous" and (any(full) or any(r["gap_state"] == "gap" for r in rows))


def disk_has_room(recorder_id: str, now: dt.datetime) -> bool:
    """The recorder's working disks have free space, by a fresh reading of recorder health. No reading = no: "still filling" needs proof."""
    from . import recorder_health

    st = recorder_health.STORE.get(recorder_id)
    if st is None or st.reading is None or not st.reading.disks or st.reading_at is None or abs(now.timestamp() - st.reading_at) > DISK_FRESH_S:
        return False
    disks = [d for d in st.reading.disks if d.state != "missing" and d.state not in recorder_health.BAD_DISK]
    total = sum(d.total_mb or 0 for d in disks)
    return total > 0 and sum(d.free_mb or 0 for d in disks) * 100 / total >= DISK_FULL_PCT


def _had_older(conn: sqlite3.Connection, res: DayResult) -> bool:
    """The camera had an older recording on this recorder on any night we know (also the same night's result before "check again now"): the
    recorder deletes already (a full disk, a setting that keeps fewer days than the target), or its disk was replaced or formatted."""
    first = conn.execute("SELECT MIN(oldest_at) FROM recording_proof_days WHERE camera_id = ? AND recorder_id = ? AND day <= ?",
                         (res.camera_id, res.recorder_id, res.day)).fetchone()[0]
    if not first or not res.oldest_at:
        return False
    try:
        return _instant(res.oldest_at) - _instant(str(first)) > OLDEST_MOVED_S
    except ValueError:
        return False


def _instant(text: str) -> float:
    """Unix seconds of an oldest-recording value: an instant (Hikvision) or a local date (Provision)."""
    return _ts(text if "T" in text else f"{text}T00:00:00Z")


def still_filling(conn: sqlite3.Connection, res: DayResult, now: dt.datetime) -> bool:
    """PROOF-FIX-2641 (D11): the camera keeps fewer days than the target only because the recorder has not been recording for longer."""
    return res.retention_state == "below" and bool(res.oldest_at) and disk_has_room(res.recorder_id, now) and not _had_older(conn, res)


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


def check_camera(settings: Settings, cam: Any, day: dt.date, tz_name: str, th: dict[str, Any], rh: dict[str, Any], now: dt.datetime,
                 habit: bool = False, so_far: bool = False, attempt: int = MAX_ATTEMPTS) -> DayResult:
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
    recorded, _holes = coverage_gaps([(_ts(s.start_at), _ts(s.end_at)) for s in found.segments], lo.timestamp(), hi.timestamp())
    expect = _expectation(rh, cam, found.segments, recorded_fully(recorded, res.day_s), habit, lambda: _planned(rs, cam, day, attempt), so_far)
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
    if d["retention_state"] == FILLING:
        d["retention_state"], d["error"] = "below", FILLING_MARK
    marks = ",".join("?" * len(_COLS))
    updates = ", ".join(f"{c} = excluded.{c}" for c in _COLS[2:])
    conn.execute(f"INSERT INTO recording_proof_days({', '.join(_COLS)}) VALUES ({marks}) ON CONFLICT(camera_id, day) DO UPDATE SET {updates}",
                 tuple(d[c] for c in _COLS))


def _row(r: sqlite3.Row) -> dict[str, Any]:
    d = dict(r)
    if d.get("error") == FILLING_MARK and d.get("retention_state") == "below":
        d["retention_state"], d["error"] = FILLING, None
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
_PLANS: dict[str, dict[str, Any]] = {}             # recorder id -> the recording plan read for a night {day, tracks | None, failed}
_LOCK = threading.Lock()


def reset() -> None:
    """Tests: forget every retry, hold, forced re-check and pass."""
    with _LOCK:
        _TRIES.clear()
        _RECORDER_HOLD.clear()
        _PLANS.clear()
        _FORCE.update({"day": None, "since": None, "asked": 0.0})
        _PASS.update({"at": None, "day": None})


def check_day(now: dt.datetime, tz_name: str, check_hour: int, forced: bool = False) -> dt.date | None:
    """The local day the sweep checks now: yesterday, once the local hour reached the check hour (or at once when forced)."""
    local = now.astimezone(zone(tz_name))
    if local.hour < check_hour and not forced:
        return None
    return local.date() - dt.timedelta(days=1)


def first_check(conn: sqlite3.Connection, now: dt.datetime, tz_name: str, check_hour: int) -> tuple[bool, bool]:
    """PROOF-FIX-2641 (D11): (wait, mark). `wait`: this version runs for the first time and its first check hour has not come yet - an install
    or an upgrade at two in the afternoon does not check (and alert) at once. `mark`: the version's first run is not stored yet
    (`_mark_first_check`). A night that has results already is finished whatever the version, and a plain restart never waits."""
    try:
        m = json.loads(get_setting(conn, FIRST_KEY) or "{}")
    except ValueError:
        m = {}
    m = m if isinstance(m, dict) else {}
    known = m.get("version") == __version__
    day = check_day(now, tz_name, 0, forced=True)
    if day is not None and conn.execute("SELECT 1 FROM recording_proof_days WHERE day = ? LIMIT 1", (day.isoformat(),)).fetchone() is not None:
        return False, not known
    if not known:
        return True, True
    try:
        return bool(m.get("at")) and now < parse_utc(_next_check(parse_utc(str(m["at"])), tz_name, check_hour)), False
    except ValueError:
        return False, False


def _mark_first_check(conn: sqlite3.Connection, now: dt.datetime) -> None:
    set_setting(conn, FIRST_KEY, json.dumps({"version": __version__, "at": iso_utc(now)}))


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
    under a short write connection. Returns how many cameras were checked (0 while off, before the check hour, while the first check of a new
    version waits for its check hour, or when the night is done)."""
    now = now or _now()
    with db.connection(mode="read", label="recording_proof.targets") as conn:
        th = load(conn)
        if not th["enabled"]:
            return 0
        tz_name = _site_zone(conn)
        wait, mark = first_check(conn, now, tz_name, th["check_hour"])
        day = None if wait else check_day(now, tz_name, th["check_hour"])
        yesterday = check_day(now, tz_name, 0, forced=True)
        if _FORCE["day"] is not None and yesterday is not None:
            if _FORCE["day"] != yesterday.isoformat():
                _FORCE.update({"day": None, "since": None})  # the forced day is over: back to the check hour
            else:
                day = yesterday  # "check again now": yesterday at once, whatever the hour
        from . import recorder_health

        rh = recorder_health.thresholds(conn)
        targets = pending(conn, th, day, now.timestamp())[:limit] if day is not None else []
        habits = {str(c["id"]): (continuous_habit(conn, str(c["id"]), day), strict_so_far(conn, str(c["id"]), day)) for c in targets} if day is not None else {}
    if mark:
        with db.connection(label="recording_proof.first_check") as conn:
            _mark_first_check(conn, now)
    if day is None:
        return 0
    _PASS.update({"at": iso_utc(now), "day": day.isoformat()})
    done = 0
    for cam in targets:
        key = (str(cam["id"]), day.isoformat())
        with _LOCK:
            t = _TRIES.setdefault(key, _Try())
            t.attempts += 1
            attempt = t.attempts
        try:
            res = check_camera(settings, cam, day, tz_name, th, rh, now, *habits[key[0]], attempt=attempt)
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
            if still_filling(conn, res, now):
                res.retention_state = FILLING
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
        _PLANS.clear()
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


def gap_note(row: dict[str, Any], gaps: list[tuple[float, float]] | None = None) -> Any:
    """A camera's gaps of one day in words; `gaps`: only these of them (the rest are the recorder's alert)."""
    if row["expect"] == "events" or (row["recorded_s"] == 0):
        return sysnote("recproof.nothing", day=_dm(row["day"]))
    if gaps and len(gaps) < len(row["gaps"]):
        return sysnote("recproof.gap", day=_dm(row["day"]), longest=_hours(int(max(e - s for s, e in gaps))), n=len(gaps))
    return sysnote("recproof.gap", day=_dm(row["day"]), longest=_hours(row["longest_gap_s"]), n=len(row["gaps"]))


def current_rows(conn: sqlite3.Connection, now: dt.datetime, tz_name: str) -> dict[str, dict[str, Any]]:
    """camera id -> its newest row that may still be judged (at most STALE_DAYS old)."""
    today = now.astimezone(zone(tz_name)).date()
    return newest_rows(conn, (today - dt.timedelta(days=STALE_DAYS)).isoformat())


# ---- PROOF-FIX-2641 (D11): one cause on one recorder = one row

@dataclass
class _Cause:
    """Something to say now: the signal (its dedupe key is set), the open per-camera rows of 2.64.0 it takes the place of, and the open row
    of the recorder that already told about this camera's gap (`part_of`)."""
    signal: Any
    replaces: list[str] = field(default_factory=list)
    part_of: str | None = None


def _cam_key(cid: str, part: str) -> str:
    return f"{SOURCE}:{cid}:{part}"


def _rec_key(rid: str, part: str) -> str:
    return f"{SOURCE}:rec:{rid}:{part}"


def group_gaps(by_cam: dict[str, list[tuple[float, float]]]) -> tuple[set[str], list[tuple[float, float]], dict[str, list[tuple[float, float]]]]:
    """(the cameras that share a gap, each shared gap (the longest of its cameras), camera -> the gaps that are its own). A gap is shared when
    at least SHARED_GAP_MIN cameras have one that starts and ends within SHARED_GAP_TOL_S of it. A camera with no gap listed keeps its entry."""
    items = sorted((s, e, cid) for cid, gaps in by_cam.items() for s, e in gaps)
    starts = [i[0] for i in items]
    taken: set[int] = set()
    cams: set[str] = set()
    shared: list[tuple[float, float]] = []
    for i, (s, e, _cid) in enumerate(items):
        if i in taken:
            continue
        near = [j for j in range(i, bisect_right(starts, s + SHARED_GAP_TOL_S)) if j not in taken and abs(items[j][1] - e) <= SHARED_GAP_TOL_S]
        who = {items[j][2] for j in near}
        if len(who) < SHARED_GAP_MIN:
            continue
        taken.update(near)
        cams |= who
        shared.append(max(((items[j][0], items[j][1]) for j in near), key=lambda g: (g[1] - g[0], -g[0])))
    own: dict[str, list[tuple[float, float]]] = {cid: [] for cid in by_cam if cid not in cams}
    for i, (s, e, cid) in enumerate(items):
        if i not in taken:
            own.setdefault(cid, []).append((s, e))
    return cams, shared, own


def _sweep_over(ids: list[str], have: dict[str, dict[str, Any]], now: dt.datetime) -> bool:
    """The recorder's night has been checked: every camera has its result of the newest day, or the cameras still missing are not being
    checked any more (nothing for SWEEP_QUIET_S). Before that its numbers change with every camera: nothing is announced, changed or closed."""
    if not have:
        return False
    day = max(r["day"] for r in have.values())
    since = _FORCE["since"] if _FORCE["day"] == day else None  # "check again now": the results of before it are on their way out
    if all(cid in have and have[cid]["day"] == day and not (since and have[cid]["checked_at"] < since) for cid in ids):
        return True
    last = max(r["checked_at"] for r in have.values())
    return (now - parse_utc(max(last, since or last))).total_seconds() > SWEEP_QUIET_S


def _was_below(conn: sqlite3.Connection, cids: list[str]) -> bool:
    """One of these cameras (the recorder does not answer for them now) was below its target when it last answered."""
    for cid in cids:
        r = conn.execute("SELECT * FROM recording_proof_days WHERE camera_id = ? AND retention_state <> 'unknown' ORDER BY day DESC LIMIT 1", (cid,)).fetchone()
        if r is not None and _row(r)["retention_state"] == "below":
            return True
    return False


def _recorder_gap_note(day: str, rows: list[dict[str, Any]], shared: list[tuple[float, float]], mixed: bool) -> Any:
    n = len(rows)
    if all(r["recorded_s"] == 0 for r in rows):
        return sysnote("recproof.rec_nothing", n=n, day=_dm(day))
    if mixed or len(shared) != 1:
        return sysnote("recproof.rec_gaps", n=n, day=_dm(day), longest=_hours(max(r["longest_gap_s"] or 0 for r in rows)))
    return sysnote("recproof.rec_gap", n=n, day=_dm(day), longest=_hours(int(shared[0][1] - shared[0][0])))


def _recorder_below_note(below: list[tuple[str, dict[str, Any]]]) -> Any:
    """`below`: (camera name, row). The lowest = the smallest part of its own target."""
    name, row = min(below, key=lambda x: ((x[1]["days_kept"] or 0) / max(1, x[1]["target_days"]), x[0]))
    words = {"camera": name, "days": _days(row["days_kept"]), "target": row["target_days"]}
    return sysnote("recproof.rec_below", n=len(below), **words) if len(below) > 1 else sysnote("recproof.rec_below_one", **words)


def names_of(conn: sqlite3.Connection, ids: list[str]) -> list[str]:
    return sorted(_name(r) for r in conn.execute(f"SELECT alias, name_source, channel FROM cameras WHERE id IN ({','.join('?' * len(ids))})", ids).fetchall())


def lowest_note(conn: sqlite3.Connection, ids: list[str], day: str) -> Any:
    """`_recorder_below_note` about these cameras alone, from their results up to `day`; None when none of them is below its target there."""
    marks = ",".join("?" * len(ids))
    rows = conn.execute(f"SELECT p.*, c.alias, c.name_source, c.channel FROM recording_proof_days p JOIN cameras c ON c.id = p.camera_id WHERE p.camera_id IN ({marks}) AND p.day <= ? "
                        "ORDER BY p.day", (*ids, day)).fetchall()
    last = {r["camera_id"]: r for r in rows}
    below = [(_name(r), _row(r)) for r in last.values()]
    below = [x for x in below if x[1]["retention_state"] == "below"]
    return _recorder_below_note(below) if below else None


def _members(row: Any) -> set[str]:
    """The cameras an open row of a recorder is about (`origin.cameras`)."""
    try:
        cams = json.loads(row["origin_json"] or "{}").get("cameras")
    except (ValueError, AttributeError):
        return set()
    return {str(c) for c in cams} if isinstance(cams, list) else set()


def _causes(conn: sqlite3.Connection, rid: str, cams: list[dict[str, Any]], rows: dict[str, dict[str, Any]], open_rows: dict[str, Any], active: set[str],
            ended: set[str], now: dt.datetime) -> list[_Cause]:
    """What one recorder has to say. Open keys that cannot be judged now go into `active` (they stay as they are); open keys whose condition is
    not a fault any more but did not end either go into `ended` (closed as `superseded`, without an "all clear")."""
    from . import notify
    from .health_levels import recorder_name

    ids = [str(c["id"]) for c in cams]
    names = {str(c["id"]): _name(c) for c in cams}
    have = {cid: rows[cid] for cid in ids if cid in rows}
    if not _sweep_over(ids, have, now):
        heads = (_rec_key(rid, ""), *(_cam_key(cid, "") for cid in ids))
        active.update(k for k in open_rows if k.startswith(heads))
        return []
    title = recorder_name(conn, rid) or sysnote("recproof.recorder")
    out: list[_Cause] = []

    def say(key: str, detail: Any, day: str, who: set[str], replaces: list[str] | None = None) -> None:
        """One row of the recorder about the cameras `who`."""
        out.append(_Cause(notify.Signal(SOURCE, "system", rid, dedupe_key=key, params={"name": title, "detail": detail},
                                        origin={"recorder_id": rid, "day": day, "cameras": sorted(who)}, link=LINK, place=title),
                          [k for k in replaces or [] if k in open_rows]))

    # gaps: per checked day. A camera that does not answer keeps its own row and the recorder's row it is part of
    silent = {cid for cid in ids if cid not in have or have[cid]["gap_state"] == "unknown"}
    heads = tuple(_cam_key(cid, "gap:") for cid in silent)
    active.update(k for k in open_rows if k.startswith(heads))
    told = {k: _members(r) for k, r in open_rows.items() if k.startswith(_rec_key(rid, "gap:"))}
    active.update(k for k, who in told.items() if who & silent)
    by_day: dict[str, dict[str, list[tuple[float, float]]]] = {}
    for cid, r in have.items():
        if r["gap_state"] == "gap":
            by_day.setdefault(r["day"], {})[cid] = [(_ts(g[0]), _ts(g[1])) for g in r["gaps"]]
    for day, by_cam in by_day.items():
        many, shared, own = group_gaps(by_cam)
        mixed = len(own) > OWN_GAPS_MAX
        if mixed:
            many, own = set(by_cam), {}
        rec = _rec_key(rid, f"gap:{day}")
        if many:
            say(rec, _recorder_gap_note(day, [have[c] for c in sorted(many)], shared, mixed), day, many,
                [_cam_key(c, f"gap:{day}") for c in ids if c in many and c not in own])
        for cid, gaps in own.items():
            key = _cam_key(cid, f"gap:{day}")
            part_of = rec if key not in open_rows and cid in told.get(rec, ()) else None
            if part_of and not many and rec in active:
                continue  # the recorder's row stays (one of its cameras does not answer) and speaks for this camera too
            out.append(_Cause(notify.Signal(SOURCE, "camera", cid, dedupe_key=key, params={"name": names[cid], "detail": gap_note(have[cid], gaps)},
                                            origin={"camera_id": cid, "day": day}, link=LINK, place=names[cid]), part_of=part_of))

    # days kept: one row of the recorder until every camera keeps its target
    key = _rec_key(rid, "retention")
    quiet = [cid for cid in ids if cid not in have or have[cid]["retention_state"] == "unknown"]
    low = {cid for cid, r in have.items() if r["retention_state"] == "below"}
    if low:
        below = [(names[cid], have[cid]) for cid in ids if cid in low]
        say(key, _recorder_below_note(below), max(r["day"] for _n, r in below), low, [_cam_key(c, "retention") for c in ids if c in low or c in quiet])
    else:
        kept = [k for k in (key, *(_cam_key(c, "retention") for c in quiet)) if k in open_rows]
        if kept and _was_below(conn, quiet):
            active.update(kept)
    # a recorder that turns out to be still filling did not recover: its row closes without an "all clear"
    filling = {cid for cid, r in have.items() if r["retention_state"] == FILLING}
    ended.update(k for k in (_cam_key(c, "retention") for c in filling) if k in open_rows)
    if not low and key in open_rows and key not in active and _members(open_rows[key]) & filling:
        ended.add(key)
    return out


def _says_other(row: sqlite3.Row, signal: Any) -> bool:
    """The open row's words (a name, a number) or its cameras are not the signal's any more."""
    try:
        old = json.loads(row["params_json"] or "{}")
    except ValueError:
        old = {}
    return any(str(old.get(k) or "") != str(v) for k, v in signal.params.items()) or _members(row) != set(signal.origin.get("cameras") or ())


def _bring_up_to_date(conn: sqlite3.Connection, cause: _Cause, open_rows: dict[str, sqlite3.Row], goes_on: bool, handed: set[str]) -> None:
    """The open rows of one cause become one row with today's words, without a push: the row of its key is updated in place; without one, the
    oldest per-camera row it replaces (an unanswered one first) goes on as the recorder's; the others close as `superseded`. A camera's own
    gap that was told as part of a recorder's row (`part_of`): that row goes on as the camera's, and a second camera (or any, while the
    recorder's row itself `goes_on`) gets a quiet copy of it."""
    from . import notify

    key = cause.signal.dedupe_key
    old = [open_rows[k] for k in cause.replaces if k != key]
    if key in open_rows:
        if _says_other(open_rows[key], cause.signal):
            notify.hand_over(conn, open_rows[key]["id"], cause.signal)
    elif old:
        first = min(old, key=lambda r: (r["state"] != "open", r["first_at"], r["id"]))
        notify.hand_over(conn, first["id"], cause.signal)
        old.remove(first)
    elif cause.part_of:
        nid = open_rows[cause.part_of]["id"]
        if goes_on or cause.part_of in handed:
            notify.split_off(conn, nid, cause.signal)
        else:
            notify.hand_over(conn, nid, cause.signal)
            handed.add(cause.part_of)
    for r in old:
        _supersede(conn, r)


def _supersede(conn: sqlite3.Connection, row: sqlite3.Row) -> None:
    """Close an open row that another one replaces, or whose condition is no fault any more: without a message."""
    from . import notify

    notify.emit_full(conn, notify.Signal(SOURCE, row["subject_kind"], row["subject_id"], dedupe_key=row["dedupe_key"], resolve=True,
                                         params={"resolution": "superseded"}))


def tick(conn: sqlite3.Connection, now: dt.datetime) -> dict[str, int]:
    """Every recorder's newest results -> the open rows of `recording.proof`: `_causes` says what is true, `_bring_up_to_date` changes the open
    rows in place, `reconcile` announces the new ones and resolves the ended ones. Off: nothing is due or active, so every open row
    resolves. A recorder whose night is still being checked, or an `unknown` part, keeps its open rows (not judged)."""
    from .notify_policy import get_policy
    from .notify_sources import held, reconcile

    ts = now.timestamp()
    th = load(conn)
    due: dict[str, Any] = {}
    active: set[str] = set()
    if th["enabled"]:
        pol = get_policy(conn, SOURCE) or {}
        hold = int(pol.get("after_s") or 0)
        open_rows = {r["dedupe_key"]: r for r in conn.execute("SELECT * FROM notifications WHERE source = ? AND state != 'resolved'", (SOURCE,)).fetchall()}
        rows = current_rows(conn, now, _site_zone(conn))
        excluded = set(th[EXCLUDED_KEY])
        by_rec: dict[str, list[dict[str, Any]]] = {}
        for cam in _cameras(conn):
            if str(cam["id"]) not in excluded:
                by_rec.setdefault(str(cam["recorder_id"]), []).append(cam)
        for rid, cams in by_rec.items():
            ended: set[str] = set()
            causes = _causes(conn, rid, cams, rows, open_rows, active, ended, now)
            said = {c.signal.dedupe_key for c in causes}
            if _rec_key(rid, "retention") not in said | active:
                held(_rec_key(rid, "retention"), False, hold, ts)  # forget its start
            handed: set[str] = set()
            for c in causes:
                key = c.signal.dedupe_key
                active.add(key)
                if not held(key, True, hold, ts) or not pol.get("enabled", True):
                    active.update(c.replaces)  # not announced (yet): the rows it will replace stay
                    active.update(k for k in (c.part_of,) if k)
                    continue
                due[key] = c.signal
                _bring_up_to_date(conn, c, open_rows, c.part_of in said, handed)
            for k in ended:
                _supersede(conn, open_rows[k])
    return reconcile(conn, SOURCE, due, active, now)


# ---------------------------------------------------------------- the screen and health

def summary_counts(conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, int] | None:
    """Cheap counts for the health summary and report (None while switched off): cameras with a gap, below the target, still filling and
    weaker (the weaker check only) - neither is a warning -, unknown, ok."""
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
    out = {"gap": 0, "below": 0, "warn": 0, "ok": 0, FILLING: 0, WEAKER: 0, "unknown": 0, "cameras": 0}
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


def view(conn: sqlite3.Connection, now: dt.datetime | None = None, hidden: frozenset[str] = frozenset()) -> dict[str, Any]:
    """GET /recording-proof: the settings that shape the check, the night's progress and per camera its newest result (names, states,
    numbers; the screen puts them in words). REPORTS-SCOPE-2660: the cameras in `hidden` (a deny takes them away from the reader,
    services/access.denied_cameras) are left out of the list and of every count and the progress; `hidden` says how many."""
    now = now or _now()
    th = load(conn)
    tz_name = _site_zone(conn)
    rows = current_rows(conn, now, tz_name)
    excluded = set(th[EXCLUDED_KEY])
    # the night the screen reports: yesterday once the check hour came, else the night before (still the newest finished one)
    # (the same while the first check after an install or an upgrade waits for its check hour)
    wait, _mark = first_check(conn, now, tz_name, th["check_hour"])
    day = (None if wait else check_day(now, tz_name, th["check_hour"])) or (now.astimezone(zone(tz_name)).date() - dt.timedelta(days=2))
    cams: list[dict[str, Any]] = []
    counts = {"ok": 0, "warn": 0, "unknown": 0, "excluded": 0, "off": 0, "gap": 0, "below": 0, FILLING: 0, WEAKER: 0}
    checked_today = 0
    left_out = 0
    for cam in _cameras(conn):
        cid = str(cam["id"])
        if cid in hidden:
            left_out += 1
            continue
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
        entry["weaker"] = entry["day"] is not None and weaker_check(row)  # also beside "below" or "filling": never "no gaps" for this night
        cams.append(entry)
    total = counts["ok"] + counts["warn"] + counts["unknown"] + counts[FILLING] + counts[WEAKER]
    return {"enabled": th["enabled"], "required_days": th["required_days"], "gap_min": th["gap_min"], "check_hour": th["check_hour"],
            "timezone": tz_name, "day": day.isoformat(), "next_check_at": _next_check(now, tz_name, th["check_hour"]),
            "progress": {"checked": checked_today, "total": total}, "last_pass_at": _PASS["at"], "counts": counts, "cameras": cams, "hidden": left_out}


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


def month_summary(conn: sqlite3.Connection, month: str | None, now: dt.datetime | None = None, hidden: frozenset[str] = frozenset()) -> dict[str, Any]:
    """The month's evidence per camera from the stored nightly rows: days checked, days without a gap, gaps and their length, recorded
    hours, and the days kept against the target (the lowest of the month and the last night's). Finished days only (up to yesterday).
    A camera checked on fewer days than the month has is not "clean": the certificate says how many nights were checked. Nor is a month with
    nights that had only the weaker events check (`events_days`). A night of a recorder that was still filling is below the target
    (`below_days`), and `filling_days` says how many of them - the certificate's own rule (PROOF-FIX-2641).
    REPORTS-SCOPE-2660: the cameras in `hidden` (taken away from the reader by a deny, services/access.denied_cameras) are not listed and
    every total - `clean` included - is counted over the cameras listed only; `totals.hidden` says how many were left out (never which)."""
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
    left_out = sum(1 for cid in by if cid in hidden)
    by = {cid: rows for cid, rows in by.items() if cid not in hidden}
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
            "below_days": sum(r["retention_state"] in NOT_KEPT for r in rows), "events_days": sum(weaker_check(r) for r in rows),
            "filling_days": sum(r["retention_state"] == FILLING for r in rows),
        })
    cams.sort(key=lambda c: (c["name"], c["id"]))
    gaps = sum(c["gaps"] for c in cams)
    below = sum(1 for c in cams if c["below_days"])
    unknown_days = sum(c["days_unknown"] + max(0, days - c["days_checked"]) for c in cams)
    events_days = sum(c["events_days"] for c in cams)
    filling = sum(1 for c in cams if c["filling_days"])
    totals = {"cameras": len(cams), "days": days, "gaps": gaps, "gap_s": sum(c["gap_s"] for c in cams), "below": below, "unknown_days": unknown_days,
              "clean": bool(cams) and days > 0 and gaps == 0 and below == 0 and unknown_days == 0 and events_days == 0,
              "events_days": events_days, "filling": filling, "hidden": left_out}
    return {"month": month, "timezone": tz_name, "first_day": first.isoformat(), "last_day": last.isoformat(), "required_days": th["required_days"],
            "gap_min": th["gap_min"], "cameras": cams, "totals": totals}


register_reset(__name__, ("_TRIES", "_RECORDER_HOLD", "_FORCE", "_PASS", "_PLANS"), reset)  # tests/test_singletons_registered.py
