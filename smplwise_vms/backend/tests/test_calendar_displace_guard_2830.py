"""CALENDAR-DISPLACE-GUARD-2830: a confirmed booking is displaced only when the request names it, with its exact date.

The approver (or the planner of a maintenance window) sends the list he was shown: `displace: [{event_id, calendar_id, start}]`. The server compares
it in the same write with what stands in the window now - every date of a series, and neighbours inside the buffer. Any difference is refused with
the full, fresh list, and nothing changes. `displace_existing: true` alone no longer displaces."""
from __future__ import annotations

import json

from test_calendar_engine_2300 import API, T, _app, book, cc, db, enable, members, ok, room, user  # noqa: F401


def ask(cc, ev, who=None, **kw):
    return cc.post(f"{API}/calendar/requests/{ev['id']}/decide", json={"decision": "approve", "revision": ev["revision"], **kw}, headers=who or {})


def named(rows):
    return [{"event_id": r["event_id"], "calendar_id": r["calendar_id"], "start": r["start"]} for r in rows]


def refused(r, code):
    assert r.status_code == 409 and r.json()["code"] == code, r.text
    return r.json()["details"]["conflicts"]


def state(cc, eid):
    return ok(cc.get(f"{API}/calendar/events/{eid}"))["event"]["state"]


def ev_of(r):
    return ok(r, 201)["event"]


def one_held(cc, **kw):
    enable(cc)
    a = room(cc, **kw)
    first = ev_of(book(cc, a, T(3, 10), T(3, 11), title="first"))
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 11, 30), title="late"))
    return a, first, late


# ---------------------------------------------------------------- the list decides

def test_the_word_displace_without_a_list_is_refused_with_the_list(cc):
    a, first, late = one_held(cc)
    rows = refused(ask(cc, late, displace_existing=True), "slot_held")  # a page that was open during the update sends this
    assert named(rows) == [{"event_id": first["id"], "calendar_id": a["id"], "start": T(3, 10)}]
    assert (state(cc, first["id"]), state(cc, late["id"])) == ("confirmed", "pending")


def test_the_named_booking_is_displaced_and_the_answer_and_the_audit_name_it(cc):
    a, first, late = one_held(cc)
    rows = refused(ask(cc, late), "slot_held")
    out = ok(ask(cc, late, displace=named(rows)))
    assert out["state"] == "confirmed" and out["displaced"] == [first["id"]]
    assert state(cc, first["id"]) == "displaced"
    with db(cc).connection() as c:
        row = c.execute("SELECT details_json FROM audit_log WHERE action = 'calendar.request.decide' ORDER BY rowid DESC LIMIT 1").fetchone()
    assert json.loads(row[0])["displaced"] == [first["id"]] and "first" not in row[0]  # ids only, never a title


def test_an_approval_that_displaces_nothing_says_so(cc):
    enable(cc)
    a = room(cc, approval_mode="always")
    ann = user(cc, "ann")
    members(cc, a, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "book"}])
    ev = ev_of(book(cc, a, T(3, 10), T(3, 11), ann))
    assert ok(ask(cc, ev))["displaced"] == []


def test_a_booking_that_is_missing_from_the_list_stops_everything(cc):
    enable(cc)
    a = room(cc)
    one = ev_of(book(cc, a, T(3, 10), T(3, 11), title="one"))
    two = ev_of(book(cc, a, T(3, 11), T(3, 12), title="two"))
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 11, 30), title="late"))
    full = refused(ask(cc, late), "slot_held")
    again = refused(ask(cc, late, displace=named(full[:1])), "displace_changed")
    assert named(again) == named(full) and [r["event_id"] for r in full] == [one["id"], two["id"]]
    assert [state(cc, e["id"]) for e in (one, two, late)] == ["confirmed", "confirmed", "pending"]


def test_a_booking_that_was_added_after_the_list_was_read_stops_everything(cc):
    a, first, late = one_held(cc)
    seen = named(refused(ask(cc, late), "slot_held"))
    new = ev_of(book(cc, a, T(3, 11), T(3, 11, 30), title="new"))
    again = refused(ask(cc, late, displace=seen), "displace_changed")
    assert [r["event_id"] for r in again] == [first["id"], new["id"]]
    assert [state(cc, e["id"]) for e in (first, new, late)] == ["confirmed", "confirmed", "pending"]


