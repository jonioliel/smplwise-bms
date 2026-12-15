"""TENANTS-INBOX-2690: the inquiry tables (migration 0253), shared by the residents' gate routes (gate_inquiries.py) and the operator's
service (inquiries.py) - design docs/changes/CR-TENANTS-2690.md section 5.4; docs/security/TENANTS_RESIDENT_GATE.md T10, T18, T20.

Named `gate_*` because the gate imports it: it holds to the gate's import allow-list (the database, the activity writer, the settings
document, the model, and the public listener's image intake for the photo - never a router, never ticket creation; a ticket's number
and state are read from the tickets table by one SELECT, for the resident's "in handling" and "closed").

* `state` of an inquiry: `new` (none of its addressees opened it), `open`, `answered` (the last word is an answer), `closed`. What the
  resident sees (`resident_state`): `closed` (the inquiry was closed, or its ticket reached a final state), `in_handling` (it became a
  ticket that is still open), `answered`, `seen` (opened), `sent`.
* A photo is stored through the existing image intake (services/tickets/image_intake: decoded with the metadata never handed to the
  decoder, re-encoded to a fresh JPEG of at most 2048 px), under `<data>/tenants/inquiries/<file id>/<16 hex>.jpg`, at most one per
  message. It is uploaded first (pending, owned by the device) and attached by the inquiry or the reply that names it; a device keeps
  at most PENDING_MAX pending photos for PENDING_HOURS (older ones are removed at its next upload). The folder has an installation cap.
* A resident's write is stored once per (device, client request id) for good - also after the gate's 24-hour replay store forgot it
  (an inquiry written offline and sent much later)."""
from __future__ import annotations

import datetime as dt
import shutil
import sqlite3
from pathlib import Path
from typing import Any

from ...db import new_id, now_iso
from ...test_reset import register_reset
import smplwise.services.tickets.image_intake as image_intake  # the module itself (the gate's import allow-list names it)
from . import settings_doc as sd
from .model import FieldInvalid, clean_text

ADDRESSEES: tuple[str, ...] = ("committee", "management")
STATES: tuple[str, ...] = ("new", "open", "answered", "closed")
ADDRESS_SETTING: dict[str, tuple[str, ...]] = {"committee_and_management": ("committee", "management"), "management": ("management",),
                                               "committee": ("committee",)}
SUBJECT_MAX = 120
TEXT_MAX = 2000
MESSAGES_MAX = 200  # one conversation; a runaway loop of a broken app stops here
PENDING_MAX = 5
PENDING_HOURS = 24
STORAGE_CAP = 2 * image_intake.GiB
TICKET_FINAL: frozenset[str] = frozenset({"closed", "cancelled"})  # services/tickets/model.FINAL (not imported: the gate's allow-list)
_METERS: dict[str, image_intake.StorageMeter] = {}


class InquiryError(Exception):
    """A refused write: `code`, `status`, the offending `fields`."""

    def __init__(self, code: str, status: int = 409, fields: list[str] | None = None):
        super().__init__(code)
        self.code = code
        self.status = status
        self.fields = fields or []


# ---------------------------------------------------------------- settings

def addressees(conn: sqlite3.Connection, building_id: str) -> list[str]:
    """Whom a resident of this building may address (setting `inquiries.address`, per building)."""
    return list(ADDRESS_SETTING.get(str(sd.effective(conn, "inquiries.address", building_id)), ADDRESSEES))


def photo_allowed(conn: sqlite3.Connection) -> bool:
    return bool(sd.effective(conn, "inquiries.photo"))


# ---------------------------------------------------------------- fields

def subject(value: Any) -> str:
    try:
        return clean_text(value, "subject", max_len=SUBJECT_MAX, required=True).replace("\n", " ")
    except FieldInvalid as e:
        raise InquiryError("invalid", 422, [e.field]) from None


def text(value: Any, *, required: bool) -> str:
    if value is None and not required:
        return ""
    try:
        return clean_text(value, "text", max_len=TEXT_MAX, required=required)
    except FieldInvalid as e:
        raise InquiryError("invalid", 422, [e.field]) from None


# ---------------------------------------------------------------- rows

def get(conn: sqlite3.Connection, inquiry_id: str) -> dict[str, Any] | None:
    if not isinstance(inquiry_id, str) or not inquiry_id:
        return None
    r = conn.execute("SELECT * FROM tenant_inquiries WHERE id = ?", (inquiry_id,)).fetchone()
    return dict(r) if r else None


