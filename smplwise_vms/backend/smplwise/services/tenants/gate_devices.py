"""TENANTS-GATE-2690: paired devices of the residents' gate - their state, how they end, the cards they reach, the caps and the pause
of a number (docs/security/TENANTS_RESIDENT_GATE.md sections 5, 6, 9, 10, 11; T5, T6, T14).

* A device is bound to the number's keyed hash, never to a card: the cards it reaches are resolved again at every request
  (`cards_of_number`), so a number on cards in two apartments reaches both, and a card that loses the number stops being reached.
* A card whose first day (`lives_from`) has not come reaches nothing yet (RESIDENT-FIRST-DAY-2800): no unit, and no pairing. The phone of a
  number that has only such cards stays paired and waits, so it opens by itself on that day.
* A device ends (`end`) by the management, by the resident (sign-out, "end my other phone"), by the device limit, by credential reuse,
  by idleness or its total lifetime, when its number leaves the last live card (the card hooks below), when the module or the gate is
  switched off (a trigger of migration 0244) and when the module key is replaced. Every end writes `device.revoked` /
  `device.signed_out` on the number's cards (audited) with the reason in words.
* The per-number caps (1 a minute, 3 an hour, 6 a day) and the pause (three dead attempts within 24 hours pause new pairings for 24
  hours) are counted over the attempts in the database (`number_state`); the management lifts them (`lift_pause`). The resident card
  shows until when they hold (`held_until`, TENANTS-GATE-PAIR-RESUME-2730) beside its "resume pairing" key.
* Every entry of a number into that hold writes one `pair.held` row on its live cards, after the answer (`record_hold`, from the
  dispatcher); a card held again and again without a resume (or a number written on it or removed since) is an orange line of the
  health report (`repeated_holds`, TENANTS-GATE-PAIR-HOLD-ALERT-2750).

Times are the gate's clock (`now_s`; a test seam), stored as UTC ISO seconds."""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
import time
from typing import Any, Callable, Iterable
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from ...db import get_setting, new_id
from ...test_reset import register_reset
from . import activity, registry
from .gate_unit_names import add_names

LIVE_STATES: tuple[str, ...] = ("active", "pending_approval")
END_STATES: tuple[str, ...] = ("revoked", "signed_out", "expired")
REASONS: frozenset[str] = frozenset({"management", "resident", "signout", "limit", "reuse", "idle", "expired", "number_changed",
                                     "card_removed", "no_card", "switched_off", "key_replaced", "refused"})
CAP_WINDOWS: tuple[tuple[str, int, int], ...] = (("minute", 60, 1), ("hour", 3600, 3), ("day", 86400, 6))
WAITING_MIN = 3  # approval mode: phones that may wait at once per number - the device limit, but at least this many (N5)
PAUSE_DEAD = 3
PAUSE_S = 86400
ATTEMPT_KEEP_S = 86400
DEVICE_KEEP_S = 30 * 86400
HOLD_GRACE_S = 120  # a pause or cap that ends this soon is not shown as a hold (GATE-PUBLIC-HARDEN-2730's grace)

ZONE_KEY = "time.zone"
DEFAULT_ZONE = "Asia/Jerusalem"
ALWAYS = "9999-12-31"  # a day after every first day

_CLOCK: list[Callable[[], float]] = [time.time]
# the kind shown to the management and the resident, in SQL (see rules_kind)
SHOWN_KIND_SQL = "CASE WHEN kind = 'android' AND attested = 1 THEN 'android' ELSE 'browser' END"
_DIGIT_RUN = re.compile(r"\d{7}")


def use_clock(clock: Callable[[], float]) -> None:
    """Test seam: the gate's clock (the public app built with a clock sets it)."""
    _CLOCK[0] = clock


def now_s() -> float:
    return float(_CLOCK[0]())


