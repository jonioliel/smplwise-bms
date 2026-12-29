"""CALENDARS-298 sections 7, 8, 13.3, 13.4 (+ owner answers C1-C3, C12) - approvals, maintenance windows over existing entries, expiry.

Priority (owner, 2026-10-29): the FIRST confirmed entry holds a window; a later request - an ordinary booking or a maintenance window -
waits for the manager, who sees how many requesters compete for the window and decides. Nothing is displaced unless the request names it
(`displace`, CALENDAR-DISPLACE-GUARD-2830), also when the installation / calendar chose `override_notify`. A displaced entry is never deleted;
its organizer sees it in the calendar (nobody is told yet: notifications are a later slice) and picks an alternative himself."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any
from zoneinfo import ZoneInfo

from ...errors import ApiError
from ..tickets.hours import _local_instant
from . import events, guests, model, notices, occ
from .access import Ctx, Denied, get_visible
from .calendars import new_id, user_label
from .events import _422, _insert_event, _log, _touch
from .recurrence import LOCAL_FMT, RuleError, parse_rule, series_end
from ...error_text import tpl

STRICTNESS = ("block", "ask", "first_holds", "override_notify")  # strictest first


# ---------------------------------------------------------------- displacing

CHANGED = "ההזמנות שיידחקו אינן בדיוק אלה שהוצגו. יש לבדוק את הרשימה המעודכנת ולאשר שוב."


def _named(body: dict[str, Any]) -> set[tuple[str, str, str]] | None:
    """CALENDAR-DISPLACE-GUARD-2830: the bookings the caller was shown and agrees to displace, or None when he named none.
    `displace: [{event_id, calendar_id, start}]` - the start because one date of a series is displaced, not the series."""
    rows = body.get("displace")
    if rows is None:
        return None
    if not isinstance(rows, list) or any(not isinstance(r, dict) or not all(isinstance(r.get(k), str) for k in ("event_id", "calendar_id", "start")) for r in rows):
        raise model.Invalid("displace: a list of {event_id, calendar_id, start}", "displace")
    return {(r["event_id"], r["calendar_id"], model.iso(model.parse_utc(r["start"], "displace"))) for r in rows}


def _found(rows: list[dict[str, Any]]) -> set[tuple[str, str, str]]:
    return {(r["event_id"], r["calendar_id"], r["start"]) for r in rows}


def _mark_buffer(rows: list[dict[str, Any]], spans: list[tuple[dt.datetime, dt.datetime]]) -> list[dict[str, Any]]:
    """`buffer_only`: the row does not overlap the asked time itself, only the calendar's buffer around it."""
    for r in rows:
        a, b = model.parse_utc(r["start"], "start"), model.parse_utc(r["end"], "end")
        r["buffer_only"] = not any(a < e and b > s for s, e in spans)
    return rows


def _date_row(conn: sqlite3.Connection, ev: sqlite3.Row, local_start: str, state: str, actor: str, stamp: str) -> str:
    """The override row of one date of a series: the one that is there (a second room of the same date), or a new one."""
    r = conn.execute("SELECT id FROM cal_events WHERE override_of = ? AND override_start = ? AND state <> 'cancelled'", (ev["id"], local_start)).fetchone()
    if r is not None:
        return r["id"]
    o = new_id("evt")
    ls = dt.datetime.strptime(local_start, LOCAL_FMT)
    le = ls + (dt.datetime.strptime(ev["local_end"], LOCAL_FMT) - dt.datetime.strptime(ev["local_start"], LOCAL_FMT))
    zone = ZoneInfo(ev["tz"])
    _insert_event(conn, {
        "id": o, "calendar_id": ev["calendar_id"], "kind": ev["kind"], "title": ev["title"], "notes": ev["notes"],
        "starts_at": model.iso(_local_instant(ls.date(), ls.time(), zone)), "ends_at": model.iso(_local_instant(le.date(), le.time(), zone)),
        "all_day": ev["all_day"], "tz": ev["tz"], "local_start": local_start, "local_end": le.strftime(LOCAL_FMT), "override_of": ev["id"],
        "override_start": local_start, "state": state, "organizer_user_id": ev["organizer_user_id"], "on_behalf_kind": ev["on_behalf_kind"],
        "on_behalf_label": ev["on_behalf_label"], "headcount": ev["headcount"], "equipment_req_json": ev["equipment_req_json"], "source": "arx",
        "created_by": actor, "created_at": stamp, "updated_by": actor, "updated_at": stamp})
    return o


