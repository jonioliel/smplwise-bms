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
  one read for every try, a decoy's too (T1) - so the attempt's five tries hold for a join code as well.
* `use`: the pairing that matched AND made the device marks it used (once). A refusal after the match (browser pairing off, the device
  limit) keeps it for the resident's next attempt (GATE-PUBLIC-HARDEN-2730, row GATE-JOIN-CODE-EDGES).
* `passes` (TENANTS-GATE-PAIR-RESUME-2730): a live code lets the number's next attempt through the number's hold (the pause after
  three dead attempts, or a per-number cap) - for a resident who refused WhatsApp the code is the only way in, and the hold may come
  from attempts that were not the resident's. Such an attempt gets no WhatsApp code (a decoy hash, nothing is sent), so only the join
  code completes it. The code keeps its minutes and its tries: an attempt goes through the hold only while the attempts since the code
  was made spent fewer than five tries, and the newest one ends the older ones (gate_pairing.start), so the tries against one code
  through the hold stay under two attempts' worth. Without a live code the hold is as before. The administrator's route therefore makes
  a code while the number is held (GATE-PUBLIC-HARDEN-2730 refused it then).
* `make` tells the administrator the hold (GATE-JOIN-CODE-EDGES): the answer carries `held_until`, until when the number's new pairings
  are held as the code is made (`gate_devices.held_until`, the card's `pairing_blocked_until`), else None; a card read before the hold
  began is read again, so its hold row shows it. While the card shows the hold, its dialog tells the administrator before the code is
  made that the resident starts over on the page: an attempt the resident began while the number was held and before the code was
  made is a decoy, and stays one. Read on the administrator's route only; nothing of it is kept or logged.
* `reason` tells the administrator when the code's tries are spent (GATE-JOIN-CODE-EXHAUSTED-HINT-2750; the review of
  GATE-JOIN-CODE-EDGES, L2-2): a stranger who knows the number can spend the tries through the hold with wrong codes, and from then on
  the resident who types the right code is answered "wrong code" - the public answer stays so (T1). The devices view of the card
  carries a closed reason, `spent`, for the system administrator only, and the card says "the tries are used up, make a new code".
The consent stays `no`: pairing with a join code opens the app; it never turns WhatsApp on."""
from __future__ import annotations

import sqlite3
from typing import Any

from ...db import new_id
from . import activity, gate_crypto
from .gate_devices import held_until, iso, number_state

JOIN_MINUTES = 30
THROUGH = 2  # tenant_pair_attempts.card_found of an attempt through the hold (0 a decoy, 1 a real attempt)
# GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the closed list of reasons `reason` names (the wire's TenantPairingState.join_code)
SPENT = "spent"
# the one statement of `passes`, the same for every number (T1): the number's live code and the tries its attempts through the hold spent
_PASS_SQL = ("SELECT j.created_at, j.key_id, (SELECT COALESCE(SUM(a.tries), 0) FROM tenant_pair_attempts a WHERE a.phone_key = j.phone_key "
             f"AND a.card_found = {THROUGH} AND a.created_at >= j.created_at) AS spent FROM tenant_join_codes j WHERE j.phone_key = ? "
             "AND j.used_at IS NULL AND j.replaced_at IS NULL AND j.expires_at > ? ORDER BY j.created_at DESC LIMIT 1")


def needed(conn: sqlite3.Connection, card: dict[str, Any]) -> bool:
    """The card's number refused WhatsApp: a live card of that number has `wa_consent = no`."""
    if not card.get("phone_key"):
        return False
    row = conn.execute("SELECT 1 FROM tenant_cards WHERE phone_key = ? AND removed_at IS NULL AND purged_at IS NULL AND wa_consent = 'no' LIMIT 1",
                       (card["phone_key"],)).fetchone()
    return row is not None


def passes(conn: sqlite3.Connection, key: bytes, phone_key: str, now: float, tries: int) -> str | None:
    """TENANTS-GATE-PAIR-RESUME-2730: since when (UTC ISO, the code's `created_at`) the number's live join code lets an attempt through
    the number's hold, else None - no live code, a code under another module key, or `tries` already spent by the attempts that went
    through the hold since the code was made (`card_found = THROUGH`; an attempt of the number from before the code never counts, even
    in the same second). Read in the start's transaction for every number, a decoy's too (T1)."""
    row = conn.execute(_PASS_SQL, (phone_key or "", iso(now))).fetchone()
    if row is None or row["key_id"] != gate_crypto.key_id(key) or int(row["spent"]) >= tries:
        return None
    return str(row["created_at"])


def reason(conn: sqlite3.Connection, key: bytes, phone_key: str, now: float, tries: int) -> str | None:
    """GATE-JOIN-CODE-EXHAUSTED-HINT-2750: why the number's live join code no longer lets an attempt in, from a closed list - `SPENT`
    while the number is held and the attempts that went through the hold since the code was made spent `tries`: gate_pairing.start
    makes the number's next attempt a decoy, so the resident who types the code is answered "wrong code" and a new code is needed.
    "Held" is the start's own test - a cap or the pause, to its very end - not the card's hold row (`held_until`, which hides a hold
    in its last HOLD_GRACE_S): the reason lasts as long as the resident is refused (security review J-1). Else None: no live code, a
    code that still lets an attempt through, a code under another module key (its tries are not why), or no hold (the usual attempt
    takes the code). The administrator's route only."""
    if not phone_key:
        return None
    row = conn.execute(_PASS_SQL, (phone_key, iso(now))).fetchone()
    if row is None or row["key_id"] != gate_crypto.key_id(key) or int(row["spent"]) < tries:
        return None
    st = number_state(conn, phone_key, now)
    return SPENT if st["capped"] or st["paused_until"] is not None else None


def _hash(key: bytes, join_id: str, code: str) -> str:
    return gate_crypto.derive(key, "join-code", join_id, code).hex()


def make(conn: sqlite3.Connection, key: bytes, card: dict[str, Any], actor: activity.Actor, now: float) -> dict[str, Any]:
    """A new join code of the card's number (on the caller's write connection): {"code", "expires_at", "minutes", "held_until"} - shown
    once. `held_until` (GATE-JOIN-CODE-EDGES): until when the number's new pairings are held, else None - the administrator is told."""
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
    return {"code": code, "expires_at": until, "minutes": JOIN_MINUTES, "held_until": held_until(conn, card["phone_key"], now)}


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
