"""CAL-BILL-2580 - the calendar findings of the fourth deep review of 2.57 (docs/review/DEEP-REVIEW-2572-COMMS-UTILITIES.md):

* CU4-01 binding a calendar again (after an unbind or a removed connection) imported every outside entry a second time; on Microsoft
  Arx's own entries were doubled on both sides (the marker was never asked for). Owner decision a: the imported entries stay, marked
  "no longer synchronised", and are re-linked when the same calendar is bound again; the marker is read on a full listing;
* CU4-02 one entry the provider refuses for good stopped every later push of the connection;
* CU4-03 a series deleted in Google Calendar (reported as cancelled instances only) stayed alive in Arx;
* CU4-05 a Google update replaced the whole event (guests, reminders, meeting link added in Google were lost);
* CU4-07 free / declined / working-location entries were imported as busy blocks;
* CU4-08 excluded dates of an all-day series went to Google with a time of day.

No network: provider answers are fixtures in the shapes of the providers' public documentation (Google Calendar API v3, Microsoft Graph
v1.0, RFC 5545). A lab check with a real account is listed in docs/changes/CAL-BILL-2580.md."""
from __future__ import annotations

import datetime as dt
import json

import httpx
import pytest

from smplwise.services.calendar_sync import google, ics, microsoft, registry
from smplwise.services.calendar_sync.adapter import (Binding, ConnectionInfo, ExtCalendar, ExtDeletion, ExtEvent, Health, OutEvent, PullResult, PushResult,
                                                     SyncError)
from test_calendar_sync_2300 import (API, D, T, _app, bind_cal, book, cc, connect, db, enable, ev_row, ext_events, fake, ok, room,  # noqa: F401 - fixtures
                                     setup_import, sync)

UTC = dt.timezone.utc


def map_rows(c):
    with db(c).connection() as x:
        return [dict(r) for r in x.execute("SELECT * FROM cal_sync_map ORDER BY ext_uid").fetchall()]


def unbind(c, cal):
    return ok(c.put(f"{API}/calendar/calendars/{cal['id']}/binding", json={"connection_id": None}))


def flags(c):
    return ok(c.get(f"{API}/calendar/sync/flags"))["flags"]


def _resp(body, status=200, url="https://x.test/"):
    return httpx.Response(status, json=body, request=httpx.Request("GET", url))


# ---------------------------------------------------------------- CU4-01: binding the same calendar again

def test_binding_the_same_calendar_again_relinks_the_imports_instead_of_doubling_them(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake)
    a = fake.user_create("ext-1", "ספק א", D(3, 10), D(3, 11))
    fake.user_create("ext-1", "ספק ב", D(4, 10), D(4, 11))
    assert sync(cc, cid)["created"] == 2
    unbind(cc, cal)
    rows = ext_events(cc)
    assert len(rows) == 2 and {r["sync_flag"] for r in rows} == {"unsynced"}  # kept, visibly no longer synchronised
    assert {f["flag"] for f in flags(cc)} == {"unsynced"}
    fake.user_edit("ext-1", a, title="ספק א (הוזז)", start=D(3, 12), end=D(3, 13))
    ok(bind_cal(cc, cal, cid, direction="import", detail="titles"))
    rep = sync(cc, cid)
    assert rep["created"] == 0, rep  # 2.57: four entries, the old copies tied to nothing
    rows = ext_events(cc)
    assert len(rows) == 2 and {r["sync_flag"] for r in rows} == {None}
    assert {r["title"] for r in rows} == {"ספק א (הוזז)", "ספק ב"}  # the re-linked copy takes the provider's current version
    assert len(map_rows(cc)) == 2
    fake.user_delete("ext-1", a)  # the re-linked copy follows the provider again
    assert sync(cc, cid)["cancelled"] == 1


def test_removing_the_connection_keeps_the_imports_marked_and_a_new_connection_relinks_them(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake)
    fake.user_create("ext-1", "ספק", D(3, 10), D(3, 11))
    sync(cc, cid)
    assert cc.delete(f"{API}/calendar/connections/{cid}").status_code == 204
    (row,) = ext_events(cc)
    assert row["state"] == "confirmed" and row["sync_flag"] == "unsynced"
    cid2 = connect(cc, scope="read")
    ok(bind_cal(cc, cal, cid2, direction="import", detail="titles"))
    assert sync(cc, cid2)["created"] == 0
    (row,) = ext_events(cc)
    assert row["sync_flag"] is None


