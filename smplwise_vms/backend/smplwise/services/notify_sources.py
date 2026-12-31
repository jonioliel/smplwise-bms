"""Notification sources of the product itself (CR-018 section 5, S2): health and fault monitors, the WisKey doorbell, schedule runs, bulk and
scene results, backups, the add-on update check, new remote sign-ins and code lockouts, and the emit-able hook for CR-017's automation
failures. HA entities (leak / smoke / gas / CO, doors and windows left open, batteries, unavailable devices, the alarm panel, the doorbell
event entity) are in services/notify_sensors.py; rule alerts are emitted by services/rules.py (S1).

A source only SIGNALS (`notify.emit`). It decides nothing about who is told or how: the source's policy (administrator, notify.manage) and
services/notify_visibility do, and the notifier thread (services/push.PushNotifier) sends after the commit. No source here sends anything.

THREE KINDS OF CALLER
- State monitors (`tick`, every TICK_S on a thread of this module): a condition is read from facts that are already in the database or in
  memory (the health summary, cameras and events, ha_entities, the backups folder) and RECONCILED with the open notifications of its source:
  a condition that holds for the policy's `after_s` and has no open row is announced once; an open row whose condition ended is resolved. A
  restart loses no row (the open rows are the state) and no work is unbounded (every pass has a limit; a network call - the Supervisor's
  update check - runs with no database connection held).
- Edges inside a transaction the caller already holds (a schedule run settled, a bulk finished, a code lockout, the HA state hook): emit on
  that connection; the row commits or rolls back with the caller.
- Edges outside any transaction or on a thread that must not write (the WisKey feed's event loop, a sign-in, the daily backup): `submit()`
  queues the signal and this module's thread writes it - a slow database never stalls a feed or a request.

Every hook is wrapped: a notification problem must never break ingestion, a sign-in, a backup or a state update. Payloads carry names of
devices and places and never a person, a visitor, an image, a `last_access` field or an address.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import queue
import sqlite3
import threading
import time
from typing import Any, Callable, Iterable

from ..config import Settings
from ..db import Database, retry_locked
from .. import __version__
from ..i18n import cat
from ..sysnote import note as sysnote
from . import notify, safety_link, self_update
from .notify_policy import ENDED, get_policy
from .timeutil import iso_utc, parse_utc, zone
from ..test_reset import register_reset

log = logging.getLogger("smplwise.notify")

TICK_S = 30.0            # the monitors' cadence; the instant sources do not wait for it
FIRST_TICK_S = 20.0
MAX_PER_PASS = 100       # announcements one family may make in one pass (a storm of unavailable devices drains over a few passes)
RING_TTL_S = 120         # a doorbell row nobody resolved (the HA event entity has no "ended") closes by itself
STATION_RING_TTL_S = 900  # a WisKey ring whose end was never seen (a dropped feed)
ARM_WATCH_S = 300        # arm / scene requests younger than this are judged
STORAGE_HOLD_S = 7200    # an NVR storage fault the device stopped repeating this long ago is over
BACKUP_STALE_S = 2 * 86400


# ---------------------------------------------------------------- signals from threads that hold no transaction

_SIGNALS: "queue.Queue[notify.Signal]" = queue.Queue(maxsize=1000)
_WAKE: Any = object()  # BACKEND-SAFETY-2435: put by `Monitor.shutdown` so the blocked `get` returns at once; never written


def submit(signal: "notify.Signal") -> bool:
    """Queue a signal for this module's thread to write (never blocks, never raises). False when the queue is full."""
    try:
        _SIGNALS.put_nowait(signal)
    except queue.Full:
        log.warning("notification signal queue full; %s dropped", signal.source)
        return False
    return True


def _take(limit: int) -> list["notify.Signal"]:
    items: list[notify.Signal] = []
    while len(items) < limit:
        try:
            item = _SIGNALS.get_nowait()
        except queue.Empty:
            break
        if item is not _WAKE:
            items.append(item)
    return items


def _drop_wake() -> None:
    """Remove a wake-up item the thread did not consume (it was busy in a pass when shutdown came)."""
    with _SIGNALS.mutex:
        kept = [i for i in _SIGNALS.queue if i is not _WAKE]
        if len(kept) != len(_SIGNALS.queue):
            _SIGNALS.queue.clear()
            _SIGNALS.queue.extend(kept)


def _write_batch(db: Database, items: list["notify.Signal"]) -> int:
    if not items:
        return 0

    def _write() -> None:
        with db.connection(label="notify.signals") as conn:
            for s in items:
                try:
                    conn.execute("SAVEPOINT notify_signal")
                    notify.emit_full(conn, s)
                    conn.execute("RELEASE notify_signal")
                except Exception:  # noqa: BLE001 - one bad signal never costs the others
                    log.exception("notification signal %s failed", s.source)
                    conn.execute("ROLLBACK TO notify_signal")
                    conn.execute("RELEASE notify_signal")

    try:
        retry_locked(_write, what="notification signals", attempts=3, base_s=0.25)
    except Exception:  # noqa: BLE001
        log.exception("notification signals could not be written; %d dropped", len(items))
        return 0
    return len(items)


def flush_signals(db: Database, limit: int = 100) -> int:
    """Write every queued signal in one short transaction (the thread of this module calls it; tests call it directly)."""
    return _write_batch(db, _take(limit))


def safe(fn: Callable[..., Any]) -> Callable[..., Any]:
    """A notification hook never raises into its caller."""
    def wrapper(*a: Any, **k: Any) -> Any:
        try:
            return fn(*a, **k)
        except Exception:  # noqa: BLE001
            log.exception("notification source %s failed", fn.__name__)
            return None

    wrapper.__name__ = fn.__name__
    wrapper.__doc__ = fn.__doc__
    return wrapper


# ---------------------------------------------------------------- the monitor thread

class Monitor:
    """One daemon thread: writes the queued signals the moment they arrive and runs `tick` every TICK_S."""

    def __init__(self) -> None:
        self.thread: threading.Thread | None = None
        self.stop_evt = threading.Event()
        self.db: Database | None = None
        self.settings: Settings | None = None

    @property
    def running(self) -> bool:
        return bool(self.thread and self.thread.is_alive()) and not self.stop_evt.is_set()

    def start(self, db: Database, settings: Settings) -> None:
        if self.running:
            return
        self.db, self.settings = db, settings
        self.stop_evt.clear()
        self.thread = threading.Thread(target=self._loop, name="notify-sources", daemon=True)
        self.thread.start()

    def shutdown(self, timeout: float = 3.0) -> None:
        self.stop_evt.set()
        t = self.thread
        if t is not None and t.is_alive():
            try:  # BACKEND-SAFETY-2435: wake the blocked `get` instead of waiting up to a second for its timeout
                _SIGNALS.put_nowait(_WAKE)
            except queue.Full:
                pass  # a full queue wakes the thread by itself
        if t is not None and t is not threading.current_thread():
            t.join(timeout=timeout)
            if not t.is_alive():
                _drop_wake()

    def _loop(self) -> None:
        assert self.db is not None and self.settings is not None
        next_tick = time.monotonic() + FIRST_TICK_S
        while not self.stop_evt.is_set():
            try:
                first = _SIGNALS.get(timeout=max(0.05, min(1.0, next_tick - time.monotonic())))
            except queue.Empty:
                first = None
            if first is _WAKE:
                first = None
            if self.stop_evt.is_set():
                return
            try:
                if first is not None:
                    _write_batch(self.db, [first, *_take(99)])
                if time.monotonic() >= next_tick:
                    next_tick = time.monotonic() + TICK_S
                    tick(self.db, self.settings)
            except Exception:  # noqa: BLE001 - the monitor never dies on one bad pass
                log.exception("notification monitor pass failed")


MONITOR = Monitor()


def start(db: Database, settings: Settings) -> None:
    MONITOR.start(db, settings)


def shutdown() -> None:
    MONITOR.shutdown()


# ---------------------------------------------------------------- held conditions and the reconcile step

_SINCE: dict[str, float] = {}  # dedupe key -> first time seen active (epoch s): the timer of a condition no database column dates
_since_lock = threading.Lock()


STATUS_HOLD_S = 120  # `cameras.status` waits like the alert, and never longer than this (the alert's own hold may be a day)
JUDGED_FOR_S = 3 * TICK_S  # a check that stopped judging holds no status
_JUDGED: dict[str, float] = {}  # camera id -> when the last check judged it by a fresh reading (replaced whole by every check)


