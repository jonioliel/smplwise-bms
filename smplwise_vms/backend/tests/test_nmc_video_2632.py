"""NMC-VIDEO-2632 (docs/changes/NMC-VIDEO-2632.md; private diagnosis nmc_webrtc_diag_2026-12-12, read-only):

2. The periodic stream sync ended at the first recorder whose stream source could not be built (NMC 12.12: `nvr_not_supported` 60 times
   in a day), so another recorder's 31 main streams stayed on an old source. Errors are per recorder now: the sync goes on, and the
   failing recorder is a warning in health (summary item + report line).
3. 93 go2rtc stream rewrites in a day, each cutting off everyone watching that camera. The applied source is recorded durably
   (services/go2rtc_applied.py), an unchanged stream is never rewritten - across a restart too - and a stream with viewers is rewritten
   only when its source really changed. Concurrent opens of one camera write it once.

Fakes only: an in-memory go2rtc `/api/streams` (httpx.MockTransport) and stand-in recorder sources. Made-up names and passwords; no
device, no go2rtc, no lab address. Only `smplwise_` streams are ever written.
"""
from __future__ import annotations

import dataclasses
import json
import logging
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import httpx
import pytest

from smplwise.db import Database
from smplwise.errors import ApiError
from smplwise.services import autosync, go2rtc_applied, health_report
from smplwise.services import go2rtc as g2
from smplwise.services.recorders import vendor_io

SRC = "ffmpeg:rtsp://viewer:Canary-Pw-2632@nvr-a.example.invalid:554/chID=1&streamType=sub#video=copy#raw=-bsf:v#raw=h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1#backchannel=0"
NAME = "smplwise_nvr-2_ch1_sub"
FOREIGN = "intercom_door_1"


def strip_userinfo(url: str) -> str:
    """What go2rtc 1.9.15+ shows of a source: the user and password taken out (also inside an `ffmpeg:` source)."""
    if url.startswith("ffmpeg:"):
        return "ffmpeg:" + strip_userinfo(url[len("ffmpeg:"):])
    p = urlsplit(url)
    host = p.hostname or ""
    return urlunsplit((p.scheme, f"{host}:{p.port}" if p.port else host, p.path, p.query, p.fragment))


class Server:
    """go2rtc's `/api/streams` in memory: hides credentials (1.10 shape), reports viewers per stream (`consumers`)."""

    def __init__(self, streams: dict[str, str] | None = None):
        self.store: dict[str, str] = {FOREIGN: "rtsp://door:pw@door.example.invalid/1", **(streams or {})}
        self.consumers: dict[str, int] = {}
        self.writes: list[tuple[str, str]] = []
        self.refuse_put = False

    def handler(self, request: httpx.Request) -> httpx.Response:
        name = request.url.params.get("name") or request.url.params.get("src")
        if request.method == "GET":
            return httpx.Response(200, json={n: {"producers": [{"url": strip_userinfo(u)}],
                                                 "consumers": [{"id": i} for i in range(self.consumers.get(n, 0))] or None}
                                             for n, u in self.store.items()})
        if request.method == "DELETE":
            self.writes.append(("DELETE", name))
            self.store.pop(name, None)
            return httpx.Response(200)
        if request.method == "PUT":
            if self.refuse_put:
                return httpx.Response(400)
            self.writes.append(("PUT", name))
            self.store[name] = request.url.params["src"]
            return httpx.Response(200)
        return httpx.Response(405)


def client_for(server: Server) -> g2.Go2rtc:
    c = g2.Go2rtc.__new__(g2.Go2rtc)
    c.base = "http://go2rtc.example.invalid:1984"
    c.auth = None
    c._client = lambda: httpx.Client(base_url=c.base, transport=httpx.MockTransport(server.handler))  # type: ignore[method-assign]
    return c


