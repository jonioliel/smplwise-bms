"""TENANT-DOCUMENTS-2820: the files of the residents' documents (docs/changes/TENANT-DOCUMENTS-2820.md, "Files").

An upload is judged by its bytes: a PDF passes the check of the tickets' invoice files (no active content, attachments or encryption), a JPEG
or PNG is encoded again. The pages of a PDF become JPEG pictures at once, by poppler, in a child process with a limit on time, memory and
output; residents are only ever given these pictures. A file lies in `<data>/tenants/documents/<file id>/`: `source.pdf|.jpg` and `p-001.jpg`...

A page is at most about `PAGE_LIGHT` bytes, so that a phone on a slow line gets it in seconds; pages are made once, and no request makes one.

After a restore every file waits (`waiting`): the originals came from an archive, which proves nothing, so `prepare_waiting` checks each one
again and makes its pages before anything of it is served. A preparation that ran out of time goes on from its last page."""
from __future__ import annotations

import datetime as dt
import io
import logging
import re
import shutil
import sqlite3
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image

from ...audit import audit
from ...db import now_iso
from .. import safe_paths
from ..docread import pdftext
from ..tickets import cost_files, image_intake
from . import settings_doc as sd
from .gate_document_store import FOLDER, folder_of

log = logging.getLogger("smplwise.tenants.documents")
UTC = dt.timezone.utc

PAGE_PX = 1800
PAGES_HARD_MAX = 100
PAGE_BYTES_MAX = 4 * 1024 * 1024  # as the tool draws it
PAGE_LIGHT = 400_000  # as it is stored: four seconds at 1 Mbit/s
LIGHTER = ((1800, 75), (1800, 60), (1500, 60), (1200, 50), (1200, 35))  # (longer side, JPEG quality), until the page is light
PAGES_BYTES_MAX = 120 * 1024 * 1024  # the page pictures of one file together
RENDER_S = 60
PAGES_AT_ONCE = 10  # drawn before they are made light: what lies on the disk meanwhile is at most this many of PAGE_BYTES_MAX
STORAGE_MAX = 5 * 1024 ** 3  # the originals and their page pictures together
FREE_MIN = 1024 ** 3  # what stays free on the disk for the rest of the system: below it no file is taken and no page is made
TRIES_MAX = 5  # rounds after a restore in which a file's pages may fail for a passing reason
PENDING_MAX = 10  # files one person uploaded and did not publish; the oldest goes
PENDING_HOURS = 24
NAME_MAX = 80
SLOT_WAIT_S = 4.0  # an upload waits this long for the one before it
_SLOT = threading.BoundedSemaphore(1)
_WORKER = threading.Lock()


class Refused(Exception):
    def __init__(self, status: int, code: str, *, passing: bool = False, **details: Any) -> None:
        """`passing`: the server was too busy, not the file at fault - the same file may well pass later."""
        super().__init__(code)
        self.status, self.code, self.passing, self.details = status, code, passing, details


class Cancelled(Exception):
    """Whoever uploaded the file is gone."""


@dataclass(frozen=True)
class Taken:
    kind: str
    path: str  # relative to the data directory
    bytes: int
    sha256: str
    pages: int
    pages_bytes: int


def clean_name(raw: Any, kind: str) -> str:
    """The name to show and to download by: no folder, no control or direction characters, the extension of what the file is."""
    name = str(raw or "").replace("\\", "/").rsplit("/", 1)[-1]
    name = "".join(ch for ch in name if ch.isprintable() and ch not in '"<>:|?*')
    stem = re.sub(r"\.{2,}", ".", name).rpartition(".")[0] or name
    ext = ".pdf" if kind == "pdf" else ".jpg"
    return (stem.strip(" .")[:NAME_MAX - len(ext)].strip(" .") or "document") + ext


# ---------------------------------------------------------------- one file

