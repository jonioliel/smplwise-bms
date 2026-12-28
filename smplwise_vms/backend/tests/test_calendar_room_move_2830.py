"""CALENDAR-ROOM-MOVE-2830: a booking that moves, or comes back after a delete, asks for its rooms by the rules of a new booking.

A room that is free moves along. An approved room that is taken at the new time, or asks for an approval, refuses the move as the calendar of the
booking itself does (409 change_needs_new_request); a request that still waits goes on waiting."""
from __future__ import annotations

import datetime as dt

import pytest
from smplwise.routers import calendar as cal_router
from test_calendar_date_rooms_2830 import act, ev_row, home_cal, listed, rooms_of
from test_calendar_displace_guard_2830 import ask, ev_of, state
from test_calendar_displace_scope_2830 import WEEKLY, on
from test_calendar_engine_2300 import API, T, _app, book, cc, enable, members, ok, room, user  # noqa: F401 - fixtures

NEW = "change_needs_new_request"


def booked(cc, who=None, mode="none", home=None, empty=False, **kw):  # noqa: F811
    """(ann, room, home, booking): a booking of `home` on 3 November 10-11 that holds a room. `empty`: the calendars only."""
    enable(cc)
    ann = user(cc, "ann")
    a, h = room(cc, "room a", approval_mode=mode), home_cal(cc, **(home or {}))
    for c in (a, h):
        members(cc, c, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "book"}])
    return ann, a, h, None if empty else ev_of(book(cc, h, T(3, 10), T(3, 11), ann if who == "ann" else None, title="held", rooms=[a["id"]], **kw))


def move(cc, eid, start, end, who=None, **kw):  # noqa: F811
    return cc.patch(f"{API}/calendar/events/{eid}", json={"revision": ev_row(cc, eid)["revision"], "start": start, "end": end, **kw}, headers=who or {})


def refused_as_new(r):
    assert r.status_code == 409 and r.json()["code"] == NEW, r.text


# ---------------------------------------------------------------- one booking

def test_a_booking_does_not_move_onto_a_room_that_is_taken(cc):  # noqa: F811
    ann, a, h, held = booked(cc)
    ev_of(book(cc, a, T(3, 14), T(3, 15), title="other"))
    refused_as_new(move(cc, held["id"], T(3, 14, 30), T(3, 15, 30)))
    assert on(cc, a) == {T(3, 10): "confirmed"} and on(cc, h) == {T(3, 10): "confirmed"}


def test_a_booking_moves_with_a_room_that_is_free(cc):  # noqa: F811
    ann, a, h, held = booked(cc)
    ev_of(book(cc, a, T(3, 14), T(3, 15), title="other"))
    assert ok(move(cc, held["id"], T(3, 15), T(3, 16)))["event"]["state"] == "confirmed"
    assert on(cc, a) == {T(3, 15): "confirmed"} and rooms_of(cc, held["id"]) == {a["id"]: "confirmed"}


def test_a_new_title_asks_for_nothing(cc):  # noqa: F811
    ann, a, h, held = booked(cc, "ann", "always")
    ok(ask(cc, ev_row(cc, held["id"]), room_calendar_id=a["id"]))
    ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "title": "held too"}, headers=ann))
    assert rooms_of(cc, held["id"]) == {a["id"]: "confirmed"}


def test_an_approved_room_that_asks_for_an_approval_moves_only_by_who_needs_none(cc):  # noqa: F811
    ann, a, h, held = booked(cc, "ann", "always")
    ok(ask(cc, ev_row(cc, held["id"]), room_calendar_id=a["id"]))
    refused_as_new(move(cc, held["id"], T(3, 14), T(3, 15), ann))
    assert on(cc, a) == {T(3, 10): "confirmed"}
    ok(move(cc, held["id"], T(3, 14), T(3, 15)))
    assert on(cc, a) == {T(3, 14): "confirmed"}


def test_a_room_that_still_waits_goes_on_waiting(cc):  # noqa: F811
    ann, a, h, held = booked(cc, "ann", "always")
    ev_of(book(cc, a, T(3, 14), T(3, 15), title="other"))
    ok(move(cc, held["id"], T(3, 14), T(3, 15), ann))
    assert rooms_of(cc, held["id"]) == {a["id"]: "pending"} and listed(cc, "pending") == [(held["id"], a["id"])]


