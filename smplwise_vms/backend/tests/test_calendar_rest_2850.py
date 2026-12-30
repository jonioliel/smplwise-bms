"""CALENDAR-REST-2850: what CALENDAR-DISPLACE-GUARD-2830 and CALENDAR-ROOM-MOVE-2830 left for later.

"This and following" keeps out the dates that were taken out of the series; "the whole series" means that also from a date that was moved;
maintenance that expired and is opened again compares the rooms it had; a series whose time zone or holiday rule changes is compared."""
from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

import pytest
from smplwise.services import special_days
from smplwise.services.calendar import jobs
from test_calendar_date_rooms_2830 import FIRST, act, act_on, ev_row, rooms_of
from test_calendar_displace_guard_2830 import ev_of, maint, maint_cal, state
from test_calendar_displace_scope_2830 import WEEKLY, on
from test_calendar_engine_2300 import API, T, _app, book, cc, db, enable, ok, room  # noqa: F401 - fixtures
from test_calendar_room_move_2830 import booked, move, refused_as_new

FOUR = "FREQ=WEEKLY;BYDAY=TU;UNTIL=20261124"  # 3, 10, 17 and 24 November


# ---------------------------------------------------------------- "this and following" of a series with a date that was taken out

@pytest.fixture()
def cut_out(cc):  # noqa: F811
    """(room, home calendar, series): 17 November was taken out of the series and somebody else has the room then."""
    ann, a, h, held = booked(cc, rrule=FOUR)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-17T12:00"))
    assert ev_of(book(cc, a, T(17, 10), T(17, 11), title="other"))["state"] == "confirmed"
    return a, h, held


def following(cc, eid, **kw):  # noqa: F811
    return cc.patch(f"{API}/calendar/events/{eid}", json={"revision": ev_row(cc, eid)["revision"], "scope": "following", "occurrence_start": "2026-11-10T12:00", **kw})


def test_a_new_title_from_a_date_on_keeps_out_the_date_that_was_taken_out(cc, cut_out):  # noqa: F811
    a, h, held = cut_out
    ok(following(cc, held["id"], title="winter"))
    for cal in (a, h):
        assert on(cc, cal, "held") == {T(3, 10): "confirmed"}
        assert on(cc, cal, "winter") == {T(10, 10): "confirmed", T(24, 10): "confirmed"}


def test_other_hours_from_a_date_on_keep_out_the_date_that_was_taken_out(cc, cut_out):  # noqa: F811
    a, h, held = cut_out
    ok(following(cc, held["id"], start=T(10, 14), end=T(10, 15)))
    assert on(cc, h) == on(cc, a) == {T(3, 10): "confirmed", T(10, 14): "confirmed", T(24, 14): "confirmed"}


# ---------------------------------------------------------------- "the whole series" from a date that was moved

@pytest.fixture()
def one_moved(cc):  # noqa: F811
    """(room, home calendar, series, the date of 3 November, which was moved to 14:00)."""
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    date = ok(move(cc, held["id"], T(3, 14), T(3, 15), scope="occurrence", occurrence_start=FIRST))["event"]
    assert date["override_of"] == held["id"]
    return a, h, held, date


def test_cancelling_the_series_from_a_date_that_was_moved_cancels_the_series(cc, one_moved):  # noqa: F811
    a, h, held, date = one_moved
    out = ok(act(cc, date["id"], "cancel", scope="series"))["event"]
    assert (out["id"], out["state"]) == (held["id"], "cancelled")
    assert (state(cc, date["id"]), on(cc, a), on(cc, h)) == ("cancelled", {}, {})


@pytest.mark.parametrize("body", [{}, {"scope": "occurrence", "occurrence_start": "2026-11-03T16:00"}])
def test_cancelling_a_date_that_was_moved_leaves_the_series(cc, one_moved, body):  # noqa: F811
    a, h, held, date = one_moved
    assert ok(act(cc, date["id"], "cancel", **body))["event"]["id"] == date["id"]
    assert state(cc, held["id"]) == "confirmed" and on(cc, a) == on(cc, h) == {T(10, 10): "confirmed", T(17, 10): "confirmed"}


