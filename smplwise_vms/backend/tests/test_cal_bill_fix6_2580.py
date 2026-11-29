"""CAL-BILL-FIX6-2580 - the CAL-BILL-2580 findings of the sixth deep review of 2.57, group R258B
(docs/review/DEEP-REVIEW-2574-R258B.md on origin/review/DEEP6-2574-R258B):

* R6RB-01 a delete the provider refuses was recorded on a cancelled entry, never flagged, never listed and never sent again;
* R6RB-02 removing a binding flagged EVERY imported entry (past ones too) `unsynced`, overwrote a `conflict`, and the flagged list
  (500, by start) let the real conflicts fall off;
* R6RB-04 (owner decision a) "free" is the default of Google / Outlook all-day entries: the free / busy rule applies to timed entries only;
* R6RB-05 a Google PATCH of an event deleted in Google answered 200 `cancelled` and Arx counted it as published;
* R6RB-06 the refusal record outlived its flag (a conflict on top, then "keep"): the entry was skipped by every push with no mark;
* R6RB-08 a calendar-wide 4xx marked every entry while the connection read "ok"; a create accepted without an id read as "provider_error".

No network: provider answers are fixtures in the shapes of the providers' public documentation (Google Calendar API v3, Microsoft Graph
v1.0, RFC 5545)."""
from __future__ import annotations

import datetime as dt
import json

import httpx
import pytest

from smplwise.services.calendar_sync import engine, google, ics, microsoft
from smplwise.services.calendar_sync.adapter import Binding, ConnectionInfo, OutEvent, SyncError
from test_calendar_sync_2300 import (API, D, T, _app, bind_cal, book, cc, connect, db, enable, ev_row, ext_events, fake, ok, room,  # noqa: F401 - fixtures
                                     setup_import, sync)

UTC = dt.timezone.utc
BAD = SyncError("bad request", code="provider_error")


def flags(c):
    return ok(c.get(f"{API}/calendar/sync/flags"))["flags"]


def unbind(c, cal):
    return ok(c.put(f"{API}/calendar/calendars/{cal['id']}/binding", json={"connection_id": None}))


def cancel(c, eid):
    cur = ok(c.get(f"{API}/calendar/events/{eid}"))["event"]
    ok(c.post(f"{API}/calendar/events/{eid}/cancel", json={"revision": cur["revision"], "scope": "series"}))


def resolve(c, eid, resolution):
    return ok(c.post(f"{API}/calendar/events/{eid}/sync-resolve", json={"revision": ev_row(c, eid)["revision"], "resolution": resolution}))


def calls(fake, op):  # noqa: F811
    return len([x for x in fake.calls if x[0] == op])


def map_count(c, eid):
    with db(c).connection() as x:
        return x.execute("SELECT COUNT(*) FROM cal_sync_map WHERE event_id = ?", (eid,)).fetchone()[0]


def _resp(body, status=200, url="https://x.test/"):
    return httpx.Response(status, json=body, request=httpx.Request("GET", url))


def _exported(c, fake):  # noqa: F811
    enable(c)
    cal = room(c)
    cid = connect(c)
    ok(bind_cal(c, cal, cid, direction="export", detail="titles"))
    return cal, cid


# ---------------------------------------------------------------- R6RB-01: a refused delete is marked, listed and kept for the operator

def test_a_refused_delete_is_marked_listed_and_not_resent_as_it_is(cc, fake):  # noqa: F811
    cal, cid = _exported(cc, fake)
    ev = ok(book(cc, cal, T(3, 10), T(3, 11)), 201)["event"]
    assert sync(cc, cid)["pushed"] == 1
    cancel(cc, ev["id"])
    fake.fail_next("delete", BAD)
    rep = sync(cc, cid)
    assert rep["state"] == "ok" and rep.get("refused") == 1 and rep["deleted_out"] == 0, rep
    row = ev_row(cc, ev["id"])
    assert row["state"] == "cancelled" and row["sync_flag"] == "delete_failed", row  # base: sync_flag None - nothing anywhere shows it
    assert json.loads(row["sync_error"])["op"] == "delete"
    (f,) = flags(cc)  # base: [] (a cancelled entry is never listed)
    assert f["event_id"] == ev["id"] and f["flag"] == "delete_failed" and f["reason"] == "provider_error" and f["state"] == "cancelled"
    n = calls(fake, "delete")
    sync(cc, cid)
    assert calls(fake, "delete") == n  # no retry loop of its own: not sent again as it is
    resolve(cc, ev["id"], "keep")  # "try again": one more delete on the next sync
    rep = sync(cc, cid)
    assert calls(fake, "delete") == n + 1 and rep["deleted_out"] == 1 and fake.events("ext-1") == {}
    row = ev_row(cc, ev["id"])
    assert row["sync_flag"] is None and row["sync_error"] is None and flags(cc) == [] and map_count(cc, ev["id"]) == 0