def _judge(judged: dict[str, float]) -> None:
    global _JUDGED
    _JUDGED = judged


def held(key: str, active: bool, hold_s: int, now_ts: float) -> bool:
    """Whether an `active` condition has been active for `hold_s`; an inactive one forgets its start."""
    with _since_lock:
        if not active:
            _SINCE.pop(key, None)
            return False
        t0 = _SINCE.setdefault(key, now_ts)
    return now_ts - t0 >= hold_s


def reset() -> None:
    """Tests: forget every held condition, queued signal and the update-check clock."""
    with _since_lock:
        _SINCE.clear()
    _judge({})
    _take(10_000)
    _UPDATE["checked"] = 0.0
    _HANDLED.clear()


def reconcile(conn: sqlite3.Connection, source: str, due: dict[str, "notify.Signal"], active: set[str], now: dt.datetime, limit: int = MAX_PER_PASS, rises: bool = False) -> dict[str, int]:
    """Make the open notifications of `source` say what is true now.

    `due`    dedupe key -> the signal of a condition that has held long enough to be announced;
    `active` the keys whose condition holds right now (a superset of `due`) or must not be resolved (a sensor that went unavailable while
             wet, a battery between its low and recovered thresholds, a family that cannot be judged this pass).
    A due condition with no open row is announced once (emit); one whose open row is older than the policy's fold window is announced again
    (a daily reminder: the old row is superseded). An open row whose key is not active is resolved. Emits at most `limit` per call.
    `rises`: a condition that got worse while its row was open is told again, at the higher severity (ALERTS-REACH-2820)."""
    out = {"emitted": 0, "resolved": 0}
    pol = get_policy(conn, source) or {}
    window = int(pol.get("dedupe_window_s") or 0)
    open_rows = {r["dedupe_key"]: r for r in conn.execute("SELECT dedupe_key, subject_kind, subject_id, last_at, severity FROM notifications WHERE source = ? AND state != 'resolved'", (source,)).fetchall()}
    if pol.get("enabled", True):
        for key, sig in due.items():
            row = open_rows.get(key)
            worse = rises and row is not None and notify.SEVERITY_RANK[sig.severity or pol.get("severity") or "info"] > notify.SEVERITY_RANK[row["severity"]]
            if row is not None and not worse and not (window and (now - parse_utc(row["last_at"])).total_seconds() > window):
                continue
            if out["emitted"] >= limit:
                break
            sig.dedupe_key = key
            if notify.emit_full(conn, sig).action in ("created", "renotified"):
                out["emitted"] += 1
    for key, row in open_rows.items():
        if key in active or key in due:
            continue
        if notify.emit_full(conn, notify.Signal(source, row["subject_kind"], row["subject_id"], dedupe_key=key, resolve=True)).action == "resolved":
            out["resolved"] += 1
    return out


def _any_row(conn: sqlite3.Connection, key: str) -> bool:
    """A notification with this dedupe key exists in ANY state: an event-like source (an arm request, a scene) that was already told
    about is never told again, even after the row was acknowledged and resolved."""
    return conn.execute("SELECT 1 FROM notifications WHERE dedupe_key = ? LIMIT 1", (key,)).fetchone() is not None


# ---------------------------------------------------------------- the 30 s pass

def tick(db: Database, settings: Settings, now: dt.datetime | None = None) -> dict[str, Any]:
    """One monitor pass: health items, camera and NVR faults, backups, the update check, arm / scene results, entity conditions, doorbell
    expiry. One write transaction per group; a failing group is logged and skipped, never the others."""
    from . import ha_sync, health_report, notify_sensors

    now = now or notify.now_utc()
    out: dict[str, Any] = {"signals": flush_signals(db)}
    backups = _backup_facts(settings)  # the backups folder is read here, never under a database connection

    def group(name: str, fn: Callable[[], Any]) -> None:
        try:
            out[name] = fn()
        except Exception:  # noqa: BLE001
            log.exception("notification monitor group %s failed", name)

    def health() -> Any:
        with db.connection(mode="read", label="notify.health.read") as conn:
            summary = health_report.summary(settings, conn)
        with db.connection(label="notify.health") as conn:
            return health_tick(conn, summary, backups, now, settings)

    def cameras() -> Any:
        with db.connection(label="notify.faults") as conn:
            return {**cameras_tick(conn, now, settings), **storage_tick(conn, now)}

    def sensors() -> Any:
        with db.connection(label="notify.sensors") as conn:
            return notify_sensors.scan(conn, bool(ha_sync.STATE.connected), now)

    def actions() -> Any:
        with db.connection(label="notify.actions") as conn:
            return action_results(conn, now)

    def sweeps() -> Any:
        with db.connection(label="notify.sweeps") as conn:
            return {**ring_expiry(conn, now), **backup_resolution(conn, backups)}

    def recorders() -> Any:
        from . import recorder_health  # CR-026: the poller's readings -> recorder.* notifications (no device I/O here)

        with db.connection(label="notify.recorders") as conn:
            return recorder_health.tick(conn, now, settings)  # HEALTH-WARN-2620: settings judge a non-blocking outage

    group("health", health)
    group("faults", cameras)
    group("sensors", sensors)
    group("actions", actions)
    group("sweeps", sweeps)
    def camera_images() -> Any:
        from . import camera_image_health  # CAMHEALTH091: the sampler's results -> camera.image notifications (no device I/O here)

        with db.connection(label="notify.camera_images") as conn:
            return camera_image_health.tick(conn, now)

    def camera_sources() -> Any:
        from . import camera_sources as csrc  # CAMERA-STREAM-SOURCES-2410: a failing manual source -> camera.source (no device I/O here)

        with db.connection(label="notify.camera_sources") as conn:
            return csrc.tick(conn, now)

    def recording_proof() -> Any:
        from . import recording_proof as rproof  # RECORDING-PROOF-2640: the night's stored results -> recording.proof (no device I/O here)

        with db.connection(label="notify.recording_proof") as conn:
            return rproof.tick(conn, now)

    def morning() -> Any:
        from . import notify_morning  # ALERTS-MORNING-2820: what the quiet hours held back and is still open, in one message

        with db.connection(label="notify.morning") as conn:
            return notify_morning.tick(conn, now)

    group("morning", morning)
    def was_down() -> Any:
        from . import was_down as down  # SYSTEM-DOWN-2820: from when until when the system did not run

        with db.connection(label="notify.was_down") as conn:
            return down.tick(conn, settings.data_dir, dt.datetime.fromtimestamp(health_report.STARTED, dt.timezone.utc), now)

    group("was_down", was_down)
    group("recorders", recorders)
    group("camera_images", camera_images)
    group("camera_sources", camera_sources)
    group("recording_proof", recording_proof)
    group("update", lambda: update_tick(db, settings, now.timestamp()))
    return out


# ---------------------------------------------------------------- health, NVR, backups

# summary() item ids that mean the system itself is unwell (CR section 5). The NVR has its own source; these are `system.health`.
# I18N-SYSNOTES-2630: each text is a system note (smplwise/sysnote_text.py `health.<id>`; its value is the Hebrew it always was) - the
# notification stores its key beside the Hebrew and an English reader gets its English.
HEALTH_ITEMS = {"ha": sysnote("health.ha"), "go2rtc": sysnote("health.go2rtc"), "discovery": sysnote("health.discovery"), "thumbnails": sysnote("health.thumbnails"),
                # HEALTH-GO2RTC-2430: the video service did not answer for the administrator's delay (HEALTH-GO2RTC-FOLLOWUP-2431:
                # media.video_notice_after_min, 15 minutes by default - not the policy's after_s); resolved when it answers again
                "video_service": sysnote("health.video_service"),
                # SEC-2590-FIXES finding 1: the first recorder is push-only and its push path is silent (health_report.summary)
                "nvr_push": sysnote("health.nvr_push"),
                # HEALTH-WARN-2620: the first recorder's API does not answer while its video plays (a warning: a normal notice)
                "nvr_api": sysnote("health.nvr_api"),
                # ALERTS-REACH-2820: the disk of this server. It was on the screens only, and a full disk also stops new notifications from being saved
                "storage": sysnote("health.storage")}


BLIND_BACK_S = 300  # the connection to the detectors is back when it stayed so long