def displace(conn: sqlite3.Connection, settings: dict[str, Any], blocks: list[dict[str, Any]], actor: str, now: dt.datetime, note: str = "") -> list[str]:
    """Marks each blocking occurrence `displaced`. A single entry changes its state (the room half when the blocked time is a held room); one
    date of a series gets an override row, and gives up the same half: the room that was named, or the date itself. Returns the distinct affected event ids (the series id for a series)."""
    stamp = model.iso(now)
    touched: dict[str, None] = {}
    for b in blocks:
        ev = conn.execute("SELECT * FROM cal_events WHERE id = ?", (b["event_id"],)).fetchone()
        if ev is None:
            continue
        if b.get("held"):  # CAL-GRID-EDIT-2343: the approved slot a change request kept is given up; the request itself stays pending
            _touch(conn, ev["id"], actor, stamp, held_json=None)
            _log(conn, ev["id"], "displace", actor, f"{note}:held"[:300], None, stamp)
            touched[ev["id"]] = None
            continue
        holder, home = b["calendar_id"], ev["calendar_id"]
        base = ev["override_of"] or ev["id"]
        room_half = holder != home
        if ev["rrule"] or ev["override_of"]:  # one date of a series: its own row, and only the half that was named
            o = ev["id"] if ev["override_of"] else _date_row(conn, ev, b["local_start"], ev["state"], actor, stamp)
            # the row says which half was given up; what was not named follows the series, as with a single booking
            conn.execute("INSERT OR REPLACE INTO cal_event_rooms(event_id, room_calendar_id, state) VALUES (?,?,'displaced')", (o, holder))
            _touch(conn, o, actor, stamp, **({} if room_half else {"state": "displaced"}))
            _log(conn, o, "displace", actor, note, holder if room_half else None, stamp)
            touched[base] = None
            touched[o] = None
            continue
        if room_half:
            conn.execute("UPDATE cal_event_rooms SET state = 'displaced' WHERE event_id = ? AND room_calendar_id = ?", (base, holder))
            _touch(conn, ev["id"], actor, stamp)
        else:
            _touch(conn, ev["id"], actor, stamp, state="displaced")
        _log(conn, ev["id"], "displace", actor, note, holder if room_half else None, stamp)
        touched[base] = None
    return list(touched)