def test_a_booking_that_left_the_list_is_asked_about_again_too(cc):
    a, first, late = one_held(cc)
    seen = named(refused(ask(cc, late), "slot_held"))
    ok(cc.post(f"{API}/calendar/events/{first['id']}/cancel", json={"revision": first["revision"]}))
    assert refused(ask(cc, late, displace=seen), "displace_changed") == []
    assert state(cc, late["id"]) == "pending"
    assert ok(ask(cc, late))["displaced"] == []  # nothing stands there any more: a plain approval


def test_a_booking_that_moved_inside_the_window_is_not_the_one_that_was_shown(cc):
    a, first, late = one_held(cc)
    seen = named(refused(ask(cc, late), "slot_held"))
    ok(cc.patch(f"{API}/calendar/events/{first['id']}", json={"revision": first["revision"], "start": T(3, 9, 45), "end": T(3, 10, 45)}))
    again = refused(ask(cc, late, displace=seen), "displace_changed")
    assert [r["start"] for r in again] == [T(3, 9, 45)] and state(cc, first["id"]) == "confirmed"


def test_a_malformed_list_is_refused(cc):
    a, first, late = one_held(cc)
    for bad in ("all", {}, [first["id"]], [{"event_id": first["id"]}], [{"event_id": first["id"], "calendar_id": a["id"], "start": 5}], True):
        assert ask(cc, late, displace=bad).status_code == 422, bad
    assert state(cc, first["id"]) == "confirmed"


# ---------------------------------------------------------------- series and buffers

def test_every_date_of_a_series_is_in_the_list_and_one_date_is_not_enough(cc):
    enable(cc)
    a = room(cc)
    one = ev_of(book(cc, a, T(3, 10), T(3, 11), title="week one"))
    two = ev_of(book(cc, a, T(10, 10), T(10, 11), title="week two"))
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 11, 30), title="series", rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=3"))
    full = refused(ask(cc, late), "slot_held")
    assert [(r["event_id"], r["start"]) for r in full] == [(one["id"], T(3, 10)), (two["id"], T(10, 10))]
    refused(ask(cc, late, displace=named(full[:1])), "displace_changed")
    assert [state(cc, e["id"]) for e in (one, two)] == ["confirmed", "confirmed"]
    # a date that the approver left out of the series takes its booking off the list
    assert ok(ask(cc, late, displace=named(full[:1]), except_occurrences=["2026-11-10T12:30"]))["displaced"] == [one["id"]]
    assert [state(cc, e["id"]) for e in (one, two)] == ["displaced", "confirmed"]


def test_two_dates_of_one_series_are_two_rows(cc):
    enable(cc)
    a = room(cc)
    held = ev_of(book(cc, a, T(3, 10), T(3, 11), title="weekly", rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=3"))
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 11, 30), title="late", rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=2"))
    full = refused(ask(cc, late), "slot_held")
    assert [(r["event_id"], r["start"]) for r in full] == [(held["id"], T(3, 10)), (held["id"], T(10, 10))]
    refused(ask(cc, late, displace=named(full[:1])), "displace_changed")
    assert held["id"] in ok(ask(cc, late, displace=named(full)))["displaced"]
    occs = ok(cc.get(f"{API}/calendar/occurrences", params={"from": T(1, 0), "to": T(28, 0), "calendars": a["id"]}))["occurrences"]
    assert [o["start"] for o in occs if o["title"] == "weekly" and o["state"] == "confirmed"] == [T(17, 10)]


def test_a_neighbour_inside_the_buffer_is_in_the_list_and_marked(cc):
    enable(cc)
    a = room(cc, buffer_after_min=20)
    seen = ev_of(book(cc, a, T(3, 10), T(3, 11), title="seen"))
    beside = ev_of(book(cc, a, T(3, 12, 15), T(3, 13), title="beside"))
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 12), title="late"))
    full = refused(ask(cc, late), "slot_held")
    assert [(r["event_id"], r["buffer_only"]) for r in full] == [(seen["id"], False), (beside["id"], True)]
    refused(ask(cc, late, displace=named(full[:1])), "displace_changed")
    assert [state(cc, e["id"]) for e in (seen, beside)] == ["confirmed", "confirmed"]


