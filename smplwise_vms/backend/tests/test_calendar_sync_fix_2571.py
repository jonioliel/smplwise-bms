"""FIX-CAL3-2571 - calendar findings of the third deep review of 2.57 (docs/review/DEEP-REVIEW-2571-COMMS-UTILITIES.md):

* CU3-01 a series re-linked from ONE listed instance of a full listing was judged "not listed" a few lines later and cancelled;
* CU3-02 a series the provider cannot express (Graph: "the first Tuesday of the month") goes out as one plain event; once that event is
  older than the listing window a full re-sync cancelled the whole series - and deleting that one event cancelled it too;
* CU3-05 iCal import read unknown zone names (Outlook's Windows names), floating times and all-day dates as UTC, silently;
* CU3-11 a series deleted in Outlook arrives as removed occurrences (no series id): Arx never learnt of it incrementally;
* CU3-12 the series re-link replaced a known link with a second copy's series id;
* CU3-13 a pause during a running sync kept the state, but the run still applied its pull and sent its pushes.

No network: provider answers are fixtures in the documented shapes (Google `events.list?singleEvents=true`, Graph `calendarView/delta`,
an Outlook-published iCal feed); the iCal feed is served through the `ics.FETCH` seam."""
from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

from smplwise.services import calendar_sync_store as store
from smplwise.services.calendar import model
from smplwise.services.calendar_sync import credentials, engine, ics, microsoft, registry
from smplwise.services.calendar_sync.adapter import OutEvent
from test_calendar_sync_2300 import (API, NOW, D, T, _app, book, cc, conn_row, db, enable, ev_row, ext_events, fake, ok, room, sync)  # noqa: F401 - fixtures
from test_calendar_sync_fix_2570 import g_instance, hooked, map_rows, ms_occurrence, scripted, series_on_two_way, two_way  # noqa: F401 - fixtures

UTC = dt.timezone.utc


def drop_token(c):
    """The binding's sync token is gone (Graph forgot the delta state, a recreated binding): the next pull is a FULL listing."""
    with db(c).connection() as x:
        x.execute("UPDATE cal_sync_bindings SET sync_token_sealed = NULL")


def token_of(c):
    with db(c).connection() as x:
        return x.execute("SELECT sync_token_sealed FROM cal_sync_bindings").fetchone()[0]


# ---------------------------------------------------------------- CU3-01: one listed instance re-links the series - and keeps it

def test_one_listed_instance_relinks_a_recreated_series_and_never_cancels_it(cc, scripted):  # noqa: F811
    sc = scripted("google", "srs1")
    cal, cid, ev = series_on_two_way(cc, sc)
    with db(cc).connection() as x:  # the binding was recreated: no map row, no token
        x.execute("DELETE FROM cal_sync_map")
    drop_token(cc)
    sc.items = [g_instance("srs1", 24, ev["id"])]  # only the last occurrence is still in the provider's window
    rep = sync(cc, cid)
    assert rep["cancelled"] == 0, rep
    assert ev_row(cc, ev["id"])["state"] == "confirmed"
    assert [(m["event_id"], m["ext_uid"]) for m in map_rows(cc)] == [(ev["id"], "srs1")]


def test_one_listed_instance_repairs_a_2_56_row_and_never_cancels_it(cc, scripted):  # noqa: F811
    sc = scripted("google", "srs1")
    cal, cid, ev = series_on_two_way(cc, sc)
    with db(cc).connection() as x:  # the state 2.56 left behind, and the delta state is lost before an incremental pull repaired it
        x.execute("UPDATE cal_sync_map SET ext_uid = 'srs1_20261124T160000Z'")
    drop_token(cc)
    sc.items = [g_instance("srs1", 3, ev["id"])]
    rep = sync(cc, cid)
    assert rep["cancelled"] == 0, rep
    assert ev_row(cc, ev["id"])["state"] == "confirmed"
    assert [(m["event_id"], m["ext_uid"]) for m in map_rows(cc)] == [(ev["id"], "srs1")]