# ---------------------------------------------------------------- maintenance that expired and is opened again

@pytest.mark.parametrize("taken", [True, False])
def test_maintenance_that_is_opened_again_does_not_take_a_room_that_was_booked_meanwhile(cc, taken):  # noqa: F811
    enable(cc, maintenance_overlap="first_holds")
    a, b, m = room(cc, "room a"), room(cc, "room b", color="rose"), maint_cal(cc)
    ev_of(book(cc, b, T(3, 10), T(3, 11), title="first"))  # the window waits for this one
    work = ok(maint(cc, m, [a, b], rrule=WEEKLY)[1], 201)["event"]
    r = act_on(cc, work["id"], "decide", decision="approve", room_calendar_id=a["id"])
    assert r.status_code == 200, r.text
    assert rooms_of(cc, work["id"]) == {a["id"]: "confirmed", b["id"]: "pending"}
    jobs.run(db(cc), dt.datetime(2026, 11, 18, tzinfo=dt.timezone.utc))
    assert ev_row(cc, work["id"])["state"] == "expired" and on(cc, a, "paint") == {}
    if taken:
        assert ev_of(book(cc, a, T(10, 10, 30), T(10, 11, 30), title="other"))["state"] == "confirmed"
    ok(act_on(cc, work["id"], "reopen", room_calendar_id=b["id"]))
    assert rooms_of(cc, work["id"]) == {a["id"]: "pending" if taken else "confirmed", b["id"]: "pending"}


# ---------------------------------------------------------------- a series whose dates change without its hours

def test_another_time_zone_is_compared(cc):  # noqa: F811
    """Noon in London is not noon here: the wall-clock hours are the same and the room is asked for at another time."""
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ev_of(book(cc, a, T(10, 12), T(10, 13), title="other"))
    was = on(cc, a)
    refused_as_new(move(cc, held["id"], T(3, 12), T(3, 13), tz="Europe/London"))
    assert on(cc, a) == was


@pytest.mark.parametrize("taken", [True, False])
def test_a_series_that_stops_skipping_holidays_is_compared(cc, taken):  # noqa: F811
    days = special_days.day_types("israel", dt.date(2026, 11, 20), dt.date(2027, 6, 30))
    day = dt.date.fromisoformat(min(d for d, kind in days.items() if kind == "holiday"))
    zone = ZoneInfo("Asia/Jerusalem")

    def at(d, hh):
        return dt.datetime.combine(d, dt.time(hh), zone).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    ann, a, h, _ = booked(cc, empty=True)
    first = day - dt.timedelta(days=7)
    held = ev_of(book(cc, h, at(first, 12), at(first, 13), title="held", rooms=[a["id"]], holiday_skip=True, rrule=f"FREQ=WEEKLY;BYDAY={'MO TU WE TH FR SA SU'.split()[day.weekday()]};COUNT=2"))
    if taken:
        assert ev_of(book(cc, a, at(day, 12), at(day, 13), title="other"))["state"] == "confirmed"
    r = cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "holiday_skip": False})
    if taken:
        refused_as_new(r)
    else:
        assert ok(r)["event"]["state"] == "confirmed"
    with db(cc).connection() as c:
        dates = [x[0] for x in c.execute("SELECT occ_start FROM cal_occurrences WHERE event_id = ? AND holder_calendar_id = ? ORDER BY occ_start", (held["id"], a["id"])).fetchall()]
    assert dates == ([at(first, 12)] if taken else [at(first, 12), at(day, 12)])


# ---------------------------------------------------------------- a series over the change of the clock: noon stays noon

CLOCK = [(dt.date(2027, 3, 23), dt.date(2027, 3, 30)), (dt.date(2026, 10, 20), dt.date(2026, 10, 27))]  # to summer time, and back; inside the window of the calendar


