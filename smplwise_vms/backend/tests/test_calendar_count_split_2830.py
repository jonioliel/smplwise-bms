"""CALENDAR-COUNT-SPLIT-2830: "this and following" goes on with the number of dates of the series, and what is compared is what is stored.

A series of a fixed number of dates that is split does not begin to count again: the new series has the dates that were left. A date that was taken
out, or moved by itself, was one of them. A number that the user changed himself holds, and its dates are compared with the bookings that exist."""
from __future__ import annotations

import pytest
from test_calendar_date_rooms_2830 import act, ev_row
from test_calendar_displace_guard_2830 import ev_of
from test_calendar_displace_scope_2830 import WEEKLY, on
from test_calendar_engine_2300 import API, T, _app, book, cc, enable, ok  # noqa: F401 - fixtures
from test_calendar_room_move_2830 import booked, move, refused_as_new

SECOND = "2026-11-10T12:00"  # WEEKLY is 3, 10 and 17 November
FIVE = "FREQ=WEEKLY;BYDAY=TU;COUNT=5"
EVERY_DAY = "FREQ=DAILY;COUNT=5"  # 3 to 7 November


def following(cc, eid, at=SECOND, **kw):  # noqa: F811
    return cc.patch(f"{API}/calendar/events/{eid}", json={"revision": ev_row(cc, eid)["revision"], "scope": "following", "occurrence_start": at, **kw})


def other(cc, cal, day, hh=10):  # noqa: F811
    assert ev_of(book(cc, cal, T(day, hh), T(day, hh + 1), title="other"))["state"] == "confirmed"


# ---------------------------------------------------------------- the dates that were left

@pytest.mark.parametrize("taken", [False, True])
def test_a_new_title_adds_no_date(cc, taken):  # noqa: F811
    """The next Tuesday is booked by somebody else, or free: the series never had it."""
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    if taken:
        other(cc, a, 24)
    ok(following(cc, held["id"], title="winter"))
    for cal in (a, h):
        assert on(cc, cal) == {T(3, 10): "confirmed"}
        assert on(cc, cal, "winter") == {T(10, 10): "confirmed", T(17, 10): "confirmed"}