def test_a_date_of_an_open_series_past_the_cache_is_displaced_and_not_an_error(cc):
    enable(cc, series_horizon_days=60)
    a = room(cc)
    held = ev_of(book(cc, a, T(3, 10), T(3, 11), title="open series", rrule="FREQ=WEEKLY;BYDAY=TU"))
    late = ev_of(book(cc, a, "2027-01-12T10:00:00Z", "2027-01-12T11:00:00Z", title="far"))
    full = refused(ask(cc, late), "slot_held")
    assert [r["event_id"] for r in full] == [held["id"]]
    out = ok(ask(cc, late, displace=named(full)))
    assert held["id"] in out["displaced"] and state(cc, late["id"]) == "confirmed" and state(cc, held["id"]) == "confirmed"  # only that date


# ---------------------------------------------------------------- who may, and what he may read

def test_a_change_request_keeps_its_old_slot_until_it_is_named(cc):
    enable(cc)
    a = room(cc, approval_mode="always")
    ann = user(cc, "ann")
    members(cc, a, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "book"}])
    kept = ev_of(book(cc, a, T(3, 10), T(3, 11), ann, title="kept"))
    kept = ok(ask(cc, kept))["event"]
    ok(cc.patch(f"{API}/calendar/events/{kept['id']}", json={"revision": kept["revision"], "start": T(3, 15), "end": T(3, 16)}, headers=ann))
    late = ev_of(book(cc, a, T(3, 10, 30), T(3, 11, 30), ann, title="late"))
    full = refused(ask(cc, late, displace_existing=True), "slot_held")
    assert named(full) == [{"event_id": kept["id"], "calendar_id": a["id"], "start": T(3, 10)}]
    assert ok(ask(cc, late, displace=named(full)))["displaced"] == [kept["id"]]


def test_a_room_manager_reads_in_the_refusal_what_his_own_grid_shows_and_no_more(cc):
    """Contract 6.3: whoever manages the room reads the title of what stands in it, also of a team whose calendar he cannot open."""
    enable(cc)
    gym = room(cc)
    team = ok(cc.post(f"{API}/calendar/calendars", json={"name": "team", "type": "team", "color": "cyan"}), 201)["calendar"]
    rina = user(cc, "rina")
    members(cc, gym, [{"subject_kind": "user", "subject_id": "dev-rina", "cal_role": "manage"}])
    held = ev_of(book(cc, team, T(3, 10), T(3, 11), title="team only", rooms=[gym["id"]]))
    late = ev_of(book(cc, gym, T(3, 10, 30), T(3, 11, 30), title="late"))
    grid = ok(cc.get(f"{API}/calendar/occurrences", params={"from": T(3, 0), "to": T(4, 0), "calendars": gym["id"]}, headers=rina))["occurrences"]
    row = refused(ask(cc, late, rina), "slot_held")[0]
    assert row["event_id"] == held["id"] and row["title"] == [o["title"] for o in grid if o["event_id"] == held["id"]][0]
    assert set(row) == {"event_id", "calendar_id", "start", "end", "state", "title", "buffer_only"}  # no organizer, no notes, no team name


def test_whoever_may_not_decide_learns_nothing_from_the_refusal(cc):
    a, first, late = one_held(cc)
    ann = user(cc, "ann")
    members(cc, a, [{"subject_kind": "user", "subject_id": "dev-ann", "cal_role": "view"}])
    r = ask(cc, late, ann, displace=[])
    assert r.status_code == 403 and "conflicts" not in r.text and first["id"] not in r.text


# ---------------------------------------------------------------- maintenance

def maint(cc, m, rooms, **kw):
    body = {"calendar_id": m["id"], "rooms": [r["id"] for r in rooms], "start": T(3, 10, 30), "end": T(3, 11, 30), **kw}
    return body, cc.post(f"{API}/calendar/maintenance", json={"title": "paint", **body})


def maint_cal(cc):
    return ok(cc.post(f"{API}/calendar/calendars", json={"name": "maint", "type": "maintenance", "color": "orange"}), 201)["calendar"]


