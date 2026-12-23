"""TENANTS-LINK-2690: sending the residents' app link - to one card, or to everybody without a paired phone in a building, on some of
its floors or in some of its units (docs/changes/CR-TENANTS-2690.md 5.6, 8.1, 9, 13 "App link").

* `plan()` is the preview: from the audience it lists who GETS the link (never sent the live link), who got it AGAIN-able (sent the
  live link and still no paired phone - "got it and did not install"), who CANNOT get it and why (`no_phone`, `no_consent`,
  `marketing_consent`, `sent_recently` - one message of the live link a day at most, `sent_enough` - a send to many skips a card that
  was sent the live link `SEND_CEILING` times; its own card can still send it), how many already have a paired phone (they are not in
  the audience), what stops the whole send (`gate_off`, `no_address`, `no_channel`, `no_page` - the residents' page bundle is not in
  this build, so the link would open nothing) and a `plan` value: the hash of the exact recipient list. A send must carry the plan of
  its preview; a list that changed meanwhile is refused (`plan_changed`), so what is sent is what was shown.
* `send()` writes one `tenant_link_sends` row per recipient (`queued`) in its own transaction, commits, and only then hands each message
  to the WhatsApp interface (`wa.send_message`: the card's consent and number are read again before the send, the residents' share of
  the shared number holds, nothing waits). The final outcome settles the row; `sent` / `unknown` also stamp the card ("link sent")
  and write the activity row `link.sent`. A send never touches a card that has a paired phone. Each send request writes ONE audit row
  (`tenants.link.batch`: who, the building, the scope kind, the count, the batch id - no names); a send to more than one person asks
  the step-up hook first (it asks nothing while step-up is off, the owner's default) - and so does a send to one card once the same
  user started `SINGLE_SENDS_FREE` sends within `SINGLE_SENDS_WINDOW_S` (many sends to one card are a send to many: N10).
* Every row remembers WHICH link it carried (`link_ref`, a short hash of the stored link hash - never the link). Replacing the link
  cancels the building's messages still waiting and clears the cards' "link sent" (the link they hold opens nothing): `on_replaced`
  in the replacement's transaction (the rows), then `replaced` once it committed (the handles in this process - a replacement that rolls
  back stops nothing: round 3 L7). A send of an older link never counts for `sent_recently` or the ceiling, so the new link can go out
  the same day. A replacement that lands between a send's commit and its hand-over stops it too: the hand-over checks, before and after
  each message, that no replacement of the link generation its rows carry committed in this process since - a message not yet handed
  is never handed, one just handed is withdrawn (N5).
* The WhatsApp queue lives in this process: rows still `queued` from before this process started will never leave. They count for
  nothing and `settle_stale` settles them `unknown` / `lost` - as it does any row still `queued` after the interface's longest hold
  (from the send, the replacement and the retention pass); a `lost` row never counts as "sent recently" or for the ceiling (L1, N5).
* TENANTS-ANSWERS-A-2690 (owner answers 16.12): Q6 - on a commercial or mixed site the invitation is a publishing message: it needs the
  separate marketing consent (`marketing_consent`, live in the preview too) and goes with the opt-out line; a residential site is
  unchanged. Q18 - `invite.per_card_day` sends of the live link per card per day (default 1: `sent_recently`). Q19 - `invite.resend`
  (default on): those who got the link and did not install get it again in a send to many; off, they are only listed (`again_sends`
  false) - the card's own key still sends it on purpose.
* The message carries the building's page address with the link in its FRAGMENT (`https://<site>/<gate prefix>/d#<link>` - gate_links)
  and the building's public name; never a resident's name, an apartment or a number. Hebrew or English by the card's language.

Nothing here logs, audits or stores a number, the link or the message text (security document T18)."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import re
import sqlite3
import threading
from dataclasses import dataclass
from functools import partial
from pathlib import Path
from typing import Any, Callable

from ...db import new_id
from ...test_reset import register_reset
from . import activity, gate_crypto, gate_links, registry, residents, store, wa
from . import settings_doc as sd
from .activity import Actor
from .gate_unit_names import add_names

log = logging.getLogger("smplwise.tenants.link_send")
UTC = dt.timezone.utc

CHANNEL = "whatsapp"
RECENT_HOURS = 24
RETENTION_DAYS = 365
SEND_CEILING = 3  # sends of the live link after which a card leaves a send to many (L6)
STALE_HOURS = wa.MESSAGE_MAX_HOLD_S / 3600.0 + 1.0  # a row still queued after this was lost (a restart; L1)
SINGLE_SENDS_FREE = 4  # sends one user starts within SINGLE_SENDS_WINDOW_S before a send even to one card asks the step-up hook (N10)
SINGLE_SENDS_WINDOW_S = 600
REASONS = ("no_phone", "no_consent", "marketing_consent", "sent_recently", "sent_enough")
BLOCKERS = ("gate_off", "no_address", "no_channel", "no_page")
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
    """The site's public https origin `https://<host>` - the hostname of the public pages' address (their setting; the same address the
    ticket links use) - or "" when none is set. PUBLIC-ORIGIN-SPLIT-2730: an address saved with the tickets pages' path (the 2.5.4 form
    `https://<host>/support`, still valid) gives its origin only: the gate serves under its own prefix at the hostname's root, and
    `<address>/<gate prefix>/` would land on the tickets prefix (the uniform 404)."""
    from ..tickets import links as tickets_links
    from ..tickets import settings_doc as tickets_settings

    value = str((tickets_settings.read(conn).get("public") or {}).get("base_url") or "").strip().rstrip("/")
    if not value.startswith("https://"):
        return ""
    try:
        return tickets_links.split_base(tickets_links.validate_public_base_url(value))[0]
    except tickets_links.PublicUrlError:
        return ""


class NeedsWrite(Exception):
    """`page_url(write=False)`: the building has no link yet (or it was made under another key) - read again on a write connection."""


def page_url(conn: sqlite3.Connection, data_dir: Path | str, building_id: str, *, write: bool = True) -> str | None:
    """The building's live page address with the link in its fragment, or None without a public address. Makes the link on first use
    (a write: call it on a write connection); with `write=False` it only reads and raises NeedsWrite when the link must be made."""
    base = base_url(conn)
    key = gate_crypto.module_key(data_dir)
    if write:
        value = gate_links.ensure(conn, key, building_id)
    else:
        row = conn.execute("SELECT generation, key_id, link_hash FROM tenant_building_links WHERE building_id = ?", (building_id,)).fetchone()
        if row is None or row["key_id"] != gate_crypto.key_id(key):
            raise NeedsWrite(building_id)
        value = gate_crypto.link_value(key, building_id, int(row["generation"]))
        if gate_crypto.sha(value) != row["link_hash"]:
            raise NeedsWrite(building_id)
    if value is None:
        raise LookupError("building")
    if not base:
        return None
    return gate_links.page_url(conn, base, sd.switches(conn)["gate_prefix"], value)


PAGE_DIR: Path | None = None  # tests point at a folder; None = the add-on's residents' page bundle (beside the public pages)


def page_dir(settings: Any = None) -> Path | None:
    """The residents' page bundle the gate serves on `/d` (`www-resident` beside the public pages, the same rule as the listener's
    services/tickets/public_runtime.resident_shell), or None while this build has none - then the gate answers its "not installed"
    page and the link must not be sent (security review M5)."""
    if PAGE_DIR is not None:
        shell: Path | None = PAGE_DIR
    else:
        www = getattr(settings, "www_public_dir", None)
        shell = Path(www).parent / "www-resident" if www else None
    return shell if shell is not None and (shell / "index.html").is_file() else None


def blockers(conn: sqlite3.Connection, *, count: int = 0, settings: Any = None) -> list[str]:
    sw = sd.switches(conn)
    out: list[str] = []
    if not (sw["enabled"] and sw["gate_enabled"]):
        out.append("gate_off")
    if not base_url(conn):
        out.append("no_address")
    if not wa.estimate(conn, count)["mapped"]:
        out.append("no_channel")
    if page_dir(settings) is None:
        out.append("no_page")
    return out


def link_ref(conn: sqlite3.Connection, building_id: str) -> str:
    """Which link of the building is live now: a short hash of its stored hash and key id (never the link itself), "" before the
    building has a link."""
    row = conn.execute("SELECT link_hash, key_id FROM tenant_building_links WHERE building_id = ?", (building_id,)).fetchone()
    if row is None:
        return ""
    return hashlib.sha256(f"link-ref|{row[1]}|{row[0]}".encode("utf-8")).hexdigest()[:16]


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
    return building_id, sorted(add_names(conn, cards), key=residents._order)  # noqa: SLF001


def _person(c: dict[str, Any]) -> dict[str, Any]:
    return {"card_id": c["id"], "name": c["name"], "unit": c["unit_label"], "unit_name": c.get("unit_name")}


def _live_sends(conn: sqlite3.Connection, card_ids: list[str], ref: str) -> tuple[dict[str, int], dict[str, int]]:
    """(per card, the sends of the LIVE link within RECENT_HOURS - waiting, sent or unknown; per card, how many sends of the live link
    ended sent or unknown). A send of an older link counts for neither (security review M2); nor does a message that never left because its queue
    was lost - still `queued` from an earlier start of this process, or settled `lost` (review of the fixes N5)."""
    if not card_ids or not ref:
        return {}, {}
    since = _iso(_now() - dt.timedelta(hours=RECENT_HOURS))
    marks = ",".join("?" * len(card_ids))
    rows = conn.execute(f"SELECT card_id, state, created_at FROM tenant_link_sends WHERE card_id IN ({marks}) AND link_ref = ? "
                        "AND state IN ('queued', 'sent', 'unknown') AND COALESCE(reason, '') != 'lost'", (*card_ids, ref)).fetchall()
    recent: dict[str, int] = {}
    for r in rows:
        if r[2] >= since and (r[1] != "queued" or r[2] >= _STARTED):  # an earlier start's queue is gone (N5)
            recent[r[0]] = recent.get(r[0], 0) + 1
    done: dict[str, int] = {}
    for r in rows:
        if r[1] in SETTLED_MARKS_CARD:
            done[r[0]] = done.get(r[0], 0) + 1
    return recent, done


def plan(conn: sqlite3.Connection, building_id: str, cards: list[dict[str, Any]], *, again: bool = True, one_card: bool = False,
         settings: Any = None) -> dict[str, Any]:
    """The preview of a send to `cards` (see the module docstring). `again`: those who got the link before and still have no paired
    phone are sent it again (default) - else they are only listed. `one_card`: a send from the card itself (no ceiling)."""
    counts = registry.device_counts(conn, [c["id"] for c in cards])
    recent, done = _live_sends(conn, [c["id"] for c in cards], link_ref(conn, building_id))
    doc = sd.read(conn)
    per_day = int(sd.effective(conn, "invite.per_card_day", building_id, doc=doc))  # Q18
    again = bool(again) and (one_card or bool(sd.effective(conn, "invite.resend", building_id, doc=doc)))  # Q19
    gets: list[dict[str, Any]] = []
    again_list: list[dict[str, Any]] = []
    cannot: dict[str, list[dict[str, Any]]] = {}
    paired = 0
    for c in cards:
        if counts.get(c["id"], 0) > 0:
            paired += 1
            continue
        reason = wa.may_receive(conn, c, publishing=True)  # Q6: a commercial / mixed site needs the marketing consent (no change elsewhere)
        if reason is None and recent.get(c["id"], 0) >= per_day:
            reason = "sent_recently"
        if reason is None and not one_card and done.get(c["id"], 0) >= SEND_CEILING:
            reason = "sent_enough"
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
        "again_sends": again,
        "cannot": [{"reason": r, "n": len(cannot[r]), "people": [_person(c) for c in cannot[r][:LIST_MAX]]} for r in REASONS if r in cannot],
        "paired": paired,
        "recipients": len(recipients),
        "whatsapp": wa.estimate(conn, len(recipients)),
        "blockers": blockers(conn, count=len(recipients), settings=settings),
        "plan": digest,
        "_ids": recipients,
    }


def public_plan(p: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in p.items() if not k.startswith("_")}


# ---------------------------------------------------------------- the send

def message_text(lang: str, building: str, url: str) -> str:
    """The message in one formatting step: a building name with `{url}` or `{building}` in it stays as it is (L8)."""
    values = {"building": building, "url": url}
    return re.sub(r"\{(building|url)\}", lambda m: values[m.group(1)], TEXTS[lang if lang in TEXTS else "he"])


_PENDING_LOCK = threading.Lock()
_PENDING: dict[str, wa.Handle] = {}  # row id -> handle while queued in this process (a test, or the screen's "cancel" later)
# building id -> the newest link generation whose replacement COMMITTED in this process (N5, round 3 L7); a send's hand-over compares
# the generation its rows carry. In memory: the add-on runs one process - with several, a replacement in one would not stop a hand-over
# in another (the rows would still be cancelled in the database, and a message that left anyway is recorded as such).
_REPLACED: dict[str, int] = {}
_STARTED = _iso(_now())  # this process's start: a row still `queued` from before it will never leave (N5)


def _generation(conn: sqlite3.Connection, building_id: str) -> int:
    row = conn.execute("SELECT generation FROM tenant_building_links WHERE building_id = ?", (building_id,)).fetchone()
    return int(row[0]) if row else 0


def _replaced_since(building_id: str, generation: int) -> bool:
    with _PENDING_LOCK:
        return _REPLACED.get(building_id, 0) > generation


def recent_sends(conn: sqlite3.Connection, actor: Actor, seconds: float = SINGLE_SENDS_WINDOW_S) -> int:
    """How many sends (batches, whatever their size) this actor started within `seconds` - the step-up count of N10."""
    since = _iso(_now() - dt.timedelta(seconds=seconds))
    row = conn.execute("SELECT COUNT(DISTINCT batch_id) FROM tenant_link_sends WHERE actor_ref = ? AND created_at >= ?",
                       ((actor.ref or actor.kind)[:64], since)).fetchone()
    return int(row[0] or 0)


SCOPES = ("card", "building", "floors", "units")


def send(db: Any, data_dir: Path | str, building_id: str, cards: list[dict[str, Any]], *, expected_plan: str, again: bool, actor: Actor,
         conn: sqlite3.Connection, scope: str = "building", settings: Any = None,
         before_write: Callable[[int], None] | None = None) -> dict[str, Any]:
    """Write the rows on `conn` (the caller's write transaction) and return the work to dispatch AFTER it commits: call
    `dispatch(db, out)` with the answer. Raises Refused for blockers (409 `blocked`) and a changed list (409 `plan_changed`).
    `before_write(recipients)` runs after those checks and before anything is written (the route's step-up hook for a send to many)."""
    settle_stale(conn)
    url = page_url(conn, data_dir, building_id)  # makes the link on first use, so the rows below carry its reference
    p = plan(conn, building_id, cards, again=again, one_card=scope == "card", settings=settings)
    if p["blockers"]:
        raise Refused(409, "blocked", blockers=p["blockers"])
    if p["plan"] != expected_plan:
        raise Refused(409, "plan_changed")
    if url is None:
        raise Refused(409, "blocked", blockers=["no_address"])
    if before_write is not None:
        before_write(len(p["_ids"]))
    name = conn.execute("SELECT name FROM buildings WHERE id = ?", (building_id,)).fetchone()[0]
    ref = link_ref(conn, building_id)
    by_id = {c["id"]: c for c in cards}
    batch = new_id()
    stamp = _iso(_now())
    jobs: list[tuple[str, str, str]] = []
    for cid in p["_ids"]:
        row_id = new_id()
        conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, link_ref, created_at) "
                     "VALUES (?, ?, ?, ?, ?, 'queued', ?, ?, ?)",
                     (row_id, batch, cid, building_id, CHANNEL, (actor.ref or actor.kind)[:64], ref, stamp))
        jobs.append((row_id, cid, message_text(by_id[cid]["lang"], name, url)))
    from ...audit import audit  # one audited row per request, whoever started it (security review M7; no names, no link)

    audit(conn, actor=actor.principal, action="tenants.link.batch", decision="allowed", resource_type="tenant_building",
          resource_id=building_id, request_id=actor.request_id,
          details={"batch": batch, "scope": scope if scope in SCOPES else "building", "recipients": len(jobs), "again": bool(again),
                   "actor_kind": actor.kind})
    return {"batch_id": batch, "queued": len(jobs), "_jobs": jobs, "_actor": actor.kind, "_building": building_id,
            "_generation": _generation(conn, building_id),
            "_publishing": wa.site_kind(conn, building_id) in wa.COMMERCIAL_KINDS}  # Q6: the opt-out line and the consent at the send


