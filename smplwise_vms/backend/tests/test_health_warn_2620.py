"""HEALTH-WARN-2620 (owner 10.12): three health levels and non-blocking recorder problems.

The owner's site (a Provision-ISR recorder that sends its alarms by push, 2.61.0): the recorder's HTTP API did not answer
(`source_unavailable` from the health probe, the event loop's poll and the camera discovery) while live video and recordings played.
The summary made it a permanent red top banner ("NVR disconnected ... camera discovery failed") and both health cards were red.

Pinned here:
- `level` (ok | warning | error) beside every status of the summary, the report and the module page;
- a Provision recorder whose API does not answer, with cameras known and the video service answering, is a WARNING in the summary
  (`nvr_api`, `nvr_push`, `discovery` - no error item, so no top banner) and in the report (`nvr`, `events_ingest`, `discovery`), and
  its alert-stream card says "not in use - events by push" with the push-setup help;
- what stays blocking: no camera known, the live sessions of the recorder fail, the video service down, a Hikvision recorder without a
  recent live session;
- the setting `health.banner_warnings` (default false, system.configure, audited) reaches every user in the summary;
- the user preference `health.banner_hidden` (the banner's "hide");
- a warning is a normal notice (severity info) in the bell; the recorder health card's API row is a warning too."""
from __future__ import annotations

import dataclasses
import datetime as dt
import json
import time

import httpx
import pytest
from fastapi.testclient import TestClient

from smplwise.db import Database, now_iso
from smplwise.i18n import localize
from smplwise.main import create_app
from smplwise.services import autosync, events_ingest, health_levels, health_report, media_reach, video_evidence

REASON = "source_unavailable (GetDeviceInfo, ConnectTimeout)"


def _db(settings):
    with TestClient(create_app(settings)):  # the database is made and migrated at the start
        pass
    return Database(settings.db_path)