def local(day, hh, mm=0):
    return dt.datetime.combine(day, dt.time(hh, mm), ZoneInfo("Asia/Jerusalem")).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def held_in(cc, cal, title):  # noqa: F811
    with db(cc).connection() as c:
        return [tuple(r) for r in c.execute("SELECT o.occ_start, o.occ_end FROM cal_occurrences o JOIN cal_events e ON e.id = o.event_id WHERE o.holder_calendar_id = ? AND e.title = ? "
                                            "AND o.state = 'confirmed' ORDER BY o.occ_start", (cal["id"], title)).fetchall()]


@pytest.fixture(params=CLOCK, ids=["spring", "autumn"])
def over_the_change(cc, request):  # noqa: F811
    """(room, series, the Tuesday before the change of the clock, the one after it, the next): twelve to one on each."""
    before, after = request.param
    ann, a, h, _ = booked(cc, empty=True)
    held = ev_of(book(cc, h, local(before, 12), local(before, 13), title="held", rooms=[a["id"]], rrule=WEEKLY))
    assert local(before, 12)[11:] != local(after, 12)[11:]
    return a, held, before, after, after + dt.timedelta(days=7)


def test_a_series_that_is_split_after_the_change_of_the_clock_keeps_its_hours(cc, over_the_change):  # noqa: F811
    a, held, before, after, last = over_the_change
    out = ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "following", "occurrence_start": f"{after}T12:00",
                                                                   "title": "late"}))["event"]
    assert (out["start"], out["end"]) == (local(after, 12), local(after, 13))
    assert held_in(cc, a, "held") == [(local(before, 12), local(before, 13))]
    assert held_in(cc, a, "late") == [(local(d, 12), local(d, 13)) for d in (after, last)]


def test_a_new_end_from_a_date_on_is_read_by_the_clock(cc, over_the_change):  # noqa: F811
    a, held, before, after, last = over_the_change
    ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "following", "occurrence_start": f"{after}T12:00",
                                                             "end": local(before, 12, 30), "title": "late"}))
    assert held_in(cc, a, "late") == [(local(d, 12), local(d, 12, 30)) for d in (after, last)]


@pytest.mark.parametrize("hour,free", [(14, False), (13, True), (15, True)])
def test_other_hours_are_compared_by_the_clock_of_each_date(cc, over_the_change, hour, free):  # noqa: F811
    """An hour before or after is where a comparison by the clock of the first date would have looked."""
    a, held, before, after, last = over_the_change
    assert ev_of(book(cc, a, local(after, hour), local(after, hour + 1), title="other"))["state"] == "confirmed"
    r = move(cc, held["id"], local(before, 14), local(before, 15))
    if free:
        ok(r)
    else:
        refused_as_new(r)
    hh = 14 if free else 12
    assert held_in(cc, a, "held") == [(local(d, hh), local(d, hh + 1)) for d in (before, after, last)]


def test_a_date_that_was_taken_out_stays_out_over_the_change_of_the_clock(cc, over_the_change):  # noqa: F811
    a, held, before, after, last = over_the_change
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start=f"{last}T12:00"))
    ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "scope": "following", "occurrence_start": f"{after}T12:00", "title": "late"}))
    assert held_in(cc, a, "late") == [(local(after, 12), local(after, 13))]


# ---------------------------------------------------------------- a series is compared on the dates that it holds

def nothing_twice(cc, cal):  # noqa: F811
    """No two bookings that are confirmed have the room at one time."""
    with db(cc).connection() as c:
        twice = c.execute("SELECT x.occ_start, y.occ_start FROM cal_occurrences x JOIN cal_occurrences y ON x.holder_calendar_id = y.holder_calendar_id AND x.rowid < y.rowid "
                          "AND x.occ_start < y.occ_end AND y.occ_start < x.occ_end WHERE x.holder_calendar_id = ? AND x.state = 'confirmed' AND y.state = 'confirmed'", (cal["id"],)).fetchall()
    assert [tuple(r) for r in twice] == []


