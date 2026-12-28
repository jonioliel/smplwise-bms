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
import secrets
import sqlite3
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Mapping

from ...audit import audit
from ...db import new_id
from ...errors import ApiError, field_error
from ...rbac import INSTALLATION
from ...test_reset import register_reset
from ..maintenance import access as maint
from . import access, contacts, create, danger_words, hours, image_intake, intake, intake_rules, links, model, store, store_stickers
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
PHONE_PER_HOUR = 6  # two neighbours with the same phone on the building's Wi-Fi are one "phone"
OPEN_PER_STICKER = 5
DRAFTS_PER_STICKER_DAY = 20
JOINS_PER_STICKER_DAY = 100
INSTALLATION_PER_HOUR = 60
INSTALLATION_PER_DAY = 200
INSTALLATION_OPEN = 200
# room above the sticker's caps that only a danger may use
DANGER_OPEN = 2
DANGER_DRAFTS_DAY = 5
DANGER_JOINS_DAY = 20
# serious drafts of the whole installation, counted apart from the ordinary ones: neither kind takes the room of the other
DANGER_PER_HOUR = 40
DANGER_PER_DAY = 120
DANGER_INSTALLATION_OPEN = 120
# ---- the message "your report was approved" (a typed number may belong to a stranger)
REPLIES_PER_DRAFT = 3
REPLIES_PER_DAY = 50
_REPLY_KEYS = (hours.STICKER_REPLY, hours.STICKER_REPLY_NOW)
# ---- one draft
REPORTS_WITH_TEXT = 20  # ordinary reports that brought words or a number; one with neither takes no place
DANGER_TEXTS = 60  # words of danger have REPORTS_WITH_TEXT places of their own and these; past them the report still counts and rings
PHOTOS_PER_DRAFT = 5
# ---- the ring limit (STICKER-RING-CAP-2830): counted in rows over a rolling night, whatever happened to the drafts. A report that may not ring is
# stored and marked as before; only its alert is an ordinary one. The numbers and their reasons: docs/changes/STICKER-RING-CAP-2830.md
NIGHT = dt.timedelta(hours=12)  # longer than any night of quiet hours, and midnight does not start it again
RING_AGAIN_MIN = 15  # between two rings of one sticker, whatever the problem
RINGS_PER_STICKER = 4
RINGS_FOR_OTHERS = 2  # above those, for reports from networks that did not ring at the sticker: at once, also within the quarter of an hour
# each is (usual, new): the second for the first ring of a sticker, and for a report from a network that did not ring at it. What is between the two is
# kept for them, so whoever used up the first does not silence somebody else
RINGS_PER_PHONE = (6, 8)
RINGS_PER_NETWORK = (8, 12)
RINGS_IN_ALL = (12, 24)
TOLD_AGAIN = dt.timedelta(hours=1)  # over a limit the staff is told of somebody new again after this
TOLD_SAME = dt.timedelta(hours=3)  # and of the same ones after this: another person on their network looks the same
TOLD_FREE = 2  # so many of these in the window at any time, of all the stickers; the next ones once in TOLD_AGAIN
Keys = tuple[str | None, str | None]  # who reported, for these limits: the phone, the network
STICKERS_LINK = "#/tickets/maintenance/tags"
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
# serious problems, each with its switches among the urgent kinds of the settings (intake_rules.URGENT_TYPES): urgent also without words while one of
# them is on, "high" in the queue when all are off. "Sparks or a burnt smell" is of two kinds: a burnt smell is a sign of fire in a written request too
URGENT_BY = {"between": ("U-trapped",), "sparks": ("U-electric", "U-fire"), "danger": ("U-marked",)}
SERIOUS = frozenset(URGENT_BY)
# STICKER-DANGER-ASK-2830 (the owner, 26.12): a serious problem without words of danger rings at night only after "is a person in danger now?" was
# answered yes. `intake.sticker_night_ring`: ask (default) | always (no question, every one rings) | never (no question, only words ring)
ANSWERS = ("yes", "unanswered", "no")  # the strongest first; NULL in a row: nobody asked
_SERIOUS_ROW = "(danger = 1 OR problem_key IN (" + ", ".join(f"'{k}'" for k in sorted(SERIOUS)) + "))"  # of a row; constants only
WORDS_HE = {
    "no_come": "לא מגיעה", "between": "נעצרת בין קומות", "door": "הדלת לא נסגרת", "noise": "רעש או רעידות", "light": "אין אור", "other": "משהו אחר",
    "no_open": "לא נפתח", "no_close": "לא נסגר", "slow": "נפתח לאט", "hit": "נפגע מרכב", "flicker": "האור מהבהב", "broken": "שבור",
    "no_power": "אין חשמל", "sparks": "ניצוצות או ריח שרוף", "leak": "נזילת מים", "no_water": "אין מים", "weak": "זרם חלש", "full": "מלא",
    "smell": "ריח רע", "dirty": "מלוכלך", "not_working": "לא עובד", "too_hot": "חם מדי", "too_cold": "קר מדי", "danger": "מסוכן",
}