def test_a_request_that_moves_onto_a_taken_room_waits_for_the_room_too(cc):  # noqa: F811
    ann, a, h, held = booked(cc, "ann", home={"approval_mode": "always"})
    assert (held["state"], rooms_of(cc, held["id"])) == ("pending", {a["id"]: "confirmed"})
    ev_of(book(cc, a, T(3, 14), T(3, 15), title="other"))
    ok(move(cc, held["id"], T(3, 14), T(3, 15), ann))
    assert (state(cc, held["id"]), rooms_of(cc, held["id"])) == ("pending", {a["id"]: "pending"})
    assert sorted((e, r or "") for e, r in listed(cc, "pending")) == [(held["id"], ""), (held["id"], a["id"])]


# ---------------------------------------------------------------- a meeting that already runs

@pytest.fixture()
def running(cc, monkeypatch):  # noqa: F811
    """Ann edits the team's calendar and only books the room; it is half past ten. Returns the start of such a meeting."""
    def start(mode="none"):
        ann, a, h, _ = booked(cc, mode=mode, empty=True)
        members(cc, h, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "edit"}])
        held = ev_of(book(cc, h, T(3, 10), T(3, 11), ann, title="held", rooms=[a["id"]]))
        if mode == "always":
            ok(ask(cc, ev_row(cc, held["id"]), room_calendar_id=a["id"]))
        assert rooms_of(cc, held["id"]) == {a["id"]: "confirmed"}
        other = ev_of(book(cc, a, T(3, 11, 30), T(3, 12), title="other"))
        monkeypatch.setattr(cal_router, "_now", lambda: dt.datetime(2026, 11, 3, 10, 30, tzinfo=dt.timezone.utc))
        return ann, a, held, other
    return start


@pytest.mark.parametrize("mode", ["none", "always"])
def test_a_meeting_that_runs_can_end_earlier(cc, running, mode):  # noqa: F811
    ann, a, held, _ = running(mode)
    assert ok(move(cc, held["id"], T(3, 10), T(3, 10, 45), ann))["event"]["end"] == T(3, 10, 45)
    assert rooms_of(cc, held["id"]) == {a["id"]: "confirmed"} and on(cc, a) == {T(3, 10): "confirmed"}


def test_a_meeting_that_runs_can_end_later_while_the_room_is_free(cc, running):  # noqa: F811
    ann, a, held, other = running()
    assert ok(move(cc, held["id"], T(3, 10), T(3, 11, 30), ann))["event"]["end"] == T(3, 11, 30)
    assert rooms_of(cc, held["id"]) == {a["id"]: "confirmed"}


def test_a_meeting_that_runs_does_not_go_on_into_the_next_booking_of_the_room(cc, running):  # noqa: F811
    ann, a, held, other = running()
    refused_as_new(move(cc, held["id"], T(3, 10), T(3, 11, 45), ann))
    assert ev_row(cc, held["id"])["ends_at"] == T(3, 11) and state(cc, other["id"]) == "confirmed"


# ---------------------------------------------------------------- a series

