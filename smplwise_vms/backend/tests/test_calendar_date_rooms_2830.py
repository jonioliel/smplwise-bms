"""CALENDAR-DISPLACE-GUARD-2830, third part: every other reader and writer of the room rows meets the row of ONE DATE of a series.

A date that gave up a named room has a room row of its own. The request lists and their counts, the time-driven steps, the edits and the cancel
of the series, the invitation text, archiving a calendar and the outside sync must neither count the date twice, nor give the room back to
it, nor leave it holding a slot after its series is gone. Rebuilding the cache and serializing an entry: test_calendar_displace_scope_2830.py."""
from __future__ import annotations

import datetime as dt

import pytest
from smplwise.rbac import Principal
from smplwise.services.calendar import attendee_notices, decisions, jobs
from smplwise.services.calendar.access import Ctx
from test_calendar_displace_guard_2830 import ask, ev_of, named, refused
from test_calendar_displace_scope_2830 import WEEKLY, on, overrides, two_rooms
from test_calendar_engine_2300 import members, user
from test_calendar_sync_2300 import API, T, UTC, _app, bind_cal, book, cc, connect, db, enable, ev_row, fake, ok, room, sync  # noqa: F401 - fixtures
from test_calendar_sync_fix_2570 import scripted  # noqa: F401 - fixture

FIRST = "2026-11-03T12:00"
THIRD = T(3, 10)


def give_up(cc, r, day=3):  # noqa: F811
    """A single booking on room `r` is approved over the date of the held series, which gives that room up."""
    late = ev_of(book(cc, r, T(day, 10, 30), T(day, 11, 30), title="late"))
    ok(ask(cc, late, displace=named(refused(ask(cc, late), "slot_held"))))
    return late


def home_cal(cc, **kw):  # noqa: F811
    """A team calendar that holds one booking at a time: a series of it can hold rooms too, and can be displaced itself."""
    return ok(cc.post(f"{API}/calendar/calendars", json={"name": "home", "type": "team", "color": "slate", "conflict_policy": "exclusive", "buffer_after_min": 0, **kw}), 201)["calendar"]


def one_date(cc, day=3, **kw):  # noqa: F811
    """(room given up, room still held, home calendar, series, the row of the date)."""
    enable(cc, **kw)
    a, b, team, held = two_rooms(cc, rrule=WEEKLY)
    give_up(cc, a, day)
    with db(cc).connection() as c:
        (oid,) = c.execute("SELECT id FROM cal_events WHERE override_of = ?", (held["id"],)).fetchone()
    return a, b, team, held, oid



def act(cc, eid, what, **body):  # noqa: F811
    return cc.post(f"{API}/calendar/events/{eid}/{what}", json={"revision": ev_row(cc, eid)["revision"], **body})


def act_on(cc, eid, what, **body):  # noqa: F811
    return cc.post(f"{API}/calendar/requests/{eid}/{what}", json={"revision": ev_row(cc, eid)["revision"], **body})


def held_by(cc, *ids):  # noqa: F811
    """[(calendar, start)] the entries hold as confirmed or pending, one row for each cached row."""
    with db(cc).connection() as c:
        q = f"SELECT holder_calendar_id, occ_start FROM cal_occurrences WHERE state IN ('pending','confirmed') AND event_id IN ({','.join('?' * len(ids))})"
        return sorted(tuple(r) for r in c.execute(q, ids))


def dates(cc, eid):  # noqa: F811
    with db(cc).connection() as c:
        return [tuple(r) for r in c.execute("SELECT id, state FROM cal_events WHERE override_of = ? ORDER BY override_start", (eid,))]


def rooms_of(cc, eid):  # noqa: F811
    with db(cc).connection() as c:
        return dict(tuple(r) for r in c.execute("SELECT room_calendar_id, state FROM cal_event_rooms WHERE event_id = ?", (eid,)))


