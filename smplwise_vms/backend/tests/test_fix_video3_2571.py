"""FIX-VIDEO3-2571: the video / devices findings of the third deep review (docs/review/DEEP-REVIEW-2571-VIDEO-DEVICES.md, VD3-NN).
Fake recorder / fake bridge only; nothing reaches a device.

- VD3-05: a recording search window inside or across the hour the autumn change repeats is split at the change (never reversed
  wall-clock digits) and is answered `partial` with the repeated-hour reason - also when the recorder sends nothing back.
- VD3-06: an export cut from a file of the repeated hour says in its evidence manifest that its times are a guess.
- VD3-08: after an NVR reboot / disk check whose outcome is unknown a second press is held (429, nothing sent); an unknown settings
  change is settled from one read (applied -> the ordinary undo works; the old document -> no effect; anything else -> closed as
  unknown), and closed as unknown when it could not be read within the window.
- VD3-09: a multimedia command whose answer was lost after it left is `unknown` (504 `action_outcome_unknown`, not retryable), never
  "refused"; a repeat of the same request id sends nothing and answers the same.
Each test failed on the base (origin/release/2570-train, 831da0898) and passes with the fix."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

import httpx
import media_seed as seed
import pytest
from fastapi.testclient import TestClient
from media_seed import body as media_body
from test_nvr_system import FakeNvr
from test_recordings import lab_client, set_track, xml_page  # noqa: F401 - lab_client is a fixture

from smplwise.errors import ApiError
from smplwise.main import create_app
from smplwise.services import exports, ha_client, media_commands, nvr, nvr_system, nvr_write, recordings
from smplwise.services import timeutil
from smplwise.services.timeutil import parse_utc, zone

TZ = zone("Asia/Jerusalem")  # 2026-10-25 02:00 IDT -> 01:00 IST: 01:00-02:00 wall clock happens twice (22:00Z-23:00Z, 23:00Z-24:00Z)


# ---------------------------------------------------------------- VD3-05

def test_a_window_across_the_change_is_split_never_reversed():
    w = timeutil.nvr_wall_windows(parse_utc("2026-10-24T22:45:00Z"), parse_utc("2026-10-24T23:15:00Z"), TZ)
    assert w == [("2026-10-25T01:45:00Z", "2026-10-25T02:00:00Z"), ("2026-10-25T01:00:00Z", "2026-10-25T01:15:00Z")], w
    # a window that ends exactly at the change ends at 02:00 (the first occurrence's end), not at 01:00
    assert timeutil.nvr_wall_windows(parse_utc("2026-10-24T22:00:00Z"), parse_utc("2026-10-24T23:00:00Z"), TZ) == [("2026-10-25T01:00:00Z", "2026-10-25T02:00:00Z")]
    # outside a change night (and across the spring change): one window, the same digits as before
    assert timeutil.nvr_wall_windows(parse_utc("2026-09-14T06:00:00Z"), parse_utc("2026-09-14T12:00:00Z"), TZ) == [("2026-09-14T09:00:00Z", "2026-09-14T15:00:00Z")]
    assert timeutil.nvr_wall_windows(parse_utc("2026-03-26T22:00:00Z"), parse_utc("2026-03-27T02:00:00Z"), TZ) == [("2026-03-27T00:00:00Z", "2026-03-27T05:00:00Z")]
    assert timeutil.window_in_repeated_hour(parse_utc("2026-10-24T23:00:00Z"), parse_utc("2026-10-24T23:30:00Z"), TZ)
    assert not timeutil.window_in_repeated_hour(parse_utc("2026-10-24T21:00:00Z"), parse_utc("2026-10-25T22:00:00Z"), TZ), "a whole day covers both occurrences"


def _cam(client, s, channel: int, track: int) -> dict:
    cam = client.post("/api/v1/cameras", json={"channel": channel, "alias": f"vd3-{channel}"}).json()
    set_track(s, cam["id"], track)
    return cam


def _empty_recorder(monkeypatch) -> list[tuple[str, str]]:
    asked: list[tuple[str, str]] = []

    def empty(_settings, track_id, start_wall, end_wall, position=0, page_size=40, search_id=None):
        asked.append((start_wall, end_wall))
        return nvr.parse_search_response(xml_page([], "OK"), track_id)

    monkeypatch.setattr(nvr, "search_recordings", empty)
    return asked


def test_an_empty_answer_across_the_change_is_partial_and_no_reversed_window_is_sent(lab_client, monkeypatch):  # noqa: F811 - a fixture
    client, s = lab_client
    recordings.invalidate()
    cam = _cam(client, s, 7, 701)
    asked = _empty_recorder(monkeypatch)
    body = client.get(f"/api/v1/cameras/{cam['id']}/recordings?from=2026-10-24T22:45:00Z&to=2026-10-24T23:15:00Z").json()
    assert all(e > st for st, e in asked), f"a reversed window was sent: {asked}"
    assert asked == [("2026-10-25T01:45:00Z", "2026-10-25T02:00:00Z"), ("2026-10-25T01:00:00Z", "2026-10-25T01:15:00Z")], asked
    assert body["segments"] == [] and body["coverage"] == "partial", body
    assert "שעון חורף" in body["note"], body


def test_an_empty_answer_inside_the_second_occurrence_is_partial(lab_client, monkeypatch):  # noqa: F811 - a fixture
    client, s = lab_client
    recordings.invalidate()
    cam = _cam(client, s, 8, 801)
    _empty_recorder(monkeypatch)
    body = client.get(f"/api/v1/cameras/{cam['id']}/recordings?from=2026-10-24T23:00:00Z&to=2026-10-24T23:30:00Z").json()
    assert body["coverage"] == "partial" and "שעון חורף" in body["note"], "the recorder's digits name both occurrences: never `complete`"
    en = client.get(f"/api/v1/cameras/{cam['id']}/recordings?from=2026-10-24T23:00:00Z&to=2026-10-24T23:30:00Z", headers={"Accept-Language": "en"}).json()
    assert en["coverage"] == "partial", en


def test_a_window_past_the_change_also_asks_for_the_second_occurrence(lab_client, monkeypatch):  # noqa: F811 - a fixture
    client, s = lab_client
    recordings.invalidate()
    cam = _cam(client, s, 9, 901)
    asked: list[tuple[str, str]] = []

    def second_only(_settings, track_id, start_wall, end_wall, position=0, page_size=40, search_id=None):
        asked.append((start_wall, end_wall))
        # a file of the second occurrence (01:10-01:20 IST = 23:10Z-23:20Z): only a search that asks for 01:10 can return it
        hit = start_wall <= "2026-10-25T01:10:00Z" < end_wall
        return nvr.parse_search_response(xml_page([("2026-10-25T01:10:00Z", "2026-10-25T01:20:00Z", "MOTION")] if hit else [], "OK"), track_id)

    monkeypatch.setattr(nvr, "search_recordings", second_only)
    body = client.get(f"/api/v1/cameras/{cam['id']}/recordings?from=2026-10-24T22:45:00Z&to=2026-10-25T00:30:00Z").json()
    assert ("2026-10-24T23:10:00Z", "2026-10-24T23:20:00Z") in [(x["start_at"], x["end_at"]) for x in body["segments"]], (asked, body)
    assert body["coverage"] == "partial"


def test_an_ordinary_empty_window_stays_complete(lab_client, monkeypatch):  # noqa: F811 - a fixture
    client, s = lab_client
    recordings.invalidate()
    cam = _cam(client, s, 10, 1001)
    asked = _empty_recorder(monkeypatch)
    body = client.get(f"/api/v1/cameras/{cam['id']}/recordings?from=2026-09-14T06:00:00Z&to=2026-09-14T07:00:00Z").json()
    assert body["coverage"] == "complete" and asked == [("2026-09-14T09:00:00Z", "2026-09-14T10:00:00Z")], (asked, body)


def test_the_export_estimate_of_the_repeated_hour_is_partial(lab_client, monkeypatch):  # noqa: F811 - a fixture
    client, s = lab_client
    recordings.invalidate()
    cam = _cam(client, s, 11, 1101)
    _empty_recorder(monkeypatch)
    r = client.post("/api/v1/exports/estimate", json={"camera_id": cam["id"], "from_at": "2026-10-24T23:00:00Z", "to_at": "2026-10-24T23:30:00Z"})
    assert r.status_code == 200 and r.json()["coverage"] == "partial", r.text


# ---------------------------------------------------------------- VD3-06

def test_the_export_manifest_marks_a_guessed_time(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(exports, "ffmpeg_path", lambda: None)  # the raw delivery: no cut, the files' own times
    d = tmp_path / "job"
    d.mkdir()
    (d / "000.ps").write_bytes(b"\x00\x00\x01\xba" + b"x" * 64)
    f = exports.ExportFile(name="f1", start_at="2026-10-24T23:10:00Z", end_at="2026-10-24T23:20:00Z", start_raw="2026-10-25T01:10:00Z",
                           end_raw="2026-10-25T01:20:00Z", size=68, state="downloaded", ambiguous=True)
    payload = exports.Payload(files=[f], estimate_bytes=68, timezone="Asia/Jerusalem", coverage="partial")
    row = {"camera_id": "cam1", "camera_name": "Gate", "requested_from": "2026-10-24T23:05:00Z", "requested_to": "2026-10-24T23:25:00Z"}
    exports.Worker()._finish("job1", d, payload, [f], row)
    manifest = json.loads((d / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["actual_times"] == "guessed" and manifest["coverage"] == "partial", manifest
    assert manifest["source"]["files"][0]["time_basis"] == exports.TIME_BASIS_GUESSED and manifest["source"]["files"][0]["ambiguous"] is True
    assert any("repeated" in n for n in manifest["notes"]) and any("שעון חורף" in n for n in manifest["notes"]), manifest["notes"]
    assert payload.output_name.endswith("Z.mpg") and "2026-10-24_23-05-00Z" in payload.output_name, "UTC in the name: the local digits name two instants"
    # an ordinary export keeps its local-time name and says its times came from the recorder
    d2 = tmp_path / "job2"
    d2.mkdir()
    (d2 / "000.ps").write_bytes(b"\x00\x00\x01\xba" + b"x" * 64)
    g = exports.ExportFile(name="g1", start_at="2026-09-14T07:00:00Z", end_at="2026-09-14T07:10:00Z", start_raw="2026-09-14T10:00:00Z", end_raw="2026-09-14T10:10:00Z",
                           size=68, state="downloaded")
    p2 = exports.Payload(files=[g], estimate_bytes=68, timezone="Asia/Jerusalem", coverage="complete")
    exports.Worker()._finish("job2", d2, p2, [g], {**row, "requested_from": "2026-09-14T07:00:00Z", "requested_to": "2026-09-14T07:10:00Z"})
    m2 = json.loads((d2 / "manifest.json").read_text(encoding="utf-8"))
    assert m2["actual_times"] == "from_recorder" and m2["source"]["files"][0]["time_basis"] == exports.TIME_BASIS_EXACT
    assert "2026-09-14_10-00-00" in p2.output_name and not p2.output_name.endswith("Z.mpg")


# ---------------------------------------------------------------- VD3-08

REBOOT_PATH = "/ISAPI/System/reboot"
SMART_PATH = "/ISAPI/ContentMgmt/Storage/hdd/2/SMARTTest"
NTP_PATH = "/ISAPI/System/time/ntpServers/1"


class LostAnswers(FakeNvr):
    """`mode`: None answers; "lost" = the command / document arrives and the answer is lost (a read time-out); "lost_unapplied" = the
    answer is lost and the document was NOT applied. `sent` counts what reached the fake device."""

    def __init__(self):
        super().__init__()
        self.mode: str | None = None
        self.sent: dict[str, int] = {}
        inner = self.handler

        def handler(request: httpx.Request) -> httpx.Response:
            p = request.url.path
            if request.method == "PUT" and p in (REBOOT_PATH, SMART_PATH, NTP_PATH):
                self.sent[p] = self.sent.get(p, 0) + 1
                if self.mode == "lost":
                    inner(request)
                    raise httpx.ReadTimeout("no answer", request=request)
                if self.mode == "lost_unapplied":
                    raise httpx.ReadTimeout("no answer", request=request)
            return inner(request)

        self.handler = handler  # type: ignore[method-assign]


@pytest.fixture()
def lost(monkeypatch) -> LostAnswers:
    f = LostAnswers()
    for mod in (nvr_write, nvr_system):
        monkeypatch.setattr(mod, "_client", f.client)
    return f


def _audit(c: TestClient) -> list[dict]:
    audit = c.get("/api/v1/audit?prefix=nvr.&limit=100").json()
    return audit if isinstance(audit, list) else next((v for v in audit.values() if isinstance(v, list)), [])


def test_a_second_nvr_reboot_after_an_unknown_one_is_held(settings, lost):
    lost.mode = "lost"
    with TestClient(create_app(settings)) as c:
        first = c.post("/api/v1/nvr/reboot", json={"confirm": "RESTART"})
        assert first.status_code == 504 and first.json()["details"]["outcome"] == "unknown", first.text
        lost.mode = None
        second = c.post("/api/v1/nvr/reboot", json={"confirm": "RESTART"})
        assert second.status_code == 429 and second.json()["code"] == "rate_limited", second.text
        assert 0 < second.json()["details"]["retry_after_s"] <= nvr_system.REBOOT_HOLD_S and second.json()["details"]["scope"] == "recorder"
        assert lost.sent == {REBOOT_PATH: 1}, "the second press sent nothing"
        assert any(e.get("reason") == "cooldown" and e.get("decision") == "denied" for e in _audit(c))
        changes = [x for x in c.get("/api/v1/nvr/changes").json()["changes"] if x["kind"] == "reboot"]
        assert [x["recorder_id"] for x in changes] == ["nvr-1"], "the row names its recorder (the hold is per recorder)"


def test_a_second_disk_check_after_an_unknown_one_is_held(settings, lost):
    lost.mode = "lost"
    with TestClient(create_app(settings)) as c:
        assert c.post("/api/v1/nvr/storage/2/smart-test", json={"kind": "short"}).status_code == 504
        lost.mode = None
        r = c.post("/api/v1/nvr/storage/2/smart-test", json={"kind": "short"})
        assert r.status_code == 429 and r.json()["details"]["scope"] == "disk", r.text
        assert lost.sent == {SMART_PATH: 1}


def _ntp_change(c: TestClient) -> dict:
    return next(x for x in c.get("/api/v1/nvr/changes").json()["changes"] if x["target"] == "ntp" and not x.get("rollback_of"))


def _age(app, change_id: str, seconds: int) -> None:
    at = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=seconds)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    with app.state.db.connection() as conn:
        conn.execute("UPDATE nvr_changes SET created_at = ? WHERE id = ?", (at, change_id))


def _settings_of(app, settings):
    return getattr(app.state, "settings", settings)


def test_an_unknown_settings_change_that_landed_is_settled_applied_and_can_be_undone(settings, lost):
    lost.mode = "lost"
    app = create_app(settings)
    with TestClient(app) as c:
        assert c.put("/api/v1/nvr/ntp", json={"host": "pool.ntp.org", "interval_min": 60}).status_code == 504
        ch = _ntp_change(c)
        assert ch["status"] == "unknown"
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 0, "never at once: the document may still be landing"
        _age(app, ch["id"], 120)
        lost.mode = None
        puts = lost.sent[NTP_PATH]
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 1
        assert lost.sent[NTP_PATH] == puts, "settled by a read: nothing written"
        assert _ntp_change(c)["status"] == "applied"
        r = c.post(f"/api/v1/nvr/changes/{ch['id']}/rollback")
        assert r.status_code == 201, r.text
        assert "ntp.example.org" in lost.docs[NTP_PATH], "the ordinary undo put the previous document back"
        assert any((e.get("details") or {}).get("phase") == "settle" and (e.get("details") or {}).get("status") == "applied" for e in _audit(c))


def test_an_unknown_settings_change_that_did_not_land_is_no_effect(settings, lost):
    lost.mode = "lost_unapplied"
    app = create_app(settings)
    with TestClient(app) as c:
        assert c.put("/api/v1/nvr/ntp", json={"host": "pool.ntp.org", "interval_min": 60}).status_code == 504
        ch = _ntp_change(c)
        _age(app, ch["id"], 120)
        lost.mode = None
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 1
        row = _ntp_change(c)
        assert row["status"] == "no_effect" and row["error"] == nvr_write.NOT_APPLIED_ON_READ, row
        assert c.post(f"/api/v1/nvr/changes/{ch['id']}/rollback").status_code == 409, "nothing to undo"


def test_an_unknown_settings_change_the_read_cannot_decide_is_closed_unknown(settings, lost):
    lost.mode = "lost"
    app = create_app(settings)
    with TestClient(app) as c:
        assert c.put("/api/v1/nvr/ntp", json={"host": "pool.ntp.org", "interval_min": 60}).status_code == 504
        ch = _ntp_change(c)
        _age(app, ch["id"], 120)
        lost.docs[NTP_PATH] = lost.docs[NTP_PATH].replace("<portNo>123</portNo>", "<portNo>124</portNo>")  # a later edit on the recorder itself
        lost.mode = None
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 1
        row = _ntp_change(c)
        assert row["status"] == "unknown" and row["error"] == nvr_write.CLOSED_UNKNOWN, row
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 0, "closed: not read again"


def test_an_unknown_settings_change_past_the_window_is_closed_unknown(settings, lost, monkeypatch):
    lost.mode = "lost"
    app = create_app(settings)
    with TestClient(app) as c:
        assert c.put("/api/v1/nvr/ntp", json={"host": "pool.ntp.org", "interval_min": 60}).status_code == 504
        ch = _ntp_change(c)
        _age(app, ch["id"], nvr_write.UNKNOWN_SETTLE_WINDOW_S + 60)

        def unreadable(_settings=None):
            raise AssertionError("a row past the window is closed without a device read")

        monkeypatch.setattr(nvr_write, "_client", unreadable)
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 1
        row = _ntp_change(c)
        assert row["status"] == "unknown" and row["error"] == nvr_write.CLOSED_UNKNOWN, row


# ---------------------------------------------------------------- VD3-09

@pytest.fixture()
def media(settings, monkeypatch):
    app = create_app(settings)
    c = TestClient(app)
    seed.install(c)
    seed.approve_all(c)
    seed.pair(c, monkeypatch)
    media_commands.BUCKETS.clear()
    media_commands._KEY_WINDOWS.clear()
    media_commands._LIMIT_WINDOWS.clear()
    return app, c, seed.key_of(c, "media_player.tv_kitchen")


@pytest.mark.parametrize("error", ["ReadTimeout", "RemoteProtocolError"])
def test_a_media_command_whose_answer_was_lost_is_unknown(media, monkeypatch, error):
    app, c, key = media
    sent: list[dict] = []

    def lost_answer(_s, payload, timeout=15.0):
        sent.append(payload)
        raise ApiError(503, "ha_unavailable", "x", retryable=True, details={"error": error})

    monkeypatch.setattr(ha_client, "call_bridge_execute", lost_answer)
    b = media_body("power_on", client_request_id="req-lost-0001")
    r = c.post(f"/api/v1/multimedia/devices/{key}/commands", json=b)
    assert r.status_code == 504 and r.json()["code"] == "action_outcome_unknown", r.text
    assert r.json()["details"]["outcome"] == "unknown" and r.json().get("retryable") is not True, r.json()
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT status FROM media_commands").fetchone()["status"] == "unknown"
        assert conn.execute("SELECT status FROM ha_actions ORDER BY requested_at DESC").fetchone()["status"] == "unknown"
        row = conn.execute("SELECT decision, details_json FROM audit_log WHERE action = 'media.command' ORDER BY id DESC").fetchone()
    assert row["decision"] == "allowed" and json.loads(row["details_json"])["status"] == "unknown"
    again = c.post(f"/api/v1/multimedia/devices/{key}/commands", json=b)
    assert again.status_code == 504 and again.json()["code"] == "action_outcome_unknown" and len(sent) == 1, "the same request id sends nothing"


def test_a_media_command_that_never_left_stays_refused(media, monkeypatch):
    app, c, key = media

    def down(_s, payload, timeout=15.0):
        raise ApiError(503, "ha_unavailable", "x", retryable=True, details={"error": "ConnectError"})

    monkeypatch.setattr(ha_client, "call_bridge_execute", down)
    r = c.post(f"/api/v1/multimedia/devices/{key}/commands", json=media_body("power_on"))
    assert (r.status_code, r.json()["code"]) == (503, "ha_unavailable")
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT status FROM media_commands").fetchone()["status"] == "refused"
