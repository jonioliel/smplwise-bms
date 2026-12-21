"""TENANTS-INBOX-2690: the inquiry tables (migration 0246), shared by the residents' gate routes (gate_inquiries.py) and the operator's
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
  at most PENDING_MAX pending photos; a pending photo goes after PENDING_HOURS, or as soon as its device is no longer live (the
  janitor step `sweep_pending`), and with the device's privacy delete (`delete_device_photos`).
* Photo quotas are counted in the database: per card (CARD_PHOTOS_MAX photos / CARD_BYTES_MAX in PHOTO_WINDOW_DAYS), per inquiry
  (INQUIRY_PHOTOS_MAX / INQUIRY_BYTES_MAX) and for the installation (STORAGE_CAP, the sum of the stored photos). A refusal is a clear
  code (409 `photo_limit_card` / `photo_limit_inquiry` / `storage_full` - 409, not 507: the gate answers every 5xx as a bare server
  error, and the residents' page would retry it for ever) and is counted per day for the operator's storage view
  (`storage`), where the management can free space: the photos of inquiries closed long ago (`purge_closed_photos`).
* A removal (`delete_inquiry`, `delete_device_photos`, `sweep_pending`, `purge_closed_photos`) answers a `Removal`: a photo file that
  could not be removed is reported by its id and its row is kept, so the next try finds it; an inquiry is deleted only once all its
  files are gone, with the gate's replay rows of its writes (their stored answers carry the subject and the texts).
* New inquiries of a card are capped in the database too: NEW_UNOPENED_MAX waiting unopened, NEW_PER_DAY a day (409 `inquiry_limit`).
* A resident's write is stored once per (device, client request id) for good - also after the gate's 24-hour replay store forgot it
  (an inquiry written offline and sent much later)."""
from __future__ import annotations

import datetime as dt
import logging
import shutil
import sqlite3
import threading
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ...db import new_id, now_iso
from ...test_reset import register_reset
import smplwise.services.tickets.image_intake as image_intake  # the module itself (the gate's import allow-list names it)
from . import gate_number_watch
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
STORAGE_CAP = 2 * image_intake.GiB  # the installation's photos of inquiries, all together
STORAGE_NEAR, STORAGE_FULL = 0.8, 0.95  # the operator's warning levels (share of STORAGE_CAP)
PHOTO_WINDOW_DAYS = 30
CARD_PHOTOS_MAX = 30  # photos of one card's inquiries in PHOTO_WINDOW_DAYS
CARD_BYTES_MAX = 120 * image_intake.MiB
INQUIRY_PHOTOS_MAX = 10
INQUIRY_BYTES_MAX = 40 * image_intake.MiB
PURGE_DAYS: tuple[int, ...] = (30, 90, 180, 365)  # "free space": photos of inquiries closed more than this many days ago
QUOTA_CODES: dict[str, str] = {"photo_limit_card": "card", "photo_limit_inquiry": "inquiry", "storage_full": "storage"}
NEW_UNOPENED_MAX = 10  # inquiries of one card that none of their addressees opened yet
NEW_PER_DAY = 10  # inquiries one card writes in a day
SWEEP_BATCH = 200
DECODE_SLOT = threading.BoundedSemaphore(1)  # the residents' own decode slot: never the public tickets listener's (image_intake._DECODE)
_PREFIX = "tenants/inquiries/"
log = logging.getLogger("smplwise")  # ids and counts only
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
        return clean_text(value, "text", max_len=TEXT_MAX, required=required, multiline=True)  # a message keeps its line breaks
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


# ---------------------------------------------------------------- the residents' routes' own statements (gate_inquiries.py)
# Moved from the gate routes unchanged (CR-ROUTER-SQL-2450 pattern, tests/test_router_sql_ratchet_2620.py): same text, same arguments,
# same order; each runs on the connection the route hands it.