def test_stop_trying_a_refused_delete_forgets_the_outside_copy(cc, fake):  # noqa: F811
    cal, cid = _exported(cc, fake)
    ev = ok(book(cc, cal, T(3, 10), T(3, 11)), 201)["event"]
    sync(cc, cid)
    cancel(cc, ev["id"])
    fake.fail_next("delete", BAD)
    sync(cc, cid)
    assert ev_row(cc, ev["id"])["sync_flag"] == "delete_failed"
    n = calls(fake, "delete")
    out = resolve(cc, ev["id"], "cancel")
    assert out["state"] == "cancelled" and out["sync_flag"] is None
    sync(cc, cid)
    assert calls(fake, "delete") == n and map_count(cc, ev["id"]) == 0 and flags(cc) == []  # the operator removes it outside by hand
    assert len(fake.events("ext-1")) == 1


# ---------------------------------------------------------------- R6RB-02: unlinking marks only what still matters, conflicts first

def test_unlinking_marks_only_current_entries_keeps_a_conflict_and_lists_conflicts_first(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake)  # the route clock: 2026-10-05 09:00 UTC
    past = fake.user_create("ext-1", "עבר", D(20, 10, month=9), D(20, 11, month=9))
    soon = fake.user_create("ext-1", "בקרוב", D(6, 10, month=10), D(6, 11, month=10))
    mine = ok(book(cc, cal, T(10, 10), T(10, 11), title="שלי"), 201)["event"]
    clash = fake.user_create("ext-1", "חיצוני", D(10, 10), D(10, 11))
    sync(cc, cid)
    by = {r["source_ref"]: r for r in ext_events(cc)}
    assert by[clash]["sync_flag"] == "conflict" and by[past]["state"] == "confirmed"
    unbind(cc, cal)
    by = {r["source_ref"]: r for r in ext_events(cc)}
    assert by[past]["sync_flag"] is None  # base: 'unsynced' - an entry that ended needs no decision
    assert by[soon]["sync_flag"] == "unsynced"
    assert by[clash]["sync_flag"] == "conflict"  # base: overwritten with 'unsynced'
    got = [(f["title"], f["flag"]) for f in flags(cc)]
    assert sorted(got[:2]) == [("חיצוני", "conflict"), ("שלי", "conflict")] and got[2:] == [("בקרוב", "unsynced")], got  # base: by start - 'unsynced' first
    assert ev_row(cc, mine["id"])["sync_flag"] == "conflict"


def test_removing_a_connection_marks_only_current_entries(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake)
    past = fake.user_create("ext-1", "עבר", D(1, 10, month=10), D(1, 11, month=10))
    later = fake.user_create("ext-1", "אחר כך", D(3, 10), D(3, 11))
    sync(cc, cid)
    assert cc.delete(f"{API}/calendar/connections/{cid}").status_code == 204
    by = {r["source_ref"]: r["sync_flag"] for r in ext_events(cc)}
    assert by == {past: None, later: "unsynced"}, by


def test_the_flag_list_keeps_decisions_ahead_of_a_long_unsynced_tail(cc, fake, monkeypatch):  # noqa: F811
    from smplwise.services import calendar_sync_store as store

    monkeypatch.setattr(store, "FLAGGED_CAP", 3)
    cal, cid = setup_import(cc, fake)
    for d in (6, 7, 8, 9):
        fake.user_create("ext-1", f"יום {d}", D(d, 10, month=10), D(d, 11, month=10))
    ok(book(cc, cal, T(20, 10), T(20, 11), title="שלי"), 201)
    fake.user_create("ext-1", "חיצוני", D(20, 10), D(20, 11))
    sync(cc, cid)
    unbind(cc, cal)
    assert [f["flag"] for f in flags(cc)] == ["conflict", "conflict", "unsynced"]  # base: the cap held only 'unsynced' entries


# ---------------------------------------------------------------- R6RB-04 (decision a): the free / busy rule for timed entries only