@dataclass(frozen=True)
class Replacement:
    """What `replaced` needs once the replacement's transaction committed: the building, its new link generation, the rows cancelled."""

    building_id: str
    generation: int
    rows: tuple[str, ...]


def on_replaced(conn: sqlite3.Connection, building_id: str) -> Replacement:
    """The building's link was just replaced, inside the replacement's transaction: its messages still waiting are cancelled (the rows)
    and its cards no longer say "link sent" (the link they hold opens nothing). Nothing in memory changes here: pass the answer to
    `replaced` once the transaction committed (round 3 L7)."""
    stamp = _iso(_now())
    ids = tuple(r[0] for r in conn.execute("SELECT id FROM tenant_link_sends WHERE building_id = ? AND state = 'queued'", (building_id,)))
    conn.execute("UPDATE tenant_link_sends SET state = 'cancelled', reason = 'link_replaced', settled_at = ? "
                 "WHERE building_id = ? AND state = 'queued'", (stamp, building_id))
    conn.execute("UPDATE tenant_cards SET link_sent_at = NULL WHERE link_sent_at IS NOT NULL AND unit_id IN "
                 "(SELECT u.id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ?)", (building_id,))
    return Replacement(building_id, _generation(conn, building_id), ids)


def replaced(done: Replacement) -> int:
    """After the replacement committed: the sends of the older link stop in this process - a hand-over still running hands nothing
    more and withdraws what it just handed (it compares the generation, N5), the messages still queued here are withdrawn. Returns the
    messages cancelled."""
    with _PENDING_LOCK:
        _REPLACED[done.building_id] = max(_REPLACED.get(done.building_id, 0), done.generation)
        handles = [_PENDING.pop(i) for i in done.rows if i in _PENDING]
    for h in handles:
        h.cancel()
    return len(done.rows)