def is_serious(conn: sqlite3.Connection, s: Mapping[str, Any], rep: "Report") -> bool:
    """A danger, by the problem or by the words: the windows of the public page do not refuse it, whatever the switches say."""
    return rep.problem in SERIOUS or _danger(conn, s["kind"], rep.details)


def _danger(conn: sqlite3.Connection, kind: str, words: str) -> bool:
    """The shared words of danger (danger_words, also while the classifier is off), as the switches of the settings say, and the installation's own
    urgent words. Words that cannot be read are a danger."""
    if not words:
        return False
    try:
        return danger_words.is_danger(kind, words, intake.danger_off(conn)) or "safety" in intake_rules.suggest(words, intake.build_lexicon(conn))["flags"]
    except Exception as exc:  # noqa: BLE001 - as `intake.suggestion_for`: never the text in the log
        log.error("the words of a report could not be read, taken as a danger (%s)", type(exc).__name__)
        return True


def _switch_on(conn: sqlite3.Connection, problem: str) -> bool:
    """Not a serious problem, or one with a switch among the urgent kinds that is on."""
    return problem not in SERIOUS or not intake.danger_off(conn).issuperset(URGENT_BY[problem])


def _urgent(conn: sqlite3.Connection, kind: str, rep: "Report") -> bool:
    """May ring at any hour (within the ring limit): a yes to the question where it is asked, a serious problem where the setting rings for every one -
    unless every switch of the problem is off - or words of danger."""
    always = rep.problem in SERIOUS and intake.cfg(conn)["sticker_night_ring"] == "always" and _switch_on(conn, rep.problem)
    return always or _answer(conn, kind, rep) == "yes" or _danger(conn, kind, rep.details)


def _answer(conn: sqlite3.Connection, kind: str, rep: "Report") -> str | None:
    """The answer about a person in danger, where the settings ask now. Any other one is kept for the handler to read and decides nothing."""
    return rep.in_danger if rep.problem in asked_about(conn, kind) else None


def asked_about(conn: sqlite3.Connection, kind: str) -> list[str]:
    """The problems of this equipment for which the page asks "is a person in danger now?"."""
    if intake.cfg(conn)["sticker_night_ring"] != "ask":
        return []
    return [p for p in PROBLEMS.get(kind, PROBLEMS["other"]) if p in SERIOUS and _switch_on(conn, p)]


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
    dept = store_stickers.department(conn, r["department_id"])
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
    depts = store_stickers.active_departments(conn)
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
    found = store_stickers.department(conn, dept)
    if found is None or not found["active"]:
        raise _invalid("department_id", "unknown")
    if cat and not store_stickers.category_fits(conn, cat, dept):
        raise _invalid("category_id", "unknown")
    if entity and device_context.readable_entity(conn, viewer.principal, entity) is None:
        raise _invalid("entity_id", "unknown")  # an unreadable device is unknown, never forbidden
    if loc and not store_stickers.location_active(conn, loc):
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
    intake.end_many(viewer.conn, _many_key(sticker_id))  # whoever sent them has a dead code: the new one starts with all its rings
    viewer.conn.execute("DELETE FROM report_sticker_rings WHERE sticker_id = ? AND kind != 'full'", (sticker_id,))
    _audit(viewer, "replace", sticker_id, rid)
    return _out(viewer.conn, _row(viewer.conn, sticker_id))


def switch(viewer: maint.Viewer, sticker_id: str, on: bool, rid: str | None) -> dict[str, Any]:
    require_manager(viewer)
    r = _row(viewer.conn, sticker_id)
    if (r["disabled_at"] is None) != on:
        viewer.conn.execute("UPDATE report_stickers SET disabled_at = ? WHERE id = ?", (None if on else _now(), sticker_id))
        if not on:
            _forget(r["code_hash"])
            intake.end_many(viewer.conn, _many_key(sticker_id))
        _audit(viewer, "on" if on else "off", sticker_id, rid)
    return _out(viewer.conn, _row(viewer.conn, sticker_id))