def iso(t: float) -> str:
    return dt.datetime.fromtimestamp(int(t), dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def hour_iso(t: float) -> str:
    return iso(int(t) - int(t) % 3600)


def parse_iso(text: str | None) -> float | None:
    if not text:
        return None
    try:
        return dt.datetime.strptime(text, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc).timestamp()
    except ValueError:
        return None


def zone(conn: Any) -> ZoneInfo:
    name = get_setting(conn, ZONE_KEY, DEFAULT_ZONE) or DEFAULT_ZONE
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        return ZoneInfo(DEFAULT_ZONE)


def today(conn: Any) -> str:
    """The site's calendar day, YYYY-MM-DD, by the gate's clock."""
    return dt.datetime.fromtimestamp(now_s(), zone(conn)).date().isoformat()


# ---------------------------------------------------------------- cards of a number

_CARD = "c.id, c.name, c.role, c.lang, c.wa_consent, c.unit_id, c.lives_from, u.label AS unit_label, f.building_id, b.name AS building_name"
_LIVE = ("FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
         "WHERE c.removed_at IS NULL AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL AND COALESCE(c.lives_from, '') <= ?")
_CARDS_SQL = f"SELECT {_CARD} {_LIVE} AND c.phone_key = ? AND c.phone_key != ''"


def cards_of_number(conn: sqlite3.Connection, phone_key: str, building_id: str | None = None, *, waiting: bool = False) -> list[dict[str, Any]]:
    """The live cards of a number (in one building when given), in a stable order: what its phones reach today. A card without a first day,
    or whose day has come, counts; one that waits for its day (residents.status_of `incoming`) counts only with `waiting`, for the
    management and for whether a phone stays paired. The day is read for every number (T1)."""
    until = ALWAYS if waiting else today(conn)
    if building_id is None:
        rows = conn.execute(f"{_CARDS_SQL} ORDER BY b.name, u.label, c.id", (until, phone_key)).fetchall()
    else:
        rows = conn.execute(f"{_CARDS_SQL} AND f.building_id = ? ORDER BY u.label, c.id", (until, phone_key, building_id)).fetchall()
    return [dict(r) for r in rows]


def cards_of_numbers(conn: sqlite3.Connection, phone_keys: Iterable[str]) -> dict[str, list[dict[str, Any]]]:
    """{number: `cards_of_number` of it}, for many numbers at once; a number that reaches no card today is absent."""
    out: dict[str, list[dict[str, Any]]] = {}
    until = today(conn)
    for chunk in _chunks(phone_keys):
        for r in conn.execute(f"SELECT c.phone_key AS of_number, {_CARD} {_LIVE} AND c.phone_key IN ({','.join('?' * len(chunk))}) ORDER BY b.name, u.label, c.id",
                              (until, *chunk)).fetchall():
            card = dict(r)
            out.setdefault(card.pop("of_number"), []).append(card)
    return out


def live_cards(conn: sqlite3.Connection, card_ids: Iterable[str], *, waiting: bool = False) -> dict[str, dict[str, Any]]:
    """{card: as `cards_of_number` tells it} of those of these cards that are live, with a number or without; `waiting` as there."""
    until = ALWAYS if waiting else today(conn)
    return {r["id"]: dict(r) for chunk in _chunks(card_ids)
            for r in conn.execute(f"SELECT {_CARD} {_LIVE} AND c.id IN ({','.join('?' * len(chunk))})", (until, *chunk)).fetchall()}


def _chunks(keys: Iterable[str], size: int = 400) -> list[list[str]]:
    ids = sorted({k for k in keys if k})
    return [ids[i:i + size] for i in range(0, len(ids), size)]


# ---------------------------------------------------------------- ending a device

def _write_end(conn: sqlite3.Connection, device: dict[str, Any], *, state: str, reason: str, actor: activity.Actor,
               cards: Iterable[dict[str, Any]] | None = None) -> bool:
    if reason not in REASONS or state not in END_STATES:
        raise ValueError("unknown end")
    cur = conn.execute("UPDATE tenant_devices SET state = ?, ended_reason = ?, ended_by = ?, ended_at = ? WHERE id = ? AND state IN (?, ?)",
                       (state, reason, actor.kind, iso(now_s()), device["id"], *LIVE_STATES))
    if cur.rowcount != 1:
        return False
    action = "device.signed_out" if state == "signed_out" else "device.revoked"
    targets = list(cards) if cards is not None else cards_of_number(conn, device["phone_key"], waiting=True)
    detail = {"reason": reason, "device": device["id"], "kind": rules_kind(device)}
    if not targets:
        activity.record(conn, action=action, actor=actor, detail=detail)
    for card in targets:
        activity.record(conn, action=action, actor=actor, card_id=card["id"], unit_id=card.get("unit_id"), building_id=card.get("building_id"),
                        detail=detail)
    registry.device_ended(conn, device, actor)  # TENANTS-COMMITTEE-SCREEN-2740 (review F5 F5): the committee's log row of a lost approval
    return True


def rules_kind(device: dict[str, Any]) -> str:
    """The kind whose rules a device lives by and is shown as: `android` only for an app key that a Key Attestation vouched for at
    pairing (`attested`, gate_pairing.key_attested), else `browser` - the browser switch, the browser lifetimes (security review
    M1). The stored `kind` stays the transport: an app sends its credential in the body and signs the exchange."""
    return "android" if device.get("kind") == "android" and device.get("attested") else "browser"


def device_limit(conn: sqlite3.Connection, cards: list[dict[str, Any]], doc: dict[str, Any] | None = None) -> tuple[int, str]:
    """Limit Y of a number - the smallest value of its cards' buildings - and what happens at it (`release_oldest` / `refuse`)."""
    from . import settings_doc as sd

    doc = sd.read(conn) if doc is None else doc
    buildings = sorted({c["building_id"] for c in cards}) or [None]
    limit = min(int(sd.effective(conn, "pairing.devices_per_phone", b, doc=doc)) for b in buildings)
    return limit, str(sd.effective(conn, "pairing.at_limit", None, doc=doc))


def waiting_cap(limit: int, least: int = WAITING_MIN) -> int | None:
    """Approval mode: how many phones of one number may wait for the management at once. A pairing never releases a waiting phone
    (delta review N5), so this bound keeps the rows few; past it a new pairing is refused (`device_limit`). TENANTS-ANSWERS-A-2690
    (owner Q56): `least` is the setting `pairing.pending_max` - the device limit, but at least that many (default 3); 0 = no limit
    (None; every waiting phone still needed a code sent to the number, so the code caps bound them)."""
    if int(least) == 0:
        return None
    return max(int(limit), int(least))


def approve(conn: sqlite3.Connection, device: dict[str, Any], actor: activity.Actor) -> bool:
    """The management approves a phone that waits (approval mode). First the phone is made active - only if it still waits (False
    otherwise, and nothing else changes: delta review N6). Then the device limit over the number's other ACTIVE phones applies - a
    pairing never releases an approved phone (security review H1): the active phone seen longest ago is released (`limit`) whatever
    `pairing.at_limit` says, since the approval is the management's own choice."""
    cur = conn.execute("UPDATE tenant_devices SET state = 'active' WHERE id = ? AND state = 'pending_approval'", (device["id"],))
    if cur.rowcount != 1:
        return False
    cards = cards_of_number(conn, device["phone_key"], waiting=True)
    limit, _at_limit = device_limit(conn, cards)
    active = [dict(r) for r in conn.execute("SELECT * FROM tenant_devices WHERE phone_key = ? AND state = 'active' AND id != ? "
                                            "ORDER BY last_seen_at, paired_at, id", (device["phone_key"], device["id"])).fetchall()]
    for old in active[: max(0, len(active) - limit + 1)]:
        _write_end(conn, old, state="revoked", reason="limit", actor=activity.Actor("system", "device_limit"), cards=cards)
    for c in cards:
        activity.record(conn, action="device.approved", actor=actor, card_id=c["id"], unit_id=c["unit_id"], building_id=c["building_id"],
                        detail={"result": "approved", "device": device["id"], "kind": rules_kind(device)})
    return True


def new_device_id() -> str:
    """An opaque row id (16 hex, like db.new_id) without a run of seven digits: the device id is the actor of every resident row, and
    the activity log refuses an actor that could be a phone number (about one hex id in six has such a run)."""
    while True:
        value = new_id()
        if not _DIGIT_RUN.search(value):
            return value


def get(conn: sqlite3.Connection, device_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM tenant_devices WHERE id = ?", (device_id,)).fetchone()
    return dict(row) if row else None


def end(conn: sqlite3.Connection, device_id: str, *, reason: str, actor: activity.Actor, state: str | None = None,
        cards: Iterable[dict[str, Any]] | None = None) -> bool:
    """End one live device (False when it is not live). `state`: revoked (default), signed_out or expired."""
    device = get(conn, device_id)
    if device is None or device["state"] not in LIVE_STATES:
        return False
    if state is None:
        state = "signed_out" if reason == "signout" else ("expired" if reason in ("idle", "expired") else "revoked")
    return _write_end(conn, device, state=state, reason=reason, actor=actor, cards=cards)


def end_number(conn: sqlite3.Connection, phone_key: str, *, reason: str, actor: activity.Actor,
               cards: Iterable[dict[str, Any]] | None = None) -> int:
    rows = conn.execute("SELECT * FROM tenant_devices WHERE phone_key = ? AND state IN (?, ?)", (phone_key, *LIVE_STATES)).fetchall()
    cards = list(cards) if cards is not None else None
    return sum(1 for r in rows if _write_end(conn, dict(r), state="revoked", reason=reason, actor=actor, cards=cards))


def lifetime_end(device: dict[str, Any], doc_value: Callable[[str], Any], now: float) -> str | None:
    """`idle` / `expired` when a live device is past its lifetime now, else None. `doc_value(key)`: the effective setting."""
    seen = parse_iso(device["last_seen_at"]) or 0.0
    paired = parse_iso(device["paired_at"]) or 0.0
    if rules_kind(device) == "browser":  # an app key without an attestation lives by the browser's lifetimes (M1)
        if now - paired > int(doc_value("pairing.browser_max_days")) * 86400:
            return "expired"
        if now - seen > int(doc_value("pairing.browser_idle_days")) * 86400 + 3600:  # last seen is rounded down to the hour
            return "idle"
        return None
    days = int(doc_value("pairing.idle_revoke_days"))
    if days and now - seen > days * 86400 + 3600:
        return "idle"
    return None


def expire_idle(conn: sqlite3.Connection, now: float | None = None) -> int:
    """The janitor's pass: every live device past its lifetime ends (`idle` / `expired`). Returns how many ended."""
    from . import settings_doc as sd

    now = now_s() if now is None else now
    doc = sd.read(conn)
    n = 0
    for row in conn.execute("SELECT * FROM tenant_devices WHERE state IN (?, ?)", LIVE_STATES).fetchall():
        device = dict(row)
        why = lifetime_end(device, lambda k: sd.effective(conn, k, None, doc=doc), now)
        if why and _write_end(conn, device, state="expired", reason=why, actor=activity.Actor("system", "lifetime")):
            n += 1
    return n


def retention(conn: sqlite3.Connection, now: float | None = None) -> dict[str, int]:
    """Attempts are kept 24 hours, ended devices 30 days, replayed answers 24 hours (section 11)."""
    now = now_s() if now is None else now
    attempts = conn.execute("DELETE FROM tenant_pair_attempts WHERE created_at < ?", (iso(now - ATTEMPT_KEEP_S),)).rowcount
    devices = conn.execute("DELETE FROM tenant_devices WHERE state NOT IN (?, ?) AND ended_at < ?", (*LIVE_STATES, iso(now - DEVICE_KEEP_S))).rowcount
    requests = conn.execute("DELETE FROM tenant_gate_requests WHERE created_at < ?", (iso(now - 86400),)).rowcount
    # TENANTS-ANSWERS-A-2690 Q58: the administrator's join codes, a day after they ended
    join_codes = conn.execute("DELETE FROM tenant_join_codes WHERE expires_at < ?", (iso(now - 86400),)).rowcount
    return {"attempts": attempts, "devices": devices, "requests": requests, "join_codes": join_codes}


# ---------------------------------------------------------------- caps and pause of a number

_ATTEMPTS_SQL = ("SELECT created_at, state, ended_at FROM tenant_pair_attempts WHERE phone_key = ? AND lifted_at IS NULL "
                 "AND (created_at > ? OR ended_at > ?) ORDER BY created_at")


def _hold_times(created: list[float], dead: list[float], now: float) -> tuple[dict[str, int], float | None, float | None]:
    """The caps and the pause at `now` from the attempts' start times and the dead attempts' end times: ({"minute", "hour", "day":
    attempts in each window}, when every cap has room again or None, when the pause ends or None)."""
    counts: dict[str, int] = {}
    free: float | None = None
    for name, window, most in CAP_WINDOWS:
        inside = sorted(t for t in created if t > now - window)
        counts[name] = len(inside)
        if len(inside) >= most:  # GATE-PUBLIC-HARDEN-2730: room again once the oldest of the last `most` leaves the window
            at = inside[len(inside) - most] + window
            free = at if free is None else max(free, at)
    dead = sorted(dead)
    until = None
    for i in range(len(dead) - PAUSE_DEAD + 1):
        if dead[i + PAUSE_DEAD - 1] - dead[i] <= PAUSE_S:
            end_at = dead[i + PAUSE_DEAD - 1] + PAUSE_S
            if end_at > now and (until is None or end_at > until):
                until = end_at
    return counts, free, until


def number_state(conn: sqlite3.Connection, phone_key: str, now: float) -> dict[str, Any]:
    """{"minute", "hour", "day" (attempts in each window), "capped", "capped_until" (UTC ISO or None: when every cap has room again),
    "paused_until" (UTC ISO or None), "last_attempt_at"}. One read, the same for a number on a card and for any other number."""
    since = iso(now - 2 * PAUSE_S)
    rows = conn.execute(_ATTEMPTS_SQL, (phone_key, since, since)).fetchall()
    created = [parse_iso(r["created_at"]) or 0.0 for r in rows]
    dead = [t for t in (parse_iso(r["ended_at"]) for r in rows if r["state"] == "dead") if t is not None]
    counts, free, until = _hold_times(created, dead, now)
    out: dict[str, Any] = dict(counts)
    out["capped"] = any(out[name] >= most for name, _w, most in CAP_WINDOWS)
    out["capped_until"] = iso(free) if free is not None else None
    out["paused_until"] = iso(until) if until else None
    out["last_attempt_at"] = rows[-1]["created_at"] if rows else None
    return out


def held_until(conn: sqlite3.Connection, phone_key: str, now: float) -> str | None:
    """Until when (UTC ISO) new pairings of the number are held - its pause, or a cap that has no room yet - else None. A hold that
    ends within HOLD_GRACE_S (the one-a-minute cap right after the resident's own try) is None: it is over before anyone acts on it.
    GATE-PUBLIC-HARDEN-2730 wrote it for the join code's refusal; TENANTS-GATE-PAIR-RESUME-2730 moved it here for the resident card
    (`pairing_blocked_until`, through the core's registry), where the management lifts the hold."""
    st = number_state(conn, phone_key, now)
    times = [x for x in (st["paused_until"], st["capped_until"]) if x]
    until = max(times) if times else None
    return until if until is not None and until > iso(now + HOLD_GRACE_S) else None


def _card_hold(conn: sqlite3.Connection, phone_key: str) -> str | None:
    return held_until(conn, phone_key, now_s())


def lift_pause(conn: sqlite3.Connection, phone_key: str, cards: list[dict[str, Any]], actor: activity.Actor) -> int:
    """The management lifts the pause and the caps of a number: its attempts no longer count."""
    n = conn.execute("UPDATE tenant_pair_attempts SET lifted_at = ? WHERE phone_key = ? AND lifted_at IS NULL", (iso(now_s()), phone_key)).rowcount
    for card in cards:
        activity.record(conn, action="pair.resumed", actor=actor, card_id=card["id"], unit_id=card.get("unit_id"),
                        building_id=card.get("building_id"), detail={"attempts": n})
    return n


# ---------------------------------------------------------------- entering the hold (TENANTS-GATE-PAIR-HOLD-ALERT-2750)

HELD = "pair.held"
_EVENTS_SQL = ("SELECT rowid AS seq, created_at, state, ended_at FROM tenant_pair_attempts WHERE phone_key = ? AND lifted_at IS NULL "
               "AND (created_at > ? OR ended_at > ?)")
_CARD_NAMES_SQL = ("SELECT c.id, c.unit_id, u.label AS unit_label, f.building_id, b.name AS building_name FROM tenant_cards c "
                   "JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
                   "WHERE c.id IN ({marks}) AND c.phone_key != '' AND c.removed_at IS NULL AND u.deleted_at IS NULL AND f.deleted_at IS NULL "
                   "AND b.deleted_at IS NULL")
# review F3 (answer 3a): the management wrote another number on the card, or removed it (store.update_card's `card.updated` row with a
# `phone` change) - for the line, like a resume: the holds before it were the old number's
_NUMBER_WRITTEN = ("(action = 'card.updated' AND CASE WHEN json_valid(detail_json) THEN json_extract(detail_json, '$.phone') END "
                   "IS NOT NULL)")


def hold_entered(conn: sqlite3.Connection, attempt_id: str, event: str) -> dict[str, str] | None:
    """{"kind" ("pause" | "cap"), "since", "until" (UTC ISO)} when this event - the start of the attempt (`start`) or its death (`dead`)
    - put the number's new pairings on hold: held right after it as the resident card shows a hold (`held_until`: past the grace), and
    not held right before it; else None. Read after the answer (the dispatcher), never by the request.

    The events of the number (every start and every death of its attempts that the management did not lift) are put in one order -
    their time, a death after a start of the same second, then the attempt's row number - and the hold is computed at the event's time
    from the events up to it and from those before it. Holds only grow by events (the time only ends them), so every entry into the hold
    is the entry of exactly one event; a hold that grows - the hour's cap becoming the day's, a pause on top of a cap - is one hold."""
    me = conn.execute("SELECT rowid AS seq, phone_key, created_at, state, ended_at, lifted_at FROM tenant_pair_attempts WHERE id = ?",
                      (attempt_id,)).fetchone()
    if me is None or me["lifted_at"] is not None:
        return None
    if event == "start":
        at, kind = parse_iso(me["created_at"]), 0
    elif event == "dead" and me["state"] == "dead":
        at, kind = parse_iso(me["ended_at"]), 1
    else:
        return None
    if at is None:
        return None
    mark = (at, kind, int(me["seq"]))
    since = iso(at - 2 * PAUSE_S)
    marks: list[tuple[float, int, int]] = []
    for r in conn.execute(_EVENTS_SQL, (me["phone_key"], since, since)).fetchall():
        started = parse_iso(r["created_at"])
        if started is not None:
            marks.append((started, 0, int(r["seq"])))
        died = parse_iso(r["ended_at"]) if r["state"] == "dead" else None
        if died is not None:
            marks.append((died, 1, int(r["seq"])))

    def shown(upto: bool) -> tuple[float | None, float | None]:
        sel = [m for m in marks if m < mark or (upto and m == mark)]
        _counts, free, paused = _hold_times([m[0] for m in sel if m[1] == 0], [m[0] for m in sel if m[1] == 1], at)
        ends = [x for x in (free, paused) if x is not None]
        top = max(ends) if ends else None
        return (top, paused) if top is not None and top > at + HOLD_GRACE_S else (None, None)

    after, paused = shown(True)
    if after is None or shown(False)[0] is not None:
        return None
    return {"kind": "pause" if paused == after else "cap", "since": iso(at), "until": iso(after)}


def _held_near(conn: sqlite3.Connection, card_id: str, at: float) -> bool:
    """Whether the card already has a `pair.held` row, newer than its last `pair.resumed` and than the last number written on it
    (review F3), for a hold that began within HOLD_GRACE_S of `at`: two events of one hold that the dispatcher read out of order (or
    one event read twice). Two real entries into the hold without a resume or a new number between them are further apart - the first
    hold lasted past the grace."""
    rows = conn.execute(f"SELECT action, detail_json FROM tenant_activity WHERE card_id = ? AND (action IN (?, 'pair.resumed') OR "
                        f"{_NUMBER_WRITTEN}) ORDER BY id DESC LIMIT 20", (card_id, HELD)).fetchall()
    for r in rows:
        if r["action"] != HELD:
            return False
        try:
            began = parse_iso(json.loads(r["detail_json"]).get("since"))
        except (ValueError, TypeError, AttributeError):
            began = None
        if began is not None and abs(began - at) < HOLD_GRACE_S:
            return True
    return False


def record_hold(conn: sqlite3.Connection, attempt_id: str, event: str) -> int:
    """When the event put the number's new pairings on hold (`hold_entered`): one `pair.held` row on every live card of the number -
    the system as the actor, audited like every `pair.` row, content-free (the kind, since and until when). Nothing is sent to anybody.
    The repeated holds of a card are the health report's orange line (`repeated_holds`). Returns the rows written.

    The same statements for every number up to the write (review F1): the entry and the number's cards are read whether or not the
    number is on a card anywhere."""
    held = hold_entered(conn, attempt_id, event)
    row = conn.execute("SELECT phone_key FROM tenant_pair_attempts WHERE id = ?", (attempt_id,)).fetchone()
    cards = cards_of_number(conn, row["phone_key"]) if row is not None else []
    if held is None or not cards:
        return 0
    at = parse_iso(held["since"]) or 0.0
    system = activity.Actor("system", "pairing")
    n = 0
    for card in cards:
        if _held_near(conn, card["id"], at):
            continue
        activity.record(conn, action=HELD, actor=system, card_id=card["id"], unit_id=card["unit_id"], building_id=card["building_id"],
                        detail=held)
        n += 1
    return n


def repeated_holds(conn: sqlite3.Connection, now: float, times: int, hours: int, most: int = 20) -> tuple[int, list[dict[str, Any]]]:
    """The live cards with a number whose number's new pairings entered the hold at least `times` times in the last `hours` hours
    (their `pair.held` rows, by the activity log's time) and were not resumed since the latest of them (a `pair.resumed` row after
    it): (how many cards, the first `most` by building name and unit label - {"card_id", "building_id", "building", "unit_id", "unit",
    "holds"}). A number written on the card or removed from it (review F3) is like a resume, and the holds before it do not count: they
    were the old number's. Never a number: a card's place only."""
    held: dict[str, list[int]] = {}
    resumed: dict[str, int] = {}
    renumbered: dict[str, int] = {}
    rows = conn.execute(f"SELECT id, card_id, action FROM tenant_activity WHERE class = 'normal' AND at > ? AND (action IN (?, 'pair.resumed') "
                        f"OR {_NUMBER_WRITTEN}) AND card_id IS NOT NULL", (iso(now - hours * 3600), HELD)).fetchall()
    for r in rows:
        if r["action"] == HELD:
            held.setdefault(r["card_id"], []).append(int(r["id"]))
        else:
            last = resumed if r["action"] == "pair.resumed" else renumbered
            last[r["card_id"]] = max(last.get(r["card_id"], 0), int(r["id"]))
    holds: dict[str, int] = {}
    for cid, ids in held.items():
        since = renumbered.get(cid, 0)
        mine = [i for i in ids if i > since]
        if len(mine) >= times and max(mine) > max(resumed.get(cid, 0), since):
            holds[cid] = len(mine)
    due = sorted(holds)
    found: list[dict[str, Any]] = []
    for i in range(0, len(due), 500):
        part = due[i:i + 500]
        for c in conn.execute(_CARD_NAMES_SQL.format(marks=",".join("?" * len(part))), part).fetchall():
            found.append({"card_id": c["id"], "building_id": c["building_id"], "building": c["building_name"], "unit_id": c["unit_id"],
                          "unit": c["unit_label"], "holds": holds[c["id"]]})
    add_names(conn, found)  # UNIT-TYPES-2780
    found.sort(key=lambda c: (c["building"] or "", c["unit"] or "", c["card_id"]))
    return len(found), found[:most]


# ---------------------------------------------------------------- the CORE hooks

def _number_still_on_a_card(conn: sqlite3.Connection, phone_key: str) -> bool:
    return bool(cards_of_number(conn, phone_key, waiting=True))


def card_hook(conn: sqlite3.Connection, event: str, before: dict[str, Any], after: dict[str, Any] | None) -> None:
    """A changed number or a removed card ends the pairings of the old number - unless another live card still holds it (that card's
    resident keeps the phone). A moved card changes nothing: the cards are resolved at the next request."""
    key = (before or {}).get("phone_key") or ""
    if not key or event == "moved":
        return
    if event == "phone_changed" and after is not None and after.get("phone_key") == key:
        return
    if _number_still_on_a_card(conn, key):
        return
    reason = "number_changed" if event == "phone_changed" else "card_removed"
    card = {"id": before["id"], "unit_id": before.get("unit_id"), "building_id": before.get("building_id")}
    end_number(conn, key, reason=reason, actor=activity.Actor("system", f"card.{event}"[:40]), cards=[card])


def device_counter(conn: sqlite3.Connection, card_ids: list[str]) -> dict[str, int]:
    """{card id: active paired devices of its number} for the card views (`app.devices`, `app.state = paired`)."""
    if not card_ids:
        return {}
    marks = ",".join("?" * len(card_ids))
    rows = conn.execute(f"SELECT c.id, COUNT(d.id) FROM tenant_cards c LEFT JOIN tenant_devices d ON d.phone_key = c.phone_key "
                        f"AND c.phone_key != '' AND d.state = 'active' WHERE c.id IN ({marks}) GROUP BY c.id", card_ids).fetchall()
    return {r[0]: int(r[1]) for r in rows}


def register() -> None:
    registry.register_card_hook(card_hook)
    registry.register_device_counter(device_counter)
    registry.register_pairing_hold(_card_hold)  # TENANTS-GATE-PAIR-RESUME-2730: the card's "paused until" and its "resume pairing"


register()


def _reset() -> None:
    _CLOCK[0] = time.time
    register()


register_reset(__name__, ("_CLOCK",), _reset)