def test_a_left_behind_copy_cancelled_in_arx_stays_cancelled_and_is_not_imported_again(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake)
    fake.user_create("ext-1", "ספק", D(3, 10), D(3, 11))
    sync(cc, cid)
    unbind(cc, cal)
    (row,) = ext_events(cc)
    ok(cc.post(f"{API}/calendar/events/{row['id']}/sync-resolve", json={"revision": row["revision"], "resolution": "cancel"}))
    ok(bind_cal(cc, cal, cid, direction="import", detail="titles"))
    assert sync(cc, cid)["created"] == 0
    (row,) = ext_events(cc)
    assert row["state"] == "cancelled"


def test_the_graph_full_listing_reads_the_arx_marker_once(monkeypatch):
    now = dt.datetime(2026, 11, 20, 9, 0, tzinfo=UTC)
    monkeypatch.setattr(microsoft, "CLOCK", lambda: now)
    seen: list[tuple[str, dict | None]] = []
    single = {"@odata.etag": 'W/"s"', "id": "AAMkOne", "type": "singleInstance", "subject": "ישיבה", "isAllDay": False,
              "start": {"dateTime": "2026-11-23T08:00:00.0000000", "timeZone": "UTC"}, "end": {"dateTime": "2026-11-23T09:00:00.0000000", "timeZone": "UTC"}}
    occ = {**single, "@odata.etag": 'W/"o"', "id": "AAMkOcc1", "type": "occurrence", "seriesMasterId": "AAMkMaster"}
    other = {**single, "id": "AAMkTheirs"}

    def call(provider, cid, method, url, **kw):
        seen.append((url, kw.get("params")))
        if "delta" in url:  # delta never carries the extended property (it accepts no $expand)
            return _resp({"value": [single, occ, other], "@odata.deltaLink": "https://graph.microsoft.com/v1.0/delta?x=1"})
        assert url.endswith("/events") and "singleValueExtendedProperties" in kw["params"]["$expand"] and microsoft.ARX_PROP in kw["params"]["$expand"]
        return _resp({"value": [{"id": "AAMkOne", "singleValueExtendedProperties": [{"id": microsoft.ARX_PROP, "value": "evt_one"}]},
                                {"id": "AAMkMaster", "singleValueExtendedProperties": [{"id": microsoft.ARX_PROP, "value": "evt_series"}]},
                                {"id": "AAMkTheirs"}]})

    monkeypatch.setattr(microsoft.rest, "call", call)
    b = Binding("bnd_1", "cal_1", "AAMkCal", "two_way", "titles", True)
    res = microsoft.MicrosoftAdapter().pull(ConnectionInfo("con_1", "microsoft", "x", "read_write"), b, None)
    by = {c.ext_uid: c for c in res.changes}
    assert by["AAMkOne"].arx_id == "evt_one" and by["AAMkOcc1"].arx_id == "evt_series" and by["AAMkTheirs"].arx_id is None  # 2.57: all None
    assert len(seen) == 2
    seen.clear()
    microsoft.MicrosoftAdapter().pull(ConnectionInfo("con_1", "microsoft", "x", "read_write"), b, "https://graph.microsoft.com/v1.0/delta?x=1")
    assert len(seen) == 1  # an incremental pull asks nothing more


class Listed:
    """A provider whose next pull returns exactly the queued changes (neutral values), recording what it was sent."""

    provider = "google"

    def __init__(self) -> None:
        self.changes: list = []
        self.pushes: list[tuple[str, str | None]] = []
        self.n = 0

    def health(self, connection):
        return Health("ok")

    def list_calendars(self, connection):
        return [ExtCalendar("ext-1", "Ext one", True)]

    def pull(self, connection, binding, since_token):
        ch, self.changes = self.changes, []
        self.n += 1
        return PullResult(ch, f"t{self.n}")

    def push(self, connection, binding, event, ext_uid, etag):
        self.pushes.append((event.arx_id, ext_uid))
        self.n += 1
        return PushResult(ext_uid or f"P{event.arx_id}", f"e{self.n}")

    def delete(self, connection, binding, ext_uid, etag):
        return None

    def revoke(self, connection):
        return None


@pytest.fixture()
def listed():
    p = Listed()
    registry.clear()
    registry.register("google", lambda: p)
    yield p
    registry.clear()


