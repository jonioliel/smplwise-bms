"""The signed monthly recording certificate (RECORDING-CERT-2650, docs/changes/RECORDING-CERT-2650.md): stage 2 of the recording proof
(idea 1 of the ideas page of 12.12, "תעודת הקלטה חודשית"; stage 1 = services/recording_proof.py, the nightly check).

WHAT IT IS
A document per site and month, issued from the nightly rows of `recording_proof_days` only (nothing is asked from a recorder here): per
camera the days of the month it was in service, the nights checked, the days that were fine (no gap AND the days-kept target met), the days
the target was met, every gap (start and end in the installation's IANA zone, its length), the oldest recording at the last check and a
percentage; per recorder and for the site the same totals. The model is stored whole (`recording_certificates.model_json`): the PDF, the
screen and a later verification read the same numbers, also after the nightly rows were pruned.

HONEST COUNTING (AGENTS: partial coverage is not empty coverage)
- A day is FINE only when that night was checked, found no gap and the recorder kept the target. A night that was not checked (the check did
  not run, the camera was not on the list) is "not checked"; a night the recorder answered in part or not at all is "unknown". Neither is
  ever counted as fine: the percentage is fine days / days in service, and the document prints both other counts.
- Days in service: from the first day of the month, or the day the camera was added (its `created_at`, or its first checked night if that
  is earlier) - a camera added on the 17th is judged on 17..31, the days before are "not in service" and in no total. A camera that is no
  longer in the system (removed, switched off, on a removed recorder) counts until its last checked night. A camera excluded from the
  check that has no night in the month is named in the document as excluded, not counted.
- A month still running (issued by hand) is an interim certificate up to yesterday and says so.

SIGNED (services/signing.py, the installation's Ed25519 key of the evidence bundles)
- The statement is one ASCII line: `SWRC1|id|month|first|last|complete|issued at|cameras|camera days|fine days|percent|gaps|gap seconds|
  not checked|unknown|below|model sha256` (STATEMENT_FIELDS). It is signed with `signing.sign_manifest`; the model's SHA-256 inside it ties
  every number of the document to the signature.
- The verification code printed on the document = 16 Crockford base-32 characters of SHA-256(signature) (`code_of`).
- The QR code printed on the document holds the statement, the key id and the signature (`qr_text`): it can be checked offline with the
  installation's public key (Settings > Storage > Evidence signing) and in the app (`verify`).
- A PDF handed out is stored under /data/recording_certificates and its SHA-256 recorded (`recording_certificate_files`), so an uploaded copy
  is checked byte for byte. What the signature proves: the numbers were issued by this installation's key and were not changed since. It says
  nothing about the recorder itself (the nightly check's own limits are printed in the document's "how it was checked").

AUTOMATIC (the scheduler of the housekeeping pass, services/janitors.py): on the 1st of a month, once the night of the month's last day was
checked for every camera (or AUTO_GRACE_H hours after the check hour, whichever comes first), the previous month's certificate is issued by
itself - only while the check and `cert_auto` are on and only when at least one night of that month was checked. One automatic certificate per
month (a unique index); a certificate issued again by hand keeps the earlier ones (history; KEEP_MONTHS).

E-MAIL: no transport here. The monthly report e-mail (pilot/MONTHLY-REPORT-EMAIL-2650) asks `attachment(db, settings, month, lang)` for the
month's newest certificate as (file name, PDF bytes) when it builds its message (a pull, no hook registry).

Names, numbers and dates only: never an address, a credential, a serial or a picture (a name that looks like an address is masked)."""
from __future__ import annotations

import base64
import datetime as dt
import hashlib
import json
import logging
import re
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any

from ..config import Settings
from ..db import Database, get_setting, new_id
from ..errors import ApiError
from ..test_reset import register_reset
from . import recording_proof as rp
from . import signing
from .janitors import Every
from .timeutil import UTC, iso_utc, parse_utc, zone

log = logging.getLogger("smplwise.recording_certificate")

SCHEMA = "smplwise-recording-certificate/1"
STATEMENT_TAG = "SWRC1"
STATEMENT_FIELDS = ("tag", "id", "month", "first_day", "last_day", "complete", "issued_at", "cameras", "camera_days", "ok_days", "ok_pct", "gaps",
                    "gap_s", "not_checked_days", "unknown_days", "below_days", "model_sha256")
CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
CODE_LEN = 16
LANGS = ("he", "en")
FILES_DIR = "recording_certificates"
KEEP_MONTHS = 60               # certificates older than five years are pruned (with their files)
LIST_MAX = 72
GAPS_PER_CAMERA = 40           # gaps listed per camera (the rest are counted: `gaps_more`)
AUTO_GRACE_H = 3               # the automatic certificate waits at most this long after the check hour of the 1st for the last night
AUTO_EVERY_S = 300.0           # the scheduler looks at most this often
MANUAL_MIN_S = 30.0            # a certificate issued by hand at most this often (per process)
SITE_NAMES_MAX = 3
# day marks of the strip, one per day of the period: O fine, G gap, B below the target, X gap and below, U unknown (checked, the recorder
# answered in part or not at all), N not checked, - not in service
MARKS = "OGBXUN-"

_PASS = Every(AUTO_EVERY_S)
_MANUAL: dict[str, float] = {"at": 0.0}
_ISSUE_LOCK = threading.Lock()
_RENDER_LOCK = threading.Lock()   # one PDF render at a time (the render child is a whole Python process)


