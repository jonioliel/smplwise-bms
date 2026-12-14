"""SUPPORT-WINDOW-2670: what an installer sees in a support window - the state of the system, its recorders and its cameras. Read only.

Built from the product's own reports (services/health_report, services/recorder_health), never from a second probe. Two allow-lists decide
what leaves: CHECKS (a health check added to the product later is not shown until somebody adds it here) and the fields copied by name
below. No people, no recordings, no audit rows, no `meta`, no address: every text also goes through the log export's redaction."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..i18n import localize
from . import log_export

CHECKS = frozenset({"db", "storage", "nvr", "go2rtc", "ha_sync", "bridge", "events_ingest", "events_derive", "discovery", "stream_sync", "video_webrtc",
                    "video_colour", "thumbnails", "exports", "backups", "recording_proof", "self_heal", "process_restarts", "portal_start"})
CHECK_PREFIXES = ("recorder_api_", "recorder_time_")


def _text(value: Any, lang: str) -> str:
    return log_export.redact(str(localize(value, lang))) if value not in (None, "") else ""


def _checks(report: dict[str, Any], lang: str) -> list[dict[str, Any]]:
    return [{"id": str(c["id"]), "label": _text(c["label"], lang), "status": c["status"], "level": c["level"], "detail": _text(c["detail"], lang)}
            for c in report["checks"] if c["id"] in CHECKS or str(c["id"]).startswith(CHECK_PREFIXES)]


def _state(section: Any) -> str | None:
    return str(section["state"]) if isinstance(section, dict) and section.get("state") else None


def _recorder(r: dict[str, Any], lang: str) -> dict[str, Any]:
    api, disks, rec, ch, clock = (r.get(k) if isinstance(r.get(k), dict) else {} for k in ("api", "disks", "recording", "channels", "clock"))
    return {
        "id": str(r["id"]), "name": _text(r["name"], lang), "status": r["status"], "checked_at": r.get("checked_at"), "vendor": r.get("vendor"),
        "model": _text(r.get("model"), lang) or None, "firmware": _text(r.get("firmware"), lang) or None,
        "api": {"state": _state(api), "text": _text(api.get("text"), lang) or None, "latency_ms": api.get("latency_ms")},
        "disks": {"state": _state(disks), "free_pct": disks.get("free_pct"), "count": len(disks.get("items") or []) if disks.get("items") is not None else None},
        "recording": {"state": _state(rec), "recording": rec.get("recording"), "expected": rec.get("expected")},
        "channels": {"state": _state(ch), "connected": ch.get("connected"), "total": ch.get("total"),
                     "disconnected": [_text(d.get("name"), lang) for d in ch.get("disconnected") or []][:50]},
        "clock": {"state": _state(clock), "drift_s": clock.get("drift_s")},
    }


def _cameras(conn: sqlite3.Connection, lang: str) -> list[dict[str, Any]]:
    names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM recorders WHERE removed_at IS NULL").fetchall()}
    gone = {r[0] for r in conn.execute("SELECT id FROM recorders WHERE removed_at IS NOT NULL").fetchall()}
    rows = conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled, status, last_seen_at FROM cameras ORDER BY sort_order, channel").fetchall()
    return [{"id": r["id"], "name": _text(r["alias"] or r["name_source"] or str(r["channel"]), lang), "channel": r["channel"], "recorder_id": r["recorder_id"],
             "recorder_name": _text(names.get(r["recorder_id"]) or r["recorder_id"], lang), "status": r["status"], "enabled": bool(r["enabled"]),
             "last_seen_at": r["last_seen_at"]} for r in rows if r["recorder_id"] not in gone]


def build(settings: Any, conn: sqlite3.Connection, report: dict[str, Any], lang: str) -> dict[str, Any]:
    """`report`: services/health_report.build's answer (the caller runs it - it may ask the devices - outside its write lock)."""
    from . import recorder_health

    return {
        "status": report["status"], "level": report["level"], "version": report["version"], "mode": report["mode"], "uptime_s": report["uptime_s"],
        "checked_at": report["checked_at"], "checks": _checks(report, lang),
        "recorders": [_recorder(r, lang) for r in recorder_health.view(conn, settings)], "cameras": _cameras(conn, lang),
    }