def remove(viewer: maint.Viewer, sticker_id: str, rid: str | None) -> dict[str, Any]:
    """Final: the code is erased from the row (its past reports keep their name until their own retention ends)."""
    require_manager(viewer)
    r = _row(viewer.conn, sticker_id)
    viewer.conn.execute("UPDATE report_stickers SET removed_at = ?, code = NULL, code_hash = NULL WHERE id = ?", (_now(), sticker_id))
    _forget(r["code_hash"])
    intake.end_many(viewer.conn, _many_key(sticker_id))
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
    r = store_stickers.sticker_by_code(conn, code_hash)
    if r is None or not on or r["disabled_at"] or r["removed_at"] or not r["dept_active"]:
        return None
    return dict(r)


def help_of(conn: sqlite3.Connection, s: Mapping[str, Any]) -> dict[str, Any]:
    """What a refusal of a live sticker carries: enough for the page to say "press the bell" and to offer the number, also when it never got the
    card. Both are in the card."""
    from . import settings_doc

    return {"kind": s["kind"], "emergency_phone": settings_doc.read(conn)["intake"]["sticker_emergency_phone"]}


def card(conn: sqlite3.Connection, s: Mapping[str, Any]) -> dict[str, Any]:
    """Everything the page may know (contract section 3). An allow-list: a new column never reaches it by itself."""
    from . import brand, settings_doc

    pub = brand.public_brand(conn)
    doc = settings_doc.read(conn)
    return {"organization": pub.get("organization") or "", "logo": pub.get("logo"), "theme": doc["public"].get("theme", "light"),
            "name": s["name"], "place": s["place"], "kind": s["kind"], "problems": list(PROBLEMS.get(s["kind"], PROBLEMS["other"])),
            "emergency_phone": doc["intake"]["sticker_emergency_phone"], "ask_danger": asked_about(conn, s["kind"])}


def problem_ok(s: Mapping[str, Any], problem: str) -> bool:
    return problem in PROBLEMS.get(s["kind"], PROBLEMS["other"])


def _open_same(conn: sqlite3.Connection, s: Mapping[str, Any], problem: str) -> sqlite3.Row | None:
    if problem == "other":
        return None
    return store_stickers.open_draft(conn, s["id"], problem)


def _open_request(conn: sqlite3.Connection, s: Mapping[str, Any], problem: str, now: dt.datetime) -> sqlite3.Row | None:
    """A request a person already opened from this sticker and problem in the last KNOWN_DAYS, still being handled."""
    if problem == "other":
        return None
    return store_stickers.handled_request(conn, s["id"], problem, iso_s(now - dt.timedelta(days=KNOWN_DAYS)))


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
    in_danger: str | None = None  # yes | no | None: no answer came


@dataclass(frozen=True)
class Stored:
    kept_photo: bool  # else the caller deletes the file
    opened: bool  # a new draft
    joined: bool = False  # a row beside an open one
    wrote_in: str | None = None  # the draft where it took a place of the ordinary words
    again: bool = False  # stored before under the same request id; `had_photo`: with its photo. `kept_photo`: the photo came now
    had_photo: bool = False


def _count(conn: sqlite3.Connection, sql: str, *args: Any) -> int:
    return int(conn.execute(f"SELECT COUNT(*) FROM {sql}", args).fetchone()[0])


