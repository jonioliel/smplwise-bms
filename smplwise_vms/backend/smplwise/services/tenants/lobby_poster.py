"""TENANTS-LOBBY-QR-2750: the lobby poster of a building - a printable A4 poster (a PDF, services/lobby_poster_pdf.py, and the print view
of the management screen, frontend tenants/lobby-poster.ts) with the building's join QR code.

* The QR code carries the building's page address and nothing else: the SAME public join link the management already copies, sends and
  prints (services/tenants/link_send.page_url, `https://<site>/<gate prefix>/d#<link>`). No card, no unit, no number, no one-time join
  code, no key. The link alone gives nothing (services/tenants/gate_links.py): a pairing still needs a number on a card and the code sent
  to that number.
* `code(ref)`: the poster code printed in the poster's foot and shown on the management screen - six capital letters (no digit, so the
  code reads the same inside a right-to-left line) derived from the live link's reference (link_send.link_ref, itself a short hash of the
  stored link hash and key id - never the link). A new link (a replacement, or a new module key) gives a new code: a poster whose code is
  not the screen's no longer opens anything.
* `model(...)`: the poster's content - the one source of the PDF and of the print view, so the two say the same: the building's name,
  the Hebrew and the English texts (title, a short line, the steps, a note, the foot), the QR text, the site under it, the code and the day.
* `made(...)` writes one activity row `link.poster` (the poster code and how it was made - `pdf` / `print`; never the link) and `state(...)`
  reads it back for the screen: when a poster made carries another code than the live link's, the link was replaced after it and the
  posters made before no longer open anything - the screen says so (`stale`).
* `mark_replaced(...)` (TENANTS-LOBBY-POSTER-WARNING-2750; the review of TENANTS-LOBBY-QR-2750, L1-3, owner answer 2a): the warning stays
  until a manager marks that the posters at every entrance were replaced - one activity row `link.posters_replaced` with the live poster
  code, audited. Making a new poster no longer clears it (opening the print view records a poster even when nothing is printed): `stale`
  is true while a poster made since the last mark carries another code than the live one, or the last mark itself was for another code
  (the link was replaced, or the module key changed, after it). No migration: the mark lives in the activity log beside `link.poster`."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import sqlite3
import threading
from typing import Any

from ..timeutil import site_zone
from . import activity, link_send, vocabulary
from . import settings_doc as sd
from .residents import NumberSearches

ACTION = "link.poster"
MARK = "link.posters_replaced"  # TENANTS-LOBBY-POSTER-WARNING-2750: a manager marked the posters replaced at every entrance
KINDS_MADE: tuple[str, ...] = ("pdf", "print")
# capital letters without the ones easily misread on paper (I, L, O, B, G, S, Z, Q): 18 ** 6 codes
ALPHABET = "ACDEFHJKMNPRTUVWXY"

TITLE: dict[str, tuple[str, str]] = {
    "residential": ("הצטרפו לדף הדיירים של הבניין", "Join the building's residents' page"),
    "commercial": ("הצטרפו לדף העסקים של הבניין", "Join the building's page for businesses"),
    "mixed": ("הצטרפו לדף הדיירים והעסקים של הבניין", "Join the building's page for residents and businesses"),
}
TEXTS: dict[str, dict[str, Any]] = {
    "he": {
        "lead": "סורקים את הקוד בטלפון ונכנסים עם מספר הטלפון שרשום אצל ההנהלה.",
        "how": "איך מצטרפים",
        "steps": (
            "סורקים את הקוד במצלמת הטלפון. הוא מוביל לאתר שכתובתו מודפסת מתחתיו.",
            "באנדרואיד מתקינים את האפליקציה לפי ההוראות בדף. באייפון הדף נפתח בדפדפן.",
            "מקלידים את מספר הטלפון ומקבלים קוד חד־פעמי בוואטסאפ.",
        ),
        "note": "אף אחד מההנהלה לא יבקש מכם את הקוד החד־פעמי. כרזה שהקוד שלה הוחלף כבר לא פותחת דבר.",
        "foot": "קוד הכרזה {code} · {day}",
        "privacy": "הודעת פרטיות:",
    },
    "en": {
        "lead": "Scan the code with your phone and sign in with the phone number the management has on file.",
        "how": "How to join",
        "steps": (
            "Scan the code with your phone's camera. It leads to the site whose address is printed under it.",
            "On Android, install the app as the page shows. On an iPhone, the page opens in the browser.",
            "Type your phone number and get a one-time code on WhatsApp.",
        ),
        "note": "Nobody from the management will ask you for the one-time code. A poster whose code was replaced no longer opens anything.",
        "foot": "Poster code {code} · {day}",
        "privacy": "Privacy notice:",
    },
}
# review L1-2: the PDFs one manager may make in a minute - the same per-user window as the reveals and exports
# (services/tenants/residents.NumberSearches, a minute), on its own store in the app's state
PDF_PER_MINUTE = 6
_PDF_WINDOW = "tenants_poster_pdfs"
_PDF_WINDOW_LOCK = threading.Lock()
MODEL_KEYS: frozenset[str] = frozenset({"building", "url", "site", "code", "since", "made_at", "day", "privacy_notice_url", "he", "en"})


def code(ref: str) -> str:
    """The poster code of a link reference (link_send.link_ref): `ABC-DEF`, or "" before the building has a link."""
    if not ref:
        return ""
    n = int.from_bytes(hashlib.sha256(f"lobby-poster|{ref}".encode("utf-8")).digest()[:8], "big")
    out = ""
    for _ in range(6):
        n, i = divmod(n, len(ALPHABET))
        out += ALPHABET[i]
    return f"{out[:3]}-{out[3:]}"


def current_code(conn: sqlite3.Connection, building_id: str) -> str:
    return code(link_send.link_ref(conn, building_id))


def since(conn: sqlite3.Connection, building_id: str) -> str | None:
    """When the building's live link was made or last replaced (UTC ISO), None before it has one. A new module key changes the link
    without a new date; the poster code still follows it."""
    row = conn.execute("SELECT COALESCE(replaced_at, created_at) FROM tenant_building_links WHERE building_id = ?", (building_id,)).fetchone()
    return str(row[0]) if row and row[0] else None


def _poster_of(detail_json: str | None) -> str:
    try:
        made = json.loads(detail_json or "{}").get("poster")
    except (ValueError, AttributeError):
        made = None
    return str(made or "")


def _last_row(conn: sqlite3.Connection, building_id: str, action: str) -> tuple[int, str, str] | None:
    """(row id, when, poster code) of the building's last activity row of `action` (`link.poster` or the mark), or None."""
    row = conn.execute("SELECT id, at, detail_json FROM tenant_activity WHERE building_id = ? AND action = ? ORDER BY id DESC LIMIT 1",
                       (building_id, action)).fetchone()
    return None if row is None else (int(row[0]), str(row[1]), _poster_of(row[2]))


