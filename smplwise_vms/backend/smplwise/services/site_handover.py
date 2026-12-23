"""SITE-HANDOVER-2640: the site handover report - ONE PDF the installer produces at the end of an installation (and again at a yearly
service visit), built on the readiness score (services/readiness.py) and the report PDF engine of the monthly building report
(services/building_report_pdf.py: the isolated render child, WeasyPrint first, fpdf2 as the fallback).

    build(...)  ->  the report MODEL (JSON): the site, the readiness score with its checks, every recorder, every enabled camera
                    (name, room / floor, stream settings, retention, model / firmware where known, online state, the snapshot's
                    reference), the intercom stations Arx knows, the equipment register (services/equipment_register.py), the open
                    issues and the two signature lines
    html_of(model)       the printable HTML (Hebrew RTL first, English LTR; bundled fonts only; snapshots by reference only)
    camera_facts(c, m)   a camera's facts for the fallback engine's card (services/site_handover_engine.py draws the same sections)

What may leave the installation in this PDF (docs/security: a deliberate export by an authorised user, never by default):
* a serial number only when the copy's setting allows it (`handover.serial_installer` default ON, `handover.serial_customer` default OFF);
* a recorder's network address only when `handover.show_network` is ON (default OFF);
* never a hardware address: Arx stores none, and one inside a device's NAME is masked in both copies (services/site_handover_issues.py);
* never a person's own device (a phone, a watch, a vehicle); a device nobody tied to the site is counted without its name (same module);
* a camera's picture only when `handover.include_snapshots` is ON and the caller holds `video.live` on that camera - the same rule as
  GET /cameras/{id}/snapshot.jpg;
* never a credential, a stream address, a token or a person's name other than the customer / installer names typed for this purpose.

Read-only toward devices except the optional snapshot refresh (routers/site_handover.py: the snapshot route's own fetch path with its
per-recorder slots, inside a time budget). Nothing here writes to a device. Every behaviour is a `handover.*` setting (system.configure,
audited)."""
from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
import logging
import sqlite3
from typing import Any, Callable

from ..count_form import fmt
from ..audit import audit
from ..config import Settings
from ..db import get_setting, set_setting
from ..errors import field_error
from ..i18n import register, t, text
from ..rbac import Principal
from . import values
from .timeutil import zone

log = logging.getLogger("smplwise.site_handover")
E = html.escape
UTC = dt.timezone.utc

PERMISSION = "reports.handover"      # produce the PDF and read the summary (site_admin, system_admin)
CONFIGURE = "system.configure"       # change the settings and edit the equipment register
PDF_ACTION = "reports.handover.pdf"  # the audit action of a PDF that was handed out (`last_report` reads it back)
COPIES = ("installer", "customer")
SNAP_SCHEME = "handover-snap:"       # the only picture references the HTML carries; the render child resolves them from the job
SNAP_MAX = (640, 360)                # a snapshot is re-encoded to at most this size (JPEG) before it reaches the render child
SNAP_QUALITY = 72
MAX_CAMERAS = 256                    # a model never lists more cameras (the page cap of the engine stops a larger PDF anyway)
MAX_ISSUES = 40                      # issues one PDF prints (services/site_handover_issues groups them first); what is left out is counted

register("handover", {
    "invalid_setting": ("ערך לא תקין בהגדרות דוח המסירה.", "A handover report setting has an invalid value."),
    "pdf_unavailable": ("לא ניתן להפיק את דוח המסירה כרגע.", "The handover report cannot be produced right now."),
    "pdf_too_large": ("דוח המסירה גדול מדי. אפשר לכבות את התמונות בהגדרות ולנסות שוב.",
                      "The handover report is too large. Turn the pictures off in the settings and try again."),
    "health.label": ("אחריות ציוד", "Equipment warranty"),
    "health.detail": ("{n} פריטים עם אחריות שמסתיימת ב-{days} הימים הקרובים. הראשון: {first} ({date}).",
                      "{n} items whose warranty ends in the next {days} days. First: {first} ({date})."),
    "register.unknown_device": ("הפריט לא נמצא ברשימת הציוד.", "The item is not in the equipment list."),
    "register.invalid": ("ערך לא תקין בפנקס הציוד.", "An equipment register value is not valid."),
    "register.order": ("תאריך סוף האחריות לא יכול להיות לפני תאריך ההתקנה.", "The warranty end cannot be before the install date."),
})


def _bool(v: str) -> bool:
    return v in ("true", "false")


def _int_in(lo: int, hi: int) -> Callable[[str], bool]:
    return lambda v: v.isdigit() and lo <= int(v) <= hi


def _text_max(n: int) -> Callable[[str], bool]:
    return lambda v: len(v) <= n and not any(ord(ch) < 32 for ch in v)


# key -> (default, valid). Every value is a string in the settings table (services/values.checked_setting reads it).
SETTINGS: dict[str, tuple[str, Callable[[str], bool]]] = {
    "handover.site_name": ("", _text_max(120)),               # the site name on the cover; empty = the names of the sites in the map
    "handover.include_snapshots": ("true", _bool),            # a current picture of every camera the caller may watch live
    "handover.refresh_snapshots": ("true", _bool),            # ask the recorder for a new picture when the stored one is older than:
    "handover.snapshot_max_age_min": ("60", _int_in(1, 1440)),
    "handover.snapshot_budget_s": ("30", _int_in(5, 120)),    # all the refreshes of one PDF together take at most this long
    "handover.serial_installer": ("true", _bool),             # serial numbers in the installer's copy
    "handover.serial_customer": ("false", _bool),             # serial numbers in the customer's copy
    "handover.show_network": ("false", _bool),                # recorders' network addresses (both copies)
    "handover.include_register": ("true", _bool),             # the equipment register section
    "handover.include_issues": ("true", _bool),               # the open issues section
    "handover.warranty_notice_days": ("30", _int_in(0, 365)),  # an orange health notice this many days before a warranty ends (0 = off)
}
BOOL_KEYS = frozenset(k for k, (d, _v) in SETTINGS.items() if d in ("true", "false"))


def setting(conn: sqlite3.Connection, key: str) -> str:
    return values.checked_setting(conn, SETTINGS, key)


def flag(conn: sqlite3.Connection, key: str) -> bool:
    return setting(conn, key) == "true"


def number(conn: sqlite3.Connection, key: str) -> int:
    return int(setting(conn, key))


def settings_view(conn: sqlite3.Connection) -> dict[str, Any]:
    """The settings as the screen edits them: booleans as booleans, numbers as numbers, the site name as text."""
    out: dict[str, Any] = {}
    for key in SETTINGS:
        raw = setting(conn, key)
        out[key] = raw == "true" if key in BOOL_KEYS else raw if key == "handover.site_name" else int(raw)
    return out