def restart(data_dir: Path) -> None:
    """A new add-on process: every memory empty, the record read back from the data folder (main.create_app attaches it)."""
    g2._reset_for_tests()
    go2rtc_applied._reset_for_tests()
    go2rtc_applied.attach(data_dir)


# ======================================================================================================== 3. the durable record


def test_an_unchanged_stream_is_not_rewritten_after_a_restart(tmp_path):
    """The NMC churn: go2rtc hides the credentials, so only the add-on's own record can vouch for them - it survives the restart now."""
    go2rtc_applied.attach(tmp_path)
    server = Server()
    assert client_for(server).ensure_stream(NAME, SRC) == "created"
    assert server.writes == [("PUT", NAME)]
    for _ in range(3):
        restart(tmp_path)
        assert client_for(server).ensure_stream(NAME, SRC) == "unchanged", "an unchanged stream is never deleted + re-created"
    assert server.writes == [("PUT", NAME)]
    assert FOREIGN in server.store and all(n.startswith("smplwise_") for _, n in server.writes), "a foreign stream is never touched"


def test_the_record_holds_keyed_digests_never_a_source(tmp_path):
    go2rtc_applied.attach(tmp_path)
    client_for(Server()).ensure_stream(NAME, SRC)
    state = (tmp_path / "go2rtc" / "applied_sources.json").read_text(encoding="ascii")
    assert "Canary-Pw-2632" not in state and "nvr-a.example" not in state and "rtsp" not in state and "viewer" not in state
    entry = json.loads(state)["streams"][NAME]
    assert len(entry["digest"]) == 64 and entry["at"].endswith("Z")
    assert len((tmp_path / "keys" / go2rtc_applied.KEY_NAME).read_bytes()) == 32
    # the digest is keyed: a plain SHA-256 of the name and the source (what a guess of the password would give) is not it
    import hashlib

    assert entry["digest"] != hashlib.sha256(f"{NAME}\n{SRC}".encode()).hexdigest()


def test_a_stream_with_viewers_is_not_rewritten_when_its_source_cannot_be_proven_changed(tmp_path):
    """First start after the upgrade: nothing recorded yet. A watched stream whose visible source matches is left alone (a rewrite would
    cut its viewers off); once nobody watches it is written once, and recorded."""
    go2rtc_applied.attach(tmp_path)
    server = Server({NAME: SRC})
    server.consumers[NAME] = 3
    g = client_for(server)
    for _ in range(5):
        assert g.ensure_stream(NAME, SRC) == "unchanged"
    assert server.writes == []
    server.consumers[NAME] = 0
    assert g.ensure_stream(NAME, SRC) == "updated"
    server.consumers[NAME] = 2
    restart(tmp_path)
    assert client_for(server).ensure_stream(NAME, SRC) == "unchanged"
    assert server.writes == [("DELETE", NAME), ("PUT", NAME)]


@pytest.mark.parametrize("change", ["visible", "password"])
def test_a_real_change_is_written_even_while_viewers_watch(tmp_path, change):
    go2rtc_applied.attach(tmp_path)
    server = Server()
    g = client_for(server)
    g.ensure_stream(NAME, SRC)
    server.consumers[NAME] = 4
    new = SRC.replace("streamType=sub", "streamType=sub1") if change == "visible" else SRC.replace("Canary-Pw-2632", "Canary-New-2632")
    restart(tmp_path)  # across a restart too: the record says what was written before
    assert client_for(server).ensure_stream(NAME, new) == "updated"
    assert server.store[NAME] == new
    assert client_for(server).ensure_stream(NAME, new) == "unchanged"


def test_a_colour_filter_change_is_a_real_change(tmp_path):
    """The colour fix's codec guard (COLOR-FOLLOWUP-2621) leaving the filter out changes the visible source: written (by design)."""
    go2rtc_applied.attach(tmp_path)
    server = Server()
    g = client_for(server)
    g.ensure_stream(NAME, SRC)
    server.consumers[NAME] = 1
    plain = SRC.split("#raw=")[0] + "#backchannel=0"
    assert g.ensure_stream(NAME, plain) == "updated"