def submit(conn: sqlite3.Connection, code_hash: str, rep: Report, image: StoredImage | None, now: dt.datetime, *, may_open: bool = True,
           may_keep: bool = True, may_write: Callable[[str], bool] = lambda _draft_id: True, who: Keys = (None, None)) -> Stored:
    """Store one report: join the open draft of the same problem, or open a new draft. `may_open` false: the client network opened its part of the
    drafts already, serious ones too; `may_keep` false: it filled its part of the sticker's joined reports, and the next ones are only counted;
    `may_write` of a draft false: it filled its part of the ordinary words there; `who` tells phones and networks apart for the ring limit. Without room for a new
    draft a report joins any open one of the sticker, so a full sticker still takes reports;
    a danger that has none to join opens one whatever the caps say (so at most one a sticker). Raises Gone, and Full for an ordinary report that
    has no draft to join. The caller holds the write transaction, so two reports at once are judged in turn."""
    s = lookup(conn, code_hash)
    if s is None:
        raise Gone()  # turned off while the photo travelled
    before = conn.execute("SELECT id, draft_id, photo_path FROM report_sticker_reports WHERE sticker_id = ? AND client_request_id = ?",
                          (s["id"], rep.client_request_id)).fetchone()
    if before is not None:  # its words are here; a photo that did not arrive then is added once, while the draft waits and has room
        had = before["photo_path"] is not None
        keep = image is not None and not had and store_stickers.is_open(conn, before["draft_id"]) and _photo_room(conn, before["draft_id"])
        if image is not None and keep:
            conn.execute("UPDATE report_sticker_reports SET photo_path = ?, photo_sha256 = ?, photo_bytes = ?, photo_width = ?, photo_height = ? WHERE id = ?",
                         (image.rel_path, image.sha256, image.bytes, image.width, image.height, before["id"]))
        return Stored(keep, False, again=True, had_photo=had)
    at, day, hour = iso_s(now), iso_s(now - dt.timedelta(days=1)), iso_s(now - dt.timedelta(hours=1))
    danger = _urgent(conn, s["kind"], rep)
    serious = danger or rep.problem in SERIOUS
    draft = _open_same(conn, s, rep.problem) if rep.mode == "join" else None
    if draft is None and (not may_open or _no_room(conn, s["id"], day, hour, serious)):
        draft = _open_same(conn, s, rep.problem) or store_stickers.any_open_draft(conn, s["id"])
        if draft is None and not serious:
            raise Full(1200)
    did = draft["id"] if draft is not None else _open_draft(conn, s, rep, now, danger, who)
    keep = image is not None and _photo_room(conn, did)
    if serious:
        room = _count(conn, f"report_sticker_reports WHERE draft_id = ? AND {_SERIOUS_ROW} AND details IS NOT NULL", did) < REPORTS_WITH_TEXT + DANGER_TEXTS
        room_for_phone = _count(conn, f"report_sticker_reports WHERE draft_id = ? AND {_SERIOUS_ROW} AND last4 IS NOT NULL", did) < REPORTS_WITH_TEXT
    else:
        room = room_for_phone = may_write(did) and _count(
            conn, f"report_sticker_reports WHERE draft_id = ? AND NOT {_SERIOUS_ROW} AND (details IS NOT NULL OR last4 IS NOT NULL)", did) < REPORTS_WITH_TEXT
    words = rep.details if room else ""
    verdict = _ring_verdict(conn, s, did, who, now) if draft is not None and danger else ""
    rang = verdict == "ring"
    # past the reports of a day a danger still keeps its words once in a quarter of an hour, also when it may not ring
    fresh = rang or (danger and not _count(conn, "report_sticker_reports WHERE sticker_id = ? AND danger = 1 AND at > ?", s["id"],
                                           iso_s(now - dt.timedelta(minutes=RING_AGAIN_MIN))))
    if draft is not None and not fresh and (not may_keep or _count(conn, "report_sticker_reports WHERE sticker_id = ? AND opened = 0 AND at >= ?", s["id"], day) >= (
            JOINS_PER_STICKER_DAY + (DANGER_JOINS_DAY if serious else 0))):
        _joined(conn, draft, danger, False, at, new=verdict == "wait")  # past the cap a report is counted and takes no row
        _tell_limit(conn, s, did, verdict)
        return Stored(False, False)
    phone = rep.phone if room_for_phone else None
    if phone is None and rep.phone and intake.cfg(conn)["sticker_reply_to"] == "all":  # no more numbers than a day may write to
        phone = rep.phone if _count(conn, "report_sticker_reports WHERE draft_id = ? AND phone IS NOT NULL", did) < REPLIES_PER_DAY else None
    conn.execute("INSERT INTO report_sticker_reports(id, sticker_id, draft_id, client_request_id, problem_key, opened, danger, rang, in_danger, details, phone, last4, lang, "
                 "photo_path, photo_sha256, photo_bytes, photo_width, photo_height, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                 (new_id(), s["id"], did, rep.client_request_id, rep.problem, 0 if draft is not None else 1, int(danger), int(rang),
                  rep.in_danger or ("unanswered" if rep.problem in asked_about(conn, s["kind"]) else None), words or None, phone, phone[-4:] if phone else None,
                  rep.lang, *((image.rel_path, image.sha256, image.bytes, image.width, image.height) if keep else (None,) * 5), at))
    if draft is not None:
        _joined(conn, draft, danger, rang, at, new=verdict in ("ring", "wait"))
        _tell_limit(conn, s, did, verdict)
    REFUSALS.flush(conn)
    return Stored(keep, draft is None, draft is not None, did if room and not serious and (words or phone) else None)


