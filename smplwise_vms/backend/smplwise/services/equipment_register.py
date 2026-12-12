"""SITE-HANDOVER-2640 slice 2: the equipment register - per camera, recorder and intercom station Arx knows: the install date, the end
of the warranty, a supplier / invoice note and the serial number (table `equipment_register`, migration 0234).

    devices(conn, lang, with_serial)   every known device with its recorded fields (a device with nothing recorded has empty fields)
    save(conn, principal, kind, id, fields, rid)   validate, upsert (all typed fields empty = forget them), audit
    note_device_serial(conn, kind, id, serial)     discovery: the serial the device reported (no audit, never logged)
    warranty_soon(conn, days)          the devices whose warranty ends within `days` local days (the orange health notice)

The serial (owner decision 2026-12-12, CR-024 section 7.4): the value the device reports on Arx's existing read-only discovery path is
kept as `device_serial` with its read time; a serial a person typed (`serial`) wins over it. The answer says which one is in use
(`serial_source` = "typed" | "device").

Rules:
* reading the register: `reports.handover` or `system.configure`; editing it: `system.configure` (routers/site_handover.py);
* the serial is private data (docs/security): it is answered only to a caller who may edit the register (`with_serial`), printed in the
  handover PDF only when the copy's setting allows it, and never written to the audit log (the row says that it changed, not to what);
* model and firmware are what Arx already knows (the recorder's own report; a camera added from "find cameras on the network"); no
  device is asked here: the device serial arrives from discovery (services/autosync.sync_cameras), which reads it anyway."""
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
DEVICE_SERIAL_MAX = 128  # a device value longer than this (or with control characters) is not a serial: not stored
DEVICE_SERIAL_REFRESH_S = 3600  # the same device value rewrites its read time at most hourly (discovery runs every 10 minutes)
SERIAL_KEYS = ("serial", "serial_source", "typed_serial", "device_serial", "device_serial_at")  # answered only with `with_serial`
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
    """The register as the screen shows it: every known device with its recorded fields and the days left on its warranty. With
    `with_serial` (a caller who may edit): `serial` = the one in use (typed wins over the device's), `serial_source`, both values and
    the device value's read time."""
    rec = entries(conn)
    day = today(conn)
    out = []
    for d in known_devices(conn, lang):
        row = rec.get((d["kind"], d["device_id"]))
        item = {**d, "installed_on": None, "warranty_until": None, "supplier_note": None, "updated_at": None, "warranty_days_left": None}
        if with_serial:
            item.update(dict.fromkeys(SERIAL_KEYS))
        if row is not None:
            item.update({"installed_on": row["installed_on"], "warranty_until": row["warranty_until"], "supplier_note": row["supplier_note"],
                         "updated_at": row["updated_at"]})
            if with_serial:
                item.update(serial_view(row))
            if row["warranty_until"]:
                try:
                    item["warranty_days_left"] = (dt.date.fromisoformat(row["warranty_until"]) - day).days
                except ValueError:
                    pass
        out.append(item)
    return out


def serial_view(row: Any) -> dict[str, str | None]:
    """The serial fields of one register row: the typed value wins over the device's."""
    typed, read = row["serial"], row["device_serial"]
    return {"serial": typed or read, "serial_source": "typed" if typed else "device" if read else None, "typed_serial": typed,
            "device_serial": read, "device_serial_at": row["device_serial_at"] if read else None}


def _device_value(serial: Any) -> str | None:
    if not isinstance(serial, str):
        return None
    value = serial.strip()
    if not value or len(value) > DEVICE_SERIAL_MAX or any(ord(ch) < 32 or ord(ch) == 127 for ch in value):
        return None
    return value


def _age_s(iso: str | None) -> float | None:
    if not iso:
        return None
    try:
        at = dt.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
    except ValueError:
        return None
    return (dt.datetime.now(dt.timezone.utc) - at).total_seconds()


def note_device_serial(conn: sqlite3.Connection, kind: str, device_id: str, serial: Any) -> bool:
    """Discovery: keep the serial the device itself reported (owner decision 2026-12-12, CR-024 section 7.4). Nothing reported (or not a
    plain value) = the last read value stays. The same value refreshes its read time at most hourly. No audit row and no log line: the
    value is private data and the device's own report, not a person's change. True when something was written."""
    value = _device_value(serial)
    if kind not in KINDS or not value or not device_id:
        return False
    try:
        row = conn.execute("SELECT device_serial, device_serial_at FROM equipment_register WHERE device_kind = ? AND device_id = ?", (kind, device_id)).fetchone()
        if row is not None and row["device_serial"] == value:
            age = _age_s(row["device_serial_at"])
            if age is not None and 0 <= age < DEVICE_SERIAL_REFRESH_S:
                return False
        conn.execute("INSERT INTO equipment_register(device_kind, device_id, device_serial, device_serial_at) VALUES (?,?,?,?) "
                     "ON CONFLICT(device_kind, device_id) DO UPDATE SET device_serial = excluded.device_serial, device_serial_at = excluded.device_serial_at",
                     (kind, device_id, value, now_iso()))
    except sqlite3.OperationalError:  # a database before 0234: discovery itself is never failed by the register
        return False
    return True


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
    """The four typed fields as stored (empty = NULL); 422 naming every bad field; the warranty may not end before the install date."""
    bad: list[str] = []
    out = {"installed_on": _day(fields.get("installed_on"), "installed_on", bad), "warranty_until": _day(fields.get("warranty_until"), "warranty_until", bad),
           "supplier_note": _text(fields.get("supplier_note"), "supplier_note", NOTE_MAX, bad), "serial": _text(fields.get("serial"), "serial", SERIAL_MAX, bad)}
    if bad:
        raise field_error(t("handover.register.invalid"), bad, code="invalid_register")
    if out["installed_on"] and out["warranty_until"] and out["warranty_until"] < out["installed_on"]:
        raise field_error(t("handover.register.order"), ["warranty_until"], code="invalid_register")
    return out


def save(conn: sqlite3.Connection, principal: Principal, kind: str, device_id: str, fields: dict[str, Any], rid: str | None, lang: str = "he") -> dict[str, Any]:
    """Record one device's typed fields (all empty = forget them; the row itself goes only when the device reported no serial). 404 for a
    device Arx does not know. Audited without the serial's value."""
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
        elif before is not None and before["device_serial"]:  # the device's own serial outlives the typed fields
            conn.execute("UPDATE equipment_register SET installed_on = NULL, warranty_until = NULL, supplier_note = NULL, serial = NULL, updated_at = NULL, "
                         "updated_by = NULL WHERE device_kind = ? AND device_id = ?", (kind, device_id))
        else:
            conn.execute("DELETE FROM equipment_register WHERE device_kind = ? AND device_id = ?", (kind, device_id))
        details: dict[str, Any] = {"kind": kind, "changed": changed}
        for f in ("installed_on", "warranty_until"):
            if f in changed:
                details[f] = {"before": old[f], "after": new[f]}
        if "serial" in changed:  # private data: whether the typed serial changed, never its value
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