def listed(cc, state):  # noqa: F811
    """The request list of the installation's administrator. The API opens the lists of four states; the same reader is asked directly for the others."""
    if state in ("pending", "rejected", "expired", "withdrawn"):
        rows = ok(cc.get(f"{API}/calendar/requests", params={"state": state}))["requests"]
    else:
        me = ok(cc.get(f"{API}/me"))["user"]["id"]
        with db(cc).connection() as c:
            rows = decisions.requests(Ctx(c, Principal(user_id=me, username=me, display_name=me, source="dev")), state=state)
    return [(r["event_id"], r["room_calendar_id"]) for r in rows]


# ---------------------------------------------------------------- the request lists and their counts (decisions.requests, calendars.serialize)

def test_the_request_lists_hold_whole_bookings_and_not_a_date(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    before = [(held["id"], None), (held["id"], a["id"]), (held["id"], b["id"])]
    assert sorted((e, r or "") for e, r in listed(cc, "confirmed") if e in (held["id"], oid)) == sorted((e, r or "") for e, r in before)
    assert [x for x in listed(cc, "displaced") if x[0] in (held["id"], oid)] == []
    assert listed(cc, "pending") == []


def test_a_date_whose_home_half_was_named_adds_no_request_for_the_rooms_it_keeps(cc):  # noqa: F811
    enable(cc)
    home, b = home_cal(cc), room(cc, "room b", color="rose")
    held = ev_of(book(cc, home, T(3, 10), T(3, 11), title="held", rooms=[b["id"]], rrule=WEEKLY))
    give_up(cc, home)
    assert (on(cc, home)[THIRD], on(cc, b)[THIRD]) == ("displaced", "confirmed")
    assert sorted(x[1] or "" for x in listed(cc, "confirmed") if x[1] == b["id"]) == [b["id"]]
    assert [x for x in listed(cc, "displaced") if x[1] == b["id"]] == [] and overrides(cc, held["id"]) == [(FIRST, "displaced")]


def test_the_waiting_count_of_a_calendar_does_not_grow_by_a_date(cc):  # noqa: F811
    ann, a, b, home, held = asked_by_ann(cc, b_mode="always")
    assert (held["state"], rooms_of(cc, held["id"])) == ("pending", {a["id"]: "confirmed", b["id"]: "pending"})

    def seen():
        return [ok(cc.get(f"{API}/calendar/calendars/{c['id']}"))["calendar"]["pending_count"] for c in (a, b, home)], sorted((e, r or "") for e, r in listed(cc, "pending"))

    before = seen()
    assert before[0] == [0, 1, 1]
    give_up(cc, a)
    assert len(overrides(cc, held["id"])) == 1 and seen() == before


def test_the_row_of_a_date_is_not_a_request_that_can_be_decided_or_reopened(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    was = (rooms_of(cc, oid), held_by(cc, held["id"], oid))
    for path, body in (("decide", {"decision": "approve"}), ("decide", {"decision": "reject"}), ("reopen", {})):
        r = cc.post(f"{API}/calendar/requests/{oid}/{path}", json={"revision": ev_row(cc, oid)["revision"], "room_calendar_id": a["id"], **body})
        assert r.status_code == 409 and r.json()["code"] == "bad_state", (path, r.text)
        r = cc.post(f"{API}/calendar/requests/{oid}/{path}", json={"revision": ev_row(cc, oid)["revision"], "room_calendar_id": b["id"], **body})
        assert r.status_code in (404, 409), (path, r.text)  # the room that follows the series has no row of the date
    assert (rooms_of(cc, oid), held_by(cc, held["id"], oid)) == was


# ---------------------------------------------------------------- the decision on a waiting series, and on a waiting room

def asked_by_ann(cc, b_mode="none"):  # noqa: F811
    """A series that waits for its own calendar and holds two rooms. (ann, a, b, home, series)."""
    ann = user(cc, "ann")
    enable(cc)
    a, b, home = room(cc, "room a"), room(cc, "room b", color="rose", approval_mode=b_mode), home_cal(cc, approval_mode="always")
    for c in (a, b, home):
        members(cc, c, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "book"}])
    return ann, a, b, home, ev_of(book(cc, home, T(3, 10), T(3, 11), ann, title="held", rooms=[a["id"], b["id"]], rrule=WEEKLY))


