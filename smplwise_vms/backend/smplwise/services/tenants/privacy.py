"""TENANTS-PRIVACY-2690: the operator side of residents' privacy (docs/changes/CR-TENANTS-2690.md sections 5.7-5.9 and 13 "Privacy";
docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11 and T19). Routes: routers/tenants_privacy.py. The residents' side (asking for a
copy or for erasure, downloading a ready copy): services/tenants/gate_privacy.py; the allow-list and the copy: gate_privacy_data.py.

* Requests. The management sees the requests of the cards in the buildings it manages NOW (`tenants.manage` on the card's current
  building - a card that moved goes with its request), records one for a resident, makes a copy ready (the resident downloads it in the
  app for `COPY_READY_DAYS`; the management may hand it over itself, logged as an export), carries out an erasure or declines a request
  with a closed reason. A request recorded in the management is carried out by ANOTHER manager than the one who recorded it (no single
  person produces a copy or an erasure without the resident); a resident's own request from the app needs one manager. A request
  closes as `withdrawn` when the card's number changes, or - a copy - when the card is purged. Every step leaves its activity row
  (audited, content-free). TENANTS-FORMER-RESIDENT-REQUESTS-2730 (review F6 M2, owner rule 2a): a former resident (a removed card, or
  one of a deleted apartment, floor or building; `former_card`) has no app any more, so the management records their request - a
  manager of the card's building only, without the wait and the notice (nobody can cancel on a page that is gone); after the purge
  only an erasure of what is left.
* Purge (`purge_card`): a resident who left - the retention pass, after `retention.former_resident_days` - or an erasure. Every
  personal column of the card is cleared and `purged_at` set; the phones and pairing attempts of the number are forgotten unless another
  live card still holds it; the resident's own payment reports go; the card's activity rows keep what changed but no value (a name, the
  number's last digits, a date - retention.forget_card_values); its open copies are withdrawn. TENANTS-ERASE-SURVIVES-DEPARTURE-2730
  (review F6 M1, owner rules 1a and 5a): an open erasure of a resident who left survives the purge - the pass carries out the
  resident's own one (`erase_owed`), one that needs a second person waits for another manager - and the card's open inquiries are
  closed as "resident left" (`close_left_inquiries`), so their clock starts. The building's rows that point at the card (an inquiry, a
  payment row of the apartment, the activity rows) stay and read "former resident". A card is removed here also when its apartment,
  floor or building was deleted (`remove_card_anyway`; store.remove_card needs live parents).
* Erasure (`erase_card`): the purge now, plus what is about the person only - their inquiries with the conversation and the photos
  (an inquiry that became a ticket keeps its row for the ticket's sake, without the subject, the conversation or the photos), their
  delivery rows of messages, their app-link sends. The activity log keeps its content-free rows (who did what, never what was said);
  they expire with the log's own clock.
* After a restore (`after_restore`): the log is merged, never replaced, so its `privacy.erase` and `card.purged` rows name who was
  erased or purged after the archive was made; those cards are erased / purged again - and (TENANTS-RESTORE-REPLAYS-REMOVAL-2730,
  review F6 M4) its `card.removed` rows name who left: a card live again is removed again at that time. TENANTS-PRIVACY-BEHALF-HARDEN-
  2720: the same log keeps a resident's "I did not ask for this" (`withdraw_again`) and the limits of records on a resident's behalf
  (`_within_limits`).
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
from functools import partial
from pathlib import Path
from typing import Any

from ...db import now_iso
from ...i18n import Msg, register, t
from ...test_reset import register_reset
from .. import customers
from ..delayed_worker import DelayedWorker
from . import activity, card_units, gate_devices, gate_number_watch, messages, registry, retention, store, wa
from . import gate_privacy_data as pd
from . import settings_doc as sd
from .gate_inquiry_store import delete_inquiry, remove_file
from .gate_unit_names import add_names
from .model import FieldInvalid, tail2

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
    "attested": ("יש לאשר שהבקשה התקבלה מהדייר עצמו.", "Confirm that the resident made the request themself."),
    "channel": ("יש לבחור איך הבקשה הגיעה: באופן אישי, בטלפון או בכתב.", "Choose how the request came: in person, by phone or in writing."),
    "no_actor": ("לא ניתן לזהות מי רושם את הבקשה. דבר לא נרשם.", "Who is recording the request is not known. Nothing was recorded."),
    "behalf_limit": ("כבר נרשמו בשם הדייר 3 בקשות מהסוג הזה ב־30 הימים האחרונים, ולכן הבקשה לא נרשמה. הדייר יכול להגיש אותה בעצמו.",
                     "3 requests of this kind were already recorded on the resident's behalf in the last 30 days, so this one was not recorded. "
                     "The resident can ask for it themself."),
    "resident_cancelled": ("הדייר ביטל לאחרונה בקשה כזאת שנרשמה בשמו (\"לא ביקשתי\"). במשך 30 יום אי אפשר לרשום בשמו בקשה מהסוג הזה; "
                           "הדייר יכול להגיש אותה בעצמו.",
                           "The resident recently cancelled such a request made on their behalf (\"I did not ask for this\"). For 30 days a "
                           "request of this kind cannot be recorded on their behalf; the resident can ask for it themself."),
    "on_hold": ("בקשת מחיקה שהוגשה בשם הדייר ממתינה, כדי שהדייר יקבל הודעה ויוכל לבטל אותה. אפשר לבצע אותה כשההמתנה מסתיימת; המועד מופיע "
                "בשורת הבקשה.",
                "An erasure recorded on the resident's behalf waits, so the resident is told and can cancel it. It can be carried out once "
                "the wait ends; the date is on the request's row."),
    "second_manager": ("בקשה שנרשמה בהנהלה מאשר מנהל נוסף או מנהל המערכת, לא מי שרשם אותה.",
                       "A request recorded in the management is carried out by another manager or by the system administrator, not by the "
                       "one who recorded it."),
    # TENANTS-PRIVACY-PHONE-SWAP-2730: the watch week after the management wrote a new number on the card
    "number_changer": ("שינית לאחרונה את המספר בכרטיס הזה. בקשה שהתקבלה בשבוע שאחרי שינוי המספר מבצע מנהל אחר או מנהל המערכת.",
                       "You recently changed the number on this card. A request received in the week after a number change is carried out "
                       "by another manager or by the system administrator."),
    "number_hold": ("המספר בכרטיס שונה לאחרונה בידי ההנהלה, ולכן הבקשה ממתינה עד סוף שבוע ההשגחה. המועד מופיע בשורת הבקשה.",
                    "The number on the card was changed by the management recently, so the request waits until the end of the watch week. "
                    "The date is on the request's row."),
    "same_person_changer": ("מי ששינה את המספר לא מאשר שזה אותו דייר. מנהל אחר או מנהל המערכת מאשר.",
                            "Whoever changed the number does not confirm it is the same resident. Another manager or the system "
                            "administrator does."),
    "same_person_none": ("אין כרגע שינוי מספר לאשר בכרטיס הזה.", "There is no change of number to confirm on this card now."),
    "same_person_bills_office": ("החשבונות הקודמים סגורים למספר הזה. רק מי שאחראי על החשבונות מאשר שזה אותו דייר.",
                                 "The earlier bills are closed to this number. Only whoever is responsible for the bills confirms it is "
                                 "the same resident."),
    "same_person_not_confirmed": ("אין כרגע אישור לבטל בכרטיס הזה.", "There is no confirmation to take back on this card now."),
}
register("tenants_privacy", TEXTS)

# TENANTS-PRIVACY-ON-BEHALF (owner M1): the resident's notice of a request recorded on their behalf - the management, never a staff member;
# no link, no building, no name. {date}: the day before which an erasure is not carried out
NOTICE_TEXTS: dict[str, dict[str, str]] = {
    "erase": {"he": "חברת הניהול רשמה בשמך בקשה למחוק את המידע שנשמר עליך. הבקשה לא תבוצע לפני {date}. אם לא ביקשת אותה, אפשר לבטל אותה "
                    "בדף שלך או לפנות לחברת הניהול.",
              "en": "The management recorded a request on your behalf to erase the data kept about you. It will not be carried out before "
                    "{date}. If you did not ask for it, you can cancel it on your page or contact the management."},
    "erase_now": {"he": "חברת הניהול רשמה בשמך בקשה למחוק את המידע שנשמר עליך. אם לא ביקשת אותה, אפשר לבטל אותה בדף שלך או לפנות לחברת "
                        "הניהול מיד.",
                  "en": "The management recorded a request on your behalf to erase the data kept about you. If you did not ask for it, you "
                        "can cancel it on your page or contact the management right away."},
    "copy": {"he": "חברת הניהול רשמה בשמך בקשה לעותק של המידע שנשמר עליך. אם לא ביקשת אותה, אפשר לבטל אותה בדף שלך או לפנות לחברת הניהול.",
             "en": "The management recorded a request on your behalf for a copy of the data kept about you. If you did not ask for it, you "
                   "can cancel it on your page or contact the management."},
    # TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 4): the card was removed within the wait - its page went with it
    "erase_left": {"he": "חברת הניהול רשמה בשמך בקשה למחוק את המידע שנשמר עליך. הבקשה לא תבוצע לפני {date}. אם לא ביקשת אותה, אפשר לפנות "
                         "לחברת הניהול.",
                   "en": "The management recorded a request on your behalf to erase the data kept about you. It will not be carried out "
                         "before {date}. If you did not ask for it, contact the management."},
    "erase_now_left": {"he": "חברת הניהול רשמה בשמך בקשה למחוק את המידע שנשמר עליך. אם לא ביקשת אותה, אפשר לפנות לחברת הניהול מיד.",
                       "en": "The management recorded a request on your behalf to erase the data kept about you. If you did not ask for it, "
                             "contact the management right away."},
    "copy_left": {"he": "חברת הניהול רשמה בשמך בקשה לעותק של המידע שנשמר עליך. אם לא ביקשת אותה, אפשר לפנות לחברת הניהול.",
                  "en": "The management recorded a request on your behalf for a copy of the data kept about you. If you did not ask for it, "
                        "contact the management."},
}


def text(name: str) -> Msg:
    return t(f"tenants_privacy.{name}")


class PrivacyError(Exception):
    def __init__(self, status: int, code: str, **details: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.details = status, code, details


# ---------------------------------------------------------------- the requests (operator side)

# the card's building NOW (through its apartment's floor, also when the floor or the building was deleted) decides who handles it
_CARD_BUILDING = "COALESCE(f.building_id, r.building_id)"
# TENANTS-PRIVACY-ON-BEHALF: a request the management recorded names its recorder to the management (the user as known now - see
# _recorder); a request from the app has none
_LIST_SQL = ("SELECT r.*, c.name AS card_name, c.removed_at AS card_removed_at, c.purged_at AS card_purged_at, c.unit_id AS card_unit_id, u.label AS unit_label, "
             # TENANTS-PRIVACY-PHONE-SWAP-2730: the card's last number change by the management (its watch week) and who made it
             "c.phone_changed_at AS card_phone_changed_at, c.phone_changed_by AS card_phone_changed_by, "
             # TENANTS-NUMBER-CHANGE-CLOCK-2750 review F1: the change's order stamp (a request after it is inside its week)
             "c.phone_changed_us AS card_phone_changed_us, "
             # TENANTS-NUMBER-CHANGE-HISTORY-2730: another manager confirmed the new number is the same person (the whole copy)
             "c.same_person_at AS card_same_person_at, "
             f"{_CARD_BUILDING} AS card_building_id, b.name AS building_name, "
             "ua.display_name AS asked_by_display, ua.username AS asked_by_username, ua.purged_at AS asked_by_purged "
             "FROM tenant_privacy_requests r "
             "LEFT JOIN tenant_cards c ON c.id = r.card_id LEFT JOIN tenant_units u ON u.id = c.unit_id LEFT JOIN floors f ON f.id = u.floor_id "
             f"LEFT JOIN buildings b ON b.id = {_CARD_BUILDING} LEFT JOIN users ua ON ua.id = r.asked_by")


# TENANTS-PRIVACY-ON-BEHALF, re-review M2 (lead's decision 18.12): fixed limits - code, not settings (security document section 11)
BEHALF_RECORDS_MAX = 3  # records on the resident's behalf per card and kind ...
BEHALF_RECORDS_DAYS = 30  # ... in this many days
NOT_REQUESTED_DAYS = 30  # no record of that kind on the resident's behalf this long after "I did not ask for this"
WHATSAPP_NOTICE_HOURS = 24  # at most one WhatsApp notice on the resident's behalf per card in this many hours
LEGACY_WAIT_DAYS = 7  # re-review M1: an erasure recorded on the resident's behalf before 0253 waits this long from the upgrade / restore


def _now() -> dt.datetime:
    """The clock of the resident's wait (a test sets it; nothing sleeps)."""
    return dt.datetime.now(UTC)


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _on_hold(r: Mapping[str, Any]) -> bool:
    """An open erasure recorded on the resident's behalf whose wait has not ended (owner M1)."""
    return r.get("state") == "open" and bool(r.get("hold_until")) and str(r["hold_until"]) > _iso(_now())