def _photo_room(conn: sqlite3.Connection, draft_id: str) -> bool:
    return _count(conn, "report_sticker_reports WHERE draft_id = ? AND photo_path IS NOT NULL", draft_id) < PHOTOS_PER_DRAFT


def _no_room(conn: sqlite3.Connection, sticker_id: str, day: str, hour: str, serious: bool) -> bool:
    a, b = (DANGER_DRAFTS_DAY, DANGER_OPEN) if serious else (0, 0)
    in_hour, in_day, waiting = (DANGER_PER_HOUR, DANGER_PER_DAY, DANGER_INSTALLATION_OPEN) if serious else (INSTALLATION_PER_HOUR, INSTALLATION_PER_DAY, INSTALLATION_OPEN)
    opened = f"report_sticker_reports WHERE opened = 1 AND {'' if serious else 'NOT '}{_SERIOUS_ROW} AND at >= ?"
    return (_count(conn, "report_sticker_reports WHERE sticker_id = ? AND opened = 1 AND at >= ?", sticker_id, day) >= DRAFTS_PER_STICKER_DAY + a
            or store_stickers.open_drafts(conn, sticker_id) >= OPEN_PER_STICKER + b
            or store_stickers.open_drafts_like(conn, _SERIOUS_ROW, serious) >= waiting
            or _count(conn, opened, hour) >= in_hour
            or _count(conn, opened, day) >= in_day)


def _many_key(sticker_id: str) -> str:
    return f"ticket-intake-stickers:{sticker_id}"


_FULL_KEY = "ticket-intake-stickers-all"


def _ring_verdict(conn: sqlite3.Connection, s: Mapping[str, Any], draft_id: str, who: Keys, now: dt.datetime, waits: int | None = None) -> str:
    """The ring limit, for one report of danger: `ring` - it rings, and is counted here | `many`, `full` - over the limit of the sticker, or of the phone, the
    network or all the stickers, and the staff is told of it now | `wait` - its sticker rang a moment ago, or the staff was told a moment ago: kept, and judged
    again every minute (`ring_waiting`), so no danger ends in silence | `waiting` - as `wait`, and its draft waits already | `told` - the staff was told since
    it began to wait. Somebody else than those who rang at the sticker does not wait while a ring for others is left. `waits`: the row that is judged again.
    The caller holds the write transaction, so two reports at once are judged in turn."""
    last = conn.execute("SELECT * FROM report_sticker_rings WHERE at > ? ORDER BY id", (iso_s(now - NIGHT),)).fetchall()
    rings = [r for r in last if r["kind"] == "ring"]
    here = [r for r in last if r["sticker_id"] == s["id"]]
    mine = [r for r in here if r["kind"] == "ring"]
    phone, net = who

    def note(kind: str, other: bool = False) -> str:
        conn.execute("INSERT INTO report_sticker_rings(sticker_id, draft_id, phone_key, net_key, kind, other, at) VALUES (?,?,?,?,?,?,?)",
                     (s["id"], draft_id, phone, net, kind, int(other), iso_s(now)))
        return kind

    def wait() -> str:
        """One row for a draft, until the next ring or alert that may be for it."""
        seen = max((r["id"] for r in last if r["kind"] == "full" or (r["sticker_id"] == s["id"] and r["kind"] in ("ring", "many"))), default=0)
        return "waiting" if waits is not None or any(r["draft_id"] == draft_id and r["kind"] == "wait" and r["id"] > seen for r in here) else note("wait")

    others = sum(r["other"] for r in mine)
    stranger = bool(mine) and net is not None and all(r["net_key"] != net for r in mine)
    kept = stranger and others < RINGS_FOR_OTHERS
    new = not mine or stranger
    full = (len(rings) >= RINGS_IN_ALL[new] or (phone is not None and sum(r["phone_key"] == phone for r in rings) >= RINGS_PER_PHONE[new])
            or (net is not None and sum(r["net_key"] == net for r in rings) >= RINGS_PER_NETWORK[new]))
    if mine and mine[-1]["at"] > iso_s(now - dt.timedelta(minutes=RING_AGAIN_MIN)):
        if kept and not full:
            return note("ring", other=True)
        return wait()
    told = [r for r in last if r["kind"] in ("many", "full")]

    def tell(kind: str, same: bool, before: list[sqlite3.Row]) -> str:
        """Once, and again after a while; of all the stickers together at most once an hour after the first ones. Until then it waits."""
        if waits is not None and any(r["id"] > waits for r in before):
            return "told"
        since, hour = iso_s(now - (TOLD_SAME if same else TOLD_AGAIN)), iso_s(now - TOLD_AGAIN)
        if any(r["at"] > since for r in before) or (len(told) >= TOLD_FREE and any(r["at"] > hour for r in told)):
            return wait()
        return note(kind)

    usual = len(mine) - others < RINGS_PER_STICKER
    if not usual and not kept:
        many = [r for r in here if r["kind"] == "many"]
        return tell("many", not stranger or any(r["net_key"] == net for r in many), many)
    if full:
        return tell("full", not new, [r for r in told if r["kind"] == "full"])
    return note("ring", other=not usual)