def test_arx_entries_with_the_marker_are_relinked_never_published_twice(cc, listed):  # noqa: F811
    enable(cc)
    cal = room(cc)
    cid = connect(cc)
    ok(bind_cal(cc, cal, cid, direction="two_way", detail="titles", dedicated=True))
    mine = ok(book(cc, cal, T(3, 10), T(3, 11)), 201)["event"]
    sync(cc, cid)
    assert listed.pushes == [(mine["id"], None)]
    unbind(cc, cal)
    ok(bind_cal(cc, cal, cid, direction="two_way", detail="titles", dedicated=True))
    listed.changes = [ExtEvent(f"P{mine['id']}", "e9", "ישיבה", D(3, 10), D(3, 11), arx_id=mine["id"])]  # what with_markers gives a Graph listing
    rep = sync(cc, cid)
    assert rep["created"] == 0 and ext_events(cc) == []
    assert listed.pushes == [(mine["id"], None)]  # no second POST


# ---------------------------------------------------------------- CU4-02: one refused entry never blocks the others

def test_one_refused_push_is_marked_and_the_rest_are_published(cc, fake):  # noqa: F811
    enable(cc)
    cal = room(cc)
    cid = connect(cc)
    ok(bind_cal(cc, cal, cid, direction="export", detail="titles"))
    evs = [ok(book(cc, cal, T(d, 10), T(d, 11), title=f"ישיבה {d}"), 201)["event"] for d in (3, 4, 5)]
    fake.fail_next("push", SyncError("bad request", code="provider_error"))  # the first planned push is refused, on every run
    rep = sync(cc, cid)
    assert rep["state"] == "ok" and rep["pushed"] == 2 and rep.get("refused") == 1, rep  # 2.57: pushed 0, the connection in error
    refused = [e for e in evs if ev_row(cc, e["id"])["sync_flag"] == "push_failed"]
    assert len(refused) == 1
    row = ev_row(cc, refused[0]["id"])
    assert json.loads(row["sync_error"])["code"] == "provider_error"
    (f,) = flags(cc)
    assert f["flag"] == "push_failed" and f["reason"] == "provider_error" and f["event_id"] == row["id"]
    n = len([c for c in fake.calls if c[0] == "push"])
    assert sync(cc, cid)["pushed"] == 0 and len([c for c in fake.calls if c[0] == "push"]) == n  # not sent again as it is
    ok(cc.post(f"{API}/calendar/events/{row['id']}/sync-resolve", json={"revision": row["revision"], "resolution": "keep"}))
    assert sync(cc, cid)["pushed"] == 1  # "keep" = one more try; it is accepted now
    row = ev_row(cc, row["id"])
    assert row["sync_flag"] is None and row["sync_error"] is None and flags(cc) == []


def test_a_refused_entry_is_sent_again_once_it_changes(cc, fake):  # noqa: F811
    enable(cc)
    cal = room(cc)
    cid = connect(cc)
    ok(bind_cal(cc, cal, cid, direction="export", detail="titles"))
    ev = ok(book(cc, cal, T(3, 10), T(3, 11)), 201)["event"]
    fake.fail_next("push", SyncError("bad request", code="provider_error"))
    assert sync(cc, cid)["pushed"] == 0
    cur = ok(cc.get(f"{API}/calendar/events/{ev['id']}"))["event"]
    ok(cc.patch(f"{API}/calendar/events/{ev['id']}", json={"revision": cur["revision"], "scope": "series", "title": "ישיבה (תוקן)"}))
    assert sync(cc, cid)["pushed"] == 1
    assert ev_row(cc, ev["id"])["sync_flag"] is None


def test_a_connection_wide_failure_still_stops_the_run(cc, fake):  # noqa: F811
    enable(cc)
    cal = room(cc)
    cid = connect(cc)
    ok(bind_cal(cc, cal, cid, direction="export", detail="titles"))
    ok(book(cc, cal, T(3, 10), T(3, 11)), 201)
    fake.fail_next("push", SyncError("down", code="provider_unavailable"))
    rep = sync(cc, cid)
    assert rep["state"] == "error" and rep["pushed"] == 0 and not rep.get("refused")
    assert flags(cc) == []  # an outage is the connection's, never the entry's


def test_graph_has_no_absolute_pattern_for_the_last_day_of_the_month():
    ev = OutEvent("evt_1", "t", D(30, 10), D(30, 11), False, "Asia/Jerusalem", rrule="FREQ=MONTHLY;BYMONTHDAY=-1")
    assert microsoft.recurrence(ev) is None  # 2.57: dayOfMonth = -1, refused by Graph (1-31) - now the first instance only
    assert microsoft.recurrence(OutEvent("evt_1", "t", D(30, 10), D(30, 11), False, "Asia/Jerusalem", rrule="FREQ=MONTHLY;BYMONTHDAY=15"))["pattern"]["dayOfMonth"] == 15


