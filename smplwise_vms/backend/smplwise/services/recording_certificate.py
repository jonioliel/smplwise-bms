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
- A night that had only the weaker check of an events camera ("was anything recorded at all") and may hide a gap within the day is never
  FINE (PROOF-FIX-2641): it has a mark of its own (W, "partly checked"; `days_weaker` / `weaker_days`), outside the fine days, the
  percentage and "clean". A month with nothing worse than such nights has a neutral tone, neither green nor an alarm (the engine's
  `result_of`), and the headline does not say "0 gaps". `days_events` / `events_days` count every weaker night, also one below the target
  (marked B). The building report has the same rule (recording_proof.month_summary). A certificate of 2.64.0 counted these nights as fine:
  it still verifies, its signed numbers stay, and it is shown and printed as "partly checked" too.
- A night while the recorder was still filling did not keep the target: it counts as below (`days_filling` / `filling_days` say how many).
- Days in service: from the first day of the month, or the day the camera was added (its `created_at`, or its first checked night if that
  is earlier) - a camera added on the 17th is judged on 17..31, the days before are "not in service" and in no total. A camera that left
  the check during the month (removed, switched off, on a removed recorder, or excluded from the check) counts until its last checked
  night, and page 1 names it (`left`): a certificate with such a camera is never "clean" (review 13.12 M1 - switching a failing camera off
  must not buy the green "every camera, every day" sentence). A camera excluded from the check that has no night in the month is named in
  the document as excluded, not counted.
- The period ends at the last night the check has fully covered (`last_checked_night`): before the check hour yesterday is not checked yet,
  and while that night's sweep still has cameras to go it is not over. A month whose period ends before its last day is an interim
  certificate and says so.

SIGNED (services/signing.py, the installation's Ed25519 key of the evidence bundles)
- The statement is one ASCII line: `SWRC1|id|month|first|last|complete|issued at|cameras|camera days|fine days|percent|gaps|gap seconds|
  not checked|unknown|below|model sha256` (STATEMENT_FIELDS). It is signed with `signing.sign_manifest`; the model's SHA-256 inside it ties
  every number of the document to the signature.
- The verification code printed on the document = 16 Crockford base-32 characters of SHA-256(signature) (`code_of`).
- The QR code printed on the document holds the statement, the key id and the signature (`qr_text`): it is checked in the app
  (`verify`), or offline with the site's public key obtained from the installation (Settings > Storage > Evidence signing) or from the
  installer by a separate channel - never with a key printed in a document, which proves nothing (review 13.12 H1: the PDF prints the key
  id for comparison only).
- ONE integrity check (`integrity`, review 13.12 H2) stands behind every path that shows, verifies or prints a certificate - the history,
  the details, verification by code, QR and file, the PDF: the signature of a key of this installation over the statement, the statement's
  id, month, days, completeness and issue time equal to the row's, the code and key id derived from that signature, and the stored model
  hashing to the SHA-256 inside the statement. The totals shown anywhere come from the signed statement or the verified model, never from
  an unsigned column. A row that fails reads "not valid" everywhere, and no PDF is made from it.
- A PDF handed out is stored under /data/recording_certificates and its SHA-256 recorded (`recording_certificate_files`) with this
  installation's signature over the record, so an uploaded copy is checked byte for byte. What the signature proves: the numbers were
  issued by this installation's key and were not changed since. It says nothing about the recorder itself (the nightly check's own limits
  are printed in the document's "how it was checked").

AUTOMATIC (the scheduler of the housekeeping pass, services/janitors.py): on the 1st of a month, once the sweep of the month's last night
is over (a row for every camera on the check's list), the previous month's certificate is issued by itself - only while the check and
`cert_auto` are on and only when at least one night of that month was checked. While the sweep is still running it waits; AUTO_INTERIM_H
hours after the check hour (or after the add-on came back, when it was down at the check hour) it issues an interim certificate, then the
final one when the sweep is over (or on the 2nd, when that night can no longer be checked). At most one interim and one final automatic
certificate per month (a unique index); a final one is never replaced by an interim one (`_newest_by_month`); a certificate issued again
by hand keeps the earlier ones (history; KEEP_MONTHS). A month older than the nightly rows' keep (stage 1's KEEP_DAYS) is not issued again:
its rows are partly gone, and the accurate certificate must not be marked as replaced by a worse one (review 13.12 M4).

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
                    "gap_s", "not_checked_days", "unknown_days", "below_days", "cameras_left", "model_sha256")