def _backup_facts(settings: Settings) -> dict[str, Any]:
    from . import backup as backup_svc, health_report

    try:
        items = backup_svc.own(backup_svc.list_backups(settings))
    except Exception:  # noqa: BLE001 - read before the groups of `tick`: a fault here would take the whole pass with it
        log.exception("the list of the backups could not be read for the notifications")
        return {"known": False}
    if items:
        return {"known": True, "none": False, "age_s": health_report._age_s(items[0]["created_at"]),
                "newest_at": next((b["created_at"] for b in items if not b.get("missing_parts")), None)}
    return {"known": True, "none": True, "age_s": None, "uptime_s": time.time() - health_report.STARTED}


def health_tick(conn: sqlite3.Connection, summary: dict[str, Any], backups: dict[str, Any], now: dt.datetime, settings: Settings | None = None) -> dict[str, dict[str, int]]:
    """`nvr.offline` for the NVR item in `error`, `system.health` for the items of HEALTH_ITEMS that are unwell (warn or error: Home Assistant
    and go2rtc are `warn` while disconnected), `backup.stale` for a backup older than two days (or none after two days of running)."""
    ts = now.timestamp()
    items = {i["id"]: i for i in summary.get("items", [])}
    res: dict[str, dict[str, int]] = {}
    # BULK-REBOOT-2631: while the first recorder is inside the window of a reboot Arx sent, its "not answering" items are expected
    from ..recorder_scope import PRIMARY as _PRIMARY
    from . import reboot_window

    primary_rebooting = reboot_window.expected(conn, now).recorder(_PRIMARY) is not None
    expected_down = {"nvr", "nvr_api", "nvr_push"} if primary_rebooting else set()

    def run(source: str, conds: list[tuple[notify.Signal, bool]], holds: dict[str, int] | None = None, keep: bool = False, keep_id: str | None = None) -> None:
        hold = int((get_policy(conn, source) or {}).get("after_s") or 0)
        due: dict[str, notify.Signal] = {}
        active: set[str] = set()
        for sig, on in conds:
            key = notify.dedupe_key_of(sig)
            if on or keep or sig.subject_id == keep_id:
                active.add(key)
            if held(key, on, (holds or {}).get(sig.subject_id, hold), ts) and sig.subject_id not in expected_down:
                due[key] = sig
        res[source] = reconcile(conn, source, due, active, now, rises=True)

    nvr = items.get("nvr")
    # RECORDER-DOWN-2641: one announcement per root cause, in both directions. The first recorder that does not answer is announced by
    # name by `recorder.unreachable` (services/recorder_health.tick, which in turn waits while an `nvr.offline` is open); this one speaks
    # when that did not - the recorder answers its queries but its alert stream is down, or that source is switched off
    from . import recorder_health

    gone = recorder_health.close_gone(conn, settings)
    recorder_health.one_alert(conn)  # an older version could open both
    # a first recorder that was switched off is no fault (the summary of this pass may be from a moment before); without a connection
    # that can be built its alert stream is still a fault, but nobody can see it answer: then the row ends without "it is back"
    nvr_down = bool(nvr and nvr["status"] == "error") and _PRIMARY not in recorder_health.switched_off(conn)
    if _PRIMARY in gone and not nvr_down:
        for row in conn.execute("SELECT source, subject_kind, subject_id, dedupe_key FROM notifications WHERE source = 'nvr.offline' AND state != 'resolved'").fetchall():
            recorder_health.close_quietly(conn, row)
    if conn.execute("SELECT 1 FROM notifications WHERE source = 'recorder.unreachable' AND subject_id = ? AND state != 'resolved' AND severity != 'info' LIMIT 1",
                    (_PRIMARY,)).fetchone() is not None:
        expected_down = expected_down | {"nvr"}
    told = (get_policy(conn, "recorder.unreachable") or {}).get("enabled") or conn.execute("SELECT 1 FROM notifications WHERE source = 'nvr.offline' AND state != 'resolved' LIMIT 1").fetchone()
    if recorder_health.silent(_PRIMARY) and told:
        # ... and the two nameless notices of `system.health` about the same silence, whatever its severity
        expected_down = expected_down | {"nvr_api", "nvr_push"}
    run("nvr.offline", [(notify.Signal("nvr.offline", "system", "nvr", params={"name": (nvr or {}).get("recorder_name") or sysnote("health.the_recorder")}),
                         nvr_down)],
        # "it is back" needs a check that found it answering: the item also goes away while its silence is judged anew, when its video
        # plays after all, and at a restart of Arx before the first check
        keep=recorder_health.silent(_PRIMARY) or _PRIMARY in recorder_health.awaited(conn, settings))
    # HEALTH-GO2RTC-FOLLOWUP-2431 (owner 11.11): the video service item waits the ADMINISTRATOR's delay (media.video_notice_after_min, 15 min by
    # default) instead of the policy's after_s, and its text lists the video services last found (services/video_services, cache only)
    from . import video_services

    suffix = video_services.notice_suffix()
    texts = {**HEALTH_ITEMS, "video_service": cat(HEALTH_ITEMS["video_service"], suffix) if suffix else HEALTH_ITEMS["video_service"]}
    # RECORDER-ALERT-LINK-2630: "no events from the recorder" links to the push-setup steps of its recorder (the health tab opens them;
    # a web push's "open" lands there too); every other item keeps the default link (#/system/diagnostics)
    from ..recorder_scope import PRIMARY
    from .health_levels import push_help_link

    links = {"nvr_push": push_help_link((items.get("nvr_push") or {}).get("recorder_id") or PRIMARY)}
    # ALERTS-REACH-2820 (owner 25.12), SAFETY-LINK-SHIFT-2870: the platform has been away for 15 minutes, and detectors of danger report through it. That is an
    # alert of its own, critical, so it rings in quiet hours too, and the notice "the platform is disconnected" is not told beside it. It is back only after
    # some minutes without the item: a connection of a moment neither begins the count again nor ends the alert. The summary has no item of a platform that is
    # connected, nor of one that was not tried yet (after a restart)
    link = get_policy(conn, safety_link.SOURCE) or {}
    ha = items.get("ha")
    away = bool(ha and ha["status"] in ("warn", "error"))
    back = held("system.health:ha_back", not away, BLIND_BACK_S, ts)
    counting = "system.health:blind" in _SINCE and not back  # only a platform that was seen away begins to count
    blind = held("system.health:blind", away or counting, int(link.get("after_s") or 0), ts) and away and safety_link.exists(conn)
    sig = notify.Signal(safety_link.SOURCE, safety_link.RULE, safety_link.SUBJECT)
    key = notify.dedupe_key_of(sig)
    res[safety_link.SOURCE] = reconcile(conn, safety_link.SOURCE, {key: sig} if blind else {}, set() if back else {key}, now)
    if (blind and link.get("enabled")) or conn.execute("SELECT 1 FROM notifications WHERE dedupe_key = ? AND state != 'resolved'", (key,)).fetchone():
        expected_down = expected_down | {"ha"}
        for row in conn.execute("SELECT source, subject_kind, subject_id, dedupe_key FROM notifications WHERE source = 'system.health' AND subject_id = 'ha' AND state != 'resolved'").fetchall():
            recorder_health.close_quietly(conn, row)
    # opened before 2.87, when the alert was a rise of this notice: it ends as it did
    rang = not back and conn.execute("SELECT 1 FROM notifications WHERE source = 'system.health' AND subject_id = 'ha' AND severity = 'critical' AND state != 'resolved' LIMIT 1").fetchone() is not None
    # HEALTH-WARN-2620 (owner 10.12): a warning is a normal notice (severity info) in the bell, an error keeps the policy's severity
    run("system.health", [(notify.Signal("system.health", "system", iid, params={"name": text}, link=links.get(iid),
                                         severity="info" if items.get(iid) and items[iid]["status"] == "warn" else None),
                           bool(items.get(iid) and items[iid]["status"] in ("warn", "error"))) for iid, text in texts.items()],
        holds={"video_service": video_services.notice_after_min(conn) * 60}, keep_id="ha" if rang else None)
    stale = False
    text = sysnote("health.backup_old")
    if backups.get("known"):
        if backups.get("none"):
            stale, text = backups.get("uptime_s", 0) > BACKUP_STALE_S, sysnote("health.backup_none")
        else:
            stale = (backups.get("age_s") or 0) > BACKUP_STALE_S
    run("backup.stale", [(notify.Signal("backup.stale", "system", "backups", params={"name": text}), stale)])
    return res


