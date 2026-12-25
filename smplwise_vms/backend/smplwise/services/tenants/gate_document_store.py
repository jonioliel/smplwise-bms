"""TENANT-DOCUMENTS-2820: which documents a resident may see, and what the resident did with them (docs/changes/TENANT-DOCUMENTS-2820.md).
Used by the residents' gate (gate_documents.py); the management's side (documents.py, document_files.py) reads the shared small rules here.

ONE road leads to a document: `visible` - published, in a building where the documents are on, and the resident's own live cards are in its
audience NOW (services/tenants/audience.py, the rule of messages). A list, one document, a page and a confirmation all start there, so a
document outside the audience is the same as one that does not exist.

A confirmation belongs to a person, not to a card (`COUNTED`): after the management wrote a new number on a card, what was opened and confirmed
before does not count for the new holder - on the phone, in the counts and for a reminder, with no end - unless the management said it is the
same person. The earlier rows stay as they were; the new holder's are rows of their own. And two cards of one phone are one person (`reads`)."""
from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path
from typing import Any

from ...db import now_iso
from .. import safe_paths
from . import activity, audience, gate_card_units
from . import settings_doc as sd

FOLDER = "tenants/documents"
LIST_MAX = 200  # for a building, of the documents the resident sees
_FILE_ID = re.compile(r"^[A-Za-z0-9_-]{8,64}$")

# r = tenant_document_reads, c = its card: a row of the change's own second counts as the previous holder's (gate_number_watch.before)
COUNTED = "(c.same_person_at IS NOT NULL OR r.opened_at > COALESCE(c.phone_changed_at, ''))"

_CURRENT = ("SELECT d.*, v.what_changed, v.published_at, v.file_id, f.pages, f.state AS file_state, b.name AS building_name "
            "FROM tenant_documents d JOIN tenant_document_versions v ON v.document_id = d.id AND v.n = d.version "
            "JOIN tenant_document_files f ON f.id = v.file_id JOIN buildings b ON b.id = d.building_id WHERE b.deleted_at IS NULL")


def enabled(conn: sqlite3.Connection, building_id: str, doc: dict[str, Any] | None = None) -> bool:
    return bool(sd.effective(conn, "documents.enabled", building_id, doc=doc))


def rule_of(text: Any) -> dict[str, Any] | None:
    """The stored audience rule; None for anything malformed (nobody sees such a document: an archive is not trusted)."""
    try:
        rule = json.loads(text or "")
    except (TypeError, ValueError):
        return None
    if not isinstance(rule, dict) or rule.get("rule") not in audience.READY_RULES or rule["rule"] == "without_app":
        return None
    lists = {k: rule.get(k) for k in ("floors", "units", "roles")}
    if not all(isinstance(v, list) and all(isinstance(x, str) for x in v) for v in lists.values()):
        return None
    return {"rule": rule["rule"], **lists}


def folder_of(data_dir: Path, file_id: Any) -> Path | None:
    """The folder of one uploaded file; None for anything that is not a plain id."""
    if not isinstance(file_id, str) or not _FILE_ID.fullmatch(file_id):
        return None
    root = Path(data_dir) / FOLDER
    return safe_paths.inside(root, root / file_id)


def page_file(data_dir: Path, file_id: Any, page: int) -> Path | None:
    folder = folder_of(data_dir, file_id)
    path = folder / f"p-{int(page):03d}.jpg" if folder else None
    return path if path is not None and path.is_file() else None


def number(text: str) -> int | None:
    """A version or a page number of a path segment (from 1), else None."""
    return int(text) if re.fullmatch(r"[1-9][0-9]{0,4}", text) else None


# ---------------------------------------------------------------- what the resident sees

