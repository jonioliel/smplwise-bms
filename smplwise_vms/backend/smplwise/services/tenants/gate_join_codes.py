"""TENANTS-ANSWERS-A-2690 (owner answer Q58 of 16.12): the system administrator's one-time join code for a resident whose number refused
WhatsApp (migration 0250; docs/changes/TENANTS-ANSWERS-A-2690.md).

A number that refused WhatsApp (`wa_consent = no` on any of its live cards) never gets a pairing code by WhatsApp (services/tenants/wa.py
`_code_target`, review M3) - and this does not change: a join code is never sent by WhatsApp or by anything else. The administrator
produces it in the resident's card (routers/tenants_devices.py, `system.configure` only, through the per-user reveal window) and hands it
over in person; the answer is the only place the code ever appears.

* `make`: six digits (the page's code field), alive `JOIN_MINUTES`; one live code per number - a new one replaces the previous one. The row
  keeps a keyed hash under the gate's module key over its id and the code, never the code. One activity row `pair.join_code` (audited
  through the `pair.` prefix) with the minutes and the row id - never the code or the number.
* `match`: the resident starts a pairing on the page with the number as usual (the WhatsApp side refuses to send, so the attempt ends
  `undelivered`) and types the join code instead. The gate's verify reads the number's live code in the transaction of the try - the same
  one read for every try, a decoy's too (T1) - so the attempt's five tries and the number's daily pause hold for a join code as well.
* `use`: the pairing that matched AND made the device marks it used (once). A refusal after the match (browser pairing off, the device
  limit) keeps it for the resident's next attempt (GATE-PUBLIC-HARDEN-2730, row GATE-JOIN-CODE-EDGES).
* The administrator's route refuses to make a code while the number's pairing is paused or at its cap (`blocked_until`): every attempt
  of the number is then a decoy, so a code made then could not work - the administrator is told until when instead.
The consent stays `no`: pairing with a join code opens the app; it never turns WhatsApp on."""
from __future__ import annotations

import sqlite3
from typing import Any

from ...db import new_id
from . import activity, gate_crypto, gate_devices
from .gate_devices import iso

JOIN_MINUTES = 30
BLOCK_GRACE_S = 120  # GATE-PUBLIC-HARDEN-2730: a pause or cap that ends this soon does not refuse a join code


def needed(conn: sqlite3.Connection, card: dict[str, Any]) -> bool:
    """The card's number refused WhatsApp: a live card of that number has `wa_consent = no`."""
    if not card.get("phone_key"):
        return False
    row = conn.execute("SELECT 1 FROM tenant_cards WHERE phone_key = ? AND removed_at IS NULL AND purged_at IS NULL AND wa_consent = 'no' LIMIT 1",
                       (card["phone_key"],)).fetchone()
    return row is not None


def blocked_until(conn: sqlite3.Connection, phone_key: str, now: float) -> str | None:
    """GATE-PUBLIC-HARDEN-2730 (row GATE-JOIN-CODE-EDGES): until when (UTC ISO) the number's pairing is paused or at its cap - while it
    is, every attempt of the number is a decoy and no join code can match - else None. A block that ends within BLOCK_GRACE_S (the
    number's one-a-minute cap, right after the resident's own try) is None: it is over before the code is handed over."""
    st = gate_devices.number_state(conn, phone_key, now)
    times = [x for x in (st["paused_until"], st["capped_until"]) if x]
    until = max(times) if times else None
    return until if until is not None and until > iso(now + BLOCK_GRACE_S) else None


def _hash(key: bytes, join_id: str, code: str) -> str:
    return gate_crypto.derive(key, "join-code", join_id, code).hex()


def make(conn: sqlite3.Connection, key: bytes, card: dict[str, Any], actor: activity.Actor, now: float) -> dict[str, Any]:
    """A new join code of the card's number (on the caller's write connection): {"code", "expires_at", "minutes"} - shown once."""
    code = gate_crypto.new_code()
    join_id = new_id()
    stamp, until = iso(now), iso(now + JOIN_MINUTES * 60)
    conn.execute("UPDATE tenant_join_codes SET replaced_at = ? WHERE phone_key = ? AND used_at IS NULL AND replaced_at IS NULL",
                 (stamp, card["phone_key"]))
    conn.execute("INSERT INTO tenant_join_codes(id, phone_key, card_id, code_hash, key_id, created_by, created_at, expires_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                 (join_id, card["phone_key"], card["id"], _hash(key, join_id, code), gate_crypto.key_id(key), actor.ref or "", stamp, until))
    activity.record(conn, action="pair.join_code", actor=actor, card_id=card["id"], unit_id=card.get("unit_id"),
                    building_id=card.get("building_id"), detail={"minutes": JOIN_MINUTES, "join": join_id})
    return {"code": code, "expires_at": until, "minutes": JOIN_MINUTES}


def match(conn: sqlite3.Connection, key: bytes, phone_key: str, code: str, now: float) -> str | None:
    """The id of the number's live join code that `code` is, else None. The same one read for every try (a decoy's too)."""
    row = conn.execute("SELECT id, code_hash, key_id FROM tenant_join_codes WHERE phone_key = ? AND used_at IS NULL AND replaced_at IS NULL "
                       "AND expires_at > ? ORDER BY created_at DESC LIMIT 1", (phone_key or "", iso(now))).fetchone()
    if row is None:
        gate_crypto.equal(_hash(key, "none", code), gate_crypto.decoy_code_hash())  # the same work as a compare
        return None
    if row["key_id"] != gate_crypto.key_id(key):
        return None
    return row["id"] if gate_crypto.equal(_hash(key, row["id"], code), row["code_hash"]) else None


def use(conn: sqlite3.Connection, join_id: str, now: float) -> bool:
    return conn.execute("UPDATE tenant_join_codes SET used_at = ? WHERE id = ? AND used_at IS NULL", (iso(now), join_id)).rowcount == 1