def _camera_name(row: sqlite3.Row) -> str:
    return str(row["alias"] or row["name_source"] or f"ערוץ {row['channel']}")


def settled_status(camera_id: str, stored: str, found: str) -> str:
    """The status a discovery may store for a camera it knows (MAP-LIVE-STATE-2820). While the minute check judges the camera by a fresh
    reading of its recorder, the check alone moves it between online and offline: the discovery's `found` is one more look, without the
    hold, and would blink against the alert. A camera nobody judges (no fresh reading, disabled, the monitor stopped) takes `found`."""
    judged = _JUDGED.get(camera_id)
    if judged is None or stored not in ("online", "offline"):
        return found
    return stored if abs(notify.now_utc().timestamp() - judged) <= JUDGED_FOR_S else found


def _store_status(conn: sqlite3.Connection, camera_id: str, status: str, now: dt.datetime) -> None:
    conn.execute("UPDATE cameras SET status = ?, updated_at = ? WHERE id = ?", (status, iso_utc(now), camera_id))


def cameras_tick(conn: sqlite3.Connection, now: dt.datetime, settings: Settings | None = None) -> dict[str, dict[str, int]]:
    """`camera.offline`. A camera is offline when the last discovery says so, or when the NVR reported a video loss for it after the
    last discovery (the loss event is never closed by the device - a discovery that finds the channel online is what ends it). The
    policy's `after_s` is held by a timer, so a flapping channel makes no row. CR-026: when the recorder health monitor has a fresh
    reading of the channel (connected or not), that reading decides - camera disconnect / reconnect is noticed within a minute.

    MAP-LIVE-STATE-2820: one state for a camera everywhere. When the condition has held for `after_s`, at most STATUS_HOLD_S, whether or
    not the policy is switched on, `cameras.status` becomes `offline`, and the reading that ends the condition makes it `online`; every
    screen reads that column. The alert keeps its whole `after_s` on a timer of its own, so a state stored earlier does not shorten it.
    Nothing more is asked of any device, and the stored `offline` starts no second alert: it is the same key."""
    from . import recorder_health

    ts = now.timestamp()
    hold = int((get_policy(conn, "camera.offline") or {}).get("after_s") or 0)
    cutoff = iso_utc(now - dt.timedelta(hours=24))
    # SOAK-DBGROWTH-2412: this runs under the write lock every 30 s. `e.camera_id = c.id` walked idx_events_camera_time over
    # EVERY event of the camera in the last 24 h (8k rows per camera in the soak: ~110 ms idle, a 61.9 s hold on a starved
    # disk). The lookup is now served by idx_events_alert_open (0207), the open alert-stream rows of one kind: the
    # COALESCE terms match the index expressions (`+c.id`: no column affinity, or the expression index is not usable), the
    # last-seen term is implied by the occurred_at one (ended_at is never before occurred_at), `+e.occurred_at` keeps the
    # time index out of the sort. Same rows, same answer.
    rows = conn.execute(
        """SELECT c.id, c.recorder_id, c.alias, c.name_source, c.channel, c.status, c.last_seen_at,
                  (SELECT MAX(COALESCE(e.ended_at, e.occurred_at)) FROM events e
                    WHERE e.source = 'alertstream' AND e.type = 'offline' AND COALESCE(e.camera_id, '') = +c.id AND e.state = 'active'
                      AND COALESCE(e.ended_at, e.occurred_at) >= ? AND e.occurred_at >= ?) AS loss_at,
                  (SELECT e.id FROM events e
                    WHERE e.source = 'alertstream' AND e.type = 'offline' AND COALESCE(e.camera_id, '') = +c.id AND e.state = 'active'
                      AND COALESCE(e.ended_at, e.occurred_at) >= ? AND e.occurred_at >= ?
                    ORDER BY +e.occurred_at DESC LIMIT 1) AS loss_event
           FROM cameras c WHERE c.enabled = 1 AND c.recorder_id <> 'standalone' ORDER BY c.recorder_id, c.channel LIMIT 500""",  # CR-024: every recorder's cameras
        # (CAMERA-STREAM-SOURCES-2410: a camera without a recorder has no discovery; its manual source raises `camera.source` instead)
        (cutoff, cutoff, cutoff, cutoff),
    ).fetchall()
    due: dict[str, notify.Signal] = {}
    active: set[str] = set()
    judged: dict[str, float] = {}
    from . import reboot_window  # BULK-REBOOT-2631: a camera Arx just rebooted (or whose recorder it rebooted) is "rebooting", not offline

    rebooting = reboot_window.expected(conn, now)
    unread = recorder_health.awaited(conn, settings)
    for r in rows:
        offline = r["status"] == "offline"
        if not offline and r["loss_at"]:
            try:
                offline = r["last_seen_at"] is None or parse_utc(r["loss_at"]) > parse_utc(r["last_seen_at"])
            except ValueError:
                offline = False
        live = recorder_health.channel_connected(str(r["recorder_id"]), int(r["channel"]), ts)
        if live is not None:  # CR-026: a fresh health read of the recorder (every minute) is newer than discovery and the loss event
            offline = not live
            judged[str(r["id"])] = ts
            if live and r["status"] == "offline":
                _store_status(conn, r["id"], "online", now)
        sig = notify.Signal("camera.offline", "camera", r["id"], params={"name": _camera_name(r), "place": _camera_name(r)}, origin={"camera_id": r["id"], "event_id": r["loss_event"]})
        key = notify.dedupe_key_of(sig)
        if offline or recorder_health.silent(str(r["recorder_id"])):
            active.add(key)  # RECORDER-DOWN-2641: a silent recorder says nothing about its cameras, so it ends no camera's alert either
        elif r["status"] != "online" and r["recorder_id"] in unread:
            active.add(key)  # ... and neither does a restart, before the recorder was read
        # BULK-REBOOT-2631: inside the bounded window the condition stays active (an open row is kept, the timer runs) but is not due
        due_now, down = held(key, offline, hold, ts), held(f"camera.status:{r['id']}", offline, min(hold, STATUS_HOLD_S), ts)
        if rebooting.camera(r["id"]) is None:
            if due_now:
                due[key] = sig
            if down and r["status"] != "offline":
                _store_status(conn, r["id"], "offline", now)
    _judge(judged)
    return {"camera.offline": reconcile(conn, "camera.offline", due, active, now)}


STORAGE_TEXT = {"diskfull": sysnote("health.storage_full"), "diskerror": sysnote("health.storage_disk_error")}  # I18N-SYSNOTES-2630: system notes


def storage_tick(conn: sqlite3.Connection, now: dt.datetime) -> dict[str, dict[str, int]]:
    """`nvr.storage` from the NVR's own fault events (diskfull / diskerror): active while the device keeps reporting it, over once it has
    been quiet for STORAGE_HOLD_S (or the device reports it inactive). Instant: no hold."""
    since = iso_utc(now - dt.timedelta(seconds=STORAGE_HOLD_S))
    ev = conn.execute(
        "SELECT id, raw_type FROM events WHERE source = 'alertstream' AND type = 'storage' AND state = 'active' AND COALESCE(ended_at, occurred_at) >= ? ORDER BY occurred_at DESC LIMIT 1", (since,)
    ).fetchone()
    sig = notify.Signal("nvr.storage", "system", "nvr-storage", params={"name": STORAGE_TEXT.get(str(ev["raw_type"] if ev else "").lower(), sysnote("health.storage_fault"))}, origin={"event_id": ev["id"] if ev else None})
    key = notify.dedupe_key_of(sig)
    return {"nvr.storage": reconcile(conn, "nvr.storage", {key: sig} if ev else {}, {key} if ev else set(), now)}


@safe
def backup_failed(db: Database, left_out: list[str] | None = None) -> None:
    """The daily backup raised, or was made without the measurements of `left_out` (an entry's `missing_parts`): `backup.failed` (managers, email by
    default). Resolved by backup_resolution once a newer backup with everything in it exists."""
    from .backup import last_failure

    with db.connection(label="notify.backup") as conn:
        why = "without_" + "_".join(left_out) if left_out else "no_space" if (last_failure(conn, []) or {}).get("reason") == "no_space" else None
        # BACKUP-SIZE-2820: what a person can do something about is said
        notify.emit_full(conn, notify.Signal("backup.failed", "system", "backup", place=sysnote(f"health.backup_{why}") if why else None))