def any_enabled(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> bool:
    doc = sd.read(conn)
    return any(enabled(conn, b, doc) for b in {u["building_id"] for u in gate_card_units.units_of_cards(conn, cards)})


def visible(conn: sqlite3.Connection, cards: list[dict[str, Any]], document_id: str | None = None) -> list[dict[str, Any]]:
    """The documents these live cards see now, those that wait for a confirmation first, then the newest: the row of the current version with
    `places` (card id -> the unit it sees it by) and `done` (`_done`)."""
    here: dict[str, set[tuple[str, str]]] = {}
    for u in gate_card_units.units_of_cards(conn, cards):  # an extra unit whose first day has not come is not there yet
        here.setdefault(u["building_id"], set()).add((u["card"]["id"], u["unit_id"]))
    doc = sd.read(conn)
    out: list[dict[str, Any]] = []
    for building, places in here.items():
        if not enabled(conn, building, doc):
            continue
        one = " AND d.id = ?" if document_id is not None else ""
        rows = conn.execute(f"{_CURRENT} AND d.building_id = ? AND d.state = 'published'{one} ORDER BY v.published_at DESC, d.rowid DESC",
                            (building, *([document_id] if document_id is not None else []))).fetchall()
        reached: dict[str, dict[str, str]] = {}  # an audience is asked once: most documents of a building have the same one
        n = 0
        for r in rows:
            if r["audience_json"] not in reached:
                rule = rule_of(r["audience_json"])
                reached[r["audience_json"]] = {c["id"]: c["unit_id"] for c in audience.resolve(conn, building, rule, only=places)} if rule else {}
            mine = reached[r["audience_json"]]
            if mine and n < LIST_MAX:
                n += 1
                d = {**dict(r), "places": mine}
                d["done"] = _done(conn, d)
                out.append(d)
    out.sort(key=lambda d: d["published_at"], reverse=True)
    out.sort(key=lambda d: not waiting(d))
    return out


def reads(conn: sqlite3.Connection, d: dict[str, Any], cards: list[dict[str, Any]]) -> dict[str, tuple[bool, bool]]:
    """{card id: (opened the current version, confirmed one that still counts)} of whoever among these cards opened a version that still
    counts. An opening is of its own version alone; a confirmation holds until a version asks again. The phone of two cards shows them one document and
    confirms once, so what one of them did counts for the other, also for a card added later."""
    did = {r[0]: (bool(r[1]), bool(r[2])) for r in conn.execute(
        "SELECT r.card_id, MAX(r.version = ?), MAX(r.read_at IS NOT NULL) FROM tenant_document_reads r JOIN tenant_cards c ON c.id = r.card_id "
        f"WHERE r.document_id = ? AND r.version >= ? AND {COUNTED} GROUP BY r.card_id", (d["version"], d["id"], d["read_from"])).fetchall()}
    person: dict[str, tuple[bool, bool]] = {}
    for c in cards:
        key = c["phone_key"] or c["id"]
        if c["id"] in did:
            before, now = person.get(key, (False, False)), did[c["id"]]
            person[key] = (before[0] or now[0], before[1] or now[1])
    return {c["id"]: person[c["phone_key"] or c["id"]] for c in cards if (c["phone_key"] or c["id"]) in person}


def _done(conn: sqlite3.Connection, d: dict[str, Any]) -> dict[str, Any]:
    """What the resident did: {"read_at", "opened": this version, "to_open": cards with no opening of this version, "to_read": cards with no confirmation
    that counts}."""
    ids = list(d["places"])
    rows = conn.execute("SELECT r.card_id, r.version, r.read_at FROM tenant_document_reads r JOIN tenant_cards c ON c.id = r.card_id WHERE r.document_id = ? "
                        f"AND r.version >= ? AND {COUNTED} AND r.card_id IN ({','.join('?' * len(ids))})", (d["id"], d["read_from"], *ids)).fetchall()
    read = {r["card_id"]: r["read_at"] for r in rows if r["read_at"]}
    opened = {r["card_id"] for r in rows if r["version"] == d["version"]}
    return {"read_at": min(read.values(), default=None), "opened": bool(opened), "to_open": [c for c in ids if c not in opened],
            "to_read": [c for c in ids if c not in read]}


def waiting(d: dict[str, Any]) -> bool:
    return bool(d["ask_read"]) and d["done"]["read_at"] is None and d["file_state"] != "failed"  # nobody waits for a file that cannot be shown


def item(d: dict[str, Any]) -> dict[str, Any]:
    done = d["done"]
    state = "read" if d["ask_read"] and done["read_at"] else ("opened" if done["opened"] else "new")
    finished = state == "read" or (not d["ask_read"] and state == "opened")
    return {"id": d["id"], "title": d["title"], "kind": d["kind"], "building": d["building_name"], "version": int(d["version"]),
            "published_at": d["published_at"], "pages": int(d["pages"]), "what_changed": d["what_changed"], "ask_read": bool(d["ask_read"]),
            "state": state, "read_at": done["read_at"] if d["ask_read"] else None, "waiting": waiting(d), "unseen": not done["opened"],
            "reminded_at": None if finished else d["reminded_at"]}


# ---------------------------------------------------------------- what the resident does

def _log(conn: sqlite3.Connection, d: dict[str, Any], card_id: str, action: str, actor: activity.Actor) -> None:
    activity.record(conn, action=action, actor=actor, card_id=card_id, unit_id=d["places"][card_id], building_id=d["building_id"],
                    detail={"doc": d["id"], "version": int(d["version"])})


def mark_opened(conn: sqlite3.Connection, d: dict[str, Any], actor: activity.Actor) -> None:
    """The first opening of this version by each of the cards (a row of the previous holder stays beside it)."""
    now = now_iso()
    for card_id in d["done"]["to_open"]:
        conn.execute("INSERT INTO tenant_document_reads(document_id, version, card_id, unit_id, building_id, opened_at) VALUES (?, ?, ?, ?, ?, ?) "
                     "ON CONFLICT DO NOTHING", (d["id"], d["version"], card_id, d["places"][card_id], d["building_id"], now))
        _log(conn, d, card_id, "document.opened", actor)


def mark_read(conn: sqlite3.Connection, d: dict[str, Any], actor: activity.Actor) -> str:
    """"I have read it" for every card that did not say so yet; the date of the first confirmation."""
    if d["done"]["read_at"]:
        return str(d["done"]["read_at"])
    mark_opened(conn, d, actor)
    now = now_iso()
    for card_id in d["done"]["to_read"]:
        mine = (d["id"], d["version"], card_id)
        conn.execute("UPDATE tenant_document_reads SET read_at = ? WHERE document_id = ? AND version = ? AND card_id = ? AND opened_at = "
                     "(SELECT MAX(opened_at) FROM tenant_document_reads WHERE document_id = ? AND version = ? AND card_id = ?)", (now, *mine, *mine))
        _log(conn, d, card_id, "document.read", actor)
    return now