def waiting(cc):  # noqa: F811
    """The same after both rooms approved it and the first date gave room a up. (ann, a, b, home, series, date)."""
    ann, a, b, home, held = asked_by_ann(cc)
    assert (held["state"], rooms_of(cc, held["id"])) == ("pending", {a["id"]: "confirmed", b["id"]: "confirmed"})
    give_up(cc, a)
    ((oid, state),) = dates(cc, held["id"])
    assert state == "pending" and (on(cc, a)[THIRD], on(cc, b)[THIRD]) == ("displaced", "confirmed")
    return ann, a, b, home, held, oid


def free(cc, b, *ids):  # noqa: F811
    return held_by(cc, *ids) == [] and ev_of(book(cc, b, T(3, 10), T(3, 11), title="next"))["state"] == "confirmed"


def test_a_series_that_is_rejected_frees_the_other_room_of_the_date(cc):  # noqa: F811
    ann, a, b, home, held, oid = waiting(cc)
    ok(act_on(cc, held["id"], "decide", decision="reject"))
    assert free(cc, b, held["id"], oid)


def test_a_series_that_is_withdrawn_frees_the_other_room_of_the_date(cc):  # noqa: F811
    ann, a, b, home, held, oid = waiting(cc)
    ok(cc.post(f"{API}/calendar/events/{held['id']}/withdraw", json={"revision": ev_row(cc, held["id"])["revision"]}, headers=ann))
    assert free(cc, b, held["id"], oid)


def test_a_series_that_expires_frees_the_other_room_of_the_date(cc):  # noqa: F811
    ann, a, b, home, held, oid = waiting(cc)
    assert jobs.run(db(cc), dt.datetime(2026, 11, 18, tzinfo=UTC))["expired"] == 1
    assert ev_row(cc, held["id"])["state"] == "expired" and held_by(cc, held["id"], oid) == []


def test_a_rejected_series_that_is_reopened_and_approved_has_the_date_again(cc):  # noqa: F811
    ann, a, b, home, held, oid = waiting(cc)
    ok(act_on(cc, held["id"], "decide", decision="reject"))
    ok(act_on(cc, held["id"], "reopen"))
    ok(ask(cc, ev_row(cc, held["id"])))
    assert (on(cc, home)[THIRD], on(cc, a)[THIRD], on(cc, b)[THIRD]) == ("confirmed", "displaced", "confirmed")


@pytest.mark.parametrize("day", [3, 10])
def test_a_room_that_was_booked_meanwhile_waits_again_after_a_reopening(cc, day):  # noqa: F811
    """Day 3 has a row of its own, day 10 is a date of the series."""
    ann, a, b, home, held, oid = waiting(cc)
    ok(act_on(cc, held["id"], "decide", decision="reject"))
    other = ev_of(book(cc, b, T(day, 10), T(day, 11), title="other"))
    assert other["state"] == "confirmed"
    ok(act_on(cc, held["id"], "reopen"))
    assert rooms_of(cc, held["id"]) == {a["id"]: "confirmed", b["id"]: "pending"} and set(on(cc, b).values()) == {"pending"}
    assert (held["id"], b["id"]) in listed(cc, "pending")
    ok(ask(cc, ev_row(cc, held["id"])))
    shown = refused(ask(cc, ev_row(cc, held["id"]), room_calendar_id=b["id"]), "slot_held")
    assert named(shown) == [{"event_id": other["id"], "calendar_id": b["id"], "start": T(day, 10)}]


def test_a_single_booking_that_is_reopened_does_not_take_a_room_that_was_booked_meanwhile(cc):  # noqa: F811
    enable(cc)
    ann = user(cc, "ann")
    a, b, home = room(cc, "room a"), room(cc, "room b", color="rose"), home_cal(cc, approval_mode="always")
    for c in (a, b, home):
        members(cc, c, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "book"}])
    held = ev_of(book(cc, home, T(3, 10), T(3, 11), ann, title="held", rooms=[a["id"], b["id"]]))
    ok(act_on(cc, held["id"], "decide", decision="reject"))
    assert ev_of(book(cc, b, T(3, 10, 30), T(3, 11, 30), title="other"))["state"] == "confirmed"
    ok(act_on(cc, held["id"], "reopen"))
    assert rooms_of(cc, held["id"]) == {a["id"]: "confirmed", b["id"]: "pending"}  # the room that is free is held as before