def test_all_day_entries_marked_free_are_imported_as_before():
    timed = {"id": "a", "etag": "e", "summary": "s", "start": {"dateTime": "2026-11-03T10:00:00Z"}, "end": {"dateTime": "2026-11-03T11:00:00Z"}}
    day = {"id": "b", "etag": "e", "summary": "האולם סגור", "start": {"date": "2026-11-03"}, "end": {"date": "2026-11-04"}}
    assert google.to_ext({**timed, "transparency": "transparent"}, "Asia/Jerusalem").busy is False
    assert google.to_ext({**day, "transparency": "transparent"}, "Asia/Jerusalem").busy is True  # base: False - a closure was dropped
    assert google.to_ext({**day, "eventType": "workingLocation"}, "Asia/Jerusalem").busy is False  # the type rule is not free / busy
    ms = {"@odata.etag": 'W/"s"', "id": "AAMk1", "subject": "x", "isAllDay": False, "showAs": "free",
          "start": {"dateTime": "2026-11-03T10:00:00.0000000", "timeZone": "UTC"}, "end": {"dateTime": "2026-11-03T11:00:00.0000000", "timeZone": "UTC"}}
    ms_day = {**ms, "isAllDay": True, "start": {"dateTime": "2026-11-03T00:00:00.0000000", "timeZone": "UTC"},
              "end": {"dateTime": "2026-11-04T00:00:00.0000000", "timeZone": "UTC"}}
    assert microsoft.to_ext(ms, "Asia/Jerusalem").busy is False
    assert microsoft.to_ext(ms_day, "Asia/Jerusalem").busy is True  # base: False
    assert microsoft.to_ext({**ms_day, "responseStatus": {"response": "declined"}}, "Asia/Jerusalem").busy is False  # declined stays not busy
    feed = (b"BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:u1\r\nDTSTART;VALUE=DATE:20261203\r\nDTEND;VALUE=DATE:20261204\r\nSUMMARY:holiday\r\n"
            b"TRANSP:TRANSPARENT\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:u2\r\nDTSTART:20261203T100000Z\r\nDTEND:20261203T110000Z\r\nSUMMARY:b\r\n"
            b"TRANSP:TRANSPARENT\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n")
    evs = {e.ext_uid: e for e in ics._ext_events(ics.parse(feed), dt.datetime(2026, 11, 20, tzinfo=UTC))}
    assert evs["u1"].busy is True and evs["u2"].busy is False  # base: u1 False


def test_an_entry_removed_for_occupying_no_time_says_why_in_the_audit(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake)
    uid = fake.user_create("ext-1", "פגישה", D(3, 10), D(3, 11))
    sync(cc, cid)
    fake.user_edit("ext-1", uid, busy=False)
    assert sync(cc, cid)["cancelled"] == 1
    with db(cc).connection() as x:
        reasons = [r[0] for r in x.execute("SELECT reason FROM audit_log WHERE action = 'calendar.sync.cancel'").fetchall()]
    assert reasons == ["not_busy"], reasons  # base: [None]


# ---------------------------------------------------------------- R6RB-05: a patch answered "cancelled" is inserted again

def test_a_google_patch_of_an_event_deleted_in_google_inserts_it_again(monkeypatch):
    sent: list[str] = []

    def call(provider, cid, method, url, **kw):
        sent.append(method)
        if method == "PATCH":
            return _resp({"id": "g1", "etag": '"2"', "status": "cancelled"})
        return _resp({"id": "g2", "etag": '"1"', "status": "confirmed"})

    monkeypatch.setattr(google.rest, "call", call)
    b = Binding("bnd_1", "cal_1", "primary", "export", "titles", False)
    res = google.GoogleAdapter().push(ConnectionInfo("con_1", "google", "x", "read_write"), b, OutEvent("evt_1", "ישיבה", D(3, 10), D(3, 11), False, "Asia/Jerusalem"),
                                      "g1", '"1"')
    assert sent == ["PATCH", "POST"] and res.ext_uid == "g2", (sent, res)  # base: ['PATCH'], counted as published while deleted in Google


def test_a_google_patch_of_a_live_event_is_one_call(monkeypatch):
    sent: list[str] = []

    def call(provider, cid, method, url, **kw):
        sent.append(method)
        return _resp({"id": "g1", "etag": '"2"', "status": "confirmed"})

    monkeypatch.setattr(google.rest, "call", call)
    b = Binding("bnd_1", "cal_1", "primary", "export", "titles", False)
    res = google.GoogleAdapter().push(ConnectionInfo("con_1", "google", "x", "read_write"), b, OutEvent("evt_1", "ישיבה", D(3, 10), D(3, 11), False, "Asia/Jerusalem"),
                                      "g1", '"1"')
    assert sent == ["PATCH"] and res.ext_uid == "g1"


# ---------------------------------------------------------------- R6RB-06: the refusal record never outlives a visible flag