def _watched(r: Mapping[str, Any]) -> bool:
    """TENANTS-PRIVACY-PHONE-SWAP-2730: the request was recorded inside the watch week of the card's last number change by the
    management (a change withdraws every open request of the card, so an open one is never older than the card's last change).
    TENANTS-NUMBER-CHANGE-CLOCK-2750 review F1: by the order stamps too - a change dated ahead of the clock still has its week."""
    return gate_number_watch.in_watch(r.get("card_phone_changed_at"), r.get("created_at"), r.get("card_phone_changed_us"), r.get("created_us"))


def _copy_from(r: Mapping[str, Any]) -> str | None:
    """TENANTS-NUMBER-CHANGE-HISTORY-2730: an open or ready copy asked inside the watch week (not confirmed as the same person) holds
    only what was recorded on the card since the change - from this time (gate_number_watch.copy_from); None: the whole copy."""
    if r.get("kind") != "copy" or r.get("state") not in pd.OPEN_STATES:
        return None
    return gate_number_watch.copy_from(r.get("card_phone_changed_at"), r.get("card_same_person_at"), r.get("created_at"),
                                       r.get("card_phone_changed_us"), r.get("created_us"))


def _number_notice_state(conn: sqlite3.Connection, r: dict[str, Any]) -> dict[str, Any]:
    """TENANTS-PRIVACY-PHONE-SWAP-2730 review fix 1 (19.12): for a request inside the watch week, whether the card's PREVIOUS number
    was told of the change (`number_notice_state`): `sent` (a notice left), `pending` (queued, no outcome yet) or `not_sent`. The
    notices of the week before the change count too - a number removed, then another written, is told at the removal."""
    if _watched(r):
        start = gate_number_watch.parse(r.get("card_phone_changed_at"))
        since = _iso(start - dt.timedelta(days=gate_number_watch.WATCH_DAYS)) if start else ""
        rows = conn.execute("SELECT json_extract(detail_json, '$.notice'), json_extract(detail_json, '$.outcome') FROM tenant_activity "
                            "WHERE card_id = ? AND action = 'privacy.notice' AND at >= ? AND json_extract(detail_json, '$.kind') = 'number'",
                            (r["card_id"], since)).fetchall()
        outcomes = [o for n, o in rows if n == "whatsapp" and o]
        queued = sum(1 for n, _o in rows if n == "whatsapp_queued")
        r["number_notice_state"] = "sent" if "sent" in outcomes else "pending" if queued > len(outcomes) else "not_sent"
    return r


def _second_why(r: Mapping[str, Any], me: str | None) -> str | None:
    """Why the caller (`me`, a user id) may not carry this open request out - another manager or the system administrator does:
    `recorded` - the caller recorded it in the management; `number_changed` (TENANTS-PRIVACY-PHONE-SWAP-2730) - it came inside the watch
    week of a number change and the caller wrote that number. Fails closed (review L3): when the caller (or the recorder) is unknown
    (no user id), nobody can be shown to be "another" manager. None: the caller may."""
    if r["state"] != "open":
        return None
    if r["via"] == "management":
        asked_by = r.get("asked_by") or ""
        if not me or not asked_by or asked_by == me:
            return "recorded"
    if _watched(r):
        changed_by = r.get("card_phone_changed_by") or ""
        if not me or not changed_by or changed_by == me:
            return "number_changed"
    return None


def _second_needed(r: Mapping[str, Any], me: str | None) -> bool:
    return _second_why(r, me) is not None


def _recorder(r: Mapping[str, Any]) -> str:
    """Who recorded a request of the management, for the management's list (review L4): the display name, with the username (unique)
    beside it when they differ - a display name can change or repeat; "" for a request from the app, and for an account purged since
    or not known here (the screen reads "by the management"). A deleted account keeps its name until its purge, like every other log."""
    if r.get("via") != "management" or r.get("asked_by_purged"):
        return ""
    display, username = (r.get("asked_by_display") or "").strip(), (r.get("asked_by_username") or "").strip()
    if display and username and display != username:
        return f"{display} ({username})"
    return display or username


