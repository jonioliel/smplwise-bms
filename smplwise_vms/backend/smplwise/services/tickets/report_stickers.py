"""REPORT-STICKER-2820 (docs/changes/REPORT-STICKER-2820.md): the fault-report stickers - the manager's side (make, replace, turn off, remove,
list) and the rules of a public report (lookup, joining duplicates, the caps kept in rows, retention). The public routes are
public_sticker.py; the approval queue stays intake.py.

The one rule everything here serves: a scanned code can only SUGGEST. A report becomes a draft of the existing queue; nothing in this module
or in the public routes reaches create.create_ticket - only intake.approve does, as a signed-in handler.

Privacy: audit rows, notifications and logs carry ids and counts - never a code, a number or a word somebody wrote."""
from __future__ import annotations

import collections
import datetime as dt
import json
import logging
import re
import secrets
import sqlite3
import threading
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Mapping

from ...audit import audit
from ...db import new_id
from ...errors import ApiError, field_error
from ...rbac import INSTALLATION
from ...test_reset import register_reset
from ..maintenance import access as maint
from . import access, contacts, create, hours, image_intake, intake, intake_rules, links, model, store
from .channel import keyed_hash
from .public_ports import StoredImage
from .timeutil import iso_s

log = logging.getLogger("smplwise.tickets.stickers")
UTC = dt.timezone.utc

NAME_MAX = 60
PLACE_MAX = 80
DETAILS_MAX = 300
LANGS = ("he", "en", "ar", "ru")
STICKERS_MAX = 1000
# ---- limits (constants, like ratelimit.PublicLimits). The per-phone, per-network and per-attempt windows live in the rate limiter
# (public_sticker.py); these are counted in rows, so a restart does not reset them
PHONE_PER_HOUR = 3
OPEN_PER_STICKER = 5
DRAFTS_PER_STICKER_DAY = 20
JOINS_PER_STICKER_DAY = 100
INSTALLATION_PER_HOUR = 60
INSTALLATION_PER_DAY = 200
INSTALLATION_OPEN = 200
# room above those caps that only a danger may use, so nobody can close the way to it with ordinary reports
DANGER_OPEN = 2
DANGER_DRAFTS_DAY = 5
DANGER_JOINS_DAY = 20
DANGER_INSTALLATION = 20
# ---- the message "your report was approved" (a typed number may belong to a stranger)
REPLIES_PER_DRAFT = 3
REPLIES_PER_DAY = 50
# ---- one draft
REPORTS_WITH_TEXT = 20
DANGER_TEXTS = 60  # words of danger kept beyond REPORTS_WITH_TEXT; past them the report still counts and rings
PHOTOS_PER_DRAFT = 5
RING_AGAIN_MIN = 15  # a joined danger rings again after this, or at once when it is another problem
KNOWN_DAYS = 7  # how long an approved report's open request still answers "already reported"
# the problems of each kind of equipment; `other` never joins by itself. The public page and the queue translate the keys; the Hebrew words
# here are what a draft's text and title are made of (like the seed lexicon the suggestion rules read)
PROBLEMS: dict[str, tuple[str, ...]] = {
    "elevator": ("no_come", "between", "door", "noise", "light", "other"),
    "gate": ("no_open", "no_close", "slow", "noise", "hit", "other"),
    "light": ("light", "flicker", "broken", "other"),
    "power": ("no_power", "sparks", "broken", "other"),
    "water": ("leak", "no_water", "weak", "other"),
    "waste": ("full", "smell", "dirty", "other"),
    "climate": ("not_working", "too_hot", "too_cold", "leak", "noise", "other"),
    "other": ("broken", "dirty", "danger", "other"),
}
SERIOUS = frozenset({"between", "sparks", "danger"})  # at least "high" in the queue, whatever the words say
WORDS_HE = {
    "no_come": "לא מגיעה", "between": "נעצרת בין קומות", "door": "הדלת לא נסגרת", "noise": "רעש או רעידות", "light": "אין אור", "other": "משהו אחר",
    "no_open": "לא נפתח", "no_close": "לא נסגר", "slow": "נפתח לאט", "hit": "נפגע מרכב", "flicker": "האור מהבהב", "broken": "שבור",
    "no_power": "אין חשמל", "sparks": "ניצוצות או ריח שרוף", "leak": "נזילת מים", "no_water": "אין מים", "weak": "זרם חלש", "full": "מלא",
    "smell": "ריח רע", "dirty": "מלוכלך", "not_working": "לא עובד", "too_hot": "חם מדי", "too_cold": "קר מדי", "danger": "מסוכן",
}