def backup_resolution(conn: sqlite3.Connection, backups: dict[str, Any]) -> dict[str, int]:
    """A newer good backup than the failure resolves `backup.failed` ("next ok backup"). `backups` = _backup_facts (read outside the connection)."""
    row = conn.execute("SELECT id, last_at FROM notifications WHERE source = 'backup.failed' AND state != 'resolved' ORDER BY last_at DESC LIMIT 1").fetchone()
    newest = backups.get("newest_at")
    if row is None or not newest:
        return {"backup_resolved": 0}
    if parse_utc(newest) > parse_utc(row["last_at"]):
        notify.emit_full(conn, notify.Signal("backup.failed", "system", "backup", resolve=True, params={"resolution": "next_backup_ok"}))
        return {"backup_resolved": 1}
    return {"backup_resolved": 0}


# ---------------------------------------------------------------- update available (Supervisor, add-on only)

_UPDATE: dict[str, float] = {"checked": 0.0}
_LAST_FAILED: list[self_update.CheckOutcome] = []  # the scheduled read's failure, for the caller to record
UPDATE_FETCHER: Callable[[Settings], dict[str, Any] | None] | None = None  # tests install a fake; None = the Supervisor
_VERSION = self_update.VERSION_RE


def _fetch_update(settings: Settings) -> dict[str, Any] | None:
    """{update_available, version_latest, version?} or None. The scheduled check only READS (CR-021 D4: the store is refreshed by the
    manual button alone)."""
    if UPDATE_FETCHER is not None:
        return UPDATE_FETCHER(settings)
    if not self_update.configured(settings):
        return None  # a developer backend never asks the Supervisor
    out = self_update.run_check(settings, refresh=False)  # read-only; no database connection is held
    if out.info is None:
        _LAST_FAILED[:] = [out]
        return None
    return {"update_available": out.info.update_available, "version_latest": out.info.latest, "version": out.info.installed}


def update_tick(db: Database, settings: Settings, now_ts: float) -> str:
    """At most every `update.interval_hours` (default 6, 0 = off): `update.available` for a newer add-on version (one row per version,
    managers, email), resolved once it is installed (the Supervisor stops reporting it). The result is also kept as `update.*` settings for
    the CR-021 page and the user-menu marker."""
    with db.connection(mode="read", label="notify.update.interval") as rconn:
        hours = self_update.get_interval(rconn)
    if hours == 0:
        return "off"
    if now_ts - _UPDATE["checked"] < hours * 3600:
        return "skipped"
    _UPDATE["checked"] = now_ts
    _LAST_FAILED.clear()
    info = _fetch_update(settings)  # the network call, before any connection
    now = dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)
    if info is None:
        if _LAST_FAILED:  # a configured infrastructure that did not answer: the page shows when and why
            with db.connection(label="notify.update") as conn:
                self_update.record(conn, _LAST_FAILED[0], now, refresh=False)
        return "unknown"
    latest = str(info.get("version_latest") or "")
    available = bool(info.get("update_available")) and bool(_VERSION.fullmatch(latest))
    sig = notify.Signal("update.available", "system", "addon", dedupe_key=f"update.available:system:{latest}", params={"version": latest})
    with db.connection(label="notify.update") as conn:
        reconcile(conn, "update.available", {sig.dedupe_key: sig} if available else {}, {sig.dedupe_key} if available else set(), now)  # type: ignore[dict-item]
        if _VERSION.fullmatch(latest):
            installed = str(info.get("version") or "")
            shown = self_update.Info(installed if _VERSION.fullmatch(installed) else __version__, latest, available)
            self_update.record(conn, self_update.CheckOutcome("available" if available else "current", False, shown, 200), now, refresh=False)
    return "available" if available else "current"


# ---------------------------------------------------------------- arm and scene results (the requests this product made)

_HANDLED: set[str] = set()  # action ids already judged by this process (the notification rows are the durable record)


def action_results(conn: sqlite3.Connection, now: dt.datetime) -> dict[str, int]:
    """`alarm.arm_failed` for an arm request the panel never confirmed (`unknown` after its confirmation window) or the bridge failed
    for a reason other than a wrong code, and `bulk.partial` for a scene request that failed or went unconfirmed. Each request is
    told about once. A pending request is advanced the way a reader of it would (services/ha_actions.refresh), so a request nobody
    looked at is still judged."""
    from . import ha_actions

    cutoff = iso_utc(now - dt.timedelta(seconds=ARM_WATCH_S))
    rows = conn.execute(
        """SELECT * FROM ha_actions WHERE requested_at >= ? AND (action_id LIKE 'alarm_control_panel.alarm_arm%' OR action_id = 'scene.turn_on')
           ORDER BY requested_at DESC LIMIT 100""",
        (cutoff,),
    ).fetchall()
    counts = {"arm_failed": 0, "scene_failed": 0}
    for row in rows:
        aid = row["id"]
        if aid in _HANDLED:
            continue
        a = ha_actions.as_dict(row)
        if a["status"] == "pending":
            ha_actions.refresh(conn, a)
            a = ha_actions.action_row(conn, aid)
            if a["status"] == "pending":
                continue
        _HANDLED.add(aid)
        if a["status"] not in ("unknown", "failed"):
            continue
        err = str(a.get("error") or "")
        name_row = conn.execute("SELECT name, original_name, area_name FROM ha_entities WHERE entity_id = ?", (a["entity_id"],)).fetchone()
        name = str((name_row["name"] or name_row["original_name"]) if name_row else "") or str(a["entity_id"])
        place = (name_row["area_name"] if name_row else "") or ""
        if a["action_id"].startswith("alarm_control_panel."):
            if err in _NOT_AN_ARM_FAILURE:
                continue  # a wrong code or a refusal before the panel was reached: the user was told on the spot
            key = f"alarm.arm_failed:alarm_panel:{a['entity_id']}:{aid}"
            if not _any_row(conn, key) and notify.emit_full(conn, notify.Signal("alarm.arm_failed", "alarm_panel", a["entity_id"], dedupe_key=key, params={"name": name, "place": place}, place=place or None, origin={"entity_id": a["entity_id"], "action_id": aid})).action == "created":
                counts["arm_failed"] += 1
        elif a.get("principal_user_id"):
            key = f"bulk.partial:bulk_job:{aid}"
            # I18N-FOLLOWUP-2632: the words are notes (their Hebrew as before, the key stored beside it); the scene's name is data
            detail = sysnote("bell.scene_not_confirmed") if a["status"] == "unknown" else sysnote("bell.scene_failed")
            if not _any_row(conn, key) and notify.emit_full(conn, notify.Signal("bulk.partial", "bulk_job", aid, dedupe_key=key, params={"name": sysnote("bell.scene", name=name), "place": "", "detail": detail}, origin={"action_id": aid}, initiator_user_id=a["principal_user_id"])).action == "created":
                counts["scene_failed"] += 1
    if len(_HANDLED) > 5000:
        _HANDLED.clear()
    return counts


# an arm request that failed because of the CODE, or before it could reach the panel at all: the person who asked was told in the answer
_NOT_AN_ARM_FAILURE = frozenset({
    "invalid_code", "code_required", "ServiceValidationError", "bridge_not_paired", "ha_not_configured", "bridge_not_installed", "ha_forbidden", "service_not_allowed", "unauthorized",
    "ha_unauthorized", "unknown_user", "ha_unknown_user", "entity_required", "bad_signature", "stale", "replay", "bridge_bad_signature", "bridge_stale", "bridge_replay",
    "identity_unmapped", "action_not_allowed", "action_domain_mismatch", "argument_not_allowed", "validation",
})


# ---------------------------------------------------------------- WisKey doorbell (intercom_sync call_state)