def settle_stale(conn: sqlite3.Connection) -> int:
    """Rows still `queued` after the interface's longest hold, or from before this process started: the process that queued them is
    gone (a restart, a crash between the commit and the hand-off). They are settled `unknown` / `lost` without marking the card (L1,
    N5). Returns the rows settled."""
    cutoff = max(_iso(_now() - dt.timedelta(hours=STALE_HOURS)), _STARTED)  # also every row of an earlier start (N5)
    return int(conn.execute("UPDATE tenant_link_sends SET state = 'unknown', reason = 'lost', settled_at = ? WHERE state = 'queued' "
                            "AND created_at < ?", (_iso(_now()), cutoff)).rowcount or 0)


def dispatch(db: Any, out: dict[str, Any]) -> dict[str, Any]:
    """Hand the queued rows of `send` to the WhatsApp interface - after the rows' transaction committed (the outcome callback writes
    on its own connection). Returns the public answer. A replacement of the link generation the rows carry, committed in this process
    since, stops the rest: a message not yet handed is not handed (its row is cancelled), one handed meanwhile is withdrawn (N5)."""
    kind = out.get("_actor", "user")
    building, written = out.get("_building", ""), out.get("_generation", 0)
    held: list[str] = []
    for row_id, card_id, text in out.get("_jobs", []):
        if _replaced_since(building, written):
            held.append(row_id)
            continue
        handle = wa.send_message(db, card_id=card_id, text=text, ref=row_id, publishing=bool(out.get("_publishing")),
                                 on_outcome=partial(_settle, db, row_id, kind))
        with _PENDING_LOCK:
            stale = _REPLACED.get(building, 0) > written
            if not stale and not handle.done():
                _PENDING[row_id] = handle
        if stale:
            handle.cancel()  # the replacement found no handle to cancel yet (`replaced` ran before it was kept)
            held.append(row_id)
    if held:
        _cancel_rows(db, held)
    return {"batch_id": out["batch_id"], "queued": out["queued"]}