# Words of danger in the page's four languages, matched at the start of a word (after the letters Hebrew and Arabic attach to it). They add to
# the queue's own lexicon, which is Hebrew and may be switched off. A false alarm costs one look; a missed one may cost a life, so a negation is
# not looked for.
_DANGER = ("לכוד", "נלכד", "כלוא", "שריפה", "שרפה", "עשן", "בוער", "ניצוצות", "פצוע", "נפצע", "התחשמל", "מתחשמל", "נחנק", "עילפון", "התעלף", "דליפת גז", "ריח גז", "הצילו",
           "trapped", "fire", "smoke", "burning", "injured", "bleeding", "unconscious", "electrocut", "gas leak", "smell of gas", "smell gas", "suffocat", "cant breathe",
           "can't breathe", "help me", "застрял", "заперт", "пожар", "дым", "возгоран", "ранен", "пострадал", "без сознания", "запах газа", "пахнет газом", "утечка газа",
           "искрит", "искры", "ударило током", "задыха", "помогите",
           "محاصر", "محبوس", "عالق", "حريق", "دخان", "مصاب", "جريح", "فاقد الوعي", "تسرب غاز", "رائحه غاز", "شراره", "يختنق", "النجده", "ساعدوني")
# a stuck elevator may have somebody in it; a stuck gate has not
_DANGER_ELEVATOR = ("תקוע", "נתקע", "stuck", "застрев", "عالق")


_ARABIC = str.maketrans({"ة": "ه", "ى": "ي", "ـ": None, "’": "'"})


def _plain(text: str) -> str:
    """One spelling of a word: no vowel points, accents or hamzas, small letters, single spaces."""
    text = "".join(ch for ch in unicodedata.normalize("NFKD", text) if not unicodedata.combining(ch))
    return " ".join(text.casefold().translate(_ARABIC).split())


def _starts(words: tuple[str, ...]) -> re.Pattern[str]:
    return re.compile(r"(?<!\w)(?:[והבשלכמ]{1,3}|[وفبلك]?ال|[وفبلك])?(?:" + "|".join(re.escape(_plain(w)) for w in words) + ")")


_DANGER_RE, _ELEVATOR_RE = _starts(_DANGER), _starts(_DANGER_ELEVATOR)


def is_danger(kind: str, words: str) -> bool:
    """The stickers' own list only (`_danger` adds the queue's lexicon)."""
    plain = _plain(words)
    return bool(_DANGER_RE.search(plain) or (kind == "elevator" and _ELEVATOR_RE.search(plain)))


def _danger(conn: sqlite3.Connection, kind: str, words: str) -> bool:
    return bool(words) and (is_danger(kind, words) or "safety" in intake_rules.suggest(words, intake.build_lexicon(conn))["flags"])


class Gone(Exception):
    """The code is not live (unknown, replaced, off, removed, a switch off): the uniform 404."""


class Full(Exception):
    """A cap kept in rows was met: 429 with `retry_after_s`."""

    def __init__(self, retry_after_s: int) -> None:
        super().__init__("full")
        self.retry_after_s = retry_after_s


# ---------------------------------------------------------------- is it on


def is_on(conn: sqlite3.Connection) -> bool:
    """Requests, maintenance (or nobody could turn a sticker off), intake and the stickers' own switch - all of them."""
    return maint.module_on(conn) and intake.is_on(conn) and bool(intake.cfg(conn)["stickers"])


def missing(conn: sqlite3.Connection) -> list[str]:
    """What stops a sticker from working, for the manager's page: tickets_off | intake_off | stickers_off | option | listener | address | key."""
    from .public_runtime import RUNTIME

    if not access.module_on(conn):
        return ["tickets_off"]
    c = intake.cfg(conn)
    out = [name for name, on in (("intake_off", c["enabled"]), ("stickers_off", c["stickers"])) if not on]
    return out + RUNTIME.missing(conn)


# ---------------------------------------------------------------- the manager's side


def require_manager(viewer: maint.Viewer) -> None:
    """`maintenance.manage` on the whole installation: a sticker opens a public door, so a floor's manager is not enough."""
    if viewer.holds(maint.MANAGE, INSTALLATION):
        return
    audit(viewer.conn, actor=viewer.principal, action="maintenance.sticker", decision="denied", resource_type="installation", resource_id="*", reason="no_binding")
    raise ApiError(403, "forbidden", "אין הרשאה למדבקות.", details={"permission": maint.MANAGE})


def _invalid(field: str, code: str) -> ApiError:
    return field_error("ערך לא תקין.", problems=[{"field": field, "code": code}])


def url_of(conn: sqlite3.Connection, code: str) -> str | None:
    from . import handler_links

    try:
        return links.public_url(handler_links.public_base_url(conn), f"#s.{code}", handler_links.public_prefix(conn))
    except ValueError:  # no usable public address: the page says so (`missing`)
        return None


