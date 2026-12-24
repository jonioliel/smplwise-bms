"""TENANT-DOCUMENTS-2820: the files of the residents' documents (docs/changes/TENANT-DOCUMENTS-2820.md, "Files").

An upload is judged by its bytes: a PDF passes the check of the tickets' invoice files (no active content, attachments or encryption), a JPEG
or PNG is encoded again. The pages of a PDF become JPEG pictures at once, by poppler, in a child process with a limit on time, memory and
output; residents are only ever given these pictures. A file lies in `<data>/tenants/documents/<file id>/`: `source.pdf|.jpg` and `p-001.jpg`...

After a restore every file waits (`waiting`): the originals came from an archive, which proves nothing, so `prepare_waiting` checks each one
again and makes its pages before anything of it is served."""
from __future__ import annotations

import datetime as dt
import io
import logging
import re
import shutil
import sqlite3
import threading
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
PAGE_BYTES_MAX = 4 * 1024 * 1024
RENDER_S = 60
STORAGE_MAX = 2 * 1024 ** 3  # the originals together
PENDING_MAX = 10  # files one person uploaded and did not publish; the oldest goes
PENDING_HOURS = 24
NAME_MAX = 80
_SLOT = threading.BoundedSemaphore(1)
_WORKER = threading.Lock()