@safe
def on_stations(old: list[dict[str, Any]] | None, new: list[dict[str, Any]]) -> int:
    """The WisKey feed's station list changed (services/intercom_sync._store, on the feed's event loop): a station that STARTS ringing signals
    `door.ring`; one that stops (answered, rejected, ended, offline) resolves it. The row carries the station's NAME only - never a visitor,
    an image or any `last_access` field (the feed carries none, and none is read here). Nothing is executed: the row's "open the door"
    is a deep link into an in-app confirmation (CR section 9)."""
    before = {s["id"]: s for s in (old or []) if isinstance(s, dict) and s.get("id")}
    n = 0
    from . import intercom_sync  # the feed imports this module too

    named = intercom_sync.SYNC.namer()  # STATION-SAME-NAME-2810
    for s in new:
        sid = s.get("id") if isinstance(s, dict) else None
        if not sid:
            continue
        ringing = s.get("call_state") == "ringing" and bool(s.get("online"))
        was = bool(before.get(sid) and before[sid].get("call_state") == "ringing" and before[sid].get("online"))
        if ringing and not was:
            name: Any = named(sid, str(s["name"])) if s.get("name") else sysnote("bell.station")  # I18N-FOLLOWUP-2632: the fallback word is a note
            submit(notify.Signal("door.ring", "door", str(sid), params={"name": name, "place": name}, origin={"station_id": str(sid)}))
            n += 1
        elif was and not ringing:
            submit(notify.Signal("door.ring", "door", str(sid), resolve=True, params={"resolution": "answered_or_ended"}))
    return n


def ring_expiry(conn: sqlite3.Connection, now: dt.datetime) -> dict[str, int]:
    """A doorbell row that never got its end (the HA event entity has none; a dropped WisKey feed) closes by itself."""
    n = 0
    for r in conn.execute("SELECT dedupe_key, subject_kind, subject_id, last_at FROM notifications WHERE source = 'door.ring' AND state != 'resolved' LIMIT 200").fetchall():
        ttl = STATION_RING_TTL_S if r["subject_kind"] == "door" else RING_TTL_S
        if (now - parse_utc(r["last_at"])).total_seconds() > ttl:
            n += notify.emit_full(conn, notify.Signal("door.ring", r["subject_kind"], r["subject_id"], dedupe_key=r["dedupe_key"], resolve=True, params={"resolution": "expired"})).action == "resolved"
    return {"rings_expired": n}


# ---------------------------------------------------------------- schedules (CR-014 run settlement) and automations (CR-017)

@safe
def on_schedule_run(conn: sqlite3.Connection, schedule_id: str, name: str, result: str, sensitive: bool, entity_ids: list[str], owner_user_id: str | None, run_id: str) -> None:
    """A run was settled (services/schedules.settle_runs, inside its transaction): a SENSITIVE schedule whose run was not confirmed or was
    skipped signals `schedule.not_confirmed` (the administrators by default - the setting `notify.failures_audience`); the next confirmed run
    of that schedule resolves it. The wording is never "failed" (SCHEDULER_API)."""
    if result in ("not_confirmed", "skipped") and sensitive:
        detail = sysnote("bell.run_not_confirmed") if result == "not_confirmed" else sysnote("bell.run_skipped")  # I18N-FOLLOWUP-2632
        notify.emit_full(conn, notify.Signal("schedule.not_confirmed", "schedule", schedule_id, params={"name": name or sysnote("bell.schedule"), "place": name or "", "detail": detail},
                                             origin={"run_id": run_id, "owner_user_id": owner_user_id, "entity_ids": list(entity_ids)[:50]}, initiator_user_id=owner_user_id))
    elif result == "confirmed":
        _resolve_all(conn, "schedule.not_confirmed", schedule_id, "next_run_confirmed")


def _emit_once(conn: sqlite3.Connection, s: notify.Signal) -> None:
    """Nothing while it is open, however long ago it was said: `emit_full` says it again after the window of its source."""
    if conn.execute("SELECT 1 FROM notifications WHERE dedupe_key = ? AND state != 'resolved'", (notify.dedupe_key_of(s),)).fetchone() is None:
        notify.emit_full(conn, s)


def _resolve_all(conn: sqlite3.Connection, source: str, schedule_id: str, resolution: str, but: Iterable[str] = (), text: str | None = None) -> None:
    """`but`: the dedupe keys of those that still hold. `text`: what the end notice says in place of the source's own words."""
    params = {"resolution": resolution, **({"resolve_text": text} if text else {})}
    for r in conn.execute("SELECT dedupe_key FROM notifications WHERE source = ? AND subject_kind = 'schedule' AND subject_id = ? AND state != 'resolved'", (source, schedule_id)).fetchall():
        if r["dedupe_key"] not in but:
            notify.emit_full(conn, notify.Signal(source, "schedule", schedule_id, dedupe_key=r["dedupe_key"], resolve=True, params=params))


PLACE_NOT_DONE = {"gone": "bell.place_gone", "refused": "bell.place_refused", "too_many": "bell.place_too_many", "busy": "bell.place_busy", "late": "bell.place_late", "unsure": "bell.place_unsure"}


def _place_not_done(conn: sqlite3.Connection, result: str, detail: dict[str, Any]) -> Any:
    if detail.get("code") == "bridge_not_paired":
        return sysnote("bell.place_no_bridge")
    if result == "late" and detail.get("away_from"):
        from .settings_store import setting_value

        tz = zone(setting_value(conn, "time.zone"))
        since, until = (parse_utc(detail[k]).astimezone(tz).strftime("%d/%m %H:%M") for k in ("away_from", "away_to"))
        return sysnote("bell.place_away", since=since, until=until)
    return sysnote(PLACE_NOT_DONE[result]) if result in PLACE_NOT_DONE else None


@safe
def on_schedule_place_over(conn: sqlite3.Connection, schedule_id: str, name: str, run: Any, saved_by: str, not_sent: int, bad: int, total: int) -> None:
    """SCHEDULE-AREA-TARGET-2850: a run of a schedule on a place ended. `not_sent`: devices it did not get to in its time; the managers hear the number. `bad`:
    devices that did not confirm; whoever it acted for hears, once for the whole run and not for each of its parts."""
    detail = json.loads(run["detail_json"] or "{}")
    params = {"name": name or sysnote("bell.schedule"), "place": name or ""}
    run_id = f"{run['target_id']}:{run['slot']}:{run['started_at']}"
    entity_ids = (list(detail.get("unsent") or {}) + list(detail.get("sent") or []))[:50]
    if not_sent and not detail.get("manual"):
        why = _place_not_done(conn, run["result"], detail) or sysnote("bell.place_not_sent", bad=not_sent, total=total)
        notify.emit_full(conn, notify.Signal("schedule.not_confirmed", "schedule", schedule_id, params={**params, "detail": why},
                                             origin={"run_id": run_id, "owner_user_id": saved_by, "entity_ids": entity_ids}, initiator_user_id=saved_by))
    elif detail.get("manual"):
        bad += not_sent
    if bad and run["bulk_id"]:
        who = conn.execute("SELECT principal_user_id FROM device_bulk_actions WHERE id = ?", (run["bulk_id"],)).fetchone()
        notify.emit_full(conn, notify.Signal("bulk.partial", "bulk_job", str(run["bulk_id"]), params={**params, "detail": sysnote("bell.not_confirmed_of", bad=bad, total=total)},
                                             origin={"bulk_id": run["bulk_id"]}, initiator_user_id=who["principal_user_id"] if who else saved_by))


@safe
def on_schedule_place_unknown(conn: sqlite3.Connection, schedule_id: str, name: str, target_id: str) -> None:
    """SCHEDULE-AREA-TARGET-2850: an enabled schedule holds a place that Arx does not know (an older backup was restored), so it does nothing."""
    notify.emit_full(conn, notify.Signal("schedule.not_confirmed", "schedule", schedule_id, params={"name": name or sysnote("bell.schedule"), "place": name or "", "detail": sysnote("bell.place_unknown")},
                                         origin={"run_id": f"{target_id}:unknown"}))


