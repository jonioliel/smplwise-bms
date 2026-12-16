"""EVIDENCE-LINK-2680: the package a temporary evidence link hands over - ONE ZIP on disk, written once when the link is made.

* The format is the evidence bundle's (`smplwise-evidence-bundle/1`, services/bundle.py): a SHA-256 per file in `manifest.json`, the hash of
  the manifest, and the installation's Ed25519 signature. The existing "verify a bundle" and "import" of any installation accept it.
* It is written for an OUTSIDER: no camera id, event id, item id, job id, account name or internal note author is in it. An item is called by
  its number in the package.
* Media is stored, not compressed, so a single file is a slice (offset, length) of the ZIP. The public page reads slices by the numbers kept in
  `evidence_link_files`; a name never becomes a path.
* After writing, the whole file is read once more through the same slices and every hash is compared, so what the link serves is exactly
  what was signed. A source whose bytes no longer match the hash recorded when it was preserved stops the build (`evidence_source_changed`).

Nothing here talks to a recorder, and nothing is sent anywhere."""
from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
import os
import re
import shutil
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable
from zoneinfo import ZoneInfo

from .. import __version__
from ..config import Settings
from . import signing
from .bundle import INTEGRITY_NOTE, SCHEMA

CHUNK = 1024 * 1024
FOLDER = "evidence_links"  # <data>/evidence_links/<link id>/package.zip
PACKAGE = "package.zip"
PARTIAL = "package.part"
ID_RE = re.compile(r"[0-9a-f]{32}")
MEDIA = {".mp4": "video/mp4", ".jpg": "image/jpeg", ".zip": "application/zip", ".txt": "text/plain"}
FIXED_MODE = 0o100644 << 16