def _as_stored(key: str, value: Any) -> str | None:
    """The stored text of one edited value, or None when it is not valid for the key."""
    if key in BOOL_KEYS:
        return ("true" if value else "false") if isinstance(value, bool) else None
    if key == "handover.site_name":
        return value.strip() if isinstance(value, str) and SETTINGS[key][1](value.strip()) else None
    if isinstance(value, bool) or not isinstance(value, int):
        return None
    raw = str(value)
    return raw if SETTINGS[key][1](raw) else None


def update_settings(conn: sqlite3.Connection, principal: Principal, changes: dict[str, Any], rid: str | None) -> list[str]:
    """Validate every change first (one bad key or value = 422 naming it, nothing stored), then store and audit each changed key."""
    stored: dict[str, str] = {}
    bad = []
    for key, value in changes.items():
        raw = _as_stored(key, value) if key in SETTINGS else None
        if raw is None:
            bad.append(str(key)[:64])
        else:
            stored[key] = raw
    if bad:
        raise field_error(t("handover.invalid_setting"), bad[:20], code="invalid_setting")
    changed = []
    for key, value in stored.items():
        before = setting(conn, key)
        if before == value:
            continue
        set_setting(conn, key, value)
        changed.append(key)
        audit(conn, actor=principal, action="settings.changed", decision="allowed", resource_type="setting", resource_id=key, request_id=rid,
              details={"key": key, "before": before, "after": value})
    return sorted(changed)


# ---------------------------------------------------------------- the words of the PDF

LABELS: dict[str, dict[str, str]] = {
    "he": {"title": "דוח מסירת אתר", "copy_installer": "עותק המתקין", "copy_customer": "עותק הלקוח", "site": "אתר", "date": "תאריך",
           "installer": "מתקין", "customer": "לקוח", "generated": "הופק", "digest": "תמצית התוכן", "zone": "אזור זמן", "brand": "SmplWise Arx",
           "summary": "סיכום", "recorders": "מקליטים", "cameras": "מצלמות", "online": "מחוברות", "offline": "מנותקות", "unknown": "לא ידוע",
           "disabled": "מושבת", "readiness": "מוכנות ההתקנה", "score": "ציון", "of100": "מתוך 100",
           "advice_met": "הציון עומד בסף המומלץ למסירה ({advice}).", "advice_not_met": "הציון מתחת לסף המומלץ למסירה ({advice}). המסירה מותרת, והדוח מציין זאת.",
           "readiness_how": "הציון מחושב מ-{n} בדיקות לפי המשקל של כל אחת. בדיקה שלא רלוונטית לאתר לא נספרת.",
           "check": "בדיקה", "status": "מצב", "details": "פירוט",
           "st_ok": "תקין", "st_attention": "דורש תשומת לב", "st_blocked": "חוסם", "st_pending": "ממתין", "st_not_applicable": "לא רלוונטי",
           "name": "שם", "vendor": "יצרן", "model": "דגם", "firmware": "גרסת תוכנה", "state": "מצב", "last_seen": "נראה לאחרונה", "address": "כתובת רשת",
           "camera_count": "מצלמות", "channel": "ערוץ {n}", "standalone": "כתובת עצמאית", "recorder": "מקליט", "place": "מיקום", "room": "חדר", "floor": "קומה",
           "main": "זרם ראשי", "sub": "זרם משני", "retention": "ימי שמירה", "measured": "{d} ימים (נמדד)", "configured": "{d} ימים (מוגדר)",
           "schedule": "הקלטה", "no_retention": "לא נמדד", "no_picture": "אין תמונה", "picture_off": "התמונות כבויות בהגדרות",
           "picture_denied": "אין הרשאת צפייה במצלמה", "picture_age": "תמונה מלפני {m} דק׳", "stations": "עמדות אינטרקום",
           "register": "פנקס ציוד", "device": "פריט", "installed": "תאריך התקנה", "warranty": "סוף אחריות", "supplier": "ספק / חשבונית", "serial": "מספר סידורי",
           "register_empty": "לא נרשמו פרטי ציוד.", "issues": "נושאים פתוחים", "no_issues": "אין נושאים פתוחים.", "since": "מאז",
           "more_issues": "נושאים פתוחים נוספים שלא מוצגים כאן: {n}. הרשימה המלאה נמצאת במרכז ההתראות.", "and_more": "ועוד {n}",
           "personal_note": "מכשירים אישיים (טלפונים, שעונים וכלי רכב) אינם חלק מהדוח.", "one_camera": "מצלמה אחת", "n_cameras": "{n} מצלמות",
           "one_device": "התקן אחד", "n_devices": "{n} התקנים", "unplaced": "התקנים ללא מיקום",
           "unplaced_detail": "{count} עם תקלה, ללא חדר וללא מקום בתוכנית. השמות לא מודפסים.",
           "signatures": "חתימות", "signature": "חתימה", "sign_name": "שם", "none": "—", "no_cameras": "לא הוגדרו מצלמות.",
           "kind_camera": "מצלמה", "kind_recorder": "מקליט", "kind_station": "עמדת אינטרקום",
           "mode_CMR": "רציף", "mode_MOTION": "תנועה", "mode_ALARM": "התראה", "mode_EDR": "אירוע", "mode_MANUAL": "ידני", "mode_TIMING": "מתוזמן",
           "mode_ALLEVENT": "כל אירוע", "mode_MOTIONALARM": "תנועה או התראה", "disabled_note": "{n} מצלמות מושבתות אינן בדוח.",
           "page_of": "עמוד {n} מתוך {total}", "picture": "תמונה",
           "partial": "הדוח חלקי: חלק מהפריטים באתר אינם מופיעים בו לפי ההרשאות של מי שהפיק אותו, והספירות והציון מחושבים על כל ההתקנה."},
    "en": {"title": "Site handover report", "copy_installer": "Installer's copy", "copy_customer": "Customer's copy", "site": "Site", "date": "Date",
           "installer": "Installer", "customer": "Customer", "generated": "Generated", "digest": "Content digest", "zone": "Time zone", "brand": "SmplWise Arx",
           "summary": "Summary", "recorders": "Recorders", "cameras": "Cameras", "online": "Online", "offline": "Offline", "unknown": "Unknown",
           "disabled": "Disabled", "readiness": "Installation readiness", "score": "Score", "of100": "of 100",
           "advice_met": "The score meets the recommended handover level ({advice}).",
           "advice_not_met": "The score is below the recommended handover level ({advice}). Handing over is allowed; this report says so.",
           "readiness_how": "The score is calculated from {n} checks, each by its weight. A check that does not apply to this site is not counted.",
           "check": "Check", "status": "Status", "details": "Details",
           "st_ok": "OK", "st_attention": "Needs attention", "st_blocked": "Blocking", "st_pending": "Pending", "st_not_applicable": "Not applicable",
           "name": "Name", "vendor": "Make", "model": "Model", "firmware": "Firmware", "state": "State", "last_seen": "Last seen", "address": "Network address",
           "camera_count": "Cameras", "channel": "Channel {n}", "standalone": "Own address", "recorder": "Recorder", "place": "Location", "room": "Room", "floor": "Floor",
           "main": "Main stream", "sub": "Sub stream", "retention": "Retention", "measured": "{d} days (measured)", "configured": "{d} days (configured)",
           "schedule": "Recording", "no_retention": "Not measured", "no_picture": "No picture", "picture_off": "Pictures are turned off in the settings",
           "picture_denied": "No permission to view this camera", "picture_age": "Picture from {m} min ago", "stations": "Intercom stations",
           "register": "Equipment register", "device": "Item", "installed": "Installed", "warranty": "Warranty ends", "supplier": "Supplier / invoice", "serial": "Serial number",
           "register_empty": "No equipment details were recorded.", "issues": "Open issues", "no_issues": "No open issues.", "since": "Since",
           "more_issues": "More open issues that are not shown here: {n}. The full list is in the notification centre.", "and_more": "and {n} more",
           "personal_note": "Personal devices (phones, watches and vehicles) are not part of this report.", "one_camera": "1 camera", "n_cameras": "{n} cameras",
           "one_device": "1 device", "n_devices": "{n} devices", "unplaced": "Devices without a location",
           "unplaced_detail": "{count} with a fault, with no room and no place on a plan. The names are not printed.",
           "signatures": "Signatures", "signature": "Signature", "sign_name": "Name", "none": "—", "no_cameras": "No cameras are set up.",
           "kind_camera": "Camera", "kind_recorder": "Recorder", "kind_station": "Intercom station",
           "mode_CMR": "Continuous", "mode_MOTION": "Motion", "mode_ALARM": "Alarm", "mode_EDR": "Event", "mode_MANUAL": "Manual", "mode_TIMING": "Scheduled",
           "mode_ALLEVENT": "Any event", "mode_MOTIONALARM": "Motion or alarm", "disabled_note": "{n} disabled cameras are not in this report.",
           "page_of": "Page {n} of {total}", "picture": "Picture",
           "partial": "This report is partial: some items of the site are not in it because of the permissions of whoever produced it, and the counts and the score cover the whole installation."},
}