def test_a_conflict_on_a_refused_entry_is_kept_and_keep_publishes_it_again(cc, fake):  # noqa: F811
    cal, cid = setup_import(cc, fake, direction="two_way", scope="read_write")
    mine = ok(book(cc, cal, T(3, 10), T(3, 11), title="שלי"), 201)["event"]
    fake.user_create("ext-1", "חיצוני", D(3, 10), D(3, 11))
    fake.fail_next("push", BAD)  # the pull flags the collision, then the push of `mine` is refused in the same run
    sync(cc, cid)
    row = ev_row(cc, mine["id"])
    assert row["sync_flag"] == "conflict" and json.loads(row["sync_error"])["code"] == "provider_error", row  # base: push_failed (downgraded)
    n = calls(fake, "push")
    sync(cc, cid)
    assert calls(fake, "push") == n  # visibly flagged: not sent again as it is
    resolve(cc, mine["id"], "keep")
    rep = sync(cc, cid)
    assert rep["pushed"] == 1, rep  # base: 0 - the flag was gone, the record stayed, the entry was skipped for good
    assert ev_row(cc, mine["id"])["sync_error"] is None


def test_a_refusal_record_without_a_flag_is_tried_again(cc, fake):  # noqa: F811
    cal, cid = _exported(cc, fake)
    ev = ok(book(cc, cal, T(3, 10), T(3, 11)), 201)["event"]
    fake.fail_next("push", BAD)
    sync(cc, cid)
    assert ev_row(cc, ev["id"])["sync_flag"] == "push_failed"
    with db(cc).connection() as x:  # what `refresh_flags` / a 2.57 "keep" leave behind: the flag cleared, the record not
        x.execute("UPDATE cal_events SET sync_flag = NULL WHERE id = ?", (ev["id"],))
    assert sync(cc, cid)["pushed"] == 1  # base: 0, with no mark anywhere


# ---------------------------------------------------------------- R6RB-08: a calendar-wide refusal is the connection's

def test_the_same_refusal_for_every_entry_fails_the_run_and_marks_none(cc, fake):  # noqa: F811
    cal, cid = _exported(cc, fake)
    evs = [ok(book(cc, cal, T(d, 10), T(d, 11), title=f"ישיבה {d}"), 201)["event"] for d in (3, 4, 5, 6, 9, 10)]
    fake.fail_next("push", BAD, times=engine.REFUSALS_STOP)
    rep = sync(cc, cid)
    assert rep["state"] == "error" and rep["code"] == "provider_error" and rep["pushed"] == 0, rep  # base: state ok, 5 entries push_failed
    assert all(ev_row(cc, e["id"])["sync_flag"] is None for e in evs) and flags(cc) == []
    assert calls(fake, "push") == engine.REFUSALS_STOP  # the run stopped there
    with db(cc).connection() as x:
        x.execute("UPDATE cal_connections SET next_sync_at = NULL")
    assert sync(cc, cid)["pushed"] == len(evs)  # the next run (the provider answers again) publishes them all


def test_fewer_refusals_or_one_accepted_entry_stay_per_entry(cc, fake):  # noqa: F811
    cal, cid = _exported(cc, fake)
    for d in (3, 4, 5, 6, 9, 10):
        ok(book(cc, cal, T(d, 10), T(d, 11), title=f"ישיבה {d}"), 201)
    fake.fail_next("push", BAD, times=engine.REFUSALS_STOP - 1)
    rep = sync(cc, cid)
    assert rep["state"] == "ok" and rep.get("refused") == engine.REFUSALS_STOP - 1 and rep["pushed"] == 2, rep
    assert len(flags(cc)) == engine.REFUSALS_STOP - 1


@pytest.mark.parametrize("adapter", ["google", "microsoft"])
def test_a_create_accepted_without_an_id_has_its_own_reason(monkeypatch, adapter):
    mod = google if adapter == "google" else microsoft
    monkeypatch.setattr(mod.rest, "call", lambda *a, **kw: _resp({"etag": '"1"'}))
    b = Binding("bnd_1", "cal_1", "primary", "export", "titles", False)
    ad = google.GoogleAdapter() if adapter == "google" else microsoft.MicrosoftAdapter()
    with pytest.raises(SyncError) as e:
        ad.push(ConnectionInfo("con_1", adapter, "x", "read_write"), b, OutEvent("evt_1", "ישיבה", D(3, 10), D(3, 11), False, "Asia/Jerusalem"), None, None)
    assert e.value.code == "provider_answer_unreadable"  # base: provider_error - "refused", and "keep" posted it a second time unseen
    assert e.value.code in engine.EVENT_REFUSALS  # isolated on the entry (never a connection failure whose retry posts it every run)