STATEMENT_INTS = ("cameras", "camera_days", "ok_days", "gaps", "gap_s", "not_checked_days", "unknown_days", "below_days", "cameras_left")
CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
CODE_LEN = 16
LANGS = ("he", "en")
FILES_DIR = "recording_certificates"
KEEP_MONTHS = 60               # certificates older than five years are pruned (with their files)
LIST_MAX = 72
GAPS_PER_CAMERA = 40           # gaps listed per camera (the rest are counted: `gaps_more`)
AUTO_INTERIM_H = 6             # the automatic certificate waits this long for the last night's sweep, then an interim one (review M3)
AUTO_EVERY_S = 300.0           # the scheduler looks at most this often
MANUAL_MIN_S = 30.0            # a certificate issued by hand at most this often (per process)
RENDER_WAIT_S = 15.0           # a download waits this long for the one render slot, then "busy, try again shortly" (review M5)
RENDER_WAIT_MAIL_S = 120.0     # the monthly mail's pull waits longer (it runs in the background)
FAILED_RENDER_S = 300.0        # a failed render is remembered this long per certificate and language: no click starts another child
SITE_NAMES_MAX = 3
# day marks of the strip, one per day of the period: O fine, W partly checked (the target was kept, but only a whole day without recording was
# checked, not gaps within the day: PROOF-FIX-2641; a certificate of 2.64.0 has "O" there), G gap, B below the target, X gap and below,
# U unknown (checked, the recorder answered in part or not at all), N not checked, - not in service
MARKS = "OWGBXUN-"
CHECKED_MARKS = "OWGBXU"

_PASS = Every(AUTO_EVERY_S)
_MANUAL: dict[str, float] = {"at": 0.0}
_ISSUE_LOCK = threading.Lock()
_RENDER_LOCK = threading.Lock()   # one PDF render at a time (the render child is a whole Python process)
_FAILED: dict[tuple[str, str], tuple[str, float]] = {}  # (certificate id, lang) -> (error code, until; time.monotonic)
_AUTO_WAIT: dict[str, float] = {}  # month -> when this process first saw its automatic certificate waiting for the sweep (unix seconds)


class CertificateError(Exception):
    """A month that cannot be certified: `month_invalid`, `month_not_finished`, `no_data`, `rows_pruned` (older than the nightly rows'
    keep); a stored certificate that fails `integrity`: `invalid`."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _now() -> dt.datetime:
    return rp._now()  # noqa: SLF001 - the recording proof's clock (tests move it): the nightly rows and the certificate agree on "now"


def canonical(obj: Any) -> bytes:
    """The one serialisation of the stored model (sorted keys, compact, UTF-8): its SHA-256 is inside the signed statement."""
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


# ---------------------------------------------------------------- names, dates

_ADDRESS = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b"
                      r"|(?<![0-9A-Fa-f:])(?:[0-9A-Fa-f]{1,4}:){7}[0-9A-Fa-f]{1,4}(?![0-9A-Fa-f:])"
                      r"|(?<![0-9A-Fa-f:])(?:[0-9A-Fa-f]{1,4}(?::[0-9A-Fa-f]{1,4}){0,6}::(?:[0-9A-Fa-f]{1,4}(?::[0-9A-Fa-f]{1,4}){0,6})?"
                      r"|::[0-9A-Fa-f]{1,4}(?::[0-9A-Fa-f]{1,4}){0,6})(?![0-9A-Fa-f:])")


def safe_name(name: str) -> str:
    """A camera / recorder / site name for a document that leaves the system: an IPv4, IPv6 or MAC address typed into a name is masked
    (a host name, a serial or other free text in a name is printed as typed - the document prints the names the system shows)."""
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
    gap, below = row["gap_state"] == "gap", row["retention_state"] in rp.NOT_KEPT
    if gap and below:
        return "X"
    if gap:
        return "G"
    if below:
        return "B"
    if row["gap_state"] == "ok" and row["retention_state"] == "ok":
        return "W" if rp.weaker_check(row) else "O"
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


def _wanted(conn: sqlite3.Connection, th: dict[str, Any]) -> set[str]:
    """The cameras on the nightly check's list now (enabled, on a recorder in use, not excluded)."""
    return {str(c["id"]) for c in rp._cameras(conn)} - set(th[rp.EXCLUDED_KEY])  # noqa: SLF001


def night_done(conn: sqlite3.Connection, th: dict[str, Any], day: dt.date) -> bool:
    """The sweep of `day`'s night is over: every camera on the check's list has its row for that day (a camera whose recorder did not
    answer gets an "unknown" row after its last try, so every sweep ends)."""
    done = {str(r[0]) for r in conn.execute("SELECT camera_id FROM recording_proof_days WHERE day = ?", (day.isoformat(),)).fetchall()}
    return _wanted(conn, th) <= done


def last_checked_night(conn: sqlite3.Connection, th: dict[str, Any], tz_name: str, now: dt.datetime) -> dt.date:
    """The last night the check has fully covered by `now` (review 13.12 L5): yesterday once the check hour has passed and that night's
    sweep is over, else the night before (a night older than that can no longer be checked: it keeps the rows it has)."""
    local = now.astimezone(zone(tz_name))
    yesterday = local.date() - dt.timedelta(days=1)
    if local.hour >= int(th["check_hour"]) and night_done(conn, th, yesterday):
        return yesterday
    return yesterday - dt.timedelta(days=1)


def rows_cut(now: dt.datetime, tz_name: str) -> dt.date:
    """The oldest day whose nightly rows are still all kept (stage 1 prunes rows older than KEEP_DAYS): a month starting before it is not
    certified again (review 13.12 M4)."""
    return now.astimezone(zone(tz_name)).date() - dt.timedelta(days=rp.KEEP_DAYS)