def _out(conn: sqlite3.Connection, r: Mapping[str, Any]) -> dict[str, Any]:
    now = dt.datetime.now(UTC)
    zone = maint.zone(conn)
    month = iso_s(now.astimezone(zone).replace(day=1, hour=0, minute=0, second=0, microsecond=0).astimezone(UTC))
    n = conn.execute("SELECT COUNT(*) FROM report_sticker_reports WHERE sticker_id = ? AND at >= ?", (r["id"], month)).fetchone()[0]
    dept = conn.execute("SELECT name, active FROM ticket_departments WHERE id = ?", (r["department_id"],)).fetchone()
    today = now.astimezone(zone).date().isoformat()
    refused = (int(r["refused"]) if r["refused_day"] == today else 0) + REFUSALS.pending(r["id"])
    return {"id": r["id"], "name": r["name"], "place": r["place"], "kind": r["kind"], "url": url_of(conn, r["code"]), "on": r["disabled_at"] is None,
            "department_id": r["department_id"], "department": dept["name"] if dept else "", "department_active": bool(dept and dept["active"]),
            "category_id": r["category_id"], "entity_id": r["entity_id"], "location_id": r["location_id"], "created_at": r["created_at"],
            "replaced_at": r["replaced_at"], "last_scan_at": r["last_scan_at"], "reports_month": int(n), "refused": refused}


def _row(conn: sqlite3.Connection, sticker_id: str) -> sqlite3.Row:
    r = conn.execute("SELECT * FROM report_stickers WHERE id = ? AND removed_at IS NULL", (sticker_id,)).fetchone()
    if r is None:
        raise ApiError(404, "sticker_not_found", "המדבקה לא נמצאה.")
    return r


def overview(viewer: maint.Viewer) -> dict[str, Any]:
    require_manager(viewer)
    conn = viewer.conn
    why = missing(conn)
    if "tickets_off" in why:  # with the requests module off there is nobody to report to: no sticker, no choice of one
        return {"available": False, "missing": why, "items": [], "departments": [], "kinds": []}
    items = [_out(conn, r) for r in conn.execute("SELECT * FROM report_stickers WHERE removed_at IS NULL ORDER BY created_at DESC, id LIMIT ?", (STICKERS_MAX,))]
    depts = [{"id": r["id"], "name": r["name"]} for r in conn.execute("SELECT id, name FROM ticket_departments WHERE active = 1 ORDER BY sort_order, name")]
    return {"available": not why, "missing": why, "items": items, "departments": depts, "kinds": list(PROBLEMS)}