class PackageError(ValueError):
    """A refused build; `code` is stable, `position` the 1-based number of the source it is about."""

    def __init__(self, code: str, position: int | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.position = position


@dataclass(frozen=True)
class Source:
    """One chosen item, already checked by the caller: `path` is inside the data directory, `recorded_sha256` was kept when it was preserved."""
    kind: str  # clip | snapshot | note
    camera_name: str | None
    from_at: str | None
    to_at: str | None
    path: Path | None = None
    recorded_sha256: str | None = None
    event_type: str | None = None
    event_at: str | None = None
    text: str | None = None  # a note's text


@dataclass(frozen=True)
class PackageFile:
    position: int
    kind: str  # package | clip | snapshot | notes
    name: str
    media_type: str
    camera_name: str | None
    from_at: str | None
    to_at: str | None
    offset: int
    size: int
    sha256: str


@dataclass(frozen=True)
class Package:
    files: list[PackageFile] = field(default_factory=list)  # position 0 is the package itself
    sha256: str = ""
    size: int = 0
    kid: str = ""


def link_dir(data_dir: Path, link_id: str) -> Path:
    if not ID_RE.fullmatch(link_id):
        raise ValueError("link id")
    return Path(data_dir) / FOLDER / link_id


def package_path(data_dir: Path, link_id: str) -> Path:
    return link_dir(data_dir, link_id) / PACKAGE


def remove(data_dir: Path, link_id: str) -> bool:
    """Delete the link's folder; False when something is still there (a reader holds the file: the housekeeping tries again)."""
    d = link_dir(data_dir, link_id)
    shutil.rmtree(d, ignore_errors=True)
    return not d.exists()


def _local(value: str | None, zone: ZoneInfo, fmt: str) -> str:
    if not value:
        return ""
    try:
        at = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return ""
    return (at if at.tzinfo else at.replace(tzinfo=dt.timezone.utc)).astimezone(zone).strftime(fmt)


def _entry(name: str, size: int, stored: bool, when: dt.datetime) -> zipfile.ZipInfo:
    info = zipfile.ZipInfo(name, date_time=when.timetuple()[:6])
    info.compress_type = zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED
    info.external_attr = FIXED_MODE
    info.create_system = 3
    info.file_size = size  # known in advance: the writer then refuses to exceed the ZIP64 limit silently
    return info


def _cover(title: str, message: str, organization: str, rows: list[dict[str, Any]], now: dt.datetime, zone: ZoneInfo, kid: str) -> str:
    """The covering sheet, Hebrew and English on one page. Every value is escaped; no script, nothing is loaded from anywhere."""
    e = html.escape
    kinds = {"clip": ("קטע וידאו", "Video clip"), "snapshot": ("תמונה", "Picture"), "notes": ("הערות", "Notes")}
    body = "".join(
        f"<tr><td>{r['n']}</td><td>{e(kinds[r['kind']][0])}<br><span lang='en' dir='ltr'>{e(kinds[r['kind']][1])}</span></td><td dir='auto'>{e(r['camera'] or '')}</td>"
        f"<td dir='ltr'>{e(_local(r['from_at'], zone, '%d/%m/%Y %H:%M:%S'))}{(' – ' + e(_local(r['to_at'], zone, '%H:%M:%S'))) if r['to_at'] else ''}</td>"
        f"<td dir='ltr'>{e(r['path'])}</td><td dir='ltr' class='mono'>{e(r['sha256'])}</td></tr>" for r in rows)
    made = now.astimezone(zone).strftime("%d/%m/%Y %H:%M")
    return f"""<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>{e(title)}</title>
<style>body{{font-family:Arial,Helvetica,sans-serif;margin:24px;color:#111;max-width:1100px}}table{{border-collapse:collapse;width:100%;font-size:13px}}td,th{{border:1px solid #cbd5e1;padding:6px 8px;vertical-align:top;text-align:start}}th{{background:#f1f5f9}}.mono{{font-family:monospace;font-size:11px;word-break:break-all}}.q{{color:#475569;font-size:13px}}</style></head>
<body><h1 dir="auto">{e(title)}</h1>
<p dir="auto"><b>{e(organization)}</b></p>
{('<p dir="auto" style="white-space:pre-wrap">' + e(message) + '</p>') if message else ''}
<p class="q">הוכן / <span lang="en" dir="ltr">Prepared</span>: <span dir="ltr">{e(made)} ({e(str(zone))})</span></p>
<table><thead><tr><th>#</th><th>סוג / Kind</th><th>מצלמה / Camera</th><th>זמן / Time</th><th>קובץ / File</th><th>SHA-256</th></tr></thead><tbody>{body}</tbody></table>
<h2>שלמות הקבצים</h2>
<p>לכל קובץ רשום ערך SHA-256. הערכים חתומים במפתח של המערכת שהכינה את החבילה (<span dir="ltr">{e(kid)}</span>, קובץ {e(signing.SIG_NAME)}). ערך זהה מוכיח שהקובץ לא השתנה מאז שהחבילה הוכנה. הוא אינו מוכיח מה קרה מול המצלמה.</p>
<div lang="en" dir="ltr"><h2>File integrity</h2>
<p>Every file has a registered SHA-256 value. The values are signed with the key of the system that prepared this package ({e(kid)}, file {e(signing.SIG_NAME)}). An equal value proves that the file has not changed since the package was prepared. It does not prove what happened in front of the camera.</p></div>
</body></html>"""


def build(settings: Settings, link_id: str, sources: list[Source], *, title: str, message: str, organization: str, zone_name: str,
          installation: str | None, max_bytes: int, now: dt.datetime, on_write: Callable[[int], None] | None = None) -> Package:
    """Write the package of `link_id`. Blocking (disk and hashing): call it with the database lock released. On any failure the folder is gone.
    Raises PackageError: evidence_empty, evidence_source_missing, evidence_source_changed, evidence_too_large, evidence_build_failed."""
    if not sources:
        raise PackageError("evidence_empty")
    d = link_dir(settings.data_dir, link_id)
    d.mkdir(parents=True, exist_ok=False)
    try:
        return _build(settings, d, sources, title=title, message=message, organization=organization, zone_name=zone_name, installation=installation,
                      max_bytes=max_bytes, now=now, on_write=on_write)
    except OSError as exc:
        remove(settings.data_dir, link_id)
        raise PackageError("evidence_build_failed") from exc
    except BaseException:
        remove(settings.data_dir, link_id)
        raise


def _build(settings: Settings, d: Path, sources: list[Source], *, title: str, message: str, organization: str, zone_name: str,
           installation: str | None, max_bytes: int, now: dt.datetime, on_write: Callable[[int], None] | None) -> Package:
    try:
        zone = ZoneInfo(zone_name)
    except Exception:  # noqa: BLE001 - an unknown zone name: the sheet then speaks UTC, and says so
        zone = ZoneInfo("UTC")
    when = now.astimezone(zone)
    part = d / PARTIAL
    written: list[dict[str, Any]] = []  # the media and the notes, in order
    listed: list[dict[str, Any]] = []  # the manifest's `files`
    items: list[dict[str, Any]] = []
    total = 0
    with zipfile.ZipFile(part, "w", zipfile.ZIP_STORED) as z:

        def small(name: str, data: bytes, *, stored: bool = False, in_manifest: bool = True) -> dict[str, Any]:
            z.writestr(_entry(name, len(data), stored, when), data)
            f = {"path": name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
            if in_manifest:
                listed.append(f)
            return f

        n = 0
        for s in sources:
            if s.kind == "note":
                continue
            n += 1
            if s.path is None or not s.path.is_file():
                raise PackageError("evidence_source_missing", n)
            size = s.path.stat().st_size
            if size <= 0:
                raise PackageError("evidence_source_missing", n)
            if total + size > max_bytes:
                raise PackageError("evidence_too_large", n)
            ext = s.path.suffix.lower()
            ext = ext if ext in MEDIA else ".bin"
            stamp = _local(s.from_at, zone, "%Y%m%d-%H%M%S")
            kind = "snapshot" if s.kind == "snapshot" else "clip"
            base = f"{n:02d}-{'picture' if kind == 'snapshot' else 'clip'}{('-' + stamp) if stamp else ''}{ext}"
            name = f"{'snapshots' if kind == 'snapshot' else 'clips'}/{base}"
            h = hashlib.sha256()
            copied = 0
            with open(s.path, "rb") as src, z.open(_entry(name, size, True, when), "w") as out:
                while True:
                    chunk = src.read(CHUNK)
                    if not chunk:
                        break
                    copied += len(chunk)
                    if total + copied > max_bytes:
                        raise PackageError("evidence_too_large", n)
                    h.update(chunk)
                    out.write(chunk)
                    if on_write is not None:
                        on_write(len(chunk))
            total += copied
            digest = h.hexdigest()
            if s.recorded_sha256 and s.recorded_sha256 != digest:
                raise PackageError("evidence_source_changed", n)
            f = {"path": name, "bytes": copied, "sha256": digest}
            listed.append(f)
            written.append({"kind": kind, "name": base, "path": name, "media": MEDIA.get(ext, "application/octet-stream"), "camera": s.camera_name,
                            "from_at": s.from_at, "to_at": s.to_at, "sha256": digest, "size": copied, "n": n})
            items.append({"item_id": str(n), "kind": "snapshot" if kind == "snapshot" else "clip", "camera_name": s.camera_name,
                          "event": {"type": s.event_type, "occurred_at": s.event_at} if s.event_type else None, "from_at": s.from_at, "to_at": s.to_at,
                          "note": "", "preservation": "preserved", "file": f, "source": {"kind": "evidence-link"}})
        notes = [s for s in sources if s.kind == "note" and s.text]
        if notes:
            lines = [f"{_local(s.from_at, zone, '%d/%m/%Y %H:%M')}\n{s.text}\n" for s in notes]
            data = ("﻿" + "\n".join(lines)).encode("utf-8")  # the mark: a plain text viewer on Windows then shows Hebrew
            if total + len(data) > max_bytes:
                raise PackageError("evidence_too_large")
            f = small("notes.txt", data, stored=True)
            written.append({"kind": "notes", "name": "notes.txt", "path": "notes.txt", "media": "text/plain", "camera": None, "from_at": None, "to_at": None,
                            "sha256": f["sha256"], "size": f["bytes"], "n": n + 1})
            items += [{"item_id": str(n + i), "kind": "note", "camera_name": None, "event": None, "from_at": s.from_at, "to_at": None, "note": s.text,
                       "preservation": "none", "file": None, "source": None} for i, s in enumerate(notes, 1)]
        if not written:
            raise PackageError("evidence_empty")
        kid, _priv = signing.ensure_active(settings)
        small("cover.html", _cover(title, message, organization, written, now, zone, kid).encode("utf-8"))
        small("SHA256SUMS.txt", "".join(f"{w['sha256']}  {w['path']}\n" for w in written).encode("utf-8"))
        manifest = {
            "schema": SCHEMA, "generated_at": now.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "generated_by": None,
            "generated_by_display": organization or None, "app_version": __version__, "timezone": str(zone),
            "installation": {"id": installation, "app_version": __version__}, "case": {"title": title, "description": message, "tags": []},
            "items": items, "skipped": [], "files": listed, "integrity": INTEGRITY_NOTE, "signature": signing.SIG_NAME,
        }
        mbytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8")
        small("manifest.json", mbytes, in_manifest=False)
        small("MANIFEST.sha256", (hashlib.sha256(mbytes).hexdigest() + "  manifest.json\n").encode("ascii"), in_manifest=False)
        sig = signing.sign_manifest(settings, mbytes)
        small(signing.SIG_NAME, json.dumps(sig, ensure_ascii=False, indent=2).encode("utf-8"), in_manifest=False)
    with open(part, "rb+") as fh:
        os.fsync(fh.fileno())
    files, whole = _slices(part, written)
    size = part.stat().st_size
    name = f"evidence-{when.strftime('%Y%m%d-%H%M')}.zip"
    files.insert(0, PackageFile(0, "package", name, "application/zip", None, None, None, 0, size, whole))
    os.replace(part, d / PACKAGE)
    return Package(files=files, sha256=whole, size=size, kid=sig["kid"])


def _slices(path: Path, written: list[dict[str, Any]]) -> tuple[list[PackageFile], str]:
    """Where each stored file sits inside the ZIP, read back from the file itself, and one pass over the whole file that hashes it and every
    slice. A slice that does not hash to the registered value stops the build."""
    with zipfile.ZipFile(path) as z:
        info = {i.filename: i for i in z.infolist()}
    out: list[PackageFile] = []
    with open(path, "rb") as fh:
        for pos, w in enumerate(written, 1):
            i = info[w["path"]]
            fh.seek(i.header_offset)
            head = fh.read(30)
            if head[:4] != b"PK\x03\x04" or i.compress_type != zipfile.ZIP_STORED or i.file_size != w["size"] or i.compress_size != w["size"]:
                raise PackageError("evidence_build_failed", pos)
            start = i.header_offset + 30 + int.from_bytes(head[26:28], "little") + int.from_bytes(head[28:30], "little")
            out.append(PackageFile(pos, w["kind"], w["name"], w["media"], w["camera"], w["from_at"], w["to_at"], start, w["size"], w["sha256"]))
        fh.seek(0)
        whole, at = hashlib.sha256(), 0
        for f in out:  # the slices are in file order and never overlap
            while at < f.offset:
                chunk = fh.read(min(CHUNK, f.offset - at))
                if not chunk:
                    raise PackageError("evidence_build_failed", f.position)
                whole.update(chunk)
                at += len(chunk)
            h = hashlib.sha256()
            while at < f.offset + f.size:
                chunk = fh.read(min(CHUNK, f.offset + f.size - at))
                if not chunk:
                    raise PackageError("evidence_build_failed", f.position)
                whole.update(chunk)
                h.update(chunk)
                at += len(chunk)
            if h.hexdigest() != f.sha256:
                raise PackageError("evidence_build_failed", f.position)
        while chunk := fh.read(CHUNK):
            whole.update(chunk)
    return out, whole.hexdigest()


def read_slice(data_dir: Path, link_id: str, offset: int, length: int, total: int) -> bytes | None:
    """`length` bytes at `offset` of the link's package; None when the file is gone or is not the one that was registered (its size)."""
    p = package_path(data_dir, link_id)
    try:
        with open(p, "rb") as fh:
            if os.fstat(fh.fileno()).st_size != total:
                return None
            fh.seek(offset)
            data = fh.read(length)
    except OSError:
        return None
    return data if len(data) == length else None