def rings_wait(conn: sqlite3.Connection) -> bool:
    """One short read, for the worker's minute: an installation where nothing waits never takes the write lock for it."""
    return conn.execute("SELECT 1 FROM report_sticker_rings WHERE kind = 'wait' LIMIT 1").fetchone() is not None


def ring_waiting(conn: sqlite3.Connection, now: dt.datetime) -> int:
    """The dangers that wait (`_ring_verdict`), judged again: how many rang. One ring, or one alert about many reports, is for all that wait at the sticker.
    A decision about the draft that rang does not silence the others; a draft that was decided meanwhile does not ring."""
    if not is_on(conn):
        conn.execute("DELETE FROM report_sticker_rings WHERE kind = 'wait'")
        return 0
    n = 0
    for r in conn.execute("SELECT * FROM report_sticker_rings WHERE kind = 'wait' ORDER BY id").fetchall():
        sid, did = r["sticker_id"], r["draft_id"]
        rang = conn.execute("SELECT 1 FROM report_sticker_rings WHERE kind = 'ring' AND sticker_id = ? AND id > ?", (sid, r["id"])).fetchone()
        s = conn.execute("SELECT id, name FROM report_stickers WHERE id = ? AND disabled_at IS NULL AND removed_at IS NULL", (sid,)).fetchone()
        verdict = ""
        if s is not None and not rang and store_stickers.is_open(conn, did):
            verdict = _ring_verdict(conn, s, did, (r["phone_key"], r["net_key"]), now, r["id"])
            if verdict == "waiting":
                continue
        conn.execute("DELETE FROM report_sticker_rings WHERE id = ?", (r["id"],))
        if verdict == "ring":
            intake.notify_danger(conn, did, sticker=True)
            n += 1
        if s is not None:
            _tell_limit(conn, s, did, verdict)
    return n


def _tell_limit(conn: sqlite3.Connection, s: Mapping[str, Any], draft_id: str, verdict: str) -> None:
    """After the draft's own alert, which says whom of the managers it reached already. The name is the manager's own words, never a reporter's."""
    if verdict == "many":
        intake.notify_many(conn, draft_id, _many_key(s["id"]), f"ריבוי דיווחים מהמדבקה {s['name']}", MANY_BODY, STICKERS_LINK)
    elif verdict == "full":
        intake.notify_many(conn, draft_id, _FULL_KEY, "ריבוי דיווחי סכנה ממדבקות", FULL_BODY, STICKERS_LINK)


MANY_BODY = ("דיווחי סכנה נוספים ממנה נכנסים לתור הפניות, ורובם לא יצלצלו בשעות הקרובות. כדאי לבדוק את התור. "
             "אם הדיווחים אינם אמיתיים, אפשר לכבות את המדבקה בתחזוקה, תגי QR/NFC.")
FULL_BODY = ("דיווחי סכנה נוספים נכנסים לתור הפניות, וחלקם לא יצלצלו בשעות הקרובות. כדאי לבדוק את התור עכשיו. "
             "אם הדיווחים אינם אמיתיים, אפשר לכבות את המדבקות בתחזוקה, תגי QR/NFC.")