def test_two_concurrent_opens_of_one_camera_write_it_once(tmp_path):
    """A wall tile's WebRTC attempt and its MSE fallback (or two viewers) each read the listing before either wrote: one write."""
    go2rtc_applied.attach(tmp_path)
    server = Server({NAME: SRC.replace("Canary-Pw-2632", "Old-Pw")})
    go2rtc_applied.record(NAME, SRC.replace("Canary-Pw-2632", "Old-Pw"))
    g = client_for(server)
    first, second = g.list_streams(), g.list_streams()
    assert isinstance(first, g2.Listing) and first.fetched_at > 0
    assert g.ensure_stream(NAME, SRC, streams=first) == "updated"
    assert g.ensure_stream(NAME, SRC, streams=second) == "unchanged", "the stale listing does not trigger a second rewrite"
    assert server.writes == [("DELETE", NAME), ("PUT", NAME)]
    # a caller's plain dict (no read time) is decided as before: from what it shows
    assert g.ensure_stream(NAME, SRC, streams={NAME: g2.StreamInfo(name=NAME, sources=[strip_userinfo(SRC)], online=False)}) == "unchanged"


def test_a_refused_or_broken_write_forgets_the_record(tmp_path):
    go2rtc_applied.attach(tmp_path)
    server = Server()
    g = client_for(server)
    g.ensure_stream(NAME, SRC)
    other = "smplwise_nvr-2_ch2_sub"
    g.ensure_stream(other, SRC.replace("chID=1", "chID=2"))
    server.refuse_put = True
    with pytest.raises(ApiError) as e:
        g.ensure_stream(NAME, SRC.replace("streamType=sub", "streamType=sub1"))
    assert e.value.code == "media_error" and go2rtc_applied.recorded(NAME) is None
    assert other in json.loads((tmp_path / "go2rtc" / "applied_sources.json").read_text())["streams"]
    g.delete_stream(other)
    assert json.loads((tmp_path / "go2rtc" / "applied_sources.json").read_text())["streams"] == {}


def test_a_damaged_state_file_or_a_missing_key_starts_empty_and_still_works(tmp_path, caplog):
    go2rtc_applied.attach(tmp_path)
    client_for(Server()).ensure_stream(NAME, SRC)
    state = tmp_path / "go2rtc" / "applied_sources.json"
    state.write_text("{not json", encoding="ascii")
    with caplog.at_level(logging.WARNING, logger="smplwise.go2rtc"):
        restart(tmp_path)
    assert go2rtc_applied.view() == {"streams": 0, "durable": True}
    assert any("not valid" in r.getMessage() for r in caplog.records)
    # digests whose key is gone cannot match anything: dropped, never trusted
    client_for(Server()).ensure_stream(NAME, SRC)
    (tmp_path / "keys" / go2rtc_applied.KEY_NAME).unlink()
    restart(tmp_path)
    assert go2rtc_applied.view()["streams"] == 0
    # a foreign or malformed name in the file is never loaded
    state.write_text(json.dumps({"format": 1, "streams": {FOREIGN: {"digest": "a" * 64}, NAME: {"digest": "short"}}}), encoding="ascii")
    restart(tmp_path)
    assert go2rtc_applied.view()["streams"] == 0


def test_not_attached_it_is_memory_only_as_before(tmp_path):
    server = Server()
    assert client_for(server).ensure_stream(NAME, SRC) == "created"
    assert go2rtc_applied.view() == {"streams": 1, "durable": False}
    assert client_for(server).ensure_stream(NAME, SRC) == "unchanged"
    assert not any(tmp_path.iterdir())


