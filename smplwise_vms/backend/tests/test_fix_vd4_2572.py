"""FIX-VD4-2572: the video / devices findings of the fourth deep review (docs/review/DEEP-REVIEW-2572-VIDEO-DEVICES.md, VD4-10..12).
Fake recorder / fake bridge / fake music server only; nothing reaches a device.

- VD4-11: a Provision recorder's search answers `partial` when a segment of the repeated autumn hour was placed by a guess (or its other
  occurrence may be missing) and when a full page cannot move the cursor; its export files of such a segment are marked `ambiguous`,
  so the evidence manifest no longer says "times from the recorder" for a file placed by a guess.
- VD4-10: a lost answer is `unknown` (504 `action_outcome_unknown`, not retryable, audited as sent) on the alarm screen's own arm /
  disarm / bypass, on a 5xx status of a multimedia command, and on a multimedia queue edit (whose request id is kept: a second press
  sends nothing).
- VD4-12: the unknown-settle pass reads an unreachable recorder once and then backs off; the reboot / disk-check lock is per recorder.
- The export estimate says why it is partial (`coverage_reason`), so the screen can word it.
Each test failed on the base (origin/pilot/FIX-VIDEO3-2571, 93318e219) and passes with the fix."""
from __future__ import annotations

import datetime as dt
import json
import sys
import threading
import types
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from media_seed import body as media_body
from test_alarm import _act, _fresh_limits, _no_code, alarm_app  # noqa: F401 - fixtures
from test_fix_video3_2571 import NTP_PATH, LostAnswers, _cam, _empty_recorder, _ntp_change, _settings_of, lost, media  # noqa: F401 - fixtures
from test_media_ma_direct import _post, _rows, _sent, audit_rows, connect, d, lan_resolver  # noqa: F401 - fixtures
from test_recordings import lab_client  # noqa: F401 - a fixture

from smplwise.errors import ApiError
from smplwise.main import create_app
from smplwise.services import exports, ha_client, ma_direct, nvr_system, nvr_write, recordings
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import provision_playback as pp
from smplwise.services.recorders import provision_time as pt

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import settings_for  # noqa: E402
from fake_provision_playback import FakeProvisionPlayback  # noqa: E402

UTC = dt.timezone.utc


def u(*a: int) -> dt.datetime:
    return dt.datetime(*a, tzinfo=UTC)


# ---------------------------------------------------------------- VD4-11: Provision recorders and the repeated hour

@pytest.fixture()
def prov() -> FakeProvisionPlayback:
    pisr.clear_auth_cache()
    pp.clear_caches()
    f = FakeProvisionPlayback()
    f.shape = "live"
    return f


def _pb(settings, fake) -> pp.ProvisionPlayback:
    return pp.ProvisionPlayback(pisr.ProvisionIsrAdapter("nvr-2", settings_for(settings), transport=fake.transport()), "Asia/Jerusalem")


def test_a_provision_segment_placed_by_a_guess_makes_the_search_partial(settings, prov):
    prov.with_endtime = True
    prov.recordings = {1: [("2026-10-25 01:30:00", 600, "motion")]}  # 01:30-01:40 exists on both passes: placed by a guess
    res = _pb(settings, prov).search(1, u(2026, 10, 24, 22, 0), u(2026, 10, 25, 1, 0))
    assert [s.start_at for s in res.segments] == ["2026-10-24T22:30:00Z"]
    assert res.coverage == "partial", "a guessed occurrence is never `complete` (the Hikvision path answers partial since FIX-VIDEO2-2570)"
    assert "שעון חורף" in res.note and "placed by assumption" in res.note, res.note


def test_a_guess_that_puts_a_segment_outside_the_window_is_partial(settings, prov):
    prov.recordings = {1: [("2026-10-25 01:30:00", 300, "motion")]}  # v1: no end time; read as the first pass (22:30Z), maybe 23:30Z
    res = _pb(settings, prov).search(1, u(2026, 10, 24, 23, 0), u(2026, 10, 25, 0, 0))  # the second pass only
    assert res.segments == [] and res.coverage == "partial", (res.segments, res.coverage)