def _run(tool: str, args: list[str], folder: Path, file_size: int = 0, cancel: threading.Event | None = None, left_s: float = RENDER_S) -> pdftext.ChildResult:
    path = shutil.which(tool)
    if path is None:
        raise Refused(503, "renderer_unavailable")
    r = pdftext.run_limited([path, *args], cwd=folder, limits=pdftext.Limits(timeout_s=left_s, cpu_s=RENDER_S, file_size=file_size),
                            cancel=cancel)
    if r.status == "cancelled":
        raise Cancelled()
    if r.status == "unavailable":
        raise Refused(503, "renderer_unavailable")
    if r.status == "timeout" or r.rc < 0:  # out of time, or killed (memory)
        raise Refused(422, "render_failed", passing=True)
    return r


def free_bytes(folder: Path) -> int:
    return shutil.disk_usage(folder).free


def _lighten(page: Path) -> None:
    """Write a heavy page again, smaller, until it is light. The picture is one this server drew."""
    if page.stat().st_size <= PAGE_LIGHT:
        return
    with Image.open(page) as im:
        im.load()
        whole = im.convert("RGB")
    for side, quality in LIGHTER:
        whole.thumbnail((side, side))
        out = io.BytesIO()
        whole.save(out, "JPEG", quality=quality, optimize=True)
        if out.tell() <= PAGE_LIGHT:
            break
    page.write_bytes(out.getvalue())


def _keep(folder: Path, cancel: threading.Event | None, *, whole: bool) -> None:
    """`raw-*` as the tool numbered them -> `p-001.jpg`..., light. Not `whole`: the last one was cut in the middle."""
    made = sorted((int(p.stem.rsplit("-", 1)[1]), p) for p in folder.glob("raw-*.jpg"))
    if not whole and made:
        made.pop()[1].unlink()
    for n, p in made:
        if cancel is not None and cancel.is_set():
            raise Cancelled()
        _lighten(p)
        p.replace(folder / f"p-{n:03d}.jpg")


def _pdf_pages(source: Path, max_pages: int, cancel: threading.Event | None = None) -> int:
    """Draw the pages that are not there yet; how many the file has."""
    folder = source.parent
    r = _run("pdfinfo", [str(source)], folder, cancel=cancel)
    found = re.search(rb"^Pages:\s+(\d+)", r.out, re.M)
    if r.status != "ok" or r.rc != 0 or not found or int(found[1]) < 1:
        raise Refused(422, "pdf_invalid")
    pages = int(found[1])
    if pages > max_pages:
        raise Refused(422, "too_many_pages", max=max_pages)
    first = 1
    while (folder / f"p-{first:03d}.jpg").is_file():
        first += 1
    left = float(RENDER_S)  # for all the pages together
    while first <= pages:
        last, began = min(first + PAGES_AT_ONCE - 1, pages), time.monotonic()
        try:
            if left <= 0:
                raise Refused(422, "render_failed", passing=True)
            r = _run("pdftoppm", ["-jpeg", "-scale-to", str(PAGE_PX), "-f", str(first), "-l", str(last), str(source), "raw"], folder, PAGE_BYTES_MAX, cancel, left)
        except Refused as exc:
            if exc.passing:
                _keep(folder, cancel, whole=False)
            raise
        if r.status != "ok" or r.rc != 0:
            raise Refused(422, "render_failed")
        left -= time.monotonic() - began
        _keep(folder, cancel, whole=True)
        if _drawn(folder) > PAGES_BYTES_MAX:
            raise Refused(422, "pages_too_large")
        first = last + 1
    if len(list(folder.glob("p-*.jpg"))) != pages:
        raise Refused(422, "render_failed")
    return pages


def _drawn(folder: Path) -> int:
    return sum(p.stat().st_size for p in folder.glob("p-*.jpg"))


def _make(folder: Path, data: bytes, max_pages: int, cancel: threading.Event | None = None) -> tuple[str, bytes, str, int]:
    """Judge `data` and write `source.*` and the pages into `folder` (which exists): (kind, the stored original, its sha256, pages)."""
    if free_bytes(folder) < FREE_MIN:
        raise Refused(409, "document_storage_full", passing=True)
    try:
        if image_intake.sniff(bytes(data[:32])) == "pdf":
            sha = cost_files.check_pdf(data).sha256
            source = folder / "source.pdf"
            source.write_bytes(data)
            return "pdf", data, sha, _pdf_pages(source, max_pages, cancel)
        img = image_intake.reencode(data)
    except image_intake.IntakeError as exc:
        code = "unsupported_format" if exc.status == 415 else exc.code
        raise Refused(exc.status, "image_invalid" if code == "too_many_pixels" else code) from None
    (folder / "source.jpg").write_bytes(img.data)
    with Image.open(io.BytesIO(img.data)) as im:  # the picture Pillow itself just wrote
        im.thumbnail((PAGE_PX, PAGE_PX))
        im.save(folder / "p-001.jpg", "JPEG", quality=85)
    _lighten(folder / "p-001.jpg")
    return "image", img.data, img.sha256, 1


