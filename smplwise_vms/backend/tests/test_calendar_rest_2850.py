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