def test_maintenance_that_wins_displaces_only_what_it_names(cc):
    enable(cc, maintenance_overlap="override_notify")
    a, b, m = room(cc), room(cc, "room b", color="rose"), maint_cal(cc)
    one, two = ev_of(book(cc, a, T(3, 10), T(3, 11), title="one")), ev_of(book(cc, b, T(3, 11), T(3, 12), title="two"))
    body, r = maint(cc, m, [a, b])
    assert r.status_code == 409 and r.json()["code"] == "displace_changed", r.text
    shown = ok(cc.post(f"{API}/calendar/maintenance/preview", json=body))["overlaps"]
    assert r.json()["details"]["overlaps"] == shown and [o["event_id"] for o in shown] == [one["id"], two["id"]]
    assert maint(cc, m, [a, b], displace=named(shown[:1]))[1].status_code == 409
    assert [state(cc, e["id"]) for e in (one, two)] == ["confirmed", "confirmed"]
    out = ok(maint(cc, m, [a, b], displace=named(shown))[1], 201)
    assert sorted(out["displaced"]) == sorted([one["id"], two["id"]]) and [state(cc, e["id"]) for e in (one, two)] == ["displaced", "displaced"]


def test_maintenance_when_asked_each_time_needs_the_list_too(cc):
    enable(cc, maintenance_overlap="ask")
    a, m = room(cc), maint_cal(cc)
    held = ev_of(book(cc, a, T(3, 10), T(3, 11)))
    assert maint(cc, m, [a])[1].json()["code"] == "overlap_decision_required"
    r = maint(cc, m, [a], overlap_decision="override_notify")[1]
    assert r.status_code == 409 and r.json()["code"] == "displace_changed" and state(cc, held["id"]) == "confirmed"
    assert ok(maint(cc, m, [a], overlap_decision="override_notify", displace=named(r.json()["details"]["overlaps"]))[1], 201)["displaced"] == [held["id"]]


def test_maintenance_that_waits_needs_no_list(cc):
    enable(cc)
    a, m = room(cc), maint_cal(cc)
    held = ev_of(book(cc, a, T(3, 10), T(3, 11)))
    assert ok(maint(cc, m, [a])[1], 201)["event"]["state"] == "pending" and state(cc, held["id"]) == "confirmed"


def test_a_planner_who_may_not_read_the_booking_gets_the_time_and_the_room_only(cc):
    enable(cc, maintenance_overlap="override_notify")
    gym, m = room(cc, visibility="busy_to_all"), maint_cal(cc)
    team = ok(cc.post(f"{API}/calendar/calendars", json={"name": "team", "type": "team", "color": "cyan"}), 201)["calendar"]
    held = ev_of(book(cc, team, T(3, 10), T(3, 11), title="team only", rooms=[gym["id"]]))
    dana = user(cc, "dana")  # an operator who plans maintenance; a site manager edits every calendar, and so reads every title
    user(cc, "dana", "calendar_maintenance")
    members(cc, m, [{"subject_kind": "user", "subject_id": "dev-dana", "cal_role": "manage"}])
    members(cc, gym, [{"subject_kind": "user", "subject_id": "dev-dana", "cal_role": "view"}])  # who plans maintenance sees the room itself
    body = {"calendar_id": m["id"], "title": "paint", "rooms": [gym["id"]], "start": T(3, 10, 30), "end": T(3, 11, 30)}
    team_seen = dana and cc.get(f"{API}/calendar/calendars/{team['id']}", headers=dana)
    r = cc.post(f"{API}/calendar/maintenance", json=body, headers=dana)
    assert r.status_code == 409 and r.json()["code"] == "displace_changed", r.text
    row = r.json()["details"]["overlaps"][0]
    assert (row["event_id"], row["calendar_id"], row["start"], row["end"]) == (held["id"], gym["id"], T(3, 10), T(3, 11))
    if team_seen.status_code == 404:  # the team's calendar is closed to the planner: no name and no title
        assert row["title"] is None and row["organizer"] is None and "team only" not in r.text
    else:  # pragma: no cover - the premise of this test: see the assertion
        raise AssertionError("the planner can open the team's calendar; the test needs one that cannot")
    r = cc.post(f"{API}/calendar/maintenance", json=body)  # the other side: a site manager reads every calendar, and so the title
    assert r.status_code == 409 and r.json()["code"] == "displace_changed", r.text
    assert [(o["event_id"], o["title"]) for o in r.json()["details"]["overlaps"]] == [(held["id"], "team only")]