def test_an_ordinary_provision_search_stays_complete(settings, prov):
    prov.recordings = {1: [("2026-10-04 10:00:00", 60, "motion")]}
    res = _pb(settings, prov).search(1, u(2026, 10, 4, 6, 0), u(2026, 10, 4, 9, 0))
    assert res.coverage == "complete" and len(res.segments) == 1
    files, coverage = _pb(settings, prov).export_files(1, u(2026, 10, 4, 6, 0), u(2026, 10, 4, 9, 0))
    assert coverage == "complete" and [f.ambiguous for f in files] == [False]


def test_a_provision_export_file_of_the_repeated_hour_is_marked_guessed(settings, prov, tmp_path, monkeypatch):
    prov.with_endtime = True
    prov.recordings = {1: [("2026-10-25 01:30:00", 600, "motion")]}
    files, coverage = _pb(settings, prov).export_files(1, u(2026, 10, 24, 22, 0), u(2026, 10, 25, 1, 0))
    assert coverage == "partial" and [f.ambiguous for f in files] == [True], [(f.start_at, f.ambiguous) for f in files]
    # the evidence manifest of such a file no longer states "times from the recorder"
    monkeypatch.setattr(exports, "ffmpeg_path", lambda: None)
    job_dir = tmp_path / "job"
    job_dir.mkdir()
    (job_dir / "000.ps").write_bytes(b"\x00\x00\x01\xba" + b"x" * 64)
    f = files[0]
    f.state, f.size = "downloaded", 68
    payload = exports.Payload(files=[f], estimate_bytes=68, timezone="Asia/Jerusalem", coverage=coverage)
    row = {"camera_id": "cam1", "camera_name": "Gate", "requested_from": "2026-10-24T22:00:00Z", "requested_to": "2026-10-25T01:00:00Z"}
    exports.Worker()._finish("job1", job_dir, payload, [f], row)
    manifest = json.loads((job_dir / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["actual_times"] == "guessed" and manifest["source"]["files"][0]["time_basis"] == exports.TIME_BASIS_GUESSED, manifest


def test_a_full_page_that_cannot_move_the_cursor_is_partial(settings, prov, monkeypatch):
    monkeypatch.setattr(pp, "DEVICE_CAP", 2)
    stuck = [pt.Section("2026-10-04 08:00:00", 30, "motion"), pt.Section("2026-10-04 06:00:00", 30, "motion")]  # the last item is older than the cursor

    def page(self, ch, types_, ws, we):
        return pp.SectionPage(list(stuck), 2, None)

    monkeypatch.setattr(pp.ProvisionPlayback, "_page", page)
    res = _pb(settings, prov).search(1, u(2026, 10, 4, 4, 0), u(2026, 10, 4, 9, 0))
    assert res.coverage == "partial" and res.pages == 1, (res.coverage, res.pages)
    assert "בהמשך הטווח" in res.note, res.note


# ---------------------------------------------------------------- the estimate says why it is partial

def test_the_export_estimate_names_the_repeated_window(lab_client, monkeypatch):  # noqa: F811 - a fixture
    client, s = lab_client
    recordings.invalidate()
    cam = _cam(client, s, 12, 1201)
    _empty_recorder(monkeypatch)
    r = client.post("/api/v1/exports/estimate", json={"camera_id": cam["id"], "from_at": "2026-10-24T23:00:00Z", "to_at": "2026-10-24T23:30:00Z"})
    assert r.status_code == 200 and r.json()["coverage"] == "partial" and r.json()["coverage_reason"] == "repeated_window", r.text
    ordinary = client.post("/api/v1/exports/estimate", json={"camera_id": cam["id"], "from_at": "2026-09-14T06:00:00Z", "to_at": "2026-09-14T07:00:00Z"}).json()
    assert ordinary["coverage"] == "complete" and ordinary["coverage_reason"] == ""


# ---------------------------------------------------------------- VD4-10: the alarm screen's own arm / disarm / bypass

def _alarm_rows(app) -> tuple[list[dict], list[dict]]:
    with app.state.db.connection(mode="read") as conn:
        actions = [dict(r) for r in conn.execute("SELECT status, error FROM ha_actions ORDER BY requested_at").fetchall()]
        audit = [{**dict(r), "details": json.loads(r["details_json"] or "{}")} for r in
                 conn.execute("SELECT decision, reason, details_json FROM audit_log WHERE action LIKE 'alarm.%' ORDER BY id").fetchall()]
    return actions, audit


@pytest.mark.parametrize("failure", [ApiError(503, "ha_unavailable", "x", retryable=True, details={"error": "ReadTimeout"}),
                                     ApiError(503, "bridge_error", "x", retryable=False, details={"status": 502})], ids=["read_timeout", "http_502"])
def test_an_alarm_arm_whose_answer_was_lost_is_unknown(alarm_app, monkeypatch, failure):  # noqa: F811 - a fixture
    app, s, c, calls, _ = alarm_app
    _no_code(c)
    sent: list[dict] = []

    def lost_answer(_settings, payload, timeout=15.0):
        sent.append(payload)
        raise failure

    monkeypatch.setattr(ha_client, "call_bridge_execute", lost_answer)
    rid = "alarm-lost-0001"
    body = {"action": "arm_away", "client_request_id": rid, "expires_at": (dt.datetime.now(UTC) + dt.timedelta(seconds=60)).strftime("%Y-%m-%dT%H:%M:%SZ")}
    r = c.post("/api/v1/alarm/panels/alarm_control_panel.risco_house/actions", json=body)
    assert r.status_code == 504 and r.json()["code"] == "action_outcome_unknown", r.text
    assert r.json()["details"]["outcome"] == "unknown" and r.json().get("retryable") is not True, r.json()
    actions, audit = _alarm_rows(app)
    assert actions[-1]["status"] == "unknown", actions
    assert audit[-1]["decision"] == "allowed" and audit[-1]["details"].get("status") == "unknown", audit[-1]
    again = c.post("/api/v1/alarm/panels/alarm_control_panel.risco_house/actions", json=body)
    assert len(sent) == 1 and again.json().get("status") == "unknown", ("the same request id sends nothing", again.text)
    from smplwise.error_text import english
    from smplwise.routers import alarm as alarm_router

    assert "alarm panel" in (english(alarm_router.OUTCOME_UNKNOWN_TEXT) or ""), "the English of the new text"


def test_an_alarm_arm_that_never_left_stays_failed(alarm_app, monkeypatch):  # noqa: F811 - a fixture
    app, s, c, calls, _ = alarm_app
    _no_code(c)

    def down(_settings, payload, timeout=15.0):
        raise ApiError(503, "ha_unavailable", "x", retryable=True, details={"error": "ConnectError"})

    monkeypatch.setattr(ha_client, "call_bridge_execute", down)
    r = _act(c, "alarm_control_panel.risco_house", "arm_away")
    assert (r.status_code, r.json()["code"]) == (503, "ha_unavailable"), r.text
    assert _alarm_rows(app)[0][-1]["status"] == "failed"


# ---------------------------------------------------------------- VD4-10: a 5xx status on a multimedia command

@pytest.mark.parametrize("status", [500, 502, 504])
def test_a_media_command_answered_5xx_is_unknown(media, monkeypatch, status):  # noqa: F811 - a fixture
    app, c, key = media
    sent: list[dict] = []

    def five_xx(_s, payload, timeout=15.0):
        sent.append(payload)
        raise ApiError(503, "bridge_error", "x", retryable=False, details={"status": status})

    monkeypatch.setattr(ha_client, "call_bridge_execute", five_xx)
    b = media_body("power_on", client_request_id=f"req-5xx-{status}")
    r = c.post(f"/api/v1/multimedia/devices/{key}/commands", json=b)
    assert r.status_code == 504 and r.json()["code"] == "action_outcome_unknown", r.text
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT status FROM media_commands").fetchone()["status"] == "unknown"
    assert c.post(f"/api/v1/multimedia/devices/{key}/commands", json=b).status_code == 504 and len(sent) == 1


def test_a_media_command_answered_4xx_stays_refused(media, monkeypatch):  # noqa: F811 - a fixture
    app, c, key = media
    monkeypatch.setattr(ha_client, "call_bridge_execute", lambda _s, payload, timeout=15.0: (_ for _ in ()).throw(
        ApiError(503, "bridge_error", "x", retryable=False, details={"status": 422})))
    r = c.post(f"/api/v1/multimedia/devices/{key}/commands", json=media_body("power_on"))
    assert (r.status_code, r.json()["code"]) == (503, "bridge_error")


# ---------------------------------------------------------------- VD4-10: a multimedia queue edit whose answer was lost

def test_the_music_transport_tells_a_lost_answer_from_no_connection():
    ma_direct._PINNED.set("192.0.2.50")  # RFC 5737: the mock transport never connects
    ma_direct._END.set(None)
    import time

    for exc_cls, sent in ((httpx.ReadTimeout, True), (httpx.RemoteProtocolError, True), (httpx.ConnectError, False), (httpx.ConnectTimeout, False)):
        def handler(request: httpx.Request, exc_cls=exc_cls) -> httpx.Response:
            raise exc_cls("x", request=request)

        ma_direct.HTTP_TRANSPORT[0] = httpx.MockTransport(handler)
        ma_direct._END.set(time.monotonic() + 5)
        try:
            with pytest.raises(ma_direct.MaError) as err:
                ma_direct.HttpTransport().call("http://ma.example.test:8095", "t", "player_queues/move_item", {})
        finally:
            ma_direct.HTTP_TRANSPORT[0] = None
        assert err.value.sent is sent, exc_cls.__name__
    for status, sent in ((500, True), (503, True), (404, False), (400, False)):
        ma_direct.HTTP_TRANSPORT[0] = httpx.MockTransport(lambda request, status=status: httpx.Response(status, json={"error_code": 1}))
        ma_direct._END.set(time.monotonic() + 5)
        try:
            with pytest.raises(ma_direct.MaError) as err:
                ma_direct.HttpTransport().call("http://ma.example.test:8095", "t", "player_queues/move_item", {})
        finally:
            ma_direct.HTTP_TRANSPORT[0] = None
        assert err.value.sent is sent, status


def test_a_queue_move_whose_answer_was_lost_is_unknown_and_never_shifted_twice(d):  # noqa: F811 - a fixture
    app, c, fake, bridge, keys, *_ = d
    connect(c)
    items = _rows(c, keys)
    original = fake.call

    def lost_answer(url, token, command, args):
        if command == "player_queues/move_item":
            original(url, token, command, args)  # the server moved the row ...
            raise ma_direct.MaError("unreachable", sent=True)  # ... and the answer was lost
        return original(url, token, command, args)

    fake.call = lost_answer  # type: ignore[method-assign]
    b = {"op": "move", "item": items["שיר 6"], "to": 4}
    from test_media_ma_direct import body as qbody

    req = qbody(**b)
    r = c.post(f"/api/v1/multimedia/devices/{keys['a']}/queue", json=req)
    assert r.status_code == 504 and r.json()["code"] == "action_outcome_unknown", r.text
    assert r.json()["details"]["outcome"] == "unknown" and r.json().get("retryable") is not True
    row = audit_rows(app, "media.queue")[-1]
    assert (row["decision"], row["details"].get("status")) == ("allowed", "unknown"), row
    ma_direct._STATE.update(state="ready", at=0.0, sticky=False)  # the circuit closed again: only the kept request id can stop a resend
    again = c.post(f"/api/v1/multimedia/devices/{keys['a']}/queue", json=req)
    assert again.status_code == 504 and len(_sent(fake, "player_queues/move_item")) == 1, "a second press of the same request shifts nothing"


def test_a_queue_edit_that_never_left_stays_unavailable(d):  # noqa: F811 - a fixture
    app, c, fake, bridge, keys, *_ = d
    connect(c)
    items = _rows(c, keys)
    original = fake.call

    def down(url, token, command, args):
        if command == "player_queues/move_item":
            raise ma_direct.MaError("unreachable")  # no connection: nothing left
        return original(url, token, command, args)

    fake.call = down  # type: ignore[method-assign]
    r = _post(c, keys, op="move", item=items["שיר 6"], to=4)
    assert (r.status_code, r.json()["code"]) == (503, "ma_unavailable"), r.text


# ---------------------------------------------------------------- VD4-12: the settle back-off and the per-recorder lock

def test_an_unreachable_recorder_is_read_once_per_pass_and_then_backs_off(settings, lost, monkeypatch):  # noqa: F811 - a fixture
    lost.mode = "lost"
    app = create_app(settings)
    with TestClient(app) as c:
        assert c.put("/api/v1/nvr/ntp", json={"host": "pool.ntp.org", "interval_min": 60}).status_code == 504
        assert c.put("/api/v1/nvr/ntp", json={"host": "time.example.org", "interval_min": 60}).status_code == 504
        old = (dt.datetime.now(UTC) - dt.timedelta(seconds=120)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
        with app.state.db.connection() as conn:
            conn.execute("UPDATE nvr_changes SET created_at = ? WHERE status = 'unknown'", (old,))
            assert conn.execute("SELECT COUNT(*) FROM nvr_changes WHERE status = 'unknown' AND target = 'ntp'").fetchone()[0] == 2
        reads: list[int] = []

        def unreachable(_settings=None):
            reads.append(1)
            raise ApiError(503, "nvr_unreachable", "x", retryable=True)

        monkeypatch.setattr(nvr_write, "_client", unreachable)
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 0
        assert len(reads) == 1, f"one read of the recorder per pass, not one per row ({len(reads)})"
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 0
        assert len(reads) == 1, "the next pass inside the back-off reads nothing"
        nvr_write._SETTLE_BACKOFF.clear()  # the back-off ended
        monkeypatch.setattr(nvr_write, "_client", lost.client)
        lost.mode = None
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 2, "readable again: both rows are settled"


def test_the_reboot_lock_is_per_recorder(settings, lost):  # noqa: F811 - a fixture
    assert nvr_system.command_lock("nvr-1") is nvr_system.command_lock("nvr-1")
    assert nvr_system.command_lock("nvr-1") is not nvr_system.command_lock("nvr-2")
    app = create_app(settings)
    done: list[str] = []
    with TestClient(app):
        held = nvr_system.command_lock("nvr-1")
        held.acquire()  # recorder 1's reboot PUT is hanging
        try:
            def other() -> None:
                with app.state.db.connection() as conn:
                    nvr_system.reboot(types.SimpleNamespace(nvr_recorder_id="nvr-2"), conn, None, client=lost.client())
                done.append("nvr-2")

            t = threading.Thread(target=other, daemon=True)
            t.start()
            t.join(timeout=10)
        finally:
            held.release()
        assert done == ["nvr-2"], "the reboot of recorder 2 did not wait for recorder 1"
        assert lost.sent.get("/ISAPI/System/reboot") == 1


def test_one_unreadable_row_does_not_hold_the_other_rows_of_its_recorder(settings, lost, monkeypatch):  # noqa: F811 - a fixture
    """Review 6 R6AD-06: the recorder ANSWERED one row's document with an error (a status): only that row backs off - the other rows of
    the same recorder are still read in this pass (the recorder-wide back-off is for a recorder that does not answer at all)."""
    lost.mode = "lost"
    app = create_app(settings)
    with TestClient(app) as c:
        assert c.put("/api/v1/nvr/ntp", json={"host": "pool.ntp.org", "interval_min": 60}).status_code == 504
        assert c.put("/api/v1/nvr/ntp", json={"host": "time.example.org", "interval_min": 60}).status_code == 504
        older = (dt.datetime.now(UTC) - dt.timedelta(seconds=200)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
        old = (dt.datetime.now(UTC) - dt.timedelta(seconds=120)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
        with app.state.db.connection() as conn:
            ids = [r["id"] for r in conn.execute("SELECT id FROM nvr_changes WHERE status = 'unknown' AND target = 'ntp' ORDER BY rowid").fetchall()]
            conn.execute("UPDATE nvr_changes SET created_at = ?, path = '/ISAPI/System/missing' WHERE id = ?", (older, ids[0]))  # read first; refused
            conn.execute("UPDATE nvr_changes SET created_at = ? WHERE id = ?", (old, ids[1]))
        reads: list[int] = []

        def counting(_settings=None):
            reads.append(1)
            return lost.client()

        monkeypatch.setattr(nvr_write, "_client", counting)
        lost.mode = None
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 1, "the readable row of the same recorder is settled"
        assert len(reads) == 2
        with app.state.db.connection(mode="read") as conn:
            st = {r["id"]: r["status"] for r in conn.execute("SELECT id, status FROM nvr_changes WHERE id IN (?, ?)", ids).fetchall()}
        assert st == {ids[0]: "unknown", ids[1]: "applied"}, st
        assert nvr_write.settle_unknown(app.state.db, _settings_of(app, settings)) == 0 and len(reads) == 2, "the refused row backs off alone"