def _turn(cancel: threading.Event | None) -> None:
    """Wait a moment for the place of the one file that is checked at a time."""
    until = time.monotonic() + SLOT_WAIT_S
    while not _SLOT.acquire(timeout=0.1):
        if cancel is not None and cancel.is_set():
            raise Cancelled()
        if time.monotonic() >= until:
            raise Refused(429, "busy")


def take(data_dir: Path, file_id: str, data: bytes, *, max_bytes: int, max_pages: int, cancel: threading.Event | None = None) -> Taken:
    """Check one upload and store it with its pages. Raises Refused, or Cancelled once `cancel` is set, and leaves nothing behind. Blocking:
    never inside a write transaction."""
    if len(data) > max_bytes:
        raise Refused(413, "too_large", max_bytes=max_bytes)
    folder = folder_of(data_dir, file_id)
    if folder is None:
        raise ValueError("file id")
    _turn(cancel)
    try:
        folder.mkdir(parents=True)
        kind, stored, sha, pages = _make(folder, data, max_pages, cancel)
        if cancel is not None and cancel.is_set():
            raise Cancelled()
        drawn = _drawn(folder)
    except BaseException:
        drop(data_dir, file_id)
        raise
    finally:
        _SLOT.release()
    return Taken(kind, f"{FOLDER}/{file_id}/source.{'pdf' if kind == 'pdf' else 'jpg'}", len(stored), sha, pages, drawn)


def drop(data_dir: Path, file_id: Any) -> bool:
    """Remove a file's folder; False when something of it is still there."""
    folder = folder_of(data_dir, file_id)
    if folder is None or not folder.exists():
        return True
    shutil.rmtree(folder, ignore_errors=True)
    return not folder.exists()


def source_file(data_dir: Path, row: Any) -> Path | None:
    path = safe_paths.column_file(Path(data_dir), "tenant_document_files", "path", row)
    return path if path is not None and path.is_file() else None


# ---------------------------------------------------------------- the rows

def limits(conn: sqlite3.Connection) -> dict[str, int]:
    doc = sd.read(conn)
    return {"max_bytes": int(sd.effective(conn, "documents.max_mb", doc=doc)) * 1024 * 1024, "max_pages": int(sd.effective(conn, "documents.max_pages", doc=doc))}


def check_room(conn: sqlite3.Connection) -> None:
    if int(conn.execute("SELECT COALESCE(SUM(bytes + pages_bytes), 0) FROM tenant_document_files").fetchone()[0]) >= STORAGE_MAX:
        raise Refused(409, "document_storage_full")


_PENDING = "FROM tenant_document_files f WHERE NOT EXISTS (SELECT 1 FROM tenant_document_versions v WHERE v.file_id = f.id)"


def insert(conn: sqlite3.Connection, file_id: str, building_id: str, taken: Taken, name: Any, user_id: str) -> tuple[dict[str, Any], list[str]]:
    """The row of a stored upload, and the ids of this person's older unpublished files whose rows went (their folders after the commit)."""
    now = now_iso()
    conn.execute("INSERT INTO tenant_document_files(id, building_id, name, kind, path, bytes, sha256, pages, pages_bytes, uploaded_by, created_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (file_id, building_id, clean_name(name, taken.kind), taken.kind, taken.path, taken.bytes, taken.sha256, taken.pages, taken.pages_bytes,
                  user_id, now))
    old = [r[0] for r in conn.execute(f"SELECT f.id {_PENDING} AND f.uploaded_by = ? ORDER BY f.rowid DESC LIMIT -1 OFFSET ?", (user_id, PENDING_MAX)).fetchall()]
    conn.executemany("DELETE FROM tenant_document_files WHERE id = ?", [(i,) for i in old])
    return dict(conn.execute("SELECT * FROM tenant_document_files WHERE id = ?", (file_id,)).fetchone()), old