class Refused(Exception):
    def __init__(self, status: int, code: str, **details: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.details = status, code, details


@dataclass(frozen=True)
class Taken:
    kind: str
    path: str  # relative to the data directory
    bytes: int
    sha256: str
    pages: int


def clean_name(raw: Any, kind: str) -> str:
    """The name to show and to download by: no folder, no control or direction characters, the extension of what the file is."""
    name = str(raw or "").replace("\\", "/").rsplit("/", 1)[-1]
    name = "".join(ch for ch in name if ch.isprintable() and ch not in '"<>:|?*')
    stem = re.sub(r"\.{2,}", ".", name).rpartition(".")[0] or name
    ext = ".pdf" if kind == "pdf" else ".jpg"
    return (stem.strip(" .")[:NAME_MAX - len(ext)].strip(" .") or "document") + ext


# ---------------------------------------------------------------- one file

def _run(tool: str, args: list[str], folder: Path, file_size: int = 0) -> pdftext.ChildResult:
    path = shutil.which(tool)
    if path is None:
        raise Refused(503, "renderer_unavailable")
    r = pdftext.run_limited([path, *args], cwd=folder, limits=pdftext.Limits(timeout_s=RENDER_S, cpu_s=RENDER_S, file_size=file_size))
    if r.status == "unavailable":
        raise Refused(503, "renderer_unavailable")
    return r


def _pdf_pages(source: Path, max_pages: int) -> int:
    r = _run("pdfinfo", [str(source)], source.parent)
    found = re.search(rb"^Pages:\s+(\d+)", r.out, re.M)
    if r.status != "ok" or r.rc != 0 or not found or int(found[1]) < 1:
        raise Refused(422, "pdf_invalid")
    pages = int(found[1])
    if pages > max_pages:
        raise Refused(422, "too_many_pages", max=max_pages)
    r = _run("pdftoppm", ["-jpeg", "-scale-to", str(PAGE_PX), "-f", "1", "-l", str(pages), str(source), "raw"], source.parent, PAGE_BYTES_MAX)
    made = sorted(source.parent.glob("raw-*.jpg"), key=lambda p: int(p.stem.rsplit("-", 1)[1]))
    if r.status != "ok" or r.rc != 0 or len(made) != pages:
        raise Refused(422, "render_failed")
    for n, p in enumerate(made, 1):
        p.replace(source.parent / f"p-{n:03d}.jpg")
    return pages


def _make(folder: Path, data: bytes, max_pages: int) -> tuple[str, bytes, str, int]:
    """Judge `data` and write `source.*` and the pages into `folder` (which exists): (kind, the stored original, its sha256, pages)."""
    try:
        if image_intake.sniff(bytes(data[:32])) == "pdf":
            sha = cost_files.check_pdf(data).sha256
            source = folder / "source.pdf"
            source.write_bytes(data)
            return "pdf", data, sha, _pdf_pages(source, max_pages)
        img = image_intake.reencode(data)
    except image_intake.IntakeError as exc:
        code = "unsupported_format" if exc.status == 415 else exc.code
        raise Refused(exc.status, "image_invalid" if code == "too_many_pixels" else code) from None
    (folder / "source.jpg").write_bytes(img.data)
    with Image.open(io.BytesIO(img.data)) as im:  # the picture Pillow itself just wrote
        im.thumbnail((PAGE_PX, PAGE_PX))
        im.save(folder / "p-001.jpg", "JPEG", quality=85)
    return "image", img.data, img.sha256, 1


def take(data_dir: Path, file_id: str, data: bytes, *, max_bytes: int, max_pages: int) -> Taken:
    """Check one upload and store it with its pages. Raises Refused and leaves nothing behind. Blocking: never inside a write transaction."""
    if len(data) > max_bytes:
        raise Refused(413, "too_large", max_bytes=max_bytes)
    folder = folder_of(data_dir, file_id)
    if folder is None:
        raise ValueError("file id")
    if not _SLOT.acquire(blocking=False):
        raise Refused(429, "busy")
    try:
        folder.mkdir(parents=True)
        kind, stored, sha, pages = _make(folder, data, max_pages)
    except BaseException:
        drop(data_dir, file_id)
        raise
    finally:
        _SLOT.release()
    return Taken(kind, f"{FOLDER}/{file_id}/source.{'pdf' if kind == 'pdf' else 'jpg'}", len(stored), sha, pages)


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
    if int(conn.execute("SELECT COALESCE(SUM(bytes), 0) FROM tenant_document_files").fetchone()[0]) >= STORAGE_MAX:
        raise Refused(409, "document_storage_full")


_PENDING = "FROM tenant_document_files f WHERE NOT EXISTS (SELECT 1 FROM tenant_document_versions v WHERE v.file_id = f.id)"


def insert(conn: sqlite3.Connection, file_id: str, building_id: str, taken: Taken, name: Any, user_id: str) -> tuple[dict[str, Any], list[str]]:
    """The row of a stored upload, and the ids of this person's older unpublished files whose rows went (their folders after the commit)."""
    now = now_iso()
    conn.execute("INSERT INTO tenant_document_files(id, building_id, name, kind, path, bytes, sha256, pages, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (file_id, building_id, clean_name(name, taken.kind), taken.kind, taken.path, taken.bytes, taken.sha256, taken.pages, user_id, now))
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


def expires_at(created_at: str) -> str:
    return _iso(dt.datetime.fromisoformat(created_at.replace("Z", "+00:00")) + dt.timedelta(hours=PENDING_HOURS))


# ---------------------------------------------------------------- the clock (services/tenants/retention.py) and the restore

def clean(conn: sqlite3.Connection, data_dir: Path, now: dt.datetime) -> tuple[int, int]:
    """(documents, files) that went: documents deleted more than `documents.deleted_days` ago, with everything of them, files nobody published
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
    conn.execute("UPDATE tenant_document_files SET state = 'waiting'")


def prepare_waiting(db: Any, data_dir: Path) -> int:
    """Check every waiting original again and make its pages; how many are ready now."""
    with db.connection(mode="read", label="tenants.documents.prepare") as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM tenant_document_files WHERE state = 'waiting' ORDER BY rowid").fetchall()]
    ready = 0
    for r in rows:
        source, pages, state = source_file(data_dir, r), int(r["pages"]), "failed"
        if source is not None and source.parent == folder_of(data_dir, r["id"]):
            for old in source.parent.glob("p-*.jpg"):
                old.unlink(missing_ok=True)
            with _SLOT:
                try:
                    if source.stat().st_size <= cost_files.PDF_MAX_BYTES:
                        kind, _data, _sha, pages = _make(source.parent, source.read_bytes(), PAGES_HARD_MAX)
                        state = "ready" if kind == r["kind"] else "failed"
                except Refused as exc:
                    if exc.code in ("busy", "renderer_unavailable"):
                        continue  # nothing is wrong with the file: the next round tries again
                except OSError:
                    continue
        with db.connection(label="tenants.documents.prepare") as conn:
            conn.execute("UPDATE tenant_document_files SET state = ?, pages = ? WHERE id = ? AND state = 'waiting'", (state, pages, r["id"]))
        ready += state == "ready"
        if state == "failed":
            log.warning("tenants documents: a restored file is missing or was refused; it is not shown")
    return ready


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