def test_a_later_end_does_not_meet_a_date_that_was_taken_out(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-10T12:00"))
    assert ev_of(book(cc, a, T(10, 10), T(10, 12), title="other"))["state"] == "confirmed"
    assert ok(move(cc, held["id"], T(3, 10), T(3, 11, 30)))["event"]["end"] == T(3, 11, 30)
    assert set(on(cc, a)) == {T(3, 10), T(17, 10)}
    nothing_twice(cc, a)


def test_a_later_end_does_not_meet_the_hour_that_a_moved_date_left(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(move(cc, held["id"], T(10, 14), T(10, 15), scope="occurrence", occurrence_start="2026-11-10T12:00"))
    assert ev_of(book(cc, a, T(10, 10), T(10, 12), title="other"))["state"] == "confirmed"
    assert ok(move(cc, held["id"], T(3, 10), T(3, 11, 30)))["orphaned_overrides"] == []
    assert set(on(cc, a)) == {T(3, 10), T(10, 14), T(17, 10)}
    nothing_twice(cc, a)


def test_a_later_end_still_meets_a_date_that_the_series_holds(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-10T12:00"))
    assert ev_of(book(cc, a, T(17, 11), T(17, 12), title="other"))["state"] == "confirmed"
    refused_as_new(move(cc, held["id"], T(3, 10), T(3, 11, 30)))
    nothing_twice(cc, a)


def test_a_moved_date_that_comes_back_at_the_new_hours_is_compared_there(cc):  # noqa: F811
    """From a date on: the date that was moved is a date of the new series again, and somebody else has the room at that hour."""
    ann, a, h, held = booked(cc, rrule=FOUR)
    ok(move(cc, held["id"], T(17, 16), T(17, 17), scope="occurrence", occurrence_start="2026-11-17T12:00"))
    assert ev_of(book(cc, a, T(17, 14), T(17, 15), title="other"))["state"] == "confirmed"
    was = on(cc, a)
    refused_as_new(following(cc, held["id"], start=T(10, 14), end=T(10, 15)))
    assert on(cc, a) == on(cc, h) == was and set(was) == {T(3, 10), T(10, 10), T(17, 16), T(24, 10)}
    nothing_twice(cc, a)


def test_a_moved_date_that_is_given_up_for_the_new_hours_of_the_series_is_compared_there(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(move(cc, held["id"], T(10, 16), T(10, 17), scope="occurrence", occurrence_start="2026-11-10T12:00"))
    assert ev_of(book(cc, a, T(10, 14), T(10, 15), title="other"))["state"] == "confirmed"
    was = on(cc, a)
    refused_as_new(move(cc, held["id"], T(3, 14), T(3, 15), accept_orphans=True))
    assert on(cc, a) == was and T(10, 16) in was
    nothing_twice(cc, a)


def test_a_longer_series_keeps_its_moved_date_and_is_compared_on_the_date_that_it_adds(cc):  # noqa: F811
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(move(cc, held["id"], T(10, 14), T(10, 15), scope="occurrence", occurrence_start="2026-11-10T12:00"))
    longer = ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "rrule": FOUR}))
    assert longer["orphaned_overrides"] == [] and set(on(cc, a)) == {T(3, 10), T(10, 14), T(17, 10), T(24, 10)}
    assert ev_of(book(cc, a, "2026-12-01T10:00:00Z", "2026-12-01T11:00:00Z", title="other"))["state"] == "confirmed"
    refused_as_new(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "rrule": "FREQ=WEEKLY;BYDAY=TU;COUNT=5"}))
    nothing_twice(cc, a)


def test_a_new_title_is_not_refused_for_a_date_that_was_taken_out(cc):  # noqa: F811
    """Where a request that meets a booking is refused at once."""
    ann, a, h, held = booked(cc, rrule=WEEKLY)
    ok(act(cc, held["id"], "cancel", scope="occurrence", occurrence_start="2026-11-10T12:00"))
    assert ev_of(book(cc, h, T(10, 10), T(10, 11), title="other"))["state"] == "confirmed"
    enable(cc, contested_requests="reject")
    ok(cc.patch(f"{API}/calendar/events/{held['id']}", json={"revision": ev_row(cc, held["id"])["revision"], "title": "winter"}))
    assert set(on(cc, h, "winter")) == {T(3, 10), T(17, 10)}
