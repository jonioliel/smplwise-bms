"""TENANTS-PRIVACY-2690: the operator side of residents' privacy (docs/changes/CR-TENANTS-2690.md sections 5.7-5.9 and 13 "Privacy";
docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11 and T19). Routes: routers/tenants_privacy.py. The residents' side (asking for a
copy or for erasure, downloading a ready copy): services/tenants/gate_privacy.py; the allow-list and the copy: gate_privacy_data.py.

* Requests. The management sees the requests of the cards in the buildings it manages NOW (`tenants.manage` on the card's current
  building - a card that moved goes with its request), records one for a resident, makes a copy ready (the resident downloads it in the
  app for `COPY_READY_DAYS`; the management may hand it over itself, logged as an export), carries out an erasure or declines a request
  with a closed reason. A request recorded in the management is carried out by ANOTHER manager than the one who recorded it (no single
  person produces a copy or an erasure without the resident); a resident's own request from the app needs one manager. A request
  closes as `withdrawn` when the card's number changes or the card is purged. Every step leaves its activity row (audited,
  content-free).
* Purge (`purge_card`): a resident who left - the retention pass, after `retention.former_resident_days` - or an erasure. Every
  personal column of the card is cleared and `purged_at` set; the phones and pairing attempts of the number are forgotten unless another
  live card still holds it; the resident's own payment reports go; the card's activity rows keep what changed but no value (a name, the
  number's last digits, a date - retention.forget_card_values); its open requests are withdrawn. The building's rows that point at the
  card (an inquiry, a payment row of the apartment, the activity rows) stay and read "former resident". A card is removed here also when
  its apartment, floor or building was deleted (`remove_card_anyway`; store.remove_card needs live parents).
* Erasure (`erase_card`): the purge now, plus what is about the person only - their inquiries with the conversation and the photos
  (an inquiry that became a ticket keeps its row for the ticket's sake, without the subject, the conversation or the photos), their
  delivery rows of messages, their app-link sends. The activity log keeps its content-free rows (who did what, never what was said);
  they expire with the log's own clock.
* After a restore (`after_restore`): the log is merged, never replaced, so its `privacy.erase` and `card.purged` rows name who was
  erased or purged after the archive was made; those cards are erased / purged again.
* The WhatsApp opt-out word (`on_ha_event`): Home Assistant's inbound WhatsApp events reach this hook (services/ha_sync.py, the same
  hand-off as the tickets module's replies). An inbound message is not authenticated, so it can only WITHDRAW: the agreed word from a
  number sets `wa_consent = no` on that number's live cards (wa.inbound_opt_out) - never a "yes", never another number. The hook runs on
  the websocket thread: it checks the shape and the word without the database and queues the rest on this module's own small worker;
  it answers the same for a number on a card and for any other number, and it never logs or stores the number or the text. A job that
  fails (a locked database) is tried again after `OPT_OUT_RETRY_S`; what was received, applied, changed nothing, retried, given up
  and dropped (a full queue) is counted (`opt_out_counts`, numbers only - the management's retention view shows them)."""
from __future__ import annotations

import datetime as dt
import heapq
import logging
import sqlite3
import threading
import time
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from ...db import now_iso
from ...i18n import Msg, register, t
from ...test_reset import register_reset
from ..delayed_worker import DelayedWorker
from . import activity, card_units, gate_devices, registry, retention, store, wa
from . import gate_privacy_data as pd
from . import settings_doc as sd
from .gate_inquiry_store import delete_inquiry, remove_file
from .model import FieldInvalid

log = logging.getLogger("smplwise.tenants.privacy")
UTC = dt.timezone.utc
ERASE_CONFIRM = "ERASE"
OPT_OUT_QUEUE_MAX = 500
OPT_OUT_RETRY_S: tuple[float, ...] = (30.0, 120.0, 600.0)  # a failed opt-out job is tried again after these delays