def pending(conn: sqlite3.Connection, file_id: str, building_id: str, user_id: str) -> dict[str, Any] | None:
    """A file this person uploaded for this building and nobody published yet."""
    row = conn.execute(f"SELECT f.* {_PENDING} AND f.id = ? AND f.building_id = ? AND f.uploaded_by = ? AND f.state = 'ready' AND f.created_at > ?",
                       (file_id, building_id, user_id, _iso(dt.datetime.now(UTC) - dt.timedelta(hours=PENDING_HOURS)))).fetchone()
    return dict(row) if row else None


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def days_after(at: str, days: float) -> str:
    return _iso(dt.datetime.fromisoformat(at.replace("Z", "+00:00")) + dt.timedelta(days=days))


def expires_at(created_at: str) -> str:
    return days_after(created_at, PENDING_HOURS / 24)


# ---------------------------------------------------------------- the clock (services/tenants/retention.py) and the restore

def clean(conn: sqlite3.Connection, data_dir: Path, now: dt.datetime) -> tuple[int, int]:
    """(documents, files) that went: documents and earlier versions deleted more than `documents.deleted_days` ago, files nobody published
    within a day, and folders no row names. What could not be removed from the disk keeps its row for the next pass."""
    days = int(sd.effective(conn, "documents.deleted_days"))
    gone = files = 0
    for (did,) in conn.execute("SELECT id FROM tenant_documents WHERE state = 'deleted' AND deleted_at < ?", (_iso(now - dt.timedelta(days=days)),)).fetchall():
        ids = [r[0] for r in conn.execute("SELECT file_id FROM tenant_document_versions WHERE document_id = ?", (did,)).fetchall()]
        if not all([drop(data_dir, i) for i in ids]):
            log.warning("tenants documents: a deleted document's file could not be removed; the next pass tries again")
            continue
        conn.executemany("DELETE FROM tenant_document_files WHERE id = ?", [(i,) for i in ids])
        for table in ("tenant_document_reads", "tenant_document_versions"):
            conn.execute(f"DELETE FROM {table} WHERE document_id = ?", (did,))
        conn.execute("DELETE FROM tenant_documents WHERE id = ?", (did,))
        audit(conn, actor=None, action="tenants.document.purged", decision="allowed", resource_type="tenant_document", resource_id=did,
              details={"files": len(ids)})
        gone, files = gone + 1, files + len(ids)
    for v in conn.execute("SELECT v.id, v.document_id, v.n, v.file_id FROM tenant_document_versions v JOIN tenant_documents d ON d.id = v.document_id "
                          "WHERE v.deleted_at < ? AND v.n != d.version", (_iso(now - dt.timedelta(days=days)),)).fetchall():
        if drop(data_dir, v["file_id"]):
            conn.execute("DELETE FROM tenant_document_files WHERE id = ?", (v["file_id"],))
            conn.execute("DELETE FROM tenant_document_versions WHERE id = ?", (v["id"],))
            audit(conn, actor=None, action="tenants.document.version_purged", decision="allowed", resource_type="tenant_document", resource_id=v["document_id"],
                  details={"version": int(v["n"])})
            files += 1
    for (fid,) in conn.execute(f"SELECT f.id {_PENDING} AND f.created_at < ?", (_iso(now - dt.timedelta(hours=PENDING_HOURS)),)).fetchall():
        if drop(data_dir, fid):
            conn.execute("DELETE FROM tenant_document_files WHERE id = ?", (fid,))
            files += 1
    root = Path(data_dir) / FOLDER
    known = {r[0] for r in conn.execute("SELECT id FROM tenant_document_files").fetchall()}
    for folder in (root.iterdir() if root.is_dir() else ()):  # an upload cut off before its row, or the files before a restore
        if folder.name not in known and folder.stat().st_mtime < (now - dt.timedelta(hours=PENDING_HOURS)).timestamp():
            drop(data_dir, folder.name)
    return gone, files


def after_restore(conn: sqlite3.Connection) -> None:
    conn.execute("UPDATE tenant_document_files SET state = 'waiting', tries = 0")