def make(viewer: maint.Viewer, body: Mapping[str, Any], rid: str | None) -> dict[str, Any]:
    from . import device_context

    require_manager(viewer)
    conn = viewer.conn
    if not is_on(conn):
        raise ApiError(409, "stickers_off", "מדבקות לדיווח כבויות בהגדרות.")
    try:
        name = model.text_field(body.get("name"), "name", required=True, max_len=NAME_MAX)
        place = model.text_field(body.get("place") or "", "place", required=False, max_len=PLACE_MAX)
    except model.Invalid as exc:
        raise _invalid(exc.problems[0].field, exc.problems[0].code) from None
    dept, cat, entity, loc = body.get("department_id"), body.get("category_id"), body.get("entity_id"), body.get("location_id")
    if body.get("kind") not in PROBLEMS:
        raise _invalid("kind", "choice")
    if conn.execute("SELECT 1 FROM ticket_departments WHERE id = ? AND active = 1", (dept,)).fetchone() is None:
        raise _invalid("department_id", "unknown")
    if cat and conn.execute("SELECT 1 FROM ticket_categories WHERE id = ? AND department_id = ? AND active = 1", (cat, dept)).fetchone() is None:
        raise _invalid("category_id", "unknown")
    if entity and device_context.readable_entity(conn, viewer.principal, entity) is None:
        raise _invalid("entity_id", "unknown")  # an unreadable device is unknown, never forbidden
    if loc and conn.execute("SELECT 1 FROM ticket_org_locations WHERE id = ? AND active = 1", (loc,)).fetchone() is None:
        raise _invalid("location_id", "unknown")
    if conn.execute("SELECT COUNT(*) FROM report_stickers WHERE removed_at IS NULL").fetchone()[0] >= STICKERS_MAX:
        raise ApiError(409, "too_many_stickers", "הגעתם למספר המדבקות המרבי.")
    sid, code = new_id(), _new_code()
    conn.execute("INSERT INTO report_stickers(id, code, code_hash, name, place, kind, entity_id, location_id, department_id, category_id, created_by, created_at) "
                 "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                 (sid, code, links.token_hash(code), name, place, body["kind"], entity or None, loc or None, dept, cat or None, viewer.uid, _now()))
    _audit(viewer, "create", sid, rid, kind=body["kind"], department_id=dept)
    return _out(conn, _row(conn, sid))


def replace(viewer: maint.Viewer, sticker_id: str, rid: str | None) -> dict[str, Any]:
    """A new code in the same row; the old one is dead from this moment and is not kept."""
    require_manager(viewer)
    old = _row(viewer.conn, sticker_id)
    code = _new_code()
    viewer.conn.execute("UPDATE report_stickers SET code = ?, code_hash = ?, replaced_at = ? WHERE id = ?", (code, links.token_hash(code), _now(), sticker_id))
    _forget(old["code_hash"])
    _audit(viewer, "replace", sticker_id, rid)
    return _out(viewer.conn, _row(viewer.conn, sticker_id))


def switch(viewer: maint.Viewer, sticker_id: str, on: bool, rid: str | None) -> dict[str, Any]:
    require_manager(viewer)
    r = _row(viewer.conn, sticker_id)
    if (r["disabled_at"] is None) != on:
        viewer.conn.execute("UPDATE report_stickers SET disabled_at = ? WHERE id = ?", (None if on else _now(), sticker_id))
        if not on:
            _forget(r["code_hash"])
        _audit(viewer, "on" if on else "off", sticker_id, rid)
    return _out(viewer.conn, _row(viewer.conn, sticker_id))


def remove(viewer: maint.Viewer, sticker_id: str, rid: str | None) -> dict[str, Any]:
    """Final: the code is erased from the row (its past reports keep their name until their own retention ends)."""
    require_manager(viewer)
    r = _row(viewer.conn, sticker_id)
    viewer.conn.execute("UPDATE report_stickers SET removed_at = ?, code = NULL, code_hash = NULL WHERE id = ?", (_now(), sticker_id))
    _forget(r["code_hash"])
    _audit(viewer, "remove", sticker_id, rid)
    return {"id": sticker_id, "removed": True}


def _new_code() -> str:
    return secrets.token_urlsafe(links.TOKEN_BYTES)


def _now() -> str:
    return iso_s(dt.datetime.now(UTC))


def _audit(viewer: maint.Viewer, what: str, sticker_id: str, rid: str | None, **details: Any) -> None:
    audit(viewer.conn, actor=viewer.principal, action=f"maintenance.sticker.{what}", decision="allowed", resource_type="report_sticker",
          resource_id=sticker_id, request_id=rid, details=details)  # never the code


def _forget(code_hash: str | None) -> None:
    """A code that just died loses its known-good mark on the running listener, so its next request is judged like any guess."""
    from .public_runtime import RUNTIME

    if RUNTIME.app is not None and code_hash:
        RUNTIME.app.gate.good.forget("g:" + links.limiter_key(code_hash))


# ---------------------------------------------------------------- refusals, counted for the manager


class Refusals:
    """Refusals per sticker, in memory until the next stored report or the hourly step: a flood must not write a row per refusal."""

    def __init__(self) -> None:
        self._n: collections.Counter[str] = collections.Counter()
        self._lock = threading.Lock()

    def add(self, sticker_id: str) -> None:
        with self._lock:
            self._n[sticker_id] += 1

    def pending(self, sticker_id: str) -> int:
        with self._lock:
            return self._n.get(sticker_id, 0)

    def flush(self, conn: sqlite3.Connection) -> None:
        with self._lock:
            waiting, self._n = self._n, collections.Counter()
        if not waiting:
            return
        day = maint.today(conn).isoformat()
        for sid, n in waiting.items():
            conn.execute("UPDATE report_stickers SET refused = CASE WHEN refused_day = ? THEN refused ELSE 0 END + ?, refused_day = ? WHERE id = ?",
                         (day, n, day, sid))

    def clear(self) -> None:
        with self._lock:
            self._n.clear()


REFUSALS = Refusals()
register_reset(__name__, ("REFUSALS",), REFUSALS.clear)


# ---------------------------------------------------------------- the public side


def lookup(conn: sqlite3.Connection, code_hash: str) -> dict[str, Any] | None:
    """The live sticker of a code, or None - the same reads for an unknown code, a dead one and a switch that is off."""
    on = is_on(conn)
    r = conn.execute("SELECT s.*, d.active AS dept_active FROM report_stickers s LEFT JOIN ticket_departments d ON d.id = s.department_id "
                     "WHERE s.code_hash = ?", (code_hash,)).fetchone()
    if r is None or not on or r["disabled_at"] or r["removed_at"] or not r["dept_active"]:
        return None
    return dict(r)


def card(conn: sqlite3.Connection, s: Mapping[str, Any]) -> dict[str, Any]:
    """Everything the page may know (contract section 3). An allow-list: a new column never reaches it by itself."""
    from . import brand, settings_doc

    pub = brand.public_brand(conn)
    doc = settings_doc.read(conn)
    return {"organization": pub.get("organization") or "", "logo": pub.get("logo"), "theme": doc["public"].get("theme", "light"),
            "name": s["name"], "place": s["place"], "kind": s["kind"], "problems": list(PROBLEMS.get(s["kind"], PROBLEMS["other"])),
            "emergency_phone": doc["intake"]["sticker_emergency_phone"]}


def problem_ok(s: Mapping[str, Any], problem: str) -> bool:
    return problem in PROBLEMS.get(s["kind"], PROBLEMS["other"])


def _open_same(conn: sqlite3.Connection, s: Mapping[str, Any], problem: str) -> sqlite3.Row | None:
    if problem == "other":
        return None
    return conn.execute("SELECT * FROM ticket_intake_drafts WHERE sticker_id = ? AND problem_key = ? AND state = 'open' ORDER BY received_at LIMIT 1",
                        (s["id"], problem)).fetchone()


def _open_any(conn: sqlite3.Connection, sticker_id: str) -> sqlite3.Row | None:
    """The draft that carries a danger when nothing else can: the most urgent, then the newest."""
    return conn.execute("SELECT * FROM ticket_intake_drafts WHERE sticker_id = ? AND state = 'open' ORDER BY urgency_key = 'urgent' DESC, received_at DESC LIMIT 1",
                        (sticker_id,)).fetchone()


def _open_request(conn: sqlite3.Connection, s: Mapping[str, Any], problem: str, now: dt.datetime) -> sqlite3.Row | None:
    """A request a person already opened from this sticker and problem in the last KNOWN_DAYS, still being handled."""
    if problem == "other":
        return None
    return conn.execute("SELECT d.received_at, d.ticket_id FROM ticket_intake_drafts d JOIN tickets t ON t.id = d.ticket_id WHERE d.sticker_id = ? AND d.problem_key = ? "
                        "AND d.state IN ('approved', 'merged') AND d.decided_at >= ? AND t.status NOT IN ('done', 'closed', 'cancelled') "
                        "ORDER BY d.received_at LIMIT 1", (s["id"], problem, iso_s(now - dt.timedelta(days=KNOWN_DAYS)))).fetchone()


def first_at(conn: sqlite3.Connection, s: Mapping[str, Any], problem: str, now: dt.datetime) -> str | None:
    r = _open_same(conn, s, problem) or _open_request(conn, s, problem, now)
    return r["received_at"] if r is not None else None


def note_scan(conn: sqlite3.Connection, sticker_id: str, now: dt.datetime) -> None:
    conn.execute("UPDATE report_stickers SET last_scan_at = ? WHERE id = ?", (iso_s(now), sticker_id))


@dataclass(frozen=True)
class Report:
    problem: str
    mode: str  # join | separate
    details: str
    phone: str | None  # E.164 digits
    lang: str
    client_request_id: str


def _count(conn: sqlite3.Connection, sql: str, *args: Any) -> int:
    return int(conn.execute(f"SELECT COUNT(*) FROM {sql}", args).fetchone()[0])


def submit(conn: sqlite3.Connection, code_hash: str, rep: Report, image: StoredImage | None, now: dt.datetime) -> bool:
    """Store one report: join the open draft of the same problem, or open a new draft. Returns whether the stored picture is kept (the caller
    deletes the file otherwise). Raises Gone / Full. The caller holds the write transaction, so two reports at once are judged in turn."""
    s = lookup(conn, code_hash)
    if s is None:
        raise Gone()  # turned off while the photo travelled
    if conn.execute("SELECT 1 FROM report_sticker_reports WHERE sticker_id = ? AND client_request_id = ?", (s["id"], rep.client_request_id)).fetchone():
        return False  # a repeat of a stored report
    at, day, hour = iso_s(now), iso_s(now - dt.timedelta(days=1)), iso_s(now - dt.timedelta(hours=1))
    danger = _danger(conn, s["kind"], rep.details)
    serious = danger or rep.problem in SERIOUS
    draft = _open_same(conn, s, rep.problem) if rep.mode == "join" else None
    if draft is None and _no_room(conn, s["id"], day, hour, serious):
        draft = (_open_same(conn, s, rep.problem) or _open_any(conn, s["id"])) if serious else None  # no danger is refused while a draft can carry it
        if draft is None:
            raise Full(1200)
        danger = danger or draft["problem_key"] != rep.problem  # a serious problem beside another one: the handler must see it
    if draft is not None:
        joins = _count(conn, "report_sticker_reports WHERE sticker_id = ? AND opened = 0 AND at >= ?", s["id"], day)
        if joins >= JOINS_PER_STICKER_DAY + (DANGER_JOINS_DAY if danger else 0):
            raise Full(3600)
        did = draft["id"]
    else:
        did = _open_draft(conn, s, rep, now, danger)
    before = _count(conn, "report_sticker_reports WHERE draft_id = ?", did)
    photos = _count(conn, "report_sticker_reports WHERE draft_id = ? AND photo_path IS NOT NULL", did)
    keep = image is not None and photos < PHOTOS_PER_DRAFT
    room = before < REPORTS_WITH_TEXT or (danger and _count(conn, "report_sticker_reports WHERE draft_id = ? AND danger = 1 AND details IS NOT NULL", did)
                                          < REPORTS_WITH_TEXT + DANGER_TEXTS)
    words = rep.details if room else ""
    rang = draft is not None and danger and not _count(
        conn, "report_sticker_reports WHERE draft_id = ? AND rang = 1 AND problem_key = ? AND at > ?", did, rep.problem, iso_s(now - dt.timedelta(minutes=RING_AGAIN_MIN)))
    phone = rep.phone if before < REPORTS_WITH_TEXT else None
    conn.execute("INSERT INTO report_sticker_reports(id, sticker_id, draft_id, client_request_id, problem_key, opened, danger, rang, details, phone, last4, lang, photo_path, "
                 "photo_sha256, photo_bytes, photo_width, photo_height, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                 (new_id(), s["id"], did, rep.client_request_id, rep.problem, 0 if draft is not None else 1, int(danger), int(rang), words or None, phone, phone[-4:] if phone else None,
                  rep.lang, *((image.rel_path, image.sha256, image.bytes, image.width, image.height) if keep else (None,) * 5), at))
    if draft is not None:
        _joined(conn, draft, danger, rang, at)
    REFUSALS.flush(conn)
    return keep


