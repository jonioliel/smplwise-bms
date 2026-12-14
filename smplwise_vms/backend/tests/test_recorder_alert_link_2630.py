"""RECORDER-ALERT-LINK-2630 (owner): the alert "no events from the recorder" leads straight to the push-setup steps of ITS recorder.

Pinned here (the frontend's half: tests/unit-recorder-alert-link-2630.spec.ts and tests/evidence-recorder-alert-link-2630.spec.ts):
- the health summary item `nvr_push` names its recorder (`recorder_id`, `recorder_name`), additive on the wire (strict model);
- the health report's alarm-channel card of a push recorder carries the same two keys in its meta when it shows the help;
- the bell's `system.health` row `nvr_push` links to the push-setup steps of that recorder (`#/system/diagnostics?tab=health&push_help=<id>`),
  every other health item keeps its link, and the warning stays a normal notice (severity info);
- the inbox row carries `push_help` {recorder_id, name} on that row only - also an older row whose link names no recorder (the first
  recorder); no other row has the key.
Nothing here makes a device call or reads the push-setup values (that read stays the administrator's own audited press)."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import as_user
from notify_world import World, fake_push  # noqa: F401 - fake_push is a fixture
import test_health_warn_2620 as hw

from smplwise.db import now_iso
from smplwise.i18n import localize
from smplwise.services import autosync, health_levels, notify
from smplwise.wire.health import HealthHealthSummary
from smplwise.wire.notifications import Notification

_cameras, _db, _provision, _report, _summary = hw._cameras, hw._db, hw._provision, hw._report, hw._summary
api_down = hw.api_down  # the owner's state (HEALTH-WARN-2620): a pytest fixture

LINK = "#/system/diagnostics?tab=health&push_help=nvr-1"


def _name_recorder(db, recorder_id: str, name: str) -> None:
    with db.connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name", (recorder_id, name, now_iso()))


# ------------------------------------------------------------------------------------------------ the link helpers


def test_the_push_help_link_names_the_recorder_and_reads_back():
    assert health_levels.push_help_link("nvr-1") == LINK
    assert health_levels.push_help_recorder(LINK) == "nvr-1"
    odd = health_levels.push_help_link("rec 2/x")
    assert odd == "#/system/diagnostics?tab=health&push_help=rec%202%2Fx" and health_levels.push_help_recorder(odd) == "rec 2/x"
    for other in (None, "", "#/system/diagnostics", "#/system/diagnostics?tab=health", "#/system/diagnostics?tab=health&push_help="):
        assert health_levels.push_help_recorder(other) is None, other


# ------------------------------------------------------------------------------------------------ the health summary and report


def test_the_silent_push_item_names_its_recorder(settings, api_down, monkeypatch):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    _name_recorder(db, "nvr-1", "׳׳§׳׳™׳˜ ׳׳•׳‘׳™")
    api_down.last_error = "push_silent"
    autosync.STATE["cameras_last_error"] = None
    autosync.STATE["cameras_last_ok"] = now_iso()
    body = _summary(s, db)
    items = {i["id"]: i for i in body["items"]}
    item = items["nvr_push"]
    assert item["status"] == "warn" and item["level"] == "warning", "the alert keeps its warning (orange) level"
    assert item["recorder_id"] == "nvr-1" and item["recorder_name"] == "׳׳§׳׳™׳˜ ׳׳•׳‘׳™"
    assert not [i for i in body["items"] if i["status"] == "error"], "no error item: no banner"
    # additive on the wire: the strict model takes the two keys; the other items have none
    monkeypatch.setenv("SW_WIRE_STRICT", "1")
    model = HealthHealthSummary.model_validate(localize(body, "en"))
    dumped = {i["id"]: i for i in model.model_dump(exclude_unset=True)["items"]}
    assert dumped["nvr_push"]["recorder_id"] == "nvr-1" and dumped["nvr_push"]["recorder_name"] == "׳׳§׳׳™׳˜ ׳׳•׳‘׳™"
    assert all("recorder_id" not in i for k, i in dumped.items() if k != "nvr_push")


def test_a_push_recorder_that_is_down_names_its_recorder_too(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    items = {i["id"]: i for i in _summary(s, db)["items"]}
    assert items["nvr_push"]["recorder_id"] == "nvr-1" and items["nvr_push"]["recorder_name"] == "NVR"  # the name the fixture saved
    assert items["nvr_api"]["recorder_id"] == "nvr-1" and items["nvr_api"]["recorder_name"] == "NVR"  # RECORDER-DOWN-2641: named too
    assert "recorder_id" not in items["discovery"]


def test_the_alarm_channel_card_names_its_recorder_when_it_shows_the_help(settings, api_down):
    s = _provision(settings)
    db = _db(settings)
    _cameras(db, 2)
    _name_recorder(db, "nvr-1", "׳׳§׳׳™׳˜ ׳׳•׳‘׳™")
    ing = {c["id"]: c for c in _report(s, db)["checks"]}["events_ingest"]
    assert ing["meta"]["push_help"] is True and ing["meta"]["recorder_id"] == "nvr-1" and ing["meta"]["recorder_name"] == "׳׳§׳׳™׳˜ ׳׳•׳‘׳™"
    # push events arriving: no help, no recorder keys
    api_down.connected, api_down.last_error, api_down.disconnected_since = True, None, None
    ok = {c["id"]: c for c in _report(s, db)["checks"]}["events_ingest"]
    assert ok["meta"]["push_help"] is False and "recorder_id" not in ok["meta"]


# ------------------------------------------------------------------------------------------------ the bell


def test_the_bell_row_links_to_the_steps_of_its_recorder_and_stays_a_notice(settings):
    from smplwise.services import notify_sources

    db = _db(settings)
    now = dt.datetime(2026, 12, 11, 8, 0, tzinfo=dt.timezone.utc)
    summary = {"items": [{"id": "nvr_push", "status": "warn", "label": "x", "recorder_id": "nvr-2", "recorder_name": "B"},
                         {"id": "video_service", "status": "error", "label": "y"}]}
    with db.connection() as conn:
        for step in (0, 4000):
            notify_sources.health_tick(conn, summary, {"known": False}, now + dt.timedelta(seconds=step))
        rows = {r[0]: (r[1], r[2]) for r in conn.execute("SELECT subject_id, severity, link FROM notifications WHERE source = 'system.health'").fetchall()}
    assert rows["nvr_push"] == ("info", "#/system/diagnostics?tab=health&push_help=nvr-2"), rows
    assert rows["video_service"] == ("alert", "#/system/diagnostics"), "every other health item keeps its link"


def test_an_item_without_its_recorder_links_to_the_first_recorder(settings):
    from smplwise.services import notify_sources

    db = _db(settings)
    now = dt.datetime(2026, 12, 11, 8, 0, tzinfo=dt.timezone.utc)
    with db.connection() as conn:
        for step in (0, 4000):
            notify_sources.health_tick(conn, {"items": [{"id": "nvr_push", "status": "warn", "label": "x"}]}, {"known": False}, now + dt.timedelta(seconds=step))
        link = conn.execute("SELECT link FROM notifications WHERE source = 'system.health' AND subject_id = 'nvr_push'").fetchone()[0]
    assert link == LINK


@pytest.fixture()
def w(settings, fake_push) -> World:  # noqa: F811 - fake_push is the fixture imported above
    return World(settings)


@pytest.mark.usefixtures("daytime_clock")
def test_the_inbox_row_carries_the_recorder_of_its_steps(w):
    _name_recorder(w.db, "nvr-2", "׳׳§׳׳™׳˜ ׳—׳ ׳™׳•׳")
    new = w.emit("system.health", "system", "nvr_push", params={"name": "׳׳ ׳׳×׳§׳‘׳׳™׳ ׳׳™׳¨׳•׳¢׳™׳ ׳׳”׳׳§׳׳™׳˜"}, severity="info",
                 link=health_levels.push_help_link("nvr-2"))
    other = w.emit("system.health", "system", "video_service", params={"name": "׳©׳™׳¨׳•׳× ׳”׳•׳•׳™׳“׳׳• ׳׳ ׳–׳׳™׳"})
    rows = {n["id"]: n for n in w.inbox("joni")}
    assert rows[new.id]["push_help"] == {"recorder_id": "nvr-2", "name": "׳׳§׳׳™׳˜ ׳—׳ ׳™׳•׳"}
    assert rows[new.id]["link"] == "#/system/diagnostics?tab=health&push_help=nvr-2" and rows[new.id]["severity"] == "info"
    assert "push_help" not in rows[other.id], "only the no-events row has the key"
    one = w.c.get(f"/api/v1/notifications/{new.id}", headers=as_user("joni")).json()
    assert one["push_help"]["recorder_id"] == "nvr-2"
    assert Notification.model_validate(one).push_help.name == "׳׳§׳׳™׳˜ ׳—׳ ׳™׳•׳"


@pytest.mark.usefixtures("daytime_clock")
def test_an_older_row_without_the_link_opens_the_steps_of_the_first_recorder(w):
    with w.db.connection() as conn:
        res = notify.emit_full(conn, notify.Signal("system.health", "system", "nvr_push", params={"name": "׳׳ ׳׳×׳§׳‘׳׳™׳ ׳׳™׳¨׳•׳¢׳™׳ ׳׳”׳׳§׳׳™׳˜"}))
        assert conn.execute("SELECT link FROM notifications WHERE id = ?", (res.id,)).fetchone()[0] == "#/system/diagnostics"
    row = {n["id"]: n for n in w.inbox("joni")}[res.id]
    assert row["push_help"]["recorder_id"] == "nvr-1"