def test_other_hours_add_no_date_and_ask_for_none(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    other(cc, a, 24, 14)
    ok(following(cc, held["id"], start=T(10, 14), end=T(10, 15)))
    assert on(cc, a) == on(cc, h) == {T(3, 10): "confirmed", T(10, 14): "confirmed", T(17, 14): "confirmed"}


def test_other_hours_that_meet_a_booking_on_a_date_that_was_left_are_refused(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    other(cc, a, 17, 14)
    refused_as_new(following(cc, held["id"], start=T(10, 14), end=T(10, 15)))
    assert on(cc, a) == on(cc, h) == {T(3, 10): "confirmed", T(10, 10): "confirmed", T(17, 10): "confirmed"}


def test_a_series_that_is_split_twice_goes_on_with_the_same_count(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=EVERY_DAY)
    late = ok(following(cc, held["id"], "2026-11-05T12:00", title="second"))["event"]
    assert late["rrule"] == "FREQ=DAILY;COUNT=3"
    last = ok(following(cc, late["id"], "2026-11-06T12:00", title="third"))["event"]
    assert last["rrule"] == "FREQ=DAILY;COUNT=2"
    assert (set(on(cc, a)), set(on(cc, a, "second")), set(on(cc, a, "third"))) == ({T(3, 10), T(4, 10)}, {T(5, 10)}, {T(6, 10), T(7, 10)})


def test_a_date_that_was_taken_out_or_moved_was_one_of_them(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=EVERY_DAY)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-04T12:00"))
    ok(move(cc, held["id"], T(5, 14), T(5, 15), scope="occurrence", occurrence_start="2026-11-05T12:00"))
    ok(following(cc, held["id"], "2026-11-06T12:00", title="late"))
    assert set(on(cc, a, "late")) == {T(6, 10), T(7, 10)}
    assert set(on(cc, a)) == {T(3, 10), T(5, 14)}


def test_a_new_title_does_not_bring_back_a_date_that_was_taken_out(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-17T12:00"))
    other(cc, a, 17)
    ok(following(cc, held["id"], title="winter"))
    for cal in (a, h):
        assert on(cc, cal, "winter") == {T(10, 10): "confirmed"}


# ---------------------------------------------------------------- a rule that the user sends

def test_the_same_number_sent_again_is_not_a_new_number(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(following(cc, held["id"], title="winter", rrule=WEEKLY))
    assert set(on(cc, a, "winter")) == {T(10, 10), T(17, 10)}


def test_a_number_that_the_user_changed_holds(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    out = ok(following(cc, held["id"], rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=2", title="winter"))["event"]
    assert out["rrule"].endswith("COUNT=2") and set(on(cc, a, "winter")) == {T(10, 10), T(17, 10)}
    out = ok(following(cc, out["id"], "2026-11-17T12:00", rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=4", title="spring"))["event"]
    assert out["rrule"].endswith("COUNT=4") and set(on(cc, a, "spring")) == {T(17, 10), T(24, 10)}  # and two in December


def test_a_number_that_the_user_changed_is_compared_on_every_date_that_it_adds(cc):  # noqa: F811
    """Five from 10 November end on 8 December; five from the first date of the old series would have ended a week earlier."""
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    assert ev_of(book(cc, a, T(8, 10, month=12), T(8, 11, month=12), title="other"))["state"] == "confirmed"
    refused_as_new(following(cc, held["id"], rrule=FIVE))
    assert set(on(cc, a)) == {T(3, 10), T(10, 10), T(17, 10)}


@pytest.mark.parametrize("end", [T(3, 10, 30), T(10, 10, 30)])
def test_a_new_end_alone_is_the_end_of_each_date(cc, end):  # noqa: F811
    """Of the first date, as the booking itself is read, or of the date that was chosen."""
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    other(cc, a, 17, 11)
    refused_as_new(following(cc, held["id"], end=T(10, 11, 30)))
    out = ok(following(cc, held["id"], end=end))["event"]
    assert (out["start"], out["end"]) == (T(10, 10), T(10, 10, 30))
    assert set(on(cc, a)) == {T(3, 10), T(10, 10), T(17, 10)}


def test_a_date_that_was_taken_out_stays_out_at_the_new_hours(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=4")
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-17T12:00"))
    other(cc, a, 17)
    ok(following(cc, held["id"], start=T(10, 14), end=T(10, 15)))
    assert on(cc, a) == on(cc, h) == {T(3, 10): "confirmed", T(10, 14): "confirmed", T(24, 14): "confirmed"}


def test_a_series_can_be_split_past_the_window_of_the_calendar(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=70")
    out = ok(following(cc, held["id"], "2028-01-04T12:00", title="winter"))["event"]
    assert out["rrule"].endswith("COUNT=9") and out["start"] == "2028-01-04T10:00:00Z"  # 61 Tuesdays came before it


# ---------------------------------------------------------------- a rule without a number, and no start: compared on the dates that are stored

EVERY_SECOND = "FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;UNTIL=20261124"  # from 10 November: 10 and 24. From the first date it was 3 and 17


@pytest.fixture()
def one_out(cc):  # noqa: F811
    """(room, home calendar, series of 3, 10 and 17 November): the last date was taken out and somebody else has the room then."""
    ann, a, h, held = booked(cc, rrule="FREQ=WEEKLY;BYDAY=TU;UNTIL=20261117")
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-17T12:00"))
    other(cc, a, 17)
    return a, h, held


def test_a_rule_that_changes_without_a_start_is_compared_on_the_dates_that_it_makes(cc, one_out):  # noqa: F811
    a, h, held = one_out
    other(cc, a, 24)
    refused_as_new(following(cc, held["id"], rrule=EVERY_SECOND))
    assert on(cc, a) == on(cc, h) == {T(3, 10): "confirmed", T(10, 10): "confirmed"}


def test_a_rule_that_changes_without_a_start_is_not_compared_on_other_dates(cc, one_out):  # noqa: F811
    a, h, held = one_out
    ok(following(cc, held["id"], rrule=EVERY_SECOND))
    assert on(cc, a) == on(cc, h) == {T(3, 10): "confirmed", T(10, 10): "confirmed", T(24, 10): "confirmed"}


def test_a_date_that_was_moved_is_not_compared_at_the_hour_that_it_left(cc):  # noqa: F811
    """CALENDAR-REST-2850: the new series does not hold that hour. The date that was moved ends with the old series, as it did when the hour was free."""
    rule = "FREQ=WEEKLY;BYDAY=TU;UNTIL=20261124"
    ann, a, h, held = booked(cc, rrule=rule)
    ok(move(cc, held["id"], T(24, 14), T(24, 15), scope="occurrence", occurrence_start="2026-11-24T12:00"))
    other(cc, a, 24)
    ok(following(cc, held["id"], rrule=rule))
    assert on(cc, a) == on(cc, h) == {T(3, 10): "confirmed", T(10, 10): "confirmed", T(17, 10): "confirmed"}
    assert on(cc, a, "other") == {T(24, 10): "confirmed"}


# ---------------------------------------------------------------- the date itself

@pytest.mark.parametrize("sent", [{}, {"occurrence_start": None}, {"occurrence_start": ""}, {"occurrence_start": "2026-11-10"}, {"occurrence_start": 5}])
def test_an_edit_from_a_date_on_names_the_date(cc, sent):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    r = cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "following", "title": "winter", **sent})
    assert r.status_code == 422 and "occurrence_start" in r.text
    assert set(on(cc, a)) == {T(3, 10), T(10, 10), T(17, 10)}


@pytest.mark.parametrize("at", ["2026-11-10T13:00", "2026-11-11T12:00", "2026-11-24T12:00"])
def test_a_date_that_the_series_does_not_have_is_not_found(cc, at):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    assert following(cc, held["id"], at, title="winter").status_code == 404
    assert set(on(cc, a)) == {T(3, 10), T(10, 10), T(17, 10)}