def _no_room(conn: sqlite3.Connection, sticker_id: str, day: str, hour: str, serious: bool) -> bool:
    a, b, c = (DANGER_DRAFTS_DAY, DANGER_OPEN, DANGER_INSTALLATION) if serious else (0, 0, 0)
    return (_count(conn, "report_sticker_reports WHERE sticker_id = ? AND opened = 1 AND at >= ?", sticker_id, day) >= DRAFTS_PER_STICKER_DAY + a
            or _count(conn, "ticket_intake_drafts WHERE sticker_id = ? AND state = 'open'", sticker_id) >= OPEN_PER_STICKER + b
            or _count(conn, "ticket_intake_drafts WHERE channel = 'sticker' AND state = 'open'") >= INSTALLATION_OPEN + c
            or _count(conn, "report_sticker_reports WHERE opened = 1 AND at >= ?", hour) >= INSTALLATION_PER_HOUR + c
            or _count(conn, "report_sticker_reports WHERE opened = 1 AND at >= ?", day) >= INSTALLATION_PER_DAY + c)


def _open_draft(conn: sqlite3.Connection, s: Mapping[str, Any], rep: Report, now: dt.datetime, danger: bool) -> str:
    label = WORDS_HE[rep.problem]
    body = f"{label}\n{rep.details}" if rep.details else label
    sug = _suggestion(conn, s, label, body)
    if danger and "safety" not in sug["flags"]:
        sug["flags"] = [*sug["flags"], "safety"]
        sug["urgency"] = {"value": "urgent", "confidence": "high", "evidence": []}
    if rep.problem in SERIOUS and sug["urgency"]["value"] != "urgent":
        sug["urgency"] = {"value": "high", "confidence": "medium", "evidence": []}
    known = _open_request(conn, s, rep.problem, now)
    did, at = new_id(), iso_s(now)
    conn.execute("INSERT INTO ticket_intake_drafts(id, channel, state, revision, received_at, last_message_at, message_count, text, suggestion_json, edited_json, "
                 "urgency_key, flags, sticker_id, problem_key, report_count, related_ticket_id) VALUES (?, 'sticker', 'open', 1, ?, ?, 1, ?, ?, '{}', ?, ?, ?, ?, 1, ?)",
                 (did, at, at, body, intake._dumps(sug), sug["urgency"]["value"], intake._dumps(sug["flags"]), s["id"], rep.problem,
                  known["ticket_id"] if known else None))
    intake._notify_new(conn, did, sug)
    return did


