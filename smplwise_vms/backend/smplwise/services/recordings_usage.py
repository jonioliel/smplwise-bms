"""Recording storage per camera from the recorder's own file list (RECDB-CARD-2600; HA 2026.12 capabilities plan, item 6: "real
recording data per camera instead of the demo figures").

The smallest measured figure the recorder gives us: for yesterday's complete local day, the recording search
(recordings.list_matches_why - the same paged, serialized, read-only ISAPI search as playback and the timeline) lists one match per
recording file, and a Hikvision recorder puts each file's size in bytes into the match's playback address (`...&size=<bytes>`). Per
camera this module sums those sizes and the recorded time inside the day:
- `bytes` is MEASURED (the recorder's own number), null when no file carried a size;
- `coverage` is `partial` when the search said so (page cap, a repeated page, the repeated autumn hour) or when any file had no size
  - a partial day is never shown as a complete one;
- `held_estimate_bytes` = that day's bytes x the camera's MEASURED retention days (the oldest recording the recorder still has, from
  the storage report when it is in memory) - an ESTIMATE, labelled as one, only when both numbers exist.
A file that crosses midnight counts whole (the recorder gives one size per file); its recorded time is clipped to the day.

Only cameras of a ready Hikvision recorder are asked. A camera without a recorder (standalone), a Frigate camera, a Provision-ISR
recorder (no file size in its search) or a camera without a recording track is listed with the reason it was not asked - never
called. A camera without a name of its own is sent with `name` null and its `channel`: the screen names it in its own language.

What it costs (review fixes, Fable 09.12, finding 10): yesterday does not change, so each camera's measured day is kept for the whole
day (`_day`: per camera, recorder, channel and track - a remapped camera is searched again; a failed search is not kept and is
retried). The report around it (names, retention, the held estimate) is rebuilt at most every CACHE_S and then searches only the
cameras not measured yet. `fresh` searches every camera again, but not more often than every FRESH_MIN_S: a `fresh` call inside that
interval - also one that waited while another build ran - answers the report just built. One build at a time. Nothing is written to
any device."""
from __future__ import annotations

import datetime as dt
import re
import sqlite3
import threading
import time
from typing import Any

from ..config import Settings
from ..db import unlocked
from ..errors import reason_of
from ..test_reset import register_reset
from . import recordings
from .settings_store import setting_value
from .timeutil import UTC, iso_utc, local_day_bounds, nvr_span_to_utc, zone

CACHE_S = 3600
FRESH_MIN_S = 60  # the shortest interval between two searches of every camera ("read again from the recorder")
SIZE_RE = re.compile(r"[?&]size=(\d+)(?:&|$)")
HIKVISION = "hikvision"
STANDALONE = "standalone"

_cache: dict[str, tuple[float, dict[str, Any]]] = {}
# yesterday's measured day per camera, kept for the whole day: {"key": "<zone>:<day>", "cams": {camera key: measurement}}
_day: dict[str, Any] = {"key": None, "cams": {}}
_lock = threading.Lock()
_build_lock = threading.Lock()


def _clock() -> float:
    return time.time()


def _camera_key(cam: dict[str, Any]) -> str:
    """What a kept measurement belongs to: the camera on its recorder, channel and track (a remapped camera is searched again)."""
    return f"{cam['id']}|{cam.get('recorder_id')}|{cam.get('channel')}|{cam.get('main_track')}"


def file_size(playback_uri: str) -> int | None:
    """The `size=` value of a recording match's playback address (bytes), None when the recorder did not put one there."""
    m = SIZE_RE.search((playback_uri or "").replace("&amp;", "&"))
    return int(m.group(1)) if m else None


def _retention_days() -> dict[str, float]:
    """camera id -> measured retention days from the storage reports already in memory (never builds one: that costs a search per
    camera of its own)."""
    from . import storage

    out: dict[str, float] = {}
    with storage._lock:
        reports = [hit[1] for hit in storage._cache.values()]
    for rep in reports:
        for c in rep.get("cameras") or []:
            if c.get("retention_days") is not None:
                out[str(c["camera_id"])] = float(c["retention_days"])
    return out


def _skip_reason(settings: Settings, cam: dict[str, Any]) -> str | None:
    from ..recorder_scope import camera_settings, ready
    from .recorders import vendor_io

    vendor = (cam.get("recorder_vendor") or HIKVISION).lower()
    if cam.get("recorder_id") == STANDALONE or vendor == STANDALONE:
        return "no_recorder"
    if vendor != HIKVISION:
        return "not_supported"
    if not cam.get("main_track"):
        return "no_track"
    rs = camera_settings(settings, cam)
    if vendor_io.handles(rs):
        return "not_supported"
    if not ready(rs):
        return "recorder_not_ready"
    return None


def measure_camera(settings: Settings, cam: dict[str, Any], start: dt.datetime, end: dt.datetime, tz_name: str) -> dict[str, Any]:
    """One camera's day: files, measured bytes, recorded seconds inside [start, end), coverage."""
    matches, coverage, _pages, why = recordings.list_matches_why(settings, cam, start, end, tz_name)
    tz = zone(tz_name)
    total = 0
    sized = 0
    seconds = 0.0
    for m in matches:
        size = file_size(m.playback_uri)
        if size is not None:
            total += size
            sized += 1
        span = nvr_span_to_utc(m.start_raw, m.end_raw, tz, start, end)
        if span is not None:
            s_utc, e_utc, _amb = span
            seconds += max(0.0, (min(e_utc, end) - max(s_utc, start)).total_seconds())
    missing = len(matches) - sized
    partial = coverage != "complete" or missing > 0
    return {"status": "measured", "reason": why or ("missing_size" if missing else None), "files": len(matches), "missing_size": missing,
            "bytes": total if sized else None, "recorded_s": int(round(seconds)), "coverage": "partial" if partial else "complete"}