def ticket_of(conn: sqlite3.Connection, row: dict[str, Any]) -> dict[str, Any] | None:
    """The ticket an inquiry became: {id, number, status, final}. A ticket that was deleted reads as final."""
    if not row.get("ticket_id"):
        return None
    t = conn.execute("SELECT number, status FROM tickets WHERE id = ?", (row["ticket_id"],)).fetchone()
    status = str(t["status"]) if t else "deleted"
    return {"id": row["ticket_id"], "number": int(t["number"]) if t else int(row["ticket_number"] or 0), "status": status,
            "final": status in TICKET_FINAL or t is None}


def resident_state(row: dict[str, Any], ticket: dict[str, Any] | None) -> str:
    if row["state"] == "closed" or (ticket is not None and ticket["final"]):
        return "closed"
    if ticket is not None:
        return "in_handling"
    return {"new": "sent", "open": "seen", "answered": "answered"}.get(row["state"], "sent")


def messages(conn: sqlite3.Connection, inquiry_id: str) -> list[dict[str, Any]]:
    rows = conn.execute(
        "SELECT m.id, m.author_kind, m.author_ref, m.author_name, m.body, m.canned_id, m.created_at, f.id AS photo_id, f.width, f.height "
        "FROM tenant_inquiry_messages m LEFT JOIN tenant_inquiry_files f ON f.message_id = m.id "
        "WHERE m.inquiry_id = ? ORDER BY m.created_at, m.rowid", (inquiry_id,)).fetchall()
    return [dict(r) for r in rows]


def add_message(conn: sqlite3.Connection, inquiry_id: str, *, author_kind: str, author_ref: str, author_name: str = "", body: str,
                canned_id: str | None = None, client_request_id: str = "", at: str | None = None) -> str:
    n = conn.execute("SELECT COUNT(*) FROM tenant_inquiry_messages WHERE inquiry_id = ?", (inquiry_id,)).fetchone()[0]
    if n >= MESSAGES_MAX:
        raise InquiryError("inquiry_full", 409)
    mid = new_id()
    conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, author_ref, author_name, body, canned_id, client_request_id, "
                 "created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (mid, inquiry_id, author_kind, author_ref, author_name, body, canned_id, client_request_id, at or now_iso()))
    return mid


def message_by_request(conn: sqlite3.Connection, author_ref: str, client_request_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM tenant_inquiry_messages WHERE author_ref = ? AND client_request_id = ?",
                     (author_ref, client_request_id)).fetchone()
    return dict(r) if r else None