def _suggestion(conn: sqlite3.Connection, s: Mapping[str, Any], label: str, body: str) -> dict[str, Any]:
    """The queue's own rules over the words, with what the sticker KNOWS put over what the rules guessed: place, department, title."""
    sug = intake.suggestion_for(conn, body)
    guess = (sug.get("category") or {}).get("value")
    row = store.category(conn, s["category_id"] or guess) if (s["category_id"] or guess) else None
    fits = row is not None and row["department_id"] == s["department_id"] and bool(row["active"])
    if s["category_id"] or not fits:
        sug["category"] = {"value": s["category_id"] if fits else None, "confidence": "high" if fits else "none", "evidence": [], "candidates": []}
    where = ", ".join(x for x in (s["name"], s["place"]) if x)
    sug["place"] = {"text": where[: create.PLACE_OTHER_MAX], "confidence": "high", "evidence": [], "parts": []}
    active = s["location_id"] and conn.execute("SELECT 1 FROM ticket_org_locations WHERE id = ? AND active = 1", (s["location_id"],)).fetchone()
    sug["location"] = {"value": s["location_id"] if active else None, "confidence": "high" if active else "none", "evidence": []}
    sug["department_id"] = s["department_id"]
    sug["title"], sug["title_short"] = f"{s['name']}: {label}"[: model.TITLE_MAX], False
    return sug


