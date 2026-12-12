"""SITE-HANDOVER-2640 slice 2: the equipment register - per camera, recorder and intercom station Arx knows: the install date, the end
of the warranty, a supplier / invoice note and the serial number the installer typed (table `equipment_register`, migration 0234).

    devices(conn, lang, with_serial)   every known device with its recorded fields (a device with nothing recorded has empty fields)
    save(conn, principal, kind, id, fields, rid)   validate, upsert (all fields empty = the row is deleted), audit
    warranty_soon(conn, days)          the devices whose warranty ends within `days` local days (the orange health notice)

Rules:
* reading the register: `reports.handover` or `system.configure`; editing it: `system.configure` (routers/site_handover.py);
* the serial is private data (docs/security): it is answered only to a caller who may edit the register (`with_serial`), printed in the
  handover PDF only when the copy's setting allows it, and never written to the audit log (the row says that it changed, not to what);
* model and firmware are what Arx already knows (the recorder's own report; a camera added from "find cameras on the network"); no
  device is asked here. A serial a device reports is still never stored by Arx itself (CR-024) - only the one a person typed."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any

from ..audit import audit
from ..db import get_setting, now_iso
from ..errors import ApiError, field_error
from ..i18n import t
from ..rbac import Principal
from .timeutil import zone

KINDS = ("camera", "recorder", "station")
FIELDS = ("installed_on", "warranty_until", "supplier_note", "serial")
NOTE_MAX = 200
SERIAL_MAX = 64
DAY_MIN, DAY_MAX = dt.date(2000, 1, 1), dt.date(2100, 12, 31)


def _rows(conn: sqlite3.Connection, sql: str, args: tuple[Any, ...] = ()) -> list[sqlite3.Row]:
    try:
        return conn.execute(sql, args).fetchall()
    except sqlite3.OperationalError:  # a database before 0234 (or without a source table): nothing recorded / nothing known
        return []


def entries(conn: sqlite3.Connection) -> dict[tuple[str, str], sqlite3.Row]:
    return {(r["device_kind"], r["device_id"]): r for r in _rows(conn, "SELECT * FROM equipment_register")}


def today(conn: sqlite3.Connection) -> dt.date:
    """The installation's local date (the dates of the register are local days)."""
    return dt.datetime.now(dt.timezone.utc).astimezone(zone(get_setting(conn, "time.zone", "") or "")).date()


def known_devices(conn: sqlite3.Connection, lang: str = "he") -> list[dict[str, Any]]:
    """Every device the register can hold, in a stable order: recorders, then cameras (catalogue order), then intercom stations."""
    from .camera_sources import STANDALONE
    from .site_handover import camera_label, onvif_descriptions, stations

    out: list[dict[str, Any]] = []
    for r in _rows(conn, "SELECT id, name, model, firmware FROM recorders WHERE removed_at IS NULL ORDER BY sort_order, id"):
        if r["id"] != STANDALONE:
            out.append({"kind": "recorder", "device_id": r["id"], "name": r["name"] or r["id"], "model": r["model"] or None, "firmware": r["firmware"] or None})
    onvif = onvif_descriptions(conn)  # the model / firmware a camera described itself with when it was added from the network scan
    for c in _rows(conn, "SELECT * FROM cameras WHERE enabled = 1 ORDER BY sort_order, channel"):
        own = onvif.get(c["id"]) or {}
        out.append({"kind": "camera", "device_id": c["id"], "name": camera_label(c, lang), "model": own.get("model"), "firmware": own.get("firmware")})
    for s in stations():
        out.append({"kind": "station", "device_id": s["id"], "name": s["name"], "model": s.get("model"), "firmware": s.get("firmware")})
    return out


def devices(conn: sqlite3.Connection, lang: str = "he", *, with_serial: bool = False) -> list[dict[str, Any]]:
    """The register as the screen shows it: every known device with its recorded fields and the days left on its warranty."""
    rec = entries(conn)
    day = today(conn)
    out = []
    for d in known_devices(conn, lang):
        row = rec.get((d["kind"], d["device_id"]))
        item = {**d, "installed_on": None, "warranty_until": None, "supplier_note": None, "updated_at": None, "warranty_days_left": None}
        if with_serial:
            item["serial"] = None
        if row is not None:
            item.update({"installed_on": row["installed_on"], "warranty_until": row["warranty_until"], "supplier_note": row["supplier_note"],
                         "updated_at": row["updated_at"]})
            if with_serial:
                item["serial"] = row["serial"]
            if row["warranty_until"]:
                try:
                    item["warranty_days_left"] = (dt.date.fromisoformat(row["warranty_until"]) - day).days
                except ValueError:
                    pass
        out.append(item)
    return out