def build(settings: Settings, cams: list[dict[str, Any]], tz_name: str, now: dt.datetime, fresh: bool = False) -> dict[str, Any]:
    tz = zone(tz_name)
    day = now.astimezone(tz).date() - dt.timedelta(days=1)
    start, end = local_day_bounds(day, tz)
    day_key = f"{tz_name}:{day.isoformat()}"
    with _lock:
        if _day["key"] != day_key:  # a new day: the measurements of the day before are dropped
            _day.update({"key": day_key, "cams": {}})
        kept: dict[str, dict[str, Any]] = {} if fresh else dict(_day["cams"])
    measured_now: dict[str, dict[str, Any]] = {}
    retention = _retention_days()
    rows: list[dict[str, Any]] = []
    for cam in cams:
        entry: dict[str, Any] = {
            # finding 17: no Hebrew built here - a camera without a name of its own is named by the screen from its channel
            "camera_id": cam["id"], "name": cam.get("alias") or cam.get("name_source") or None, "channel": cam["channel"],
            "recorder_id": cam.get("recorder_id"), "status": "skipped", "reason": None, "files": 0, "missing_size": 0, "bytes": None,
            "recorded_s": 0, "coverage": "unknown", "retention_days": retention.get(str(cam["id"])), "held_estimate_bytes": None,
        }
        why = _skip_reason(settings, cam)
        if why:
            entry["reason"] = why
            rows.append(entry)
            continue
        ck = _camera_key(cam)
        if ck in kept:
            entry.update(kept[ck])  # yesterday's answer, measured earlier today
        else:
            try:
                got = measure_camera(settings, cam, start, end, tz_name)
            except Exception as exc:  # noqa: BLE001 - one recorder that does not answer must not hide the other cameras
                entry.update({"status": "error", "reason": reason_of(exc)})  # not kept: retried at the next build
            else:
                measured_now[ck] = got
                entry.update(got)
        if entry["bytes"] is not None and entry["retention_days"] is not None:
            entry["held_estimate_bytes"] = int(entry["bytes"] * entry["retention_days"])
        rows.append(entry)
    with _lock:
        if _day["key"] == day_key:
            _day["cams"].update(measured_now)
    rows.sort(key=lambda r: (r["bytes"] is None, -(r["bytes"] or 0), str(r["name"] or ""), r["channel"]))
    return {
        "generated_at": iso_utc(now), "cached": False, "day": day.isoformat(), "timezone": tz_name,
        "window": {"from": iso_utc(start), "to": iso_utc(end)}, **_totals(rows),
    }


def _totals(rows: list[dict[str, Any]]) -> dict[str, Any]:
    measured = [r for r in rows if r["status"] == "measured" and r["bytes"] is not None]
    return {"cameras": rows, "measured_cameras": len(measured), "total_bytes": sum(r["bytes"] for r in measured),
            "partial": any(r["coverage"] == "partial" for r in measured)}


def without(report: dict[str, Any], closed: frozenset[str]) -> dict[str, Any]:
    """PAGE-ACCESS-2770-SWEEP: the (shared, cached) report without the cameras closed to one reader, its totals over the rest."""
    return {**report, **_totals([r for r in report["cameras"] if str(r["camera_id"]) not in closed])} if closed else report


def _cached(key: str, fresh: bool) -> dict[str, Any] | None:
    """The report built for `key` while it still answers this caller: CACHE_S for an ordinary read, FRESH_MIN_S for `fresh`."""
    with _lock:
        hit = _cache.get(key)
    if hit and _clock() - hit[0] < (FRESH_MIN_S if fresh else CACHE_S):
        return {**hit[1], "cached": True}
    return None


def report(settings: Settings, conn: sqlite3.Connection, fresh: bool = False, now: dt.datetime | None = None) -> dict[str, Any]:
    """Cached per local day for CACHE_S (`fresh`: FRESH_MIN_S); one build at a time - a caller that waited for a build answers it."""
    now = now or dt.datetime.now(UTC)
    tz_name = setting_value(conn, "time.zone")
    key = f"{tz_name}:{(now.astimezone(zone(tz_name)).date() - dt.timedelta(days=1)).isoformat()}"
    hit = _cached(key, fresh)
    if hit is not None:
        return hit
    cams = [dict(r) for r in conn.execute(
        "SELECT c.*, r.vendor AS recorder_vendor FROM cameras c LEFT JOIN recorders r ON r.id = c.recorder_id "
        "WHERE c.enabled = 1 ORDER BY c.sort_order, c.channel").fetchall()]
    with unlocked(conn):
        with _build_lock:
            hit = _cached(key, fresh)  # built by another caller while this one waited
            if hit is not None:
                return hit
            out = build(settings, cams, tz_name, now, fresh=fresh)
            with _lock:
                _cache.clear()  # one day kept: yesterday's answer replaces the day before's
                _cache[key] = (_clock(), out)
    return out


def invalidate() -> None:
    with _lock:
        _cache.clear()
        _day.update({"key": None, "cams": {}})


register_reset(__name__, ("_cache", "_day"), invalidate)  # CR-SINGLETON-RESETS-2460 (tests/test_singletons_registered.py)