class CertificateError(Exception):
    """A month that cannot be certified: `month_invalid`, `month_not_finished`, `no_data`."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _now() -> dt.datetime:
    return rp._now()  # noqa: SLF001 - the recording proof's clock (tests move it): the nightly rows and the certificate agree on "now"


def canonical(obj: Any) -> bytes:
    """The one serialisation of the stored model (sorted keys, compact, UTF-8): its SHA-256 is inside the signed statement."""
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


# ---------------------------------------------------------------- names, dates

_ADDRESS = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b")


def safe_name(name: str) -> str:
    """A camera / recorder / site name for a document that leaves the system: an IPv4 or MAC address typed into a name is masked."""
    return _ADDRESS.sub("•••", str(name or "")).strip()


def site_name(conn: sqlite3.Connection, th: dict[str, Any]) -> str:
    """The certificate's site: the recording proof setting, else the hand-over report's site name (SITE-HANDOVER-2640, when present), else
    the names of the map's sites (at most three)."""
    own = str(th.get(rp.SITE_NAME_KEY) or "").strip()
    if own:
        return safe_name(own)
    handover = (get_setting(conn, "handover.site_name") or "").strip()
    if handover:
        return safe_name(handover[: rp.SITE_NAME_MAX])
    try:
        names = [str(r[0]).strip() for r in conn.execute("SELECT name FROM sites WHERE deleted_at IS NULL ORDER BY sort_order, name LIMIT ?",
                                                         (SITE_NAMES_MAX + 1,)).fetchall() if str(r[0]).strip()]
    except sqlite3.Error:
        names = []
    text = " · ".join(names[:SITE_NAMES_MAX]) + (" …" if len(names) > SITE_NAMES_MAX else "")
    return safe_name(text)


def installer(conn: sqlite3.Connection) -> dict[str, str] | None:
    """The installer's name and contact line while the white-label profile is on (services/white_label.email_line), else None."""
    from . import white_label

    line = white_label.email_line(conn)
    return {"name": safe_name(line[0]), "contact": safe_name(line[1])} if line else None


def _offset(t: dt.datetime) -> str:
    off = t.utcoffset() or dt.timedelta(0)
    sign = "+" if off >= dt.timedelta(0) else "-"
    minutes = abs(int(off.total_seconds())) // 60
    return f"UTC{sign}{minutes // 60:02d}:{minutes % 60:02d}"


def local_text(iso: str, tz_name: str) -> str:
    """'03.11 02:00' in the zone (the Israeli short form, the same in both languages). An hour the autumn change repeats is ambiguous on the
    wall clock, so it carries its offset: '25.10 01:30 (UTC+02:00)'."""
    t = parse_utc(iso).astimezone(zone(tz_name))
    text = f"{t:%d.%m %H:%M}"
    if t.replace(fold=1 - t.fold).utcoffset() != t.utcoffset():
        text += f" ({_offset(t)})"
    return text


def _local_date(iso: str | None, tz_name: str) -> dt.date | None:
    if not iso:
        return None
    try:
        return parse_utc(iso).astimezone(zone(tz_name)).date()
    except (ValueError, OverflowError):
        return None


def _iso_or_none(d: dt.date | None) -> str | None:
    return d.isoformat() if d is not None else None


def _pct(part: int, whole: int) -> str:
    """A percentage with one decimal as text (inside the signed line: no float spelling question). Rounded DOWN, so 99.96 % of fine days is
    never printed as 100 %."""
    if whole <= 0:
        return "0.0"
    tenths = (part * 1000) // whole
    return f"{tenths // 10}.{tenths % 10}"


# ---------------------------------------------------------------- the model (pure reads of the stored nightly rows)

def _day_mark(row: dict[str, Any] | None) -> str:
    if row is None:
        return "N"
    gap, below = row["gap_state"] == "gap", row["retention_state"] == "below"
    if gap and below:
        return "X"
    if gap:
        return "G"
    if below:
        return "B"
    if row["gap_state"] == "ok" and row["retention_state"] == "ok":
        return "O"
    return "U"


def _gaps_of(rows: list[dict[str, Any]], tz_name: str) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for r in rows:
        if r["gap_state"] != "gap":
            continue
        whole = r["expect"] == "events" or not r["recorded_s"]
        for pair in r["gaps"]:
            if not (isinstance(pair, list) and len(pair) == 2):
                continue
            try:
                a, b = parse_utc(pair[0]), parse_utc(pair[1])
            except (ValueError, TypeError):
                continue
            out.append({"day": r["day"], "start": iso_utc(a), "end": iso_utc(b), "s": max(0, int(round((b - a).total_seconds()))), "whole_day": bool(whole),
                        "start_local": local_text(iso_utc(a), tz_name), "end_local": local_text(iso_utc(b), tz_name)})
    out.sort(key=lambda g: g["start"])
    return out


def _camera_rows(conn: sqlite3.Connection, first: dt.date, last: dt.date) -> dict[str, list[dict[str, Any]]]:
    by: dict[str, list[dict[str, Any]]] = {}
    for r in conn.execute("SELECT * FROM recording_proof_days WHERE day >= ? AND day <= ? ORDER BY camera_id, day", (first.isoformat(), last.isoformat())).fetchall():
        by.setdefault(str(r["camera_id"]), []).append(rp._row(r))  # noqa: SLF001 - the recording proof's own row reader
    return by


def month_bounds(month: str, now: dt.datetime, tz_name: str) -> tuple[dt.date, dt.date, bool]:
    """(first day, last finished day, complete) of the month, up to yesterday. CertificateError for a bad or future month."""
    try:
        first, nxt = rp.month_span(month)
    except rp.MonthError:
        raise CertificateError("month_invalid") from None
    yesterday = now.astimezone(zone(tz_name)).date() - dt.timedelta(days=1)
    month_last = nxt - dt.timedelta(days=1)
    last = min(month_last, yesterday)
    if last < first:
        raise CertificateError("month_not_finished")
    return first, last, last == month_last