def for_report(conn: sqlite3.Connection, lang: str) -> list[dict[str, Any]]:
    """The register rows for the handover PDF (with the serial: services/site_handover.build drops it when the copy's setting says so)."""
    return devices(conn, lang, with_serial=True)


def _day(value: Any, name: str, bad: list[str]) -> str | None:
    if value in (None, ""):
        return None
    if not isinstance(value, str) or len(value) != 10:
        bad.append(name)
        return None
    try:
        day = dt.date.fromisoformat(value)
    except ValueError:
        bad.append(name)
        return None
    if not DAY_MIN <= day <= DAY_MAX:
        bad.append(name)
        return None
    return day.isoformat()


def _text(value: Any, name: str, limit: int, bad: list[str]) -> str | None:
    if value in (None, ""):
        return None
    if not isinstance(value, str) or len(value.strip()) > limit or any(ord(ch) < 32 for ch in value):
        bad.append(name)
        return None
    return value.strip() or None


def validate(fields: dict[str, Any]) -> dict[str, str | None]:
    """The four fields as stored (empty = NULL); 422 naming every bad field; the warranty may not end before the install date."""
    bad: list[str] = []
    out = {"installed_on": _day(fields.get("installed_on"), "installed_on", bad), "warranty_until": _day(fields.get("warranty_until"), "warranty_until", bad),
           "supplier_note": _text(fields.get("supplier_note"), "supplier_note", NOTE_MAX, bad), "serial": _text(fields.get("serial"), "serial", SERIAL_MAX, bad)}
    if bad:
        raise field_error(t("handover.register.invalid"), bad, code="invalid_register")
    if out["installed_on"] and out["warranty_until"] and out["warranty_until"] < out["installed_on"]:
        raise field_error(t("handover.register.order"), ["warranty_until"], code="invalid_register")
    return out


def save(conn: sqlite3.Connection, principal: Principal, kind: str, device_id: str, fields: dict[str, Any], rid: str | None, lang: str = "he") -> dict[str, Any]:
    """Record one device's fields (all empty = forget the row). 404 for a device Arx does not know. Audited without the serial's value."""
    if kind not in KINDS or not any(d["kind"] == kind and d["device_id"] == device_id for d in known_devices(conn, lang)):
        raise ApiError(404, "device_not_found", t("handover.register.unknown_device"))
    new = validate(fields)
    before = conn.execute("SELECT * FROM equipment_register WHERE device_kind = ? AND device_id = ?", (kind, device_id)).fetchone()
    old = {f: (before[f] if before is not None else None) for f in FIELDS}
    changed = [f for f in FIELDS if old[f] != new[f]]
    if changed:
        if any(new.values()):
            conn.execute(
                "INSERT INTO equipment_register(device_kind, device_id, installed_on, warranty_until, supplier_note, serial, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?) "
                "ON CONFLICT(device_kind, device_id) DO UPDATE SET installed_on = excluded.installed_on, warranty_until = excluded.warranty_until, "
                "supplier_note = excluded.supplier_note, serial = excluded.serial, updated_at = excluded.updated_at, updated_by = excluded.updated_by",
                (kind, device_id, new["installed_on"], new["warranty_until"], new["supplier_note"], new["serial"], now_iso(), principal.user_id))
        else:
            conn.execute("DELETE FROM equipment_register WHERE device_kind = ? AND device_id = ?", (kind, device_id))
        details: dict[str, Any] = {"kind": kind, "changed": changed}
        for f in ("installed_on", "warranty_until"):
            if f in changed:
                details[f] = {"before": old[f], "after": new[f]}
        if "serial" in changed:  # private data: whether it changed, never its value
            details["serial"] = "set" if new["serial"] and not old["serial"] else "cleared" if not new["serial"] else "changed"
        audit(conn, actor=principal, action="equipment_register.changed", decision="allowed", resource_type=f"equipment_{kind}", resource_id=device_id,
              request_id=rid, details=details)
    item = next(d for d in devices(conn, lang, with_serial=True) if d["kind"] == kind and d["device_id"] == device_id)
    return {"device": item, "changed": changed}


def warranty_soon(conn: sqlite3.Connection, days: int, lang: str = "he") -> list[dict[str, Any]]:
    """The known devices whose warranty ends today or within `days` local days, soonest first (an ended warranty is not "soon")."""
    if days <= 0:
        return []
    soon = [d for d in devices(conn, lang) if d["warranty_days_left"] is not None and 0 <= d["warranty_days_left"] <= days]
    return sorted(soon, key=lambda d: (d["warranty_days_left"], d["name"]))
