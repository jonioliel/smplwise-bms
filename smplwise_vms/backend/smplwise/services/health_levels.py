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

The recorder rule (`recorder_problem`) is the ONE verdict about a recorder whose API, alarm channel or discovery fails; the summary, the
report, the recorder card, the notification and its cameras' status all read it (RECORDER-DOWN-2641: at the site of 14.12 the alert said
"not answering" while the health screen said "works as usual"). It is DEGRADED (a warning), not blocking, when:
- the video service answers (media_reach) and a media server is configured, AND
- the recorder has cameras registered (the previous camera list is used; live and playback streams are built from it), AND
- one of
  - ITS OWN video was seen to play (services/video_evidence.py: a live session received frames, or the check the poller makes while the
    API is silent got a picture - recent, and from after the outage began), or
  - the silence does not count yet (recorder_health.outage: `offline_after_min` minutes and three failed checks), or
  - it is a Provision-ISR (its HTTP API and its RTSP are separate services) and nothing is known about its video either way: "not known",
    never "works". A Hikvision recorder's alert stream and recording search are the same service as its API, so for it no proof is an error.
After a restart of Arx there is no evidence yet: what the open alert of the recorder said stands until there is (recorder_health.open_alerts),
so a recorder that was red does not turn orange because Arx was updated.
Otherwise the problem is an error. Never a device call: cached states and evidence only."""
from __future__ import annotations

import sqlite3
from typing import Any
from urllib.parse import parse_qs, quote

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
    """How bad a failing API / alarm channel / discovery of `recorder_id` is: `{"blocking", "video", "settled", "since", "error"}`. `video`
    is `ok` (its own video was seen to play), `unknown` (not known either way, or the silence does not count yet), `failed` (no video),
    `no_cameras`, `service_down` (the video service does not answer or is not configured) or `unproven` (a Hikvision recorder without
    proof, or a recorder whose open alert from before a restart says so and nothing proved otherwise yet). Degraded (not blocking) only for `ok` and `unknown`. `settled` / `since` / `error`: the recorder health poller's outage
    (recorder_health.outage), False / None / None while the recorder answers it or it has not checked."""
    from ..capabilities import go2rtc_url
    from . import media_reach, recorder_health, video_evidence
    from .recorders import vendor_io

    out = recorder_health.outage(conn, recorder_id, settings=settings)
    facts = {"settled": bool(out and out["settled"]), "since": out["since"] if out else None, "error": out["error"] if out else None}

    def verdict(blocking: bool, video: str) -> dict[str, Any]:
        return {"blocking": blocking, "video": video, **facts}

    if not go2rtc_url(settings) or media_reach.REACH.unreachable(settings):
        return verdict(True, "service_down")
    if _camera_count(conn, recorder_id) == 0:
        return verdict(True, "no_cameras")
    ev = video_evidence.view(recorder_id, since=out["seen_from"] if out else None)
    if ev["state"] == "ok":
        return verdict(False, "ok")
    if out is not None and not out["settled"]:
        return verdict(False, "unknown")
    if ev["state"] == "failed":
        return verdict(True, "failed")
    if out is not None and out["was_blocking"] is not None:
        return verdict(True, "unproven") if out["was_blocking"] else verdict(False, "unknown")
    try:
        from ..recorder_scope import settings_for

        provision = vendor_io.handles(settings_for(settings, recorder_id))
    except Exception:  # noqa: BLE001 - an unknown recorder is judged like a Hikvision one (the stricter rule)
        provision = False
    return verdict(False, "unknown") if provision else verdict(True, "unproven")


# RECORDER-ALERT-LINK-2630 (owner): the "no events from the recorder" alert - the summary item `nvr_push` and the bell's `system.health`
# row - leads straight to the push-setup steps ("איך מגדירים?", frontend recorder-push-help) of THAT recorder. The health tab opens the
# steps for the recorder its address names in `push_help=<id>`; the notification centre opens them in place (notify.serialize `push_help`).
PUSH_HELP_PARAM = "push_help"
PUSH_HELP_BASE = "#/system/diagnostics?tab=health"


def push_help_link(recorder_id: str) -> str:
    """The deep link of the push-setup steps of `recorder_id` (the health tab, the dialog open)."""
    return f"{PUSH_HELP_BASE}&{PUSH_HELP_PARAM}={quote(str(recorder_id), safe='')}"


def push_help_recorder(link: str | None) -> str | None:
    """The recorder a push-help deep link names; None for any other link (an older row's plain `#/system/diagnostics`)."""
    if not link or "?" not in link:
        return None
    values = parse_qs(link.split("?", 1)[1]).get(PUSH_HELP_PARAM) or []
    return values[0] if values and values[0] else None


def recorder_name(conn: sqlite3.Connection, recorder_id: str) -> str:
    """The recorder's name as the administrator saved it ("" when unknown) - data, shown as written."""
    try:
        row = conn.execute("SELECT name FROM recorders WHERE id = ?", (recorder_id,)).fetchone()
    except sqlite3.Error:
        return ""
    return str(row[0] or "") if row else ""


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