def test_control_two_listed_instances_keep_the_series(cc, scripted):  # noqa: F811
    sc = scripted("google", "srs1")
    cal, cid, ev = series_on_two_way(cc, sc)
    with db(cc).connection() as x:
        x.execute("DELETE FROM cal_sync_map")
    drop_token(cc)
    sc.items = [g_instance("srs1", d, ev["id"]) for d in (17, 24)]
    assert sync(cc, cid)["cancelled"] == 0
    assert ev_row(cc, ev["id"])["state"] == "confirmed"


# ---------------------------------------------------------------- CU3-02: a series that is one plain event at the provider

def test_a_series_sent_as_its_first_instance_survives_a_full_resync_after_the_window_moved(cc, fake):  # noqa: F811
    fake.series_as_first_instance = True  # what Graph does with "the first Tuesday of the month": one event at 3.11
    cal, cid = two_way(cc)
    ev = ok(book(cc, cal, T(3, 16), T(3, 17), title="ועד חודשי", rrule="FREQ=MONTHLY;BYDAY=1TU;COUNT=12"), 201)["event"]
    assert sync(cc, cid)["pushed"] == 1
    (uid,) = fake.events("ext-1")
    cc.clock["now"] = later = D(20, 9, month=12)  # the one event is now older than the 30 days Graph lists back
    fake.invalidate_tokens("ext-1")
    fake.window = (later - dt.timedelta(days=30), later + dt.timedelta(days=400))
    rep = sync(cc, cid)
    assert rep["resync"] == 1 and rep["cancelled"] == 0 and rep["flagged"] == 0, rep
    row = ev_row(cc, ev["id"])
    assert row["state"] == "confirmed" and row["sync_flag"] is None and row["rrule"]
    assert [(m["event_id"], m["ext_uid"]) for m in map_rows(cc)] == [(ev["id"], uid)]  # the series keeps its identity (its link)


def test_deleting_the_stand_in_event_flags_the_series_and_never_cancels_it(cc, fake):  # noqa: F811
    fake.series_as_first_instance = True
    cal, cid = two_way(cc)
    ev = ok(book(cc, cal, T(3, 16), T(3, 17), title="ועד חודשי", rrule="FREQ=MONTHLY;BYDAY=1TU;COUNT=12"), 201)["event"]
    sync(cc, cid)
    (uid,) = fake.events("ext-1")
    fake.user_delete("ext-1", uid)  # deleted in Outlook: that was only the first meeting Outlook knew of
    rep = sync(cc, cid)
    assert rep["cancelled"] == 0 and rep["flagged"] == 1, rep
    row = ev_row(cc, ev["id"])
    assert row["state"] == "confirmed" and row["sync_flag"] == "deleted_external"  # a human decides (keep re-publishes, cancel cancels)


