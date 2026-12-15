"""TENANTS-LINK-2690: sending the residents' app link - to one card, or to everybody without a paired phone in a building, on some of
its floors or in some of its units (docs/changes/CR-TENANTS-2690.md 5.6, 8.1, 9, 13 "App link").

* `plan()` is the preview: from the audience it lists who GETS the link (never sent before), who got it AGAIN-able (sent before and
  still no paired phone - "got it and did not install"), who CANNOT get it and why (`no_phone`, `no_consent`, `marketing_consent`,
  `sent_recently` - one message a day at most), how many already have a paired phone (they are not in the audience), what stops the
  whole send (`gate_off`, `no_address`, `no_channel`) and a `plan` value: the hash of the exact recipient list. A send must carry the
  plan of its preview; a list that changed meanwhile is refused (`plan_changed`), so what is sent is what was shown.
* `send()` writes one `tenant_link_sends` row per recipient (`queued`) in its own transaction, commits, and only then hands each message
  to the WhatsApp interface (`wa.send_message`: the card's consent and number are read again before the send, the residents' share of
  the shared number holds, nothing waits). The final outcome settles the row; `sent` / `unknown` also stamp the card ("link sent")
  and write the activity row `link.sent`. A send never touches a card that has a paired phone.
* The message carries the building's page address with the link in its FRAGMENT (`https://<site>/<gate prefix>/d#<link>` - gate_links)
  and the building's public name; never a resident's name, an apartment or a number. Hebrew or English by the card's language.

Nothing here logs, audits or stores a number, the link or the message text (security document T18)."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import sqlite3
import threading
from functools import partial
from pathlib import Path
from typing import Any

from ...db import new_id
from ...test_reset import register_reset
from . import activity, gate_crypto, gate_links, registry, residents, store, wa
from . import settings_doc as sd
from .activity import Actor

log = logging.getLogger("smplwise.tenants.link_send")
UTC = dt.timezone.utc

CHANNEL = "whatsapp"
RECENT_HOURS = 24
RETENTION_DAYS = 365
REASONS = ("no_phone", "no_consent", "marketing_consent", "sent_recently")
BLOCKERS = ("gate_off", "no_address", "no_channel")
SETTLED_MARKS_CARD = frozenset({wa.SENT, wa.UNKNOWN})
LIST_MAX = 1000  # the people of one group in a preview (a building larger than this shows the first ones and the count)

TEXTS = {
    "he": ("{building}: הקישור לאפליקציית הדיירים.\n{url}\n"
           "באנדרואיד מורידים ומתקינים את האפליקציה; באייפון הדף נפתח בדפדפן. בכניסה מקלידים את מספר הטלפון ומקבלים קוד חד־פעמי "
           "בוואטסאפ - אף אחד לא יבקש מכם את הקוד.\nהקישור נשלח תמיד מהמספר הזה."),
    "en": ("{building}: the link to the residents' app.\n{url}\n"
           "On Android you download and install the app; on an iPhone the page opens in the browser. To sign in you type your phone "
           "number and get a one-time code on WhatsApp - nobody will ever ask you for it.\nThe link always comes from this number."),
}


class Refused(Exception):
    def __init__(self, status: int, code: str, **extra: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.extra = status, code, extra


def _now() -> dt.datetime:
    return dt.datetime.now(UTC)


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


# ---------------------------------------------------------------- the building's page address

def base_url(conn: sqlite3.Connection) -> str:
    """The site's public https address (the public pages' setting; the same address the ticket links use), or "" when none is set."""
    from ..tickets import settings_doc as tickets_settings

    value = str((tickets_settings.read(conn).get("public") or {}).get("base_url") or "").strip().rstrip("/")
    return value if value.startswith("https://") else ""


def page_url(conn: sqlite3.Connection, data_dir: Path | str, building_id: str) -> str | None:
    """The building's live page address with the link in its fragment, or None without a public address. Makes the link on first use
    (a write: call it on a write connection)."""
    base = base_url(conn)
    value = gate_links.ensure(conn, gate_crypto.module_key(data_dir), building_id)
    if value is None:
        raise LookupError("building")
    if not base:
        return None
    return gate_links.page_url(conn, base, sd.switches(conn)["gate_prefix"], value)


def blockers(conn: sqlite3.Connection, *, count: int = 0) -> list[str]:
    sw = sd.switches(conn)
    out: list[str] = []
    if not (sw["enabled"] and sw["gate_enabled"]):
        out.append("gate_off")
    if not base_url(conn):
        out.append("no_address")
    if not wa.estimate(conn, count)["mapped"]:
        out.append("no_channel")
    return out


# ---------------------------------------------------------------- the audience and the preview

def audience(conn: sqlite3.Connection, *, building_id: str | None = None, floor_ids: list[str] | None = None, unit_ids: list[str] | None = None,
             card_id: str | None = None) -> tuple[str, list[dict[str, Any]]]:
    """(building id, the live cards of the audience in the building's order). Raises LookupError for a card, building, floor or unit
    that does not exist or is not of that building (the caller answers the uniform 404 - also for one the caller may not see)."""
    if card_id is not None:
        card = store.get_card(conn, card_id)
        if card is None or card["removed_at"]:
            raise LookupError("card")
        building_id = card["building_id"]
    if not building_id:
        raise LookupError("building")
    if conn.execute("SELECT 1 FROM buildings b JOIN sites s ON s.id = b.site_id WHERE b.id = ? AND b.deleted_at IS NULL AND s.deleted_at IS NULL",
                    (building_id,)).fetchone() is None:
        raise LookupError("building")
    cards = residents._building_cards(conn, building_id, removed=False)  # noqa: SLF001 - the residents screen's own building read
    if floor_ids:
        floors = {r[0] for r in conn.execute("SELECT id FROM floors WHERE building_id = ? AND deleted_at IS NULL", (building_id,))}
        if set(floor_ids) - floors:
            raise LookupError("floor")
        cards = [c for c in cards if c["floor_id"] in set(floor_ids)]
    if unit_ids:
        units = {c["unit_id"] for c in cards} | {r[0] for r in conn.execute(
            "SELECT u.id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND u.deleted_at IS NULL", (building_id,))}
        if set(unit_ids) - units:
            raise LookupError("unit")
        cards = [c for c in cards if c["unit_id"] in set(unit_ids)]
    if card_id is not None:
        cards = [c for c in cards if c["id"] == card_id]
    on = residents.today(conn)
    cards = [c for c in cards if residents.status_of(c, on) != "former"]
    return building_id, sorted(cards, key=residents._order)  # noqa: SLF001


def _person(c: dict[str, Any]) -> dict[str, Any]:
    return {"card_id": c["id"], "name": c["name"], "unit": c["unit_label"]}


def _recent(conn: sqlite3.Connection, card_ids: list[str]) -> set[str]:
    if not card_ids:
        return set()
    since = _iso(_now() - dt.timedelta(hours=RECENT_HOURS))
    marks = ",".join("?" * len(card_ids))
    rows = conn.execute(f"SELECT DISTINCT card_id FROM tenant_link_sends WHERE card_id IN ({marks}) AND created_at >= ? "
                        "AND state IN ('queued', 'sent', 'unknown')", (*card_ids, since)).fetchall()
    return {r[0] for r in rows}


def plan(conn: sqlite3.Connection, building_id: str, cards: list[dict[str, Any]], *, again: bool = True) -> dict[str, Any]:
    """The preview of a send to `cards` (see the module docstring). `again`: those who got the link before and still have no paired
    phone are sent it again (default) - else they are only listed."""
    counts = registry.device_counts(conn, [c["id"] for c in cards])
    recent = _recent(conn, [c["id"] for c in cards])
    gets: list[dict[str, Any]] = []
    again_list: list[dict[str, Any]] = []
    cannot: dict[str, list[dict[str, Any]]] = {}
    paired = 0
    for c in cards:
        if counts.get(c["id"], 0) > 0:
            paired += 1
            continue
        reason = wa.may_receive(conn, c)
        if reason is None and c["id"] in recent:
            reason = "sent_recently"
        if reason is not None:
            cannot.setdefault(reason if reason in REASONS else "no_consent", []).append(c)
            continue
        (again_list if c["link_sent_at"] else gets).append(c)
    recipients = sorted(c["id"] for c in gets + (again_list if again else []))
    digest = hashlib.sha256(json.dumps({"b": building_id, "r": recipients, "a": bool(again)}, separators=(",", ":")).encode("utf-8")).hexdigest()[:32]
    return {
        "building_id": building_id,
        "gets": [_person(c) for c in gets[:LIST_MAX]],
        "again": [_person(c) for c in again_list[:LIST_MAX]],
        "cannot": [{"reason": r, "n": len(cannot[r]), "people": [_person(c) for c in cannot[r][:LIST_MAX]]} for r in REASONS if r in cannot],
        "paired": paired,
        "recipients": len(recipients),
        "whatsapp": wa.estimate(conn, len(recipients)),
        "blockers": blockers(conn, count=len(recipients)),
        "plan": digest,
        "_ids": recipients,
    }


def public_plan(p: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in p.items() if not k.startswith("_")}


# ---------------------------------------------------------------- the send

def message_text(lang: str, building: str, url: str) -> str:
    return TEXTS[lang if lang in TEXTS else "he"].replace("{building}", building).replace("{url}", url)


_PENDING_LOCK = threading.Lock()
_PENDING: dict[str, wa.Handle] = {}  # row id -> handle while queued in this process (a test, or the screen's "cancel" later)


def send(db: Any, data_dir: Path | str, building_id: str, cards: list[dict[str, Any]], *, expected_plan: str, again: bool, actor: Actor,
         conn: sqlite3.Connection) -> dict[str, Any]:
    """Write the rows on `conn` (the caller's write transaction) and return the work to dispatch AFTER it commits: call
    `dispatch(db, out)` with the answer. Raises Refused for blockers (409 `blocked`) and a changed list (409 `plan_changed`)."""
    p = plan(conn, building_id, cards, again=again)
    if p["blockers"]:
        raise Refused(409, "blocked", blockers=p["blockers"])
    if p["plan"] != expected_plan:
        raise Refused(409, "plan_changed")
    url = page_url(conn, data_dir, building_id)
    if url is None:
        raise Refused(409, "blocked", blockers=["no_address"])
    name = conn.execute("SELECT name FROM buildings WHERE id = ?", (building_id,)).fetchone()[0]
    by_id = {c["id"]: c for c in cards}
    batch = new_id()
    stamp = _iso(_now())
    jobs: list[tuple[str, str, str]] = []
    for cid in p["_ids"]:
        row_id = new_id()
        conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, created_at) "
                     "VALUES (?, ?, ?, ?, ?, 'queued', ?, ?)", (row_id, batch, cid, building_id, CHANNEL, (actor.ref or actor.kind)[:64], stamp))
        jobs.append((row_id, cid, message_text(by_id[cid]["lang"], name, url)))
    return {"batch_id": batch, "queued": len(jobs), "_jobs": jobs, "_actor": actor.kind}


def dispatch(db: Any, out: dict[str, Any]) -> dict[str, Any]:
    """Hand the queued rows of `send` to the WhatsApp interface - after the rows' transaction committed (the outcome callback writes
    on its own connection). Returns the public answer."""
    kind = out.get("_actor", "user")
    for row_id, card_id, text in out.get("_jobs", []):
        handle = wa.send_message(db, card_id=card_id, text=text, ref=row_id, on_outcome=partial(_settle, db, row_id, kind))
        if not handle.done():
            with _PENDING_LOCK:
                _PENDING[row_id] = handle
    return {"batch_id": out["batch_id"], "queued": out["queued"]}


def _settle(db: Any, row_id: str, actor_kind: str, outcome: wa.Outcome) -> None:
    """The final outcome of one message (the sender thread, or the caller's thread with the test fake): the row's state; for `sent` /
    `unknown` the card's "link sent" stamp and one activity row. Never the text, the number or the link."""
    with _PENDING_LOCK:
        _PENDING.pop(row_id, None)
    try:
        with db.connection(label="tenants.link.settle") as conn:
            row = conn.execute("SELECT card_id, building_id, actor_ref, state FROM tenant_link_sends WHERE id = ?", (row_id,)).fetchone()
            if row is None or row["state"] != "queued":
                return
            stamp = _iso(_now())
            conn.execute("UPDATE tenant_link_sends SET state = ?, reason = ?, settled_at = ? WHERE id = ? AND state = 'queued'",
                         (outcome.state, outcome.reason, stamp, row_id))
            if outcome.state not in SETTLED_MARKS_CARD:
                return
            card = conn.execute("SELECT c.unit_id FROM tenant_cards c WHERE c.id = ? AND c.removed_at IS NULL", (row["card_id"],)).fetchone()
            if card is None:
                return
            conn.execute("UPDATE tenant_cards SET link_sent_at = ?, link_sent_count = link_sent_count + 1 WHERE id = ?", (stamp, row["card_id"]))
            activity.record(conn, action="link.sent", actor=Actor(actor_kind if actor_kind in ("user", "system") else "user", row["actor_ref"]),
                            card_id=row["card_id"], unit_id=card["unit_id"], building_id=row["building_id"],
                            detail={"channel": CHANNEL, "outcome": outcome.state})
    except Exception:  # noqa: BLE001 - an outcome that could not be stored leaves the row queued (shown as "waiting"); no content logged
        log.warning("tenants link send outcome was not stored")


# ---------------------------------------------------------------- the card's link state for the building's link screen

def link_counts(conn: sqlite3.Connection, building_id: str) -> dict[str, int]:
    _, cards = audience(conn, building_id=building_id)
    devices = registry.device_counts(conn, [c["id"] for c in cards])
    paired = sum(1 for c in cards if devices.get(c["id"], 0) > 0)
    sent = sum(1 for c in cards if devices.get(c["id"], 0) == 0 and c["link_sent_at"])
    return {"cards": len(cards), "paired": paired, "sent_not_paired": sent, "not_sent": len(cards) - paired - sent}


# ---------------------------------------------------------------- retention (row PRIVACY calls it from its retention pass)

def retention(conn: sqlite3.Connection) -> int:
    """Delete link-send rows older than 12 months (CR 5.8). Returns the rows deleted."""
    cutoff = _iso(_now() - dt.timedelta(days=RETENTION_DAYS))
    return int(conn.execute("DELETE FROM tenant_link_sends WHERE created_at < ?", (cutoff,)).rowcount or 0)


def reset_for_tests() -> None:
    with _PENDING_LOCK:
        _PENDING.clear()


register_reset(__name__, ("_PENDING",), reset_for_tests)