def inquiries_of_cards(conn: sqlite3.Connection, card_ids: list[str], limit: int,
                       hidden: Mapping[str, Any] | None = None) -> list[sqlite3.Row]:
    """The inquiries of the session's cards, the newest change first (at least one card id). `hidden` (gate_number_watch.hidden_since,
    TENANTS-NUMBER-CHANGE-HISTORY-2730): the inquiries a card's previous holder opened are left out before the limit is applied (in the
    change's own second by the order stamps - TENANTS-NUMBER-CHANGE-CLOCK-2750)."""
    not_hidden, args = gate_number_watch.hidden_sql(hidden or {}, "card_id", "created_at", "created_us")
    return conn.execute(f"SELECT * FROM tenant_inquiries WHERE card_id IN ({','.join('?' * len(card_ids))}){not_hidden} "
                        "ORDER BY updated_at DESC, id DESC LIMIT ?", (*card_ids, *args, limit)).fetchall()


def insert_inquiry(conn: sqlite3.Connection, inquiry_id: str, card_id: str, unit_id: str, building_id: str, addressed_to: str, subject: str,
                   device_id: str, client_request_id: str, at: str) -> None:
    """A resident's new inquiry, state `new` (write connection); its first message is added by the caller. TENANTS-NUMBER-CHANGE-CLOCK-2750:
    with its order stamp beside the time (the hide rule after a number change, gate_number_watch)."""
    conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, state, device_id, client_request_id, "
                 "created_at, created_us, updated_at, last_resident_at) VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?)",
                 (inquiry_id, card_id, unit_id, building_id, addressed_to, subject, device_id, client_request_id, at,
                  gate_number_watch.order_stamp(), at, at))


def photo_row_exists(conn: sqlite3.Connection, photo_id: str) -> bool:
    return conn.execute("SELECT 1 FROM tenant_inquiry_files WHERE id = ?", (photo_id,)).fetchone() is not None


def mark_replies_seen(conn: sqlite3.Connection, inquiry_id: str, replies: int) -> None:
    """The resident read the conversation: the app's "new reply" mark clears (never moves back)."""
    conn.execute("UPDATE tenant_inquiries SET replies_seen = ? WHERE id = ? AND replies_seen < ?", (replies, inquiry_id, replies))


def resident_replied(conn: sqlite3.Connection, inquiry_id: str, state: str, at: str) -> None:
    conn.execute("UPDATE tenant_inquiries SET state = ?, last_resident_at = ?, updated_at = ? WHERE id = ?", (state, at, at, inquiry_id))


# ---------------------------------------------------------------- limits of new inquiries (in the database)

def _ago(*, days: float = 0, hours: float = 0, now: dt.datetime | None = None) -> str:
    t = (now or dt.datetime.now(dt.timezone.utc)) - dt.timedelta(days=days, hours=hours)
    return t.replace(microsecond=0).isoformat().replace("+00:00", "Z")


def check_new_inquiry(conn: sqlite3.Connection, card_id: str, *, since: Any = None) -> None:
    """409 `inquiry_limit` when the card already has NEW_UNOPENED_MAX inquiries nobody opened, or wrote NEW_PER_DAY today.
    `since` (TENANTS-NUMBER-CHANGE-HISTORY-2730): the card's history before that change is hidden from the asking phone (the watch week
    of a number change) - those inquiries are not counted, so the refusal never tells the phone that the card has earlier ones.
    TENANTS-NUMBER-CHANGE-CLOCK-2750: the change as the session has it (a `gate_number_watch.Cut`; a bare time works too) - what is
    counted is exactly what the phone sees (`hidden_sql`, the change's own second by the order stamps)."""
    not_hidden, args = gate_number_watch.hidden_sql({card_id: since} if since else {}, "card_id", "created_at", "created_us")
    waiting = conn.execute(f"SELECT COUNT(*) FROM tenant_inquiries WHERE card_id = ? AND state = 'new'{not_hidden}",
                           (card_id, *args)).fetchone()[0]
    today = conn.execute(f"SELECT COUNT(*) FROM tenant_inquiries WHERE card_id = ? AND created_at >= ?{not_hidden}",
                         (card_id, _ago(days=1), *args)).fetchone()[0]
    if waiting >= NEW_UNOPENED_MAX or today >= NEW_PER_DAY:
        raise InquiryError("inquiry_limit", 409)


