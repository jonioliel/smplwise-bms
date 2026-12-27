"""TENANTS-FILE-2690: the resident file and the apartment file (design docs/changes/CR-TENANTS-2690.md sections 2.1, 5.1, 6, 7.3, 8.1 and
13 "Resident file"). No table of its own and no migration: the file reads what the other rows own.

The six parts, in the change request's order (registry.FILE_PART_IDS):
* `details` - the card's change history: the activity rows of the card's own life (created, edited, moved, removed, consent), each
  with who, when and "from -> to" as the core wrote it (content-free: a changed number is its last two digits). Registered here.
* `inquiries` - row INBOX's part (its own scope: an inquiry only for those it was addressed to). Each inquiry carries the ticket it
  became, read from the tickets module (number and live state) - only while the tickets module is on; while it is off the part shows
  inquiries only and nothing of a ticket (the standing rule: no ticket action, no ticket trace, while the tickets module is off).
* `access` - the empty state until the door phase (phase 1B), and the hidden-value mechanism: `HIDDEN_VALUES` is the registry a later
  phase fills (`"code"`: the door code, read from the door system); a value is never part of a page, only of a logged reveal.
  Registered here.
* `payments` - row PAY's part (the permission, then the committee setting `committee.payments`; the payments tab of the building).
* `messages` - row MSG's part (delivery and read times per resident only where `messages.receipts` gives names to this reader).
* `activity` - the activity log of the card in both directions (the resident's own actions and those of the management and the
  system), with the filters `who` and `topic`. Registered here.

Who sees what (`level`): the full file to a holder of `tenants.file` on the building who is not bound by the committee settings (the
management, the system administrator); a committee-bound caller sees the level of the building's `committee.file`: `basic` = the
card (name, apartment, role; the number per `committee.phones`) and the inquiries addressed to the committee; `with_payments` = the
same and the payments (while `committee.payments` lets this caller see them); `full` = all six parts. Inside every part the part's
own rules hold. For a committee-bound caller the reveals and exports in the activity log stay the management's, and so do the
history rows below `full`. Nothing here is cached beyond one request: a setting turned off takes the data away on the next one.

Paging: every part answers `offset` / `limit` (at most `PAGE_MAX`) with its `total`; the parts of the other rows are drained through
their own cursors, to the end, and sliced here, so the card file and the apartment file page alike. The apartment
file is the union of its residents' parts (every row says whose it is), plus the unit's own rows in `details` and `activity`.

Reveals and exports are logged by the router BEFORE anything leaves (activity `reveal.code` / `file.exported`, sensitive; the activity
writer mirrors both to the installation's audit log), each exactly once.

Round 2 (the security and privacy review of 16.12):
* F1 - the history and the activity log hold only the rows of buildings where this viewer has the full file, each judged by that
  building's own rules; a row's references (an inquiry's subject, a title, an apartment's label) come only from those buildings.
* F2 / F7 - one per-user window for every reveal (the core's number, the file's hidden values) and one for exports: the mechanism and
  the value of the search by a whole number (`residents.NumberSearches`, `privacy.phone_search_per_minute` a minute); past it the
  router answers 429 `rate_limited` with a sentence that says when to try again. A refused reveal or export logs nothing.
* F3 - the history of an erased (purged) card says which field changed and nothing more, also for rows written before the erasure.
* F4 - a committee-bound viewer sees no `privacy.*` row. F5 - no ticket row while the tickets module is off.
* F6 - the apartment file shows removed residents (their rows and names) to the management only (`Subject(former=...)`).
* I1 - the export names a staff member only to a viewer who holds `tenants.manage` on the building."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
import threading
from collections.abc import Callable, Iterator
from typing import Any

from ...i18n import Msg, register, t
from ..default_names import lang_of
from . import activity, registry
from . import gate_payments as gp
from .access import Viewer
from .document_rules import MESSAGE_SEEN
from .gate_unit_names import UnitNames, names as unit_words, pick, unit_names
from .model import COMMITTEE, FILE, MANAGE
from .residents import NumberSearches

PARTS: tuple[str, ...] = registry.FILE_PART_IDS
LEVEL_PARTS: dict[str, tuple[str, ...]] = {
    "basic": ("details", "inquiries"),
    "with_payments": ("details", "inquiries", "payments"),
    "full": PARTS,
}
PAGE_DEFAULT, PAGE_MAX = 8, 50
LOG_READ = 500         # the rows of the activity log that an export reads at a time
HIDE_AFTER_S = 20      # "show" reveals for seconds (CR section 6: codes in the file)
INBOX, INBOX_COMMITTEE = "tenants.inbox", "tenants.inbox.committee"
HISTORY_ACTIONS: tuple[str, ...] = ("card.created", "card.updated", "card.moved", "card.removed", "card.purged", "consent.changed")
UNIT_HISTORY_ACTIONS: tuple[str, ...] = ("unit.created", "unit.updated", "unit.merged", "unit.removed")
WHO: dict[str, str | None] = {"all": None, "resident": "resident", "management": "user", "system": "system"}
TOPICS: dict[str, tuple[str, ...]] = {
    "all": (),
    "card": ("card.", "consent.", "unit."),
    "app": ("pair.", "device.", "link."),
    "messages": ("message.", "document."),
    "inquiries": ("inquiry.",),
    "payments": ("payment.", "charge."),
    "privacy": ("reveal.", "file.", "privacy.", "search."),
}
SENSITIVE_PREFIXES: tuple[str, ...] = ("reveal.", "file.", "search.", "privacy.export")
# F4: what a committee-bound viewer never sees in the log (the reveals, the exports, the searches and the privacy requests stay the
# management's, whose tab the privacy requests are)
COMMITTEE_HIDDEN_PREFIXES: tuple[str, ...] = ("reveal.", "file.", "search.", "privacy.")
TICKET_ACTIONS: tuple[str, ...] = ("inquiry.to_ticket",)  # F5: a ticket's trace in the log - none while the tickets module is off
# F1: the building of a row - its own, else its unit's (a row written without one)
ROW_BUILDING = "COALESCE(a.building_id, (SELECT f.building_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE u.id = a.unit_id))"

# The hidden values of the access part: name -> provider(conn, card) -> the value or None. Empty in phase 1A (no door code is stored:
# owner answer to CR section 18 question 1); the door phase registers "code" here. A provider's value leaves only through a reveal.
HIDDEN_NAMES: tuple[str, ...] = ("code",)
HIDDEN_VALUES: dict[str, Callable[[sqlite3.Connection, dict[str, Any]], str | None]] = {}


class FileError(Exception):
    """A refusal of the file routes: status and code (the router words it)."""

    def __init__(self, status: int, code: str) -> None:
        super().__init__(code)
        self.status, self.code = status, code


# ---------------------------------------------------------------- the per-user windows of reveals and exports (review F2 / F7)

LIMIT_SETTING = "privacy.phone_search_per_minute"  # the value of the search by a whole number, a minute per user
WINDOWS: dict[str, str] = {"reveal": "tenants_reveals", "export": "tenants_file_exports"}  # the app's state, one store per kind
LIMIT_TEXTS: dict[str, tuple[str, str]] = {
    "reveal": ("יותר מדי הצגות של מספרי טלפון וקודים בזמן קצר. אפשר לנסות שוב בעוד {wait} שניות.",
               "Too many phone numbers and codes shown in a short time. Try again in {wait} seconds."),
    "export": ("יותר מדי ייצואים של תיקים בזמן קצר. אפשר לנסות שוב בעוד {wait} שניות.",
               "Too many file exports in a short time. Try again in {wait} seconds."),
}
register("tenants_file_limits", LIMIT_TEXTS)
_WINDOW_LOCK = threading.Lock()


def window(app: Any, kind: str) -> NumberSearches:
    """The app's store of one kind (`reveal`: the core's number and every hidden value; `export`: the card's and the apartment's)."""
    name = WINDOWS[kind]
    w = getattr(app.state, name, None)
    if w is None:
        with _WINDOW_LOCK:
            w = getattr(app.state, name, None)
            if w is None:
                w = NumberSearches()
                setattr(app.state, name, w)
    return w


def take(app: Any, v: Viewer, building_id: str, kind: str) -> int:
    """0 when this caller may (and it is counted), else the seconds to wait. Called right before the log row: a refused one logs nothing."""
    return window(app, kind).take(v.principal.user_id, int(v.setting(LIMIT_SETTING, building_id)))


def limit_msg(kind: str, wait: int) -> Msg:
    return t(f"tenants_file_limits.{kind}", wait=wait)


# ---------------------------------------------------------------- who sees what

def level(v: Viewer, building_id: str) -> str | None:
    """`full` / `with_payments` / `basic` for this caller on this building, None when the caller may not open a file there."""
    if v.sees_full_file(building_id):
        return "full"
    if v.committee_bound(building_id) and (v.holds(COMMITTEE, building_id) or v.holds(FILE, building_id)):
        lvl = v.committee_file(building_id)
        return lvl if lvl in LEVEL_PARTS else "basic"
    return None


def payments_visible(v: Viewer, building_id: str) -> bool:
    return gp.payments_on(v.conn, building_id, v.doc) and v.sees_payments(building_id)


def parts_for(v: Viewer, building_id: str, lvl: str) -> list[str]:
    return [p for p in LEVEL_PARTS[lvl] if p != "payments" or payments_visible(v, building_id)]


def tickets_on(conn: sqlite3.Connection) -> bool:
    from . import inquiries

    return inquiries.tickets_ready(conn)


# ---------------------------------------------------------------- the subject of a file

class Subject:
    """What one file is about: one card (`card` set) or one unit (all its residents). `cards` are the live cards whose rows the parts
    show, with their names; `event_cards` are every card id whose activity rows belong here (a removed resident's too)."""

    def __init__(self, conn: sqlite3.Connection, *, building_id: str, unit_id: str, card: dict[str, Any] | None = None,
                 former: bool = True) -> None:
        """`former`: whether the removed residents of a unit belong here (F6: the management's alone; the router decides)."""
        self.conn = conn
        self.building_id = building_id
        self.unit_id = unit_id
        self.card = card
        if card is not None:
            self.cards = [(card["id"], card["name"])]
            self.event_cards = [card["id"]]
        else:
            rows = conn.execute("SELECT id, name, removed_at FROM tenant_cards WHERE unit_id = ? ORDER BY created_at, id", (unit_id,)).fetchall()
            self.cards = [(r["id"], r["name"]) for r in rows if r["removed_at"] is None]
            self.event_cards = [r["id"] for r in rows if former or r["removed_at"] is None]
        self.names = dict(conn.execute(
            f"SELECT id, CASE WHEN purged_at IS NULL THEN name ELSE '' END FROM tenant_cards WHERE id IN ({','.join('?' * len(self.event_cards))})",
            self.event_cards).fetchall()) if self.event_cards else {}

    @property
    def is_unit(self) -> bool:
        return self.card is None


# ---------------------------------------------------------------- the parts of the other rows, drained and mapped

def _drain(conn: sqlite3.Connection, v: Viewer, part_id: str, card_id: str) -> list[dict[str, Any]]:
    fp = next((p for p in registry.file_parts() if p.id == part_id), None)
    if fp is None:
        return []
    out: list[dict[str, Any]] = []
    cursor: str | None = None
    read: set[str] = set()
    while True:  # EXPORTS-CUT-SILENT-2820: to the end - the total of the screen and the file that is given say all of it
        rows, cursor = fp.page(conn, v, card_id, cursor, 50)
        out.extend(rows)
        if not cursor or not rows or cursor in read:
            break
        read.add(cursor)
    return out


def _inquiry(r: dict[str, Any], show_ticket: bool) -> dict[str, Any]:
    t = r.get("ticket") if show_ticket else None
    return {"id": r["id"], "at": r.get("at"), "subject": r.get("subject") or "", "addressed_to": r.get("addressed_to") or "", "state": r.get("state") or "",
            "ticket": {"id": t["id"], "number": int(t.get("number") or 0), "status": str(t.get("status") or ""), "final": bool(t.get("final"))} if t else None}


def _payment(r: dict[str, Any], with_reporter: bool) -> dict[str, Any]:
    out = {"id": r["row_id"], "at": r.get("due_date"), "charge_id": r.get("charge_id"), "title": r.get("title") or "", "period": r.get("period") or "",
           "due_date": r.get("due_date") or "", "state": r.get("state") or "", "amount_minor": int(r.get("amount_minor") or 0),
           "currency": r.get("currency") or "", "means": r.get("means")}
    if with_reporter and "reported_by_card" in r:
        out["reported_by_card"] = bool(r["reported_by_card"])
    if r.get("unit_label"):  # TENANTS-MULTI-UNIT: the row's unit, when the card holds more than one
        out["unit_label"] = r["unit_label"]
        out["unit_name"] = r.get("unit_name")
    return out


def _message(r: dict[str, Any]) -> dict[str, Any]:
    return {"id": r["id"], "at": r.get("sent_at"), "title": r.get("title") or "", "urgent": bool(r.get("urgent")), "state": r.get("state") or "",
            "reach": r.get("reach"), "delivered_at": r.get("delivered_at"), "read_at": r.get("read_at"), "whatsapp": r.get("whatsapp")}


def _sorted(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Newest first by `at` (rows without a time last), stable."""
    return sorted(rows, key=lambda r: r.get("at") or "", reverse=True)


def borrowed_rows(v: Viewer, s: Subject, part_id: str) -> list[dict[str, Any]]:
    """Every row of a part of another row (inquiries, payments, messages) for this subject, mapped to the file's shape, newest first.
    The apartment file: the union of its residents' rows, each with its resident (a demand of the unit once; a message per resident)."""
    conn = s.conn
    show_ticket = tickets_on(conn) if part_id == "inquiries" else False
    seen: set[Any] = set()
    out: list[dict[str, Any]] = []
    for card_id, name in s.cards:
        for r in _drain(conn, v, part_id, card_id):
            if part_id == "inquiries":
                row, key = _inquiry(r, show_ticket), r["id"]
            elif part_id == "payments":
                row, key = _payment(r, not s.is_unit), r["row_id"]
            else:
                row, key = _message(r), (r["id"], card_id)
            if key in seen:
                continue
            seen.add(key)
            if s.is_unit:
                row = {**row, "card_id": card_id, "card_name": name}
            out.append(row)
    return _sorted(out)


# ---------------------------------------------------------------- the activity rows: details (history) and activity (the log)

def user_names(conn: sqlite3.Connection, user_ids: set[str]) -> dict[str, str]:
    if not user_ids:
        return {}
    ids = sorted(user_ids)
    rows = conn.execute(f"SELECT id, display_name, username FROM users WHERE id IN ({','.join('?' * len(ids))})", ids).fetchall()
    return {r["id"]: (r["display_name"] or r["username"] or "") for r in rows}


BILL_KEEPERS = {"electricity": "energy.bills", "water": "water.bills"}  # who keeps the bills of each kind, for the whole installation


def _building_rules(v: Viewer, b: str) -> tuple[list[str], list[Any]]:
    """What this viewer may see of the other rows' activity in one building: the same rules as their parts and screens."""
    cond: list[str] = []
    args: list[Any] = []
    if v.committee_bound(b):
        cond.append("a.class != 'sensitive'")
        cond.extend(f"a.action NOT LIKE '{p}%'" for p in COMMITTEE_HIDDEN_PREFIXES)
    if not payments_visible(v, b):
        cond.append("a.action NOT LIKE 'payment.%' AND a.action NOT LIKE 'charge.%'")
    kept = [kind for kind, permission in BILL_KEEPERS.items() if v.holds_installation(permission)]  # RESIDENT-BILLS-2790: who receives bills is theirs to know
    cond.append(f"(a.action NOT LIKE 'bill.%' OR json_extract(a.detail_json, '$.kind') IN ({','.join('?' * len(kept))}))")
    args.extend(kept)
    from .messages import receipts_mode

    if receipts_mode(v, b) != "names":
        cond.append("a.action NOT IN ('message.delivered', 'message.read', 'message.whatsapp', 'document.opened', 'document.read')")
    if not v.holds(INBOX, b):
        if v.holds(INBOX_COMMITTEE, b):
            cond.append("(a.action NOT LIKE 'inquiry.%' OR json_extract(a.detail_json, '$.inquiry') IN "
                        "(SELECT i.id FROM tenant_inquiries i WHERE i.addressed_to = 'committee' AND i.building_id = ?))")
            args.append(b)
        else:
            cond.append("a.action NOT LIKE 'inquiry.%'")
    return cond, args


def _activity_where(v: Viewer, s: Subject, *, actions: tuple[str, ...] | None, who: str | None,
                    topic: tuple[str, ...]) -> tuple[str, list[Any], list[str]]:
    """The SQL condition of the activity rows this viewer sees about this subject, and the buildings they may come from (F1: those
    where this viewer has the full file - the history and the log are parts of the full file - each with its own rules)."""
    conn = s.conn
    if s.is_unit:
        cards = s.event_cards
        cond = [f"(a.card_id IN ({','.join('?' * len(cards))}) OR (a.card_id IS NULL AND a.unit_id = ?))" if cards else "(a.card_id IS NULL AND a.unit_id = ?)"]
        args: list[Any] = [*cards, s.unit_id]
    else:
        cond, args = ["a.card_id = ?"], [s.card["id"]]  # type: ignore[index]
    seen = [r[0] for r in conn.execute(f"SELECT DISTINCT {ROW_BUILDING} FROM tenant_activity a WHERE {cond[0]}", args).fetchall()]
    allowed = sorted(b for b in seen if b and level(v, b) == "full")
    if actions is not None:
        cond.append(f"a.action IN ({','.join('?' * len(actions))})")
        args.extend(actions)
    if who:
        cond.append("a.actor_kind = ?")
        args.append(who)
    if topic:
        cond.append("(" + " OR ".join("a.action LIKE ?" for _ in topic) + ")")
        args.extend(f"{p}%" for p in topic)
    if not tickets_on(conn):
        cond.append(f"a.action NOT IN ({','.join('?' * len(TICKET_ACTIONS))}) AND a.action NOT LIKE 'ticket.%'")
        args.extend(TICKET_ACTIONS)
    branches: list[str] = []
    for b in allowed:
        rules, more = _building_rules(v, b)
        branches.append("(" + " AND ".join([f"{ROW_BUILDING} = ?", *rules]) + ")")
        args.extend([b, *more])
    cond.append("(" + " OR ".join(branches) + ")" if branches else "0")
    return " AND ".join(cond), args, allowed


def _about(conn: sqlite3.Connection, rows: list[dict[str, Any]], allowed: list[str], bound: list[str], lang: str = "he") -> dict[int, str]:
    """A short reference of a row, from data the viewer already sees in the parts: the subject of an inquiry, the title of a message or
    of a demand, the names of the units of a move - each only from the buildings in `allowed` (F1: an apartment of another building
    is "—"). `bound`: the buildings where the viewer is a committee member and no more (TENANT-DOCUMENTS-2820, document_rules.MESSAGE_SEEN)."""
    out: dict[int, str] = {}
    want: dict[str, set[str]] = {"inquiry": set(), "msg": set(), "charge": set(), "unit": set()}
    for r in rows:
        d = r["detail"]
        for k in want:
            if isinstance(d.get(k), str):
                want[k].add(d[k])
        for k in ("from_unit", "to_unit"):
            if isinstance(d.get(k), str):
                want["unit"].add(d[k])

    def lookup(sql: str, ids: set[str]) -> dict[str, str]:
        if not ids or not allowed:
            return {}
        return dict(conn.execute(sql.format(q=",".join("?" * len(ids)), b=",".join("?" * len(allowed))), [*sorted(ids), *allowed]).fetchall())

    subj = lookup("SELECT id, subject FROM tenant_inquiries WHERE id IN ({q}) AND building_id IN ({b})", want["inquiry"])
    full = [b for b in allowed if b not in bound]
    from .messages import _OPEN  # BILL-PAYMENT-TELL-2830: the title of a message about a bill is in the history of the bill only

    titles = {r["id"]: r["title"] for r in (conn.execute(
        f"SELECT m.id, m.title, m.building_id, {MESSAGE_SEEN} AS seen FROM tenant_messages m WHERE m.id IN ({','.join('?' * len(want['msg']))}) "
        f"AND m.building_id IN ({','.join('?' * len(allowed))}) AND {_OPEN}", [*sorted(want["msg"]), *allowed]).fetchall() if want["msg"] and allowed else [])
        if r["seen"] or r["building_id"] in full}
    charges = lookup("SELECT id, title FROM tenant_charges WHERE id IN ({q}) AND building_id IN ({b})", want["charge"])
    here = lookup("SELECT u.id, u.label FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE u.id IN ({q}) AND f.building_id IN ({b})",
                  want["unit"])
    units = {k: pick(name, lang) for k, name in unit_names(conn, here).items()}  # UNIT-TYPES-2780: "חדר 304 -> חדר 305"
    for r in rows:
        d = r["detail"]
        text = subj.get(d.get("inquiry") or "") or titles.get(d.get("msg") or "") or charges.get(d.get("charge") or "")
        if not text and (d.get("from_unit") or d.get("to_unit")):
            text = f"{units.get(d.get('from_unit') or '') or '—'} → {units.get(d.get('to_unit') or '') or '—'}"
        if text:
            out[r["id"]] = text
    return out


def _erased(conn: sqlite3.Connection, card_ids: set[str]) -> set[str]:
    """The cards among these whose details were erased (purged)."""
    if not card_ids:
        return set()
    ids = sorted(card_ids)
    return {r[0] for r in conn.execute(f"SELECT id FROM tenant_cards WHERE purged_at IS NOT NULL AND id IN ({','.join('?' * len(ids))})", ids)}


def without_values(detail: dict[str, Any]) -> dict[str, Any]:
    """F3: a change of an erased person's card says which field changed - {"changed": true} - never its old or new value (rows
    written before the erasure carry the values; the reading side drops them)."""
    return {k: ({"changed": True} if isinstance(val, dict) and ("from" in val or "to" in val) else val) for k, val in detail.items()}


VACANT_WORD = {"he": "פנוי", "en": "Vacant", "ar": "شاغرة", "ru": "Свободно"}


def _unit_words(namer: UnitNames, detail: dict[str, Any], lang: str) -> dict[str, Any]:
    """UNIT-TYPES-2780: a unit's row says its type and state in words ("דירה" -> "חדר"), never a key of a type."""
    def word(key: Any) -> Any:
        if key == "vacant":
            return VACANT_WORD.get(lang) or VACANT_WORD["he"]
        return pick({k: one for k, (one, _many) in namer.forms(key).items()}, lang) if isinstance(key, str) else key

    out = dict(detail)
    if "type" in out and isinstance(out.get("kind"), dict) and "vacant" not in out["kind"].values():
        out.pop("kind")  # the new type already says it: what it behaves like follows the type
    for k in ("kind", "type"):
        if isinstance(out.get(k), dict):
            out[k] = {side: word(x) for side, x in out[k].items()}
        elif k in out:
            out[k] = word(out[k])
    return out


def every_event(v: Viewer, s: Subject, *, history: bool, lang: str) -> Iterator[dict[str, Any]]:
    """EXPORTS-CUT-SILENT-2820: all the rows of `events`, read in parts: each part goes on after the last row of the one before, so a row that
    is written meanwhile neither repeats one nor hides one."""
    after: int | None = None
    while True:
        _, rows = events(v, s, history=history, limit=LOG_READ, lang=lang, after=after)
        yield from rows
        if len(rows) < LOG_READ:
            return
        after = int(rows[-1]["id"])


def events(v: Viewer, s: Subject, *, history: bool, who: str = "all", topic: str = "all", offset: int = 0,
           limit: int = PAGE_DEFAULT, lang: str | None = None, after: int | None = None) -> tuple[int, list[dict[str, Any]]]:
    """(total, one page) of the subject's activity rows, newest first. `history`: the `details` part (the card's own life, and the
    unit's for the apartment file); else the whole log with the filters `who` (all / resident / management / system) and `topic`. `lang`: the language
    of the units' names and types (None = the reader's). `after`: only the rows older than this one."""
    conn = s.conn
    lang = lang or lang_of(conn, v.principal)
    if history:
        actions: tuple[str, ...] | None = HISTORY_ACTIONS + (UNIT_HISTORY_ACTIONS if s.is_unit else ())
        where, args, allowed = _activity_where(v, s, actions=actions, who=None, topic=())
    else:
        where, args, allowed = _activity_where(v, s, actions=None, who=WHO[who], topic=TOPICS[topic])
    total = int(conn.execute(f"SELECT COUNT(*) FROM tenant_activity a WHERE {where}", args).fetchone()[0]) if after is None else 0
    if after is not None:
        where, args = f"({where}) AND a.id < ?", [*args, after]
    raw = conn.execute(f"SELECT a.id, a.at, a.card_id, a.unit_id, a.actor_kind, a.actor_ref, a.action, a.detail_json, a.class FROM tenant_activity a "
                       f"WHERE {where} ORDER BY a.id DESC LIMIT ? OFFSET ?", (*args, limit, offset)).fetchall()
    rows: list[dict[str, Any]] = []
    for r in raw:
        try:
            detail = json.loads(r["detail_json"] or "{}")
        except ValueError:
            detail = {}
        rows.append({"id": int(r["id"]), "at": r["at"], "card_id": r["card_id"], "actor_kind": r["actor_kind"], "actor_ref": r["actor_ref"],
                     "action": r["action"], "detail": detail if isinstance(detail, dict) else {}, "sensitive": r["class"] == "sensitive"})
    erased = _erased(conn, {r["card_id"] for r in rows if r["card_id"]})
    for r in rows:
        if r["card_id"] in erased:
            r["detail"] = without_values(r["detail"])
    names = user_names(conn, {r["actor_ref"] for r in rows if r["actor_kind"] == "user" and r["actor_ref"]})
    about = _about(conn, rows, allowed, [b for b in allowed if v.committee_bound(b)], lang)
    if any(r["action"].startswith("unit.") for r in rows):
        namer = unit_words(conn)
        for r in rows:
            if r["action"].startswith("unit."):
                r["detail"] = _unit_words(namer, r["detail"], lang)
    out = []
    for r in rows:
        item = {"id": str(r["id"]), "at": r["at"], "action": r["action"], "actor_kind": r["actor_kind"],
                "actor_name": names.get(r["actor_ref"]) if r["actor_kind"] == "user" else None, "detail": r["detail"],
                "about": about.get(r["id"]), "sensitive": r["sensitive"]}
        if s.is_unit:
            item.update(card_id=r["card_id"], card_name=s.names.get(r["card_id"] or "") if r["card_id"] else None)
        out.append(item)
    return total, out


# ---------------------------------------------------------------- the access part

def access_state(v: Viewer, s: Subject) -> dict[str, Any]:
    """The door phase has not arrived: no grant, no history. Per hidden value its state - `never` (the setting `privacy.codes`),
    `hidden` (a value exists: "show" reveals it, logged), `none` (nothing stored - always in phase 1A)."""
    mode = v.setting("privacy.codes", s.building_id)
    hidden = []
    for name in HIDDEN_NAMES:
        if mode == "never":
            state = "never"
        elif s.card is not None and name in HIDDEN_VALUES and HIDDEN_VALUES[name](s.conn, s.card):
            state = "hidden"
        else:
            state = "none"
        hidden.append({"value": name, "state": state})
    return {"phase": "door_phase", "hidden": hidden}


def hidden_value(v: Viewer, s: Subject, name: str) -> str:
    """The value a reveal will show (the router logs first, then answers it). FileError 409 when the setting never shows it or when
    nothing is stored."""
    if name not in HIDDEN_NAMES or s.card is None:
        raise FileError(404, "not_found")
    if v.setting("privacy.codes", s.building_id) == "never":
        raise FileError(409, "tenants_reveal_off")
    provider = HIDDEN_VALUES.get(name)
    value = provider(s.conn, s.card) if provider else None
    if not value:
        raise FileError(409, "tenants_no_value")
    return str(value)


# ---------------------------------------------------------------- one page of a part; the counts of the header

def page(v: Viewer, s: Subject, part_id: str, *, offset: int, limit: int, who: str = "all", topic: str = "all") -> dict[str, Any]:
    out: dict[str, Any] = {"part": part_id, "offset": offset, "limit": limit}
    if part_id in ("details", "activity"):
        lvl = level(v, s.building_id)
        if part_id == "details" and lvl != "full":
            out.update(total=0, rows=[], limited=True)  # the history is the management's below the full file
            return out
        total, rows = events(v, s, history=part_id == "details", who=who, topic=topic, offset=offset, limit=limit)
        out.update(total=total, rows=rows)
    elif part_id == "access":
        out.update(total=0, rows=[], access=access_state(v, s))
    else:
        rows = borrowed_rows(v, s, part_id)
        out.update(total=len(rows), rows=rows[offset:offset + limit])
    return out


def counts(v: Viewer, s: Subject, parts: list[str]) -> list[dict[str, Any]]:
    lvl = level(v, s.building_id)
    out = []
    for p in parts:
        if p == "access":
            n = 0
        elif p == "details":
            n = events(v, s, history=True, limit=1)[0] if lvl == "full" else 0
        elif p == "activity":
            n = events(v, s, history=False, limit=1)[0]
        else:
            n = len(borrowed_rows(v, s, p))
        out.append({"id": p, "count": n})
    return out


# ---------------------------------------------------------------- the export (the screen's parts and rows, with the screen's words)

EXPORT_HEADER: dict[str, list[str]] = {
    "he": ["חלק", "מועד", "פריט", "מצב", "מי", "פרטים"],
    "en": ["part", "when", "item", "state", "who", "details"],
}
PART_WORDS: dict[str, dict[str, str]] = {
    "he": {"details": "פרטים והיסטוריה", "inquiries": "פניות וקריאות", "access": "גישה", "payments": "תשלומים", "messages": "הודעות",
           "activity": "יומן פעילות"},
    "en": {"details": "Details and history", "inquiries": "Inquiries and tickets", "access": "Access", "payments": "Payments",
           "messages": "Messages", "activity": "Activity log"},
}
ACTOR_WORDS: dict[str, dict[str, str]] = {
    "he": {"resident": "הדייר", "system": "המערכת", "user": "משתמש"},
    "en": {"resident": "The resident", "system": "The system", "user": "A user"},
}
ACTION_WORDS: dict[str, dict[str, str]] = {
    "he": {
        "card.created": "כרטיס הדייר נפתח", "card.updated": "עדכון פרטים", "card.moved": "העברה ליחידה אחרת", "card.removed": "הכרטיס הוסר",
        "card.purged": "הפרטים נמחקו", "unit.created": "היחידה נוצרה", "unit.updated": "עדכון היחידה", "unit.removed": "היחידה הוסרה",
        "unit.merged": "היחידה מוזגה", "pair.started": "בקשת קוד התחברות", "pair.completed": "טלפון צומד", "pair.failed": "ניסיון צימוד נכשל",
        "pair.resumed": "הצימוד שוחרר", "device.revoked": "צימוד הסתיים", "device.signed_out": "יציאה מהאפליקציה", "device.approved": "טלפון אושר",
        "consent.changed": "שינוי הסכמה לוואטסאפ", "message.delivered": "הודעה התקבלה", "message.read": "הודעה נקראה",
        "message.whatsapp": "הודעת וואטסאפ", "inquiry.opened": "פנייה חדשה", "inquiry.replied": "תשובה בפנייה", "inquiry.closed": "פנייה נסגרה",
        "inquiry.to_ticket": "נפתחה קריאת שירות", "payment.reported": "דיווח תשלום", "payment.approved": "תשלום אושר",
        "document.opened": "מסמך נפתח", "document.read": "מסמך סומן כנקרא",
        "bill.opened": "חשבון נפתח", "bill.file": "קובץ חשבון נפתח", "bill.reported": "דיווח על תשלום חשבון", "bill.report_declined": "דיווח תשלום נדחה",
        "payment.exempt": "פטור מתשלום", "payment.reset": "תשלום הוחזר ללא שולם", "charge.created": "דרישת תשלום נפתחה",
        "charge.closed": "דרישת תשלום נסגרה", "charge.deleted": "דרישת תשלום נמחקה", "link.sent": "קישור לאפליקציה נשלח",
        "link.replaced": "קישור הבניין הוחלף", "link.poster": "הוכנה כרזה ללובי", "link.posters_replaced": "סומן שהכרזות בלובי הוחלפו", "reveal.phone": "הצגת מספר הטלפון", "reveal.code": "הצגת הקוד", "file.exported": "ייצוא התיק",
        "privacy.requested": "בקשת פרטיות", "privacy.export": "ייצוא המידע של הדייר", "privacy.erase": "מחיקת המידע של הדייר",
        "privacy.ready": "עותק המידע מוכן", "privacy.declined": "בקשת פרטיות נדחתה", "search.phone": "חיפוש לפי מספר טלפון",
        "privacy.withdrawn": "בקשה בוטלה",  # RELEASE-2690-TRAIN (FILE merge note M2): the action exists with row PRIVACY
        "privacy.same_person": "אושר שהמספר החדש של אותו דייר", "privacy.same_person_undone": "בוטל האישור למספר החדש",
        "pair.held": "הצימוד הושהה",  # TENANTS-GATE-PAIR-HOLD-ALERT-2750
    },
    "en": {
        "card.created": "Resident card opened", "card.updated": "Details changed", "card.moved": "Moved to another unit",
        "card.removed": "Card removed", "card.purged": "Details erased", "unit.created": "Unit created", "unit.updated": "Unit changed",
        "unit.removed": "Unit removed", "unit.merged": "Unit merged", "pair.started": "Sign-in code asked", "pair.completed": "Phone paired",
        "pair.failed": "Pairing failed", "pair.resumed": "Pairing released", "device.revoked": "Pairing ended", "device.signed_out": "Signed out of the app",
        "device.approved": "Phone approved", "consent.changed": "WhatsApp consent changed", "message.delivered": "Message delivered",
        "message.read": "Message read", "message.whatsapp": "WhatsApp message", "inquiry.opened": "New inquiry", "inquiry.replied": "Inquiry answered",
        "inquiry.closed": "Inquiry closed", "inquiry.to_ticket": "Service ticket opened", "payment.reported": "Payment reported",
        "document.opened": "Document opened", "document.read": "Document marked as read",
        "bill.opened": "Bill opened", "bill.file": "Bill file opened", "bill.reported": "Bill payment reported", "bill.report_declined": "Payment report declined",
        "payment.approved": "Payment approved", "payment.exempt": "Exempt from payment", "payment.reset": "Payment back to unpaid",
        "charge.created": "Payment demand opened", "charge.closed": "Payment demand closed", "charge.deleted": "Payment demand deleted",
        "link.sent": "App link sent", "link.replaced": "Building link replaced", "link.poster": "Lobby poster made", "link.posters_replaced": "Lobby posters marked replaced", "reveal.phone": "Phone number shown", "reveal.code": "Code shown",
        "file.exported": "File exported", "privacy.requested": "Privacy request", "privacy.export": "Resident's data exported",
        "privacy.erase": "Resident's data erased", "privacy.ready": "Data copy ready", "privacy.declined": "Privacy request declined",
        "search.phone": "Search by phone number", "privacy.withdrawn": "Request withdrawn",
        "privacy.same_person": "New number confirmed as the same resident", "privacy.same_person_undone": "Confirmation of the new number taken back",
        "pair.held": "Pairing paused",  # TENANTS-GATE-PAIR-HOLD-ALERT-2750
    },
}
STATE_WORDS: dict[str, dict[str, str]] = {
    "he": {"new": "חדשה", "open": "פתוחה", "answered": "נענתה", "closed": "סגורה", "sent": "נשלחה", "withdrawn": "בוטלה", "read": "נקראה",
           "delivered": "התקבלה", "unpaid": "לא שולם", "late": "באיחור", "reported": "דווח", "paid": "שולם", "exempt": "פטור"},
    "en": {"new": "New", "open": "Open", "answered": "Answered", "closed": "Closed", "sent": "Sent", "withdrawn": "Withdrawn", "read": "Read",
           "delivered": "Delivered", "unpaid": "Unpaid", "late": "Late", "reported": "Reported", "paid": "Paid", "exempt": "Exempt"},
}
FIELD_WORDS: dict[str, dict[str, str]] = {
    "he": {"name": "שם", "role": "תפקיד", "phone": "טלפון", "lang": "שפה", "lives_from": "מגורים מ־", "lives_until": "מגורים עד",
           "note": "הערה", "marketing_consent": "הסכמה לפרסום", "ticket": "קריאה", "kind": "סוג", "type": "סוג", "label": "מספר או שם", "entrance": "כניסה"},
    "en": {"name": "name", "role": "role", "phone": "phone", "lang": "language", "lives_from": "lives from", "lives_until": "lives until",
           "note": "note", "marketing_consent": "marketing consent", "ticket": "ticket", "kind": "type", "type": "type", "label": "number or name", "entrance": "entrance"},
}


def local_time(conn: sqlite3.Connection, instant: str | None) -> str:
    """`YYYY-MM-DD HH:MM` in the site's zone for a stored UTC instant; a calendar day stays as it is."""
    if not instant:
        return ""
    if len(instant) == 10:
        return instant
    try:
        at = dt.datetime.fromisoformat(instant.replace("Z", "+00:00"))
    except ValueError:
        return instant
    if at.tzinfo is None:
        at = at.replace(tzinfo=dt.timezone.utc)
    return at.astimezone(gp.zone(conn)).strftime("%Y-%m-%d %H:%M")


def _change_text(detail: dict[str, Any], lang: str) -> str:
    parts = []
    for k, val in detail.items():
        label = FIELD_WORDS[lang].get(k, k)
        if isinstance(val, dict) and ("from" in val or "to" in val):
            parts.append(f"{label}: {val.get('from') or '-'} → {val.get('to') or '-'}")
        elif isinstance(val, dict) and val.get("changed"):
            parts.append(label)
    return "; ".join(parts)


def export_table(v: Viewer, s: Subject, parts: list[str], lang: str) -> list[list[Any]]:
    """`export_rows` as a list."""
    return list(export_rows(v, s, parts, lang))


def export_rows(v: Viewer, s: Subject, parts: list[str], lang: str) -> Iterator[list[Any]]:
    """The header and one line per row of every part this caller sees, in the screen's order and words. All the rows: this file is handed to
    a person as what is kept about him (EXPORTS-CUT-SILENT-2820)."""
    lang = lang if lang in EXPORT_HEADER else "he"
    conn = s.conn
    yield list(EXPORT_HEADER[lang])
    words, states, actors = ACTION_WORDS[lang], STATE_WORDS[lang], ACTOR_WORDS[lang]

    def whose(r: dict[str, Any]) -> str:
        return f" · {r['card_name']}" if s.is_unit and r.get("card_name") else ""

    lvl = level(v, s.building_id)
    staff_names = manager(v, s.building_id)  # I1: a staff member's name only for the management; anyone else gets the closed words
    for p in parts:
        name = PART_WORDS[lang][p]
        if p in ("details", "activity"):
            if p == "details" and lvl != "full":
                continue
            for r in every_event(v, s, history=p == "details", lang=lang):
                who = (r["actor_name"] if staff_names else None) or actors.get(r["actor_kind"], "")
                item = words.get(r["action"], r["action"]) + (f": {r['about']}" if r.get("about") else "") + whose(r)
                yield [name, local_time(conn, r["at"]), item, "", who, _change_text(r["detail"], lang)]
        elif p == "inquiries":
            for r in borrowed_rows(v, s, p):
                t = r["ticket"]
                extra = f"{FIELD_WORDS[lang]['ticket']} {t['number']}" if t else ""
                yield [name, local_time(conn, r["at"]), r["subject"] + whose(r), states.get(r["state"], r["state"]), "", extra]
        elif p == "payments":
            from .payments import MEANS_WORDS, money

            for r in borrowed_rows(v, s, p):
                yield [name, r["due_date"], f"{r['title']} ({r['period']})", states.get(r["state"], r["state"]), "",
                       f"{money(r['amount_minor'])} {r['currency']}" + (f" · {MEANS_WORDS[lang].get(r['means'] or '', '')}" if r.get("means") else "")]
        elif p == "messages":
            for r in borrowed_rows(v, s, p):
                state = "read" if r.get("read_at") else "delivered" if r.get("delivered_at") else r["state"]
                yield [name, local_time(conn, r["at"]), r["title"] + whose(r), states.get(state, state), "", ""]


def log_export(w: sqlite3.Connection, actor: activity.Actor, s: Subject, *, parts: list[str], rows: int, lang: str) -> None:
    activity.record(w, action="file.exported", actor=actor, card_id=s.card["id"] if s.card else None, unit_id=s.unit_id,
                    building_id=s.building_id, detail={"scope": "unit" if s.is_unit else "card", "parts": parts, "rows": rows, "lang": lang})


def log_reveal(w: sqlite3.Connection, actor: activity.Actor, s: Subject, name: str) -> None:
    activity.record(w, action=f"reveal.{name}", actor=actor, card_id=s.card["id"] if s.card else None, unit_id=s.unit_id,
                    building_id=s.building_id, detail={"via": "file"})


def manager(v: Viewer, building_id: str) -> bool:
    return v.holds(MANAGE, building_id)


# ---------------------------------------------------------------- the three parts this row owns, in CORE's registry

def _reg_count(part_id: str) -> Callable[..., int]:
    def count(conn: sqlite3.Connection, viewer: Viewer, card_id: str) -> int:
        s = _card_subject(conn, card_id)
        if s is None or level(viewer, s.building_id) is None:
            return 0
        return next(c["count"] for c in counts(viewer, s, [part_id]))
    return count


def _reg_page(part_id: str) -> Callable[..., tuple[list[dict[str, Any]], str | None]]:
    def page_fn(conn: sqlite3.Connection, viewer: Viewer, card_id: str, cursor: str | None, size: int) -> tuple[list[dict[str, Any]], str | None]:
        s = _card_subject(conn, card_id)
        if s is None or level(viewer, s.building_id) is None:
            return [], None
        offset = int(cursor) if cursor and cursor.isdigit() else 0
        size = max(1, min(int(size), PAGE_MAX))
        got = page(viewer, s, part_id, offset=offset, limit=size)
        nxt = str(offset + size) if offset + size < got["total"] else None
        return got["rows"], nxt
    return page_fn


def _card_subject(conn: sqlite3.Connection, card_id: str) -> Subject | None:
    from . import store

    c = store.get_card(conn, card_id)
    return Subject(conn, building_id=c["building_id"], unit_id=c["unit_id"], card=c) if c else None


for _pid in ("details", "access", "activity"):
    registry.register_file_part(registry.FilePart(_pid, _reg_count(_pid), _reg_page(_pid)))