@safe
def on_schedule_place_run(conn: sqlite3.Connection, schedule_id: str, name: str, run: Any, saved_by: str) -> None:
    """SCHEDULE-AREA-TARGET-2850: a slot of a schedule on a place was acted on, or was not (a row of schedule_target_runs). Not done: like a run that was
    not confirmed. Said once to the managers, and not after every run: that the place was deleted, each place of several that was, and that whoever chose
    the place may not operate some of it any more. Each is over when a run finds that it does not hold any more."""
    detail = json.loads(run["detail_json"] or "{}")
    params = {"name": name or sysnote("bell.schedule"), "place": name or ""}
    origin = {"run_id": f"{run['target_id']}:{run['slot']}:{run['started_at']}", "owner_user_id": saved_by, "entity_ids": (detail.get("members") or [])[:50]}
    why = _place_not_done(conn, run["result"], detail)
    if run["result"] in ("later", "before_save"):  # as it should be: a later start acts for its devices, or its hour was before it was saved
        return
    if run["result"] == "gone":
        _emit_once(conn, notify.Signal("schedule.not_confirmed", "schedule", schedule_id, dedupe_key=f"schedule.not_confirmed:schedule:{schedule_id}:gone:{run['target_id']}",
                                       params={**params, "detail": why}, origin=origin, initiator_user_id=saved_by))
    elif why:
        notify.emit_full(conn, notify.Signal("schedule.not_confirmed", "schedule", schedule_id, params={**params, "detail": why}, origin=origin, initiator_user_id=saved_by))
    else:
        hold = [notify.Signal("schedule.partial", "schedule", schedule_id, dedupe_key=f"schedule.partial:schedule:{schedule_id}:gone:{key}",
                              params={**params, "detail": sysnote("bell.place_part_gone", gone=called)}, origin={"run_id": origin["run_id"]})
                for key, called in zip(detail.get("gone_ids") or (), detail.get("gone") or ())]
        if detail.get("lost"):
            hold.append(notify.Signal("schedule.partial", "schedule", schedule_id, params={**params, "detail": sysnote("bell.place_part")}, origin={"run_id": origin["run_id"], "entity_ids": detail["lost"][:50]}))
        # while another one holds, the schedule does not act on the whole place, so the end of this one says only that it is over
        _resolve_all(conn, "schedule.partial", schedule_id, "condition_ended" if hold else "next_run_whole", [notify.dedupe_key_of(s) for s in hold], ENDED if hold else None)
        for s in hold:
            _emit_once(conn, s)


def _automation_link(automation_id: str, run_id: str | None = None) -> str:
    """The deep link of an automation's notification: its drawer (the run's trace for a failure) in הבית › אוטומציות."""
    from urllib.parse import quote

    return f"#/devices/automations/{quote(automation_id, safe='')}" + (f"?view=trace&run={quote(run_id, safe='')}" if run_id else "")


def automation_failed(conn: sqlite3.Connection, automation_id: str, name: str, detail: str, *, owner_user_id: str | None = None, entity_ids: list[str] | None = None, run_id: str | None = None) -> str | None:
    """The hook CR-017's runner calls when an automation run ends in an error (`automation.failed`; audience = the setting
    `notify.failures_audience`, default the administrators). Emits inside the caller's transaction; returns the new row's id (None when folded or
    disabled). `detail` is a short phrase about the step (a note of the `bell` catalogue, I18N-FOLLOWUP-2632) - never a person, a secret or
    raw output."""
    return notify.emit(conn, notify.Signal("automation.failed", "automation", automation_id, params={"name": name or sysnote("bell.automation"), "place": name or "", "detail": detail},
                                           origin={"run_id": run_id, "owner_user_id": owner_user_id, "entity_ids": (entity_ids or [])[:50]}, initiator_user_id=owner_user_id,
                                           link=_automation_link(automation_id, run_id)))


def automation_notify(conn: sqlite3.Connection, automation_id: str, name: str, *, severity: str | None = None, key: str | None = None, owner_user_id: str | None = None,
                      entity_ids: list[str] | None = None) -> str | None:
    """CR-017's `notify` action: `automation.notify` for the automation (its policy's recipients, channels and quiet hours; a `critical` severity is
    the caller's to authorise - CR section 15). `key` separates the notifications of one automation."""
    return notify.emit(conn, notify.Signal("automation.notify", "automation", automation_id, severity=severity, dedupe_key=f"automation.notify:automation:{automation_id}:{key}" if key else None,
                                           params={"name": name or sysnote("bell.automation"), "place": name or ""}, origin={"owner_user_id": owner_user_id, "entity_ids": (entity_ids or [])[:50]}, initiator_user_id=owner_user_id,
                                           link=_automation_link(automation_id)))


# ---------------------------------------------------------------- bulk results

@safe
def on_bulk_finished(conn: sqlite3.Connection, body: dict[str, Any]) -> None:
    """A bulk device action (or a group operation) finished with something refused, not confirmed or unknown (services/device_bulk.finish, inside its
    transaction): the INITIATOR hears about it, so leaving the page never loses the partial-failure outcome. A bulk that succeeded says nothing."""
    c = body.get("counts") or {}
    total = int(c.get("total") or 0)
    bad = sum(int(c.get(k) or 0) for k in ("not_confirmed", "refused", "unknown"))  # "sent" (nothing observable to confirm) and "confirmed" are not failures
    if not total or not bad or not body.get("principal_user_id") or body.get("origin") == "schedule":  # a part of a run: `on_schedule_place_over`
        return
    # I18N-FOLLOWUP-2632: the action's label, the fallback word and the count are notes (their Hebrew as before); the scope's name is data
    name: Any = _bulk_word(body.get("kind"), body.get("kind_label")) if (body.get("kind_label") or body.get("kind")) else sysnote("bell.action")
    if body.get("scope_name"):
        name = cat(name, f" · {body['scope_name']}")
    notify.emit_full(conn, notify.Signal("bulk.partial", "bulk_job", str(body["id"]), params={"name": name, "place": str(body.get("scope_name") or ""), "detail": sysnote("bell.not_confirmed_of", bad=bad, total=total)},
                                         origin={"bulk_id": body["id"]}, initiator_user_id=body["principal_user_id"]))


def _bulk_word(kind: Any, label: Any) -> Any:
    """A bulk action's label (services/device_bulk.KIND_LABELS) as its `bell.bulk.<kind>` note when it is exactly that note's Hebrew; any
    other label (an unknown kind, a label worded otherwise) as given - data."""
    text = str(label or kind or "")
    try:
        word = sysnote(f"bell.bulk.{kind}")
    except KeyError:
        return text
    return word if str(word) == text else text


# ---------------------------------------------------------------- security: remote sign-ins and code lockouts

def device_hash(family: str) -> str:
    return hashlib.sha256((family or "").encode("utf-8")).hexdigest()[:32]


@safe
def remote_sign_in(db: Database, user_id: str, meta: dict[str, str]) -> bool:
    """A new remote sign-in (not a continuation of one): when the account has signed in from other devices before but never from this one (a hash
    of the coarse browser · system family, never the user-agent string or an address), the ACCOUNT'S OWN user gets `security.new_signin`. The
    first device the system learns for an account is learned silently. Returns whether it was announced."""
    from .ha_user_auth import agent_family

    family = agent_family(meta.get("user_agent") or "")
    h = device_hash(family)
    label: Any = family or sysnote("bell.unknown_device")  # I18N-FOLLOWUP-2632: the fallback word is a note; a named family is data
    with db.connection(label="notify.signin") as conn:
        if conn.execute("SELECT 1 FROM notify_known_devices WHERE user_id = ? AND device_hash = ?", (user_id, h)).fetchone():
            return False
        known = conn.execute("SELECT COUNT(*) FROM notify_known_devices WHERE user_id = ?", (user_id,)).fetchone()[0]
        conn.execute("INSERT INTO notify_known_devices(user_id, device_hash, first_seen_at) VALUES (?,?,?)", (user_id, h, iso_utc(notify.now_utc())))
        if not known:
            return False
        notify.emit_full(conn, notify.Signal("security.new_signin", "session", user_id, dedupe_key=f"security.new_signin:session:{user_id}:{h}", params={"name": label, "place": label},
                                             initiator_user_id=user_id, origin={"channel": "remote"}))
    return True


@safe
def code_lockout(conn: sqlite3.Connection, user_id: str) -> None:
    """Too many wrong alarm codes locked a user out (routers/alarm.gate_code, inside its transaction): `security.lockout` for the administrators.
    Never the code, never the panel."""
    notify.emit_full(conn, notify.Signal("security.lockout", "session", user_id, dedupe_key=f"security.lockout:session:{user_id}", params={"name": sysnote("bell.alarm_code"), "place": sysnote("bell.alarm")}, initiator_user_id=user_id,
                                         origin={"kind": "alarm_code"}))


@safe
def second_factor_reset(conn: sqlite3.Connection, user_id: str, *, parting: dict[str, Any] | None = None) -> None:
    """An administrator reset this user's second factor (routers/second_factor.admin_reset, inside its transaction): the ACCOUNT'S OWN user gets
    `security.second_factor_reset` in the inbox (and the channels of its policy). No actor, no secret, no code in it.
    `parting` as in `second_factor_changed`."""
    notify.emit_full(conn, notify.Signal("security.second_factor_reset", "session", user_id, dedupe_key=f"security.second_factor_reset:session:{user_id}:{notify.new_id()}",
                                         initiator_user_id=user_id, link="#/system/notifications", origin={"kind": "second_factor"}, parting=parting))