def _open_draft(conn: sqlite3.Connection, s: Mapping[str, Any], rep: Report, now: dt.datetime, danger: bool, who: Keys) -> str:
    label = WORDS_HE[rep.problem]
    body = f"{label}\n{rep.details}" if rep.details else label
    sug = _suggestion(conn, s, label, body)
    if danger and "safety" not in sug["flags"]:
        sug["flags"] = [*sug["flags"], "safety"]
        sug["urgency"] = {"value": "urgent", "confidence": "high", "evidence": []}
    if rep.problem in SERIOUS and not danger and _switch_on(conn, rep.problem):
        # nobody said that a person is in danger: an ordinary alert (the label's own words are no report of it). It keeps its place in the queue
        # until somebody says that nobody is
        sug["flags"] = [f for f in sug["flags"] if f != "safety"]
        sug["urgency"] = {"value": "high" if _answer(conn, s["kind"], rep) == "no" else "urgent", "confidence": "medium", "evidence": []}
    elif rep.problem in SERIOUS and sug["urgency"]["value"] != "urgent":
        sug["urgency"] = {"value": "high", "confidence": "medium", "evidence": []}
    known = _open_request(conn, s, rep.problem, now)
    did, at = new_id(), iso_s(now)
    store_stickers.insert_draft(conn, draft_id=did, at=at, text=body, suggestion=intake._dumps(sug), urgency=sug["urgency"]["value"], flags=intake._dumps(sug["flags"]),
                                sticker_id=s["id"], problem=rep.problem, related_ticket_id=known["ticket_id"] if known else None)
    verdict = _ring_verdict(conn, s, did, who, now) if "safety" in sug["flags"] else ""
    intake._notify_new(conn, did, sug, rings=verdict == "ring", sticker=True)
    _tell_limit(conn, s, did, verdict)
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
    active = s["location_id"] and store_stickers.location_active(conn, s["location_id"])
    sug["location"] = {"value": s["location_id"] if active else None, "confidence": "high" if active else "none", "evidence": []}
    sug["department_id"] = s["department_id"]
    sug["title"], sug["title_short"] = f"{s['name']}: {label}"[: model.TITLE_MAX], False
    return sug


def _joined(conn: sqlite3.Connection, draft: sqlite3.Row, danger: bool, rang: bool, at: str, *, new: bool = False) -> None:
    """Count, time - and danger. The draft's text and `revision` stay: otherwise a flood of joins would refuse every decision a handler makes,
    and he would approve words he never saw. The joined words are listed beside the draft. Only a danger that rings, or is the first to wait for its
    ring, moves the revision (`new`): whoever decides without having seen it is asked to look again, and the ring limit keeps that rare."""
    store_stickers.count_join(conn, draft["id"], at)
    if not danger:
        return
    flags = json.loads(draft["flags"] or "[]")
    if "safety" not in flags:
        store_stickers.mark_urgent(conn, draft["id"], intake._dumps([*flags, "safety"]))
    if new:
        store_stickers.moved(conn, draft["id"])
    if rang:
        intake.notify_danger(conn, draft["id"], sticker=True)  # its own alert: the "new draft" one is still open and would swallow it


# ---------------------------------------------------------------- the queue's side (called by intake.py for a draft of channel `sticker`)


