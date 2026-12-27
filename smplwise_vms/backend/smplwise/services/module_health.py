"""MODULE-HEALTH-2610 (owner plan 2026-12-07, item 8, wave C / 2.61): a health page per module, the start-up times kept and shown, and the
Home Assistant components Arx depends on - read only.

Three parts, one answer (`GET /health/modules`, system.configure; routers/health.py):

* **Modules.** The health report (services/health_report.py, T033) already has one check per subsystem; here those checks are grouped by
  the product module they belong to (`MODULES`), and every module adds the state of its own background workers (alive / stopped / not
  started) and "active since": when this process started the module's work (`BOOT.started(module)` in main.py), or - for a module
  switched on later - when a worker of it was first seen running here. The report is built with `probe=False` (the last known device states,
  never a new NVR / go2rtc call) unless the reader asks for a fresh check.
* **Start-up times.** `BOOT` times the phases of this start (migrations, repairs, connection overlay, routes, the start-up handler,
  the start-up discovery and the warm-up steps). The ones still running are "what is loading now"; the finished ones, slowest first, are
  "what is slowest". When the start settles (the warm-up thread ends, or at once without a warm-up) the start is appended to the
  setting `health.boot_history` (the last `HISTORY_MAX` starts), so the page can compare this start with the ones before it. Before
  this row the timings were written to the log only.
* **Home Assistant components.** One read-only WebSocket session (`config_entries/get` and `integration/setup_info`, at most every
  `HA_TTL_S` seconds): for each integration in `HA_COMPONENTS` its entries' state, how long Home Assistant took to set it up at its own
  start, and since when Arx has seen it loaded (Home Assistant does not say when an entry came up; "seen since" is Arx's own
  observation and says so). Nothing is ever written to Home Assistant; a component that is not installed is shown only when it is
  required (the Arx bridge).

Nothing here touches a device; no address, token or entry id leaves this module (domains, counts, states and seconds only)."""
from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import sqlite3
import threading
import time
from collections.abc import Callable, Iterator
from typing import Any

from ..test_reset import register_reset
from .timeutil import iso_from_epoch as iso_utc

log = logging.getLogger(__name__)

HISTORY_KEY = "health.boot_history"
HISTORY_MAX = 10
HA_TTL_S = 60.0
HA_TIMEOUT_S = 12.0
FRESH_MIN_S = 30.0  # review fix (Fable 09.12): `fresh=1` (new device probes + a Home Assistant session) at most this often
SLOWEST_MAX = 8

# module id -> the health-report check ids it owns. A check id not listed (a future check) goes to "core"; a recorder's clock check
# (`recorder_time_<id>`) and a recorder that does not answer (`recorder_api_<id>`) go to "video".
MODULES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("core", ("db", "storage", "backups", "offbox_key", "process_restarts", "secret_options", "background_jobs")),
    ("video", ("nvr", "go2rtc", "video_webrtc", "video_colour", "discovery", "thumbnails", "exports", "sessions", "self_heal")),
    ("events", ("events_ingest", "events_derive")),
    ("home", ("ha_sync", "bridge")),
    ("access", ("wiskey_requirements", "people_writes")),
    ("notifications", ()),
    ("energy", ()),
    ("generator", ()),
    ("elevators", ()),
    ("temperature", ()),
    ("tickets", ("portal_start", "tickets_outbox")),
    ("transit", ("transit",)),
    ("scenarios", ()),
    ("notices", ()),
)
MODULE_IDS = tuple(m for m, _c in MODULES)

# module id -> its background workers: (worker id, "services module:attribute"). A worker is alive when its thread runs.
WORKERS: dict[str, tuple[tuple[str, str], ...]] = {
    "video": (("exports", "exports:WORKER"), ("thumbnails", "thumbnails:WORKER"), ("recorder_health", "recorder_health:POLLER"),
              ("camera_sources", "camera_sources:POLLER"), ("self_heal", "self_heal:ENGINE")),
    "events": (("alert_stream", "events_ingest:LISTENER"),),
    "home": (("ha_sync", "ha_sync:SYNC"),),
    "access": (("entry_feed", "intercom_sync:SYNC"), ("access_grants", "access_grants:WORKER"), ("door_windows", "door_windows:WORKER"),
               ("call_log", "intercom_calls:WRITER"), ("alert_feed", "wiskey_triage:FEED")),
    "notifications": (("push", "push:NOTIFIER"),),
    "energy": (("energy_sampler", "energy_sampler:SAMPLER"), ("water_sampler", "water_sampler:SAMPLER")),
    "generator": (("generator", "generator_runtime:RUNNER"),),
    "elevators": (("elevators", "elevators_runtime:RUNNER"),),
    "temperature": (("temperature", "temperature_runtime:RUNNER"),),
    "transit": (("transit", "transit.poller:POLLER"),),
    "scenarios": (("scenarios", "scenarios:RUNNER"),),
}

