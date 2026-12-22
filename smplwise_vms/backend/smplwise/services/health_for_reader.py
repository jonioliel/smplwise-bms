"""PAGE-ACCESS-2770-SWEEP: the health answers without what names a recorder or a camera closed to the reader by his recorder choice.

The report, the summary and the capability block are built about the whole installation (cached states, several readers - the notifier and
the fleet report among them), so the choice is applied to the finished answer. A person without a choice gets the very object that was built.
The counts of the whole installation (how many cameras the discovery found) stay: they name nothing."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..config import Settings
from ..mode import is_ha_only
from . import health_levels
from . import health_report as hr
from .page_sources import Sources

PERMISSION = "system.configure"
READ_PERMISSIONS = (PERMISSION, "nvr.configure")  # any right of the line opens them (page_access.RIGHT_OF): the two stand for all of `nvr.*`
OF_THE_FIRST = frozenset({"nvr", "nvr_api", "nvr_push", "events_ingest"})  # about the first recorder even when they do not name it


def _about(row: dict[str, Any], named: dict[str, Any], first: str) -> str | None:
    """The recorder a line of the report (its facts in `meta`) or an item of the summary is about."""
    rid = named.get("recorder_id")
    if rid:
        return str(rid)
    if row["id"] in OF_THE_FIRST:
        return first
    return row["id"].removeprefix("recorder_time_") if row["id"].startswith("recorder_time_") else None


def report(doc: dict[str, Any], settings: Settings, conn: sqlite3.Connection, sources: Sources) -> dict[str, Any]:
    """`health_report.build`'s answer for one reader; the overall status is the worst of the lines he gets."""
    recs, cams = sources.closed_recorders(PERMISSION), sources.closed_cameras(PERMISSION)
    if not recs and not cams:
        return doc
    first = hr._primary(settings)
    off = is_ha_only(settings)
    # these say names inside their sentence: written again without the closed ones (None = nothing is left to say)
    again = {"stream_sync": lambda: hr._stream_sync_check(conn, recs), "video_colour": lambda: hr._colour_check(settings, conn, cams),
             "warranty": lambda: hr._warranty_check(conn, recs | cams), "self_heal": lambda: hr._self_heal_check(settings, conn, off, recs)}
    checks = []
    for c in doc["checks"]:
        if _about(c, c.get("meta") or {}, first) in recs:
            continue
        kept = again[c["id"]]() if c["id"] in again else c
        if kept is not None:
            checks.append(kept)
    health_levels.add_levels(checks)
    worst = hr._worst(checks)
    return {**doc, "status": worst, "level": health_levels.level_of(worst), "checks": checks, "capabilities": capabilities(doc["capabilities"], sources)}


def summary(doc: dict[str, Any], settings: Settings, sources: Sources) -> dict[str, Any]:
    """`health_report.summary`'s answer for one reader: an item about a recorder on which he has no right at all is not shown to him. A person
    limited to saved views keeps the items of the recorders behind them - they explain why his cameras are dark."""
    if not sources.limited:
        return doc
    first = hr._primary(settings)
    items = [i for i in doc["items"] if (rid := _about(i, i, first)) is None or sources.reaches_recorder(rid)]
    if len(items) == len(doc["items"]):
        return doc
    worst = "error" if any(i["status"] == "error" for i in items) else "warn" if items else "ok"
    return {**doc, "status": worst, "level": health_levels.level_of(worst), "items": items}


def capabilities(block: dict[str, Any], sources: Sources) -> dict[str, Any]:
    """The capability block (/me, /health, /health/report, /setup/state): its recorder list without the closed ones."""
    if not sources.limited or "recorders" not in block:
        return block
    return {**block, "recorders": [r for r in block["recorders"] if sources.recorder(r["id"], *READ_PERMISSIONS)]}


def wizard(state: dict[str, Any], conn: sqlite3.Connection, settings: Settings, sources: Sources) -> dict[str, Any]:
    """`setup_wizard.build_state`'s answer for one reader: the step of a closed first recorder keeps its status alone, the camera step is
    counted and named over the open cameras, and the video-service step names no recorder and no stream."""
    from . import setup_wizard

    recs, cams = sources.closed_recorders(PERMISSION), sources.closed_cameras(PERMISSION)
    if not recs and not cams:
        return state
    steps = {s["id"]: s for s in state["steps"]}

    def bare(sid: str) -> dict[str, Any]:
        s = steps[sid]
        return {**s, "summary": s["title"], "facts": [], "evidence": {}, "problem": None, "warnings": []}

    if hr._primary(settings) in recs:
        steps["nvr"] = bare("nvr")
    elif recs:  # the further recorders the step names in its evidence
        ev = dict(steps["nvr"]["evidence"] or {})
        if "recorders" in ev:
            ev["recorders"] = [r for r in ev["recorders"] if r not in recs]
        if ev.get("discovery_errors"):
            ev["discovery_errors"] = {r: e for r, e in ev["discovery_errors"].items() if r not in recs}
        steps["nvr"] = {**steps["nvr"], "evidence": ev}
    steps["go2rtc"] = bare("go2rtc")
    if steps["camera"]["status"] != "not_applicable":
        steps["camera"] = setup_wizard.camera_step(conn, steps["nvr"]["status"], cams)
    return {**state, "steps": [steps[s["id"]] for s in state["steps"]], "capabilities": capabilities(state["capabilities"], sources)}


def closed_check(row: dict[str, Any], settings: Settings, closed: frozenset[str]) -> bool:
    """Is this line of the health report about a recorder in `closed` (the readiness page repeats some of the lines)?"""
    return bool(closed) and _about(row, row.get("meta") or {}, hr._primary(settings)) in closed