def build_model(conn: sqlite3.Connection, month: str, now: dt.datetime | None = None, *, cert_id: str = "", trigger: str = "manual") -> dict[str, Any]:
    """The certificate of `month` from the stored nightly rows (see the module text for the counting rules). Read-only."""
    now = now or _now()
    tz_name = rp._site_zone(conn)  # noqa: SLF001
    first, last, complete = month_bounds(month, now, tz_name)
    th = rp.load(conn)
    period = (last - first).days + 1
    rows = _camera_rows(conn, first, last)
    known = {str(r["id"]): dict(r) for r in conn.execute("SELECT id, recorder_id, channel, alias, name_source, created_at FROM cameras").fetchall()}
    try:
        recorder_names = {str(r["id"]): safe_name(r["name"]) for r in conn.execute("SELECT id, name FROM recorders").fetchall()}
    except sqlite3.Error:
        recorder_names = {}
    active = {str(c["id"]): c for c in rp._cameras(conn)}  # noqa: SLF001 - enabled, on a recorder that is in use
    excluded = set(th[rp.EXCLUDED_KEY])
    ids = set(rows) | {cid for cid in active if cid not in excluded}
    excluded_names = sorted(safe_name(rp._name(active[c])) for c in excluded if c in active and c not in rows)  # noqa: SLF001
    cams: list[dict[str, Any]] = []
    for cid in ids:
        rws = rows.get(cid, [])
        info = known.get(cid) or active.get(cid)
        start = first
        created = _local_date((info or {}).get("created_at"), tz_name)
        if created is not None and created > first:
            start = created
        if rws and dt.date.fromisoformat(rws[0]["day"]) < start:
            start = dt.date.fromisoformat(rws[0]["day"])  # a checked night is evidence of service, whatever created_at says
        status = "active" if cid in active else "removed"
        end = last if status == "active" else (dt.date.fromisoformat(rws[-1]["day"]) if rws else first - dt.timedelta(days=1))
        if end < start:
            continue  # no day of the period in service (added today, or gone before the month)
        by_day = {r["day"]: r for r in rws}
        marks = []
        for i in range(period):
            d = first + dt.timedelta(days=i)
            marks.append("-" if d < start or d > end else _day_mark(by_day.get(d.isoformat())))
        strip = "".join(marks)
        in_service = sum(m != "-" for m in strip)
        gaps = _gaps_of(rws, tz_name)
        kept = [r["days_kept"] for r in rws if r["days_kept"] is not None]
        oldest = next((r for r in reversed(rws) if r["oldest_at"]), None)
        expects = {r["expect"] for r in rws if r["gap_state"] != "unknown"}
        ok = strip.count("O")
        name = safe_name(rp._name(info)) if info else cid  # noqa: SLF001
        rid = str((info or {}).get("recorder_id") or (rws[-1]["recorder_id"] if rws else ""))
        cams.append({
            "id": cid, "name": name or cid, "recorder_id": rid, "recorder": recorder_names.get(rid, ""), "status": status,
            "excluded_now": cid in excluded, "in_service_from": start.isoformat(), "in_service_to": end.isoformat(),
            "expect": "mixed" if len(expects) > 1 else (expects.pop() if expects else "unknown"),
            "days_in_service": in_service, "days_checked": sum(m in "OGBXU" for m in strip), "days_ok": ok,
            "days_no_gap": sum(1 for r in rws if r["gap_state"] == "ok"), "days_gap": sum(1 for r in rws if r["gap_state"] == "gap"),
            "days_target_met": sum(1 for r in rws if r["retention_state"] == "ok"), "days_below": sum(1 for r in rws if r["retention_state"] == "below"),
            "days_unknown": strip.count("U"), "days_not_checked": strip.count("N"),
            "recorded_s": int(sum(r["recorded_s"] or 0 for r in rws)), "gap_s": int(sum(g["s"] for g in gaps)), "gaps_count": len(gaps),
            "gaps_capped": any(len(r["gaps"]) >= rp.GAPS_KEEP for r in rws), "longest_gap_s": max((g["s"] for g in gaps), default=0),
            "gaps": gaps[:GAPS_PER_CAMERA], "gaps_more": max(0, len(gaps) - GAPS_PER_CAMERA),
            "target_days": int(rws[-1]["target_days"]) if rws else rp.target_of(th, cid),
            "days_kept_last": rws[-1]["days_kept"] if rws else None, "days_kept_min": min(kept) if kept else None,
            "oldest_at": oldest["oldest_at"] if oldest else None,
            "oldest_local": _iso_or_none(_local_date(oldest["oldest_at"], tz_name)) if oldest else None,
            "oldest_checked_day": oldest["day"] if oldest else None,
            "ok_pct": _pct(ok, in_service), "marks": strip,
        })
    cams.sort(key=lambda c: (c["recorder"], c["name"], c["id"]))
    recorders: dict[str, dict[str, Any]] = {}
    for c in cams:
        r = recorders.setdefault(c["recorder_id"], {"id": c["recorder_id"], "name": c["recorder"], "cameras": 0, "camera_days": 0, "ok_days": 0,
                                                    "gaps": 0, "gap_s": 0, "below_days": 0, "not_checked_days": 0, "unknown_days": 0})
        r["cameras"] += 1
        r["camera_days"] += c["days_in_service"]
        r["ok_days"] += c["days_ok"]
        r["gaps"] += c["gaps_count"]
        r["gap_s"] += c["gap_s"]
        r["below_days"] += c["days_below"]
        r["not_checked_days"] += c["days_not_checked"]
        r["unknown_days"] += c["days_unknown"]
    for r in recorders.values():
        r["ok_pct"] = _pct(r["ok_days"], r["camera_days"])
    camera_days = sum(c["days_in_service"] for c in cams)
    ok_days = sum(c["days_ok"] for c in cams)
    targets = sorted({c["target_days"] for c in cams}) or [th["required_days"]]
    totals = {
        "cameras": len(cams), "recorders": len(recorders), "camera_days": camera_days, "checked_days": sum(c["days_checked"] for c in cams),
        "ok_days": ok_days, "ok_pct": _pct(ok_days, camera_days), "gaps": sum(c["gaps_count"] for c in cams), "gap_s": sum(c["gap_s"] for c in cams),
        "gap_days": sum(c["days_gap"] for c in cams), "below_days": sum(c["days_below"] for c in cams),
        "target_met_days": sum(c["days_target_met"] for c in cams), "unknown_days": sum(c["days_unknown"] for c in cams),
        "not_checked_days": sum(c["days_not_checked"] for c in cams), "cameras_all_ok": sum(1 for c in cams if c["days_ok"] == c["days_in_service"]),
        "cameras_with_gaps": sum(1 for c in cams if c["gaps_count"]), "cameras_below": sum(1 for c in cams if c["days_below"]),
        "clean": bool(cams) and camera_days > 0 and ok_days == camera_days, "target_min": targets[0], "target_max": targets[-1],
    }
    return {
        "schema": SCHEMA, "id": cert_id, "trigger": trigger, "month": month, "zone": tz_name, "first_day": first.isoformat(), "last_day": last.isoformat(),
        "days": period, "complete": complete, "issued_at": iso_utc(now), "site": site_name(conn, th), "installer": installer(conn),
        "rules": {"required_days": th["required_days"], "gap_min": th["gap_min"], "check_hour": th["check_hour"], "slack_days": rp.RETENTION_SLACK_DAYS,
                  "enabled": th["enabled"]},
        "totals": totals, "recorders": sorted(recorders.values(), key=lambda r: (r["name"], r["id"])), "cameras": cams, "excluded": excluded_names,
    }