def _joined(conn: sqlite3.Connection, draft: sqlite3.Row, danger: bool, rang: bool, at: str) -> None:
    """Count, time - and danger. The draft's text and `revision` stay: otherwise a flood of joins would refuse every decision a handler makes,
    and he would approve words he never saw. The joined words are listed beside the draft."""
    conn.execute("UPDATE ticket_intake_drafts SET report_count = report_count + 1, last_message_at = ? WHERE id = ?", (at, draft["id"]))
    if not danger:
        return
    flags = json.loads(draft["flags"] or "[]")
    if "safety" not in flags:
        conn.execute("UPDATE ticket_intake_drafts SET urgency_key = 'urgent', flags = ? WHERE id = ?", (intake._dumps([*flags, "safety"]), draft["id"]))
    if rang:
        intake.notify_danger(conn, draft["id"])  # its own alert: the "new draft" one is still open and would swallow it


# ---------------------------------------------------------------- the queue's side (called by intake.py for a draft of channel `sticker`)


def reports_of(conn: sqlite3.Connection, draft_id: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM report_sticker_reports WHERE draft_id = ? ORDER BY at, rowid", (draft_id,)).fetchall()


def view(conn: sqlite3.Connection, r: Mapping[str, Any], *, detail: bool) -> dict[str, Any]:
    s = conn.execute("SELECT id, name, place, kind FROM report_stickers WHERE id = ?", (r["sticker_id"],)).fetchone()
    out: dict[str, Any] = {"sticker": {"name": s["name"] if s else "", "place": s["place"] if s else "", "kind": s["kind"] if s else "other",
                                       "problem": r["problem_key"]}, "report_count": r["report_count"]}
    if detail:
        rows = [x for x in reports_of(conn, r["id"]) if x["details"] or x["last4"] or x["photo_path"] or x["problem_key"] != r["problem_key"]]
        out["reports"] = [{"id": x["id"], "at": x["at"], "details": x["details"] or "", "lang": x["lang"], "problem": x["problem_key"],
                           "danger": bool(x["danger"]),
                           "phone_masked": "•••• " + x["last4"] if x["last4"] else None, "has_photo": bool(x["photo_path"])} for x in rows]
    return out


def photo(conn: sqlite3.Connection, draft_id: str, report_id: str, data_dir: Path) -> Path | None:
    r = conn.execute("SELECT photo_path FROM report_sticker_reports WHERE id = ? AND draft_id = ?", (report_id, draft_id)).fetchone()
    if r is None or not r["photo_path"]:
        return None
    try:
        p = image_intake.resolve_stored(_root(data_dir), r["photo_path"])
    except image_intake.StorePathError:
        return None
    return p if p.is_file() else None


def entity_for(conn: sqlite3.Connection, viewer: access.Viewer, r: Mapping[str, Any]) -> str | None:
    """The sticker's device, when THIS approver may read it (else the request names the equipment in words only)."""
    from . import device_context

    s = conn.execute("SELECT entity_id FROM report_stickers WHERE id = ?", (r["sticker_id"],)).fetchone()
    if s is None or not s["entity_id"] or device_context.readable_entity(conn, viewer.principal, s["entity_id"]) is None:
        return None
    return s["entity_id"]


def carry(conn: sqlite3.Connection, viewer: access.Viewer, r: Mapping[str, Any], ticket_id: str, now: str, data_dir: Path | None) -> None:
    """After a handler approved or merged: the further reporters' words as ONE internal, unverified note, and the photos as internal photos
    of the request. The files are copied; the draft's own copies go with its retention (a rolled-back approval loses nothing)."""
    rows = reports_of(conn, r["id"])
    def said(x: sqlite3.Row) -> str:
        label = "" if x["problem_key"] == r["problem_key"] else WORDS_HE.get(x["problem_key"], "")
        return ": ".join(w for w in (label, x["details"]) if w)

    more = [w for w in map(said, sorted(rows[1:], key=lambda x: not x["danger"])) if w]  # the note is cut at its length: danger first
    if more:
        store.insert_event(conn, ticket_id, "note", actor_kind="user", actor_user_id=viewer.uid, actor_name="", via="system",
                           body="\n".join(more)[: model.NOTE_MAX], data={"intake_draft": r["id"], "unverified": True}, at=now)
    if data_dir is None:
        return
    root = _root(data_dir)
    room = image_intake.PHOTOS_PER_TICKET - store.attachment_count(conn, ticket_id)
    for x in [x for x in rows if x["photo_path"]][: max(0, room)]:
        try:
            data = image_intake.resolve_stored(root, x["photo_path"]).read_bytes()
            folder = image_intake.confine(root, root / ticket_id)
            folder.mkdir(parents=True, exist_ok=True)
            rel = f"{ticket_id}/{secrets.token_hex(8)}.jpg"
            image_intake.write_atomic(image_intake.resolve_stored(root, rel), data)
        except (OSError, image_intake.StorePathError) as exc:
            log.warning("a report's photo was not carried to the request (%s)", type(exc).__name__)
            continue
        att = new_id()
        eid = store.insert_event(conn, ticket_id, "photo", actor_kind="user", actor_user_id=viewer.uid, actor_name="", via="system",
                                 data={"attachment_id": att, "unverified": True}, at=now)
        store.insert_attachment(conn, {"id": att, "ticket_id": ticket_id, "event_id": eid, "kind": "photo", "path": rel, "sha256": x["photo_sha256"],
                                       "bytes": x["photo_bytes"], "width": x["photo_width"], "height": x["photo_height"], "uploaded_by_kind": "user",
                                       "uploaded_by": viewer.uid, "visible_external": 0, "created_at": now})


def tell_reporters(conn: sqlite3.Connection, r: Mapping[str, Any], number: int, rt: Any | None) -> bool:
    """The one fixed message to the first REPLIES_PER_DRAFT numbers left with the draft, only after an approval; at most one a day to a number
    whatever was scanned (it may belong to somebody else), REPLIES_PER_DAY in all, and only in the send hours (hours.STICKER_REPLY: the outbox
    holds it; the number waits in memory, so a restart in the night drops the message). Nothing a reporter wrote is in it."""
    if rt is None or not intake.cfg(conn)["approval_reply"]:
        return False
    from .keyring import KEYS

    queued = False
    day = dt.datetime.now(UTC).date().isoformat()
    seen: set[str] = set()
    for x in reports_of(conn, r["id"]):
        if not x["phone"] or x["phone"] in seen:
            continue
        if len(seen) >= REPLIES_PER_DRAFT or _count(conn, "ticket_outbox WHERE idempotency_key LIKE ?", f"{hours.STICKER_REPLY}{day}:%") >= REPLIES_PER_DAY:
            break
        seen.add(x["phone"])
        try:
            _kid, key = KEYS.current(create=False)
            rt.enqueue(conn, purpose="intake_reply", channel="whatsapp", test_target=x["phone"], template_id=f"starter:intake_approved:{x['lang']}",
                       params={"number": str(number)}, idempotency_key=f"{hours.STICKER_REPLY}{day}:{keyed_hash(key, x['phone'])}")
            queued = True
        except Exception as exc:  # noqa: BLE001 - the request exists; a failed message never undoes an approval
            log.warning("sticker approval message not queued (%s)", type(exc).__name__)
    return queued


def decided(conn: sqlite3.Connection, draft_id: str) -> None:
    """The numbers served their purpose (or never will)."""
    conn.execute("UPDATE report_sticker_reports SET phone = NULL WHERE draft_id = ?", (draft_id,))


def _root(data_dir: Path) -> Path:
    return Path(data_dir) / "tickets"


def janitor(conn: sqlite3.Connection, now: dt.datetime, data_dir: Path | None) -> int:
    """Hourly, right after intake.janitor (it expires drafts and drops their text): the numbers of drafts nobody decided, then - with the
    draft's text - the words, the digits and the photos, then the rows of deleted drafts."""
    REFUSALS.flush(conn)
    n = conn.execute("UPDATE report_sticker_reports SET phone = NULL WHERE phone IS NOT NULL AND NOT EXISTS "
                     "(SELECT 1 FROM ticket_intake_drafts d WHERE d.id = draft_id AND d.state = 'open')").rowcount
    over = "NOT EXISTS (SELECT 1 FROM ticket_intake_drafts d WHERE d.id = draft_id AND d.text IS NOT NULL)"
    if data_dir is not None:
        for r in conn.execute(f"SELECT id, photo_path FROM report_sticker_reports WHERE photo_path IS NOT NULL AND {over}").fetchall():
            try:
                image_intake.remove_stored(_root(data_dir), r["photo_path"])
            except OSError as exc:
                log.warning("a report's photo was not removed (%s); the next step retries", type(exc).__name__)
                continue
            n += conn.execute("UPDATE report_sticker_reports SET photo_path = NULL, photo_sha256 = NULL WHERE id = ?", (r["id"],)).rowcount
    n += conn.execute(f"UPDATE report_sticker_reports SET details = NULL, last4 = NULL WHERE (details IS NOT NULL OR last4 IS NOT NULL) AND {over}").rowcount
    n += conn.execute("DELETE FROM report_sticker_reports WHERE photo_path IS NULL AND NOT EXISTS (SELECT 1 FROM ticket_intake_drafts d WHERE d.id = draft_id)").rowcount
    return n


def digits_of(phone: str) -> str | None:
    """The typed number as E.164 digits, None when empty; contacts.ContactInvalid when it is not a number."""
    return contacts.normalize_phone(phone)
