"""CALENDAR-DISPLACE-GUARD-2830, second part: what is displaced is what was shown, and the list is complete.

A date of a series that holds two rooms gives up the room that was named, as a single booking does; a maintenance window over both rooms leaves
one displaced row for that date; and a series that runs past the cache window is compared with the bookings that stand beyond it when it is
approved or placed as maintenance, as it is when it is asked for."""
from __future__ import annotations

import time

from test_calendar_displace_guard_2830 import ask, ev_of, maint, maint_cal, named, refused, state
from test_calendar_engine_2300 import API, T, _app, book, cc, db, enable, ok, room  # noqa: F401

WEEKLY = "FREQ=WEEKLY;BYDAY=TU;COUNT=3"
OPEN = "FREQ=WEEKLY;BYDAY=TU"
FAR = ("2027-01-12T10:00:00Z", "2027-01-12T11:00:00Z")  # past a window of 60 days, on a Tuesday


def two_rooms(cc, **kw):
    a, b = room(cc, "room a"), room(cc, "room b", color="rose")
    team = ok(cc.post(f"{API}/calendar/calendars", json={"name": "team", "type": "team", "color": "cyan"}), 201)["calendar"]
    held = ev_of(book(cc, team, T(3, 10), T(3, 11), title="held", rooms=[a["id"], b["id"]], **kw))
    return a, b, team, held


def on(cc, cal, title="held"):
    """{start: state} of the booking on one calendar."""
    rows = ok(cc.get(f"{API}/calendar/occurrences", params={"from": T(1, 0), "to": T(28, 0), "calendars": cal["id"]}))["occurrences"]
    mine = [(o["start"], o["state"]) for o in rows if o["title"] == title]
    assert len(mine) == len(dict(mine)), mine  # one row for a date
    return dict(mine)


def overrides(cc, eid):
    with db(cc).connection() as c:
        return [tuple(r) for r in c.execute("SELECT override_start, state FROM cal_events WHERE override_of = ? ORDER BY override_start", (eid,))]


# ---------------------------------------------------------------- only what was shown

def test_a_single_booking_gives_up_the_named_room_only(cc):
    enable(cc)
    a, b, team, _ = two_rooms(cc)
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 11, 30), title="late"))
    ok(ask(cc, late, displace=named(refused(ask(cc, late), "slot_held"))))
    assert (on(cc, a), on(cc, b), on(cc, team)) == ({T(3, 10): "displaced"}, {T(3, 10): "confirmed"}, {T(3, 10): "confirmed"})


def test_a_date_of_a_series_gives_up_the_named_room_only(cc):
    enable(cc)
    a, b, team, held = two_rooms(cc, rrule=WEEKLY)
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 11, 30), title="late"))
    shown = refused(ask(cc, late), "slot_held")
    assert named(shown) == [{"event_id": held["id"], "calendar_id": a["id"], "start": T(3, 10)}]
    ok(ask(cc, late, displace=named(shown)))
    rest = {T(10, 10): "confirmed", T(17, 10): "confirmed"}
    assert on(cc, a) == {T(3, 10): "displaced", **rest}
    assert (on(cc, b), on(cc, team)) == ({T(3, 10): "confirmed", **rest}, {T(3, 10): "confirmed", **rest})
    assert ev_of(book(cc, b, T(3, 10), T(3, 11), title="next"))["state"] == "pending"  # the other room is still held


def test_the_second_room_of_the_same_date_is_displaced_by_its_own_approval(cc):
    enable(cc)
    a, b, team, held = two_rooms(cc, rrule=WEEKLY)
    for r in (a, b):
        late = ev_of(book(cc, r, T(3, 10, 30), T(3, 11, 30), title="late"))
        ok(ask(cc, late, displace=named(refused(ask(cc, late), "slot_held"))))
    assert (on(cc, a)[T(3, 10)], on(cc, b)[T(3, 10)], on(cc, team)[T(3, 10)]) == ("displaced", "displaced", "confirmed")
    assert len(overrides(cc, held["id"])) == 1


def test_maintenance_over_both_rooms_leaves_one_row_for_the_date(cc):
    enable(cc, maintenance_overlap="override_notify")
    a, b, team, held = two_rooms(cc, rrule=WEEKLY)
    shown = maint(cc, maint_cal(cc), [a, b])[1].json()["details"]["overlaps"]
    assert len(shown) == 2
    cal = [c for c in ok(cc.get(f"{API}/calendar/calendars"))["calendars"] if c["type"] == "maintenance"][0]
    ok(maint(cc, cal, [a, b], displace=named(shown))[1], 201)
    assert [r[0] for r in overrides(cc, held["id"])] == ["2026-11-03T12:00"]
    assert (on(cc, a)[T(3, 10)], on(cc, b)[T(3, 10)], on(cc, team)[T(3, 10)]) == ("displaced", "displaced", "confirmed")


# ---------------------------------------------------------------- past the cache window

def test_a_series_is_compared_with_a_booking_past_the_window_when_it_is_approved(cc):
    enable(cc, series_horizon_days=60)
    a = room(cc)
    far = ev_of(book(cc, a, *FAR, title="far"))
    late = ev_of(book(cc, a, T(3, 10), T(3, 11), title="open", rrule=OPEN))
    assert late["state"] == "pending"
    shown = refused(ask(cc, late), "slot_held")
    assert named(shown) == [{"event_id": far["id"], "calendar_id": a["id"], "start": FAR[0]}]
    assert (state(cc, far["id"]), state(cc, late["id"])) == ("confirmed", "pending")
    assert ok(ask(cc, late, displace=named(shown)))["displaced"] == [far["id"]] and state(cc, far["id"]) == "displaced"


def test_a_far_date_that_was_left_out_displaces_nothing(cc):
    enable(cc, series_horizon_days=60)
    a = room(cc)
    far = ev_of(book(cc, a, *FAR, title="far"))
    late = ev_of(book(cc, a, T(3, 10), T(3, 11), title="open", rrule=OPEN))
    assert ok(ask(cc, late, except_occurrences=["2027-01-12T12:00"]))["displaced"] == []
    assert (state(cc, far["id"]), state(cc, late["id"])) == ("confirmed", "confirmed")


def test_repeating_maintenance_is_compared_with_a_booking_past_the_window(cc):
    enable(cc, series_horizon_days=60, maintenance_overlap="override_notify")
    a, m = room(cc), maint_cal(cc)
    far = ev_of(book(cc, a, *FAR, title="far"))
    body, r = maint(cc, m, [a], rrule=OPEN)
    assert r.status_code == 409 and r.json()["code"] == "displace_changed", r.text
    shown = ok(cc.post(f"{API}/calendar/maintenance/preview", json=body))["overlaps"]
    assert named(shown) == [{"event_id": far["id"], "calendar_id": a["id"], "start": FAR[0]}] and state(cc, far["id"]) == "confirmed"
    assert ok(maint(cc, m, [a], rrule=OPEN, displace=named(shown))[1], 201)["displaced"] == [far["id"]]


def test_a_daily_series_against_a_booking_ten_years_ahead_is_answered_in_time(cc):
    enable(cc, series_horizon_days=60)
    a = room(cc)
    ev_of(book(cc, a, "2036-11-04T10:00:00Z", "2036-11-04T11:00:00Z", title="far"))
    late = ev_of(book(cc, a, T(3, 10), T(3, 11), title="daily", rrule="FREQ=DAILY"))
    t0 = time.perf_counter()
    refused(ask(cc, late), "slot_held")
    assert time.perf_counter() - t0 < 15  # 3,650 dates; a loaded machine is given room, a slip of an order of magnitude is not