# I18N-FOLLOWUP-2632: notes (the Hebrew as before; the English template of the source says "({channel})")
CHANNEL_NAMES_HE = {"remote": sysnote("bell.channel.remote"), "local": sysnote("bell.channel.local")}


@safe
def second_factor_reset_by_admin(conn: sqlite3.Connection, user_id: str, *, remote: bool) -> None:
    """MFA-RESET-HARDENING-2510: an administrator reset another user's authentication methods (routers/second_factor.admin_reset, inside
    its transaction): the MANAGERS get `security.second_factor_reset_by_admin` (the catalogue's `managers` rule on a `system` subject).
    Content-free: the channel only - never the user, the administrator or a secret (the audit row carries the ids)."""
    notify.emit_full(conn, notify.Signal("security.second_factor_reset_by_admin", "system", "installation",
                                         dedupe_key=f"security.second_factor_reset_by_admin:{notify.new_id()}",
                                         params={"channel": CHANNEL_NAMES_HE["remote" if remote else "local"]},
                                         link="#/system/notifications", origin={"kind": "second_factor"}))


@safe
def password_changed_by_admin(conn: sqlite3.Connection, *, remote: bool) -> None:
    """PASSWORD-CHANGE-2860: an administrator changed another administrator's password (or gave the first one), in the caller's transaction: the MANAGERS are told, as of a
    reset of the authentication methods above. Content-free: the channel only (the audit row carries who and whom)."""
    notify.emit_full(conn, notify.Signal("security.password_changed_by_admin", "system", "installation",
                                         dedupe_key=f"security.password_changed_by_admin:{notify.new_id()}",
                                         params={"channel": CHANNEL_NAMES_HE["remote" if remote else "local"]},
                                         link="#/system/notifications", origin={"kind": "password"}))


@safe
def arx_admin_appointed(conn: sqlite3.Connection) -> None:
    """ARX-SYSTEM-ADMIN-2860: the managers hear of every appointment, never who (services/rbac_admin.insert_binding, inside its transaction)."""
    notify.emit_full(conn, notify.Signal("security.arx_admin_appointed", "system", "installation", dedupe_key=f"security.arx_admin_appointed:{notify.new_id()}",
                                         params={}, link="#/system/access?tab=local", origin={"kind": "arx_admin"}))


@safe
def arx_admin_held(conn: sqlite3.Connection, number: int) -> None:
    """ARX-SYSTEM-ADMIN-2860: a restore left `number` people without the role until somebody decides (services/backup.restore)."""
    notify.emit_full(conn, notify.Signal("security.arx_admin_held", "system", "installation", dedupe_key=f"security.arx_admin_held:{notify.new_id()}",
                                         params={"number": number}, link="#/system/access?tab=local", origin={"kind": "arx_admin"}))


FACTOR_NAMES_HE = {"totp": sysnote("bell.factor.totp"), "passkey": sysnote("bell.factor.passkey")}  # I18N-FOLLOWUP-2632: notes


@safe
def second_factor_added(conn: sqlite3.Connection, user_id: str, kind: str) -> None:
    """MFA-SECFIX-2500 SR-3: an authenticator app (routers/second_factor.confirm) or a passkey (services/user_passkeys.register) was
    added to this account, inside that transaction: the ACCOUNT'S OWN user gets `security.second_factor_added` on every device (inbox,
    web push, the app) - so a factor a stolen session added does not go unseen. No secret, no label, no actor."""
    notify.emit_full(conn, notify.Signal("security.second_factor_added", "session", user_id,
                                         dedupe_key=f"security.second_factor_added:session:{user_id}:{notify.new_id()}",
                                         params={"name": FACTOR_NAMES_HE.get(kind, kind)}, initiator_user_id=user_id,
                                         link="#/system/notifications", origin={"kind": kind}))


def device_key_added(conn: sqlite3.Connection, user_id: str) -> None:
    """MFA-DEVICEKEY-2490: a phone key was registered for this account (services/device_keys.register, inside its transaction): the
    ACCOUNT'S OWN user gets `security.device_key_added` (inbox, the app and the channels of its policy). No key, no label, no actor."""
    notify.emit_full(conn, notify.Signal("security.device_key_added", "session", user_id, dedupe_key=f"security.device_key_added:session:{user_id}:{notify.new_id()}",
                                         initiator_user_id=user_id, link="#/system/notifications", origin={"kind": "device_key"}))


@safe
def push_approval_requested(conn: sqlite3.Connection, user_id: str) -> None:
    """MFA-T095-REST-2530 (CR-011 option D): a session of this account asked its phone to approve a sensitive action
    (routers/push_approval.start, inside its transaction): the ACCOUNT'S OWN user gets `security.push_approval_requested` on every device
    - the existing channels (inbox, web push, the phone app's push through the SmplWise relay) wake the phone; no new provider.
    Content-free: never the number to match, the action, the address or the requesting device."""
    notify.emit_full(conn, notify.Signal("security.push_approval_requested", "session", user_id,
                                         dedupe_key=f"security.push_approval_requested:session:{user_id}:{notify.new_id()}",
                                         initiator_user_id=user_id, link="#/system/notifications", origin={"kind": "push_approval"}))


# MFA-FACTOR-HARDEN-2520 N-6: what `security.second_factor_changed` says happened - nothing else
FACTOR_CHANGES_HE = {
    "removed:totp": "אפליקציית האימות הוסרה מהחשבון שלך",
    "removed:passkey": "מפתח גישה הוסר מהחשבון שלך",
    "removed:device_key": "מפתח טלפון הוסר מהחשבון שלך",
    "recovery_batch": "נוצרו לחשבון שלך קודי שחזור חדשים, והקודים הקודמים כבר לא עובדים",
    "recovery_sign_in": "בוצעה כניסה לחשבון שלך עם קוד שחזור",
    "password_by_admin": "מנהל המערכת החליף את הסיסמה שלך",  # PASSWORD-CHANGE-2860 (routers/local_identity.set_local_password)
    "first_password_by_admin": "מנהל המערכת קבע סיסמה לחשבון שלך",  # ARX-SYSTEM-ADMIN-2860 (there as well; an administrator's account only)
}


@safe
def second_factor_changed(conn: sqlite3.Connection, user_id: str, change: str, *, by_other: bool = False, parting: dict[str, Any] | None = None) -> None:
    """MFA-FACTOR-HARDEN-2520 (review MFA-REVIEW-2520 N-6): one of the account's factors was removed (`removed:totp` /
    `removed:passkey` / `removed:device_key`), a new batch of recovery codes was made (`recovery_batch`) or a sign-in was answered with a
    recovery code (`recovery_sign_in`) - inside the caller's transaction, the ACCOUNT'S OWN user gets `security.second_factor_changed`
    on every device, so a change a stolen session made (or a leaked recovery code used) does not go unseen. Content-free: the kind of
    change only - never a code, a label, a key, an address or the actor (the audit row carries them). An unknown `change` sends nothing.
    `by_other` (PASSWORD-CHANGE-2860): another person did it, so it is told in quiet hours too. `parting`: the devices the change signs out, taken down before it (services/notify_parting.devices_of)."""
    text = FACTOR_CHANGES_HE.get(change)
    if text is None:
        return
    notify.emit_full(conn, notify.Signal("security.second_factor_changed", "session", user_id,
                                         dedupe_key=f"security.second_factor_changed:session:{user_id}:{notify.new_id()}",
                                         params={"change": text}, initiator_user_id=user_id, link="#/system/notifications",
                                         origin={"kind": change.split(":")[0], **({"by_other": True} if by_other else {})}, parting=parting))


def _reset_all_for_tests() -> None:
    """Test seam: the module's existing reset, then the remaining module-level tables back to a fresh process (smplwise.test_reset; product code never calls it)."""
    reset()
    _LAST_FAILED.clear()


register_reset(__name__, ("_SINCE", "_JUDGED", "_UPDATE", "_HANDLED", "_LAST_FAILED"), _reset_all_for_tests)  # CR-SINGLETON-RESETS-2460: module-level tables (tests/test_singletons_registered.py)
