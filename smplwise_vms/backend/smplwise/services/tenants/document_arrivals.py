"""TENANT-DOCUMENTS-2820: "a new document" for whoever could not see it yet when it was published (docs/changes/TENANT-DOCUMENTS-2820.md).

The message of a publication goes only to the people who may open the document at that moment. A resident, or an extra unit of one, whose first
day (`lives_from`) was still ahead gets the same message when the day comes: once, in the daytime of the site, by the channels of any message.
Nothing is stored for it: the message of the publication says when it was sent and to whom, the card and its link say when they were written and
when they begin. Whoever was added after the publication is not told of it, like every new resident; nor is whoever opened it already."""
from __future__ import annotations

import datetime as dt
import logging
import sqlite3
from typing import Any

from ...audit import audit
from ...db import new_id
from ...test_reset import register_reset
from ..janitors import Every
from . import audience, delivery, documents, gate_devices
from . import gate_document_store as store
from . import messages as ms
from . import settings_doc as sd
from .document_rules import message_key, message_keys

log = logging.getLogger(__name__)
EVERY = Every(600)
FROM_HOUR, TO_HOUR = 9, 20  # by the site's clock
WINDOW_DAYS = 7  # a server that was off when the day came still tells them

_BEGIN = ("SELECT p.card_id, p.unit_id, p.created_at, f.building_id FROM ("
          "SELECT c.id AS card_id, c.unit_id, COALESCE(c.lives_from, '') AS first, c.created_at FROM tenant_cards c WHERE c.removed_at IS NULL "
          "UNION ALL SELECT l.card_id, l.unit_id, MAX(COALESCE(c.lives_from, ''), COALESCE(l.lives_from, '')), MAX(c.created_at, l.created_at) "
          "FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id WHERE c.removed_at IS NULL) p "
          "JOIN tenant_units u ON u.id = p.unit_id JOIN floors f ON f.id = u.floor_id WHERE p.first > ? AND p.first <= ?")


def _beginning(conn: sqlite3.Connection) -> dict[str, list[tuple[str, str, str]]]:
    """{building: [(card, unit, written at)]} of the places whose first day came in the last days."""
    day = gate_devices.today(conn)
    since = (dt.date.fromisoformat(day) - dt.timedelta(days=WINDOW_DAYS)).isoformat()
    out: dict[str, list[tuple[str, str, str]]] = {}
    for r in conn.execute(_BEGIN, (since, day)).fetchall():
        out.setdefault(r["building_id"], []).append((r["card_id"], r["unit_id"], r["created_at"]))
    return out


def _owed(conn: sqlite3.Connection, d: dict[str, Any], places: list[tuple[str, str, str]]) -> tuple[sqlite3.Row, list[dict[str, Any]]] | None:
    """The last message of a publication of `d`, and the people among `places` who were waiting for their day when it was sent."""
    span = message_keys(d["id"])
    sent = [r for r in conn.execute("SELECT * FROM tenant_messages WHERE send_key >= ? AND send_key < ? AND state = 'sent' ORDER BY rowid DESC", span).fetchall()
            if r["send_key"].count(":") == 2]
    rule = store.rule_of(d["audience_json"])
    if not sent or rule is None:
        return None
    only = {(card, unit) for card, unit, written in places if written <= sent[0]["sent_at"]}
    told = {r[0] for r in conn.execute("SELECT r.card_id FROM tenant_message_recipients r JOIN tenant_messages m ON m.id = r.message_id "
                                       "WHERE m.send_key >= ? AND m.send_key < ?", span).fetchall()}
    cards = audience.resolve(conn, d["building_id"], rule, only=only, day=gate_devices.today(conn))
    did = store.reads(conn, d, cards)
    cards = [c for c in cards if c["id"] not in told and c["id"] not in did]
    return (sent[0], cards) if cards else None


def tell(db: Any, hour: int | None = None) -> int:
    """Send what is due now; how many people it reached a message for."""
    with db.connection(mode="read", label="tenants.documents.arrivals") as conn:
        now = dt.datetime.now(gate_devices.zone(conn)).hour if hour is None else hour
        if not FROM_HOUR <= now < TO_HOUR or not sd.module_on(conn) or not _beginning(conn):
            return 0
    people, out = 0, []
    with db.connection(label="tenants.documents.arrivals") as conn:
        settings = sd.read(conn)
        for building, places in _beginning(conn).items():
            if not store.enabled(conn, building, settings):
                continue
            for (did,) in conn.execute("SELECT id FROM tenant_documents WHERE building_id = ? AND state = 'published' ORDER BY rowid", (building,)).fetchall():
                d = documents.get(conn, did)
                # a file that waits for its pages after a restore cannot be opened yet: whoever is told then is told when it can
                owed = _owed(conn, d, places) if d and d["file_state"] == "ready" else None
                if d is None or owed is None:
                    continue
                first, cards = owed
                content = documents.message_text("new", d["title"], bool(d["ask_read"]))
                plan = delivery.build(conn, building, cards, urgent=False, whatsapp=True, board=False, publishing=False)
                m, jobs = ms.create(conn, building_id=building, rule=store.rule_of(d["audience_json"]) or {}, content=content, plan=plan,
                                    plan_hash=first["plan_hash"], send_key=message_key(did, int(d["version"]), f"later:{new_id()}"),
                                    author_id=first["author_id"], author_kind=first["author_kind"], notice_id=None)
                audit(conn, actor=None, action="tenants.document.told_later", decision="allowed", resource_type="tenant_document", resource_id=did,
                      details={"building": building, "people": plan.people, "in_app": plan.in_app, "by_whatsapp": plan.by_whatsapp})
                out.append((m["id"], jobs))
                people += plan.people
    for message_id, jobs in out:
        ms.dispatch(db, message_id, jobs, urgent=False, publishing=False)
    return people


def janitor(db: Any) -> None:
    """main.janitor_tick (services/janitors.py): every ten minutes."""
    if EVERY.due():
        tell(db)


register_reset(__name__, ("EVERY",), EVERY.reset)