def _cancel_rows(db: Any, row_ids: list[str]) -> None:
    """The rows of messages a replacement stopped before they left (normally its transaction already cancelled them)."""
    marks = ",".join("?" * len(row_ids))
    try:
        with db.connection(label="tenants.link.cancel") as conn:
            conn.execute(f"UPDATE tenant_link_sends SET state = 'cancelled', reason = 'link_replaced', settled_at = ? "
                         f"WHERE state = 'queued' AND id IN ({marks})", (_iso(_now()), *row_ids))
    except Exception:  # noqa: BLE001 - a row left `queued` is settled `lost` by the next start's pass; no content logged
        log.warning("tenants link send rows were not cancelled")


def _settle(db: Any, row_id: str, actor_kind: str, outcome: wa.Outcome) -> None:
    """The final outcome of one message (the sender thread, or the caller's thread with the test fake): the row's state; for `sent` /
    `unknown` the card's "link sent" stamp and one activity row. Never the text, the number or the link."""
    with _PENDING_LOCK:
        _PENDING.pop(row_id, None)
    try:
        with db.connection(label="tenants.link.settle") as conn:
            row = conn.execute("SELECT card_id, building_id, actor_ref, state, reason FROM tenant_link_sends WHERE id = ?",
                               (row_id,)).fetchone()
            if row is None:
                return
            stamp = _iso(_now())
            if row["state"] == "cancelled" and row["reason"] == "link_replaced" and outcome.state in SETTLED_MARKS_CARD:
                # withdrawn too late: the message left with the replaced link. The row says so (its reason stays); the card is not
                # marked, and the row carries the old link's reference, so it counts for nothing of the new link (N5)
                conn.execute("UPDATE tenant_link_sends SET state = ?, settled_at = ? WHERE id = ? AND state = 'cancelled'",
                             (outcome.state, stamp, row_id))
                return
            if row["state"] != "queued":
                return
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
    """Delete link-send rows older than 12 months (CR 5.8) and settle the rows a restart left waiting. Returns the rows deleted."""
    settle_stale(conn)
    cutoff = _iso(_now() - dt.timedelta(days=RETENTION_DAYS))
    return int(conn.execute("DELETE FROM tenant_link_sends WHERE created_at < ?", (cutoff,)).rowcount or 0)


def reset_for_tests() -> None:
    with _PENDING_LOCK:
        _PENDING.clear()
        _REPLACED.clear()


register_reset(__name__, ("_PENDING", "_REPLACED"), reset_for_tests)