# the modules with a switch of their own (OFF: the module shows "off", whatever its workers do - they idle while it is off)
SWITCHES: dict[str, str] = {
    "tickets": "tickets.access:module_on",
    "scenarios": "scenarios:module_on",
    "notices": "notices.store:module_on",
}

# Home Assistant integrations Arx depends on: (domain, required). An optional one is listed only when it is installed.
HA_COMPONENTS: tuple[tuple[str, bool], ...] = (
    ("smplwise_bridge", True),       # the Arx bridge: identity, actions, areas
    ("hikvision_intercom", False),   # WisKey (entry stations)
    ("hikvision_next", False),       # NVR / camera events through Home Assistant
    ("hikvision", False),
    ("onvif", False),                # cameras of other makers
    ("mobile_app", False),           # the phone app's presence
    ("music_assistant", False),      # announcements and multimedia
)
HA_OK = frozenset({"loaded"})
HA_WAIT = frozenset({"setup_in_progress", "setup_retry", "unload_in_progress"})


def _now() -> float:
    return time.time()


# ------------------------------------------------------------------------------------------------------------- the start-up clock

class BootClock:
    """The phases of this process's start, timed. Thread-safe; never raises into the start-up code."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.reset()

    def reset(self) -> None:
        with self._lock:
            self.process_started = _now()
            self._t0 = time.monotonic()
            self.phases: list[dict[str, Any]] = []
            self.marks: dict[str, float] = {}
            self.ready_at: float | None = None
            self.ready_ms: float | None = None
            self.saved = False

    def _offset_ms(self) -> float:
        return round((time.monotonic() - self._t0) * 1000, 1)

    def begin(self, phase_id: str, group: str = "start") -> dict[str, Any]:
        row = {"id": phase_id, "group": group, "at_ms": self._offset_ms(), "ms": None, "state": "running", "_t": time.monotonic()}
        with self._lock:
            self.phases.append(row)
        return row

    def end(self, row: dict[str, Any], *, failed: bool = False) -> None:
        with self._lock:
            row["ms"] = round((time.monotonic() - row.pop("_t", time.monotonic())) * 1000, 1)
            row["state"] = "failed" if failed else "done"

    @contextlib.contextmanager
    def phase(self, phase_id: str, group: str = "start") -> Iterator[None]:
        row = self.begin(phase_id, group)
        try:
            yield
        except BaseException:
            self.end(row, failed=True)
            raise
        self.end(row)

    def record(self, phase_id: str, group: str, ms: float | None, state: str = "done") -> None:
        """A phase measured elsewhere (the warm-up's steps): appended as finished."""
        with self._lock:
            self.phases.append({"id": phase_id, "group": group, "at_ms": self._offset_ms(), "ms": ms, "state": state})

    def started(self, module: str) -> None:
        """main.py: this module's work was started now (its first mark wins - a later restart of a worker is seen by `observe`)."""
        with self._lock:
            self.marks.setdefault(module, _now())

    def ready(self) -> None:
        """The start-up handler returned: the add-on answers requests from now on."""
        with self._lock:
            self.ready_at = _now()
            self.ready_ms = self._offset_ms()

    def view(self) -> dict[str, Any]:
        with self._lock:
            phases = [{k: v for k, v in p.items() if k != "_t"} for p in self.phases]
            now_ms = self._offset_ms()
            ready_at, ready_ms = self.ready_at, self.ready_ms
        loading = [{"id": p["id"], "group": p["group"], "running_ms": round(now_ms - p["at_ms"], 1)} for p in phases if p["state"] == "running"]
        done = [p for p in phases if isinstance(p.get("ms"), (int, float))]
        slowest = sorted(done, key=lambda p: -p["ms"])[:SLOWEST_MAX]
        return {"started_at": iso_utc(self.process_started), "ready_at": iso_utc(ready_at) if ready_at else None, "ready_ms": ready_ms,
                "loading": loading, "slowest": slowest, "phases": phases}

    def summary(self) -> dict[str, Any]:
        """One start, as kept in the history: when, how long to ready, the finished phases' times, the slowest one."""
        v = self.view()
        done = {p["id"]: p["ms"] for p in v["phases"] if isinstance(p.get("ms"), (int, float))}
        slow = max(done.items(), key=lambda kv: kv[1]) if done else None
        return {"at": v["started_at"], "ready_ms": v["ready_ms"], "total_ms": round(sum(done.values()), 1), "phases": done,
                "slowest": {"id": slow[0], "ms": slow[1]} if slow else None}

    def settle(self, db: Any) -> bool:
        """Append this start to the history once (the warm-up's end, or at once without one). Never raises; True when written."""
        with self._lock:
            if self.saved:
                return False
            self.saved = True
        try:
            from ..db import get_setting, set_setting

            entry = self.summary()
            with db.connection(label="module_health.settle") as conn:
                rows = read_history(get_setting(conn, HISTORY_KEY))
                rows.append(entry)
                set_setting(conn, HISTORY_KEY, json.dumps(rows[-HISTORY_MAX:], ensure_ascii=False, separators=(",", ":")))
            return True
        except Exception:  # noqa: BLE001 - the history is a convenience; the start never fails on it
            log.warning("could not keep the start-up times", exc_info=True)
            return False


def read_history(raw: str | None) -> list[dict[str, Any]]:
    """The stored history, oldest first; anything unreadable is an empty history (never raises)."""
    try:
        rows = json.loads(raw) if raw else []
    except (TypeError, ValueError):
        return []
    return [r for r in rows if isinstance(r, dict) and isinstance(r.get("at"), str)][-HISTORY_MAX:] if isinstance(rows, list) else []


BOOT = BootClock()


# ------------------------------------------------------------------------------------------------------------- workers and switches

def _resolve(path: str) -> Any:
    import importlib

    mod, _sep, attr = path.partition(":")
    return getattr(importlib.import_module(f"smplwise.services.{mod}"), attr)


def worker_state(obj: Any) -> str:
    """"running" when the worker's thread is alive, "stopped" when it had one that ended, "idle" when it never started one here.
    A worker that IS a thread (thumbnails.WORKER) is read directly (review finding 16: it has no `thread` attribute and always read
    "idle"); a thread object never started here has no `ident`."""
    if isinstance(obj, threading.Thread):
        if obj.is_alive():
            return "running"
        return "idle" if obj.ident is None else "stopped"
    for name in ("thread", "_thread"):
        th = getattr(obj, name, None)
        if isinstance(th, threading.Thread):
            return "running" if th.is_alive() else "stopped"
    return "idle"


# worker id -> (alive, since): when this process first saw the worker in its current state (a change resets it)
_SEEN: dict[str, tuple[bool, float]] = {}


def observe(worker_id: str, alive: bool, now: float | None = None) -> float:
    now = _now() if now is None else now
    prev = _SEEN.get(worker_id)
    if prev is None or prev[0] != alive:
        _SEEN[worker_id] = (alive, now)
        return now
    return prev[1]


def _switch(conn: sqlite3.Connection, module: str) -> bool | None:
    path = SWITCHES.get(module)
    if path is None:
        return None
    try:
        return bool(_resolve(path)(conn))
    except Exception:  # noqa: BLE001 - an unreadable switch is shown as unknown, never as off
        return None


# ------------------------------------------------------------------------------------------------------------- modules

from .health_levels import level_of  # noqa: E402 - HEALTH-WARN-2620: `level` (ok | warning | error) beside every status

_ORDER = {"error": 3, "warn": 2, "ok": 1, "off": 0}


def module_of(check_id: str) -> str:
    if check_id.startswith(("recorder_time_", "recorder_api_")):
        return "video"
    for mid, ids in MODULES:
        if check_id in ids:
            return mid
    return "core"


def _worst(statuses: list[str]) -> str:
    return max(statuses, key=lambda s: _ORDER.get(s, 0)) if statuses else "off"


def modules_view(checks: list[dict[str, Any]], conn: sqlite3.Connection | None, *, workers: dict[str, tuple[tuple[str, str], ...]] | None = None,
                 now: float | None = None) -> list[dict[str, Any]]:
    """One row per module: its checks (from the health report), its workers' states, its switch, its status and "active since"."""
    now = _now() if now is None else now
    by_module: dict[str, list[dict[str, Any]]] = {m: [] for m in MODULE_IDS}
    for c in checks:
        # RECORDER-DOWN-2641: this page never probes, so a device nothing has asked yet (`unchecked`) is shown as not known and judges
        # no module - "not checked in this request" counted as a warning and kept the video module orange for good
        status = "unknown" if (c.get("meta") or {}).get("unchecked") else c.get("status")
        by_module[module_of(str(c.get("id") or ""))].append({"id": c.get("id"), "label": c.get("label"), "status": status,
                                                             "level": level_of(status), "detail": c.get("detail")})
    out: list[dict[str, Any]] = []
    with BOOT._lock:
        marks = dict(BOOT.marks)
    for mid in MODULE_IDS:
        rows: list[dict[str, Any]] = []
        for wid, path in (workers if workers is not None else WORKERS).get(mid, ()):
            try:
                state = worker_state(_resolve(path))
            except Exception:  # noqa: BLE001 - a worker this build does not have
                state = "idle"
            since = observe(f"{mid}.{wid}", state == "running", now) if state != "idle" else None
            rows.append({"id": wid, "state": state, "since": iso_utc(since) if since else None})
        switch = _switch(conn, mid) if conn is not None else None
        statuses = [c["status"] for c in by_module[mid] if c["status"] in _ORDER]
        running = [w for w in rows if w["state"] == "running"]
        if switch is False:
            status = "off"
        elif statuses and any(s != "off" for s in statuses):
            status = _worst(statuses)
        else:
            # no check of its own: on while a worker of it runs (or its switch is on). A worker that ended is shown on the module's
            # row, not judged here - several workers stop by design when their module is switched off (the water meters)
            status = "ok" if running or switch else "off"
        started = BOOT.process_started if mid == "core" else marks.get(mid)
        how = "start" if started else None
        if status != "off" and not started and running:
            seen = min(_SEEN[f"{mid}.{w['id']}"][1] for w in running)
            started, how = seen, "seen"
        out.append({"id": mid, "status": status, "level": level_of(status), "on": switch, "active_since": iso_utc(started) if started and status != "off" else None,
                    "since_kind": how if status != "off" else None, "checks": by_module[mid], "workers": rows})
    return out


# ------------------------------------------------------------------------------------------------------------- Home Assistant components

def _read_ha_live(settings: Any) -> dict[str, Any] | None:
    """One WebSocket session: every config entry (domain + state) and Home Assistant's own setup times. None when it fails."""
    from . import ha_client

    async def collect() -> dict[str, Any] | None:
        stop = asyncio.Event()
        out: dict[str, Any] = {}

        async def ready(call: Any) -> None:
            try:
                out["entries"] = await call("config_entries/get")
                out["setup"] = await call("integration/setup_info")
            finally:
                stop.set()

        async with asyncio.timeout(HA_TIMEOUT_S):
            await ha_client.ws_session(settings, ready, lambda _e: None, stop)
        entries = out.get("entries") or {}
        if entries.get("success") is not True:
            return None
        setup = out.get("setup") or {}
        return {"entries": entries.get("result"), "setup": setup.get("result") if setup.get("success") is True else None}

    try:
        return asyncio.run(collect())
    except Exception:  # noqa: BLE001 - Home Assistant unreachable or refused: the card says so
        return None


HA_READ: Callable[[Any], dict[str, Any] | None] = _read_ha_live  # test seam
_HA_CACHE: dict[str, Any] = {}  # "view": (when, the view); "gen": how many reads were made (a waiter sees that one ran meanwhile)
_HA_LOCK = threading.Lock()  # one Home Assistant read at a time: readers that miss together share one session
_HA_UP: dict[str, float] = {}  # domain -> when Arx first saw it loaded (reset when it is seen not loaded)


def components_of(raw: dict[str, Any], now: float | None = None) -> list[dict[str, Any]]:
    """The components' rows from one read (pure apart from the "seen loaded since" memory)."""
    now = _now() if now is None else now
    entries = [e for e in (raw.get("entries") or []) if isinstance(e, dict)]
    setup: dict[str, float] = {}
    for s in raw.get("setup") or []:
        if isinstance(s, dict) and isinstance(s.get("domain"), str) and isinstance(s.get("seconds"), (int, float)):
            setup[s["domain"]] = round(float(s["seconds"]), 2)
    out: list[dict[str, Any]] = []
    for domain, required in HA_COMPONENTS:
        mine = [str(e.get("state") or "unknown") for e in entries if e.get("domain") == domain]
        if not mine and not required:
            _HA_UP.pop(domain, None)
            continue
        if not mine:
            state, status = "not_installed", "error"
        elif all(s in HA_OK for s in mine):
            state, status = "loaded", "ok"
        elif any(s in HA_WAIT for s in mine):
            state, status = next(s for s in mine if s in HA_WAIT), "warn"
        else:
            state = next(s for s in mine if s not in HA_OK)
            status = "error" if required else "warn"
        if state == "loaded":
            _HA_UP.setdefault(domain, now)
        else:
            _HA_UP.pop(domain, None)
        up = _HA_UP.get(domain)
        out.append({"domain": domain, "required": required, "state": state, "status": status, "entries": len(mine),
                    "loaded": sum(1 for s in mine if s in HA_OK), "setup_s": setup.get(domain), "seen_up_since": iso_utc(up) if up else None})
    return out


def ha_view(settings: Any, *, fresh: bool = False, now: float | None = None) -> dict[str, Any]:
    from . import ha_client

    now = _now() if now is None else now
    if not ha_client.configured(settings):
        return {"available": False, "reason": "not_configured", "checked_at": None, "components": []}
    hit = _HA_CACHE.get("view")
    if hit is not None and not fresh and now - hit[0] < HA_TTL_S:
        return hit[1]
    seen = _HA_CACHE.get("gen", 0)
    with _HA_LOCK:
        hit = _HA_CACHE.get("view")
        # a read that ran while this one waited is this one's answer too (fresh or not); otherwise the TTL as above
        if hit is not None and (_HA_CACHE.get("gen", 0) != seen or (not fresh and now - hit[0] < HA_TTL_S)):
            return hit[1]
        raw = HA_READ(settings)
        view = ({"available": False, "reason": "unreachable", "checked_at": iso_utc(now), "components": []} if raw is None
                else {"available": True, "reason": None, "checked_at": iso_utc(now), "components": components_of(raw, now)})
        _HA_CACHE["view"] = (now, view)
        _HA_CACHE["gen"] = _HA_CACHE.get("gen", 0) + 1
    return view


_FRESH: dict[str, float] = {}  # "at": when the last fresh check was granted
_FRESH_LOCK = threading.Lock()


def take_fresh(now: float | None = None) -> bool:
    """May this `fresh=1` run (new device probes and a Home Assistant session)? At most once per FRESH_MIN_S for the whole add-on;
    a fresh asked sooner is answered from the caches (the answer's `checked_at` says how old it is)."""
    now = _now() if now is None else now
    with _FRESH_LOCK:
        last = _FRESH.get("at")
        if last is not None and 0 <= now - last < FRESH_MIN_S:
            return False
        _FRESH["at"] = now
        return True


# ------------------------------------------------------------------------------------------------------------- the answer

def build(settings: Any, conn: sqlite3.Connection, report: dict[str, Any], *, fresh: bool = False) -> dict[str, Any]:
    from ..db import get_setting

    now = _now()
    history = read_history(get_setting(conn, HISTORY_KEY))
    return {
        "checked_at": iso_utc(now),
        "uptime_s": int(now - BOOT.process_started),
        "status": report.get("status"),
        "level": level_of(report.get("status")),  # HEALTH-WARN-2620
        "modules": modules_view(report.get("checks") or [], conn, now=now),
        "boot": {**BOOT.view(), "history": list(reversed(history))},
        "ha": ha_view(settings, fresh=fresh, now=now),
    }


def _reset() -> None:
    BOOT.reset()
    _SEEN.clear()
    _HA_CACHE.clear()
    _HA_UP.clear()
    _FRESH.clear()


register_reset(__name__, ("BOOT", "_SEEN", "_HA_CACHE", "_HA_UP", "_FRESH"), _reset)