def reports_of(conn: sqlite3.Connection, draft_id: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM report_sticker_reports WHERE draft_id = ? ORDER BY at, rowid", (draft_id,)).fetchall()


def view(conn: sqlite3.Connection, r: Mapping[str, Any], *, detail: bool) -> dict[str, Any]:
    s = conn.execute("SELECT id, name, place, kind FROM report_stickers WHERE id = ?", (r["sticker_id"],)).fetchone()
    said = dict.fromkeys(ANSWERS, 0) | {k: n for k, n in conn.execute(
        "SELECT in_danger, COUNT(*) FROM report_sticker_reports WHERE draft_id = ? AND in_danger IS NOT NULL GROUP BY in_danger", (r["id"],))}
    out: dict[str, Any] = {"sticker": {"name": s["name"] if s else "", "place": s["place"] if s else "", "kind": s["kind"] if s else "other",
                                       "problem": r["problem_key"], "in_danger": next((k for k in ANSWERS if said[k]), None)}, "report_count": r["report_count"]}
    if detail:
        every = reports_of(conn, r["id"])
        rows = [x for x in every if x["details"] or x["last4"] or x["photo_path"] or x["problem_key"] != r["problem_key"]]
        out["reports"] = [{"id": x["id"], "at": x["at"], "details": x["details"] or "", "lang": x["lang"], "problem": x["problem_key"],
                           "danger": bool(x["danger"]), "in_danger": x["in_danger"],
                           "phone_masked": "•••• " + x["last4"] if x["last4"] else None, "has_photo": bool(x["photo_path"])} for x in rows]
        out["danger_answers"] = said  # of every report, also of one that brought nothing else and is not listed
        # further reports of danger that brought no words, or came past DANGER_TEXTS; a yes is counted above
        out["danger_more"] = sum(x["danger"] for x in every if x not in rows and not x["opened"] and x["in_danger"] != "yes")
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
    """The one fixed message to the numbers left with the draft, only after an approval. A number may belong to somebody else, so in every case:
    at most one a day to a number whatever was scanned, REPLIES_PER_DAY in all, and nothing a reporter wrote is in it. `intake.sticker_reply_to`:
    "first3" - the first REPLIES_PER_DRAFT numbers, held by the outbox until the send hours (hours.STICKER_REPLY; the number waits in memory, so a
    restart in the night drops the message); "all" - every number, at once."""
    c = intake.cfg(conn)
    if rt is None or not c["approval_reply"]:
        return False
    from .keyring import KEYS

    every = c["sticker_reply_to"] == "all"
    queued = False
    day = dt.datetime.now(UTC).date().isoformat()
    phones = list(dict.fromkeys(x["phone"] for x in reports_of(conn, r["id"]) if x["phone"]))
    lang = {x["phone"]: x["lang"] for x in reversed(reports_of(conn, r["id"]))}
    for phone in phones if every else phones[:REPLIES_PER_DRAFT]:
        if store_stickers.messages_starting(conn, *(f"{p}{day}:" for p in _REPLY_KEYS)) >= REPLIES_PER_DAY:
            break
        try:
            _kid, key = KEYS.current(create=False)
            tail = f"{day}:{keyed_hash(key, phone)}"
            if store_stickers.message_exists(conn, *(p + tail for p in _REPLY_KEYS)):
                continue  # written to today, perhaps under the other setting
            rt.enqueue(conn, purpose="intake_reply", channel="whatsapp", test_target=phone, template_id=f"starter:intake_approved:{lang[phone]}",
                       params={"number": str(number)}, idempotency_key=_REPLY_KEYS[every] + tail)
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
    _forget_rings(conn, now)
    n = conn.execute("UPDATE report_sticker_reports SET phone = NULL WHERE phone IS NOT NULL AND "
                     f"NOT {store_stickers.DRAFT_OPEN}").rowcount
    over = f"NOT {store_stickers.DRAFT_HAS_TEXT}"
    if data_dir is not None:
        for r in conn.execute(f"SELECT id, photo_path FROM report_sticker_reports WHERE photo_path IS NOT NULL AND {over}").fetchall():
            try:
                image_intake.remove_stored(_root(data_dir), r["photo_path"])
            except OSError as exc:
                log.warning("a report's photo was not removed (%s); the next step retries", type(exc).__name__)
                continue
            n += conn.execute("UPDATE report_sticker_reports SET photo_path = NULL, photo_sha256 = NULL WHERE id = ?", (r["id"],)).rowcount
    n += conn.execute(f"UPDATE report_sticker_reports SET details = NULL, last4 = NULL WHERE (details IS NOT NULL OR last4 IS NOT NULL) AND {over}").rowcount
    n += conn.execute(f"DELETE FROM report_sticker_reports WHERE photo_path IS NULL AND NOT {store_stickers.DRAFT_EXISTS}").rowcount
    return n


def _forget_rings(conn: sqlite3.Connection, now: dt.datetime) -> None:
    """The rows past the window; what the staff was told ends quietly with its row."""
    over = iso_s(now - NIGHT)
    ended = conn.execute("SELECT DISTINCT sticker_id, kind FROM report_sticker_rings WHERE at <= ? AND kind IN ('many', 'full')", (over,)).fetchall()
    conn.execute("DELETE FROM report_sticker_rings WHERE at <= ? AND kind != 'wait'", (over,))  # what waits ends in `ring_waiting`
    for r in ended:  # unless it was told again since
        if r["kind"] == "many":
            if not conn.execute("SELECT 1 FROM report_sticker_rings WHERE kind = 'many' AND sticker_id = ?", (r["sticker_id"],)).fetchone():
                intake.end_many(conn, _many_key(r["sticker_id"]))
        elif not conn.execute("SELECT 1 FROM report_sticker_rings WHERE kind = 'full'").fetchone():
            intake.end_many(conn, _FULL_KEY)


def digits_of(phone: str) -> str | None:
    """The typed number as E.164 digits, None when empty; contacts.ContactInvalid when it is not a number."""
    return contacts.normalize_phone(phone)