# ---------------------------------------------------------------- CU4-03: a series deleted in Google Calendar

def _g_cancelled(master, day):
    return {"kind": "calendar#event", "id": f"{master}_202611{day:02d}T160000Z", "etag": f'"c{day}"', "status": "cancelled", "recurringEventId": master,
            "originalStartTime": {"dateTime": f"2026-11-{day:02d}T18:00:00+02:00", "timeZone": "Asia/Jerusalem"}}


@pytest.mark.parametrize("master_answer,gone", [({"id": "srs1", "status": "cancelled"}, True), (None, True), ({"id": "srs1", "status": "confirmed"}, False)])
def test_google_reads_the_master_of_a_series_that_lost_instances(monkeypatch, master_answer, gone):
    gets: list[str] = []

    def call(provider, cid, method, url, **kw):
        if url.endswith("/events"):
            return _resp({"items": [_g_cancelled("srs1", 3), _g_cancelled("srs1", 10)], "nextSyncToken": "s2"})
        gets.append(url)
        return _resp(master_answer or {"error": {"code": 404}}, 200 if master_answer else 404)

    monkeypatch.setattr(google.rest, "call", call)
    b = Binding("bnd_1", "cal_1", "primary", "two_way", "titles", True)
    res = google.GoogleAdapter().pull(ConnectionInfo("con_1", "google", "x", "read_write"), b, "s1")
    assert len(gets) == 1 and gets[0].endswith("/events/srs1")  # once per series, not per instance
    whole = [c for c in res.changes if isinstance(c, ExtDeletion) and c.ext_uid == "srs1"]
    assert bool(whole) is gone  # 2.57: never - the series stayed until a full listing
    if gone:
        assert whole[0].series_uid == "srs1"  # the series itself: never read as "one occurrence"