def month_bounds(month: str, last_night: dt.date) -> tuple[dt.date, dt.date, bool]:
    """(first day, last day, complete) of the month's period, which ends at `last_night` (`last_checked_night`) or the month's last day.
    CertificateError for a bad month or one without a fully checked night yet."""
    try:
        first, nxt = rp.month_span(month)
    except rp.MonthError:
        raise CertificateError("month_invalid") from None
    month_last = nxt - dt.timedelta(days=1)
    last = min(month_last, last_night)
    if last < first:
        raise CertificateError("month_not_finished")
    return first, last, last == month_last


def period(conn: sqlite3.Connection, month: str, now: dt.datetime) -> tuple[dt.date, dt.date, bool]:
    """`month_bounds` at `now` for this installation (its zone, its check hour, its sweep)."""
    tz_name = rp._site_zone(conn)  # noqa: SLF001
    return month_bounds(month, last_checked_night(conn, rp.load(conn), tz_name, now))


def build_model(conn: sqlite3.Connection, month: str, now: dt.datetime | None = None, *, cert_id: str = "", trigger: str = "manual") -> dict[str, Any]:
    """The certificate of `month` from the stored nightly rows (see the module text for the counting rules). Read-only."""
    now = now or _now()
    tz_name = rp._site_zone(conn)  # noqa: SLF001
    th = rp.load(conn)
    first, last, complete = month_bounds(month, last_checked_night(conn, th, tz_name, now))
    days = (last - first).days + 1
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
        # a camera that left the check (switched off, removed, on a removed recorder, or excluded) counts until its last checked night
        status = "removed" if cid not in active else ("excluded" if cid in excluded else "active")
        end = last if status == "active" else (dt.date.fromisoformat(rws[-1]["day"]) if rws else first - dt.timedelta(days=1))
        if end < start:
            continue  # no day of the period in service (added today, or gone before the month)
        by_day = {r["day"]: r for r in rws}
        marks = []
        for i in range(days):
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
            "excluded_now": cid in excluded, "left": status != "active" and end < last, "in_service_from": start.isoformat(),
            "in_service_to": end.isoformat(),
            "expect": "mixed" if len(expects) > 1 else (expects.pop() if expects else "unknown"),
            "days_in_service": in_service, "days_checked": sum(m in CHECKED_MARKS for m in strip), "days_ok": ok,
            "days_weaker": strip.count("W"),
            "days_no_gap": sum(1 for r in rws if r["gap_state"] == "ok"), "days_gap": sum(1 for r in rws if r["gap_state"] == "gap"),
            "days_target_met": sum(1 for r in rws if r["retention_state"] == "ok"), "days_below": sum(1 for r in rws if r["retention_state"] in rp.NOT_KEPT),
            "days_events": sum(1 for r in rws if rp.weaker_check(r)), "days_filling": sum(1 for r in rws if r["retention_state"] == rp.FILLING),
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
                                                    "weaker_days": 0, "gaps": 0, "gap_s": 0, "below_days": 0, "not_checked_days": 0, "unknown_days": 0})
        r["cameras"] += 1
        r["camera_days"] += c["days_in_service"]
        r["ok_days"] += c["days_ok"]
        r["weaker_days"] += c["days_weaker"]
        r["gaps"] += c["gaps_count"]
        r["gap_s"] += c["gap_s"]
        r["below_days"] += c["days_below"]
        r["not_checked_days"] += c["days_not_checked"]
        r["unknown_days"] += c["days_unknown"]
    for r in recorders.values():
        r["ok_pct"] = _pct(r["ok_days"], r["camera_days"])
    camera_days = sum(c["days_in_service"] for c in cams)
    ok_days = sum(c["days_ok"] for c in cams)
    left = sorted(c["name"] for c in cams if c["left"])
    targets = sorted({c["target_days"] for c in cams}) or [th["required_days"]]
    totals = {
        "cameras": len(cams), "recorders": len(recorders), "camera_days": camera_days, "checked_days": sum(c["days_checked"] for c in cams),
        "ok_days": ok_days, "ok_pct": _pct(ok_days, camera_days), "gaps": sum(c["gaps_count"] for c in cams), "gap_s": sum(c["gap_s"] for c in cams),
        "gap_days": sum(c["days_gap"] for c in cams), "below_days": sum(c["days_below"] for c in cams),
        "target_met_days": sum(c["days_target_met"] for c in cams), "unknown_days": sum(c["days_unknown"] for c in cams),
        "events_days": sum(c["days_events"] for c in cams), "filling_days": sum(c["days_filling"] for c in cams),
        "weaker_days": sum(c["days_weaker"] for c in cams),
        "not_checked_days": sum(c["days_not_checked"] for c in cams), "cameras_all_ok": sum(1 for c in cams if c["days_ok"] == c["days_in_service"]),
        "cameras_with_gaps": sum(1 for c in cams if c["gaps_count"]), "cameras_below": sum(1 for c in cams if c["days_below"]),
        "cameras_left": len(left), "target_min": targets[0], "target_max": targets[-1],
        # every camera, every day, fully checked ("O" only): never while a camera left the check during the period (review 13.12 M1)
        "clean": bool(cams) and camera_days > 0 and ok_days == camera_days and not left,
    }
    return {
        "schema": SCHEMA, "id": cert_id, "trigger": trigger, "month": month, "zone": tz_name, "first_day": first.isoformat(), "last_day": last.isoformat(),
        "days": days, "complete": complete, "issued_at": iso_utc(now), "site": site_name(conn, th), "installer": installer(conn),
        "rules": {"required_days": th["required_days"], "gap_min": th["gap_min"], "check_hour": th["check_hour"], "slack_days": rp.RETENTION_SLACK_DAYS,
                  "enabled": th["enabled"]},
        "totals": totals, "recorders": sorted(recorders.values(), key=lambda r: (r["name"], r["id"])), "cameras": cams, "excluded": excluded_names,
        "left": left,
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
              "unknown_days": t["unknown_days"], "below_days": t["below_days"], "cameras_left": t["cameras_left"], "model_sha256": model_sha}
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