@pytest.mark.parametrize("taken", [True, False])
def test_a_reopening_is_refused_when_the_hour_of_a_confirmed_date_was_booked_meanwhile(cc, taken):  # noqa: F811
    enable(cc)
    home, at = home_cal(cc), T(3, 14)
    ev_of(book(cc, home, T(3, 10), T(3, 11), title="first"))
    held = ev_of(book(cc, home, T(3, 10), T(3, 11), title="held", rrule=WEEKLY))
    moved = ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": held["revision"], "scope": "occurrence", "occurrence_start": FIRST, "start": at, "end": T(3, 15)}))["event"]
    assert (held["state"], moved["state"]) == ("pending", "confirmed")
    ok(act_on(cc, held["id"], "decide", decision="reject"))
    if taken:
        other = ev_of(book(cc, home, at, T(3, 15), title="other"))
        assert other["state"] == "confirmed"
    r = act_on(cc, held["id"], "reopen")
    if taken:
        assert r.status_code == 409 and r.json()["code"] == "conflict" and [c["event_id"] for c in r.json()["details"]["conflicts"]] == [other["id"]], r.text
        assert ev_row(cc, held["id"])["state"] == "rejected" and on(cc, home) == {}
    else:
        assert ok(r) and on(cc, home) == {at: "confirmed", T(10, 10): "pending", T(17, 10): "pending"}


def shortened(cc, busy):  # noqa: F811
    """A series 10-12 that waits for a booking 11-12 on day `busy`; its first date gave a room up; then the series is cut to 10-11."""
    enable(cc)
    a, home = room(cc, "room a"), home_cal(cc)
    other = ev_of(book(cc, home, T(busy, 11), T(busy, 12), title="other"))
    held = ev_of(book(cc, home, T(3, 10), T(3, 12), title="held", rooms=[a["id"]], rrule=WEEKLY))
    assert (held["state"], rooms_of(cc, held["id"])) == ("pending", {a["id"]: "confirmed"})
    give_up(cc, a)
    r = cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "series", "start": T(3, 10), "end": T(3, 11)})
    return home, other, held, ok(r)["event"]


def test_a_shorter_series_waits_while_one_of_its_dates_still_meets_a_booking(cc):  # noqa: F811
    home, other, held, new = shortened(cc, 3)
    assert (new["state"], new["contested"]) == ("pending", True) and on(cc, home)[THIRD] == "pending"
    shown = refused(ask(cc, ev_row(cc, held["id"])), "slot_held")
    assert named(shown) == [{"event_id": other["id"], "calendar_id": home["id"], "start": T(3, 11)}]


def test_a_shorter_series_that_meets_nothing_is_confirmed_with_its_date(cc):  # noqa: F811
    home, other, held, new = shortened(cc, 10)
    assert new["state"] == "confirmed" and set(on(cc, home).values()) == {"confirmed"}


def test_a_room_that_still_waits_when_the_home_half_is_given_up_follows_its_own_decision(cc):  # noqa: F811
    ann = user(cc, "ann")
    enable(cc)
    home, b, c = home_cal(cc), room(cc, "room b", color="rose", approval_mode="always"), room(cc, "room c", color="cyan", approval_mode="always")
    for r in (home, b, c):
        members(cc, r, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "book"}])
    held = ev_of(book(cc, home, T(3, 10), T(3, 11), ann, title="held", rooms=[b["id"], c["id"]], rrule=WEEKLY))
    assert (held["state"], rooms_of(cc, held["id"])) == ("confirmed", {b["id"]: "pending", c["id"]: "pending"})
    give_up(cc, home)
    assert (on(cc, home)[THIRD], on(cc, b)[THIRD], on(cc, c)[THIRD]) == ("displaced", "pending", "pending")
    assert sorted(listed(cc, "pending")) == sorted([(held["id"], b["id"]), (held["id"], c["id"])])
    ok(ask(cc, ev_row(cc, held["id"]), room_calendar_id=b["id"]))
    ok(act_on(cc, held["id"], "decide", decision="reject", room_calendar_id=c["id"]))
    assert (on(cc, home)[THIRD], on(cc, b)[THIRD], on(cc, c)) == ("displaced", "confirmed", {})