def test_the_engine_removes_our_series_when_google_says_the_whole_series_is_gone(cc, listed):  # noqa: F811
    enable(cc)
    cal = room(cc)
    cid = connect(cc)
    ok(bind_cal(cc, cal, cid, direction="two_way", detail="titles", dedicated=True))
    ev = ok(book(cc, cal, T(3, 16), T(3, 17), title="שיעור", rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=4"), 201)["event"]
    sync(cc, cid)
    sid = f"P{ev['id']}"
    listed.changes = [ExtDeletion(f"{sid}_20261103T160000Z", sid)]
    assert sync(cc, cid)["cancelled"] == 0  # one occurrence removed: the series stays
    listed.changes = [ExtDeletion(f"{sid}_20261110T160000Z", sid), ExtDeletion(sid, sid)]  # what _series_gone adds for a deleted master
    assert sync(cc, cid)["cancelled"] == 1
    assert ev_row(cc, ev["id"])["state"] == "cancelled"


# ---------------------------------------------------------------- CU4-05 / CU4-08: what Google is sent

def test_a_google_update_is_a_patch_of_arx_fields_only(monkeypatch):
    sent: list[tuple[str, dict]] = []

    def call(provider, cid, method, url, **kw):
        sent.append((method, kw.get("json")))
        return _resp({"id": "g1", "etag": '"2"'})

    monkeypatch.setattr(google.rest, "call", call)
    b = Binding("bnd_1", "cal_1", "primary", "two_way", "titles", True)
    ev = OutEvent("evt_1", "ישיבה", D(3, 10), D(3, 11), False, "Asia/Jerusalem")
    google.GoogleAdapter().push(ConnectionInfo("con_1", "google", "x", "read_write"), b, ev, "g1", '"1"')
    method, body = sent[-1]
    assert method == "PATCH"  # 2.57: PUT - guests, reminders, a meeting link added in Google were cleared
    assert "attendees" not in body and "reminders" not in body and "conferenceData" not in body
    assert body["start"]["date"] is None and body["start"]["dateTime"].startswith("2026-11-03T12:00") and body["recurrence"] == []
    google.GoogleAdapter().push(ConnectionInfo("con_1", "google", "x", "read_write"), b, ev, None, None)
    assert sent[-1][0] == "POST" and "date" not in sent[-1][1]["start"]  # an insert carries the full body
    day = OutEvent("evt_2", "יום", D(3, 0), D(4, 0), True, "UTC")
    google.GoogleAdapter().push(ConnectionInfo("con_1", "google", "x", "read_write"), b, day, "g2", None)
    assert sent[-1][1]["start"] == {"date": "2026-11-03", "dateTime": None, "timeZone": None}


def test_an_all_day_series_excludes_dates_not_times():
    ev = OutEvent("evt_1", "חג", D(3, 0), D(4, 0), True, "Asia/Jerusalem", rrule="FREQ=WEEKLY;BYDAY=TU", exdates=("2026-11-10T00:00",))
    assert google.to_body(ev)["recurrence"] == ["RRULE:FREQ=WEEKLY;BYDAY=TU", "EXDATE;VALUE=DATE:20261110"]  # 2.57: EXDATE;TZID=...:20261110T000000
    timed = OutEvent("evt_2", "שיעור", D(3, 16), D(3, 17), False, "Asia/Jerusalem", rrule="FREQ=WEEKLY;BYDAY=TU", exdates=("2026-11-10T18:00",))
    assert google.to_body(timed)["recurrence"][1] == "EXDATE;TZID=Asia/Jerusalem:20261110T180000"


# ---------------------------------------------------------------- CU4-07: entries that occupy no time

def _g(**extra):
    return {"id": "a", "etag": "e", "summary": "s", "start": {"dateTime": "2026-11-03T10:00:00Z"}, "end": {"dateTime": "2026-11-03T11:00:00Z"}, **extra}


def test_the_adapters_read_free_declined_and_working_location_entries_as_not_busy():
    assert google.to_ext(_g(), "UTC").busy is True
    assert google.to_ext(_g(transparency="transparent"), "UTC").busy is False
    assert google.to_ext(_g(eventType="workingLocation"), "UTC").busy is False
    assert google.to_ext(_g(eventType="outOfOffice"), "UTC").busy is False
    assert google.to_ext(_g(attendees=[{"email": "x@y", "self": True, "responseStatus": "declined"}]), "UTC").busy is False
    assert google.to_ext(_g(attendees=[{"email": "x@y", "responseStatus": "declined"}, {"email": "me@y", "self": True, "responseStatus": "accepted"}]), "UTC").busy is True
    ms = {"@odata.etag": 'W/"s"', "id": "AAMk1", "subject": "x", "isAllDay": False, "start": {"dateTime": "2026-11-03T10:00:00.0000000", "timeZone": "UTC"},
          "end": {"dateTime": "2026-11-03T11:00:00.0000000", "timeZone": "UTC"}}
    assert microsoft.to_ext(ms).busy is True and microsoft.to_ext({**ms, "showAs": "busy"}).busy is True
    assert microsoft.to_ext({**ms, "showAs": "free"}).busy is False and microsoft.to_ext({**ms, "showAs": "workingElsewhere"}).busy is False
    assert microsoft.to_ext({**ms, "responseStatus": {"response": "declined"}}).busy is False
    feed = (b"BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:u1\r\nDTSTART:20261203T100000Z\r\nDTEND:20261203T110000Z\r\nSUMMARY:a\r\nEND:VEVENT\r\n"
            b"BEGIN:VEVENT\r\nUID:u2\r\nDTSTART:20261203T100000Z\r\nDTEND:20261203T110000Z\r\nSUMMARY:b\r\nTRANSP:TRANSPARENT\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n")
    evs = {e.ext_uid: e for e in ics._ext_events(ics.parse(feed), dt.datetime(2026, 11, 20, tzinfo=UTC))}
    assert evs["u1"].busy is True and evs["u2"].busy is False


def test_entries_that_occupy_no_time_are_not_imported_and_an_earlier_import_goes(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake)
    busy = fake.user_create("ext-1", "פגישה", D(3, 10), D(3, 11))
    free = fake.user_create("ext-1", "בית / משרד", D(3, 10), D(3, 11))
    fake.user_edit("ext-1", free, busy=False)
    rep = sync(cc, cid)
    assert rep["created"] == 1 and rep.get("not_busy") == 1, rep  # 2.57: two entries, flagged as a collision
    (row,) = ext_events(cc)
    assert row["source_ref"] == busy and row["sync_flag"] is None
    fake.user_edit("ext-1", busy, busy=False)  # set to "free" in the provider afterwards
    assert sync(cc, cid)["cancelled"] == 1
    assert ext_events(cc)[0]["state"] == "cancelled"


def test_arx_own_entry_marked_free_outside_is_kept(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake, direction="two_way", scope="read_write")
    mine = ok(book(cc, cal, T(3, 10), T(3, 11)), 201)["event"]
    sync(cc, cid)
    (uid,) = fake.events("ext-1")
    fake.user_edit("ext-1", uid, busy=False)
    rep = sync(cc, cid)
    assert rep["cancelled"] == 0 and ev_row(cc, mine["id"])["state"] == "confirmed"