def test_create_app_attaches_the_record_to_its_data_folder(settings):
    from smplwise.main import create_app

    create_app(settings)
    assert go2rtc_applied.view()["durable"] is True
    go2rtc_applied.record(NAME, SRC)
    assert (settings.data_dir / "go2rtc" / "applied_sources.json").is_file()


# ======================================================================================================== 2. per-recorder sync


class FakeClient:
    """The stream sync's go2rtc (the `streams=` signature of the real adapter); `down` = go2rtc unavailable."""

    store: dict[str, str] = {}
    writes: list[str] = []
    down = False
    refuse: set[str] = set()

    def __init__(self, _settings):
        pass

    def list_streams(self):
        if FakeClient.down:
            raise ApiError(503, "media_unavailable", "go2rtc אינו זמין כרגע.", retryable=True)
        return {n: g2.StreamInfo(name=n, sources=[s], online=False) for n, s in FakeClient.store.items()}

    def ensure_stream(self, name, src, check=None, streams=None):
        assert name.startswith("smplwise_")
        if name in FakeClient.refuse:
            raise ApiError(503, "media_error", "go2rtc סירב ליצור את הזרם.", details={"status": 400, "stream": name})
        outcome = "unchanged" if FakeClient.store.get(name) == src else ("updated" if name in FakeClient.store else "created")
        FakeClient.store[name] = src
        FakeClient.writes.append(name)
        return outcome

    def delete_stream(self, name):
        FakeClient.store.pop(name, None)


CAMS = {"nvr-1": (1, 2), "nvr-2": (1, 2, 3), "nvr-3": (1, 2)}


@pytest.fixture()
def sync(settings, monkeypatch):
    s = dataclasses.replace(settings, nvr_host="nvr-a.example.invalid", nvr_user="viewer", nvr_password="Canary-Pw-2632",
                            go2rtc_url="http://go2rtc.example.invalid:1984")
    db = Database(s.db_path)
    from smplwise.main import create_app

    create_app(s)  # migrations
    with db.connection() as conn:
        for rid, chans in CAMS.items():
            autosync.ensure_recorder(conn, name=f"מקליט {rid[-1]}", recorder_id=rid)
            for ch in chans:
                conn.execute("INSERT INTO cameras(id, recorder_id, channel, name_source, sort_order, main_track, sub_track, capabilities_json, status, "
                             "last_seen_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NULL, '{}', 'online', NULL, '2026-12-12T00:00:00Z', "
                             "'2026-12-12T00:00:00Z')", (f"{rid}-{ch}", rid, ch, f"cam {ch}", ch, ch))
    monkeypatch.setattr(autosync, "settings_for", lambda base, rid: dataclasses.replace(base, nvr_vendor="provision_isr", nvr_recorder_id=rid))
    errors: dict[tuple[str, int, str], ApiError] = {}
    asked: list[tuple[str, int, str]] = []

    def url(self, rs, rid, channel, profile, codec=None):
        asked.append((rid, int(channel), profile))
        exc = errors.get((rid, int(channel), profile))
        if exc is not None:
            raise exc
        return f"ffmpeg:rtsp://viewer:Canary-Pw-2632@{rid}.example.invalid:554/chID={channel}&streamType={profile}#video=copy"

    monkeypatch.setattr(vendor_io.LiveSources, "url", url)
    monkeypatch.setattr(g2, "Go2rtc", FakeClient)
    FakeClient.store, FakeClient.writes, FakeClient.down, FakeClient.refuse = {FOREIGN: "rtsp://door.example.invalid/1"}, [], False, set()
    monkeypatch.setattr(autosync, "_discover_one", lambda *_a, **_k: True)
    monkeypatch.setattr(autosync, "ready_ids", lambda _s: list(CAMS))
    monkeypatch.setattr(autosync, "ready", lambda _s: True)
    return s, db, errors, asked