# ---------------------------------------------------------------- photos

def photo_root(data_dir: Path) -> Path:
    return Path(data_dir) / "tenants" / "inquiries"


def meter(data_dir: Path) -> image_intake.StorageMeter:
    """The folder on disk (a walk, cached): a second guard beside the database's sum, for files no row names."""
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


# ---------------------------------------------------------------- quotas (counted in the database)

def stored_bytes(conn: sqlite3.Connection) -> int:
    return int(conn.execute("SELECT COALESCE(SUM(bytes), 0) FROM tenant_inquiry_files").fetchone()[0])


def _card_usage(conn: sqlite3.Connection, card_id: str) -> tuple[int, int]:
    r = conn.execute("SELECT COUNT(*), COALESCE(SUM(f.bytes), 0) FROM tenant_inquiry_files f JOIN tenant_inquiries i ON i.id = f.inquiry_id "
                     "WHERE i.card_id = ? AND f.created_at >= ?", (card_id, _ago(days=PHOTO_WINDOW_DAYS))).fetchone()
    return int(r[0]), int(r[1])


def _inquiry_usage(conn: sqlite3.Connection, inquiry_id: str | None) -> tuple[int, int]:
    if inquiry_id is None:
        return 0, 0
    r = conn.execute("SELECT COUNT(*), COALESCE(SUM(bytes), 0) FROM tenant_inquiry_files WHERE inquiry_id = ?", (inquiry_id,)).fetchone()
    return int(r[0]), int(r[1])


def check_upload(conn: sqlite3.Connection, device_id: str, card_ids: list[str], incoming: int) -> None:
    """May this device store one more photo of `incoming` bytes? The installation's cap (409 `storage_full`), then the cards: the
    device's pending photos count against each of its cards, and one card with room is enough (the inquiry that uses the photo
    checks its own card again). Called before the decode (incoming 1: "any room at all") and when the re-encoded file is stored."""
    if stored_bytes(conn) + incoming > STORAGE_CAP:
        raise InquiryError("storage_full", 409)
    r = conn.execute("SELECT COUNT(*), COALESCE(SUM(bytes), 0) FROM tenant_inquiry_files WHERE device_id = ? AND inquiry_id IS NULL",
                     (device_id,)).fetchone()
    pending, pending_bytes = int(r[0]), int(r[1])
    for card_id in card_ids:
        n, b = _card_usage(conn, card_id)
        if n + pending + 1 <= CARD_PHOTOS_MAX and b + pending_bytes + incoming <= CARD_BYTES_MAX:
            return
    raise InquiryError("photo_limit_card", 409)


def check_attach(conn: sqlite3.Connection, photo_id: str, card_id: str, inquiry_id: str | None) -> None:
    """May this pending photo join that inquiry (None: a new one) of that card? 409 `photo_limit_inquiry` / `photo_limit_card`."""
    r = conn.execute("SELECT bytes FROM tenant_inquiry_files WHERE id = ?", (photo_id,)).fetchone()
    size = int(r[0]) if r else 0
    n, b = _inquiry_usage(conn, inquiry_id)
    if n + 1 > INQUIRY_PHOTOS_MAX or b + size > INQUIRY_BYTES_MAX:
        raise InquiryError("photo_limit_inquiry", 409)
    n, b = _card_usage(conn, card_id)
    if n + 1 > CARD_PHOTOS_MAX or b + size > CARD_BYTES_MAX:
        raise InquiryError("photo_limit_card", 409)