def test_a_series_does_not_move_onto_a_room_that_is_taken_on_one_date(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ev_of(book(cc, a, T(10, 14), T(10, 15), title="other"))
    was = on(cc, a)
    refused_as_new(move(cc, held["id"], T(3, 14), T(3, 15), scope="series"))
    refused_as_new(move(cc, held["id"], T(10, 14), T(10, 15), scope="following", occurrence_start="2026-11-10T12:00"))
    refused_as_new(move(cc, held["id"], T(10, 14), T(10, 15), scope="occurrence", occurrence_start="2026-11-10T12:00"))
    assert on(cc, a) == was and len(was) == 3


def test_a_date_that_was_moved_once_does_not_move_onto_a_room_that_is_taken(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ev_of(book(cc, a, T(3, 14), T(3, 15), title="other"))
    date = ok(move(cc, held["id"], T(3, 12), T(3, 13), scope="occurrence", occurrence_start="2026-11-03T12:00"))["event"]
    assert date["override_of"] == held["id"] and on(cc, a)[T(3, 12)] == "confirmed"
    refused_as_new(move(cc, date["id"], T(3, 14), T(3, 15)))
    assert on(cc, a)[T(3, 12)] == "confirmed"


def test_a_date_of_a_waiting_series_does_not_move_onto_a_taken_room(cc):  # noqa: F811
    """One date cannot wait for a room by itself, so it is refused also while the series waits."""
    ann, a, h, held = booked(cc, "ann", home={"approval_mode": "always"}, rrule=WEEKLY)
    ev_of(book(cc, a, T(3, 14), T(3, 15), title="other"))
    refused_as_new(move(cc, held["id"], T(3, 14), T(3, 15), ann, scope="occurrence", occurrence_start="2026-11-03T12:00"))
    assert on(cc, a)[T(3, 10)] == "confirmed"


@pytest.fixture()
def without_a_date(cc):  # noqa: F811
    """(room, series, what it holds in the room): the third date was taken out of the series and somebody else has the room then."""
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-17T12:00"))
    assert ev_of(book(cc, a, T(17, 10), T(17, 11), title="other"))["state"] == "confirmed"
    was = {T(3, 10): "confirmed", T(10, 10): "confirmed"}
    assert on(cc, a) == was
    return a, held, was


def test_a_later_start_does_not_bring_back_a_date_that_was_taken_out(cc, without_a_date):  # noqa: F811
    a, held, was = without_a_date
    refused_as_new(move(cc, held["id"], T(3, 10, 15), T(3, 11)))
    assert on(cc, a) == was


def test_an_earlier_end_from_a_date_on_does_not_bring_back_a_date_that_was_taken_out(cc, without_a_date):  # noqa: F811
    a, held, was = without_a_date
    # CALENDAR-REST-2850: the date stays out of the new series, so the booking that has the room then does not stand in the way
    late = ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "following",
                                                                    "occurrence_start": "2026-11-10T12:00", "end": T(3, 10, 45)}))["event"]
    assert (late["start"], late["end"]) == (T(10, 10), T(10, 10, 45))
    assert on(cc, a) == was and on(cc, a, "other") == {T(17, 10): "confirmed"}


def test_a_series_that_stops_repeating_does_not_bring_back_its_first_date(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-03T12:00"))
    assert ev_of(book(cc, a, T(3, 10), T(3, 11), title="other"))["state"] == "confirmed"
    was = on(cc, a)
    refused_as_new(move(cc, held["id"], T(3, 10), T(3, 11), rrule=None))
    assert on(cc, a) == was and len(was) == 2


def test_a_series_can_end_earlier_and_keeps_out_the_date_that_was_taken_out(cc, without_a_date):  # noqa: F811
    a, held, was = without_a_date
    assert ok(move(cc, held["id"], T(3, 10), T(3, 10, 45)))["event"]["end"] == T(3, 10, 45)
    assert on(cc, a) == was and rooms_of(cc, held["id"]) == {a["id"]: "confirmed"}


# ---------------------------------------------------------------- the undo of a delete

def undo(cc, eid):  # noqa: F811
    return act(cc, eid, "restore")


def test_an_undo_is_refused_when_the_room_was_booked_meanwhile(cc):  # noqa: F811
    ann, a, h, held = booked(cc)
    ok(act(cc, held["id"], "cancel"))
    assert ev_of(book(cc, a, T(3, 10), T(3, 11), title="other"))["state"] == "confirmed"
    r = undo(cc, held["id"])
    assert r.status_code == 409 and r.json()["code"] == "conflict", r.text
    assert state(cc, held["id"]) == "cancelled" and on(cc, a) == {}


def test_an_undo_brings_the_room_back_as_it_was(cc):  # noqa: F811
    ann, a, h, held = booked(cc, "ann", "always")
    ok(act(cc, held["id"], "cancel"))
    ok(undo(cc, held["id"]))
    assert (state(cc, held["id"]), rooms_of(cc, held["id"])) == ("confirmed", {a["id"]: "pending"})  # it was not approved yet
    ok(ask(cc, ev_row(cc, held["id"]), room_calendar_id=a["id"]))
    ok(act(cc, held["id"], "cancel"))
    ok(undo(cc, held["id"]))
    assert rooms_of(cc, held["id"]) == {a["id"]: "confirmed"}


def test_an_undo_of_a_withdrawal_waits_for_a_room_that_was_booked_meanwhile(cc):  # noqa: F811
    ann, a, h, held = booked(cc, "ann", home={"approval_mode": "always"})
    ok(cc.post(f"{API}/calendar/events/{held['id']}/withdraw", json={"revision": ev_row(cc, held["id"])["revision"]}, headers=ann))
    assert ev_of(book(cc, a, T(3, 10), T(3, 11), title="other"))["state"] == "confirmed"
    ok(undo(cc, held["id"]))
    assert (state(cc, held["id"]), rooms_of(cc, held["id"])) == ("pending", {a["id"]: "pending"})