def test_one_recorder_failing_never_stops_the_sync_for_the_others(sync, caplog):
    """The NMC case: the first recorder's error ended the run, so the next recorders' streams were never refreshed."""
    s, db, errors, asked = sync
    errors[("nvr-1", 1, "sub")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")  # one channel: its other streams are tried
    errors[("nvr-2", 1, "sub")] = ApiError(503, "source_unavailable", "ה־NVR אינו זמין.")  # the recorder itself: not asked again
    with db.connection() as conn:
        r = autosync.ensure_streams(s, conn, reason="periodic")
    assert r["failed_recorders"] == {"nvr-1": "nvr_not_supported", "nvr-2": "source_unavailable"}
    assert sorted(n for n in FakeClient.store if n.startswith("smplwise_nvr-3_")) == ["smplwise_nvr-3_ch1_main", "smplwise_nvr-3_ch1_sub",
                                                                                       "smplwise_nvr-3_ch2_main", "smplwise_nvr-3_ch2_sub"]
    assert "smplwise_nvr-1_ch1_main" in FakeClient.store and "smplwise_nvr-1_ch2_sub" in FakeClient.store
    assert "smplwise_nvr-1_ch1_sub" not in FakeClient.store
    assert [a for a in asked if a[0] == "nvr-2"] == [("nvr-2", 1, "sub")], "an unreachable recorder is asked once per run, not per camera"
    assert not any(n.startswith("smplwise_nvr-2_") for n in FakeClient.store)
    assert autosync.STREAM_FAILURES["nvr-1"]["streams"] == 1 and autosync.STREAM_FAILURES["nvr-2"]["streams"] == 6
    assert r["skipped"] == 7 and r["created"] == 7 and r["foreign_streams_untouched"] == 1
    assert FakeClient.store[FOREIGN] == "rtsp://door.example.invalid/1"


def test_the_failing_recorder_is_a_warning_in_health_and_clears_when_it_works(sync, caplog):
    s, db, errors, _asked = sync
    errors[("nvr-1", 2, "main")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")
    with caplog.at_level(logging.INFO, logger="smplwise.autosync"):
        for _ in range(3):
            autosync.run_once(db, s, reason="periodic")
    assert autosync.STATE["streams_last_error"] is None and autosync.STATE["streams_last_ok"], "the run itself completed"
    lines = [rec.getMessage() for rec in caplog.records if "nvr-1" in rec.getMessage()]
    assert len(lines) == 1 and "nvr_not_supported" in lines[0], "said once, not every 10 minutes"
    with db.connection(mode="read") as conn:
        items = health_report.summary(s, conn)["items"]
        checks = {c["id"]: c for c in health_report.build(s, conn, probe=False)["checks"]}
    item = next(i for i in items if i["id"] == "stream_sync_nvr-1")
    assert item["status"] == "warn" and item["recorder_id"] == "nvr-1" and "מקליט 1" in item["label"]
    assert not [i for i in items if i["status"] == "error" and i["id"].startswith("stream_sync")]
    assert checks["stream_sync"]["status"] == "warn" and checks["stream_sync"]["meta"]["recorders"][0]["code"] == "nvr_not_supported"
    assert "Canary" not in json.dumps(items) + json.dumps(checks["stream_sync"]) and "example.invalid" not in json.dumps(checks["stream_sync"])

    errors.clear()
    caplog.clear()
    with caplog.at_level(logging.INFO, logger="smplwise.autosync"):
        autosync.run_once(db, s, reason="periodic")
    assert autosync.STREAM_FAILURES == {}
    assert any("synced again" in rec.getMessage() for rec in caplog.records)
    with db.connection(mode="read") as conn:
        assert not [i for i in health_report.summary(s, conn)["items"] if i["id"].startswith("stream_sync")]
        assert "stream_sync" not in {c["id"] for c in health_report.build(s, conn, probe=False)["checks"]}


def test_a_stream_go2rtc_refuses_is_counted_for_its_recorder_and_the_run_goes_on(sync):
    s, db, _errors, _asked = sync
    FakeClient.refuse = {"smplwise_nvr-1_ch1_sub"}
    with db.connection() as conn:
        r = autosync.ensure_streams(s, conn, reason="periodic")
    assert r["failed_recorders"] == {"nvr-1": "media_error"} and "smplwise_nvr-3_ch2_main" in FakeClient.store


def test_go2rtc_unavailable_is_still_the_runs_outcome(sync):
    s, db, _errors, _asked = sync
    autosync.STREAM_FAILURES["nvr-9"] = {"code": "x", "streams": 1, "at": "2026-12-12T00:00:00Z"}
    FakeClient.down = True
    autosync.run_once(db, s, reason="periodic")
    assert autosync.STATE["streams_last_error"] == "media_unavailable"
    assert "nvr-9" in autosync.STREAM_FAILURES, "an incomplete run does not clear the per-recorder record"


# ======================================================================================================== 1. the answer bound (server side)


def test_an_answer_timeout_fallback_is_audited_but_never_counted_as_an_ice_miss():
    """The player names `transport_fallback=answer_timeout` on the MSE socket that replaces a WebRTC attempt go2rtc did not answer in
    time: recorded on the audit rows, accepted by the route's pattern, never a "WebRTC from outside" miss (the network was not tested)."""
    import re

    from smplwise.routers import media as media_router
    from smplwise.services import webrtc_reach as wr

    class Ws:
        scope = {"state": {"sw_channel": "local"}}

    assert re.fullmatch(media_router.TRANSPORT_FALLBACK_PATTERN, "answer_timeout")
    d = media_router.transport_fallback_details(Ws(), "answer_timeout")
    assert d == {"transport_fallback": {"from": "webrtc", "to": "mse", "reason": "answer_timeout", "channel": "local"}}
    assert wr.OBSERVED.view()["ice_timeouts"] == {"local": 0, "remote": 0}
    assert "answer_timeout" in wr.FALLBACK_REASONS


def test_the_answer_wait_is_a_bounded_setting_with_a_default(settings):
    from fastapi.testclient import TestClient

    from conftest import as_user
    from smplwise.main import create_app

    c = TestClient(create_app(settings))
    c.headers.update(as_user("joni"))
    assert c.get("/api/v1/settings").json()["settings"]["media.webrtc_answer_s"] == 10
    for bad in (2, 31, "x"):
        assert c.patch("/api/v1/settings", json={"media.webrtc_answer_s": bad}).status_code == 422
    r = c.patch("/api/v1/settings", json={"media.webrtc_answer_s": 15})
    assert r.status_code == 200, r.text
    assert c.get("/api/v1/settings").json()["settings"]["media.webrtc_answer_s"] == 15


def test_the_health_routes_carry_the_recorder_warning_on_the_wire(settings):
    """SW_WIRE_STRICT: the summary item and the report line fit the published response models."""
    from fastapi.testclient import TestClient

    from conftest import as_user
    from smplwise.main import create_app

    s = dataclasses.replace(settings, nvr_user="viewer", nvr_password="Canary-Pw-2632", go2rtc_url="http://go2rtc.example.invalid:1984")
    c = TestClient(create_app(s))
    c.headers.update(as_user("joni"))
    autosync.STREAM_FAILURES["nvr-2"] = {"code": "nvr_not_supported", "streams": 31, "at": "2026-12-12T08:00:00Z"}
    summary = c.get("/api/v1/health/summary")
    assert summary.status_code == 200, summary.text
    item = next(i for i in summary.json()["items"] if i["id"] == "stream_sync_nvr-2")
    assert item["status"] == "warn" and item["recorder_id"] == "nvr-2"
    report = c.get("/api/v1/health/report")
    assert report.status_code == 200, report.text
    line = next(ch for ch in report.json()["checks"] if ch["id"] == "stream_sync")
    assert line["status"] == "warn" and "31" in line["detail"] and "nvr_not_supported" in line["detail"]