# ---------------------------------------------------------------- the facts

def _rows(conn: sqlite3.Connection, sql: str, args: tuple[Any, ...] = ()) -> list[sqlite3.Row]:
    """A query a database without that table (an older schema in a test) answers with no rows."""
    try:
        return conn.execute(sql, args).fetchall()
    except sqlite3.OperationalError:
        return []


def _json(raw: Any) -> dict[str, Any]:
    try:
        out = json.loads(raw or "{}")
    except (TypeError, ValueError):
        return {}
    return out if isinstance(out, dict) else {}


def site_name(conn: sqlite3.Connection) -> str:
    """The setting when typed, else the names of the sites of the map (in their order), else ''."""
    typed = setting(conn, "handover.site_name").strip()
    if typed:
        return typed
    names = [r["name"] for r in _rows(conn, "SELECT name FROM sites WHERE deleted_at IS NULL ORDER BY sort_order, name") if r["name"]]
    return " · ".join(names[:4])


def handover_names(conn: sqlite3.Connection) -> dict[str, str | None]:
    """The customer name recorded with the readiness hand-over, and the installer company's name when its brand profile is on."""
    from . import white_label

    row = conn.execute("SELECT payload_json FROM readiness_attestations WHERE check_id = 'handover' AND done = 1").fetchone()
    customer = str(_json(row["payload_json"] if row else None).get("customer_name") or "").strip() or None
    try:
        installer = (get_setting(conn, white_label.K_NAME, "") or "").strip() if white_label.enabled(conn) else ""
    except sqlite3.Error:
        installer = ""
    return {"customer": customer, "installer": installer or None}


def _recorder_state(rid: str, enabled: bool) -> str:
    from . import autosync

    if not enabled:
        return "disabled"
    st = autosync.recorder_state(rid)
    if st.get("cameras_last_error"):
        return "offline"
    return "online" if st.get("cameras_last_ok") else "unknown"


def _address(settings: Settings, rid: str) -> str | None:
    """A recorder's network address as the connection holds it (host[:port]); never a user name or a password."""
    from ..config import DEV_NVR_PLACEHOLDER
    from ..recorder_scope import settings_for

    try:
        rs = settings_for(settings, rid)
    except Exception:  # noqa: BLE001 - an unknown recorder has no address to print
        return None
    host = getattr(rs, "nvr_host", None)
    if not host or host == DEV_NVR_PLACEHOLDER:
        return None
    port = getattr(rs, "nvr_http_port", None)
    return f"{host}:{port}" if port and port != 80 else str(host)


def recorders(conn: sqlite3.Connection, settings: Settings, cams: list[sqlite3.Row], *, network: bool) -> list[dict[str, Any]]:
    """Every live recorder (not removed, never the cameras-without-a-recorder pseudo-recorder), plus a recorder named only by a camera."""
    from .camera_sources import STANDALONE
    from .recorders import registry

    rows = {r["id"]: r for r in _rows(conn, "SELECT * FROM recorders WHERE removed_at IS NULL ORDER BY sort_order, id")}
    vendors = {r["recorder_id"]: r["vendor"] for r in _rows(conn, "SELECT recorder_id, vendor FROM recorder_connections")}
    ids = [rid for rid in rows if rid != STANDALONE]
    ids += sorted({c["recorder_id"] for c in cams if c["recorder_id"] and c["recorder_id"] != STANDALONE and c["recorder_id"] not in rows})
    out = []
    for rid in ids:
        row = rows.get(rid)
        vendor = vendors.get(rid) if vendors.get(rid) not in (None, registry.NO_NVR) else (row["vendor"] if row is not None else None)
        spec = registry.SPEC_BY_ID.get(vendor or "")
        enabled = bool(row["enabled"]) if row is not None and row["enabled"] is not None else True
        item = {"id": rid, "name": (row["name"] if row is not None else None) or rid, "vendor": spec.label if spec else (vendor or None),
                "model": (row["model"] if row is not None else None) or None, "firmware": (row["firmware"] if row is not None else None) or None,
                "state": _recorder_state(rid, enabled), "last_seen_at": row["last_seen_at"] if row is not None else None,
                "cameras": sum(1 for c in cams if c["recorder_id"] == rid)}
        if network:
            item["address"] = _address(settings, rid)
        out.append(item)
    return out