def test_an_approval_compares_the_date_too(cc):  # noqa: F811
    """The date has a row of its own, so the expanded series does not show it; it takes the calendar with the approval all the same."""
    ann, a, b, home, held, oid = waiting(cc)
    other = ev_of(book(cc, home, T(3, 10), T(3, 11), title="other"))
    assert other["state"] == "confirmed"
    shown = refused(ask(cc, ev_row(cc, held["id"])), "slot_held")
    assert named(shown) == [{"event_id": other["id"], "calendar_id": home["id"], "start": THIRD}]
    ok(ask(cc, ev_row(cc, held["id"]), except_occurrences=[FIRST]))
    assert on(cc, home, "other") == {THIRD: "confirmed"} and on(cc, home) == {THIRD: "displaced", T(10, 10): "confirmed", T(17, 10): "confirmed"}


def test_an_approval_of_a_room_compares_the_date_too(cc):  # noqa: F811
    ann, a, b, home, held = asked_by_ann(cc, b_mode="always")
    give_up(cc, a)
    other = ev_of(book(cc, b, T(3, 10), T(3, 11), title="other"))
    assert other["state"] == "confirmed"
    shown = refused(ask(cc, ev_row(cc, held["id"]), room_calendar_id=b["id"]), "slot_held")
    assert named(shown) == [{"event_id": other["id"], "calendar_id": b["id"], "start": THIRD}]
    ok(ask(cc, ev_row(cc, held["id"]), room_calendar_id=b["id"], displace=named(shown)))
    assert (on(cc, b)[THIRD], on(cc, b, "other")[THIRD]) == ("confirmed", "displaced")


# ---------------------------------------------------------------- the time-driven steps (decisions.expire_and_finish)

def test_the_date_neither_expires_nor_is_counted_as_done(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    assert jobs.run(db(cc), dt.datetime(2026, 11, 3, 9, 0, tzinfo=UTC))["expired"] == 0
    assert (on(cc, a)[THIRD], on(cc, b)[THIRD]) == ("displaced", "confirmed")
    assert jobs.run(db(cc), dt.datetime(2026, 11, 18, tzinfo=UTC))["done"] == 2  # the series and the single booking that took the room
    assert ev_row(cc, held["id"])["state"] == "done" and rooms_of(cc, oid) == {a["id"]: "displaced"}
    assert on(cc, a)[THIRD] == "displaced"


# ---------------------------------------------------------------- edits, cancel and undo of the series (events.update / cancel / restore)

def test_an_edit_from_a_date_on_does_not_take_the_room_back(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc, day=17)
    r = cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "following", "occurrence_start": "2026-11-10T12:00",
                                                          "title": "winter"})
    new = ok(r)["event"]["id"]
    assert new != held["id"] and rooms_of(cc, new) == {a["id"]: "confirmed", b["id"]: "confirmed"}
    rows = held_by(cc, held["id"], new, oid)
    assert len(rows) == len(set(rows)) and (a["id"], T(10, 10)) in rows
    assert (a["id"], T(17, 10)) not in rows  # the approved booking alone holds that room


def test_an_edit_after_the_date_leaves_the_date_as_it_was(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "following", "occurrence_start": "2026-11-10T12:00",
                                                         "title": "winter"}))
    assert (on(cc, a)[THIRD], on(cc, b)[THIRD], on(cc, team)[THIRD]) == ("displaced", "confirmed", "confirmed")


def move(cc, oid, start, end, **kw):  # noqa: F811
    return cc.patch(f"{API}/calendar/events/{oid}", json={"revision": ev_row(cc, oid)["revision"], "start": start, "end": end, **kw})