def note_refusal(conn: sqlite3.Connection, code: str) -> None:
    """Count a quota refusal for the operator's storage view (per day and reason; no device, card or content)."""
    reason = QUOTA_CODES.get(code)
    if reason is None:
        return
    conn.execute("INSERT INTO tenant_inquiry_photo_refusals(day, reason, n) VALUES (?, ?, 1) "
                 "ON CONFLICT(day, reason) DO UPDATE SET n = n + 1", (now_iso()[:10], reason))


def _purgeable(conn: sqlite3.Connection, days: int) -> tuple[int, int]:
    r = conn.execute("SELECT COUNT(*), COALESCE(SUM(f.bytes), 0) FROM tenant_inquiry_files f JOIN tenant_inquiries i ON i.id = f.inquiry_id "
                     "WHERE i.state = 'closed' AND i.closed_at < ?", (_ago(days=days),)).fetchone()
    return int(r[0]), int(r[1])


def storage(conn: sqlite3.Connection) -> dict[str, Any]:
    """The operator's storage view: used of the cap, the level (`ok` / `near` / `full`), the photos stored, the quota refusals of
    the last seven days, and what a purge of old closed inquiries would free for each choice of PURGE_DAYS."""
    used = stored_bytes(conn)
    share = used / STORAGE_CAP if STORAGE_CAP > 0 else 1.0
    level = "full" if share >= STORAGE_FULL else ("near" if share >= STORAGE_NEAR else "ok")
    photos = int(conn.execute("SELECT COUNT(*) FROM tenant_inquiry_files").fetchone()[0])
    refused = int(conn.execute("SELECT COALESCE(SUM(n), 0) FROM tenant_inquiry_photo_refusals WHERE day >= ?", (_ago(days=6)[:10],)).fetchone()[0])
    purgeable = []
    for days in PURGE_DAYS:
        n, b = _purgeable(conn, days)
        purgeable.append({"days": days, "photos": n, "bytes": b})
    return {"used": used, "cap": STORAGE_CAP, "level": level, "photos": photos, "refused_7d": refused, "purgeable": purgeable}


# ---------------------------------------------------------------- storing and attaching