def _stream(enc: dict[str, Any] | None, profile: str, bitrate: Any = None) -> dict[str, Any] | None:
    p = (enc or {}).get(profile)
    if not isinstance(p, dict):
        return {"codec": None, "resolution": None, "fps": None, "bitrate_kbps": bitrate} if bitrate else None
    res = p.get("resolution") if p.get("resolution") not in ("", "0x0") else None
    fps = p.get("fps") if isinstance(p.get("fps"), (int, float)) and 0 < float(p["fps"]) <= 240 else None
    out = {"codec": p.get("codec") or None, "resolution": res, "fps": fps, "bitrate_kbps": bitrate if isinstance(bitrate, (int, float)) else None}
    return out if any(v is not None for v in out.values()) else None


def _storage_entries() -> dict[str, dict[str, Any]]:
    """camera id -> its entry in the storage report, from the reports already in memory (never a device call here); `at` = when built."""
    from . import storage

    out: dict[str, dict[str, Any]] = {}
    with storage._lock:  # noqa: SLF001 - the module's own cache, read without building
        reports = [hit[1] for hit in storage._cache.values()]  # noqa: SLF001
    for rep in reports:
        for cam in rep.get("cameras") or []:
            if cam.get("camera_id"):
                out[cam["camera_id"]] = {**cam, "_at": rep.get("generated_at")}
    return out


def _retention(entry: dict[str, Any] | None) -> dict[str, Any] | None:
    if not entry:
        return None
    measured = entry.get("retention_days")
    expiry = entry.get("expiry")
    configured = int(expiry) if isinstance(expiry, str) and expiry.isdigit() and int(expiry) > 0 else None
    modes = [m for m in entry.get("modes") or [] if isinstance(m, str)] or ([entry["default_mode"]] if entry.get("default_mode") else [])
    out = {"measured_days": measured if isinstance(measured, (int, float)) else None, "configured_days": configured,
           "modes": [m.upper() for m in modes][:4], "at": entry.get("_at")}
    return out if out["measured_days"] is not None or out["configured_days"] is not None or out["modes"] else None