def _cameras(db: Database, n: int, recorder_id: str = "nvr-1") -> None:
    with db.connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, created_at) VALUES (?, 'NVR', ?) ON CONFLICT(id) DO NOTHING", (recorder_id, now_iso()))
        for ch in range(1, n + 1):
            conn.execute("INSERT INTO cameras(id, recorder_id, channel, name_source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                         (f"cam-{recorder_id}-{ch}", recorder_id, ch, f"מצלמה {ch}", now_iso(), now_iso()))


def _provision(settings, **extra):
    return dataclasses.replace(settings, nvr_host="nvr.example.invalid", nvr_user="viewer", nvr_password="x", nvr_vendor="provision_isr",
                               nvr_extra={"event_mode": "push", **extra}, go2rtc_url="http://go2rtc.fixture.test:1984")


def _hikvision(settings):
    return dataclasses.replace(settings, nvr_host="nvr.example.invalid", nvr_user="viewer", nvr_password="x", go2rtc_url="http://go2rtc.fixture.test:1984")


@pytest.fixture()
def api_down(monkeypatch):
    """The owner's state: the event loop's last call failed (`source_unavailable`) ten minutes ago, discovery never succeeded since the
    start, the device probe does not answer, go2rtc does."""
    st = events_ingest.IngestState()
    st.connected = False
    st.last_error = "source_unavailable"
    st.disconnected_since = time.time() - 600
    monkeypatch.setattr(events_ingest, "STATE", st)
    monkeypatch.setitem(autosync.STATE, "cameras_last_error", "source_unavailable")
    monkeypatch.setitem(autosync.STATE, "cameras_last_ok", None)
    monkeypatch.setattr(health_report, "_probe_nvr", lambda _s: {"status": "error", "detail": "x", "configured": True, "error": "source_unavailable",
                                                                 "reason": REASON})
    monkeypatch.setattr(health_report, "_probe_go2rtc", lambda _s: {"status": "ok", "detail": "go2rtc ok", "configured": True})
    health_report.invalidate()
    return st


def _summary(s, db):
    with db.connection(mode="read") as conn:
        return health_report.summary(s, conn)


def _report(s, db):
    with db.connection(mode="read") as conn:
        return health_report.build(s, conn, probe=True)


# ------------------------------------------------------------------------------------------------ the owner's case


def test_a_push_recorder_whose_api_does_not_answer_is_a_warning_not_a_banner(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 4)
    body = _summary(s, db)
    items = {i["id"]: i for i in body["items"]}
    assert not [i for i in body["items"] if i["status"] == "error"], body["items"]  # no error item: no top banner
    assert body["status"] == "warn" and body["level"] == "warning" and body["banner_warnings"] is False
    assert items["nvr_api"]["status"] == "warn" and items["nvr_api"]["level"] == "warning"
    assert items["nvr_push"]["status"] == "warn" and items["discovery"]["status"] == "warn"
    # RECORDER-DOWN-2641: the wording names the recorder and says what is known; nothing here proved that video or recordings work
    assert localize(items["nvr_api"]["label"], "he") == "NVR: המקליט לא עונה לשאילתות, ועדיין לא ידוע אם הווידאו שלו פועל"
    assert localize(items["nvr_api"]["label"], "en").startswith("NVR: the recorder does not answer queries")
    assert "משתמשים ברשימת המצלמות הקיימת" in localize(items["discovery"]["label"], "he")
    assert all(i["level"] == health_levels.level_of(i["status"]) for i in body["items"])


def test_the_report_cards_are_orange_and_the_alert_stream_is_not_in_use(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 4)
    report = _report(s, db)
    checks = {c["id"]: c for c in report["checks"]}
    nvr = checks["nvr"]
    assert nvr["label"] == "NVR (Provision-ISR)" and nvr["status"] == "warn" and nvr["level"] == "warning"
    assert nvr["meta"]["degraded"] is True and nvr["meta"]["video"] == "unknown" and nvr["meta"]["reason"] == REASON
    assert localize(nvr["detail"], "he").startswith("NVR: המקליט לא עונה לשאילתות") and REASON in localize(nvr["detail"], "he")
    ing = checks["events_ingest"]
    assert ing["status"] == "warn" and ing["meta"]["events"] == "push" and ing["meta"]["push_help"] is True
    assert localize(ing["detail"], "he").startswith("לא בשימוש – אירועים בדחיפה")
    disc = checks["discovery"]
    assert disc["status"] == "warn" and disc["meta"]["degraded"] is True
    assert report["level"] == health_levels.level_of(report["status"]) and all(c["level"] == health_levels.level_of(c["status"]) for c in report["checks"])
    assert not [c for c in report["checks"] if c["status"] == "error"], [c["id"] for c in report["checks"] if c["status"] == "error"]


def test_push_events_arriving_make_the_alert_stream_card_ok(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    api_down.connected, api_down.last_error, api_down.disconnected_since = True, None, None
    api_down.events_stored = 7
    checks = {c["id"]: c for c in _report(s, db)["checks"]}
    assert checks["events_ingest"]["status"] == "ok" and checks["events_ingest"]["meta"]["push_help"] is False
    assert localize(checks["events_ingest"]["detail"], "he") == "לא בשימוש – אירועים בדחיפה · 7 התראות נקלטו"
    assert "nvr_push" not in {i["id"] for i in _summary(s, db)["items"]}


def test_a_push_only_recorder_not_set_to_push_is_a_warning_with_the_help(settings, api_down, monkeypatch):
    from smplwise.services.recorders import provision_isr as pisr

    s = dataclasses.replace(_provision(settings), nvr_extra={})  # poll (the default)
    db = _db(settings)
    _cameras(db, 2)
    monkeypatch.setattr(pisr.ProvisionIsrAdapter, "push_only_cached", lambda self: True)
    ing = {c["id"]: c for c in _report(s, db)["checks"]}["events_ingest"]
    assert ing["status"] == "warn" and ing["meta"]["push_help"] is True and "לא הופעלה" in localize(ing["detail"], "he")


def test_live_video_seen_lately_says_its_video_works_and_nothing_about_recordings(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    video_evidence.record("smplwise_nvr-1_ch2_sub", ok=True)
    items = {i["id"]: i for i in _summary(s, db)["items"]}
    assert localize(items["nvr_api"]["label"], "he") == "NVR: המקליט לא עונה לשאילתות, אבל הווידאו החי שלו נבדק ופועל; לא ידוע אם הוא מקליט"


# ------------------------------------------------------------------------------------------------ what stays blocking


def test_no_camera_known_is_still_blocking(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    body = _summary(s, db)
    kinds = {i["id"]: i["status"] for i in body["items"]}
    assert body["status"] == "error" and kinds["discovery"] == "error" and kinds["nvr"] == "error" and "nvr_api" not in kinds
    assert {c["id"]: c["status"] for c in _report(s, db)["checks"]}["nvr"] == "error"


def test_failing_live_sessions_are_blocking(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    video_evidence.record("smplwise_nvr-1_ch1_main", ok=True, now=time.time() - 120)
    video_evidence.record("smplwise_nvr-1_ch1_main", ok=False)
    body = _summary(s, db)
    assert body["status"] == "error" and {i["id"]: i["status"] for i in body["items"]}["discovery"] == "error"


def test_the_video_service_down_is_blocking(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    media_reach.REACH.record_failure("ConnectError")
    kinds = {i["id"]: i["status"] for i in _summary(s, db)["items"]}
    assert kinds["video_service"] == "error" and kinds["discovery"] == "error" and "nvr_api" not in kinds


def test_a_hikvision_recorder_needs_a_recent_live_session_to_be_a_warning(settings, api_down):
    s = _hikvision(settings)
    db = _db(settings)
    _cameras(db, 2)
    kinds = {i["id"]: i["status"] for i in _summary(s, db)["items"]}
    assert kinds["nvr"] == "error" and "nvr_api" not in kinds, "unchanged without proof: ISAPI is its alert and recording-search path"
    video_evidence.record("smplwise_nvr-1_ch1_sub", ok=True, now=time.time() - 2 * video_evidence.RECENT_OK_S)
    assert {i["id"]: i["status"] for i in _summary(s, db)["items"]}["nvr"] == "error", "an old session proves nothing"
    video_evidence.record("smplwise_nvr-1_ch1_sub", ok=True)
    items = {i["id"]: i for i in _summary(s, db)["items"]}
    assert "nvr" not in items and items["nvr_api"]["status"] == "warn"
    assert localize(items["nvr_api"]["label"], "he").endswith("הווידאו החי שלו נבדק ופועל; לא ידוע אם הוא מקליט")


def test_a_silent_push_path_alone_is_a_warning(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    api_down.last_error = "push_silent"
    autosync.STATE["cameras_last_error"] = None
    autosync.STATE["cameras_last_ok"] = now_iso()
    items = {i["id"]: i for i in _summary(s, db)["items"]}
    assert items["nvr_push"]["status"] == "warn" and "nvr_api" not in items and "nvr" not in items


# ------------------------------------------------------------------------------------------------ the pieces


def test_levels_map_every_status():
    assert [health_levels.level_of(x) for x in ("ok", "off", "unknown", "warn", "error", None, "other")] == ["ok", "ok", "ok", "warning", "error", "ok", "ok"]


def test_video_evidence_reads_only_recorder_streams():
    assert video_evidence.recorder_of("smplwise_nvr-1_ch4_sub") == "nvr-1"
    assert video_evidence.recorder_of("smplwise_nvr-2_ch12_main_h264") == "nvr-2"
    assert video_evidence.recorder_of("smplwise_ha_camera_front") is None and video_evidence.recorder_of("foreign_stream") is None
    assert video_evidence.view("nvr-1")["state"] == "unknown"
    video_evidence.record("smplwise_nvr-1_ch1_sub", ok=False, now=1000.0)
    assert video_evidence.view("nvr-1", now=1100.0)["state"] == "failed"
    assert video_evidence.view("nvr-1", now=1000.0 + video_evidence.FAILED_HOLD_S + 1)["state"] == "unknown", "an old failure says nothing"
    video_evidence.record("smplwise_nvr-1_ch1_sub", ok=True, now=1200.0)
    assert video_evidence.view("nvr-1", now=1300.0) == {"state": "ok", "ok_age_s": 100.0}


def test_the_provision_health_reading_names_the_command_and_the_exception(settings):
    from smplwise.services.recorders import provision_isr as pisr

    s = _provision(settings, auth="basic")

    def refuse(_request):
        raise httpx.ConnectTimeout("timed out")

    h = pisr.ProvisionIsrAdapter("nvr-1", s, transport=httpx.MockTransport(refuse)).health()
    assert h.online is False and h.error == "source_unavailable"
    assert h.reason == "source_unavailable (GetDeviceInfo, ConnectTimeout)"


def test_module_page_carries_levels(settings, api_down):
    from smplwise.services import module_health

    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    with db.connection(mode="read") as conn:
        report = health_report.build(s, conn, probe=True)
        mods = module_health.modules_view(report["checks"], conn)
    assert all(m["level"] == health_levels.level_of(m["status"]) for m in mods)
    assert all(c["level"] == health_levels.level_of(c["status"]) for m in mods for c in m["checks"])


# ------------------------------------------------------------------------------------------------ the setting and the preference


def test_the_banner_warnings_setting_is_off_by_default_audited_and_reaches_the_summary(settings):
    c = TestClient(create_app(settings))
    assert c.get("/api/v1/health/summary").json()["banner_warnings"] is False
    assert c.get("/api/v1/settings").json()["settings"]["health.banner_warnings"] == "false"
    assert c.patch("/api/v1/settings", json={"health.banner_warnings": "maybe"}).status_code == 422
    r = c.patch("/api/v1/settings", json={"health.banner_warnings": "true"})
    assert r.status_code == 200, r.text
    assert c.get("/api/v1/health/summary").json()["banner_warnings"] is True
    with Database(settings.db_path).connection(mode="read") as conn:
        rows = [json.loads(x[0] or "{}") for x in conn.execute("SELECT details_json FROM audit_log WHERE action = 'settings.update' AND decision = 'allowed'").fetchall()]
    assert {"health.banner_warnings": "true"} in rows


def test_the_banner_warnings_setting_needs_system_configure(settings):
    from conftest import as_user, bind, seed_tree

    c = TestClient(create_app(settings))
    ids = seed_tree(c)
    bind(c, settings, "ron", "viewer", "floor", ids["floor2"])
    assert c.patch("/api/v1/settings", json={"health.banner_warnings": "true"}, headers=as_user("ron")).status_code == 403
    assert c.get("/api/v1/health/summary", headers=as_user("ron")).json()["banner_warnings"] is False


def test_the_banner_hidden_preference(settings):
    c = TestClient(create_app(settings))
    assert c.get("/api/v1/me/prefs").json()["prefs"]["health.banner_hidden"] is None
    good = {"sig": "nvr:error|video_service:error", "at": "2026-12-10T08:00:00.000Z"}
    r = c.put("/api/v1/me/prefs", json={"health.banner_hidden": good})
    assert r.status_code == 200, r.text
    assert r.json()["prefs"]["health.banner_hidden"] == good
    for bad in ({"sig": "x"}, {"sig": "<script>", "at": good["at"]}, {"sig": "a", "at": "yesterday"}, {"sig": "a", "at": "2026-12-10T08:00:00"},
                {"sig": "a", "at": good["at"], "extra": 1}, "hidden"):
        assert c.put("/api/v1/me/prefs", json={"health.banner_hidden": bad}).status_code == 422, bad
    assert c.put("/api/v1/me/prefs", json={"health.banner_hidden": None}).json()["prefs"]["health.banner_hidden"] is None


# ------------------------------------------------------------------------------------------------ the bell and the recorder card


def test_a_warning_is_a_normal_notice_in_the_bell(settings):
    from smplwise.services import notify_sources

    db = _db(settings)
    now = dt.datetime(2026, 12, 10, 8, 0, tzinfo=dt.timezone.utc)
    summary = {"items": [{"id": "nvr_api", "status": "warn", "label": "x"}, {"id": "video_service", "status": "error", "label": "y"}]}
    with db.connection() as conn:
        for step in (0, 4000):
            notify_sources.health_tick(conn, summary, {"known": False}, now + dt.timedelta(seconds=step))
        rows = {r[0]: r[1] for r in conn.execute("SELECT subject_id, severity FROM notifications WHERE source = 'system.health'").fetchall()}
    assert rows.get("nvr_api") == "info", rows
    assert rows.get("video_service") == "alert", "an error keeps the policy's severity"


def test_the_recorder_card_api_row_is_a_warning_while_the_video_plays(settings):
    from smplwise.services import recorder_health

    st = recorder_health.RecState(recorder_id="nvr-1", name="NVR", vendor="provision_isr")
    st.checked_at = time.time()
    st.reachable = False
    st.error = "source_unavailable"
    th = recorder_health.thresholds_defaults()
    th = {k: (v[0] if isinstance(v, tuple) else v) for k, v in th.items()}
    view = recorder_health._recorder_view(st, th, time.time(), {}, "NVR", judge=lambda _rid: {"blocking": False, "video": "ok"})
    assert view["api"]["state"] == "warn" and view["api"]["degraded"] is True and view["status"] == "warn"
    assert "הווידאו החי שלו נבדק ופועל" in localize(view["api"]["text"], "he") and "כרגיל" not in localize(view["api"]["text"], "he")
    blocked = recorder_health._recorder_view(st, th, time.time(), {}, "NVR", judge=lambda _rid: {"blocking": True, "video": "failed"})
    assert blocked["api"]["state"] == "error" and blocked["status"] == "error"