def _stale(conn: sqlite3.Connection, building_id: str, live: str) -> bool:
    """TENANTS-LOBBY-POSTER-WARNING-2750: posters with another code than the live one may still hang - the last mark was for another
    code, or a poster made since the last mark (since ever, without one) carries another code. Building-scoped (review L1-4)."""
    if not live:
        return False
    mark = _last_row(conn, building_id, MARK)
    if mark is not None and mark[2] != live:
        return True
    rows = conn.execute("SELECT detail_json FROM tenant_activity WHERE building_id = ? AND action = ? AND id > ?",
                        (building_id, ACTION, mark[0] if mark is not None else 0)).fetchall()
    return any(_poster_of(r[0]) != live for r in rows)


def state(conn: sqlite3.Connection, building_id: str) -> dict[str, Any]:
    """The poster line of the link screen: the live code, since when the link is live, when the last poster was made and whether old
    posters may still hang (`stale`: a poster made since the last "posters replaced" mark - or the mark itself - carries another code,
    so it opens nothing now). A new poster alone does not clear it; a manager's mark does (`mark_replaced`)."""
    live = current_code(conn, building_id)
    last = _last_row(conn, building_id, ACTION)
    return {"code": live, "since": since(conn, building_id), "last_made_at": last[1] if last else None,
            "stale": _stale(conn, building_id, live)}