def _alternatives(conn: sqlite3.Connection, settings: dict[str, Any], rooms: list[sqlite3.Row], start: dt.datetime, end: dt.datetime) -> list[dict[str, str]]:
    minutes = max(int((end - start).total_seconds() // 60), 5)
    return occ.free_slots(conn, rooms[0], settings, start, minutes) if rooms else []


# ---------------------------------------------------------------- requests and decisions

KIND_PRIORITY = {"maintenance": 0, "team": 1, "department": 1}  # contested_order = by_kind: maintenance, then teams, then everyone else


def _rank_queue(out: list[dict[str, Any]], order: str) -> None:
    """CALENDARS-UI-2310 (owner answer 11 as a setting): each request's place among the pending requests of the same calendar whose windows
    overlap it. first_come (default) and by_kind also name the request the manager is offered first (`suggested`); manual names none."""
    def key(r: dict[str, Any]) -> tuple[Any, ...]:
        pri = KIND_PRIORITY.get(r["kind"], KIND_PRIORITY.get(r.get("_behalf") or "", 2)) if order == "by_kind" else 0
        return (pri, r["requested_at"], r["_seq"])  # the insertion order breaks a tie of the same second

    for r in out:
        holder = r["room_calendar_id"] or r["calendar"]["id"]
        rivals = [o for o in out if (o["room_calendar_id"] or o["calendar"]["id"]) == holder and o["start"] < r["end"] and o["end"] > r["start"]]
        r["queue_position"] = 1 + sum(1 for o in rivals if key(o) < key(r))
        r["suggested"] = order != "manual" and r["queue_position"] == 1 and len(rivals) > 1
    for r in out:
        r.pop("_behalf", None)
        r.pop("_seq", None)


def requests(ctx: Ctx, *, calendars: list[str] | None = None, state: str = "pending", order: str = "first_come") -> list[dict[str, Any]]:
    conn = ctx.conn
    out = []
    for cal in conn.execute("SELECT * FROM cal_calendars WHERE archived_at IS NULL ORDER BY name_key").fetchall():
        if calendars and cal["id"] not in calendars or not ctx.can_see(cal) or ctx.role_in(cal) != "manage":
            continue
        rows = conn.execute(
            """SELECT e.*, e.rowid AS seq, NULL AS room_id FROM cal_events e WHERE e.calendar_id = ? AND e.state = ? AND e.override_of IS NULL AND e.kind <> 'maintenance'
                 AND e.id NOT IN (SELECT event_id FROM cal_event_rooms WHERE room_calendar_id = ?)
               UNION ALL
               SELECT e.*, e.rowid AS seq, r.room_calendar_id AS room_id FROM cal_event_rooms r JOIN cal_events e ON e.id = r.event_id WHERE r.room_calendar_id = ? AND r.state = ? AND e.override_of IS NULL
               ORDER BY starts_at""", (cal["id"], state, cal["id"], cal["id"], state)).fetchall()
        for e in rows:
            comp = conn.execute(
                """SELECT COUNT(DISTINCT o2.event_id) FROM cal_occurrences o1 JOIN cal_occurrences o2
                     ON o2.holder_calendar_id = o1.holder_calendar_id AND o2.state = 'pending' AND o2.occ_start < o1.occ_end AND o2.occ_end > o1.occ_start
                   WHERE o1.event_id = ? AND o1.holder_calendar_id = ?""", (e["id"], cal["id"])).fetchone()[0]
            held_n = conn.execute(
                """SELECT COUNT(DISTINCT o2.event_id) FROM cal_occurrences o1 JOIN cal_occurrences o2
                     ON o2.holder_calendar_id = o1.holder_calendar_id AND o2.state = 'confirmed' AND o2.occ_start < o1.occ_end AND o2.occ_end > o1.occ_start
                   WHERE o1.event_id = ? AND o1.holder_calendar_id = ? AND o2.event_id <> o1.event_id AND o2.event_id <> o1.event_id || '#held'""", (e["id"], cal["id"])).fetchone()[0]
            held = occ.held_of(e)
            out.append({"event_id": e["id"], "room_calendar_id": e["room_id"], "calendar": {"id": cal["id"], "name": cal["name"], "color": cal["color"]}, "title": e["title"],
                        "kind": e["kind"], "start": e["starts_at"], "end": e["ends_at"], "recurring": bool(e["rrule"]), "organizer": user_label(conn, e["organizer_user_id"]),
                        "on_behalf_label": e["on_behalf_label"], "headcount": e["headcount"], "contested": bool(e["contested"]), "competing_count": comp,
                        "conflicts_now": held_n, "requested_at": e["created_at"], "revision": e["revision"], "_behalf": e["on_behalf_kind"], "_seq": e["seq"],
                        # CAL-GRID-EDIT-2343: a change of an approved booking - the slot it keeps until the decision (reject puts it back there)
                        "change_of": {"calendar_id": held["calendar_id"], "start": held["starts_at"], "end": held["ends_at"]} if held and not e["room_id"] else None})
    _rank_queue(out, order)
    return out


def _half_state(conn: sqlite3.Connection, ev: sqlite3.Row, holder_id: str) -> str | None:
    if holder_id == ev["calendar_id"]:
        return ev["state"]
    r = conn.execute("SELECT state FROM cal_event_rooms WHERE event_id = ? AND room_calendar_id = ?", (ev["id"], holder_id)).fetchone()
    return r["state"] if r else None


def _set_half(conn: sqlite3.Connection, ev: sqlite3.Row, holder_id: str, state: str, actor: str, stamp: str, note: str = "") -> None:
    if holder_id == ev["calendar_id"]:
        _touch(conn, ev["id"], actor, stamp, state=state, contested=0)
        occ.follow_series(conn, ev["id"], state)
    else:
        conn.execute("UPDATE cal_event_rooms SET state = ?, contested = 0, decided_by = ?, decided_at = ?, decision_note = ? WHERE event_id = ? AND room_calendar_id = ?",
                     (state, actor, stamp, note[:300], ev["id"], holder_id))
        _touch(conn, ev["id"], actor, stamp)
        if ev["kind"] == "maintenance":  # a maintenance window has no approval of its own: its state follows its rooms
            states = {r[0] for r in conn.execute("SELECT state FROM cal_event_rooms WHERE event_id = ?", (ev["id"],)).fetchall()}
            agg = "pending" if "pending" in states else ("confirmed" if "confirmed" in states else "rejected")
            conn.execute("UPDATE cal_events SET state = ?, contested = ? WHERE id = ?", (agg, int(agg == "pending"), ev["id"]))


def _load(ctx: Ctx, eid: str, rid: Any) -> tuple[sqlite3.Row, sqlite3.Row]:
    """The entry and the calendar whose half is being decided. A room's manager reaches a team's entry through the room row even when he
    cannot see the team's calendar; an unknown id, or a room that does not hold the entry, is the uniform 404."""
    ev = ctx.conn.execute("SELECT * FROM cal_events WHERE id = ?", (eid,)).fetchone()
    if ev is None:
        raise ApiError(404, "not_found", "האירוע לא נמצא.")
    if rid and rid != ev["calendar_id"]:
        holder = get_visible(ctx, rid)
        if ctx.conn.execute("SELECT 1 FROM cal_event_rooms WHERE event_id = ? AND room_calendar_id = ?", (eid, rid)).fetchone() is None:
            raise ApiError(404, "not_found", "הבקשה לא נמצאה.")
        return ev, holder
    return ev, get_visible(ctx, ev["calendar_id"])


def _out(ctx: Ctx, eid: str, holder: sqlite3.Row) -> dict[str, Any]:
    ev = ctx.conn.execute("SELECT * FROM cal_events WHERE id = ?", (eid,)).fetchone()
    return events.serialize(ctx, ev, holder, ctx.role_in(holder))


def calendar_manager(ctx: Ctx, cal: sqlite3.Row) -> bool:
    """The calendar's OWN manager: its owner, or a member holding `manage` in it (owner answer 12: displacing needs the calendar manager's
    approval - a system or site manager reaches `manage` through his role, which is not enough while `displace_approver` is calendar_manager)."""
    if cal["owner_user_id"] == ctx.principal.user_id:
        return True
    for m in ctx.conn.execute("SELECT subject_kind, subject_id FROM cal_members WHERE calendar_id = ? AND cal_role = 'manage'", (cal["id"],)).fetchall():
        k, sid = m["subject_kind"], m["subject_id"]
        if (k == "user" and sid == ctx.principal.user_id) or (k == "role" and sid in ctx.roles) or (k == "department" and sid in ctx.departments) or k == "everyone":
            return True
    return False


def _spans(conn: sqlite3.Connection, holder: sqlite3.Row, ev_like: Any, occs: list[Any], settings: dict[str, Any], now: dt.datetime) -> list[tuple[dt.datetime, dt.datetime]]:
    """The dates to compare on one calendar, those of a series past the cache window included - the same check as when a booking is asked for (D-04)."""
    return [(o.start_utc, o.end_utc) for o in occs] + occ.spans_past_window(conn, holder, ev_like, settings, now)


def _too_long(calendar_id: str) -> ApiError:  # CU-04: refused, never "no conflict"
    return _422("series_check_failed", "לא ניתן להשלים את בדיקת ההתנגשויות של הסדרה (היא ארוכה מדי). קצרו את הסדרה או הגבילו אותה.", calendar_id=calendar_id)


def decide(ctx: Ctx, settings: dict[str, Any], eid: str, body: dict[str, Any], now: dt.datetime) -> dict[str, Any]:
    conn, p = ctx.conn, ctx.principal
    ev, holder = _load(ctx, eid, body.get("room_calendar_id"))
    if ctx.role_in(holder) != "manage":
        raise Denied("calendar.role", holder["id"], "manage")
    events._check_rev(ev, body)
    decision = body.get("decision")
    model._choice(decision, "decision", ("approve", "reject"))
    note = model._text(body.get("note") or "", "note", 0, 300)
    cur = _half_state(conn, ev, holder["id"])
    if cur is None:
        raise ApiError(404, "not_found", "הבקשה לא נמצאה.")
    if cur != "pending":
        raise ApiError(409, "bad_state", "הבקשה כבר הוכרעה.", details={"state": cur})
    stamp = model.iso(now)
    change = occ.held_of(ev) if holder["id"] == ev["calendar_id"] else None
    if decision == "reject" and change:  # CAL-GRID-EDIT-2343: a rejected change - the booking stays on its approved slot
        events._restore_held(conn, ev, change, p.user_id, stamp)
        _log(conn, eid, "reject", p.user_id, note or "change", None, stamp)
        notices.withdraw_for(conn, eid, now)
        occ.rebuild(conn, eid, settings, now)
        return {"event": _out(ctx, eid, holder), "state": "confirmed", "change_rejected": True}
    if decision == "reject":
        _set_half(conn, ev, holder["id"], "rejected", p.user_id, stamp, note)
        _log(conn, eid, "reject", p.user_id, note, None if holder["id"] == ev["calendar_id"] else holder["id"], stamp)
        guests.reset_erase_after(conn, eid, settings, now)
        occ.rebuild(conn, eid, settings, now)
        return {"event": _out(ctx, eid, holder), "state": "rejected"}
    excepts = body.get("except_occurrences") or []
    if excepts and (not ev["rrule"] or not isinstance(excepts, list) or any(not isinstance(x, str) for x in excepts)):
        raise model.Invalid("except_occurrences: local starts of a series", "except_occurrences")
    # nothing is written before every refusal (ApiError commits the transaction): the exdates are stored after the conflict check
    dates = occ.waiting_dates(conn, ev, holder["id"]) if ev["rrule"] else []
    left_out = [d for d in dates if d["override_start"] in excepts]
    asked = {**dict(ev), "exdates_json": json.dumps(sorted(set(json.loads(ev["exdates_json"] or "[]")) | set(excepts)))}
    try:
        spans = _spans(conn, holder, asked, occ.event_occurrences(conn, asked, settings, now), settings, now)  # type: ignore[arg-type]
        spans += occ.date_spans([d for d in dates if d not in left_out])
        blocks = occ.blockers(conn, holder, spans, settings, exclude=occ.family(conn, eid), states=("confirmed",), now=now, strict=True)
    except occ.CheckIncomplete as exc:
        raise _too_long(holder["id"]) from exc
    held = _mark_buffer(events.name_conflicts(ctx, blocks), spans)
    named = _named(body)
    displaced: list[str] = []
    if named and not held:
        raise ApiError(409, "displace_changed", CHANGED, details={"conflicts": []})
    if held:
        if named is None and (settings["allow_displace"] or body.get("displace_existing") is not True):  # `displace_existing` alone names nothing
            raise ApiError(409, "slot_held", "החלון כבר תפוס על ידי אירוע שאושר קודם.", details={"conflicts": held})
        if not settings["allow_displace"]:  # owner answer 12 as a setting: "do not displace a confirmed entry, only reject the requests"
            raise ApiError(409, "displace_disabled", "בהתקנה הזאת אי אפשר לדחוק הזמנה שאושרה. אפשר לדחות את הבקשה.", details={"conflicts": held})
        if settings["displace_approver"] == "calendar_manager" and not calendar_manager(ctx, holder):
            raise Denied("calendar.role", holder["id"], "calendar_manager")
        if named != _found(held):
            raise ApiError(409, "displace_changed", CHANGED, details={"conflicts": held})
        displaced = displace(conn, settings, _with_local(conn, held), p.user_id, now, "displaced_by_decision")
        for d_id in displaced:
            occ.rebuild(conn, d_id, settings, now)
    if excepts:
        _touch(conn, eid, p.user_id, stamp, exdates_json=json.dumps(sorted(set(json.loads(ev["exdates_json"] or "[]")) | set(excepts))))
        ev = conn.execute("SELECT * FROM cal_events WHERE id = ?", (eid,)).fetchone()
        for d in left_out:  # a date with a row of its own is left out by the same row: it does not take this calendar
            conn.execute("INSERT OR REPLACE INTO cal_event_rooms(event_id, room_calendar_id, state) VALUES (?,?,'displaced')", (d["id"], holder["id"]))
            _touch(conn, d["id"], p.user_id, stamp, **({"state": "displaced"} if holder["id"] == ev["calendar_id"] else {}))
    _set_half(conn, ev, holder["id"], "confirmed", p.user_id, stamp, note)
    if change:  # an approved change releases the slot the booking kept
        conn.execute("UPDATE cal_events SET held_json = NULL WHERE id = ?", (eid,))
    _log(conn, eid, "approve", p.user_id, note, None if holder["id"] == ev["calendar_id"] else holder["id"], stamp)
    if excepts:
        _log(conn, eid, "approve", p.user_id, f"except:{len(excepts)}", None, stamp)
    occ.rebuild(conn, eid, settings, now)
    return {"event": _out(ctx, eid, holder), "state": "confirmed", "displaced": displaced}


def _with_local(conn: sqlite3.Connection, held: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """`blockers` rows carry start/end; `displace` needs the local start of the exact occurrence. A date of an open series past the cache edge
    has no cached row: its local start is the start on the clock of the series."""
    out = []
    for b in held:
        r = conn.execute("SELECT local_start FROM cal_occurrences WHERE event_id = ? AND holder_calendar_id = ? AND occ_start = ?", (b["event_id"], b["calendar_id"], b["start"])).fetchone()
        if r is None:
            tz = conn.execute("SELECT tz FROM cal_events WHERE id = ?", (b["event_id"],)).fetchone()
            local = model.parse_utc(b["start"], "start").astimezone(ZoneInfo(tz["tz"])).strftime(LOCAL_FMT) if tz else ""
        else:
            local = r["local_start"]
        out.append({**b, "local_start": local})
    return out


def reopen(ctx: Ctx, settings: dict[str, Any], eid: str, body: dict[str, Any], now: dt.datetime) -> dict[str, Any]:
    conn, p = ctx.conn, ctx.principal
    ev, holder = _load(ctx, eid, body.get("room_calendar_id"))
    if ctx.role_in(holder) != "manage":
        raise Denied("calendar.role", holder["id"], "manage")
    events._check_rev(ev, body)
    cur = _half_state(conn, ev, holder["id"])
    if cur not in ("rejected", "expired", "withdrawn"):
        raise ApiError(409, "bad_state", "אפשר לפתוח מחדש רק בקשה שנדחתה, פגה או נמשכה.", details={"state": cur})
    days = settings["reopen_days"]
    if model.parse_utc(ev["updated_at"], "u") < now - dt.timedelta(days=days):
        raise ApiError(409, "reopen_window_closed", tpl("עברו יותר מ-{days} ימים.", days=days))
    if holder["id"] == ev["calendar_id"]:  # a date that was confirmed by itself returns confirmed: refused, before anything is written, when its hour is taken
        try:
            spans = occ.date_spans(occ.confirmed_dates(conn, ev, now))
            met = events.name_conflicts(ctx, occ.blockers(conn, holder, spans, settings, exclude=occ.family(conn, eid), states=("confirmed",), now=now, strict=True))
        except occ.CheckIncomplete as exc:
            raise _too_long(holder["id"]) from exc
        if met:
            raise ApiError(409, "conflict", "המועד נתפס בינתיים.", details={"conflicts": met})
    stamp = model.iso(now)
    _set_half(conn, ev, holder["id"], "pending", p.user_id, stamp)
    _log(conn, eid, "reopen", p.user_id, "", None if holder["id"] == ev["calendar_id"] else holder["id"], stamp)
    if holder["id"] == ev["calendar_id"] or ev["kind"] == "maintenance" and ev["state"] in occ.TERMINAL:  # one of its rooms opens it again: the others come back too
        _rooms_again(conn, settings, ev, p.user_id, stamp, now)
    occ.rebuild(conn, eid, settings, now)
    return {"event": _out(ctx, eid, holder)}


def _rooms_again(conn: sqlite3.Connection, settings: dict[str, Any], ev: sqlite3.Row, actor: str, stamp: str, now: dt.datetime) -> None:
    """A booking that is reopened holds its approved rooms again. One that was booked meanwhile, on any date, waits for a decision like a new request."""
    for room in conn.execute("SELECT c.* FROM cal_event_rooms r JOIN cal_calendars c ON c.id = r.room_calendar_id WHERE r.event_id = ? AND r.state = 'confirmed'", (ev["id"],)).fetchall():
        try:
            spans = _spans(conn, room, dict(ev), occ.event_occurrences(conn, ev, settings, now), settings, now) + occ.date_spans(occ.waiting_dates(conn, ev, room["id"]))
            taken = bool(occ.blockers(conn, room, spans, settings, exclude=occ.family(conn, ev["id"]), states=("confirmed",), now=now, strict=True))
        except occ.CheckIncomplete:  # CU-04: too long to compare is not "free"
            taken = True
        if taken:
            conn.execute("UPDATE cal_event_rooms SET state = 'pending', contested = 1, decided_by = NULL, decided_at = NULL WHERE event_id = ? AND room_calendar_id = ?", (ev["id"], room["id"]))
            _log(conn, ev["id"], "request", actor, "contested", room["id"], stamp)


# ---------------------------------------------------------------- maintenance windows

def _maint_input(ctx: Ctx, settings: dict[str, Any], body: dict[str, Any], now: dt.datetime) -> dict[str, Any]:
    cal = get_visible(ctx, body.get("calendar_id"))
    if cal["type"] != "maintenance":
        raise model.Invalid("calendar_id: a maintenance calendar", "calendar_id")
    rids = body.get("rooms")
    if not isinstance(rids, list) or not rids or len(rids) > 10 or len(set(rids)) != len(rids):
        raise model.Invalid("rooms: 1-10 distinct room calendars", "rooms")
    rooms = [get_visible(ctx, r) for r in rids]
    if any(r["type"] != "room" for r in rooms):
        raise model.Invalid("rooms: room calendars only", "rooms")
    s, e, ls, le = events._times(body, cal["tz"], bool(body.get("all_day", False)))
    rr = body.get("rrule")
    if rr is not None:
        try:
            parse_rule(rr)
        except (RuleError, AttributeError):
            raise _422("rrule_unsupported", "חוק החזרתיות אינו נתמך.") from None
    ev_like = {"id": "", "local_start": ls.strftime(LOCAL_FMT), "local_end": le.strftime(LOCAL_FMT), "tz": cal["tz"], "rrule": rr, "exdates_json": "[]", "holiday_skip": 0}
    try:
        occs = occ.event_occurrences(conn=ctx.conn, ev=ev_like, settings=settings, now=now)  # type: ignore[arg-type]
    except RuleError as exc:
        raise _422(exc.code, "הסדרה ארוכה מדי.") from None
    if not occs:
        raise _422("no_occurrences", "החוק לא יוצר אף מועד בחלון הקרוב.")
    modes = [r["overlap_override"] or settings["maintenance_overlap"] for r in rooms]
    mode = min(modes, key=STRICTNESS.index)
    overlaps: list[dict[str, Any]] = []
    for r in rooms:
        try:
            overlaps += occ.blockers(ctx.conn, r, _spans(ctx.conn, r, ev_like, occs, settings, now), settings, states=("confirmed",), now=now, strict=True)
        except occ.CheckIncomplete as exc:
            raise _too_long(r["id"]) from exc
    return {"cal": cal, "ev_like": ev_like, "rooms": rooms, "start": s, "end": e, "ls": ls, "le": le, "rrule": rr, "occs": occs, "mode": mode, "overlaps": overlaps}


def _overlap_view(ctx: Ctx, overlaps: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for o in overlaps:
        ev = ctx.conn.execute("SELECT title, organizer_user_id, calendar_id FROM cal_events WHERE id = ?", (o["event_id"],)).fetchone()
        home = ctx.conn.execute("SELECT * FROM cal_calendars WHERE id = ?", (ev["calendar_id"],)).fetchone() if ev else None
        visible = bool(home and ctx.can_see(home) and ctx.role_in(home) is not None)
        out.append({"event_id": o["event_id"], "calendar_id": o["calendar_id"], "start": o["start"], "end": o["end"], "state": o["state"],
                    "title": ev["title"] if ev and visible else None, "organizer": user_label(ctx.conn, ev["organizer_user_id"]) if ev and visible else None})
    return out


def maintenance_preview(ctx: Ctx, settings: dict[str, Any], body: dict[str, Any], now: dt.datetime) -> dict[str, Any]:
    m = _maint_input(ctx, settings, body, now)
    return {"overlaps": _overlap_view(ctx, m["overlaps"]), "mode": m["mode"], "alternatives": _alternatives(ctx.conn, settings, m["rooms"], m["start"], m["end"]) if m["overlaps"] else []}


def maintenance_place(ctx: Ctx, settings: dict[str, Any], body: dict[str, Any], now: dt.datetime) -> dict[str, Any]:
    conn, p = ctx.conn, ctx.principal
    m = _maint_input(ctx, settings, body, now)
    cal, rooms, mode, overlaps = m["cal"], m["rooms"], m["mode"], m["overlaps"]
    decision = body.get("overlap_decision")
    if decision is not None:
        model._choice(decision, "overlap_decision", ("override_notify", "block"))
    if overlaps:
        if mode == "ask":
            if decision is None:
                raise _422("overlap_decision_required", "יש חפיפה עם הזמנות קיימות. יש להחליט.", overlaps=_overlap_view(ctx, overlaps))
            mode = decision
        if mode == "block":
            raise ApiError(409, "maintenance_overlap", "אי אפשר להציב תחזוקה מעל הזמנה קיימת.",
                           details={"overlaps": _overlap_view(ctx, overlaps), "alternatives": _alternatives(conn, settings, rooms, m["start"], m["end"])})
    named = _named(body)
    if (mode == "override_notify" and overlaps or named) and (named or set()) != _found(overlaps):
        raise ApiError(409, "displace_changed", CHANGED, details={"overlaps": _overlap_view(ctx, overlaps)})
    try:
        own = occ.blockers(conn, cal, _spans(conn, cal, m["ev_like"], m["occs"], settings, now), settings, now=now, strict=True)
    except occ.CheckIncomplete as exc:
        raise _too_long(cal["id"]) from exc
    if own:
        raise ApiError(409, "conflict", "כבר יש חלון תחזוקה באותו זמן ביומן הזה.", details={"conflicts": events.name_conflicts(ctx, own)})
    title = model._text(body.get("title"), "title", 1, 120)
    notes = model._text(body.get("notes") or "", "notes", 0, 2000)
    dev = body.get("expected_deviation")
    if dev is not None and (not isinstance(dev, dict) or set(dev) - {"devices", "areas", "note"}):
        raise model.Invalid("expected_deviation: {devices, areas, note}", "expected_deviation")
    wait = bool(overlaps) and mode == "first_holds"  # C3: the first confirmed entry holds the window; the manager decides
    state = "pending" if wait else "confirmed"
    eid, stamp = new_id("evt"), model.iso(now)
    sup = series_end(parse_rule(m["rrule"]), m["ls"], m["le"], cal["tz"], settings["series_horizon_days"]) if m["rrule"] else _local_instant(m["le"].date(), m["le"].time(), ZoneInfo(cal["tz"]))
    _insert_event(conn, {
        "id": eid, "calendar_id": cal["id"], "kind": "maintenance", "title": title, "notes": notes, "starts_at": model.iso(m["start"]), "ends_at": model.iso(m["end"]),
        "all_day": int(bool(body.get("all_day", False))), "tz": cal["tz"], "local_start": m["ls"].strftime(LOCAL_FMT), "local_end": m["le"].strftime(LOCAL_FMT), "rrule": m["rrule"],
        "series_until": model.iso(sup) if sup else None, "state": state, "contested": int(wait), "organizer_user_id": p.user_id, "on_behalf_kind": "self",
        "maint_overlap_mode": mode if overlaps else None, "expected_deviation_json": json.dumps(dev) if dev else None, "source": "arx",
        "created_by": p.user_id, "created_at": stamp, "updated_by": p.user_id, "updated_at": stamp})
    for r in rooms:
        conn.execute("INSERT INTO cal_event_rooms(event_id, room_calendar_id, state, contested) VALUES (?,?,?,?)", (eid, r["id"], state, int(wait)))
    if wait:
        _log(conn, eid, "request", p.user_id, "contested", None, stamp)
    displaced: list[str] = []
    if overlaps and mode == "override_notify":
        displaced = displace(conn, settings, _with_local(conn, overlaps), p.user_id, now, "displaced_by_maintenance")
        for d_id in displaced:
            occ.rebuild(conn, d_id, settings, now)
    occ.rebuild(conn, eid, settings, now)
    return {"event": events.get(ctx, eid), "displaced": displaced}


# ---------------------------------------------------------------- time-driven transitions

def expire_and_finish(conn: sqlite3.Connection, settings: dict[str, Any], now: dt.datetime) -> dict[str, int]:
    """`pending` requests whose decision time passed become `expired` (approval_timeout_h before the next start; NULL = at the start);
    `confirmed` entries whose last occurrence ended become `done`. Returns counts."""
    stamp = model.iso(now)
    expired = done = 0
    for r in conn.execute("""SELECT e.id, e.state AS ev_state, c.id AS cid, c.approval_timeout_h AS tmo, 'home' AS half FROM cal_events e JOIN cal_calendars c ON c.id = e.calendar_id
                              WHERE e.state = 'pending' AND e.override_of IS NULL
                             UNION ALL
                             SELECT e.id, r.state, c.id, c.approval_timeout_h, 'room' FROM cal_event_rooms r JOIN cal_events e ON e.id = r.event_id
                              JOIN cal_calendars c ON c.id = r.room_calendar_id WHERE r.state = 'pending'""").fetchall():
        nxt = conn.execute("SELECT MIN(occ_start) FROM cal_occurrences WHERE event_id = ? AND holder_calendar_id = ? AND occ_end > ?", (r["id"], r["cid"], stamp)).fetchone()[0]
        due = (nxt is None) or model.parse_utc(nxt, "n") - dt.timedelta(hours=r["tmo"] or 0) <= now
        if not due:
            continue
        ev = conn.execute("SELECT * FROM cal_events WHERE id = ?", (r["id"],)).fetchone()
        change = occ.held_of(ev) if r["half"] == "home" else None
        if change:  # CAL-GRID-EDIT-2343: an undecided change expires back onto the approved slot it kept
            events._restore_held(conn, ev, change, "system", stamp)
        elif r["half"] == "home":
            _touch(conn, ev["id"], "system", stamp, state="expired")
            occ.follow_series(conn, ev["id"], "expired")
        else:
            conn.execute("UPDATE cal_event_rooms SET state = 'expired', decided_at = ? WHERE event_id = ? AND room_calendar_id = ?", (stamp, ev["id"], r["cid"]))
        _log(conn, ev["id"], "expire", None, "", None if r["half"] == "home" else r["cid"], stamp)
        guests.reset_erase_after(conn, ev["id"], settings, now)
        occ.rebuild(conn, ev["id"], settings, now)
        expired += 1
    for (eid,) in conn.execute("SELECT id FROM cal_events WHERE state = 'confirmed' AND override_of IS NULL AND COALESCE(series_until, ends_at) <= ? AND (rrule IS NULL OR series_until IS NOT NULL)", (stamp,)).fetchall():
        conn.execute("UPDATE cal_events SET state = 'done', updated_at = ?, revision = revision + 1 WHERE id = ?", (stamp, eid))
        conn.execute("UPDATE cal_event_rooms SET state = 'done' WHERE event_id = ? AND state = 'confirmed'", (eid,))
        conn.execute("UPDATE cal_occurrences SET state = 'done' WHERE event_id = ? AND state = 'confirmed'", (eid,))
        done += 1
    return {"expired": expired, "done": done}