TEXTS: dict[str, tuple[str, str]] = {
    "moved": ("הבקשה השתנתה בינתיים. יש לרענן ולנסות שוב.", "The request changed in the meantime. Refresh and try again."),
    "not_open": ("הבקשה כבר טופלה.", "The request was handled already."),
    "not_ready": ("העותק עדיין לא הוכן.", "The copy is not ready yet."),
    "card_purged": ("פרטי הדייר כבר נמחקו, אין מה להעתיק.", "The resident's details were erased already; there is nothing to copy."),
    "files": ("לא ניתן היה למחוק תמונה של פנייה. דבר לא נמחק; נסו שוב מאוחר יותר.",
              "A photo of an inquiry could not be removed. Nothing was erased; try again later."),
    "confirm": ("כדי למחוק יש להקליד ERASE.", "To erase, type ERASE."),
    "copy_failed": ("לא ניתן היה להכין את העותק. דבר לא נמסר.", "The copy could not be made. Nothing was handed over."),
    "second_manager": ("בקשה שנרשמה בהנהלה מאשר מנהל נוסף או מנהל המערכת, לא מי שרשם אותה.",
                       "A request recorded in the management is carried out by another manager or by the system administrator, not by the "
                       "one who recorded it."),
}
register("tenants_privacy", TEXTS)


def text(name: str) -> Msg:
    return t(f"tenants_privacy.{name}")