def prepare_waiting(db: Any, data_dir: Path) -> int:
    """Check every waiting original again and make its pages; how many are ready now. A passing failure leaves the file waiting for the next
    round, `TRIES_MAX` times without a new page; a file that is refused, missing or of another kind is `failed` at once. One file never holds the others."""
    with db.connection(mode="read", label="tenants.documents.prepare") as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM tenant_document_files WHERE state = 'waiting' ORDER BY tries, rowid").fetchall()]
    ready = 0
    for r in rows:
        had = _count(data_dir, r["id"])
        try:
            pages, drawn = _again(data_dir, r)
            state, tries = "ready", 0
        except Refused as exc:
            if exc.code in ("renderer_unavailable", "document_storage_full", "pages_left_over"):
                continue  # the server's, not the file's: not a try
            on = exc.passing and _count(data_dir, r["id"]) > (had if r["tries"] else 0)  # it got further: a long document is not a failing one
            pages, drawn, tries = int(r["pages"]), 0, 1 if on else int(r["tries"]) + 1
            state = "waiting" if exc.passing and tries < TRIES_MAX else "failed"
        except Exception:  # noqa: BLE001 - this file's; the others go on
            log.warning("tenants documents: preparing a restored file failed", exc_info=True)
            pages, drawn, tries = int(r["pages"]), 0, int(r["tries"]) + 1
            state = "waiting" if tries < TRIES_MAX else "failed"
        with db.connection(label="tenants.documents.prepare") as conn:
            conn.execute("UPDATE tenant_document_files SET state = ?, pages = ?, pages_bytes = ?, tries = ? WHERE id = ? AND state = 'waiting'",
                         (state, pages, drawn, tries, r["id"]))
        ready += state == "ready"
        if state == "failed":
            log.warning("tenants documents: a restored file is missing or was refused; it is not shown")
    return ready


def _count(data_dir: Path, file_id: str) -> int:
    folder = folder_of(data_dir, file_id)
    return len(list(folder.glob("p-*.jpg"))) if folder is not None and folder.is_dir() else 0


def _again(data_dir: Path, r: dict[str, Any]) -> tuple[int, int]:
    """(pages, their bytes) of a stored original, judged like an upload. The first try trusts no picture that lies there (the archive may have
    brought it); a later one keeps those the tries before it made. The pictures go before anything else may fail, and one that cannot be removed
    is not a try: so whatever lies there at a later try was made here."""
    folder = folder_of(data_dir, r["id"])
    if folder is None:
        raise Refused(422, "pdf_invalid")
    try:
        for pattern in ("raw-*.jpg",) if r["tries"] else ("p-*.jpg", "raw-*.jpg"):
            for old in folder.glob(pattern):
                old.unlink(missing_ok=True)
    except OSError:
        log.warning("tenants documents: a page picture from before the restore could not be removed; the next round tries again", exc_info=True)
        raise Refused(503, "pages_left_over", passing=True) from None
    source = source_file(data_dir, r)
    if source is None or source.parent != folder or source.stat().st_size > cost_files.PDF_MAX_BYTES:
        raise Refused(422, "pdf_invalid")
    with _SLOT:
        kind, _data, _sha, pages = _make(source.parent, source.read_bytes(), PAGES_HARD_MAX)
    if kind != r["kind"]:
        raise Refused(422, "pdf_invalid")
    return pages, _drawn(source.parent)


def janitor(db: Any, data_dir: Path) -> None:
    """main.janitor_tick: after a restore, make the pages in a thread of its own (the other janitors do not wait for it)."""
    with db.connection(mode="read", label="tenants.documents.prepare") as conn:
        if conn.execute("SELECT 1 FROM tenant_document_files WHERE state = 'waiting' LIMIT 1").fetchone() is None:
            return
    if not _WORKER.acquire(blocking=False):
        return

    def work() -> None:
        try:
            prepare_waiting(db, data_dir)
        except Exception:  # noqa: BLE001 - the next tick tries again
            log.warning("tenants documents: preparing restored files failed", exc_info=True)
        finally:
            _WORKER.release()

    try:
        threading.Thread(target=work, name="tenants-documents", daemon=True).start()
    except RuntimeError:
        _WORKER.release()