def store_photo(conn: sqlite3.Connection, data_dir: Path, device_id: str, card_ids: list[str], client_request_id: str, photo_id: str,
                stored: image_intake.StoredImage) -> tuple[dict[str, Any], list[str]]:
    """Record a photo the route already wrote (`stored`, under `<root>/<photo_id>/`, outside the write lock) as a pending file of
    `device_id`, after the quotas with its real size. Returns (the row, the stored paths of the device's pending photos it dropped -
    too old or too many: their rows are gone, the caller removes the files after the commit). The same request id answers the photo
    stored the first time (and the caller removes its own copy)."""
    same = photo_by_request(conn, device_id, client_request_id)
    if same is not None:
        return same, []
    check_upload(conn, device_id, card_ids, stored.bytes)
    cutoff = _ago(hours=PENDING_HOURS)
    pending = conn.execute("SELECT id, path, created_at FROM tenant_inquiry_files WHERE device_id = ? AND inquiry_id IS NULL "
                           "ORDER BY created_at, rowid", (device_id,)).fetchall()
    keep = [r for r in pending if r["created_at"] >= cutoff]
    drop = [r for r in pending if r["created_at"] < cutoff] + keep[:max(0, len(keep) - (PENDING_MAX - 1))]
    for r in drop:
        conn.execute("DELETE FROM tenant_inquiry_files WHERE id = ?", (r["id"],))
    rel = f"{_PREFIX}{stored.rel_path}"
    conn.execute("INSERT INTO tenant_inquiry_files(id, device_id, client_request_id, path, sha256, bytes, width, height, created_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (photo_id, device_id, client_request_id, rel, stored.sha256, stored.bytes, stored.width, stored.height, now_iso()))
    return {"id": photo_id, "path": rel, "width": stored.width, "height": stored.height}, [str(r["path"]) for r in drop]


def write_photo(data_dir: Path, photo_id: str, image: image_intake.Reencoded) -> image_intake.StoredImage:
    """Write a re-encoded photo under its own folder (before any database write: no disk work under the write lock)."""
    stored = image_intake.store_image(photo_root(data_dir), photo_id, image)
    meter(data_dir).note(stored.bytes)
    return stored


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
    if r is None or not str(r["path"]).startswith(_PREFIX):
        return None
    try:
        path = image_intake.resolve_stored(photo_root(data_dir), str(r["path"])[len(_PREFIX):])
    except image_intake.StorePathError:
        return None
    return path if path.is_file() else None


# ---------------------------------------------------------------- removing (privacy, the janitor, the operator's purge)

@dataclass(frozen=True)
class Removal:
    """What a removal did: `found` (the inquiry existed), database `rows` deleted, photo `files` removed and their `bytes`, and the
    ids of the photos whose file could NOT be removed (`failed`; their rows are kept for the next try). `ok`: nothing failed."""
    found: bool = True
    rows: int = 0
    files: int = 0
    bytes: int = 0
    failed: tuple[str, ...] = ()

    @property
    def ok(self) -> bool:
        return not self.failed


def remove_file(data_dir: Path, rel: str) -> int | None:
    """Remove a stored photo and its own folder (`tenants/inquiries/<photo id>/...`): the bytes freed (0 when it was gone already), or
    None when it could not be removed - also for a stored path that is not a photo folder under the photo root (never followed)."""
    root = photo_root(data_dir)
    if not isinstance(rel, str) or not rel.startswith(_PREFIX):
        return None
    try:
        path = image_intake.resolve_stored(root, rel[len(_PREFIX):])
    except image_intake.StorePathError:
        return None
    folder = path.parent
    if folder.parent != root:
        return None  # a photo lives in a folder of its own, directly under the root
    try:
        size = path.stat().st_size
        path.unlink()
    except FileNotFoundError:
        size = 0
    except OSError:
        return None
    if size:
        meter(data_dir).note(-size)
    try:
        shutil.rmtree(folder)
    except FileNotFoundError:
        pass
    except OSError:
        return None
    return size


def _remove_rows_of_files(conn: sqlite3.Connection, data_dir: Path, files: list[Any], what: str) -> Removal:
    """Remove each file; a removed one loses its row and the gate's replay row of its upload, a failed one keeps both."""
    done, freed, failed = 0, 0, []
    for f in files:
        size = remove_file(data_dir, f["path"])
        if size is None:
            failed.append(str(f["id"]))
            continue
        conn.execute("DELETE FROM tenant_inquiry_files WHERE id = ?", (f["id"],))
        conn.execute("DELETE FROM tenant_gate_requests WHERE device_id = ? AND request_id = ? AND route = 'inquiries.photo'",
                     (f["device_id"], f["client_request_id"]))
        done += 1
        freed += size
    if failed:
        log.warning("tenants inquiries %s: %d photo file(s) not removed: %s", what, len(failed), ",".join(failed))
    return Removal(rows=done, files=done, bytes=freed, failed=tuple(failed))


_FILE_COLS = "f.id, f.path, f.device_id, f.client_request_id"


def delete_device_photos(conn: sqlite3.Connection, data_dir: Path, device_id: str) -> Removal:
    """Every pending photo of a device (row PRIVACY's erasure of a person reaches the photos no inquiry names yet)."""
    files = conn.execute(f"SELECT {_FILE_COLS} FROM tenant_inquiry_files f WHERE f.device_id = ? AND f.inquiry_id IS NULL", (device_id,)).fetchall()
    return _remove_rows_of_files(conn, data_dir, files, "device delete")


_SWEEP_WHERE = ("f.inquiry_id IS NULL AND (f.created_at < ? OR NOT EXISTS (SELECT 1 FROM tenant_devices d WHERE d.id = f.device_id "
                "AND d.state IN ('active', 'pending_approval')))")


def sweep_due(conn: sqlite3.Connection) -> bool:
    """A read: is there a pending photo past PENDING_HOURS, or of a device that is no longer live?"""
    return conn.execute(f"SELECT 1 FROM tenant_inquiry_files f WHERE {_SWEEP_WHERE} LIMIT 1", (_ago(hours=PENDING_HOURS),)).fetchone() is not None


def sweep_pending(conn: sqlite3.Connection, data_dir: Path) -> Removal:
    """The janitor's pass: pending photos past PENDING_HOURS or of a device that ended (signed out, revoked, expired, gone)."""
    files = conn.execute(f"SELECT {_FILE_COLS} FROM tenant_inquiry_files f WHERE {_SWEEP_WHERE} LIMIT ?",
                         (_ago(hours=PENDING_HOURS), SWEEP_BATCH)).fetchall()
    return _remove_rows_of_files(conn, data_dir, files, "sweep")


def purge_closed_photos(conn: sqlite3.Connection, data_dir: Path, days: int) -> Removal:
    """The operator's "free space": the photos of inquiries closed more than `days` ago (the conversations stay)."""
    files = conn.execute(f"SELECT {_FILE_COLS} FROM tenant_inquiry_files f JOIN tenant_inquiries i ON i.id = f.inquiry_id "
                         "WHERE i.state = 'closed' AND i.closed_at < ?", (_ago(days=days),)).fetchall()
    return _remove_rows_of_files(conn, data_dir, files, "purge")


def delete_inquiry(conn: sqlite3.Connection, data_dir: Path, inquiry_id: str) -> Removal:
    """Delete an inquiry with its conversation, its photos and the gate's replay rows of its writes (row PRIVACY's retention pass and
    erasure call this). Its files go first; when one cannot be removed nothing of the inquiry is deleted (`failed` names it, the
    retry finds the inquiry again; a file already gone counts as removed)."""
    row = get(conn, inquiry_id)
    if row is None:
        return Removal(found=False)
    files = conn.execute("SELECT id, path, device_id, client_request_id FROM tenant_inquiry_files WHERE inquiry_id = ?", (inquiry_id,)).fetchall()
    done, freed, failed = 0, 0, []
    for f in files:
        size = remove_file(data_dir, f["path"])
        if size is None:
            failed.append(str(f["id"]))
        else:
            done += 1
            freed += size
    if failed:
        log.warning("tenants inquiry delete: %d photo file(s) not removed: %s", len(failed), ",".join(failed))
        return Removal(found=True, files=done, bytes=freed, failed=tuple(failed))
    for f in files:
        conn.execute("DELETE FROM tenant_gate_requests WHERE device_id = ? AND request_id = ? AND route = 'inquiries.photo'",
                     (f["device_id"], f["client_request_id"]))
    conn.execute("DELETE FROM tenant_gate_requests WHERE route = ?", (f"inquiries.reply:{inquiry_id}",))
    conn.execute("DELETE FROM tenant_gate_requests WHERE device_id = ? AND request_id = ? AND route = 'inquiries.create'",
                 (row["device_id"], row["client_request_id"]))
    n = conn.execute("DELETE FROM tenant_inquiry_files WHERE inquiry_id = ?", (inquiry_id,)).rowcount
    n += conn.execute("DELETE FROM tenant_inquiry_messages WHERE inquiry_id = ?", (inquiry_id,)).rowcount
    n += conn.execute("DELETE FROM tenant_inquiries WHERE id = ?", (inquiry_id,)).rowcount
    return Removal(found=True, rows=n, files=done, bytes=freed)


def _reset() -> None:
    _METERS.clear()


register_reset(__name__, ("_METERS",), _reset)