def onvif_descriptions(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """camera id -> its own description when it was added from "find cameras on the network" (model, firmware; never a serial)."""
    out = {}
    for r in _rows(conn, "SELECT camera_id, onvif_json FROM camera_stream_sources WHERE onvif_json IS NOT NULL"):
        d = _json(r["onvif_json"])
        out[r["camera_id"]] = {"model": d.get("model") or None, "firmware": d.get("firmware") or None, "make": d.get("manufacturer") or None}
    return out


def _places(conn: sqlite3.Connection, ids: list[str]) -> tuple[dict[str, str], dict[str, str]]:
    """(camera id -> room name, camera id -> floor label "building · floor") from the room rule and the live map anchors."""
    from . import camera_rooms

    rooms: dict[str, str] = {}
    try:
        known = camera_rooms.known_areas(conn)
        for cid, (area, _src) in camera_rooms.resolve(conn, ids, known=known).items():
            if area in known:
                rooms[cid] = known[area]["name"]
    except sqlite3.Error:
        log.warning("handover: rooms unavailable", exc_info=True)
    floors: dict[str, str] = {}
    for r in _rows(conn, "SELECT a.resource_id, f.name AS floor_name, b.name AS building_name FROM map_anchors a JOIN floors f ON f.id = a.floor_id "
                         "LEFT JOIN buildings b ON b.id = f.building_id WHERE a.resource_type = 'camera' AND a.effective_to IS NULL AND f.deleted_at IS NULL "
                         "ORDER BY f.sort_order"):
        if r["resource_id"] not in floors:
            floors[r["resource_id"]] = " · ".join(x for x in (r["building_name"], r["floor_name"]) if x)
    return rooms, floors


def camera_label(row: Any, lang: str) -> str:
    return (row["alias"] or row["name_source"] or LABELS[lang]["channel"].format(n=row["channel"])).strip()


def cameras(conn: sqlite3.Connection, cams: list[sqlite3.Row], names: dict[str, str], lang: str) -> list[dict[str, Any]]:
    from .camera_sources import STANDALONE
    from . import stream_codecs

    ids = [c["id"] for c in cams]
    rooms, floors = _places(conn, ids)
    storage_of = _storage_entries()
    onvif = onvif_descriptions(conn)
    out = []
    for c in cams:
        enc = stream_codecs.encoding_of(c)
        st = storage_of.get(c["id"])
        own = onvif.get(c["id"]) or {}
        standalone = c["recorder_id"] == STANDALONE
        out.append({
            "id": c["id"], "name": camera_label(c, lang), "channel": None if standalone else c["channel"],
            "recorder": LABELS[lang]["standalone"] if standalone else names.get(c["recorder_id"]) or c["recorder_id"],
            "room": rooms.get(c["id"]), "floor": floors.get(c["id"]),
            "state": c["status"] if c["status"] in ("online", "offline") else "unknown", "last_seen_at": c["last_seen_at"],
            "main": _stream(enc, "main", (st or {}).get("bitrate_kbps")), "sub": _stream(enc, "sub"),
            "retention": _retention(st), "model": own.get("model"), "firmware": own.get("firmware"),
        })
    return out


def stations() -> list[dict[str, Any]]:
    """The intercom stations Arx knows from the served intercom copy (memory only; empty without one)."""
    from . import intercom_sync

    out = []
    for s in intercom_sync.SYNC.stations():
        if not s.get("id"):
            continue
        online = s.get("online")
        out.append({"id": str(s["id"]), "name": str(s.get("name") or s["id"])[:120],
                    "state": "online" if online is True else "offline" if online is False else "unknown",
                    "model": (str(s["model"])[:80] if s.get("model") else None), "firmware": (str(s["firmware"])[:80] if s.get("firmware") else None)})
    return out


def camera_counts(conn: sqlite3.Connection) -> dict[str, int]:
    """The summary's camera counts (routers/site_handover.summary): enabled cameras by state, and the disabled ones apart."""
    cams = conn.execute("SELECT status, enabled FROM cameras").fetchall()
    live = [c for c in cams if c["enabled"]]
    return {"cameras": len(live), "online": sum(1 for c in live if c["status"] == "online"),
            "offline": sum(1 for c in live if c["status"] == "offline"),
            "unknown": sum(1 for c in live if c["status"] not in ("online", "offline")), "disabled": len(cams) - len(live)}


def camera_ids(conn: sqlite3.Connection) -> frozenset[str]:
    return frozenset(str(r["id"]) for r in conn.execute("SELECT id FROM cameras").fetchall())


def last_report(conn: sqlite3.Connection) -> dict[str, str] | None:
    """REPORTS-ACCESS-2660: the last PDF that was handed out - when, which copy, which language - from its audit row (nothing new is
    stored; `audit.retention_days` bounds it, so None means "none on record", not "never"). Never who made it."""
    r = conn.execute("SELECT at, resource_id, details_json FROM audit_log WHERE action = ? AND decision = 'allowed' ORDER BY at DESC, id DESC LIMIT 1",
                     (PDF_ACTION,)).fetchone()
    if r is None or r["resource_id"] not in COPIES:
        return None
    return {"at": str(r["at"]), "copy": str(r["resource_id"]), "lang": "en" if _json(r["details_json"]).get("lang") == "en" else "he"}


def picture_cameras(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    """The enabled cameras whose picture the PDF may carry, in the report's order (id, status), at most MAX_CAMERAS."""
    return conn.execute("SELECT id, status FROM cameras WHERE enabled = 1 ORDER BY sort_order, channel LIMIT ?", (MAX_CAMERAS,)).fetchall()


def readiness_block(conn: sqlite3.Connection, settings: Settings, lang: str) -> dict[str, Any]:
    from . import readiness

    rep = readiness.evaluate(conn, settings)
    checks = [{"id": x["id"], "title": text(x["title"], lang), "status": x["status"], "summary": text(x["summary"], lang)} for x in rep["checks"]]
    return {"score": rep["score"], "level": rep["level"], "level_text": text(rep["level_text"], lang), "advice_score": rep["handover"]["advice_score"],
            "advice_met": rep["handover"]["advice_met"], "handover_done": rep["handover"]["done"],
            "applicable": sum(1 for x in rep["checks"] if x["applicable"]), "checks": checks}


def issues(conn: sqlite3.Connection, ready: dict[str, Any], lang: str, hidden: frozenset[str] = frozenset()) -> list[dict[str, Any]]:
    """Every open issue in the document's language (grouped, never cut: the screen counts them; `build` prints the first MAX_ISSUES), without
    the ones about a `hidden` camera."""
    from . import site_handover_issues

    return site_handover_issues.collect(conn, ready, lang, hidden)


def build(conn: sqlite3.Connection, settings: Settings, *, lang: str, copy: str, now_ts: float, snapshots: dict[str, dict[str, Any]] | None = None,
          register_rows: list[dict[str, Any]] | None = None, hidden: frozenset[str] = frozenset()) -> dict[str, Any]:
    """The report model. `snapshots`: camera id -> {state, age_s, sha256} the route prepared (the pictures themselves travel beside the
    model, never inside it). `register_rows`: the equipment register already joined to its devices (services/equipment_register).
    `hidden` (CAMERA-DENY-REPORTS-2780): the cameras a deny takes away from whoever produces the report - no card, no register line, no issue
    and no picture of them, and `partial` prints the one sentence that says so. The counts and the score stay the installation's."""
    lang = lang if lang in LABELS else "he"
    copy = copy if copy in COPIES else COPIES[0]
    tz = zone(get_setting(conn, "time.zone", "") or "")
    all_cams = conn.execute("SELECT * FROM cameras ORDER BY sort_order, channel").fetchall()
    cams = [c for c in all_cams if c["enabled"]][:MAX_CAMERAS]
    serials = flag(conn, f"handover.serial_{copy}")
    network = flag(conn, "handover.show_network")
    recs = recorders(conn, settings, cams, network=network)
    names = {r["id"]: r["name"] for r in recs}
    cam_rows = cameras(conn, cams, names, lang)
    snaps = snapshots or {}
    for c in cam_rows:
        c["snapshot"] = snaps.get(c["id"]) or {"state": "off" if not flag(conn, "handover.include_snapshots") else "none"}
    ready = readiness_block(conn, settings, lang)
    model: dict[str, Any] = {
        "v": 1, "lang": lang, "copy": copy, "zone": str(tz), "generated": int(now_ts),
        "site": {"name": site_name(conn), **handover_names(conn)},
        "options": {"serials": serials, "network": network, "snapshots": flag(conn, "handover.include_snapshots"),
                    "register": flag(conn, "handover.include_register"), "issues": flag(conn, "handover.include_issues")},
        "counts": {"recorders": len(recs), "cameras": len(cam_rows), "online": sum(1 for c in cam_rows if c["state"] == "online"),
                   "offline": sum(1 for c in cam_rows if c["state"] == "offline"), "unknown": sum(1 for c in cam_rows if c["state"] == "unknown"),
                   "disabled": len(all_cams) - len([c for c in all_cams if c["enabled"]]),
                   "snapshots": sum(1 for c in cam_rows if c["snapshot"].get("state") in ("fresh", "stored"))},
        "readiness": ready, "recorders": recs, "cameras": [c for c in cam_rows if c["id"] not in hidden], "stations": stations(),
        "register": [], "issues": [], "issues_hidden": 0,
    }
    if hidden:
        model["partial"] = True
    if model["options"]["register"]:
        from .equipment_register import SERIAL_KEYS

        shown = [{k: v for k, v in r.items() if k not in SERIAL_KEYS or (serials and k in ("serial", "serial_source"))} for r in (register_rows or [])
                 if r["kind"] != "camera" or r["device_id"] not in hidden]
        model["register"] = [r for r in shown if _has_entry(r)]  # a row whose only entry is a serial this copy hides is not printed
    if model["options"]["issues"]:
        found = issues(conn, ready, lang, hidden)
        model["issues"], model["issues_hidden"] = found[:MAX_ISSUES], max(0, len(found) - MAX_ISSUES)
    model["counts"]["issues"] = len(model["issues"]) + model["issues_hidden"]
    from .site_handover_issues import mask_names

    for r in model["register"]:
        r["name"] = r.get("name") or r.get("device_id")  # a device without a name is printed by its id: masked like a name
    model = mask_names(model)
    model["digest"] = digest(model)
    return model


def _has_entry(r: dict[str, Any]) -> bool:
    return any(r.get(k) for k in ("installed_on", "warranty_until", "supplier_note", "serial"))


def digest(model: dict[str, Any]) -> str:
    body = {k: v for k, v in model.items() if k != "digest"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")).hexdigest()


def filename(model: dict[str, Any]) -> str:
    day = dt.datetime.fromtimestamp(model["generated"], UTC).astimezone(zone(model["zone"])).strftime("%Y-%m-%d")
    return f"site-handover-{day}-{model['copy']}.pdf"


# ---------------------------------------------------------------- snapshots (prepared by the route, re-encoded here)

def reencode(jpeg: bytes) -> bytes | None:
    """A device picture as a small baseline JPEG (at most SNAP_MAX, no metadata), or None when it does not decode. Only this re-encoded
    copy reaches the render child: no EXIF, no colour profile, no device comment."""
    import io

    from PIL import Image

    try:
        with Image.open(io.BytesIO(jpeg)) as img:
            if img.format != "JPEG":
                return None
            img.draft("RGB", SNAP_MAX)  # DCT scaling: a large frame is decoded small
            small = img.convert("RGB")
            small.thumbnail(SNAP_MAX)
            out = io.BytesIO()
            small.save(out, format="JPEG", quality=SNAP_QUALITY, optimize=True)
            return out.getvalue()
    except Exception:  # noqa: BLE001 - a broken picture is "no picture", never a failed report
        return None


# ---------------------------------------------------------------- texts shared by both engines

def local_time(iso: str | None, model: dict[str, Any]) -> str:
    if not iso:
        return LABELS[model["lang"]]["none"]
    try:
        at = dt.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
    except ValueError:
        return str(iso)[:16]
    return at.astimezone(zone(model["zone"])).strftime("%d.%m.%Y %H:%M")


def day_text(iso_day: str | None, lang: str) -> str:
    if not iso_day or len(iso_day) != 10:
        return LABELS[lang]["none"]
    return f"{iso_day[8:10]}.{iso_day[5:7]}.{iso_day[:4]}"


def stream_text(s: dict[str, Any] | None, lang: str) -> str:
    if not s:
        return LABELS[lang]["none"]
    parts = [s.get("codec"), s.get("resolution"), f'{s["fps"]:g} fps' if s.get("fps") else None, f'{s["bitrate_kbps"]} kbps' if s.get("bitrate_kbps") else None]
    return " · ".join(str(p) for p in parts if p) or LABELS[lang]["none"]


def retention_text(r: dict[str, Any] | None, lang: str) -> str:
    L = LABELS[lang]
    if not r:
        return L["no_retention"]
    parts = []
    if r.get("measured_days") is not None:
        parts.append(fmt(L["measured"], d=f'{r["measured_days"]:g}'))
    if r.get("configured_days") is not None:
        parts.append(fmt(L["configured"], d=r["configured_days"]))
    if r.get("modes"):
        parts.append(" / ".join(L.get(f"mode_{m}", m) for m in r["modes"]))
    return " · ".join(parts) or L["no_retention"]


def state_text(state: str, lang: str) -> str:
    return LABELS[lang].get(state, state)


def place_text(c: dict[str, Any], lang: str) -> str:
    return " · ".join(x for x in (c.get("floor"), c.get("room")) if x) or LABELS[lang]["none"]


def source_text(c: dict[str, Any], lang: str) -> str:
    return c["recorder"] + (f' · {LABELS[lang]["channel"].format(n=c["channel"])}' if c.get("channel") is not None else "")


def picture_note(c: dict[str, Any], lang: str) -> str:
    L = LABELS[lang]
    snap = c.get("snapshot") or {}
    state = snap.get("state")
    if state == "off":
        return L["picture_off"]
    if state == "not_permitted":
        return L["picture_denied"]
    if state in ("fresh", "stored"):
        return fmt(L["picture_age"], m=max(0, int(snap.get("age_s") or 0) // 60))
    return L["no_picture"]


def device_text(r: dict[str, Any], lang: str) -> str:
    return f'{r.get("name") or r.get("device_id")} · {LABELS[lang].get("kind_" + str(r.get("kind")), str(r.get("kind")))}'


def generated_text(model: dict[str, Any]) -> str:
    gen = dt.datetime.fromtimestamp(model["generated"], UTC)
    return gen.astimezone(zone(model["zone"])).strftime("%d.%m.%Y %H:%M")


# ---------------------------------------------------------------- the HTML (WeasyPrint)

BRAND_URL_REF = "bill-brand:"  # the bundled SmplWise logo's scheme (bill_pdf_html.BRAND_URL), for the tests


def page_counter(lang: str) -> str:
    """ "page X of Y" as a CSS `content` value from the label (the words around the two counters)."""
    word = LABELS[lang]["page_of"]
    before, rest = word.split("{n}", 1)
    middle, after = rest.split("{total}", 1)
    q = lambda t: '"' + t.replace("\\", "").replace('"', "") + '"'  # noqa: E731 - the label's own words, quoted
    return " ".join(x for x in (q(before) if before else "", "counter(page)", q(middle), "counter(pages)", q(after) if after else "") if x)


def _css(lang: str) -> str:
    from .bill_pdf_html import ASSET_SCHEME

    fonts = "".join(f'@font-face {{ font-family: {fam}; src: url("{ASSET_SCHEME}{f}-{w}.ttf"); font-weight: {w}; }}\n'
                    for fam, f in (("HeeboHe", "Heebo-he"), ("HeeboLa", "Heebo-la"), ("NotoCy", "NotoSans-cy"), ("NotoAr", "NotoSansArabic-ar")) for w in (400, 700))
    side = "left" if lang == "he" else "right"
    # every page: the band on top (the logo on the left in Hebrew, the site and the date), "page X of Y" in the middle of the foot, the
    # digest on the other side; the same grid as the fallback engine (services/site_handover_engine.py)
    return fonts + f"""
@page {{ size: A4; margin: 30mm 14mm 20mm;
  @top-center {{ content: element(band); width: 100%; vertical-align: middle; }}
  @bottom-center {{ content: {page_counter(lang)}; font: 8pt HeeboHe, HeeboLa; color: #5b6a85; white-space: nowrap; padding: 0 4mm; }}
  @bottom-{side} {{ content: element(foot); }} }}
body {{ font-family: HeeboHe, HeeboLa, NotoCy, NotoAr; font-size: 9.5pt; color: #1d2433; }}
.band {{ position: running(band); display: flex; justify-content: space-between; align-items: center; gap: 8mm; background: #f3f6fb;
  border-bottom: 1.6pt solid #1677ff; padding: 3mm 4mm; }}
.band b {{ display: block; font-size: 11.5pt; }} .band span {{ color: #5b6a85; font-size: 8pt; }} .band img {{ display: block; height: 7mm; width: auto; flex: none; }}
.hd {{ margin-bottom: 6pt; }}
.hd h1 {{ margin: 0 0 2pt; font-size: 19pt; }}
.sub {{ color: #5b6a85; font-size: 8.5pt; }} .copy {{ display: inline-block; border: 0.8pt solid #1d2433; border-radius: 3pt; padding: 1pt 5pt; font-weight: 700; font-size: 8pt; }}
h2 {{ font-size: 12pt; margin: 14pt 0 5pt; border-bottom: 0.6pt solid #d5dbe6; padding-bottom: 2pt; break-after: avoid; }}
.kpis {{ display: flex; gap: 5pt; margin: 4pt 0 8pt; }}
.kpis div {{ flex: 1; border: 0.6pt solid #d5dbe6; border-radius: 4pt; padding: 4pt 6pt; }}
.kpis span {{ display: block; color: #5b6a85; font-size: 7.5pt; }} .kpis b {{ font-size: 13pt; direction: ltr; unicode-bidi: isolate; }}
table {{ width: 100%; border-collapse: collapse; font-size: 8.5pt; }} tr {{ break-inside: avoid; }} thead {{ display: table-header-group; }}
th, td {{ border-bottom: 0.5pt solid #d5dbe6; padding: 4pt 4.5pt; text-align: start; vertical-align: top; }}
th {{ color: #5b6a85; font-weight: 700; background: #f3f6fb; }}
.n {{ direction: ltr; unicode-bidi: isolate; white-space: nowrap; }}
.st-ok, .st-online {{ color: #1f7a45; }} .st-blocked, .st-offline {{ color: #b3261e; }} .st-attention, .st-pending, .st-unknown {{ color: #9a5b00; }}
.cam {{ border: 0.6pt solid #d5dbe6; border-radius: 4pt; padding: 3mm; margin-bottom: 2.5mm; break-inside: avoid; }}
.cam table {{ table-layout: fixed; }} .cam th, .cam td {{ border: 0; padding: 0; background: none; }}
.cam .side {{ width: 55mm; }}
.cam .pic {{ width: 52mm; height: 29mm; border: 0.5pt solid #d5dbe6; border-radius: 3pt; overflow: hidden; display: flex; align-items: center; justify-content: center;
  color: #8a94a8; font-size: 7.5pt; text-align: center; }}
.cam .pic img {{ width: 52mm; height: 29mm; object-fit: cover; display: block; }}
.cam h3 {{ margin: 0 0 2pt; font-size: 10pt; }} .cam .facts {{ font-size: 8pt; }} .cam .facts th {{ width: 24mm; font-weight: 400; white-space: nowrap; }}
.cam .facts td, .cam h3 {{ overflow-wrap: anywhere; }} .cam .facts tr + tr th, .cam .facts tr + tr td {{ padding-top: 1pt; }}
section[data-section="issues"] th:first-child {{ width: 38mm; }} section[data-section="issues"] th:last-child {{ width: 27mm; }}
.names {{ color: #5b6a85; font-size: 7.5pt; margin-top: 1.5pt; }} .names div {{ margin-top: 1pt; }}
section[data-section="signatures"] {{ break-inside: avoid; }}
.sig {{ display: flex; gap: 8mm; margin-top: 4pt; break-inside: avoid; }} .sig div {{ flex: 1; border: 0.6pt solid #d5dbe6; border-radius: 4pt; padding: 6pt 8pt; min-height: 26mm; }}
.sig b {{ display: block; margin-bottom: 8pt; }} .sig p {{ margin: 6pt 0 0; border-bottom: 0.5pt solid #8a94a8; padding-bottom: 7pt; color: #5b6a85; font-size: 8pt; }}
.foot {{ position: running(foot); font-size: 6.5pt; color: #8a94a8; text-align: {side}; }}
"""


def _table(head: list[str], rows: list[list[str]], empty: str) -> str:
    if not rows:
        return f'<p class="sub">{E(empty)}</p>'
    th = "".join(f"<th>{E(h)}</th>" for h in head)
    body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f"<table><thead><tr>{th}</tr></thead><tbody>{body}</tbody></table>"


def _n(v: Any) -> str:
    return f'<span class="n">{E(str(v))}</span>'


def _name(v: Any) -> str:
    """A name inside the document's text, isolated (<bdi> and FSI ... PDI): a Latin name in the Hebrew copy, or a Hebrew one in the English
    copy, keeps its own order and never pulls the numbers beside it."""
    return f"<bdi>\u2068{E(str(v))}\u2069</bdi>" if v else ""


def _st(state: str, lang: str) -> str:
    return f'<span class="st-{E(state)}">{E(state_text(state, lang))}</span>'


def _status(status: str, lang: str) -> str:
    """A readiness check's status word, coloured by its class."""
    return f'<span class="st-{E(status)}">{E(LABELS[lang].get("st_" + status, status))}</span>'


def has_picture(c: dict[str, Any]) -> bool:
    snap = c.get("snapshot") or {}
    return bool(snap.get("ref")) and snap.get("state") in ("fresh", "stored")


def _camera_html(c: dict[str, Any], model: dict[str, Any]) -> str:
    """One camera's card: a block (so `break-inside` keeps it on one page) with a TABLE inside. The layout engine mirrors table columns in
    a right-to-left document; it does not mirror a grid, and it does not keep a flex container whole (docs/changes/HANDOVER-FIX-2641.md)."""
    lang = model["lang"]
    L = LABELS[lang]
    snap = c.get("snapshot") or {}
    pic = f'<img src="{SNAP_SCHEME}{E(snap["ref"])}" alt="">' if has_picture(c) else E(picture_note(c, lang))
    facts = [(L["recorder"], E(source_text(c, lang))), (L["place"], E(place_text(c, lang))), (L["state"], _st(c["state"], lang)),
             (L["last_seen"], _n(local_time(c.get("last_seen_at"), model))),
             (L["main"], _n(stream_text(c.get("main"), lang))), (L["sub"], _n(stream_text(c.get("sub"), lang))),
             (L["retention"], E(retention_text(c.get("retention"), lang)))]
    if c.get("model") or c.get("firmware"):
        facts.append((L["model"], E(" · ".join(x for x in (c.get("model"), c.get("firmware")) if x))))
    if has_picture(c):
        facts.append(("", f'<span class="sub">{E(picture_note(c, lang))}</span>'))
    rows = "".join(f"<tr><th>{E(k)}</th><td>{v}</td></tr>" for k, v in facts)
    return (f'<div class="cam" data-camera="{E(c["id"])}"><table><tr><td class="side"><div class="pic">{pic}</div></td>'
            f'<td><h3>{_name(c["name"])}</h3><table class="facts">{rows}</table></td></tr></table></div>')


def _issue_html(i: dict[str, Any], lang: str) -> str:
    """An issue's details: the sentence with the name in it isolated, then its cameras / devices (one line each when they say different things)."""
    from .site_handover_issues import label_of

    detail, subject = E(i["detail"]), E(i.get("subject") or "")
    if subject and subject in detail:
        detail = detail.replace(subject, _name(i["subject"]), 1)
    if not i["names"]:
        return detail
    more = E(fmt(LABELS[lang]["and_more"], n=i["more"])) if i["more"] else ""
    if any(n["note"] for n in i["names"]):
        lines = [f'{_name(label_of(n))}: {E(n["note"])}' for n in i["names"]] + ([more] if more else [])
        return detail + '<div class="names">' + "".join(f"<div>{x}</div>" for x in lines) + "</div>"
    return detail + f'<div class="names">{", ".join(_name(label_of(n)) for n in i["names"])}{" " + more if more else ""}</div>'


def html_of(model: dict[str, Any]) -> str:
    from .bill_pdf_html import BRAND_URL

    lang = model["lang"]
    L = LABELS[lang]
    gen = dt.datetime.fromtimestamp(model["generated"], UTC)
    foot = (f'<div class="foot">{E(L["brand"])} · {E(L["generated"])} {E(generated_text(model))} ({E(model["zone"])}) · '
            f'<span class="n">{gen:%Y-%m-%dT%H:%M:%SZ}</span> · {E(L["digest"])} <span class="n">sha256 {model["digest"][:16]}</span></div>')
    site = model["site"]
    who = " · ".join(f"{L[k]}: {E(site[k])}" for k in ("customer", "installer") if site.get(k))
    band = (f'<div class="band"><div><b>{E(site["name"] or L["none"])}</b><span>{E(L["title"])} · {E(L["copy_" + model["copy"]])} · {E(L["date"])}: '
            f'<span class="n">{E(generated_text(model)[:10])}</span></span></div><img src="{BRAND_URL}" alt="SmplWise"></div>')
    parts = [f'<div class="hd"><h1>{E(L["title"])}</h1><div class="sub"><span class="copy" data-copy="{E(model["copy"])}">{E(L["copy_" + model["copy"]])}</span> '
             f'{E(L["generated"])} <span class="n">{E(generated_text(model))}</span> ({E(model["zone"])}){(" · " + who) if who else ""}</div>'
             + (f'<div data-partial style="margin-top:4px;font-weight:600">{E(L["partial"])}</div>' if model.get("partial") else "") + "</div>"]
    k = model["counts"]
    ready = model["readiness"]
    kpis = [(L["recorders"], k["recorders"]), (L["cameras"], k["cameras"]), (L["online"], k["online"]), (L["offline"], k["offline"]),
            (L["readiness"], f'{ready["score"]}/100')]
    parts.append('<section data-section="summary"><h2>' + E(L["summary"]) + '</h2><div class="kpis">'
                 + "".join(f"<div><span>{E(a)}</span><b>{E(str(b))}</b></div>" for a, b in kpis) + "</div></section>")
    advice = L["advice_met" if ready["advice_met"] else "advice_not_met"].format(advice=ready["advice_score"])
    parts.append(f'<section data-section="readiness"><h2>{E(L["readiness"])}</h2><p><b>{E(L["score"])}: <span class="n">{ready["score"]}</span> '
                 f'{E(L["of100"])}</b> · {E(ready["level_text"])}</p><p class="sub">{E(advice)} {E(fmt(L["readiness_how"], n=ready["applicable"]))}</p>'
                 + _table([L["check"], L["status"], L["details"]],
                          [[E(x["title"]), _status(x["status"], lang), E(x["summary"])] for x in ready["checks"]], L["none"])
                 + "</section>")
    head = [L["name"], L["vendor"], L["model"], L["firmware"], L["camera_count"], L["state"], L["last_seen"]] + ([L["address"]] if model["options"]["network"] else [])
    rows = [[_name(r["name"]), E(r.get("vendor") or L["none"]), _n(r.get("model") or L["none"]), _n(r.get("firmware") or L["none"]), _n(r["cameras"]),
             _st(r["state"], lang), _n(local_time(r.get("last_seen_at"), model))] + ([_n(r.get("address") or L["none"])] if model["options"]["network"] else [])
            for r in model["recorders"]]
    parts.append(f'<section data-section="recorders"><h2>{E(L["recorders"])}</h2>{_table(head, rows, L["none"])}</section>')
    cams = "".join(_camera_html(c, model) for c in model["cameras"]) or f'<p class="sub">{E(L["no_cameras"])}</p>'
    note = f'<p class="sub">{E(fmt(L["disabled_note"], n=k["disabled"]))}</p>' if k.get("disabled") else ""
    parts.append(f'<section data-section="cameras"><h2>{E(L["cameras"])}</h2>{cams}{note}</section>')
    if model["stations"]:
        parts.append(f'<section data-section="stations"><h2>{E(L["stations"])}</h2>'
                     + _table([L["name"], L["model"], L["firmware"], L["state"]],
                              [[_name(s["name"]), _n(s.get("model") or L["none"]), _n(s.get("firmware") or L["none"]), _st(s["state"], lang)] for s in model["stations"]], L["none"])
                     + "</section>")
    if model["options"]["register"]:
        head = [L["device"], L["installed"], L["warranty"], L["supplier"]] + ([L["serial"]] if model["options"]["serials"] else [])
        rows = [[E(device_text(r, lang)), _n(day_text(r.get("installed_on"), lang)), _n(day_text(r.get("warranty_until"), lang)), E(r.get("supplier_note") or L["none"])]
                + ([_n(r.get("serial") or L["none"])] if model["options"]["serials"] else []) for r in model["register"]]
        parts.append(f'<section data-section="register"><h2>{E(L["register"])}</h2>{_table(head, rows, L["register_empty"])}</section>')
    if model["options"]["issues"]:
        rows = [[E(i["title"]), _issue_html(i, lang), _n(local_time(i["since"], model)) if i.get("since") else ""] for i in model["issues"]]
        left_out = [fmt(L["more_issues"], n=model["issues_hidden"])] if model["issues_hidden"] else []
        parts.append(f'<section data-section="issues"><h2>{E(L["issues"])}</h2>{_table([L["issues"], L["details"], L["since"]], rows, L["no_issues"])}'
                     + "".join(f'<p class="sub">{E(x)}</p>' for x in (*left_out, L["personal_note"])) + "</section>")
    sig = "".join(f'<div><b>{E(L[who_])}</b><p>{E(L["sign_name"])}: {E(site.get(who_) or "")}</p><p>{E(L["signature"])}</p><p>{E(L["date"])}</p></div>'
                  for who_ in ("installer", "customer"))
    parts.append(f'<section data-section="signatures"><h2>{E(L["signatures"])}</h2><div class="sig">{sig}</div></section>')
    direction = "rtl" if lang == "he" else "ltr"
    return (f'<!doctype html><html lang="{lang}" dir="{direction}"><head><meta charset="utf-8"><title>{E(L["title"])}</title><style>{_css(lang)}</style></head>'
            f'<body>{band}{foot}{"".join(parts)}</body></html>')


def camera_facts(c: dict[str, Any], model: dict[str, Any]) -> list[tuple[str, str, str | None]]:
    """One camera's facts for the fallback engine's card: (label, value, state class for the colour or None)."""
    lang = model["lang"]
    L = LABELS[lang]
    facts: list[tuple[str, str, str | None]] = [
        (L["recorder"], source_text(c, lang), None), (L["place"], place_text(c, lang), None), (L["state"], state_text(c["state"], lang), c["state"]),
        (L["last_seen"], local_time(c.get("last_seen_at"), model), None), (L["main"], stream_text(c.get("main"), lang), None),
        (L["sub"], stream_text(c.get("sub"), lang), None), (L["retention"], retention_text(c.get("retention"), lang), None)]
    if c.get("model") or c.get("firmware"):
        facts.append((L["model"], " · ".join(x for x in (c.get("model"), c.get("firmware")) if x), None))
    if has_picture(c):
        facts.append((L["picture"], picture_note(c, lang), None))
    return facts
