"""HEALTH-WARN-2620 (owner 10.12): three health levels - `ok` (green), `warning` (orange) and `error` (red) - and the rule that
decides whether a recorder problem is blocking.

The owner's site (Provision-ISR, 2.61.0) showed a permanent red banner "NVR disconnected ... camera discovery failed" while live video
and recordings played: the recorder's HTTP API did not answer, its RTSP did. His words: this is not a disabling problem, it must bother
him less, and system health needs an orange state for it.

Levels. Every status the health report, the summary and the module page already use maps to one level (`level_of`); the wire keeps
`status` (ok | warn | error | off) and adds `level` beside it:

    ok, off (not part of this installation), unknown  -> ok
    warn                                              -> warning
    error                                             -> error

`error` is kept for BLOCKING problems only: live video or recordings broken (the video service unreachable, a recorder whose live
sessions fail), the database or the add-on storage failing, no media server with a recorder, the platform refusing the add-on, or no
recorder that can play at all (no camera known). A degraded but working state is a `warning`.

The recorder rule (`recorder_problem`). A recorder whose API, alarm channel or discovery fails is DEGRADED (a warning), not blocking,
when its video path is known or expected to work:
- the video service answers (media_reach) and a media server is configured, AND
- the recorder has cameras registered (the previous camera list is used; live and playback streams are built from it), AND
- the live sessions of its cameras did not fail lately (services/video_evidence.py: no failure newer than the last success), AND
- either the recorder is a Provision-ISR (its HTTP API and its RTSP are separate services: an API that does not answer says nothing
  about the video - the owner's case) or a live session of its cameras played within video_evidence.RECENT_OK_S (a Hikvision
  recorder's alert stream and recording search share ISAPI with nothing else, so without that proof its outage stays an error, as
  before this change).
Otherwise the problem stays an error. Never a device call: cached states and the live sessions' own outcomes only."""
from __future__ import annotations

import sqlite3
from typing import Any

LEVELS = ("ok", "warning", "error")
_LEVEL_OF = {"ok": "ok", "off": "ok", "unknown": "ok", "warn": "warning", "error": "error"}

# the setting (system.configure, audited with every settings change): show the non-blocking warnings in the top banner too
BANNER_WARNINGS_KEY = "health.banner_warnings"


def level_of(status: str | None) -> str:
    """The level of a check / item / section status; an unknown word is `ok` (never louder than what it says)."""
    return _LEVEL_OF.get(status or "", "ok")


def add_levels(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Every row (a check, a summary item, a module) gets `level` from its `status`, in place; returns the list."""
    for row in rows:
        row["level"] = level_of(row.get("status"))
    return rows


def banner_warnings(conn: sqlite3.Connection) -> bool:
    from ..db import get_setting

    try:
        return (get_setting(conn, BANNER_WARNINGS_KEY, "false") or "false") == "true"
    except sqlite3.Error:
        return False


def _camera_count(conn: sqlite3.Connection, recorder_id: str) -> int:
    try:
        return int(conn.execute("SELECT COUNT(*) FROM cameras WHERE recorder_id = ?", (recorder_id,)).fetchone()[0])
    except sqlite3.Error:
        return 0


def recorder_problem(settings: Any, conn: sqlite3.Connection, recorder_id: str) -> dict[str, Any]:
    """How bad a failing API / alarm channel / discovery of `recorder_id` is: `{"blocking": bool, "video": word}`. `video` is
    `ok` (a live session played lately), `unknown` (no evidence either way - a Provision recorder only), `failed` (its live sessions
    fail), `no_cameras`, `service_down` (the video service does not answer or is not configured) or `unproven` (a Hikvision recorder
    without a recent live session). Degraded (not blocking) only for `ok` and `unknown`."""
    from ..capabilities import go2rtc_url
    from . import media_reach, video_evidence
    from .recorders import vendor_io

    if not go2rtc_url(settings) or media_reach.REACH.unreachable(settings):
        return {"blocking": True, "video": "service_down"}
    if _camera_count(conn, recorder_id) == 0:
        return {"blocking": True, "video": "no_cameras"}
    ev = video_evidence.view(recorder_id)
    if ev["state"] == "failed":
        return {"blocking": True, "video": "failed"}
    try:
        from ..recorder_scope import settings_for

        provision = vendor_io.handles(settings_for(settings, recorder_id))
    except Exception:  # noqa: BLE001 - an unknown recorder is judged like a Hikvision one (the stricter rule)
        provision = False
    if ev["state"] == "ok" and (provision or (ev["ok_age_s"] is not None and ev["ok_age_s"] < video_evidence.RECENT_OK_S)):
        return {"blocking": False, "video": "ok"}
    if provision:
        return {"blocking": False, "video": "unknown"}
    return {"blocking": True, "video": "unproven"}


def push_recorder(settings: Any, recorder_id: str) -> bool:
    """A Provision-ISR recorder whose alarms come by push: the connection says `event_mode: push`, or the device's own API list (cached,
    no request) names no alarm-status read. Its ISAPI-style alert stream is not in use. Never a device call."""
    from .recorders import vendor_io

    try:
        from ..recorder_scope import settings_for

        rs = settings_for(settings, recorder_id)
        if not vendor_io.handles(rs):
            return False
        ad = vendor_io.adapter(rs, recorder_id)
        return ad.event_mode() == "push" or ad.push_only_cached()
    except Exception:  # noqa: BLE001 - never fails the report
        return False