def _file_path(settings: Settings, cert_id: str, lang: str) -> Path:
    if not isinstance(cert_id, str) or not ID_RE.fullmatch(cert_id) or lang not in LANGS:
        raise ValueError("certificate file name")
    return _files_dir(settings) / f"{cert_id}-{lang}.pdf"


def _file_statement(cert_id: str, lang: str, sha: str, size: int) -> bytes:
    """What a file record's signature covers: this installation handed out these bytes for this certificate in this language."""
    return f"SWRCF1|{cert_id}|{lang}|{sha}|{int(size)}".encode("ascii")


def _file_record_ok(rec: sqlite3.Row | dict[str, Any], ring: dict[str, Any]) -> bool:
    """A file record is trusted only with this installation's signature over it: one written straight into the database (or by an older
    build's restore - a restore no longer writes these tables) is never taken as a file this installation handed out."""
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

# what every project archive carries (export only: a restore never writes it - services/backup.EXPORT_ONLY_TABLES, re-review 13.12 N1):
# stage 1's nightly rows, the certificates and their file records; the PDFs under FILES_DIR with them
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


# ---------------------------------------------------------------- integrity: the one check behind every path (review 13.12 H2)

def _row_text(row: dict[str, Any], key: str) -> str:
    v = row.get(key)
    return v if isinstance(v, str) else ""


def integrity(row: dict[str, Any], ring: dict[str, Any] | None, model: dict[str, Any] | None = None) -> dict[str, Any]:
    """THE check of a stored certificate, used by every path that shows, verifies or prints one (the history, the details, verification by
    code, QR and file, the PDF and the monthly mail's pull):
    1. the statement parses and is signed by a key of this installation's ring (`ring`; None checks nothing as known);
    2. its id, month, first and last day, completeness and issue time equal the row's, and the row's code and key id are the ones derived
       from that signature - a statement copied from another month or another row is caught here;
    3. the stored model text hashes to the SHA-256 inside the statement (and to the row's copy of it); when the caller parsed the model, it
       names the same id, month, days, completeness, issue time and trigger as the row.
    Returns {ok, reason, key {kid, known, retired}, fields}: `fields` is the parsed statement when ok - the signed numbers, the only source
    of a certificate's totals outside its verified model (never the unsigned `totals_json` column) - else None. Reasons: unknown_key,
    signature_invalid (or signing's own manifest_changed / kid_mismatch / malformed / unsupported_alg), statement_changed, row_changed,
    model_changed."""
    key: dict[str, Any] = {"kid": row.get("kid") if isinstance(row.get("kid"), str) else None, "known": False, "retired": None}

    def bad(reason: str) -> dict[str, Any]:
        return {"ok": False, "reason": reason, "key": key, "fields": None}

    statement = _row_text(row, "statement")
    try:
        sig = json.loads(_row_text(row, "signature_json") or "null")
        statement_bytes = statement.encode("ascii")
    except (ValueError, UnicodeEncodeError):
        return bad("statement_changed")
    fields = parse_statement(statement)
    if not isinstance(sig, dict) or fields is None or not all(fields[k].isdigit() for k in STATEMENT_INTS):
        return bad("statement_changed")
    check = signing.verify_signature(sig, statement_bytes, ring)
    key = {"kid": sig.get("kid") if isinstance(sig.get("kid"), str) else None, "known": bool(check["known"]), "retired": check["retired"]}
    if not check["valid"]:
        return bad(check["reason"] or "signature_invalid")
    if not check["known"]:
        return bad("unknown_key")
    same_row = (fields["id"] == row.get("id") and fields["month"] == row.get("month") and fields["first_day"] == row.get("first_day")
                and fields["last_day"] == row.get("last_day") and fields["complete"] == ("1" if row.get("complete") else "0")
                and fields["issued_at"] == row.get("issued_at") and sig.get("kid") == row.get("kid")
                and code_of(str(sig.get("signature"))) == row.get("code"))
    if not same_row:
        return bad("row_changed")
    try:
        model_sha = hashlib.sha256(_row_text(row, "model_json").encode("utf-8")).hexdigest()
    except UnicodeEncodeError:
        return bad("model_changed")
    if model_sha != fields["model_sha256"] or row.get("model_sha256") != fields["model_sha256"]:
        return bad("model_changed")
    if model is not None and not (model.get("id") == row.get("id") and model.get("month") == row.get("month")
                                  and model.get("first_day") == row.get("first_day") and model.get("last_day") == row.get("last_day")
                                  and bool(model.get("complete")) == bool(row.get("complete")) and model.get("issued_at") == row.get("issued_at")
                                  and model.get("trigger") == row.get("trigger")):
        return bad("row_changed")
    return {"ok": True, "reason": None, "key": key, "fields": fields}