def inquiry_by_request(conn: sqlite3.Connection, device_id: str, client_request_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM tenant_inquiries WHERE device_id = ? AND client_request_id = ?", (device_id, client_request_id)).fetchone()
    return dict(r) if r else None


# ---------------------------------------------------------------- photos

def photo_root(data_dir: Path) -> Path:
    return Path(data_dir) / "tenants" / "inquiries"


def meter(data_dir: Path) -> image_intake.StorageMeter:
    root = photo_root(data_dir)
    key = str(root)
    if key not in _METERS:
        _METERS[key] = image_intake.StorageMeter(root, STORAGE_CAP)
    return _METERS[key]


def photo_by_request(conn: sqlite3.Connection, device_id: str, client_request_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM tenant_inquiry_files WHERE device_id = ? AND client_request_id = ?", (device_id, client_request_id)).fetchone()
    return dict(r) if r else None


def photo_view(r: dict[str, Any]) -> dict[str, Any]:
    return {"id": r["id"], "width": int(r["width"]), "height": int(r["height"])}


def _remove_file(data_dir: Path, rel: str) -> None:
    """Remove a stored photo and its own folder (`tenants/inquiries/<file id>/...`), confined under the photo root."""
    root = photo_root(data_dir)
    if not isinstance(rel, str) or not rel.startswith("tenants/inquiries/"):
        return
    inner = rel[len("tenants/inquiries/"):]
    try:
        path = image_intake.resolve_stored(root, inner)
    except image_intake.StorePathError:
        return
    folder = path.parent
    try:
        size = path.stat().st_size
        path.unlink()
        meter(data_dir).note(-size)
    except OSError:
        pass
    if folder != root and folder.parent == root:
        shutil.rmtree(folder, ignore_errors=True)


def store_photo(conn: sqlite3.Connection, data_dir: Path, device_id: str, client_request_id: str, image: image_intake.Reencoded) -> dict[str, Any]:
    """Write a re-encoded photo as a pending file of `device_id`; drop the device's pending photos that are too old or too many."""
    same = photo_by_request(conn, device_id, client_request_id)
    if same is not None:
        return same
    cutoff = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=PENDING_HOURS)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    pending = conn.execute("SELECT id, path, created_at FROM tenant_inquiry_files WHERE device_id = ? AND inquiry_id IS NULL "
                           "ORDER BY created_at, rowid", (device_id,)).fetchall()
    keep = [r for r in pending if r["created_at"] >= cutoff]
    drop = [r for r in pending if r["created_at"] < cutoff] + keep[:max(0, len(keep) - (PENDING_MAX - 1))]
    for r in drop:
        conn.execute("DELETE FROM tenant_inquiry_files WHERE id = ?", (r["id"],))
        _remove_file(data_dir, r["path"])
    fid = new_id()
    stored = image_intake.store_image(photo_root(data_dir), fid, image)
    meter(data_dir).note(stored.bytes)
    rel = f"tenants/inquiries/{stored.rel_path}"
    try:
        conn.execute("INSERT INTO tenant_inquiry_files(id, device_id, client_request_id, path, sha256, bytes, width, height, created_at) "
                     "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                     (fid, device_id, client_request_id, rel, stored.sha256, stored.bytes, stored.width, stored.height, now_iso()))
    except Exception:
        _remove_file(data_dir, rel)
        raise
    return {"id": fid, "path": rel, "width": stored.width, "height": stored.height}


def attach_photo(conn: sqlite3.Connection, photo_id: str, device_id: str, inquiry_id: str, message_id: str) -> None:
    """Attach a pending photo of this device to a message; anything else (another device's, already used, unknown) is 422 photo_id."""
    cur = conn.execute("UPDATE tenant_inquiry_files SET inquiry_id = ?, message_id = ? WHERE id = ? AND device_id = ? AND inquiry_id IS NULL",
                       (inquiry_id, message_id, photo_id, device_id))
    if cur.rowcount != 1:
        raise InquiryError("invalid", 422, ["photo_id"])


def check_photo(conn: sqlite3.Connection, photo_id: Any, device_id: str) -> str | None:
    """None when no photo is named; the id of a pending photo of this device; else 422 photo_id (also when photos are switched off)."""
    if photo_id is None:
        return None
    if not isinstance(photo_id, str) or not photo_allowed(conn):
        raise InquiryError("invalid", 422, ["photo_id"])
    r = conn.execute("SELECT 1 FROM tenant_inquiry_files WHERE id = ? AND device_id = ? AND inquiry_id IS NULL", (photo_id, device_id)).fetchone()
    if r is None:
        raise InquiryError("invalid", 422, ["photo_id"])
    return photo_id


def photo_file(conn: sqlite3.Connection, data_dir: Path, inquiry_id: str, photo_id: str) -> Path | None:
    """The stored file of a photo of this inquiry, confined under the photo root; None when there is none."""
    r = conn.execute("SELECT path FROM tenant_inquiry_files WHERE id = ? AND inquiry_id = ?", (photo_id, inquiry_id)).fetchone()
    if r is None or not str(r["path"]).startswith("tenants/inquiries/"):
        return None
    try:
        path = image_intake.resolve_stored(photo_root(data_dir), str(r["path"])[len("tenants/inquiries/"):])
    except image_intake.StorePathError:
        return None
    return path if path.is_file() else None


def delete_inquiry(conn: sqlite3.Connection, data_dir: Path, inquiry_id: str) -> bool:
    """Delete an inquiry with its conversation and its photos (row PRIVACY's retention pass and erasure call this)."""
    files = conn.execute("SELECT path FROM tenant_inquiry_files WHERE inquiry_id = ?", (inquiry_id,)).fetchall()
    conn.execute("DELETE FROM tenant_inquiry_files WHERE inquiry_id = ?", (inquiry_id,))
    conn.execute("DELETE FROM tenant_inquiry_messages WHERE inquiry_id = ?", (inquiry_id,))
    gone = conn.execute("DELETE FROM tenant_inquiries WHERE id = ?", (inquiry_id,)).rowcount == 1
    for f in files:
        _remove_file(data_dir, f["path"])
    return gone


def _reset() -> None:
    _METERS.clear()


register_reset(__name__, ("_METERS",), _reset)