def has_data(conn: sqlite3.Connection, month: str) -> bool:
    """At least one night of `month` was checked (a stored row)."""
    first, nxt = rp.month_span(month)
    return conn.execute("SELECT 1 FROM recording_proof_days WHERE day >= ? AND day < ? LIMIT 1", (first.isoformat(), nxt.isoformat())).fetchone() is not None


# ---------------------------------------------------------------- the signed statement, the code, the QR text

def statement_of(model: dict[str, Any], model_sha: str) -> str:
    t = model["totals"]
    values = {"tag": STATEMENT_TAG, "id": model["id"], "month": model["month"], "first_day": model["first_day"], "last_day": model["last_day"],
              "complete": "1" if model["complete"] else "0", "issued_at": model["issued_at"], "cameras": t["cameras"], "camera_days": t["camera_days"],
              "ok_days": t["ok_days"], "ok_pct": t["ok_pct"], "gaps": t["gaps"], "gap_s": t["gap_s"], "not_checked_days": t["not_checked_days"],
              "unknown_days": t["unknown_days"], "below_days": t["below_days"], "model_sha256": model_sha}
    return "|".join(str(values[k]) for k in STATEMENT_FIELDS)


def parse_statement(text: str) -> dict[str, str] | None:
    parts = text.split("|")
    if len(parts) != len(STATEMENT_FIELDS) or parts[0] != STATEMENT_TAG:
        return None
    return dict(zip(STATEMENT_FIELDS, parts))


def code_of(signature_b64: str) -> str:
    """16 Crockford base-32 characters of SHA-256(signature): the code printed on the document."""
    digest = int.from_bytes(hashlib.sha256(base64.b64decode(signature_b64)).digest()[:10], "big")
    return "".join(CROCKFORD[(digest >> (5 * (CODE_LEN - 1 - i))) & 31] for i in range(CODE_LEN))


def code_text(code: str) -> str:
    return "-".join(code[i:i + 4] for i in range(0, len(code), 4))


def normal_code(text: str) -> str | None:
    """A typed code as stored: case, spaces and dashes ignored, O read as 0 and I / L as 1 (Crockford). None when it cannot be one."""
    t = re.sub(r"[\s-]", "", str(text or "")).upper().translate(str.maketrans({"O": "0", "I": "1", "L": "1"}))
    return t if len(t) == CODE_LEN and all(ch in CROCKFORD for ch in t) else None


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def qr_text(statement: str, sig: dict[str, Any]) -> str:
    """What the QR code holds: the statement, the key id and the signature (base64url) - checkable offline with the public key."""
    return f"{statement}|{sig['kid']}|{_b64url(base64.b64decode(sig['signature']))}"


# ---------------------------------------------------------------- storage

def _files_dir(settings: Settings) -> Path:
    return Path(settings.data_dir) / FILES_DIR


# a certificate id (new_id(): 16 lowercase hex characters) names its stored PDF files - nothing else is ever a file name
ID_RE = re.compile(r"[0-9a-f]{16}")
_FILE_NAME = re.compile(r"([0-9a-f]{16})-(he|en)\.pdf")


def _file_path(settings: Settings, cert_id: str, lang: str) -> Path:
    if not isinstance(cert_id, str) or not ID_RE.fullmatch(cert_id) or lang not in LANGS:
        raise ValueError("certificate file name")
    return _files_dir(settings) / f"{cert_id}-{lang}.pdf"


def _file_statement(cert_id: str, lang: str, sha: str, size: int) -> bytes:
    """What a file record's signature covers: this installation handed out these bytes for this certificate in this language."""
    return f"SWRCF1|{cert_id}|{lang}|{sha}|{int(size)}".encode("ascii")


def _file_record_ok(rec: sqlite3.Row | dict[str, Any], ring: dict[str, Any]) -> bool:
    """A file record is trusted only with this installation's signature over it (a restored archive is not signed: a record it brought,
    or one written straight into the database, is never taken as a file this installation handed out)."""
    try:
        sig = json.loads(rec["signature_json"] or "null")
        statement = _file_statement(str(rec["certificate_id"]), str(rec["lang"]), str(rec["sha256"]), int(rec["bytes"]))
    except (ValueError, TypeError, KeyError, UnicodeEncodeError):
        return False
    if not isinstance(sig, dict):
        return False
    check = signing.verify_signature(sig, statement, ring)
    return bool(check["valid"] and check["known"])


# ---------------------------------------------------------------- the project backup (services/backup.py)

# what travels: stage 1's nightly rows, the certificates and their file records (parents first); the PDFs under FILES_DIR with them
BACKUP_TABLES = ("recording_proof_days", "recording_certificates", "recording_certificate_files")


def backup_refs(rows: list[dict[str, Any]]) -> list[str]:
    """The stored PDFs an archive carries, as paths relative to the data directory: one per certificate and language that has a file
    record (only well-formed ids and languages ever make a path)."""
    out: list[str] = []
    for r in rows:
        if not isinstance(r, dict):
            continue
        cid, lang = r.get("certificate_id"), r.get("lang")
        if isinstance(cid, str) and ID_RE.fullmatch(cid) and lang in LANGS:
            ref = f"{FILES_DIR}/{cid}-{lang}.pdf"
            if ref not in out:
                out.append(ref)
    return out