def test_control_a_real_provider_series_deleted_outside_is_still_cancelled(cc, fake):  # noqa: F811
    cal, cid = two_way(cc)
    ev = ok(book(cc, cal, T(3, 16), T(3, 17), rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=4"), 201)["event"]
    sync(cc, cid)
    (uid,) = fake.events("ext-1")
    fake.user_delete("ext-1", uid)  # the series master itself (a provider that holds the series)
    assert sync(cc, cid)["cancelled"] == 1
    assert ev_row(cc, ev["id"])["state"] == "cancelled"


def test_the_microsoft_adapter_says_which_rules_go_out_as_one_event():
    def out(rule):
        return OutEvent("evt_1", "x", dt.datetime(2026, 11, 3, 14, 0, tzinfo=UTC), dt.datetime(2026, 11, 3, 15, 0, tzinfo=UTC), False, "Asia/Jerusalem", rrule=rule)
    ad = microsoft.MicrosoftAdapter()
    assert ad.sends_series(out(None)) and ad.sends_series(out("FREQ=WEEKLY;BYDAY=TU")) and ad.sends_series(out("FREQ=MONTHLY;BYMONTHDAY=3"))
    assert not ad.sends_series(out("FREQ=MONTHLY;BYDAY=1TU"))  # recurrence() has no Graph pattern: the first instance only
    assert not ad.sends_series(out("FREQ=YEARLY;BYDAY=-1FR"))
    assert not ad.sends_series(out("FREQ=MONTHLY;BYMONTHDAY=1,15"))  # recurrence() raises: never "a series"


# ---------------------------------------------------------------- CU3-11: a series deleted in Outlook (removed occurrences only)

def test_removed_graph_occurrences_lead_to_a_full_listing_that_finds_the_series_gone(cc, scripted):  # noqa: F811
    sc = scripted("google", "AAMkMaster")
    sc.provider = "microsoft"  # Graph-shaped fixtures through the real microsoft.to_ext
    cal, cid, ev = series_on_two_way(cc, sc)
    sc.items = [ms_occurrence("AAMkMaster", d) for d in (3, 10, 17, 24)]
    sync(cc, cid)
    sc.items = [{"id": f"AAMkOcc{d}", "@removed": {"reason": "deleted"}} for d in (3, 10, 17, 24)]  # what delta says of a deleted series
    rep = sync(cc, cid)
    assert rep["cancelled"] == 0 and rep.get("relist_next") == 1, rep  # not proof enough: the next pull lists the window whole
    assert token_of(cc) is None
    sc.items = []  # the full listing: no occurrence of the series is left
    rep = sync(cc, cid)
    assert rep["cancelled"] == 1, rep
    assert ev_row(cc, ev["id"])["state"] == "cancelled"


def test_control_one_removed_graph_occurrence_keeps_the_series(cc, scripted):  # noqa: F811
    sc = scripted("google", "AAMkMaster")
    sc.provider = "microsoft"
    cal, cid, ev = series_on_two_way(cc, sc)
    sc.items = [ms_occurrence("AAMkMaster", d) for d in (3, 10, 17, 24)]
    sync(cc, cid)
    sc.items = [{"id": "AAMkOcc24", "@removed": {"reason": "deleted"}}]
    sync(cc, cid)
    sc.items = [ms_occurrence("AAMkMaster", d) for d in (3, 10, 17)]  # the full listing still holds the series
    rep = sync(cc, cid)
    assert rep["cancelled"] == 0, rep
    assert ev_row(cc, ev["id"])["state"] == "confirmed" and token_of(cc) is not None


# ---------------------------------------------------------------- CU3-12: a second copy of the series never replaces the known link

def test_a_second_series_with_our_marker_never_replaces_the_series_link(cc, scripted):  # noqa: F811
    sc = scripted("google", "srs1")
    cal, cid, ev = series_on_two_way(cc, sc)
    sc.items = [g_instance("srs1", 3, ev["id"])]
    sync(cc, cid)
    sc.items = [g_instance("srs2", d, ev["id"]) for d in (3, 10)]  # a duplicated series at the provider keeps the private marker
    rep = sync(cc, cid)
    assert rep["created"] == 0, rep
    assert [(m["event_id"], m["ext_uid"]) for m in map_rows(cc)] == [(ev["id"], "srs1")]
    sc.items = [g_instance("srs1", 10, ev["id"])]  # the link does not flip back and forth either
    sync(cc, cid)
    assert [m["ext_uid"] for m in map_rows(cc)] == ["srs1"]


# ---------------------------------------------------------------- CU3-13: a pause stops the run in flight

def test_a_pause_while_the_pull_is_on_its_way_applies_nothing(cc, hooked):  # noqa: F811
    cal, cid = two_way(cc)
    hooked.user_create("ext-1", "א", D(3, 10), D(3, 11))
    ok(book(cc, cal, T(4, 10), T(4, 11)), 201)

    def pause():
        with db(cc).connection() as x:
            store.set_connection_state(x, cid, "paused", None)
    hooked.on_pull = pause
    rep = engine.run_connection(db(cc), cc.settings_obj.data_dir, cid, NOW)
    assert rep.get("skipped") == "paused" and rep["state"] == "paused" and rep["created"] == 0 and rep["pushed"] == 0, rep
    assert ext_events(cc) == [] and hooked.pushed == {}
    assert conn_row(cc, cid)["state"] == "paused"


def test_a_pause_between_two_pushes_stops_the_rest_and_keeps_what_went_out(cc, hooked):  # noqa: F811
    cal, cid = two_way(cc)
    for d in (3, 4, 5):
        ok(book(cc, cal, T(d, 10), T(d, 11)), 201)

    def pause_once():
        if not hooked.pushed:
            with db(cc).connection() as x:
                store.set_connection_state(x, cid, "paused", None)  # the owner pauses while the first push is in flight
    hooked.on_push = pause_once
    rep = engine.run_connection(db(cc), cc.settings_obj.data_dir, cid, NOW)
    assert rep.get("skipped") == "paused" and rep["pushed"] == 1 and rep["state"] == "paused", rep
    assert len(hooked.pushed) == 1
    with db(cc).connection() as x:
        assert x.execute("SELECT COUNT(*) FROM cal_sync_map").fetchone()[0] == 1  # the push that went out is recorded
        store.set_connection_state(x, cid, "ok", None)  # resumed
    hooked.on_push = None
    rep = engine.run_connection(db(cc), cc.settings_obj.data_dir, cid, NOW)
    assert rep["pushed"] == 2 and rep["state"] == "ok", rep  # the rest goes out, the first is not sent twice
    assert len(hooked.pushed) == 3


# ---------------------------------------------------------------- CU3-05: iCal zones, floating times and all-day dates

OUTLOOK = (b"BEGIN:VCALENDAR\r\nMETHOD:PUBLISH\r\nPRODID:Microsoft Exchange Server 2010\r\nVERSION:2.0\r\n"
           b"BEGIN:VTIMEZONE\r\nTZID:Israel Standard Time\r\nBEGIN:STANDARD\r\nDTSTART:16010101T020000\r\nTZOFFSETFROM:+0300\r\nTZOFFSETTO:+0200\r\n"
           b"RRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=-1SU;BYMONTH=10\r\nEND:STANDARD\r\nBEGIN:DAYLIGHT\r\nDTSTART:16010101T020000\r\nTZOFFSETFROM:+0200\r\n"
           b"TZOFFSETTO:+0300\r\nRRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=-1FR;BYMONTH=3\r\nEND:DAYLIGHT\r\nEND:VTIMEZONE\r\n"
           b"BEGIN:VEVENT\r\nUID:win@x\r\nSUMMARY:meeting\r\nDTSTART;TZID=Israel Standard Time:20261201T100000\r\nDTEND;TZID=Israel Standard Time:20261201T110000\r\nEND:VEVENT\r\n"
           b"BEGIN:VEVENT\r\nUID:float@x\r\nSUMMARY:floating\r\nDTSTART:20261202T090000\r\nDTEND:20261202T100000\r\nEND:VEVENT\r\n"
           b"BEGIN:VEVENT\r\nUID:day@x\r\nSUMMARY:all day\r\nDTSTART;VALUE=DATE:20261205\r\nDTEND;VALUE=DATE:20261206\r\nEND:VEVENT\r\n"
           b"BEGIN:VEVENT\r\nUID:odd@x\r\nSUMMARY:odd zone\r\nDTSTART;TZID=Customized Time Zone:20261203T100000\r\nDTEND;TZID=Customized Time Zone:20261203T110000\r\n"
           b"END:VEVENT\r\n"
           b"BEGIN:VEVENT\r\nUID:quoted@x\r\nSUMMARY:quoted\r\nDTSTART;TZID=\"(UTC+02:00) Jerusalem\":20261204T100000\r\n"
           b"DTEND;TZID=\"(UTC+02:00) Jerusalem\":20261204T110000\r\nEND:VEVENT\r\n"
           b"BEGIN:VEVENT\r\nUID:path@x\r\nSUMMARY:path\r\nDTSTART;TZID=/mozilla.org/20050126_1/Asia/Jerusalem:20261020T100000\r\n"
           b"DTEND;TZID=/mozilla.org/20050126_1/Asia/Jerusalem:20261020T110000\r\nEND:VEVENT\r\n"
           b"END:VCALENDAR\r\n")


def at(d, h, m=0, month=12):
    return dt.datetime(2026, month, d, h, m, tzinfo=UTC)


def test_an_outlook_feed_is_read_in_the_zones_it_names_and_the_installations_zone():
    unknown: set[str] = set()
    evs = {e.ext_uid: e for e in ics.events_of(OUTLOOK, dt.datetime(2026, 10, 5, 9, 0, tzinfo=UTC), "Asia/Jerusalem", unknown)}
    assert evs["win@x"].start == at(1, 8) and evs["win@x"].tz == "Asia/Jerusalem"  # 10:00 Israel winter time, not 10:00 UTC
    assert evs["float@x"].start == at(2, 7)  # floating, no X-WR-TIMEZONE: the installation's 09:00
    day = evs["day@x"]
    assert day.all_day and day.start == at(4, 22) and day.end == at(5, 22)  # 5.12 from local midnight to local midnight
    assert day.start.astimezone(ZoneInfo("Asia/Jerusalem")).strftime("%Y-%m-%d %H:%M") == "2026-12-05 00:00"
    assert evs["odd@x"].start == at(3, 8)  # a name nobody knows: read in the installation's zone ...
    assert evs["quoted@x"].start == at(4, 8)  # a quoted TZID with ":" is no longer dropped
    assert evs["path@x"].start == dt.datetime(2026, 10, 20, 7, 0, tzinfo=UTC)  # a path-prefixed IANA name (summer time)
    assert unknown == {"Customized Time Zone", "(UTC+02:00) Jerusalem"}  # ... and said


def test_the_feed_zone_still_wins_for_floating_times_and_all_day_stays_a_local_date():
    body = (b"BEGIN:VCALENDAR\r\nX-WR-TIMEZONE:America/New_York\r\n"
            b"BEGIN:VEVENT\r\nUID:f@x\r\nDTSTART:20261202T090000\r\nDTEND:20261202T100000\r\nSUMMARY:f\r\nEND:VEVENT\r\n"
            b"BEGIN:VEVENT\r\nUID:d@x\r\nDTSTART;VALUE=DATE:20261205\r\nSUMMARY:d\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n")
    evs = {e.ext_uid: e for e in ics.events_of(body, dt.datetime(2026, 10, 5, 9, 0, tzinfo=UTC), "Asia/Jerusalem")}
    assert evs["f@x"].start == at(2, 14)  # 09:00 in the feed's declared zone
    assert evs["d@x"].start == at(4, 22) and evs["d@x"].tz == "Asia/Jerusalem"  # the date, in the installation's zone


def test_every_windows_zone_name_resolves_to_a_zone():
    from smplwise.services.calendar_sync import windows_zones  # noqa: PLC0415 - new in this row (the file must load at the base for the BEFORE run)

    missing = [w for w, cands in windows_zones.WINDOWS_TO_IANA.items() if windows_zones.resolve(w) is None]
    assert missing == [], missing
    assert windows_zones.resolve("israel standard time").key == "Asia/Jerusalem"  # Outlook's casing varies
    assert windows_zones.resolve("Asia/Jerusalem").key == "Asia/Jerusalem"
    assert windows_zones.resolve("Customized Time Zone") is None and windows_zones.resolve("Asia") is None and windows_zones.resolve("") is None


def test_an_outlook_feed_through_the_sync_stores_local_times_and_reports_the_unknown_zone(cc, monkeypatch):  # noqa: F811
    monkeypatch.setattr(ics, "FETCH", lambda url: OUTLOOK)
    monkeypatch.setattr(ics, "CLOCK", lambda: NOW)
    registry.clear()
    registry.install_builtin()
    credentials.RUNTIME.configure(cc.app.state.db, cc.settings_obj.data_dir)
    try:
        enable(cc)
        cid = ok(cc.post(f"{API}/calendar/connections", json={"provider": "ics_in", "label": "Outlook", "scope": "read"}), 201)["connection"]["id"]
        ok(cc.put(f"{API}/calendar/connections/{cid}/feed", json={"url": "https://outlook.example.com/owa/calendar/abc/calendar.ics"}))
        cal = room(cc)
        ok(cc.put(f"{API}/calendar/calendars/{cal['id']}/binding", json={"connection_id": cid, "external_calendar_ref": "feed", "direction": "import", "detail": "titles"}))
        rep = sync(cc, cid)
        assert rep["state"] == "ok" and rep["created"] == 6, rep
        assert rep["warnings"] == ["tz_unknown:(UTC+02:00) Jerusalem", "tz_unknown:Customized Time Zone"], rep
        rows = {e["title"]: e for e in ext_events(cc)}
        assert model.parse_utc(rows["meeting"]["starts_at"], "s") == at(1, 8) and rows["meeting"]["local_start"] == "2026-12-01T10:00"
        assert rows["all day"]["all_day"] == 1 and rows["all day"]["local_start"] == "2026-12-05T00:00"
        assert rows["floating"]["local_start"] == "2026-12-02T09:00"
        with db(cc).connection() as x:
            a = x.execute("SELECT reason, details_json FROM audit_log WHERE action = 'calendar.sync.warning'").fetchall()
        assert len(a) == 1 and a[0][0] == "tz_unknown" and "Customized Time Zone" in a[0][1] and "abc" not in a[0][1]
    finally:
        registry.clear()


# ---------------------------------------------------------------- fourth review (DEEP-REVIEW-2572-COMMS-UTILITIES): the costs of the fixes above

def test_cu4_13_the_echo_of_a_deletion_arx_sent_never_forces_a_full_listing(cc, fake):  # noqa: F811
    cal, cid = two_way(cc)
    ok(book(cc, cal, T(3, 16), T(3, 17), rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=4"), 201)  # the binding holds a series of ours
    single = ok(book(cc, cal, T(4, 10), T(4, 11)), 201)["event"]
    assert sync(cc, cid)["pushed"] == 2
    cur = ok(cc.get(f"{API}/calendar/events/{single['id']}"))["event"]
    ok(cc.post(f"{API}/calendar/events/{single['id']}/cancel", json={"revision": cur["revision"], "scope": "series"}))
    assert sync(cc, cid)["deleted_out"] == 1  # Arx deletes it at the provider ...
    rep = sync(cc, cid)  # ... and the provider reports that id removed at the next pull
    assert rep["pulled"] == 1 and "relist_next" not in rep and "relist_deferred" not in rep, rep
    assert token_of(cc) is not None


def test_cu4_13_unknown_removals_ask_for_a_full_listing_at_most_once_an_hour_and_never_forget_it(cc, fake):  # noqa: F811
    cal, cid = two_way(cc)
    ok(book(cc, cal, T(3, 16), T(3, 17), rrule="FREQ=WEEKLY;BYDAY=TU;COUNT=4"), 201)
    sync(cc, cid)

    def someone_elses_entry_comes_and_goes():  # a lively shared calendar: created and deleted between two pulls
        fake.user_delete("ext-1", fake.user_create("ext-1", "זר", D(6, 10), D(6, 11)))
    someone_elses_entry_comes_and_goes()
    assert sync(cc, cid).get("relist_next") == 1 and token_of(cc) is None
    sync(cc, cid)  # the full listing
    someone_elses_entry_comes_and_goes()
    rep = sync(cc, cid)
    assert rep.get("relist_deferred") == 1 and "relist_next" not in rep and token_of(cc) is not None, rep  # too soon: kept for later
    cc.clock["now"] = NOW + dt.timedelta(minutes=61)
    rep = sync(cc, cid)  # nothing new removed - the deferred listing is due now
    assert rep.get("relist_next") == 1 and token_of(cc) is None, rep


def test_cu4_14_an_unknown_zone_in_a_feed_that_changes_every_download_is_audited_once_a_day(cc, monkeypatch):  # noqa: F811
    n = {"i": 0}

    def fetch(url):
        n["i"] += 1  # Google / Outlook stamp DTSTAMP with the download time: the text differs every poll
        return OUTLOOK.replace(b"END:VCALENDAR", b"X-STAMP:%d\r\nEND:VCALENDAR" % n["i"])
    monkeypatch.setattr(ics, "FETCH", fetch)
    monkeypatch.setattr(ics, "CLOCK", lambda: NOW)
    registry.clear()
    registry.install_builtin()
    credentials.RUNTIME.configure(cc.app.state.db, cc.settings_obj.data_dir)

    def audits():
        with db(cc).connection() as x:
            return x.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'calendar.sync.warning'").fetchone()[0]
    try:
        enable(cc)
        cid = ok(cc.post(f"{API}/calendar/connections", json={"provider": "ics_in", "label": "Outlook", "scope": "read"}), 201)["connection"]["id"]
        ok(cc.put(f"{API}/calendar/connections/{cid}/feed", json={"url": "https://outlook.example.com/owa/calendar/abc/calendar.ics"}))
        cal = room(cc)
        ok(cc.put(f"{API}/calendar/calendars/{cal['id']}/binding", json={"connection_id": cid, "external_calendar_ref": "feed", "direction": "import", "detail": "titles"}))
        for _ in range(3):
            assert sync(cc, cid)["warnings"]  # every report says it ...
        assert audits() == 1  # ... the audit log once
        cc.clock["now"] = NOW + dt.timedelta(hours=25)
        sync(cc, cid)
        assert audits() == 2  # and again after a day
    finally:
        registry.clear()


def test_cu4_06_a_microsoft_all_day_entry_is_a_date_in_the_installations_zone(monkeypatch):
    import httpx

    from smplwise.services.calendar_sync.adapter import Binding, ConnectionInfo
    items = [{"id": "AAMkDay", "@odata.etag": 'W/"d"', "subject": "חופש", "isAllDay": True,
              "start": {"dateTime": "2026-12-05T00:00:00.0000000", "timeZone": "UTC"}, "end": {"dateTime": "2026-12-06T00:00:00.0000000", "timeZone": "UTC"}},
             {"id": "AAMkTimed", "@odata.etag": 'W/"t"', "subject": "פגישה", "isAllDay": False,
              "start": {"dateTime": "2026-12-05T08:00:00.0000000", "timeZone": "UTC"}, "end": {"dateTime": "2026-12-05T09:00:00.0000000", "timeZone": "UTC"}}]
    body = {"value": items, "@odata.deltaLink": "https://graph.microsoft.com/v1.0/delta?x=1"}
    monkeypatch.setattr(microsoft, "CLOCK", lambda: NOW)
    monkeypatch.setattr(microsoft.rest, "call", lambda *a, **k: httpx.Response(200, json=body, request=httpx.Request("GET", "https://graph.microsoft.com/")))
    b = Binding("bnd_1", "cal_1", "AAMkCal", "import", "titles", False, "x", "Asia/Jerusalem")
    res = microsoft.MicrosoftAdapter().pull(ConnectionInfo("con_1", "microsoft", "x", "read"), b, None)
    ch = {c.ext_uid: c for c in res.changes}
    day = ch["AAMkDay"]
    assert day.all_day and day.start == at(4, 22) and day.end == at(5, 22) and day.tz == "Asia/Jerusalem"  # 5.12, midnight to midnight local
    assert ch["AAMkTimed"].start == at(5, 8) and not ch["AAMkTimed"].all_day  # timed entries stay instants


# ---------------------------------------------------------------- CU3-24 (iCal parts): UNTIL in UTC; events that take no time

def _feed(*events: bytes) -> bytes:
    return b"BEGIN:VCALENDAR\r\nVERSION:2.0\r\n" + b"".join(events) + b"END:VCALENDAR\r\n"


def _starts(body: bytes) -> list[dt.datetime]:
    return sorted(e.start for e in ics.events_of(body, dt.datetime(2026, 10, 5, 9, 0, tzinfo=UTC), "Asia/Jerusalem"))


def test_cu3_24_a_utc_until_keeps_the_last_occurrence_of_a_local_series():
    body = _feed(b"BEGIN:VEVENT\r\nUID:night@x\r\nSUMMARY:n\r\nDTSTART;TZID=Asia/Jerusalem:20261103T010000\r\nDTEND;TZID=Asia/Jerusalem:20261103T020000\r\n"
                 b"RRULE:FREQ=WEEKLY;UNTIL=20261116T230000Z\r\nEND:VEVENT\r\n")  # UNTIL = 17.11 01:00 Israel time, the third meeting itself
    assert _starts(body) == [dt.datetime(2026, 11, d, 23, 0, tzinfo=UTC) for d in (2, 9, 16)]  # 3.11, 10.11 and 17.11 at 01:00 local


def test_cu3_24_a_utc_until_before_the_last_days_time_ends_the_series_there():
    body = _feed(b"BEGIN:VEVENT\r\nUID:eve@x\r\nSUMMARY:e\r\nDTSTART;TZID=Asia/Jerusalem:20261103T180000\r\nDTEND;TZID=Asia/Jerusalem:20261103T190000\r\n"
                 b"RRULE:FREQ=WEEKLY;UNTIL=20261117T100000Z\r\nEND:VEVENT\r\n")  # UNTIL = 17.11 12:00 local: the 18:00 meeting that day is outside
    assert _starts(body) == [dt.datetime(2026, 11, d, 16, 0, tzinfo=UTC) for d in (3, 10)]


def test_cu3_24_a_date_until_stays_inclusive():
    body = _feed(b"BEGIN:VEVENT\r\nUID:d@x\r\nSUMMARY:d\r\nDTSTART;TZID=Asia/Jerusalem:20261103T180000\r\nDTEND;TZID=Asia/Jerusalem:20261103T190000\r\n"
                 b"RRULE:FREQ=WEEKLY;UNTIL=20261117\r\nEND:VEVENT\r\n")
    assert _starts(body) == [dt.datetime(2026, 11, d, 16, 0, tzinfo=UTC) for d in (3, 10, 17)]


def test_cu3_24_events_that_take_no_time_are_reported_not_silently_dropped(monkeypatch):
    from smplwise.services.calendar_sync.adapter import Binding, ConnectionInfo
    body = _feed(b"BEGIN:VEVENT\r\nUID:point@x\r\nSUMMARY:reminder\r\nDTSTART:20261201T100000Z\r\nEND:VEVENT\r\n",  # no DTEND / DURATION
                 b"BEGIN:VEVENT\r\nUID:same@x\r\nSUMMARY:deadline\r\nDTSTART:20261202T100000Z\r\nDTEND:20261202T100000Z\r\nEND:VEVENT\r\n",
                 b"BEGIN:VEVENT\r\nUID:day@x\r\nSUMMARY:day\r\nDTSTART;VALUE=DATE:20261203\r\nDTEND;VALUE=DATE:20261203\r\nEND:VEVENT\r\n",
                 b"BEGIN:VEVENT\r\nUID:real@x\r\nSUMMARY:meeting\r\nDTSTART:20261204T100000Z\r\nDTEND:20261204T110000Z\r\nEND:VEVENT\r\n")
    zero: set[str] = set()
    evs = {e.ext_uid: e for e in ics.events_of(body, dt.datetime(2026, 10, 5, 9, 0, tzinfo=UTC), "Asia/Jerusalem", set(), zero)}
    assert set(evs) == {"day@x", "real@x"} and zero == {"point@x", "same@x"}
    assert evs["day@x"].all_day and evs["day@x"].end - evs["day@x"].start == dt.timedelta(days=1)  # DTEND = DTSTART date: that one day
    monkeypatch.setattr(ics, "CLOCK", lambda: dt.datetime(2026, 10, 5, 9, 0, tzinfo=UTC))
    monkeypatch.setattr(ics, "FETCH", lambda url: body)
    monkeypatch.setattr(ics.IcsInAdapter, "_url", lambda self, cid: "https://feed.test/x.ics")
    res = ics.IcsInAdapter().pull(ConnectionInfo("con_3", "ics_in", "x", "read"), Binding("bnd_1", "cal_1", "feed", "import", "titles", False, "x", "Asia/Jerusalem"), None)
    assert res.warnings == ("zero_length",)