class PrivacyError(Exception):
    def __init__(self, status: int, code: str, **details: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.details = status, code, details


# ---------------------------------------------------------------- the requests (operator side)

# the card's building NOW (through its apartment's floor, also when the floor or the building was deleted) decides who handles it
_CARD_BUILDING = "COALESCE(f.building_id, r.building_id)"
# TENANTS-PRIVACY-ON-BEHALF: a request the management recorded names its recorder to the management (the user's name now, as the
# resident file's log does - services/tenants/file._names); a request from the app has none
_LIST_SQL = ("SELECT r.*, c.name AS card_name, c.removed_at AS card_removed_at, c.purged_at AS card_purged_at, u.label AS unit_label, "
             f"{_CARD_BUILDING} AS card_building_id, b.name AS building_name, "
             "CASE WHEN r.via = 'management' THEN COALESCE(NULLIF(ua.display_name, ''), ua.username, '') ELSE '' END AS asked_by_name "
             "FROM tenant_privacy_requests r "
             "LEFT JOIN tenant_cards c ON c.id = r.card_id LEFT JOIN tenant_units u ON u.id = c.unit_id LEFT JOIN floors f ON f.id = u.floor_id "
             f"LEFT JOIN buildings b ON b.id = {_CARD_BUILDING} LEFT JOIN users ua ON ua.id = r.asked_by")


def _second_needed(r: Mapping[str, Any], me: str | None) -> bool:
    """The caller recorded this open request in the management: another manager carries it out."""
    return bool(me) and r["via"] == "management" and r["state"] == "open" and r.get("asked_by") == me


def view(r: Mapping[str, Any], me: str | None = None) -> dict[str, Any]:
    """The management's view of one request: the person by name and apartment ("" once the card was purged); `building_id` is the
    card's building now. `second_needed`: `me` (the caller's user id) recorded it - another manager carries it out. `asked_by_name`
    (TENANTS-PRIVACY-ON-BEHALF): who recorded it on the resident's behalf ("" for a request from the app, or a user no longer known)."""
    return {"id": r["id"], "kind": r["kind"], "state": r["state"], "via": r["via"], "asked_by_name": r.get("asked_by_name") or "",
            "reason": r["reason"], "created_at": r["created_at"],
            "handled_at": r["handled_at"], "ready_until": r["ready_until"], "revision": int(r["revision"]),
            "building_id": r.get("card_building_id") or r["building_id"], "building": r.get("building_name") or "",
            "second_needed": _second_needed(r, me),
            "card": {"id": r["card_id"], "name": r.get("card_name") or "", "unit": r.get("unit_label") or "",
                     "removed": r.get("card_removed_at") is not None, "purged": r.get("card_purged_at") is not None}}


def list_requests(conn: sqlite3.Connection, buildings: set[str] | None, *, state: str | None = None, limit: int = 200,
                  me: str | None = None) -> list[dict[str, Any]]:
    """The requests of the cards in `buildings` now (None = every building, deleted ones included)."""
    if buildings is not None and not buildings:
        return []
    where, args = "1 = 1", []
    if buildings is not None:
        where, args = f"{_CARD_BUILDING} IN ({','.join('?' * len(buildings))})", list(sorted(buildings))
    if state == "open":
        where += " AND r.state IN ('open', 'ready')"
    elif state:
        where += " AND r.state = ?"
        args.append(state)
    rows = conn.execute(f"{_LIST_SQL} WHERE {where} ORDER BY CASE r.state WHEN 'open' THEN 0 WHEN 'ready' THEN 1 ELSE 2 END, r.created_at DESC, r.id "
                        "LIMIT ?", (*args, limit)).fetchall()
    return [view(dict(r), me) for r in rows]


def get_request(conn: sqlite3.Connection, request_id: str) -> dict[str, Any] | None:
    r = conn.execute(f"{_LIST_SQL} WHERE r.id = ?", (request_id,)).fetchone()
    return dict(r) if r else None


def _moved(r: Mapping[str, Any], revision: Any) -> None:
    if not isinstance(revision, int) or isinstance(revision, bool) or revision != int(r["revision"]):
        raise PrivacyError(409, "tenants_privacy_moved")


def _settle(conn: sqlite3.Connection, r: Mapping[str, Any], state: str, actor: activity.Actor, **extra: Any) -> None:
    sets = ", ".join(f"{k} = ?" for k in extra)
    conn.execute(f"UPDATE tenant_privacy_requests SET state = ?, handled_at = ?, handled_by = ?, revision = revision + 1"
                 f"{', ' + sets if sets else ''} WHERE id = ? AND revision = ?",
                 (state, now_iso(), actor.ref or actor.kind, *extra.values(), r["id"], r["revision"]))


def record(conn: sqlite3.Connection, card: Mapping[str, Any], kind: str, actor: activity.Actor) -> tuple[dict[str, Any], bool]:
    """The management records a resident's request on their behalf (by phone, at the office, in writing) - the same request the app
    asks: it opens, waits and is carried out by another manager. An open one of that kind (asked in the app, or recorded earlier) is
    returned as it is: (the request, True); a new one: (the request, False)."""
    if kind not in pd.KINDS:
        raise FieldInvalid("kind", "choice")
    existing = pd.open_request(conn, card["id"], kind) is not None
    asked = pd.ask(conn, cards=[dict(card)], kind=kind, via="management", actor=actor, asked_by=actor.ref)
    return view(get_request(conn, asked[0]["id"]) or {}, actor.ref), existing


def fulfil(conn: sqlite3.Connection, data_dir: Path, r: Mapping[str, Any], revision: Any, actor: activity.Actor, *, confirm: Any = None) -> dict[str, Any]:
    """A copy becomes ready for its window; an erasure is carried out (`confirm` must be ERASE) and done. A request recorded in the
    management is carried out by another manager than the one who recorded it (409 `tenants_privacy_second_manager`)."""
    _moved(r, revision)
    if r["state"] != "open":
        raise PrivacyError(409, "tenants_privacy_not_open")
    if _second_needed(r, actor.ref):
        raise PrivacyError(409, "tenants_privacy_second_manager")
    if r["kind"] == "copy":
        if r.get("card_purged_at"):
            raise PrivacyError(409, "tenants_privacy_card_purged")
        _settle(conn, r, "ready", actor, ready_until=pd.ready_until())
        activity.record(conn, action="privacy.ready", actor=actor, card_id=r["card_id"], building_id=r["building_id"], detail={"kind": "copy"})
    else:
        if confirm != ERASE_CONFIRM:
            raise FieldInvalid("confirm", "required")
        erase_card(conn, data_dir, r["card_id"], actor, request_id=r["id"])
        _settle(conn, r, "done", actor)
    return view(get_request(conn, r["id"]) or {}, actor.ref)


def decline(conn: sqlite3.Connection, r: Mapping[str, Any], revision: Any, reason: Any, actor: activity.Actor) -> dict[str, Any]:
    _moved(r, revision)
    if reason not in pd.DECLINE_REASONS:
        raise FieldInvalid("reason", "choice")
    if r["state"] not in pd.OPEN_STATES:
        raise PrivacyError(409, "tenants_privacy_not_open")
    _settle(conn, r, "declined", actor, reason=reason)
    activity.record(conn, action="privacy.declined", actor=actor, card_id=r["card_id"], building_id=r["building_id"],
                    detail={"kind": r["kind"], "reason": reason})
    return view(get_request(conn, r["id"]) or {}, actor.ref)


def copy_of_request(conn: sqlite3.Connection, r: Mapping[str, Any], *, withheld: set[str] | frozenset[str] = frozenset()) -> dict[str, Any]:
    """The copy of a ready request's card (the management hands it over) - only inside its window and while the card is not purged;
    `withheld`: the parts the caller may not see (pd.WITHHOLD). Built on the caller's (read) connection."""
    if r["state"] != "ready" or r["kind"] != "copy" or not r.get("ready_until") or str(r["ready_until"]) <= now_iso():
        raise PrivacyError(409, "tenants_privacy_not_ready")
    if r.get("card_purged_at"):
        raise PrivacyError(409, "tenants_privacy_card_purged")
    return pd.build_copy(conn, [{"id": r["card_id"]}], withheld=withheld)


def withdraw_requests(conn: sqlite3.Connection, card_id: str, *, why: str, keep: str | None = None) -> int:
    """Close the card's open and ready requests as `withdrawn` (its number changed, or it was purged); `keep` = the request being
    carried out now. One activity row each (audited)."""
    rows = conn.execute("SELECT id, building_id, kind FROM tenant_privacy_requests WHERE card_id = ? AND state IN ('open', 'ready') AND id != ?",
                        (card_id, keep or "")).fetchall()
    for r in rows:
        conn.execute("UPDATE tenant_privacy_requests SET state = 'withdrawn', handled_at = ?, handled_by = 'system', revision = revision + 1 "
                     "WHERE id = ?", (now_iso(), r["id"]))
        activity.record(conn, action="privacy.withdrawn", actor=activity.Actor("system", "privacy"), card_id=card_id,
                        building_id=r["building_id"], detail={"kind": r["kind"], "why": why})
    return len(rows)


def card_hook(conn: sqlite3.Connection, event: str, before: dict[str, Any], after: dict[str, Any] | None) -> None:
    """registry's card hook: a new number on the card withdraws its open and ready requests (the card may now be another person's -
    a ready copy of the previous one never reaches the new number; review P7)."""
    if event == "phone_changed" and before and before.get("id"):
        withdraw_requests(conn, before["id"], why="number_changed")


registry.register_card_hook(card_hook)


# ---------------------------------------------------------------- purge and erasure

_CLEARED = ("name = '', phone = '', phone_key = '', phone_confirmed_at = NULL, wa_consent = 'unknown', wa_consent_at = NULL, "
            "wa_consent_via = NULL, wa_consent_notice = NULL, marketing_consent = 'unknown', marketing_consent_at = NULL, lives_from = NULL, "
            "lives_until = NULL, lang = 'he', link_sent_at = NULL, link_sent_count = 0, note = '', role = 'other'")


def _forget_number(conn: sqlite3.Connection, phone_key: str) -> int:
    """The phones, their keys and replayed answers, and the pairing attempts of a number no live card holds any more."""
    if not phone_key:
        return 0
    if conn.execute("SELECT 1 FROM tenant_cards WHERE phone_key = ? AND removed_at IS NULL LIMIT 1", (phone_key,)).fetchone():
        return 0  # another live card keeps the number (and its phones)
    gate_devices.end_number(conn, phone_key, reason="card_removed", actor=activity.Actor("system", "privacy"))
    devices = [r[0] for r in conn.execute("SELECT id FROM tenant_devices WHERE phone_key = ?", (phone_key,))]
    for did in devices:
        conn.execute("DELETE FROM tenant_device_tokens WHERE device_id = ?", (did,))
        conn.execute("DELETE FROM tenant_gate_requests WHERE device_id = ?", (did,))
        conn.execute("DELETE FROM tenant_app_seen WHERE device_id = ?", (did,))
        conn.execute("DELETE FROM tenant_devices WHERE id = ?", (did,))
    conn.execute("DELETE FROM tenant_pair_attempts WHERE phone_key = ?", (phone_key,))
    conn.execute("DELETE FROM tenant_join_codes WHERE phone_key = ?", (phone_key,))  # RELEASE-2690-TRAIN: row ANSWERS-A's join codes
    return len(devices)


def remove_card_anyway(conn: sqlite3.Connection, card_id: str, actor: activity.Actor, *, at: str | None = None) -> int:
    """Remove a live card also when its apartment, floor or building was deleted (store.remove_card needs live parents - review P4):
    `removed_at` = `at` (the pass's clock) or now, its activity row, the card hooks (its phones end). 1 when removed now."""
    c = conn.execute("SELECT c.*, u.floor_id AS floor_id, f.building_id AS building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
                     "JOIN floors f ON f.id = u.floor_id WHERE c.id = ?", (card_id,)).fetchone()
    if c is None or c["removed_at"] is not None:
        return 0
    stamp = now_iso()
    conn.execute("UPDATE tenant_cards SET removed_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND removed_at IS NULL",
                 (at or stamp, stamp, card_id))
    card = dict(c)
    activity.record(conn, action="card.removed", actor=actor, card_id=card_id, unit_id=card["unit_id"], building_id=card["building_id"])
    registry.card_event(conn, "removed", card, None)
    return 1


def purge_card(conn: sqlite3.Connection, card_id: str, *, why: str, keep_request: str | None = None) -> int:
    """Clear a REMOVED card's personal columns (1 when it was purged now, 0 when it was purged already or is live); the values in its
    activity rows and its open requests (but `keep_request`, the one being carried out) go with them."""
    c = conn.execute("SELECT c.*, f.building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
                     "WHERE c.id = ?", (card_id,)).fetchone()
    if c is None or c["removed_at"] is None or c["purged_at"] is not None:
        return 0
    stamp = now_iso()
    conn.execute(f"UPDATE tenant_cards SET {_CLEARED}, purged_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (stamp, stamp, card_id))
    _forget_number(conn, c["phone_key"])
    conn.execute("DELETE FROM tenant_payment_reports WHERE card_id = ?", (card_id,))  # with the note of "I paid" (ANSWERS-B Q14)
    conn.execute("DELETE FROM tenant_join_codes WHERE card_id = ?", (card_id,))  # RELEASE-2690-TRAIN: row ANSWERS-A's join codes
    card_units.delete_for_card(conn, card_id)  # TENANTS-MULTI-UNIT: the links to its extra units go with the person
    retention.forget_card_values(conn, card_id)
    withdraw_requests(conn, card_id, why="card_purged", keep=keep_request)
    activity.record(conn, action="card.purged", actor=activity.Actor("system", "privacy"), card_id=card_id, unit_id=c["unit_id"],
                    building_id=c["building_id"], detail={"why": why})
    return 1


def erase_card(conn: sqlite3.Connection, data_dir: Path, card_id: str, actor: activity.Actor, *, request_id: str | None = None) -> dict[str, int]:
    """Erase one resident now: remove the card when it is live, purge it, and delete what is about this person only. A photo file that
    cannot be removed stops the erasure (PrivacyError 503; nothing of it is kept - the caller's transaction rolls back)."""
    c = conn.execute("SELECT c.*, f.building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
                     "WHERE c.id = ?", (card_id,)).fetchone()
    if c is None:
        raise PrivacyError(404, "not_found")
    out = {"inquiries": 0, "kept_for_tickets": 0, "deliveries": 0, "link_sends": 0}
    for q in conn.execute("SELECT id, ticket_id FROM tenant_inquiries WHERE card_id = ?", (card_id,)).fetchall():
        if q["ticket_id"]:
            for f in conn.execute("SELECT id, path FROM tenant_inquiry_files WHERE inquiry_id = ?", (q["id"],)).fetchall():
                if remove_file(data_dir, f["path"]) is None:
                    raise PrivacyError(503, "tenants_privacy_files")
            conn.execute("DELETE FROM tenant_inquiry_files WHERE inquiry_id = ?", (q["id"],))
            conn.execute("DELETE FROM tenant_inquiry_messages WHERE inquiry_id = ?", (q["id"],))
            conn.execute("DELETE FROM tenant_gate_requests WHERE route = ?", (f"inquiries.reply:{q['id']}",))
            conn.execute("UPDATE tenant_inquiries SET subject = '', device_id = '', client_request_id = '', updated_at = ?, revision = revision + 1 "
                         "WHERE id = ?", (now_iso(), q["id"]))
            out["kept_for_tickets"] += 1
            continue
        r = delete_inquiry(conn, data_dir, q["id"])
        if not r.ok:
            raise PrivacyError(503, "tenants_privacy_files")
        out["inquiries"] += 1
    out["deliveries"] = int(conn.execute("DELETE FROM tenant_message_recipients WHERE card_id = ?", (card_id,)).rowcount or 0)
    out["link_sends"] = int(conn.execute("DELETE FROM tenant_link_sends WHERE card_id = ?", (card_id,)).rowcount or 0)
    remove_card_anyway(conn, card_id, actor)
    purge_card(conn, card_id, why="erased", keep_request=request_id)
    activity.record(conn, action="privacy.erase", actor=actor, card_id=card_id, unit_id=c["unit_id"], building_id=c["building_id"],
                    detail={**out, **({"request": request_id} if request_id else {})})
    return out


# ---------------------------------------------------------------- inbound opt-out

# ---------------------------------------------------------------- after a restore (review P5, P13)

def reconcile(conn: sqlite3.Connection, data_dir: Path | str, actor: activity.Actor) -> dict[str, int]:
    """Erase / purge again every card the log says was erased or purged that still holds data (`purged_at` empty): after a restore of
    an archive made before the erasure (inside the restore's transaction), and in every hourly retention pass - so a card whose
    re-erasure failed during the restore is tried again by itself (re-review N1). Each card in a savepoint of its own; one that fails is
    counted and logged without a value, and the rest goes on. Returns {"erased", "purged", "failed"}."""
    out = {"erased": 0, "purged": 0, "failed": 0}

    def again(action: str) -> list[str]:
        return [r[0] for r in conn.execute("SELECT DISTINCT a.card_id FROM tenant_activity a JOIN tenant_cards c ON c.id = a.card_id "
                                           "WHERE a.action = ? AND c.purged_at IS NULL ORDER BY a.card_id", (action,))]

    erased = again("privacy.erase")
    for kind, ids in (("erased", erased), ("purged", [cid for cid in again("card.purged") if cid not in set(erased)])):
        for cid in ids:
            try:
                with retention._savepoint(conn):
                    if kind == "erased":
                        erase_card(conn, Path(data_dir), cid, actor)
                    else:
                        remove_card_anyway(conn, cid, actor)
                        purge_card(conn, cid, why="left")
                out[kind] += 1
            except Exception as exc:  # noqa: BLE001 - counted; the restore goes on
                out["failed"] += 1
                log.warning("tenants privacy: a card could not be erased again (%s); the next retention pass tries again", type(exc).__name__)
    return out


def after_restore(conn: sqlite3.Connection, data_dir: Path | str) -> dict[str, int]:
    """After a restore (review P5): `reconcile` as the restore. Returns {"erased", "purged", "failed"} - the restore's answer and its
    audit row carry them."""
    return reconcile(conn, data_dir, activity.Actor("system", "restore"))


# ---------------------------------------------------------------- inbound opt-out

COUNT_KEYS: tuple[str, ...] = ("received", "applied", "unchanged", "retried", "failed", "dropped")
COUNTS: dict[str, int] = dict.fromkeys(COUNT_KEYS, 0)
_COUNTS_LOCK = threading.Lock()


def _count(key: str) -> None:
    with _COUNTS_LOCK:
        COUNTS[key] += 1


def opt_out_counts() -> dict[str, int]:
    """Since the process started: opt-out words received (queued), applied (a card's consent withdrawn), unchanged (no live card of the
    number, or its consent was off already, or the module is off), retried, failed (given up after the retries), dropped (a full queue)."""
    with _COUNTS_LOCK:
        return {k: COUNTS[k] for k in COUNT_KEYS}


class _OptOutJob:
    """One opt-out word from one number (the word is one of wa.OPT_OUT_WORDS - checked before it was queued)."""
    __slots__ = ("digits", "word", "tries")

    def __init__(self, digits: str, word: str) -> None:
        self.digits, self.word, self.tries = digits, word, 0


class OptOutWorker(DelayedWorker):
    """A thread of its own for the opt-out word: the websocket thread only queues (never a database call there)."""

    def __init__(self, db: Any) -> None:
        super().__init__(db, name="tenants-optout", queue_max=OPT_OUT_QUEUE_MAX, log=log, what="tenants opt-out")
        self._start()

    def submit(self, digits: str, word: str) -> bool:
        """Queue one job; False when the queue is full (a flood of opt-out words is dropped, whatever the number)."""
        with self.lock:
            if len(self.heap) >= OPT_OUT_QUEUE_MAX:
                full = True
            else:
                full = False
                heapq.heappush(self.heap, (time.monotonic(), next(self.seq), _OptOutJob(digits, word)))
        if full:
            _count("dropped")
            return False
        _count("received")
        self._wake()
        return True

    def _run_job(self, job: _OptOutJob) -> None:
        with self.db.connection(label="tenants.privacy.optout") as conn:
            if not sd.module_on(conn):
                changed: list[str] = []  # the module is off: an inbound message changes nothing
            else:
                changed = wa.inbound_opt_out(conn, phone_key=store.phone_key(conn, job.digits), text=job.word)
        _count("applied" if changed else "unchanged")

    def _job_failed(self, job: Any) -> None:
        """Tried again after a delay (a locked database, an unreadable key at that moment); given up after the last retry."""
        if isinstance(job, _OptOutJob) and job.tries < len(OPT_OUT_RETRY_S):
            delay = float(OPT_OUT_RETRY_S[job.tries])
            job.tries += 1
            with self.lock:
                heapq.heappush(self.heap, (time.monotonic() + delay, next(self.seq), job))
            _count("retried")
            self._wake()
            return
        _count("failed")
        log.warning("tenants opt-out job failed")  # never the number


class _Inbound:
    """The opt-out worker of this process (one per database), started on the first opt-out word."""

    def __init__(self) -> None:
        self.worker: OptOutWorker | None = None
        self.db: Any = None

    def submit(self, db: Any, digits: str, word: str) -> bool:
        if self.worker is None or self.db is not db:
            if self.worker is not None:
                self.worker.stop()
            self.worker, self.db = OptOutWorker(db), db
        return self.worker.submit(digits, word)

    def drain(self, timeout: float = 10.0) -> bool:
        return True if self.worker is None else self.worker.drain(timeout)

    def reset(self) -> None:
        if self.worker is not None:
            self.worker.stop()
        self.worker, self.db = None, None


INBOUND = _Inbound()


# ---------------------------------------------------------------- inbound opt-out (the hook: never a "yes")

def on_ha_event(db: Any, msg: Mapping[str, Any]) -> bool:
    """ha_sync's hand-off of an inbound WhatsApp event (the websocket thread; no database here). True when the message is the opt-out
    word from one number (queued: the worker withdraws that number's consent); False otherwise. The answer does not depend on whether the
    number is on a card. An inbound message can only withdraw - this path has no way to record consent."""
    from ..tickets.inbound import EVENT_BUTTON, normalise

    try:
        m = normalise(msg)
    except Exception:  # noqa: BLE001 - a malformed event is ignored, never logged (it holds a number and a text)
        return False
    if m is None or m.event_type == EVENT_BUTTON or m.sender_is_group or not m.sender_digits or m.content_too_long:
        return False
    if not wa.is_opt_out_word(m.content):
        return False
    return INBOUND.submit(db, m.sender_digits, m.content)


# ---------------------------------------------------------------- the reply subscription follows the module

def wanted(conn: sqlite3.Connection) -> bool:
    """Tenant Relations wants Home Assistant's inbound WhatsApp events while the module is on (the opt-out word)."""
    try:
        return sd.module_on(conn)
    except sqlite3.Error:
        return False


_FOLLOW = {"want": None}


def follow_subscription(db: Any) -> None:
    """The janitor's tick: when the module was switched on or off, ask ha_sync to subscribe (or to re-judge with the tickets module)."""
    try:
        with db.connection(mode="read", label="tenants.privacy.follow") as conn:
            want = wanted(conn)
    except Exception:  # noqa: BLE001
        return
    if want == _FOLLOW["want"]:
        return
    _FOLLOW["want"] = want
    try:
        from .. import ha_sync

        ha_sync.SYNC.inbound_rejudge()
    except Exception:  # noqa: BLE001 - the next session subscribes from the database anyway
        log.debug("tenants opt-out subscription follow failed", exc_info=True)


def _reset() -> None:
    INBOUND.reset()
    _FOLLOW["want"] = None
    with _COUNTS_LOCK:
        COUNTS.update(dict.fromkeys(COUNT_KEYS, 0))


register_reset(__name__, ("INBOUND", "_FOLLOW", "COUNTS"), _reset)