def _parsed_model(row: dict[str, Any]) -> dict[str, Any] | None:
    try:
        m = json.loads(_row_text(row, "model_json"))
    except ValueError:
        return None
    return m if isinstance(m, dict) else None


def _signature(row: dict[str, Any]) -> dict[str, Any]:
    try:
        sig = json.loads(_row_text(row, "signature_json") or "null")
    except ValueError:
        return {}
    return sig if isinstance(sig, dict) else {}


def _totals_of(fields: dict[str, str], model: dict[str, Any] | None) -> dict[str, Any]:
    """The list totals from the signed statement (`integrity` checked it) and, for what the statement does not hold (the partly checked
    nights), from the model its hash covers. `result` is the one word the screen colours by (the engine's `result_of`, the PDF's rule): a
    certificate of 2.64.0 that counted such nights as fine keeps its signed numbers and is not `clean`."""
    from .recording_certificate_engine import events_days, result_of

    n = {k: int(fields[k]) for k in STATEMENT_INTS}
    doc = model or {}
    weaker = int((doc.get("totals") or {}).get("weaker_days") or 0)
    result = result_of({**doc, "totals": {**(doc.get("totals") or {}), **n}})
    return {"cameras": n["cameras"], "camera_days": n["camera_days"], "ok_days": n["ok_days"], "ok_pct": fields["ok_pct"], "gaps": n["gaps"],
            "gap_s": n["gap_s"], "below_days": n["below_days"], "unknown_days": n["unknown_days"], "not_checked_days": n["not_checked_days"],
            "clean": result == "clean", "result": result, "weaker_days": weaker, "events_days": events_days(doc)}


def _entry(row: sqlite3.Row | dict[str, Any], newest: dict[str, str] | None, integ: dict[str, Any]) -> dict[str, Any]:
    """A list entry (without its model): month, period, who / when, the code, whether it passed `integrity` and, only then, the signed totals."""
    r = dict(row)
    return {"id": r["id"], "month": r["month"], "first_day": r["first_day"], "last_day": r["last_day"], "complete": bool(r["complete"]),
            "trigger": r["trigger"], "issued_at": r["issued_at"], "issued_by": r.get("issued_by_name") or None, "code": code_text(str(r["code"])),
            "kid": str(r["kid"]), "newest": newest is None or newest.get(r["month"]) == r["id"], "valid": bool(integ["ok"]),
            "problem": integ["reason"], "totals": _totals_of(integ["fields"], _parsed_model(r)) if integ["ok"] else None}


# the totals column (a convenience copy written at issue; never read back as evidence - `_totals_of` reads the signed statement)
LIST_TOTALS = ("cameras", "camera_days", "ok_days", "ok_pct", "gaps", "gap_s", "below_days", "unknown_days", "not_checked_days", "clean")


def _newest_by_month(conn: sqlite3.Connection) -> dict[str, str]:
    """Per month the certificate that stands for it: the newest final (complete) one, else the newest interim one - an interim certificate
    never replaces a final one (review 13.12 M4)."""
    out: dict[str, str] = {}
    for r in conn.execute("SELECT id, month FROM recording_certificates ORDER BY complete, issued_at, id").fetchall():
        out[str(r["month"])] = str(r["id"])
    return out


_SELECT = ("SELECT c.id, c.month, c.first_day, c.last_day, c.complete, c.trigger, c.issued_at, c.issued_by, c.code, c.kid, c.statement, "
           "c.signature_json, c.model_json, c.model_sha256, "
           "COALESCE(NULLIF(u.display_name, ''), NULLIF(u.username, '')) AS issued_by_name FROM recording_certificates c LEFT JOIN users u ON u.id = c.issued_by")


def list_entries(conn: sqlite3.Connection, ring: dict[str, Any] | None, limit: int = LIST_MAX) -> list[dict[str, Any]]:
    """The history, newest month first; every entry through `integrity` (the model's hash is compared as stored; parsed only for the totals)."""
    newest = _newest_by_month(conn)
    try:
        rows = conn.execute(f"{_SELECT} ORDER BY c.month DESC, c.issued_at DESC, c.id DESC LIMIT ?", (limit,)).fetchall()
    except sqlite3.OperationalError:  # an installation without a users table (never in the product; some test worlds)
        rows = conn.execute("SELECT *, NULL AS issued_by_name FROM recording_certificates ORDER BY month DESC, issued_at DESC, id DESC LIMIT ?", (limit,)).fetchall()
    return [_entry(r, newest, integrity(dict(r), ring)) for r in rows]


MONTHS_MAX = 24


def _next_auto(conn: sqlite3.Connection, th: dict[str, Any], tz_name: str, now: dt.datetime) -> dict[str, Any]:
    """The next automatic certificate: the previous month while its one is still to come (the 1st, before or around the check), else this
    month; `at` = the earliest moment (UTC), the check hour of the 1st that follows the month."""
    tz = zone(tz_name)
    local = now.astimezone(tz).date()
    first_of_this = local.replace(day=1)
    prev = rp.previous_month(now, tz_name)
    pending = (conn.execute("SELECT 1 FROM recording_certificates WHERE month = ? AND trigger = 'auto' AND complete = 1", (prev,)).fetchone() is None
               and has_data(conn, prev))
    if pending:
        month, issue_day = prev, first_of_this
    else:
        month = f"{local.year:04d}-{local.month:02d}"
        issue_day = (first_of_this + dt.timedelta(days=32)).replace(day=1)
    at = dt.datetime.combine(issue_day, dt.time(int(th["check_hour"])), tzinfo=tz)
    return {"on": bool(th["enabled"] and th["cert_auto"]), "month": month, "at": iso_utc(at)}