def test_a_new_title_for_the_date_does_not_take_the_room_back(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    ok(cc.patch(f"{API}/calendar/events/{oid}", json={"revision": ev_row(cc, oid)["revision"], "title": "moved"}))
    assert [on(cc, c, "moved") for c in (a, b, team)] == [{THIRD: "displaced"}, {THIRD: "confirmed"}, {THIRD: "confirmed"}]


def test_a_date_that_moves_onto_the_approved_booking_does_not_take_the_room_back(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    at = T(3, 10, 15)
    ok(move(cc, oid, at, T(3, 11, 15)))
    assert (on(cc, a)[at], on(cc, b)[at], on(cc, team)[at]) == ("displaced", "confirmed", "confirmed")
    assert on(cc, a, "late") == {T(3, 10, 30): "confirmed"}


def test_the_same_hours_sent_again_do_not_take_the_room_back(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    ok(move(cc, oid, THIRD, T(3, 11), scope="occurrence"))
    assert (on(cc, a)[THIRD], on(cc, b)[THIRD]) == ("displaced", "confirmed")


def test_a_date_that_moves_to_a_free_time_has_the_room_again(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    at = T(3, 14)
    ok(move(cc, oid, at, T(3, 15)))
    assert (on(cc, a)[at], on(cc, b)[at], on(cc, team)[at]) == ("confirmed", "confirmed", "confirmed") and rooms_of(cc, oid) == {}


def test_a_room_that_asks_for_an_approval_does_not_come_back_without_one(cc):  # noqa: F811
    ann = user(cc, "ann")
    enable(cc)
    a = room(cc, "room a", approval_mode="always")
    team = ok(cc.post(f"{API}/calendar/calendars", json={"name": "team", "type": "team", "color": "cyan"}), 201)["calendar"]
    for c in (a, team):
        members(cc, c, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "book"}])
    held = ev_of(book(cc, team, T(3, 10), T(3, 11), ann, title="held", rooms=[a["id"]], rrule=WEEKLY))
    ok(ask(cc, ev_row(cc, held["id"]), room_calendar_id=a["id"]))
    give_up(cc, a)
    ((oid, _),) = dates(cc, held["id"])
    at = T(3, 14)
    ok(cc.patch(f"{API}/calendar/events/{oid}", json={"revision": ev_row(cc, oid)["revision"], "start": at, "end": T(3, 15)}, headers=ann))
    assert (on(cc, a)[at], on(cc, team)[at]) == ("displaced", "confirmed")


def test_cancelling_the_series_frees_the_rooms_of_the_date(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    ok(act(cc, held["id"], "cancel", scope="series"))
    assert held_by(cc, held["id"], oid) == [] and ev_of(book(cc, b, T(3, 10), T(3, 11), title="next"))["state"] == "confirmed"


def test_a_series_with_such_a_date_is_not_restored_and_nothing_changes(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    ok(act(cc, held["id"], "cancel", scope="series"))
    for eid in (held["id"], oid):
        assert act(cc, eid, "restore").status_code == 409
    assert held_by(cc, held["id"], oid) == [] and rooms_of(cc, oid) == {a["id"]: "displaced"}


# ---------------------------------------------------------------- the comparison past the cache (occ._series_beyond_cache)

def test_a_far_date_of_an_open_series_is_compared_once(cc):  # noqa: F811
    enable(cc, series_horizon_days=60)
    a, b, team, held = two_rooms(cc, rrule="FREQ=WEEKLY;BYDAY=TU")
    far = ("2027-01-12T10:00:00Z", "2027-01-12T11:00:00Z")
    late = ev_of(book(cc, a, *far, title="late"))
    ok(ask(cc, late, displace=named(refused(ask(cc, late), "slot_held"))))
    with db(cc).connection() as c:
        (oid,) = c.execute("SELECT id FROM cal_events WHERE override_of = ?", (held["id"],)).fetchone()
    for r, holders in ((a, [late["id"]]), (b, [oid])):  # the room given up: the approved booking only. The other: the date, and not the series too
        nxt = ev_of(book(cc, r, *far, title="next"))
        assert [x["event_id"] for x in refused(ask(cc, nxt), "slot_held")] == holders


# ---------------------------------------------------------------- the invitation text (attendee_notices.place_text)

def test_the_invitation_to_the_series_names_each_room_once(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    with db(cc).connection() as c:
        ev = c.execute("SELECT * FROM cal_events WHERE id = ?", (held["id"],)).fetchone()
        assert attendee_notices.place_text(c, ev) == "room a, room b"  # a notice is always about the series: its rooms, not the date's row


# ---------------------------------------------------------------- archiving a calendar (calendars.archive)

def archive(cc, cal):  # noqa: F811
    rev = ok(cc.get(f"{API}/calendar/calendars/{cal['id']}"))["calendar"]["revision"]
    return ok(cc.post(f"{API}/calendar/calendars/{cal['id']}/archive", json={"revision": rev, "cancel_future": True}))


def test_archiving_a_calendar_leaves_nothing_of_the_date_in_it(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    archive(cc, b)
    assert (ev_row(cc, held["id"])["state"], ev_row(cc, oid)["state"]) == ("cancelled", "cancelled")
    assert [x for x in held_by(cc, held["id"], oid) if x[0] == b["id"]] == []


def test_archiving_the_room_that_was_given_up_cancels_the_series(cc):  # noqa: F811
    a, b, team, held, oid = one_date(cc)
    archive(cc, a)
    assert ev_row(cc, held["id"])["state"] == "cancelled" and [x for x in held_by(cc, held["id"], oid) if x[0] == a["id"]] == []


# ---------------------------------------------------------------- the outside sync (engine._external_delete, engine.resolve_flag)

def synced(cc, sc):  # noqa: F811
    """A series of a two-way calendar that also holds a room, and gave that room up on its first date."""
    enable(cc)
    cal, b, cid = home_cal(cc), room(cc, "room b", color="rose"), connect(cc)
    ok(bind_cal(cc, cal, cid, direction="two_way", detail="titles", dedicated=True))
    held = ev_of(book(cc, cal, T(3, 10), T(3, 11), title="held", rooms=[b["id"]], rrule=WEEKLY))
    give_up(cc, b)
    sync(cc, cid)
    assert (on(cc, cal)[THIRD], on(cc, b)[THIRD]) == ("confirmed", "displaced")
    with db(cc).connection() as c:
        (oid,) = c.execute("SELECT id FROM cal_events WHERE override_of = ?", (held["id"],)).fetchone()
    return cal, cid, b, held, oid


def test_a_series_deleted_outside_takes_the_date_along(cc, scripted):  # noqa: F811
    sc = scripted("google", "srs1")
    cal, cid, b, held, oid = synced(cc, sc)
    sc.items = [{"kind": "calendar#event", "id": "srs1", "etag": '"x"', "status": "cancelled"}]
    assert sync(cc, cid)["cancelled"] == 1
    assert (ev_row(cc, held["id"])["state"], ev_row(cc, oid)["state"]) == ("cancelled", "cancelled") and held_by(cc, held["id"], oid) == []


def test_a_flagged_series_that_is_cancelled_takes_the_date_along(cc, scripted):  # noqa: F811
    cal, cid, b, held, oid = synced(cc, scripted("google", "srs1"))
    with db(cc).connection() as c:
        c.execute("UPDATE cal_events SET sync_flag = 'conflict' WHERE id = ?", (held["id"],))
    assert ok(act(cc, held["id"], "sync-resolve", resolution="cancel"))["state"] == "cancelled"
    assert ev_row(cc, oid)["state"] == "cancelled" and held_by(cc, held["id"], oid) == []


def test_a_flagged_series_that_is_kept_keeps_the_date_as_it_was(cc, scripted):  # noqa: F811
    cal, cid, b, held, oid = synced(cc, scripted("google", "srs1"))
    with db(cc).connection() as c:
        c.execute("UPDATE cal_events SET sync_flag = 'conflict' WHERE id = ?", (held["id"],))
    ok(act(cc, held["id"], "sync-resolve", resolution="keep"))
    assert (on(cc, cal)[THIRD], on(cc, b)[THIRD]) == ("confirmed", "displaced")