def mark_replaced(conn: sqlite3.Connection, *, building_id: str, poster_code: str, actor: activity.Actor) -> bool:
    """A manager marks that the posters at every entrance now carry `poster_code` (the caller checked it is the live code): one activity
    row `link.posters_replaced` (the code only; audited), and the warning is gone for every manager. Without a warning nothing is
    written (False) - a second press, or a screen read before another manager marked."""
    if not _stale(conn, building_id, poster_code):
        return False
    activity.record(conn, action=MARK, actor=actor, building_id=building_id, detail={"poster": poster_code})
    return True


def _site(url: str) -> str:
    """The site's host for the line under the code (security review L7 of row LINK: a resident can compare it with the address the code
    opens; a sticker over the code would lead elsewhere). Never the path or the link."""
    rest = url.split("://", 1)[1] if "://" in url else ""
    return rest.split("/", 1)[0].split("#", 1)[0]


def _day(now: float, zone: Any) -> str:
    return dt.datetime.fromtimestamp(now, dt.timezone.utc).astimezone(zone).strftime("%d.%m.%Y")


def model(conn: sqlite3.Connection, *, building_id: str, building_name: str, url: str, now: float) -> dict[str, Any]:
    """The poster's content (the answer of the print route, the job of the PDF). `url` is the building's live page address."""
    kind = vocabulary.site_kind(conn, building_id)
    live = current_code(conn, building_id)
    day = _day(now, site_zone(conn))
    out: dict[str, Any] = {
        "building": {"id": building_id, "name": building_name}, "url": url, "site": _site(url), "code": live,
        "since": since(conn, building_id), "made_at": dt.datetime.fromtimestamp(now, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "day": day, "privacy_notice_url": str(sd.effective(conn, "page.privacy_notice_url", None) or ""),
    }
    for i, lang in enumerate(("he", "en")):
        t = TEXTS[lang]
        out[lang] = {"title": TITLE.get(kind, TITLE["residential"])[i], "lead": t["lead"], "how": t["how"], "steps": list(t["steps"]),
                     "note": t["note"], "foot": t["foot"].format(code=live, day=day), "privacy": t["privacy"]}
    return out


def made(conn: sqlite3.Connection, *, building_id: str, poster_code: str, kind: str, actor: activity.Actor) -> None:
    """One activity row: a poster with this code was made (`pdf` or `print`). Content-free: the code and the kind, never the link."""
    if kind not in KINDS_MADE:
        raise ValueError(kind)
    activity.record(conn, action=ACTION, actor=actor, building_id=building_id, detail={"poster": poster_code, "kind": kind})


def take_pdf(app: Any, user_id: str) -> int:
    """0 when this manager may make one more poster PDF now (and it is counted), else the seconds to wait (review L1-2)."""
    w = getattr(app.state, _PDF_WINDOW, None)
    if w is None:
        with _PDF_WINDOW_LOCK:
            w = getattr(app.state, _PDF_WINDOW, None)
            if w is None:
                w = NumberSearches()
                setattr(app.state, _PDF_WINDOW, w)
    return w.take(user_id, PDF_PER_MINUTE)


def filename(poster_code: str) -> str:
    """The PDF's download name, ASCII only and never the building's name: `lobby-poster-ABC-DEF.pdf`."""
    safe = "".join(ch for ch in poster_code if ch in ALPHABET or ch == "-")
    return f"lobby-poster-{safe or 'building'}.pdf"