def backup_row_ok(table: str, row: Any) -> bool:
    """An archive row a restore may write: a certificate id that can name a file, a known language and trigger. Anything else is skipped as
    unsafe (an id is used to build the PDF's path)."""
    if not isinstance(row, dict):
        return False
    if table == "recording_certificates":
        return isinstance(row.get("id"), str) and bool(ID_RE.fullmatch(row["id"])) and row.get("trigger") in ("auto", "manual")
    if table == "recording_certificate_files":
        return isinstance(row.get("certificate_id"), str) and bool(ID_RE.fullmatch(row["certificate_id"])) and row.get("lang") in LANGS
    return True


def sweep_orphans(settings: Settings, conn: sqlite3.Connection) -> int:
    """After a restore: remove the stored PDFs of certificates the database no longer has (each one is made again from its row on the next
    download, so only files nobody can ask for are removed). Returns how many."""
    folder = _files_dir(settings)
    if not folder.is_dir():
        return 0
    ids = {str(r[0]) for r in conn.execute("SELECT id FROM recording_certificates").fetchall()}
    gone = 0
    for f in folder.iterdir():
        m = _FILE_NAME.fullmatch(f.name)
        if m and m.group(1) not in ids and f.is_file():
            try:
                f.unlink()
                gone += 1
            except OSError:
                log.warning("recording certificate file %s could not be removed", f.name)
    return gone


def _entry(row: sqlite3.Row | dict[str, Any], newest: dict[str, str] | None = None) -> dict[str, Any]:
    """A list entry (no model): month, period, who / when, the code, the totals."""
    r = dict(row)
    try:
        totals = json.loads(r.get("totals_json") or "{}")
    except ValueError:
        totals = {}
    return {"id": r["id"], "month": r["month"], "first_day": r["first_day"], "last_day": r["last_day"], "complete": bool(r["complete"]),
            "trigger": r["trigger"], "issued_at": r["issued_at"], "issued_by": r.get("issued_by_name") or None, "code": code_text(r["code"]), "kid": r["kid"],
            "newest": newest is None or newest.get(r["month"]) == r["id"], "totals": {k: totals.get(k) for k in LIST_TOTALS}}


LIST_TOTALS = ("cameras", "camera_days", "ok_days", "ok_pct", "gaps", "gap_s", "below_days", "unknown_days", "not_checked_days", "clean")


def _newest_by_month(conn: sqlite3.Connection) -> dict[str, str]:
    out: dict[str, str] = {}
    for r in conn.execute("SELECT id, month FROM recording_certificates ORDER BY issued_at, id").fetchall():
        out[str(r["month"])] = str(r["id"])
    return out


_SELECT = ("SELECT c.id, c.month, c.first_day, c.last_day, c.complete, c.trigger, c.issued_at, c.issued_by, c.code, c.kid, c.totals_json, "
           "COALESCE(NULLIF(u.display_name, ''), NULLIF(u.username, '')) AS issued_by_name FROM recording_certificates c LEFT JOIN users u ON u.id = c.issued_by")


def list_entries(conn: sqlite3.Connection, limit: int = LIST_MAX) -> list[dict[str, Any]]:
    newest = _newest_by_month(conn)
    try:
        rows = conn.execute(f"{_SELECT} ORDER BY c.month DESC, c.issued_at DESC, c.id DESC LIMIT ?", (limit,)).fetchall()
    except sqlite3.OperationalError:  # an installation without a users table (never in the product; some test worlds)
        rows = conn.execute("SELECT *, NULL AS issued_by_name FROM recording_certificates ORDER BY month DESC, issued_at DESC, id DESC LIMIT ?", (limit,)).fetchall()
    return [_entry(r, newest) for r in rows]


MONTHS_MAX = 24


def _next_auto(conn: sqlite3.Connection, th: dict[str, Any], tz_name: str, now: dt.datetime) -> dict[str, Any]:
    """The next automatic certificate: the previous month while its one is still to come (the 1st, before or around the check), else this
    month; `at` = the earliest moment (UTC), the check hour of the 1st that follows the month."""
    tz = zone(tz_name)
    local = now.astimezone(tz).date()
    first_of_this = local.replace(day=1)
    prev = rp.previous_month(now, tz_name)
    pending = (conn.execute("SELECT 1 FROM recording_certificates WHERE month = ? AND trigger = 'auto'", (prev,)).fetchone() is None
               and has_data(conn, prev))
    if pending:
        month, issue_day = prev, first_of_this
    else:
        month = f"{local.year:04d}-{local.month:02d}"
        issue_day = (first_of_this + dt.timedelta(days=32)).replace(day=1)
    at = dt.datetime.combine(issue_day, dt.time(int(th["check_hour"])), tzinfo=tz)
    return {"on": bool(th["enabled"] and th["cert_auto"]), "month": month, "at": iso_utc(at)}


def listing(conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, Any]:
    """GET the history: the issued certificates (newest month first), the months that have checked nights (newest first) and the next
    automatic certificate."""
    now = now or _now()
    th = rp.load(conn)
    tz_name = rp._site_zone(conn)  # noqa: SLF001
    months = [str(r[0]) for r in conn.execute("SELECT DISTINCT substr(day, 1, 7) AS m FROM recording_proof_days ORDER BY m DESC LIMIT ?",
                                              (MONTHS_MAX,)).fetchall()]
    return {"certificates": list_entries(conn), "months": months, "enabled": bool(th["enabled"]), "timezone": tz_name,
            "auto": _next_auto(conn, th, tz_name, now)}