def view(r: Mapping[str, Any], me: str | None = None) -> dict[str, Any]:
    """The management's view of one request: the person by name and apartment ("" once the card was purged); `building_id` is the
    card's building now. `second_needed`: `me` (the caller's user id) recorded it - another manager carries it out. `asked_by_name`
    (TENANTS-PRIVACY-ON-BEHALF): who recorded it on the resident's behalf (`_recorder`)."""
    return {"id": r["id"], "kind": r["kind"], "state": r["state"], "via": r["via"], "asked_by_name": _recorder(r),
            "reason": r["reason"], "created_at": r["created_at"],
            "handled_at": r["handled_at"], "ready_until": r["ready_until"], "revision": int(r["revision"]),
            "building_id": r.get("card_building_id") or r["building_id"], "building": r.get("building_name") or "",
            "second_needed": _second_needed(r, me), "second_why": _second_why(r, me),
            # TENANTS-PRIVACY-PHONE-SWAP-2730: the management wrote a new number on the card and this request came inside the week after
            "number_changed_at": r.get("card_phone_changed_at") if _watched(r) else None,
            # review fix 1 (19.12): whether the previous number was told; TENANTS-NUMBER-CHANGE-HISTORY-2730: the copy's limit
            "number_notice": r.get("number_notice_state") if _watched(r) else None, "copy_from": _copy_from(r),
            # TENANTS-PRIVACY-ON-BEHALF (owner M1): the resident's wait, how they were told, why it was withdrawn
            "hold_until": r.get("hold_until"), "on_hold": _on_hold(r), "notice": r.get("notice") or "", "withdrawn_why": r.get("withdrawn_why"),
            "card": {"id": r["card_id"], "name": r.get("card_name") or "", "unit": r.get("unit_label") or "", "unit_name": r.get("card_unit_name"),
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
    named = add_names(conn, [dict(r) for r in rows], id_key="card_unit_id", name_key="card_unit_name")  # UNIT-TYPES-2780
    return [view(_number_notice_state(conn, r), me) for r in named]


def get_request(conn: sqlite3.Connection, request_id: str) -> dict[str, Any] | None:
    r = conn.execute(f"{_LIST_SQL} WHERE r.id = ?", (request_id,)).fetchone()
    return _number_notice_state(conn, add_names(conn, [dict(r)], id_key="card_unit_id", name_key="card_unit_name")[0]) if r else None


def _building_of(r: Mapping[str, Any]) -> str | None:
    """TENANTS-PRIVACY-LOG-BUILDING-2730 (review F6 L2): the building a request's log row is written under - the card's building NOW
    (`_LIST_SQL`), never the one it was asked in; a card that moved to another building takes its rows with it."""
    return r.get("card_building_id") or r.get("building_id")


def building_now(conn: sqlite3.Connection, card_id: str, fallback: str | None) -> str | None:
    """The card's building now (through its apartment's floor, also when the floor or the building was deleted); `fallback` when the
    card is not there (TENANTS-PRIVACY-LOG-BUILDING-2730)."""
    r = conn.execute("SELECT f.building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
                     "WHERE c.id = ?", (card_id,)).fetchone()
    return (r[0] if r else None) or fallback


def _moved(r: Mapping[str, Any], revision: Any) -> None:
    if not isinstance(revision, int) or isinstance(revision, bool) or revision != int(r["revision"]):
        raise PrivacyError(409, "tenants_privacy_moved")


def _settle(conn: sqlite3.Connection, r: Mapping[str, Any], state: str, actor: activity.Actor, **extra: Any) -> None:
    """Close the request (or make a copy ready) at the revision it was read with. TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of
    19.12, finding 10): a row that did not change - another writer moved its revision meanwhile - raises 409 `tenants_privacy_moved`
    instead of passing in silence, so the erasure beside it is rolled back with it (`fulfil`, `erase_owed`: one savepoint) and never
    counted as done while its request stays open."""
    sets = ", ".join(f"{k} = ?" for k in extra)
    n = conn.execute(f"UPDATE tenant_privacy_requests SET state = ?, handled_at = ?, handled_by = ?, revision = revision + 1"
                     f"{', ' + sets if sets else ''} WHERE id = ? AND revision = ?",
                     (state, now_iso(), actor.ref or actor.kind, *extra.values(), r["id"], r["revision"])).rowcount
    if n != 1:
        raise PrivacyError(409, "tenants_privacy_moved")


# where a former resident's card left: its removal, or the deletion of its apartment, floor or building - the earliest
_LEFT_AT = ("NULLIF(min(COALESCE(c.removed_at, '9999'), COALESCE(u.deleted_at, '9999'), COALESCE(f.deleted_at, '9999'), "
            "COALESCE(b.deleted_at, '9999')), '9999')")


def former_card(conn: sqlite3.Connection, card_id: str) -> dict[str, Any] | None:
    """TENANTS-FORMER-RESIDENT-REQUESTS-2730: the card of a former resident - removed (purged too), or of a deleted apartment, floor or
    building (the retention pass counts it as removed at that deletion) - with its floor and building; None for a live card of live
    places (store.get_card) and for a card that does not exist. `left_at` (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730): when it left - the
    removal or the deletion, the earliest."""
    r = conn.execute(f"SELECT c.*, u.floor_id AS floor_id, f.building_id AS building_id, {_LEFT_AT} AS left_at FROM tenant_cards c "
                     "JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
                     "WHERE c.id = ? AND (c.removed_at IS NOT NULL OR u.deleted_at IS NOT NULL OR f.deleted_at IS NOT NULL "
                     "OR b.deleted_at IS NOT NULL)", (card_id,)).fetchone()
    return dict(r) if r else None


def _left_wait_until(card: Mapping[str, Any], days: int) -> str | None:
    """TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 4): a former resident's card that left less than the resident's
    wait ago and is not purged yet - the end of that wait counted from when it left (`left_at`); None when it left longer ago, when the
    wait is 0, or once purged. A manager who removes a live card and records at once gains nothing over a live card's record."""
    left = gate_number_watch.parse(card.get("left_at"))
    if left is None or days <= 0 or card.get("purged_at"):
        return None
    end = _iso(left + dt.timedelta(days=days))
    return end if end > _iso(_now()) else None


def record(conn: sqlite3.Connection, card: Mapping[str, Any], kind: str, actor: activity.Actor, *, attested: Any, channel: Any,
           former: bool = False) -> tuple[dict[str, Any], bool, dict[str, Any] | None]:
    """The management records a resident's request on their behalf - the same request the app asks: it opens, waits and is carried
    out by another manager. TENANTS-PRIVACY-ON-BEHALF M2: `attested` (the manager's word that the resident asked - must be True) and
    `channel` (how it came: in person, by phone, in writing) are required and kept in the activity and audit rows. An open one of
    that kind (asked in the app, recorded earlier, or written by another ask a moment before - the write decides) is returned as it
    is: (the request, True, None); a new one: (the request, False, the notice to hand to `dispatch_notice` once the caller's
    transaction committed - None when nothing is sent). A recorder without a user id records nothing (review L3).
    The owner's M1 decision: a new erasure waits `privacy.behalf_erase_wait_days` (`hold_until`, fixed now); the resident is told
    through the module's existing ways (`notice`), and the way - or that there was none - is logged.
    TENANTS-FORMER-RESIDENT-REQUESTS-2730 (`former`: the card of a former resident, `former_card`; review F6 M2, owner rule 2a): no
    wait and no notice - the wait lets a resident cancel on their page and a former resident has none (`notice: none`, or `off` by the
    setting); the watch week of a number change still holds; a purged card has nothing to copy (409 `tenants_privacy_card_purged`) -
    only an erasure of what is left. The activity row says `former: true`.
    TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 4): one manager could remove a live card and record at once, and
    the card was a former resident's - no wait, no notice. A former resident's card that left less than the wait ago and is not purged
    (`_left_wait_until`) keeps both: an erasure waits until the wait counted from the removal (or the deletion) ends, and the resident is
    told as a live card is, where there is a way - the page went with the card, so a WhatsApp notice to the number still on it when its
    consent allows (`_notice_way` with `left`). A card that left longer ago is as above."""
    if not actor.ref:
        raise PrivacyError(403, "tenants_privacy_no_actor")
    if kind not in pd.KINDS:
        raise FieldInvalid("kind", "choice")
    if attested is not True:
        raise FieldInvalid("attested", "required")
    if not isinstance(channel, str) or channel not in pd.CHANNELS:
        raise FieldInvalid("channel", "choice")
    if former and kind == "copy" and card.get("purged_at"):
        raise PrivacyError(409, "tenants_privacy_card_purged")
    if pd.open_request(conn, card["id"], kind) is None:
        _within_limits(conn, card, kind, actor)  # re-review M2: only a record that would write a new request
    doc = sd.read(conn)
    days = int(doc["values"]["privacy.behalf_erase_wait_days"])
    left_until = _left_wait_until(card, days) if former else None  # TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730: it left within the wait
    if former:
        hold_until = left_until if kind == "erase" else None
    else:
        hold_until = _iso(_now() + dt.timedelta(days=days)) if kind == "erase" and days > 0 else None
    watch = gate_number_watch.watch_of(conn, card["id"])
    if watch is not None:  # TENANTS-PRIVACY-PHONE-SWAP-2730: inside the watch week the request waits at least until it ends
        hold_until = max(hold_until or "", watch["until"])
    on = bool(doc["values"]["privacy.behalf_notice"])
    left = former and left_until is not None
    notice = ("none" if on else "off") if former and not left else _notice_way(conn, card, on, kind, left=left)
    queued = notice.endswith("whatsapp_queued")
    one, created = pd.ask_one(conn, card=dict(card), kind=kind, via="management", actor=actor, asked_by=actor.ref,
                              word={"attested": True, "channel": channel, **({"former": True} if former else {})}, hold_until=hold_until,
                              notice=notice, whatsapp_at=_iso(_now()) if queued else None)
    if one is None:
        raise PrivacyError(409, "tenants_privacy_moved")
    job = None
    if created:
        activity.record(conn, action="privacy.notice", actor=actor, card_id=card["id"], unit_id=card.get("unit_id"),
                        building_id=card["building_id"], detail={"kind": kind, "notice": notice})
        if queued:
            job = {"request_id": one["id"], "card_id": card["id"], "kind": kind, "text": notice_text(kind, card.get("lang"), hold_until, left=left),
                   **({"left": True} if left else {})}
    return view(get_request(conn, one["id"]) or {}, actor.ref), not created, job


def _cards_of(card: Mapping[str, Any]) -> tuple[str, tuple[Any, ...]]:
    """TENANTS-PRIVACY-BEHALF-HARDEN-2720 (R3 review M2): the limits below are the person's, not one card's - every card that holds the
    card's number counts (a removed card too, until it is purged and its number cleared), so removing the card and adding it again, or
    a second card on the same number, starts nothing afresh. A card without a number counts alone (never with every other card
    without one). Returns the condition on a `card_id` column and its arguments."""
    key = card.get("phone_key") or ""
    if not key:
        return "= ?", (card["id"],)
    return "IN (SELECT id FROM tenant_cards WHERE phone_key = ?)", (key,)


def _within_limits(conn: sqlite3.Connection, card: Mapping[str, Any], kind: str, actor: activity.Actor) -> None:
    """Re-review M2: no record of this kind on the resident's behalf for `NOT_REQUESTED_DAYS` after they said "I did not ask for this",
    and at most `BEHALF_RECORDS_MAX` in `BEHALF_RECORDS_DAYS` (409 each; nothing is written). The resident's own ask is never limited.
    TENANTS-PRIVACY-BEHALF-HARDEN-2720: counted over the cards of the number (`_cards_of`, R3 M2) and read from the activity log - which
    a restore merges and never replaces - so a restore of an older archive resets neither (R3 M3): the resident's own "I did not ask for
    this" rows (`privacy.withdrawn`, `why: not_requested`, a resident actor) and the management's records (`privacy.requested`, `via:
    management`). A refusal leaves a trace (`privacy.refused`, R3 L1; once a day per person, card and refusal - L5)."""
    cards, args = _cards_of(card)
    said_no = _iso(_now() - dt.timedelta(days=NOT_REQUESTED_DAYS))
    if conn.execute(f"SELECT 1 FROM tenant_activity WHERE card_id {cards} AND action = 'privacy.withdrawn' AND actor_kind = 'resident' "
                    "AND json_extract(detail_json, '$.why') = 'not_requested' AND json_extract(detail_json, '$.kind') = ? AND at >= ? LIMIT 1",
                    (*args, kind, said_no)).fetchone():
        _refused(conn, card, kind, "resident_cancelled", actor)
    since = _iso(_now() - dt.timedelta(days=BEHALF_RECORDS_DAYS))
    n = conn.execute(f"SELECT COUNT(*) FROM tenant_activity WHERE card_id {cards} AND action = 'privacy.requested' "
                     "AND json_extract(detail_json, '$.via') = 'management' AND json_extract(detail_json, '$.kind') = ? AND at >= ?",
                     (*args, kind, since)).fetchone()[0]
    if n >= BEHALF_RECORDS_MAX:
        _refused(conn, card, kind, "behalf_limit", actor)


def _refused(conn: sqlite3.Connection, card: Mapping[str, Any], kind: str, why: str, actor: activity.Actor) -> None:
    """R3 L1: a record on the resident's behalf that a limit refused - traced, then the 409 (the refusal's transaction commits)."""
    _trace(conn, action="privacy.refused", actor=actor, card_id=card["id"], building_id=card["building_id"], detail={"kind": kind, "why": why})
    raise PrivacyError(409, f"tenants_privacy_{why}")


_TRACE_KEYS = ("kind", "why", "request", "hold_until")  # every key a trace's detail may carry (an absent one must be absent in the match)


def _trace(conn: sqlite3.Connection, *, action: str, actor: activity.Actor, card_id: str, building_id: str | None, detail: dict[str, Any]) -> None:
    """TENANTS-PRIVACY-BEHALF-HARDEN-2720 (R3 L1, L5): a refusal by one of the protections - an early attempt (`privacy.erase_held`), a
    limit or "another manager" (`privacy.refused`) - leaves an activity row and its audit row ONCE per person, card and refusal (the
    same detail) a day (UTC, the log's own clock): pressing again is refused as before but does not fill the log, nor the resident's own
    copy, where these rows appear without a name."""
    same = " AND ".join(f"json_extract(detail_json, '$.{k}') IS ?" for k in _TRACE_KEYS)
    if conn.execute(f"SELECT 1 FROM tenant_activity WHERE card_id = ? AND action = ? AND actor_ref = ? AND at >= ? AND {same} LIMIT 1",
                    (card_id, action, actor.ref or "", now_iso()[:10], *(detail.get(k) for k in _TRACE_KEYS))).fetchone() is None:
        activity.record(conn, action=action, actor=actor, card_id=card_id, building_id=building_id, detail=detail)


def _notice_way(conn: sqlite3.Connection, card: Mapping[str, Any], on: bool, kind: str, *, left: bool = False) -> str:
    """How the resident can be told now (owner M1: the module's existing ways only): posted on the residents' page when the card's
    number has a paired phone (`page` - not that they read it, re-review L1), and a WhatsApp notice when it may reach the card and a
    number is mapped to the residents' messages - `whatsapp_queued` until its sending is confirmed (re-review L2), or
    `whatsapp_limited` when one was queued for this card in the last `WHATSAPP_NOTICE_HOURS` (re-review M2) - for an erase, only an
    earlier erase notice holds it, so a copy recorded first never silences the erase notice (round 3 review M1); `none`, or `off` (the
    setting). "This card" = the cards of its number (`_cards_of`, TENANTS-PRIVACY-BEHALF-HARDEN-2720 / R3 M2): the notice goes to the
    number. `left` (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730): a card removed within the wait - no page (a removed card's requests are on
    no page), and the WhatsApp notice goes to the number still on the card (`wa.may_receive_left`)."""
    if not on:
        return "off"
    from . import delivery

    page = not left and bool(card.get("phone_key")) and conn.execute(
        "SELECT 1 FROM tenant_devices WHERE phone_key = ? AND state = 'active' LIMIT 1", (card["phone_key"],)).fetchone() is not None
    whatsapp = ""
    reach = wa.may_receive_left(conn, dict(card)) if left else wa.may_receive(conn, dict(card))
    if reach is None and delivery.whatsapp_mapped(conn):
        only_erase = " AND kind = 'erase'" if kind == "erase" else ""
        cards, args = _cards_of(card)
        recent = conn.execute(f"SELECT 1 FROM tenant_privacy_requests WHERE card_id {cards} AND whatsapp_at >= ?" + only_erase + " LIMIT 1",
                              (*args, _iso(_now() - dt.timedelta(hours=WHATSAPP_NOTICE_HOURS)))).fetchone()
        whatsapp = "whatsapp_limited" if recent else "whatsapp_queued"
    if page:
        return f"page_{whatsapp}" if whatsapp else "page"
    return whatsapp or "none"


def notice_text(kind: str, lang: Any, hold_until: str | None, *, left: bool = False) -> str:
    """The resident's notice; `left` (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730): the card was removed within the wait - no page to cancel on,
    so the text says only to contact the management."""
    key = "copy" if kind == "copy" else "erase" if hold_until else "erase_now"
    texts = NOTICE_TEXTS[f"{key}_left" if left else key]
    date = ""
    if hold_until:  # the day of the moment in UTC - never later than the local day here, so "not before" stays true
        date = dt.datetime.strptime(hold_until[:10], "%Y-%m-%d").strftime("%d.%m.%Y")
    return texts["en" if lang == "en" else "he"].replace("{date}", date)


def dispatch_notice(db: Any, job: dict[str, Any] | None) -> None:
    """Hand the resident's WhatsApp notice to the module's WhatsApp interface - AFTER the request's transaction committed. Its outcome
    is logged (`privacy.notice` with `outcome`) and moves the request's notice from `..._queued` to `..._sent` or `..._failed`; an
    unknown outcome leaves it queued (re-review L2). A card removed within the wait (`left`, TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730):
    `wa.send_left`, which checks again just before the send that the card is not purged and its number still agrees."""
    if not job:
        return
    send = wa.send_left if job.get("left") else wa.send_message
    send(db, card_id=job["card_id"], text=job["text"], ref=job["request_id"], on_outcome=partial(_notice_outcome, db, job["request_id"], job["kind"]))


def _notice_outcome(db: Any, request_id: str, kind: str, outcome: Any) -> None:
    try:
        with db.connection(label="tenants.privacy.notice") as conn:
            r = conn.execute("SELECT card_id, building_id, notice FROM tenant_privacy_requests WHERE id = ?", (request_id,)).fetchone()
            if r is None:
                return
            activity.record(conn, action="privacy.notice", actor=activity.Actor("system", "privacy"), card_id=r["card_id"],
                            building_id=building_now(conn, r["card_id"], r["building_id"]),
                            detail={"kind": kind, "notice": "whatsapp", "outcome": outcome.state})
            if outcome.state != wa.UNKNOWN and str(r["notice"]).endswith("whatsapp_queued"):
                state = "whatsapp_sent" if outcome.state == wa.SENT else "whatsapp_failed"
                conn.execute("UPDATE tenant_privacy_requests SET notice = ? WHERE id = ? AND notice = ?",
                             (str(r["notice"]).replace("whatsapp_queued", state), request_id, r["notice"]))
    except Exception:  # noqa: BLE001 - an outcome that could not be stored leaves the notice as planned; no content logged
        log.warning("tenants privacy notice outcome was not stored")


def before_erase(conn: sqlite3.Connection, r: Mapping[str, Any], actor: activity.Actor) -> None:
    """The one hold every erasure passes just before it runs (the owner's decision on review M1): an erasure recorded on the resident's
    behalf is not carried out before its `hold_until` (409 `tenants_privacy_on_hold`) - the resident was told and may cancel it
    meanwhile. Nothing runs by itself when the wait ends: another manager carries it out, as before."""
    _held(conn, r, actor)


def _held(conn: sqlite3.Connection, r: Mapping[str, Any], actor: activity.Actor) -> None:
    """The wait of a request (an erasure or - TENANTS-PRIVACY-PHONE-SWAP-2730 - a copy): 409 `tenants_privacy_on_hold` before its
    `hold_until`, with `why: number_changed` when the wait is the watch week of a number change."""
    if _on_hold(r):
        # re-review L3: an early attempt leaves a trace - an activity row and its audit row (the refusal's transaction commits);
        # once a day per manager and request (TENANTS-PRIVACY-BEHALF-HARDEN-2720, R3 L5)
        why = {"why": "number_changed"} if _watched(r) else {}
        _trace(conn, action="privacy.erase_held" if r["kind"] == "erase" else "privacy.copy_held", actor=actor, card_id=r["card_id"],
               building_id=_building_of(r), detail={"kind": r["kind"], "hold_until": r["hold_until"], **why})
        raise PrivacyError(409, "tenants_privacy_on_hold", hold_until=r["hold_until"], **why)


def hold_legacy(conn: sqlite3.Connection) -> int:
    """Re-review M1: an open erasure recorded on the resident's behalf without a wait and without a notice - written before 0253 (an
    upgrade does this in the migration; a restored archive made before 0253 brings such rows back) - waits `LEGACY_WAIT_DAYS` from now,
    `none` (nobody told the resident). A copy, the resident's own request and a handled one are left as they were. Returns the count."""
    return conn.execute("UPDATE tenant_privacy_requests SET hold_until = ?, notice = 'none' WHERE via = 'management' AND kind = 'erase' "
                        "AND state = 'open' AND hold_until IS NULL AND notice = ''",
                        (_iso(_now() + dt.timedelta(days=LEGACY_WAIT_DAYS)),)).rowcount


def fulfil(conn: sqlite3.Connection, data_dir: Path, r: Mapping[str, Any], revision: Any, actor: activity.Actor, *, confirm: Any = None) -> dict[str, Any]:
    """A copy becomes ready for its window; an erasure is carried out (`confirm` must be ERASE) and done. A request recorded in the
    management is carried out by another manager than the one who recorded it (409 `tenants_privacy_second_manager`; traced, with the
    wait while it has not ended - so the recorder's own early attempt is a trace too: TENANTS-PRIVACY-BEHALF-HARDEN-2720, R3 L1)."""
    _moved(r, revision)
    if r["state"] != "open":
        raise PrivacyError(409, "tenants_privacy_not_open")
    second = _second_why(r, actor.ref)
    if second is not None:
        # TENANTS-PRIVACY-PHONE-SWAP-2730: the one who wrote the card's number is refused like the recorder (`why: number_changed`)
        why = "second_manager" if second == "recorded" else "number_changed"
        _trace(conn, action="privacy.refused", actor=actor, card_id=r["card_id"], building_id=_building_of(r),
               detail={"kind": r["kind"], "why": why, "request": r["id"], **({"hold_until": r["hold_until"]} if _on_hold(r) else {})})
        raise PrivacyError(409, "tenants_privacy_second_manager", **({"why": "number_changed"} if second == "number_changed" else {}))
    if r["kind"] == "copy":
        if r.get("card_purged_at"):
            raise PrivacyError(409, "tenants_privacy_card_purged")
        _held(conn, r, actor)  # TENANTS-PRIVACY-PHONE-SWAP-2730: a copy inside the watch week waits too
        _settle(conn, r, "ready", actor, ready_until=pd.ready_until())
        activity.record(conn, action="privacy.ready", actor=actor, card_id=r["card_id"], building_id=_building_of(r), detail={"kind": "copy"})
    else:
        if confirm != ERASE_CONFIRM:
            raise FieldInvalid("confirm", "required")
        before_erase(conn, r, actor)
        # TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (finding 10): the erasure and the closing of its request stand or fall together - a
        # refusal answers 409 and commits its audit rows, so nothing of an erasure whose request could not be closed may stay in it
        with retention._savepoint(conn):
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
    activity.record(conn, action="privacy.declined", actor=actor, card_id=r["card_id"], building_id=_building_of(r),
                    detail={"kind": r["kind"], "reason": reason})
    _forget_watch(conn, r["card_id"], unless_open=True)  # a purged card's last open request handled: its watch goes too
    return view(get_request(conn, r["id"]) or {}, actor.ref)


def copy_of_request(conn: sqlite3.Connection, r: Mapping[str, Any], *, withheld: set[str] | frozenset[str] = frozenset()) -> dict[str, Any]:
    """The copy of a ready request's card (the management hands it over) - only inside its window and while the card is not purged;
    `withheld`: the parts the caller may not see (pd.WITHHOLD). Built on the caller's (read) connection."""
    if r["state"] != "ready" or r["kind"] != "copy" or not r.get("ready_until") or str(r["ready_until"]) <= now_iso():
        raise PrivacyError(409, "tenants_privacy_not_ready")
    if r.get("card_purged_at"):
        raise PrivacyError(409, "tenants_privacy_card_purged")
    # TENANTS-NUMBER-CHANGE-HISTORY-2730: the same limit as the app's copy - it goes to whoever asked from the new number
    since = _copy_from(r)
    return pd.build_copy(conn, [{"id": r["card_id"]}], withheld=withheld, limited_from={r["card_id"]: since} if since else None)


def withdraw_requests(conn: sqlite3.Connection, card_id: str, *, why: str, keep: str | None = None,
                      kinds: tuple[str, ...] = pd.KINDS, before: Any = None) -> int:
    """Close the card's open and ready requests of `kinds` as `withdrawn` (its number changed, or it was purged); `keep` = the request
    being carried out now; `before` (gate_number_watch.Cut) = only those recorded before that change. One activity row each (audited)."""
    rows = conn.execute(f"SELECT id, building_id, kind, created_at, created_us FROM tenant_privacy_requests WHERE card_id = ? AND state IN ('open', 'ready') "
                        f"AND id != ? AND kind IN ({','.join('?' * len(kinds))})", (card_id, keep or "", *kinds)).fetchall()
    if before is not None:
        rows = [r for r in rows if gate_number_watch.before(before, r["created_at"], r["created_us"])]
    for r in rows:
        conn.execute("UPDATE tenant_privacy_requests SET state = 'withdrawn', handled_at = ?, handled_by = 'system', revision = revision + 1, "
                     "withdrawn_why = ? WHERE id = ?", (now_iso(), why if why in pd.WITHDRAWN_WHY else None, r["id"]))
        activity.record(conn, action="privacy.withdrawn", actor=activity.Actor("system", "privacy"), card_id=card_id,
                        building_id=building_now(conn, card_id, r["building_id"]), detail={"kind": r["kind"], "why": why})
    return len(rows)


def card_hook(conn: sqlite3.Connection, event: str, before: dict[str, Any], after: dict[str, Any] | None) -> None:
    """registry's card hook: a new number on the card withdraws its open and ready requests (the card may now be another person's -
    a ready copy of the previous one never reaches the new number; review P7)."""
    if event == "phone_changed" and before and before.get("id"):
        withdraw_requests(conn, before["id"], why="number_changed")


registry.register_card_hook(card_hook)


# ---------------------------------------------------------------- the watch week after a number change (TENANTS-PRIVACY-PHONE-SWAP-2730)

# review recommendation 2a: the previous number is told that the card's number changed - no name, no building, no link
NUMBER_NOTICE_TEXTS: dict[str, str] = {
    "he": "המספר בכרטיס שלך עודכן. אם לא ביקשת את השינוי, אפשר לפנות לחברת הניהול.",
    "en": "The number on your card was updated. If you did not ask for this change, contact the management.",
}
NUMBER_NOTICE_HOURS = 24  # at most one such notice per card in this many hours


def number_notice_text(lang: Any) -> str:
    return NUMBER_NOTICE_TEXTS["en" if lang == "en" else "he"]


def _consent_for_notice(conn: sqlite3.Connection, card: Mapping[str, Any]) -> bool:
    """The previous number may be told: it agreed to WhatsApp on this card (its consent before the change), or - review fix 3 (19.12):
    this notice is a security notice - the management (or the residents' import) switched that consent off in the `WATCH_DAYS` before
    the change and the resident did not answer since. The resident's own "no" (the app, the opt-out word) always holds; a reset by an
    earlier number change was another number's."""
    if card.get("wa_consent") == "yes":
        return True
    since = _iso(_now() - dt.timedelta(days=gate_number_watch.WATCH_DAYS))
    rows = conn.execute(
        "SELECT json_extract(detail_json, '$.via'), json_extract(detail_json, '$.from'), json_extract(detail_json, '$.to'), "
        "json_extract(detail_json, '$.kind') FROM tenant_activity WHERE card_id = ? AND action = 'consent.changed' AND at >= ? ORDER BY id",
        (card["id"], since)).fetchall()
    if rows and rows[-1][0] == "number_changed" and rows[-1][1] == card.get("wa_consent"):
        rows = rows[:-1]  # the reset this very change wrote (its `from` is the consent the card held before it)
    staff_off = False
    for via, before, to, kind in rows:
        if kind == "marketing":
            continue
        if via in ("management", "import"):
            staff_off = (before == "yes" or staff_off) and to != "yes"
        else:  # the resident's own answer, or a reset by an earlier number change
            staff_off = False
    return staff_off


def number_notice(conn: sqlite3.Connection, before: Mapping[str, Any], after: Mapping[str, Any], actor: activity.Actor) -> dict[str, Any] | None:
    """The management wrote another number on a card that had one, or removed its number (review 2a; review fix 1 of 19.12: a removal
    first, then a new number in a second edit, must not keep the previous number from being told): a WhatsApp notice to the PREVIOUS
    number when it may be told (`_consent_for_notice`) and a number is mapped to the residents' messages - at most one per card in
    `NUMBER_NOTICE_HOURS` (`whatsapp_limited`; a notice that could not be queued does not count); `none` otherwise. Always logged
    (`privacy.notice`, kind `number`, never the number). Returns the job for `dispatch_number_notice` once the caller's transaction
    committed (None when nothing is sent)."""
    old, new = str(before.get("phone") or ""), str(after.get("phone") or "")
    if not old or old == new:
        return None  # a number added to a card without one has nobody to tell
    from . import delivery

    notice = "none"
    if _consent_for_notice(conn, before) and delivery.whatsapp_mapped(conn):
        since = _iso(_now() - dt.timedelta(hours=NUMBER_NOTICE_HOURS))
        queued, refused = conn.execute(
            "SELECT COALESCE(SUM(json_extract(detail_json, '$.notice') = 'whatsapp_queued'), 0), "
            "COALESCE(SUM(json_extract(detail_json, '$.outcome') = 'not_queued'), 0) FROM tenant_activity WHERE card_id = ? "
            "AND action = 'privacy.notice' AND at >= ? AND json_extract(detail_json, '$.kind') = 'number'", (before["id"], since)).fetchone()
        notice = "whatsapp_limited" if int(queued) > int(refused) else "whatsapp_queued"
    activity.record(conn, action="privacy.notice", actor=actor, card_id=before["id"], unit_id=before.get("unit_id"),
                    building_id=before.get("building_id"), detail={"kind": "number", "notice": notice})
    if notice != "whatsapp_queued":
        return None
    return {"card_id": before["id"], "phone": old, "phone_key": before.get("phone_key") or "", "text": number_notice_text(before.get("lang"))}


def dispatch_number_notice(db: Any, job: dict[str, Any] | None) -> None:
    """Hand the notice to the previous number to the module's WhatsApp interface - AFTER the change committed (the sender checks again
    that the change stands and that the number did not opt out). Its outcome is logged on the card (`privacy.notice` with `outcome`)."""
    if not job:
        return
    try:
        wa.send_previous(db, card_id=job["card_id"], phone=job["phone"], phone_key=job["phone_key"], text=job["text"], ref="number_changed",
                         on_outcome=partial(_number_outcome, db, job["card_id"]))
    except Exception:  # noqa: BLE001 - the change stands; a notice that could not be queued is logged without content, never retried
        log.warning("tenants privacy number notice was not queued")
        # review fix 1 / finding 9 (19.12): the card's log says so (`not_queued`) - the managers see that nobody was told, and the
        # day's limit does not hold the next notice for it
        _number_outcome(db, job["card_id"], "not_queued")


def _number_outcome(db: Any, card_id: str, outcome: Any) -> None:
    state = outcome if isinstance(outcome, str) else outcome.state
    try:
        with db.connection(label="tenants.privacy.number_notice") as conn:
            activity.record(conn, action="privacy.notice", actor=activity.Actor("system", "privacy"), card_id=card_id,
                            building_id=building_now(conn, card_id, None), detail={"kind": "number", "notice": "whatsapp", "outcome": state})
    except Exception:  # noqa: BLE001 - an outcome that could not be stored is not retried; no content logged
        log.warning("tenants privacy number notice outcome was not stored")


def watch_view(card: Mapping[str, Any], me: str | None, *, may_say: bool = True) -> dict[str, Any] | None:
    """The card's watch week for the management's card view (None when none runs): when the number was changed, until when, whether the
    caller changed it, and when another manager confirmed it is the same person. `may_say`: services/tenants/new_number.may_say_on_card; when
    it is not the caller's to say, the answer has `closed` (RESIDENT-BILLS-PHONE-OK-REST-2810)."""
    if not gate_number_watch.open_now(card):
        return None
    by = card.get("phone_changed_by") or ""
    return {"changed_at": card["phone_changed_at"], "until": gate_number_watch.until(card["phone_changed_at"]) or "",
            "changed_by_you": bool(me) and by == me, "same_person_at": card.get("same_person_at"), **({} if may_say else {"closed": True})}


def confirm_same_person(conn: sqlite3.Connection, card: Mapping[str, Any], revision: Any, actor: activity.Actor, *,
                        may_say: bool) -> dict[str, Any]:
    """Another manager than the one who wrote the number confirms the new number is the same person (review 3a): the card's inquiries
    opened before the change are shown to the new number's phone again. The requests keep their wait. 409 `tenants_card_moved` (a stale
    revision), `tenants_same_person_none` (no watch week runs, or it was confirmed already), `tenants_same_person_changer` (the caller
    wrote the number, or is not known - fails closed). Logged and audited (`privacy.same_person`). RESIDENT-BILLS-PHONE-OK-2800: 409
    `tenants_same_person_bills_office` when the earlier bills were closed to this number and it is not the caller's to open them
    (`may_say`: services/tenants/new_number.may_say_on_card)."""
    if not gate_number_watch.open_now(card):
        _of_this_revision(card, revision)
        raise PrivacyError(409, "tenants_same_person_none")
    if not may_say:
        _of_this_revision(card, revision)
        raise PrivacyError(409, "tenants_same_person_bills_office")
    after = say_same_person(conn, card, revision, actor)
    return {"number_watch": watch_view(after, actor.ref), "revision": int(after.get("revision") or 0)}


def _of_this_revision(card: Mapping[str, Any], revision: Any) -> None:
    if not isinstance(revision, int) or isinstance(revision, bool) or revision != int(card["revision"]):
        raise store.TenantsError("tenants_card_moved", 409)


def why_not_same_person(conn: sqlite3.Connection, card: Mapping[str, Any], me: str | None) -> str | None:
    """Why this user does not say that the card's new number is the same person's: he wrote it, or it is not known who did (what stands there
    is no user of this installation). None: he may."""
    by = card.get("phone_changed_by") or ""
    if by and by == me:
        return "wrote_the_number"
    return None if me and by and conn.execute("SELECT 1 FROM users WHERE id = ?", (by,)).fetchone() else "writer_unknown"


def say_same_person(conn: sqlite3.Connection, card: Mapping[str, Any], revision: Any, actor: activity.Actor, **detail: Any) -> dict[str, Any]:
    """The new number on the card is the same person's, at any time; the card after it. 409 `tenants_card_moved`, `tenants_same_person_none`,
    `tenants_same_person_changer` (`confirm_same_person`). RESIDENT-BILLS-PHONE-OK-2800: also after the watch week, for the bills
    (services/tenants/new_number.py); `detail` goes to the log."""
    _of_this_revision(card, revision)
    if not card.get("phone") or not card.get("phone_changed_at") or card.get("same_person_at"):
        raise PrivacyError(409, "tenants_same_person_none")
    why = why_not_same_person(conn, card, actor.ref)
    if why:
        raise PrivacyError(409, "tenants_same_person_changer", why=why)
    return _word(conn, card, actor, now_iso(), "privacy.same_person", detail)


def unsay_same_person(conn: sqlite3.Connection, card: Mapping[str, Any], revision: Any, actor: activity.Actor, **detail: Any) -> dict[str, Any]:
    """That is taken back, by whoever may; the card after it. `same_person_by` without `same_person_at` says who took it back (`system`: a restore
    brought the number back), and that it does not come by itself (gate_bills.number_state). 409 `tenants_card_moved`, `tenants_same_person_not_confirmed`."""
    _of_this_revision(card, revision)
    if not card.get("same_person_at"):
        raise PrivacyError(409, "tenants_same_person_not_confirmed")
    return _word(conn, card, actor, None, "privacy.same_person_undone", detail)


def _word(conn: sqlite3.Connection, card: Mapping[str, Any], actor: activity.Actor, at: str | None, action: str, detail: dict[str, Any]) -> dict[str, Any]:
    if conn.execute("UPDATE tenant_cards SET same_person_at = ?, same_person_by = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND revision = ?",
                    (at, actor.ref or actor.kind, now_iso(), card["id"], card["revision"])).rowcount != 1:
        raise store.TenantsError("tenants_card_moved", 409)
    activity.record(conn, action=action, actor=actor, card_id=card["id"], unit_id=card.get("unit_id"), building_id=card.get("building_id"), detail=detail)
    return store.get_card(conn, card["id"]) or {}


def watch_to_fill(conn: sqlite3.Connection) -> dict[str, tuple[str, str]]:
    """TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 7): {card id: (when, who)} for the cards `fill_watch_from_log`
    fills - read only. The log's rows of the last `WATCH_DAYS` first (few, on the index of `class, at`), then their cards."""
    since = _iso(dt.datetime.now(UTC) - dt.timedelta(days=gate_number_watch.WATCH_DAYS))  # the log's clock (the database's)
    rows = conn.execute("SELECT card_id, at, actor_kind, actor_ref, json_extract(detail_json, '$.phone.to') AS wrote FROM tenant_activity "
                        "WHERE class = 'normal' AND at >= ? AND action = 'card.updated' AND json_extract(detail_json, '$.phone.to') != '' "
                        "ORDER BY at, id", (since,)).fetchall()
    ids = sorted({r["card_id"] for r in rows if r["card_id"]})
    if not ids:
        return {}
    holds = {r["id"]: tail2(r["phone"]) for r in conn.execute(
        f"SELECT id, phone FROM tenant_cards WHERE id IN ({','.join('?' * len(ids))}) AND phone_changed_at IS NULL AND phone != '' "
        "AND purged_at IS NULL", ids).fetchall()}
    found: dict[str, tuple[str, str]] = {}
    for r in rows:
        if r["card_id"] in holds and r["wrote"] == holds[r["card_id"]]:
            found[r["card_id"]] = (r["at"], r["actor_ref"] or r["actor_kind"])  # the newest wins
    return found


def fill_watch_from_log(conn: sqlite3.Connection) -> int:
    """TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 7): a card whose number the management changed before the
    upgrade to migration 0255 - or that an archive made before it brings back - has no `phone_changed_at`, so its watch week never ran.
    The start (startup_steps.fill_tenants_number_watch) and the restore (`after_restore`) fill it from the activity log, which keeps the
    change: the newest `card.updated` row of the last `WATCH_DAYS` that wrote the number the card holds now (its last two digits, as
    the log keeps them - store.update_card) sets when (`phone_changed_at` = the row's time) and who (`phone_changed_by` = its actor,
    as store.update_card writes it). Only a card that has a number, is not purged and has no watch yet; a watch already set is never
    moved, and `same_person_*` stay empty (nobody confirmed). A removed number opens nothing (the row wrote no number), and an archive
    from before the change brings back a number that change did not write: no week. No revision and no activity row - the columns say
    what the log already said. Returns how many cards it filled. TENANTS-NUMBER-CHANGE-CLOCK-2750: such a change has no order stamp
    (`phone_changed_us` NULL - the log has whole seconds): every row of its second counts as before it (gate_number_watch.before)."""
    n = 0
    for cid, (at, by) in sorted(watch_to_fill(conn).items()):
        n += int(conn.execute("UPDATE tenant_cards SET phone_changed_at = ?, phone_changed_us = NULL, phone_changed_by = ? "
                              "WHERE id = ? AND phone_changed_at IS NULL", (at, by, cid)).rowcount or 0)
    return n


# ---------------------------------------------------------------- purge and erasure

_CLEARED = ("name = '', phone = '', phone_key = '', phone_confirmed_at = NULL, wa_consent = 'unknown', wa_consent_at = NULL, "
            "wa_consent_via = NULL, wa_consent_notice = NULL, marketing_consent = 'unknown', marketing_consent_at = NULL, lives_from = NULL, "
            "lives_until = NULL, lang = 'he', link_sent_at = NULL, link_sent_count = 0, note = '', role = 'other', "
            # TENANTS-PRIVACY-PHONE-SWAP-2730: the watch week of the number goes with the person (the change's time and writer: `_forget_watch`)
            "same_person_at = NULL, same_person_by = ''")


def _forget_watch(conn: sqlite3.Connection, card_id: str, *, unless_open: bool) -> None:
    """The time and the writer of the card's last number change (TENANTS-PRIVACY-PHONE-SWAP-2730) go with the person.
    TENANTS-ERASE-SURVIVES-DEPARTURE-2730: an open erasure the purge keeps for another manager still needs them - the one who wrote the
    number never carries out a request asked inside the watch week (`_second_why`) - so on a purged card with an open request they stay
    (a time and a staff id, never the resident's data) and go when it is handled (`unless_open`); an erasure clears them always.
    TENANTS-NUMBER-CHANGE-CLOCK-2750: the change's order stamp goes with its time."""
    sql = "UPDATE tenant_cards SET phone_changed_at = NULL, phone_changed_us = NULL, phone_changed_by = '' WHERE id = ?"
    if unless_open:
        sql += (" AND purged_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_privacy_requests WHERE card_id = tenant_cards.id "
                "AND state IN ('open', 'ready'))")
    conn.execute(sql, (card_id,))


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


def remove_card_anyway(conn: sqlite3.Connection, card_id: str, actor: activity.Actor, *, at: str | None = None,
                       detail: dict[str, Any] | None = None) -> int:
    """Remove a live card also when its apartment, floor or building was deleted (store.remove_card needs live parents - review P4):
    `removed_at` = `at` (the pass's clock, or the time of the removal a restore undid) or now, its activity row (with `detail`), the card
    hooks (its phones end). 1 when removed now."""
    c = conn.execute("SELECT c.*, u.floor_id AS floor_id, f.building_id AS building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
                     "JOIN floors f ON f.id = u.floor_id WHERE c.id = ?", (card_id,)).fetchone()
    if c is None or c["removed_at"] is not None:
        return 0
    stamp = now_iso()
    conn.execute("UPDATE tenant_cards SET removed_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND removed_at IS NULL",
                 (at or stamp, stamp, card_id))
    card = dict(c)
    activity.record(conn, action="card.removed", actor=actor, card_id=card_id, unit_id=card["unit_id"], building_id=card["building_id"],
                    detail=detail)
    registry.card_event(conn, "removed", card, None)
    return 1


def close_left_inquiries(conn: sqlite3.Connection, card_id: str | None = None) -> int:
    """TENANTS-ERASE-SURVIVES-DEPARTURE-2730 (review F6 M1, owner rule 5a): an open inquiry of a purged card is closed as "resident left"
    (`closed_by` system; an `inquiry.closed` row with `why: resident_left`), so the inquiries' clock (`retention.inquiries_months` after
    closing) applies - an open inquiry has no clock, and nobody answers a resident who left. `card_id` None: every purged card (the
    pass: also the cards purged by an earlier version). Returns the count."""
    sql = ("SELECT i.id, i.card_id, i.unit_id, i.building_id FROM tenant_inquiries i JOIN tenant_cards c ON c.id = i.card_id "
           "WHERE i.state != 'closed' AND c.purged_at IS NOT NULL")
    rows = conn.execute(sql + (" AND i.card_id = ? ORDER BY i.id" if card_id else " ORDER BY i.id"), (card_id,) if card_id else ()).fetchall()
    stamp = now_iso()
    for q in rows:
        conn.execute("UPDATE tenant_inquiries SET state = 'closed', closed_at = ?, closed_by = 'system', updated_at = ?, revision = revision + 1 "
                     "WHERE id = ? AND state != 'closed'", (stamp, stamp, q["id"]))
        activity.record(conn, action="inquiry.closed", actor=activity.Actor("system", "privacy"), card_id=q["card_id"], unit_id=q["unit_id"],
                        building_id=q["building_id"], detail={"inquiry": q["id"], "why": "resident_left"})
    return len(rows)


def purge_card(conn: sqlite3.Connection, card_id: str, *, why: str, keep_request: str | None = None) -> int:
    """Clear a REMOVED card's personal columns (1 when it was purged now, 0 when it was purged already or is live); the values in its
    activity rows and its open requests (but `keep_request`, the one being carried out) go with them. TENANTS-ERASE-SURVIVES-DEPARTURE-
    2730: a resident who LEFT (`why` "left": the retention pass, or a restore replaying a purge) keeps an open erasure - it is still owed
    (`erase_owed`); only a copy is withdrawn (nothing is left to copy). The card's open inquiries are closed as "resident left"."""
    c = conn.execute("SELECT c.*, f.building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
                     "WHERE c.id = ?", (card_id,)).fetchone()
    if c is None or c["removed_at"] is None or c["purged_at"] is not None:
        return 0
    stamp = now_iso()
    customers.forget_card(conn, c)  # CUSTOMER-CARD-2780: he leaves the customer he belonged to; before his name and number are cleared
    conn.execute(f"UPDATE tenant_cards SET {_CLEARED}, purged_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (stamp, stamp, card_id))
    _forget_number(conn, c["phone_key"])
    conn.execute("DELETE FROM tenant_payment_reports WHERE card_id = ?", (card_id,))  # with the note of "I paid" (ANSWERS-B Q14)
    conn.execute("DELETE FROM tenant_join_codes WHERE card_id = ?", (card_id,))  # RELEASE-2690-TRAIN: row ANSWERS-A's join codes
    conn.execute("DELETE FROM tenant_document_reads WHERE card_id = ?", (card_id,))  # TENANT-DOCUMENTS-2820: what he opened and confirmed
    card_units.delete_for_card(conn, card_id)  # TENANTS-MULTI-UNIT: the links to its extra units go with the person
    retention.forget_card_values(conn, card_id)
    withdraw_requests(conn, card_id, why="card_purged", keep=keep_request, kinds=("copy",) if why == "left" else pd.KINDS)
    close_left_inquiries(conn, card_id)
    _forget_watch(conn, card_id, unless_open=True)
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
    messages.drop_unread_bills(conn)  # BILL-PAYMENT-TELL-2830
    out["link_sends"] = int(conn.execute("DELETE FROM tenant_link_sends WHERE card_id = ?", (card_id,)).rowcount or 0)
    conn.execute("DELETE FROM tenant_document_reads WHERE card_id = ?", (card_id,))  # TENANT-DOCUMENTS-2820: also of a card purged earlier
    conn.execute("UPDATE report_sticker_reports SET phone = NULL, last4 = NULL WHERE phone = ? AND phone != ''", (c["phone"],))  # REPORT-STICKER-2820: his number on a report from a sticker
    remove_card_anyway(conn, card_id, actor)
    purge_card(conn, card_id, why="erased", keep_request=request_id)
    _forget_watch(conn, card_id, unless_open=False)  # also on a card purged earlier (an erasure of what is left)
    activity.record(conn, action="privacy.erase", actor=actor, card_id=card_id, unit_id=c["unit_id"], building_id=c["building_id"],
                    detail={**out, **({"request": request_id} if request_id else {})})
    return out


def erase_owed(conn: sqlite3.Connection, data_dir: Path | str, actor: activity.Actor) -> dict[str, int]:
    """TENANTS-ERASE-SURVIVES-DEPARTURE-2730 (review F6 M1, owner rule 1a): the hourly pass carries out an erasure that is still owed on a
    purged card - the resident asked for it in time, so the purge does not drop it. Only the resident's own request from the app that
    needs no second person (`_second_why` with no caller fails closed: a request recorded on the resident's behalf, or asked inside the
    watch week of a number change, is never the system's) and has no wait running; the rest waits for another manager. The same steps as
    the management's erasure (`erase_card`), the request closed `done` with the pass as the actor (logged and audited). Each request in a
    savepoint of its own: one that fails is counted and logged without a value, and the next pass tries again.
    Returns {"erased", "failed"}."""
    out = {"erased": 0, "failed": 0}
    rows = [dict(r) for r in conn.execute(f"{_LIST_SQL} WHERE r.kind = 'erase' AND r.state = 'open' AND c.purged_at IS NOT NULL "
                                          "ORDER BY r.created_at, r.id").fetchall()]
    for r in rows:
        if _second_why(r, None) is not None or _on_hold(r):
            continue
        try:
            with retention._savepoint(conn):
                erase_card(conn, Path(data_dir), r["card_id"], actor, request_id=r["id"])
                _settle(conn, r, "done", actor)
            out["erased"] += 1
        except Exception as exc:  # noqa: BLE001 - counted; the next pass tries again
            out["failed"] += 1
            log.warning("tenants privacy: an erasure owed on a purged card failed (%s); the next retention pass tries again", type(exc).__name__)
    return out


OVERDUE_ERASE_DAYS = 30  # TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730: an erasure open longer than this is a warning on the health screen


def overdue_erasures(conn: sqlite3.Connection, days: int = OVERDUE_ERASE_DAYS) -> int:
    """TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 11): how many erasure requests have been open for more than
    `days` - typically one that needs another manager (recorded on the resident's behalf, or asked in the week after a number change)
    on a site with a single manager, which nothing else brings to anyone's attention; on a purged card it also keeps the staff id of
    whoever changed the number. A count over the installation, never a name (services/health_report.tenants_privacy_check)."""
    since = _iso(dt.datetime.now(UTC) - dt.timedelta(days=days))  # the clock of `created_at` (the database's)
    return int(conn.execute("SELECT COUNT(*) FROM tenant_privacy_requests WHERE kind = 'erase' AND state = 'open' AND created_at < ?",
                            (since,)).fetchone()[0])


# ---------------------------------------------------------------- inbound opt-out

# ---------------------------------------------------------------- after a restore (review P5, P13)

def reconcile(conn: sqlite3.Connection, data_dir: Path | str, actor: activity.Actor) -> dict[str, int]:
    """Erase / purge again every card the log says was erased or purged that still holds data (`purged_at` empty): after a restore of
    an archive made before the erasure (inside the restore's transaction), and in every hourly retention pass - so a card whose
    re-erasure failed during the restore is tried again by itself (re-review N1). Each card in a savepoint of its own; one that fails is
    counted and logged without a value, and the rest goes on. TENANTS-RESTORE-REPLAYS-REMOVAL-2730 (review F6 M4): then every card the
    log says was removed that is live again - a `replace` restore of an archive made before the resident left - is removed again at the
    time of its first removal row, so its phones stay ended and its purge clock runs from the real removal (`card.removed` with `why:
    restore`). Nothing in the module puts a removed card back, so a live card with such a row is only ever a restore's.
    Returns {"erased", "purged", "removed", "failed"}."""
    out = {"erased": 0, "purged": 0, "removed": 0, "failed": 0}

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
    left = conn.execute("SELECT a.card_id, MIN(a.at) FROM tenant_activity a JOIN tenant_cards c ON c.id = a.card_id WHERE a.action = 'card.removed' "
                        "AND c.removed_at IS NULL AND c.purged_at IS NULL GROUP BY a.card_id ORDER BY a.card_id").fetchall()
    for cid, at in left:
        try:
            with retention._savepoint(conn):
                out["removed"] += remove_card_anyway(conn, cid, actor, at=at, detail={"why": "restore"})
        except Exception as exc:  # noqa: BLE001 - counted; the restore goes on
            out["failed"] += 1
            log.warning("tenants privacy: a card could not be removed again (%s); the next retention pass tries again", type(exc).__name__)
    return out


def withdraw_again(conn: sqlite3.Connection) -> int:
    """TENANTS-PRIVACY-BEHALF-HARDEN-2720 (R3 review M3): a restore replaces the requests but merges the log, so an archive made before
    the resident said "I did not ask for this" brings their request back open - and carried out by another manager once its wait ends.
    As `reconcile` does for erasures, the log decides: an open request recorded on the resident's behalf whose card has the resident's
    own `privacy.withdrawn` (`why: not_requested`, of that kind) at or after the request's `created_at` is withdrawn again, with the time
    and the device of that answer (the earliest); logged with the restore as the actor. Returns the count."""
    rows = conn.execute(
        "SELECT r.id, r.card_id, r.building_id, r.kind, MIN(a.at) AS said_at, a.actor_ref AS device FROM tenant_privacy_requests r "
        "JOIN tenant_activity a ON a.card_id = r.card_id AND a.action = 'privacy.withdrawn' AND a.actor_kind = 'resident' "
        "AND json_extract(a.detail_json, '$.why') = 'not_requested' AND json_extract(a.detail_json, '$.kind') = r.kind "
        "AND a.at >= r.created_at WHERE r.via = 'management' AND r.state = 'open' GROUP BY r.id ORDER BY r.id").fetchall()
    for r in rows:  # the bare `device` is the one of the MIN(at) row (SQLite)
        conn.execute("UPDATE tenant_privacy_requests SET state = 'withdrawn', withdrawn_why = 'not_requested', handled_at = ?, handled_by = ?, "
                     "revision = revision + 1 WHERE id = ? AND state = 'open'", (r["said_at"], r["device"] or "resident", r["id"]))
        activity.record(conn, action="privacy.withdrawn", actor=activity.Actor("system", "restore"), card_id=r["card_id"],
                        building_id=building_now(conn, r["card_id"], r["building_id"]), detail={"kind": r["kind"], "why": "not_requested"})
    return len(rows)


def after_restore(conn: sqlite3.Connection, data_dir: Path | str) -> dict[str, int]:
    """After a restore (review P5): `reconcile` as the restore. Returns {"erased", "purged", "removed", "failed", "held", "withdrawn"} -
    the restore's answer carries the first four, its audit row all six (TENANTS-PRIVACY-BEHALF-HARDEN-2720, R3 L2;
    TENANTS-RESTORE-REPLAYS-REMOVAL-2730: `removed`). First, a request the
    resident said they did not ask for stays withdrawn (`withdraw_again`, R3 M3); then (TENANTS-PRIVACY-ON-BEHALF, re-review M1) an
    archive from before 0253 brings no erasure recorded on the resident's behalf back without its wait (`hold_legacy`).
    TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (finding 7): last, an archive from before 0255 brings no card whose number was just changed
    back without its watch week (`fill_watch_from_log`; `watched`, in the audit row only)."""
    withdrawn = withdraw_again(conn)
    held = hold_legacy(conn)
    out = {**reconcile(conn, data_dir, activity.Actor("system", "restore")), "held": held, "withdrawn": withdrawn}
    return {**out, "watched": fill_watch_from_log(conn)}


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