def listing(conn: sqlite3.Connection, settings: Settings | None, now: dt.datetime | None = None) -> dict[str, Any]:
    """GET the history: the issued certificates (newest month first), the months that can still be certified (checked nights, all of the
    month's rows still kept; newest first) and the next automatic certificate."""
    now = now or _now()
    th = rp.load(conn)
    tz_name = rp._site_zone(conn)  # noqa: SLF001
    cut = rows_cut(now, tz_name).isoformat()
    months = [str(r[0]) for r in conn.execute("SELECT DISTINCT substr(day, 1, 7) AS m FROM recording_proof_days ORDER BY m DESC LIMIT ?",
                                              (MONTHS_MAX,)).fetchall() if f"{r[0]}-01" >= cut]
    ring = signing.load_keyring(settings) if settings is not None else None
    return {"certificates": list_entries(conn, ring), "months": months, "enabled": bool(th["enabled"]), "timezone": tz_name,
            "auto": _next_auto(conn, th, tz_name, now)}


def get_row(conn: sqlite3.Connection, cert_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM recording_certificates WHERE id = ?", (cert_id,)).fetchone()
    return dict(r) if r else None


def newest_for_month(conn: sqlite3.Connection, month: str | None) -> dict[str, Any] | None:
    """The certificate that stands for `month` (`_newest_by_month`'s rule: the newest final one, else the newest interim one); no month:
    that of the newest month."""
    if month is None:
        r = conn.execute("SELECT month FROM recording_certificates ORDER BY month DESC LIMIT 1").fetchone()
        if r is None:
            return None
        month = str(r[0])
    r = conn.execute("SELECT * FROM recording_certificates WHERE month = ? ORDER BY complete DESC, issued_at DESC, id DESC LIMIT 1", (month,)).fetchone()
    return dict(r) if r else None


def detail(conn: sqlite3.Connection, row: dict[str, Any], settings: Settings | None = None) -> dict[str, Any]:
    """GET one certificate: the list entry and, only when it passes `integrity`, the verified model, the QR text and the files handed out
    (a row that fails carries no numbers: the dialog says "not valid")."""
    model = _parsed_model(row)
    ring = signing.load_keyring(settings) if settings is not None else None
    integ = integrity(row, ring, model)
    entry = _entry({**row, "issued_by_name": _user_name(conn, row.get("issued_by"))}, _newest_by_month(conn), integ)
    files: list[dict[str, Any]] = []
    if integ["ok"] and ring is not None:
        recs = conn.execute("SELECT certificate_id, lang, sha256, bytes, created_at, signature_json FROM recording_certificate_files "
                            "WHERE certificate_id = ? ORDER BY created_at", (row["id"],)).fetchall()
        files = [{k: f[k] for k in ("lang", "sha256", "bytes", "created_at")} for f in recs if _file_record_ok(f, ring)]
    sig = _signature(row)
    ok = bool(integ["ok"])
    return {**entry, "model": model if ok else None, "qr": qr_text(row["statement"], sig) if ok else None,
            "public_key": sig.get("public_key") if ok else None,
            "signature": {"valid": ok, "known": bool(integ["key"]["known"]), "retired": integ["key"]["retired"]}, "files": files}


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
            first, _last, _complete = period(conn, month, now)  # a bad or future month says so first
            if first < rows_cut(now, rp._site_zone(conn)):  # noqa: SLF001
                raise CertificateError("rows_pruned")  # its first nights are gone: a new certificate would be worse than the accurate one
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
            if trigger == "auto":  # at most one interim and one final automatic certificate per month (also the unique index)
                existing = conn.execute("SELECT * FROM recording_certificates WHERE month = ? AND trigger = 'auto' AND complete = ?",
                                        (month, int(model["complete"]))).fetchone()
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

def doc_model(row: dict[str, Any], lang: str, logo_png_b64: str | None = None) -> dict[str, Any]:
    """What the render child gets: the stored model plus the statement's code, key id and QR text, the language and the installer's logo
    (white label; presentation only, not part of the signed model). No secret, and no public key: a key printed in the document would
    prove nothing (review 13.12 H1). Callers check `integrity` first (`pdf_bytes`)."""
    sig = _signature(row)
    return {**json.loads(row["model_json"]), "lang": lang if lang in LANGS else "he", "code": code_text(row["code"]), "kid": sig["kid"],
            "qr": qr_text(row["statement"], sig), "model_sha256": row["model_sha256"], "installer_logo": logo_png_b64}


def installer_logo(db: Database) -> str | None:
    """The installer's logo for the document's band while the white-label profile is on (its light variant, a PNG, re-encoded by the bill
    PDF's logo cleaner), as base64, else None - the SmplWise logo stays either way (CR-LOGOS295 section 8: an addition, never a
    replacement). Never raises: a logo is decoration."""
    try:
        from . import brand_assets as ba
        from . import white_label
        from .bill_pdf_logo import sanitize_logo

        with db.connection(mode="read", label="recording_certificate.logo") as conn:
            if not white_label.enabled(conn):
                return None
            got = ba.read(conn, "light", kind=white_label.KIND)
        if got is None or got[0] != "image/png":
            return None  # an SVG logo is not drawn in the PDF (the installer's name still is)
        return base64.b64encode(sanitize_logo(got[1])).decode("ascii")
    except Exception:  # noqa: BLE001
        log.warning("recording certificate: the installer logo was left out", exc_info=True)
        return None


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


def pdf_bytes(db: Database, settings: Settings, row: dict[str, Any], lang: str, wait_s: float | None = None) -> tuple[bytes, str]:
    """The certificate's PDF in `lang` and its SHA-256: the stored file when it is still the one recorded, else rendered from the stored
    model, stored and recorded - one render at a time (two downloads of a new certificate make one file, not two children). A row that fails
    `integrity` is never printed (CertificateError `invalid`). The render slot is waited for at most `wait_s` (default RENDER_WAIT_S;
    PdfError `pdf_busy`), and a
    failed render is remembered FAILED_RENDER_S per certificate and language (the same PdfError at once, no new child). Raises
    recording_certificate_pdf.PdfError."""
    from . import recording_certificate_pdf as engine

    if not integrity(row, signing.load_keyring(settings), _parsed_model(row))["ok"]:
        raise CertificateError("invalid")
    path = _file_path(settings, row["id"], lang)
    hit = _stored(db, settings, path, row["id"], lang)
    if hit is not None:
        return hit
    memo = (str(row["id"]), lang)
    failed = _FAILED.get(memo)
    if failed is not None and failed[1] > time.monotonic():
        raise engine.PdfError(failed[0])
    if not _RENDER_LOCK.acquire(timeout=max(0.0, RENDER_WAIT_S if wait_s is None else wait_s)):
        raise engine.PdfError("pdf_busy")
    try:
        hit = _stored(db, settings, path, row["id"], lang)  # made by the download that held the lock
        if hit is not None:
            return hit
        failed = _FAILED.get(memo)  # the render the lock waited for failed
        if failed is not None and failed[1] > time.monotonic():
            raise engine.PdfError(failed[0])
        try:
            data = engine.render(doc_model(row, lang, installer_logo(db)))
        except engine.PdfError as e:
            _FAILED[memo] = (e.code, time.monotonic() + FAILED_RENDER_S)
            raise
        _FAILED.pop(memo, None)
        sha = hashlib.sha256(data).hexdigest()
        sig = signing.sign_manifest(settings, _file_statement(row["id"], lang, sha, len(data)))  # the key file is read with no database lock held
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_bytes(data)
        tmp.replace(path)
        with db.connection(label="recording_certificate.file") as conn:
            # a record with the same bytes but no valid signature (written straight into the database) is replaced by this signed one
            conn.execute("INSERT OR REPLACE INTO recording_certificate_files(certificate_id, lang, sha256, bytes, engine, created_at, signature_json) "
                         "VALUES (?,?,?,?,?,?,?)", (row["id"], lang, sha, len(data), engine.LAST_ENGINE.get("engine"), iso_utc(dt.datetime.now(UTC)),
                                                     json.dumps(sig, sort_keys=True, separators=(",", ":"))))
    finally:
        _RENDER_LOCK.release()
    return data, sha


def attachment(db: Database, settings: Settings, month: str, lang: str = "he") -> tuple[str, bytes] | None:
    """The monthly report e-mail's pull (pilot/MONTHLY-REPORT-EMAIL-2650): the newest certificate of `month` as (file name, PDF bytes), or
    None when there is none yet (the automatic one is issued on the 1st after the night check) or its PDF cannot be made now. No transport."""
    with db.connection(mode="read", label="recording_certificate.attachment") as conn:
        row = newest_for_month(conn, month)
    if row is None:
        return None
    try:
        data, _sha = pdf_bytes(db, settings, row, lang if lang in LANGS else "he", wait_s=RENDER_WAIT_MAIL_S)
    except Exception:  # noqa: BLE001 - the mail goes without the attachment, never fails because of it (also a row that fails `integrity`)
        log.warning("recording certificate %s: no PDF for the mail", row["id"], exc_info=True)
        return None
    return filename(row, lang), data


# ---------------------------------------------------------------- verification

def _key_state(sig: dict[str, Any], statement: bytes, ring: dict[str, Any]) -> dict[str, Any]:
    check = signing.verify_signature(sig, statement, ring)
    return {"valid": bool(check["valid"]), "known": bool(check["known"]), "retired": check["retired"], "kid": sig.get("kid"), "reason": check["reason"]}


def _found(conn: sqlite3.Connection, row: dict[str, Any], ring: dict[str, Any], how: str, refused: str | None = None, **extra: Any) -> dict[str, Any]:
    """A certificate found in the history: valid only when the stored row passes `integrity` (and the caller did not refuse what it was
    given: `refused`, the QR's own statement differing from the stored one). The site, the totals and the newer certificate are given only
    for a row that passes."""
    model = _parsed_model(row)
    integ = integrity(row, ring, model)
    newest = _newest_by_month(conn)
    entry = _entry({**row, "issued_by_name": _user_name(conn, row.get("issued_by"))}, newest, integ)
    newer = None
    if integ["ok"] and not entry["newest"]:
        n = get_row(conn, newest[row["month"]])
        newer = {"id": n["id"], "issued_at": n["issued_at"], "code": code_text(n["code"])} if n else None
    valid = bool(integ["ok"]) and refused is None
    return {"how": how, "found": True, "valid": valid, "reason": None if valid else (refused or integ["reason"]), "key": integ["key"],
            "certificate": entry, "site": str((model or {}).get("site") or "") if integ["ok"] else "", "newer": newer, "file": None,
            "statement": None, **extra}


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
    return _found(conn, dict(r), signing.load_keyring(settings), "code")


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
    refused = "statement_changed" if row["statement"] != statement else (None if key["valid"] else key["reason"] or "signature_invalid")
    return _found(conn, row, ring, "qr", refused=refused)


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
    return _found(conn, dict(r), ring, "file", file={"sha256": sha, "bytes": len(data), "lang": f["lang"]})


# ---------------------------------------------------------------- the automatic certificate (the housekeeping pass)

def auto_due(conn: sqlite3.Connection, now: dt.datetime) -> str | None:
    """The month whose automatic certificate is due now, or None (review 13.12 M3). The previous month, while the check and `cert_auto` are
    on, with at least one checked night and no final automatic certificate yet, once the check hour of the 1st has passed and
    - the sweep of the month's last night is over, or that night can no longer be checked (the 2nd or later): the final certificate;
    - else, still waiting AUTO_INTERIM_H hours after the check hour - or after this process first saw the month waiting, when the add-on
      was down at the check hour - and no interim automatic certificate yet: the interim one (its period ends the night before; the final
      one follows when the sweep is over)."""
    th = rp.load(conn)
    if not (th["enabled"] and th["cert_auto"]):
        return None
    tz_name = rp._site_zone(conn)  # noqa: SLF001
    month = rp.previous_month(now, tz_name)
    if conn.execute("SELECT 1 FROM recording_certificates WHERE month = ? AND trigger = 'auto' AND complete = 1", (month,)).fetchone() is not None:
        return None
    if not has_data(conn, month):
        return None
    tz = zone(tz_name)
    local = now.astimezone(tz)
    first_of_this = local.date().replace(day=1)
    check_at = dt.datetime.combine(first_of_this, dt.time(th["check_hour"]), tzinfo=tz)
    if local < check_at:
        return None
    if local.date() > first_of_this or night_done(conn, th, first_of_this - dt.timedelta(days=1)):
        return month
    if month not in _AUTO_WAIT:
        _AUTO_WAIT.clear()
        _AUTO_WAIT[month] = now.timestamp()
    if now.timestamp() < max(check_at.timestamp(), _AUTO_WAIT[month]) + AUTO_INTERIM_H * 3600:
        return None
    if conn.execute("SELECT 1 FROM recording_certificates WHERE month = ? AND trigger = 'auto' AND complete = 0", (month,)).fetchone() is not None:
        return None
    return month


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
    except sqlite3.IntegrityError:  # a database that ran 0237 before the interim / final index: one automatic certificate a month there
        log.warning("recording certificate for %s not issued: the month already has an automatic certificate", month)
        return {"month": month, "issued": False, "reason": "auto_exists"}
    log.info("recording certificate for %s issued (%s, %s)", month, row["id"], "final" if row["complete"] else "interim")
    return {"month": month, "issued": True, "id": row["id"], "complete": bool(row["complete"])}


def reset() -> None:
    """Tests: the scheduler's throttle, the manual rate limit, the remembered failed renders and the automatic wait."""
    _PASS.reset()
    _MANUAL["at"] = 0.0
    _FAILED.clear()
    _AUTO_WAIT.clear()


register_reset(__name__, ("_PASS", "_MANUAL", "_FAILED", "_AUTO_WAIT"), reset)  # tests/test_singletons_registered.py


def api_error(e: CertificateError) -> ApiError:
    """The route's answer to a month that cannot be certified (Hebrew first; the English in error_text_en.json)."""
    if e.code == "month_invalid":
        from ..errors import field_error

        return field_error("ערך לא תקין.", ["month"], legacy={"field": "month"})
    if e.code == "month_not_finished":
        return ApiError(422, "month_not_finished", "אין עדיין לילה בחודש הזה שהבדיקה שלו הסתיימה.")
    if e.code == "rows_pruned":
        return ApiError(409, "certificate_rows_pruned", "הבדיקות הליליות של החודש הזה כבר נמחקו בחלקן, ולכן אי אפשר להפיק לו תעודה מדויקת. "
                        "התעודות שכבר הונפקו לחודש הזה נשמרות.")
    if e.code == "invalid":
        return ApiError(409, "certificate_invalid", "התעודה הזו לא עברה את בדיקת השלמות: הנתונים השמורים שלה שונו אחרי ההנפקה. היא לא מופקת.")
    return ApiError(409, "certificate_no_data", "אף לילה בחודש הזה לא נבדק, ולכן אין ממה להפיק תעודה.")