def get_row(conn: sqlite3.Connection, cert_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM recording_certificates WHERE id = ?", (cert_id,)).fetchone()
    return dict(r) if r else None


def newest_for_month(conn: sqlite3.Connection, month: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM recording_certificates WHERE month = ? ORDER BY issued_at DESC, id DESC LIMIT 1", (month,)).fetchone()
    return dict(r) if r else None


def detail(conn: sqlite3.Connection, row: dict[str, Any], settings: Settings | None = None) -> dict[str, Any]:
    """GET one certificate: the list entry, the stored model, the QR text and the signature state against this installation's keyring."""
    model = json.loads(row["model_json"])
    sig = json.loads(row["signature_json"])
    newest = _newest_by_month(conn)
    entry = _entry({**row, "issued_by_name": _user_name(conn, row.get("issued_by"))}, newest)
    ring = signing.load_keyring(settings) if settings is not None else None
    check = signing.verify_signature(sig, row["statement"].encode("ascii"), ring)
    recs = conn.execute("SELECT certificate_id, lang, sha256, bytes, created_at, signature_json FROM recording_certificate_files WHERE certificate_id = ? "
                        "ORDER BY created_at", (row["id"],)).fetchall()
    files = [{k: f[k] for k in ("lang", "sha256", "bytes", "created_at")} for f in recs if ring is not None and _file_record_ok(f, ring)]
    return {**entry, "model": model, "qr": qr_text(row["statement"], sig), "public_key": sig.get("public_key"),
            "signature": {"valid": bool(check["valid"] and check["known"]), "known": bool(check["known"]), "retired": check["retired"]},
            "files": files}


def _user_name(conn: sqlite3.Connection, uid: str | None) -> str | None:
    if not uid:
        return None
    try:
        r = conn.execute("SELECT COALESCE(NULLIF(display_name, ''), NULLIF(username, '')) FROM users WHERE id = ?", (uid,)).fetchone()
    except sqlite3.OperationalError:
        return None
    return str(r[0]) if r and r[0] else None


# ---------------------------------------------------------------- issue

def issue(db: Database, settings: Settings, month: str, *, trigger: str, actor: Any = None, now: dt.datetime | None = None) -> dict[str, Any]:
    """Build, sign and store the certificate of `month`. Raises CertificateError. Returns the row (dict). The PDF is not made here: it is
    rendered from the stored model on the first download (or the mail's pull) and its bytes recorded then, so neither the housekeeping pass
    nor the issuing request waits for a render."""
    now = now or _now()
    with _ISSUE_LOCK:
        cert_id = new_id()
        with db.connection(mode="read", label="recording_certificate.build") as conn:
            month_bounds(month, now, rp._site_zone(conn))  # noqa: SLF001 - a bad or future month says so first
            if not has_data(conn, month):
                raise CertificateError("no_data")
            model = build_model(conn, month, now, cert_id=cert_id, trigger=trigger)
        model_json = canonical(model)
        model_sha = hashlib.sha256(model_json).hexdigest()
        statement = statement_of(model, model_sha)
        sig = signing.sign_manifest(settings, statement.encode("ascii"))  # the key file is read with no database lock held
        code = code_of(sig["signature"])
        uid = getattr(actor, "user_id", None)
        with db.connection(label="recording_certificate.issue") as conn:
            if trigger == "auto":
                existing = conn.execute("SELECT * FROM recording_certificates WHERE month = ? AND trigger = 'auto'", (month,)).fetchone()
                if existing is not None:
                    return dict(existing)
            from .bundle import installation_id

            installation_id(conn, create=True)  # the producer id of this installation exists from the first signed document on
            conn.execute("""INSERT INTO recording_certificates(id, month, first_day, last_day, complete, trigger, issued_at, issued_by, code, kid, statement,
                            signature_json, model_json, model_sha256, totals_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                         (cert_id, month, model["first_day"], model["last_day"], int(model["complete"]), trigger, model["issued_at"], uid, code, sig["kid"],
                          statement, json.dumps(sig, sort_keys=True), model_json.decode("utf-8"), model_sha,
                          json.dumps({k: model["totals"][k] for k in LIST_TOTALS}, sort_keys=True)))
            from ..audit import audit

            audit(conn, actor=actor, action="recording_certificate.issue", decision="allowed", resource_type="recording_certificate", resource_id=cert_id,
                  details={"month": month, "trigger": trigger, "complete": model["complete"], "cameras": model["totals"]["cameras"],
                           "ok_pct": model["totals"]["ok_pct"], "kid": sig["kid"], "code": code[:4]})
            row = dict(conn.execute("SELECT * FROM recording_certificates WHERE id = ?", (cert_id,)).fetchone())
            prune(conn, settings, now)
    return row


def prune(conn: sqlite3.Connection, settings: Settings, now: dt.datetime) -> int:
    """Certificates of months more than KEEP_MONTHS old, with their files."""
    y, m = now.year, now.month - KEEP_MONTHS
    while m <= 0:
        y, m = y - 1, m + 12
    cut = f"{y:04d}-{m:02d}"
    old = [str(r[0]) for r in conn.execute("SELECT id FROM recording_certificates WHERE month < ?", (cut,)).fetchall()]
    for cid in old:
        for lang in LANGS:
            try:
                _file_path(settings, cid, lang).unlink(missing_ok=True)
            except (OSError, ValueError):
                pass
        conn.execute("DELETE FROM recording_certificate_files WHERE certificate_id = ?", (cid,))
        conn.execute("DELETE FROM recording_certificates WHERE id = ?", (cid,))
    return len(old)


def manual_allowed(now_mono: float | None = None) -> bool:
    """A certificate issued by hand at most every MANUAL_MIN_S (per process): a double click makes one."""
    t = time.monotonic() if now_mono is None else now_mono
    if _MANUAL["at"] and t - _MANUAL["at"] < MANUAL_MIN_S:
        return False
    _MANUAL["at"] = t
    return True


def manual_release() -> None:
    """The issue was refused (a month that cannot be certified): the next try is not held back."""
    _MANUAL["at"] = 0.0


# ---------------------------------------------------------------- the PDF (made once per language, then served from the stored file)

def doc_model(row: dict[str, Any], lang: str) -> dict[str, Any]:
    """What the render child gets: the stored model plus the statement's code, key and QR text, and the language. No secret."""
    sig = json.loads(row["signature_json"])
    return {**json.loads(row["model_json"]), "lang": lang if lang in LANGS else "he", "code": code_text(row["code"]), "kid": sig["kid"],
            "public_key": sig.get("public_key", ""), "qr": qr_text(row["statement"], sig), "model_sha256": row["model_sha256"]}


def filename(row: dict[str, Any], lang: str) -> str:
    return f"recording-certificate-{row['month']}-{row['code'][:4].lower()}-{lang}.pdf"


def _stored(db: Database, settings: Settings, path: Path, cert_id: str, lang: str) -> tuple[bytes, str] | None:
    """The stored file of a certificate when it is still one recorded with this installation's signature, else None."""
    if not path.is_file():
        return None
    with db.connection(mode="read", label="recording_certificate.files") as conn:
        recs = conn.execute("SELECT certificate_id, lang, sha256, bytes, signature_json FROM recording_certificate_files WHERE certificate_id = ? AND lang = ?",
                            (cert_id, lang)).fetchall()
    data = path.read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    ring = signing.load_keyring(settings)
    if any(str(r["sha256"]) == sha and _file_record_ok(r, ring) for r in recs):
        return data, sha
    log.warning("recording certificate %s: the stored %s file is not one recorded and signed here; made again", cert_id, lang)
    return None


def pdf_bytes(db: Database, settings: Settings, row: dict[str, Any], lang: str) -> tuple[bytes, str]:
    """The certificate's PDF in `lang` and its SHA-256: the stored file when it is still the one recorded, else rendered from the stored
    model, stored and recorded - one render at a time (two downloads of a new certificate make one file, not two children). Raises
    recording_certificate_pdf.PdfError."""
    from . import recording_certificate_pdf as engine

    path = _file_path(settings, row["id"], lang)
    hit = _stored(db, settings, path, row["id"], lang)
    if hit is not None:
        return hit
    with _RENDER_LOCK:
        hit = _stored(db, settings, path, row["id"], lang)  # made by the download that held the lock
        if hit is not None:
            return hit
        data = engine.render(doc_model(row, lang))
        sha = hashlib.sha256(data).hexdigest()
        sig = signing.sign_manifest(settings, _file_statement(row["id"], lang, sha, len(data)))  # the key file is read with no database lock held
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_bytes(data)
        tmp.replace(path)
        with db.connection(label="recording_certificate.file") as conn:
            # a record with the same bytes but no valid signature (brought by a restore) is replaced by this signed one
            conn.execute("INSERT OR REPLACE INTO recording_certificate_files(certificate_id, lang, sha256, bytes, engine, created_at, signature_json) "
                         "VALUES (?,?,?,?,?,?,?)", (row["id"], lang, sha, len(data), engine.LAST_ENGINE.get("engine"), iso_utc(dt.datetime.now(UTC)),
                                                     json.dumps(sig, sort_keys=True, separators=(",", ":"))))
    return data, sha


def attachment(db: Database, settings: Settings, month: str, lang: str = "he") -> tuple[str, bytes] | None:
    """The monthly report e-mail's pull (pilot/MONTHLY-REPORT-EMAIL-2650): the newest certificate of `month` as (file name, PDF bytes), or
    None when there is none yet (the automatic one is issued on the 1st after the night check) or its PDF cannot be made now. No transport."""
    with db.connection(mode="read", label="recording_certificate.attachment") as conn:
        row = newest_for_month(conn, month)
    if row is None:
        return None
    try:
        data, _sha = pdf_bytes(db, settings, row, lang if lang in LANGS else "he")
    except Exception:  # noqa: BLE001 - the mail goes without the attachment, never fails because of it
        log.warning("recording certificate %s: no PDF for the mail", row["id"], exc_info=True)
        return None
    return filename(row, lang), data


# ---------------------------------------------------------------- verification

def _key_state(sig: dict[str, Any], statement: bytes, ring: dict[str, Any]) -> dict[str, Any]:
    check = signing.verify_signature(sig, statement, ring)
    return {"valid": bool(check["valid"]), "known": bool(check["known"]), "retired": check["retired"], "kid": sig.get("kid"), "reason": check["reason"]}


def _found(conn: sqlite3.Connection, row: dict[str, Any], key: dict[str, Any], how: str, **extra: Any) -> dict[str, Any]:
    newest = _newest_by_month(conn)
    entry = _entry({**row, "issued_by_name": _user_name(conn, row.get("issued_by"))}, newest)
    newer = None
    if not entry["newest"]:
        n = get_row(conn, newest[row["month"]])
        newer = {"id": n["id"], "issued_at": n["issued_at"], "code": code_text(n["code"])} if n else None
    model = json.loads(row["model_json"])
    model_ok = hashlib.sha256(canonical(model)).hexdigest() == row["model_sha256"] and f"|{row['model_sha256']}" in row["statement"]
    valid = key["valid"] and key["known"] and model_ok
    reason = None if valid else (key["reason"] or ("unknown_key" if not key["known"] else "model_changed"))
    return {"how": how, "found": True, "valid": valid, "reason": reason, "key": {k: key[k] for k in ("kid", "known", "retired")}, "certificate": entry,
            "site": model.get("site") or "", "newer": newer, "file": None, "statement": None, **extra}


def _not_found(how: str, reason: str, key: dict[str, Any] | None = None) -> dict[str, Any]:
    return {"how": how, "found": False, "valid": False, "reason": reason, "key": key, "certificate": None, "site": "", "newer": None, "file": None,
            "statement": None}


def verify_code(conn: sqlite3.Connection, settings: Settings, text: str) -> dict[str, Any]:
    code = normal_code(text)
    if code is None:
        return _not_found("code", "malformed")
    r = conn.execute("SELECT * FROM recording_certificates WHERE code = ?", (code,)).fetchone()
    if r is None:
        return _not_found("code", "not_found")
    row = dict(r)
    sig = json.loads(row["signature_json"])
    key = _key_state(sig, row["statement"].encode("ascii"), signing.load_keyring(settings))
    return _found(conn, row, key, "code")


def verify_qr(conn: sqlite3.Connection, settings: Settings, text: str) -> dict[str, Any]:
    """The QR text (statement | key id | signature): the signature against THIS installation's keyring, then the stored certificate."""
    parts = str(text or "").strip().split("|")
    if len(parts) != len(STATEMENT_FIELDS) + 2:
        return _not_found("qr", "malformed")
    statement, kid, sig_b64u = "|".join(parts[:-2]), parts[-2], parts[-1]
    fields = parse_statement(statement)
    if fields is None:
        return _not_found("qr", "malformed")
    ring = signing.load_keyring(settings)
    known = next((k for k in ring.get("keys", []) if k.get("kid") == kid), None)
    if known is None:
        return _not_found("qr", "unknown_key", {"kid": kid, "known": False, "retired": None})
    try:
        raw = base64.urlsafe_b64decode(sig_b64u + "=" * (-len(sig_b64u) % 4))
    except (ValueError, TypeError):
        return _not_found("qr", "malformed")
    sig = {"alg": signing.ALG, "kid": kid, "public_key": known.get("public_key"), "signature": base64.b64encode(raw).decode("ascii")}
    key = _key_state(sig, statement.encode("ascii", "replace"), ring)
    r = conn.execute("SELECT * FROM recording_certificates WHERE id = ?", (fields["id"],)).fetchone()
    if r is None:
        # signed by this installation but not in its history (pruned, or another database): the signature alone
        out = _not_found("qr", "not_in_history" if key["valid"] else (key["reason"] or "signature_invalid"), {k: key[k] for k in ("kid", "known", "retired")})
        out["valid"] = key["valid"]
        out["statement"] = fields
        return out
    row = dict(r)
    if row["statement"] != statement:
        return {**_found(conn, row, {**key, "valid": False, "reason": "statement_changed"}, "qr"), "valid": False, "reason": "statement_changed"}
    return _found(conn, row, key, "qr")


def verify_file(conn: sqlite3.Connection, settings: Settings, data: bytes) -> dict[str, Any]:
    """An uploaded PDF: byte for byte one of the files handed out (any language, any copy made), and that certificate's signature."""
    if not data.startswith(b"%PDF-"):
        return _not_found("file", "not_pdf")
    sha = hashlib.sha256(data).hexdigest()
    ring = signing.load_keyring(settings)
    recs = conn.execute("SELECT certificate_id, lang, sha256, bytes, signature_json FROM recording_certificate_files WHERE sha256 = ?", (sha,)).fetchall()
    f = next((r for r in recs if int(r["bytes"]) == len(data) and _file_record_ok(r, ring)), None)
    if f is None:
        if recs:
            log.warning("recording certificate file check: a record of these bytes has no valid signature of this installation")
        return {**_not_found("file", "file_unknown"), "file": {"sha256": sha, "bytes": len(data), "lang": None}}
    r = conn.execute("SELECT * FROM recording_certificates WHERE id = ?", (f["certificate_id"],)).fetchone()
    if r is None:
        return {**_not_found("file", "not_in_history"), "file": {"sha256": sha, "bytes": len(data), "lang": f["lang"]}}
    row = dict(r)
    sig = json.loads(row["signature_json"])
    key = _key_state(sig, row["statement"].encode("ascii"), ring)
    return _found(conn, row, key, "file", file={"sha256": sha, "bytes": len(data), "lang": f["lang"]})


# ---------------------------------------------------------------- the automatic certificate (the housekeeping pass)

def auto_due(conn: sqlite3.Connection, now: dt.datetime) -> str | None:
    """The month whose automatic certificate is due now, or None: the previous month, while the check and `cert_auto` are on, not issued
    automatically yet, with at least one checked night, and the last night checked for every camera (or AUTO_GRACE_H hours after the check
    hour of the 1st)."""
    th = rp.load(conn)
    if not (th["enabled"] and th["cert_auto"]):
        return None
    tz_name = rp._site_zone(conn)  # noqa: SLF001
    month = rp.previous_month(now, tz_name)
    if conn.execute("SELECT 1 FROM recording_certificates WHERE month = ? AND trigger = 'auto'", (month,)).fetchone() is not None:
        return None
    if not has_data(conn, month):
        return None
    tz = zone(tz_name)
    local = now.astimezone(tz)
    first_of_this = local.date().replace(day=1)
    check_at = dt.datetime.combine(first_of_this, dt.time(th["check_hour"]), tzinfo=tz)
    if local < check_at:
        return None
    if local >= check_at + dt.timedelta(hours=AUTO_GRACE_H):
        return month
    last = (first_of_this - dt.timedelta(days=1)).isoformat()
    excluded = set(th[rp.EXCLUDED_KEY])
    wanted = {str(c["id"]) for c in rp._cameras(conn)} - excluded  # noqa: SLF001
    done = {str(r[0]) for r in conn.execute("SELECT camera_id FROM recording_proof_days WHERE day = ?", (last,)).fetchall()}
    return month if wanted <= done else None


def janitor(db: Database, settings: Settings, now_ts: float | None = None) -> dict[str, Any] | None:
    """services/janitors.py (every 30 s; self-throttled to AUTO_EVERY_S): issue the previous month's certificate when it is due."""
    t = float(now_ts if now_ts is not None else time.time())
    if not _PASS.due(t):
        return None
    now = dt.datetime.fromtimestamp(t, UTC) if now_ts is not None else _now()
    with db.connection(mode="read", label="recording_certificate.due") as conn:
        try:
            month = auto_due(conn, now)
        except sqlite3.Error:
            return None
    if month is None:
        return None
    try:
        row = issue(db, settings, month, trigger="auto", now=now)
    except CertificateError as e:
        log.info("recording certificate for %s not issued: %s", month, e.code)
        return {"month": month, "issued": False, "reason": e.code}
    log.info("recording certificate for %s issued (%s)", month, row["id"])
    return {"month": month, "issued": True, "id": row["id"]}


def reset() -> None:
    """Tests: the scheduler's throttle and the manual rate limit."""
    _PASS.reset()
    _MANUAL["at"] = 0.0


register_reset(__name__, ("_PASS", "_MANUAL"), reset)  # tests/test_singletons_registered.py


def api_error(e: CertificateError) -> ApiError:
    """The route's answer to a month that cannot be certified (Hebrew first; the English in error_text_en.json)."""
    if e.code == "month_invalid":
        from ..errors import field_error

        return field_error("ערך לא תקין.", ["month"], legacy={"field": "month"})
    if e.code == "month_not_finished":
        return ApiError(422, "month_not_finished", "אין עדיין יום שהסתיים בחודש הזה.")
    return ApiError(409, "certificate_no_data", "אף לילה בחודש הזה לא נבדק, ולכן אין ממה להפיק תעודה.")
