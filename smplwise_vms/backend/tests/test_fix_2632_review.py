"""FIX-2632-REVIEW (docs/changes/FIX-2632-REVIEW.md): the findings of the 2.63.2 code review.

1. A WATCHED stream was always judged "different" and re-created: go2rtc lists a connected producer by its connection's address (for an
   `ffmpeg:` source ffmpeg's input alone, for a native source the address without its `#` parameters), never by the configured source.
   The durable record decides for such a stream now: unchanged settings write nothing, a changed colour fix or password is written.
2. The audit row of a stream sync is written when the set of failing recorders changes, not at every run; the health texts say N of M.
3. A playback generation (`create_stream`) is never recorded - no state-file write per seek.
4. `force`: write every stream again whatever is listed and recorded.
5. The manual sync's answer and the setup wizard's step name the recorders whose streams were not built.

Fakes only: go2rtc's `/api/streams` in memory in the go2rtc 1.10.0 shape (httpx.MockTransport; the shape is taken from go2rtc's source,
tests/fixtures/go2rtc/streams_1_10_0_active.json), stand-in recorder sources. Made-up hosts and passwords; no device, no go2rtc.
"""
from __future__ import annotations

import dataclasses
import json
from pathlib import Path
from urllib.parse import quote

import httpx
import pytest

from smplwise.errors import ApiError
from smplwise.services import autosync, go2rtc_applied, health_report, setup_wizard
from smplwise.services import go2rtc as g2

from test_nmc_video_2632 import CAMS, FOREIGN, client_for, restart
from test_nmc_video_2632 import sync  # noqa: F401 - the fixture (three Provision recorders, stand-in sources)

REAL_GO2RTC = g2.Go2rtc  # the `sync` fixture puts a stand-in there; `real_sync` runs the real adapter
FIX = Path(__file__).parent / "fixtures" / "go2rtc"
FILTER = "#raw=-bsf:v#raw=h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"
NAME = "smplwise_nvr-2_ch3_sub"
URL = "rtsp://viewer:Canary-Pw-2632@nvr-b.example.invalid:554/chID=3&streamType=sub"
SRC = f"ffmpeg:{URL}#video=copy{FILTER}#backchannel=0"
SRC_NO_FILTER = f"ffmpeg:{URL}#video=copy#backchannel=0"
SRC_NEW_PASSWORD = SRC.replace("Canary-Pw-2632", "Canary-Pw-2633")
NATIVE = "rtsp://viewer:Canary-Pw-2632@nvr-c.example.invalid:554/chID=2&streamType=sub#backchannel=0"
VARIANT = f"ffmpeg:{NAME}#video=h264"


def mask(url: str) -> str:
    """go2rtc 1.10.0 pkg/creds: every userinfo of an answer is `***`."""
    return url.replace("viewer:Canary-Pw-2632@", "***@").replace("viewer:Canary-Pw-2633@", "***@")


def connected_url(src: str) -> str:
    """What go2rtc 1.10.0 lists as the `url` of a CONNECTED producer of the configured source `src` (see the fixture's note)."""
    body, _sep, _params = src.partition("#")
    if body.startswith("ffmpeg:"):
        inner = body[len("ffmpeg:"):]
        if "://" not in inner:
            return f"rtsp://127.0.0.1:8554/{inner}?video&source=ffmpeg:{quote(src, safe='')}"
        return mask(inner)
    return mask(body)


def command_of(src: str) -> str:
    """The `source` go2rtc 1.10.0 lists for a running `ffmpeg:` producer: its command, each `#raw=` value one argument after `-i`."""
    raws = [p[len("raw="):] for p in src.split("#")[1:] if p.startswith("raw=")]
    return " ".join(["exec:ffmpeg -hide_banner -v error -allowed_media_types video -rtsp_flags prefer_tcp -i", connected_url(src), *raws,
                     "-c:v copy -an -rtsp_transport tcp -f rtsp rtsp://127.0.0.1:8554/0f1e2d3c4b5a69788796a5b4c3d2e1f0"])


class Server10:
    """go2rtc 1.10.0's `/api/streams` in memory: an idle stream is `{"url": <the source, userinfo masked>}`, a watched one (`viewers`)
    is its connection - the `url` of `connected_url`, never the configured source."""

    def __init__(self, streams: dict[str, str] | None = None):
        self.store: dict[str, str] = {FOREIGN: "rtsp://door:pw@door.example.invalid/1", **(streams or {})}
        self.viewers: dict[str, int] = {}
        self.writes: list[tuple[str, str]] = []

    def watch(self, *names: str, viewers: int = 2) -> None:
        for n in names or [n for n in self.store if n.startswith("smplwise_")]:
            self.viewers[n] = viewers

    def handler(self, request: httpx.Request) -> httpx.Response:
        name = request.url.params.get("name") or request.url.params.get("src")
        if request.method == "GET":
            out = {}
            for n, src in self.store.items():
                v = self.viewers.get(n, 0)
                if v:
                    out[n] = {"producers": [{"id": 1, "format_name": "rtsp", "protocol": "rtsp+tcp", "remote_addr": "192.0.2.20:554",
                                             "url": connected_url(src), "medias": ["video, recvonly, H264"], "bytes_recv": 1000,
                                             **({"source": command_of(src)} if src.startswith("ffmpeg:") else {})}],
                              "consumers": [{"id": 10 + i, "format_name": "webrtc"} for i in range(v)]}
                else:
                    out[n] = {"producers": [{"url": "ffmpeg:" + mask(src[7:]) if src.startswith("ffmpeg:") else mask(src)}], "consumers": None}
            return httpx.Response(200, json=out)
        if request.method == "DELETE":
            self.writes.append(("DELETE", name))
            self.store.pop(name, None)
            self.viewers.pop(name, None)  # the re-created stream starts idle
            return httpx.Response(200)
        if request.method == "PUT":
            self.writes.append(("PUT", name))
            self.store[name] = request.url.params["src"]
            return httpx.Response(200)
        return httpx.Response(405)


def listed(fixture: str) -> dict[str, g2.StreamInfo]:
    data = json.loads((FIX / fixture).read_text(encoding="utf-8"))
    g = g2.Go2rtc.__new__(g2.Go2rtc)
    g.base = "http://go2rtc.example.invalid:1984"
    g.auth = None
    g._client = lambda: httpx.Client(base_url=g.base, transport=httpx.MockTransport(lambda r: httpx.Response(200, json=data)))  # type: ignore[method-assign]
    return g.list_streams()


# ============================================================================================ 1. a watched stream (connected producer)


def test_the_fixture_is_the_shape_this_fix_is_about():
    s = listed("streams_1_10_0_active.json")
    watched = s[NAME]
    assert watched.connected and watched.consumers == 2 and watched.state == "active"
    assert watched.sources == ["rtsp://***@nvr-b.example.invalid:554/chID=3&streamType=sub"], "ffmpeg's input, not the configured source"
    assert not s["smplwise_nvr-2_ch3_main"].connected and s["smplwise_nvr-2_ch3_main"].sources[0].startswith("ffmpeg:")
    assert g2.compare_source(watched.sources[0], SRC) == g2.DIFFERENT, "the plain comparison is what re-created every watched stream"


@pytest.mark.parametrize("name, wanted", [
    (NAME, SRC),  # an ffmpeg source with the colour fix: listed as ffmpeg's input
    (NAME, SRC_NO_FILTER),  # ... the `#` parameters are not listed at all, so this matches what is shown too
    ("smplwise_nvr-3_ch2_sub", NATIVE),  # a native source: listed without its `#` parameters
    ("smplwise_nvr-2_ch3_sub_h264", VARIANT),  # the H.264 variant: go2rtc's loopback address of the base stream
    ("smplwise_nvr-1_ch1_main", "rtsp://viewer:Canary-Pw-2632@nvr-a.example.invalid:554/Streaming/Channels/101"),  # no `#` parameter: as before
])
def test_a_connected_producer_matches_its_configured_source_only_as_far_as_it_shows(name, wanted):
    s = listed("streams_1_10_0_active.json")[name]
    assert s.connected
    assert g2.compare_connected(s.sources[0], wanted) == g2.SAME_IF_HIDDEN, "never SAME: the hidden part is the record's to vouch for"


@pytest.mark.parametrize("name, wanted", [
    (NAME, SRC.replace("nvr-b.", "nvr-x.")),  # another host
    (NAME, SRC.replace("chID=3", "chID=4")),  # another channel
    (NAME, SRC.replace(":554", ":8554")),  # another port
    (NAME, "ffmpeg:smplwise_nvr-2_ch3_main#video=h264"),  # a stream-name input, but an address is listed
    ("smplwise_nvr-3_ch2_sub", NATIVE.replace("streamType=sub", "streamType=main")),
    ("smplwise_nvr-2_ch3_sub_h264", "ffmpeg:smplwise_nvr-2_ch4_sub#video=h264"),  # the variant of another camera
    ("smplwise_nvr-2_ch3_sub_h264", f"ffmpeg:{URL}#video=h264"),  # an address input, but the loopback is listed
    ("smplwise_nvr-1_ch1_main", "rtsp://viewer:Canary-Pw-2632@nvr-a.example.invalid:554/Streaming/Channels/201"),
])
def test_a_connected_producer_of_another_source_is_still_different(name, wanted):
    s = listed("streams_1_10_0_active.json")[name]
    assert g2.compare_connected(s.sources[0], wanted) == g2.DIFFERENT
    assert g2.stream_decision(name, s, wanted) == g2.WRITE


def test_the_decision_for_a_watched_stream_is_the_records(tmp_path):
    go2rtc_applied.attach(tmp_path)
    s = listed("streams_1_10_0_active.json")[NAME]
    assert g2.stream_decision(NAME, s, SRC) == g2.DEFER, "nothing recorded and viewers attached: left alone (NMC-VIDEO-2632)"
    go2rtc_applied.record(NAME, SRC)
    assert g2.stream_decision(NAME, s, SRC) == g2.UNCHANGED
    assert g2.stream_decision(NAME, s, SRC_NO_FILTER) == g2.WRITE, "the colour fix was switched off: a real change, viewers or not"
    assert g2.stream_decision(NAME, s, SRC_NEW_PASSWORD) == g2.WRITE
    assert g2.stream_decision("smplwise_nvr-2_ch9_sub", None, SRC) == g2.WRITE, "a missing stream is always written"


def test_the_running_ffmpeg_command_shows_a_colour_fix_change_without_any_record(tmp_path):
    """go2rtc 1.10.0 lists the command of a running `ffmpeg:` producer (`source`): its `-bsf:v <chain>` is the colour fix as it runs now."""
    go2rtc_applied.attach(tmp_path)
    s = listed("streams_1_10_0_active.json")[NAME]
    assert s.command and s.command.startswith("exec:ffmpeg ") and " -bsf:v h264_metadata=" in s.command
    assert listed("streams_1_10_0_active.json")["smplwise_nvr-3_ch2_sub"].command is None, "a native producer has no command"
    assert g2.compare_connected(s.sources[0], SRC, s.command) == g2.SAME_IF_HIDDEN
    assert g2.compare_connected(s.sources[0], SRC_NO_FILTER, s.command) == g2.DIFFERENT, "it runs a filter the wanted source has none of"
    newer = SRC.replace("h264_metadata=", "filter_units=remove_types=6,h264_metadata=")
    assert g2.compare_connected(s.sources[0], newer, s.command) == g2.DIFFERENT, "another filter chain"
    plain = dataclasses.replace(s, command=s.command.replace(" -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1", ""))
    assert g2.compare_connected(plain.sources[0], SRC, plain.command) == g2.DIFFERENT, "it runs no filter and the wanted source has one"
    assert g2.compare_connected(plain.sources[0], SRC_NO_FILTER, plain.command) == g2.SAME_IF_HIDDEN
    # nothing recorded, two viewers: a real colour-fix change is written at once, an unchanged stream is left alone
    assert go2rtc_applied.matches(NAME, SRC) is None
    assert g2.stream_decision(NAME, s, SRC_NO_FILTER) == g2.WRITE and g2.stream_decision(NAME, s, SRC) == g2.DEFER


@pytest.mark.parametrize("src", [SRC, NATIVE, VARIANT])
def test_a_watched_stream_with_unchanged_settings_is_never_rewritten(tmp_path, src):
    """NMC 12.12: 93 rewrites in a day - every further open of a camera somebody already watched (a WebRTC attempt, then its MSE
    fallback) and every stream sync re-created the stream."""
    go2rtc_applied.attach(tmp_path)
    server = Server10({"smplwise_nvr-2_ch3_sub": SRC} if src == VARIANT else None)
    name = NAME + "_h264" if src == VARIANT else NAME
    assert client_for(server).ensure_stream(name, src) == "created"
    server.watch(name)
    for _ in range(5):
        assert client_for(server).ensure_stream(name, src) == "unchanged"
    restart(tmp_path)
    assert client_for(server).ensure_stream(name, src) == "unchanged", "across a restart of the add-on too"
    assert server.writes == [("PUT", name)]
    assert FOREIGN in server.store


@pytest.mark.parametrize("changed", [SRC_NO_FILTER, SRC_NEW_PASSWORD, SRC.replace("chID=3", "chID=5")])
def test_a_changed_setting_is_written_to_a_watched_stream(tmp_path, changed):
    go2rtc_applied.attach(tmp_path)
    server = Server10()
    client_for(server).ensure_stream(NAME, SRC)
    server.watch(NAME, viewers=4)
    assert client_for(server).ensure_stream(NAME, changed) == "updated"
    assert server.store[NAME] == changed and server.writes == [("PUT", NAME), ("DELETE", NAME), ("PUT", NAME)]
    server.watch(NAME)
    assert client_for(server).ensure_stream(NAME, changed) == "unchanged", "written once, then the record vouches for it"
    assert go2rtc_applied.matches(NAME, SRC) is False


def test_a_missing_stream_is_written_whatever_the_record_says(tmp_path):
    """go2rtc lost the stream (restarted without its configuration, reinstalled): the record never stands in for the stream itself."""
    go2rtc_applied.attach(tmp_path)
    server = Server10()
    client_for(server).ensure_stream(NAME, SRC)
    server.store.pop(NAME)
    assert go2rtc_applied.matches(NAME, SRC) is True
    assert client_for(server).ensure_stream(NAME, SRC) == "created"
    assert server.writes == [("PUT", NAME), ("PUT", NAME)]


@pytest.fixture()
def real_sync(sync, monkeypatch, tmp_path):  # noqa: F811
    """The stream sync of the `sync` fixture through the REAL adapter, against a go2rtc 1.10.0 stand-in."""
    s, db, errors, asked = sync
    server = Server10()
    real = REAL_GO2RTC

    def adapter(_settings):
        c = real.__new__(real)
        c.base = "http://go2rtc.example.invalid:1984"
        c.auth = None
        c._client = lambda: httpx.Client(base_url=c.base, transport=httpx.MockTransport(server.handler))  # type: ignore[method-assign]
        return c

    monkeypatch.setattr(g2, "Go2rtc", adapter)
    go2rtc_applied.attach(tmp_path / "applied")
    return s, db, errors, server


def test_repeated_periodic_syncs_leave_every_watched_stream_alone(real_sync, tmp_path):
    """The regression the per-recorder sync would have shipped: the sync reaches every recorder now, and each run re-created each
    watched Provision stream."""
    s, db, _errors, server = real_sync
    with db.connection() as conn:
        first = autosync.ensure_streams(s, conn, reason="startup")
    total = 2 * sum(len(c) for c in CAMS.values())
    assert first["created"] == total and len(server.writes) == total
    server.watch()  # every one of our streams is being watched from here on
    for _ in range(4):
        with db.connection() as conn:
            r = autosync.ensure_streams(s, conn, reason="periodic")
        assert (r["created"], r["updated"], r["unchanged"]) == (0, 0, total)
    restart(tmp_path / "applied")
    with db.connection() as conn:
        r = autosync.ensure_streams(s, conn, reason="startup")
    assert r["unchanged"] == total and len(server.writes) == total, "not one DELETE + PUT of a watched stream"
    assert server.store[FOREIGN] == "rtsp://door:pw@door.example.invalid/1" and r["foreign_streams_untouched"] == 1


def test_a_sync_writes_a_watched_stream_whose_source_changed(real_sync, monkeypatch):
    s, db, _errors, server = real_sync
    with db.connection() as conn:
        autosync.ensure_streams(s, conn, reason="startup")
    server.watch()
    before = len(server.writes)
    from smplwise.services.recorders import vendor_io

    plain = vendor_io.LiveSources.url
    # the colour fix of nvr-2 switched on (an add-on restart applied the saved connection): its sources carry the filter now
    monkeypatch.setattr(vendor_io.LiveSources, "url", lambda self, rs, rid, ch, profile, codec=None: plain(self, rs, rid, ch, profile, codec) + (FILTER if rid == "nvr-2" else ""))
    with db.connection() as conn:
        r = autosync.ensure_streams(s, conn, reason="periodic")
    assert r["updated"] == 2 * len(CAMS["nvr-2"]) and r["unchanged"] == 2 * (len(CAMS["nvr-1"]) + len(CAMS["nvr-3"]))
    assert {n for _op, n in server.writes[before:]} == {f"smplwise_nvr-2_ch{c}_{p}" for c in CAMS["nvr-2"] for p in ("sub", "main")}


# ============================================================================================ 4. force


def test_force_writes_every_stream_again_and_only_ours(real_sync):
    s, db, _errors, server = real_sync
    with db.connection() as conn:
        autosync.ensure_streams(s, conn, reason="startup")
    total = len(server.writes)
    server.watch("smplwise_nvr-1_ch1_sub")
    with db.connection() as conn:
        assert autosync.ensure_streams(s, conn, reason="manual")["updated"] == 0
        r = autosync.ensure_streams(s, conn, reason="manual", force=True)
    assert r["forced"] is True and r["updated"] == total and r["unchanged"] == 0
    assert all(n.startswith("smplwise_") for _op, n in server.writes) and server.store[FOREIGN] == "rtsp://door:pw@door.example.invalid/1"
    with db.connection(mode="read") as conn:
        rows = conn.execute("SELECT details_json FROM audit_log WHERE action = 'media.streams.sync' ORDER BY id").fetchall()
    assert json.loads(rows[-1]["details_json"]).get("forced") is True and "forced" not in json.loads(rows[-2]["details_json"])


def test_a_stand_in_client_without_force_is_never_forced(sync):  # noqa: F811
    s, db, _errors, _asked = sync
    with db.connection() as conn:
        r = autosync.ensure_streams(s, conn, reason="manual", force=True)
    assert r["forced"] is False


# ============================================================================================ 3. transient streams are not recorded


def test_a_playback_generation_is_never_recorded_and_writes_no_state_file(tmp_path):
    go2rtc_applied.attach(tmp_path)
    server = Server10()
    g = client_for(server)
    for n in range(20):
        name = f"smplwise_pb_i1_s1_g{n}"
        assert g.create_stream(name, f"ffmpeg:rtsp://viewer:Canary-Pw-2632@nvr-b.example.invalid:554/playback?t={n}#video=copy") == "created"
        g.delete_stream(name)
    assert go2rtc_applied.view()["streams"] == 0
    assert not (tmp_path / "go2rtc" / go2rtc_applied.STATE_NAME).exists(), "no write (and no fsync) per seek"
    g.ensure_stream(NAME, SRC)
    assert list(json.loads((tmp_path / "go2rtc" / go2rtc_applied.STATE_NAME).read_text(encoding="ascii"))["streams"]) == [NAME]


# ============================================================================================ 2. audit on change, N of M


def audits(db) -> list[dict]:
    with db.connection(mode="read") as conn:
        return [json.loads(r["details_json"]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'media.streams.sync' ORDER BY id")]


def test_a_lasting_failure_is_audited_once_not_at_every_run(sync):  # noqa: F811
    """NMC: one channel its recorder never serves - `or failures` wrote an audit row every 10 minutes for good."""
    s, db, errors, _asked = sync
    errors[("nvr-1", 2, "main")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")
    for _ in range(5):
        autosync.run_once(db, s, reason="periodic")
    rows = audits(db)
    assert len(rows) == 1 and rows[0]["failed_recorders"] == {"nvr-1": "nvr_not_supported"}, "the run that created the streams and met the failure"
    errors[("nvr-1", 2, "main")] = ApiError(503, "source_error", "ה־NVR החזיר שגיאה.")
    autosync.run_once(db, s, reason="periodic")
    autosync.run_once(db, s, reason="periodic")
    assert len(audits(db)) == 2, "another code is a change"
    errors[("nvr-3", 1, "sub")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")
    autosync.run_once(db, s, reason="periodic")
    autosync.run_once(db, s, reason="periodic")
    assert len(audits(db)) == 3, "another recorder failing is a change"
    errors.clear()
    autosync.run_once(db, s, reason="periodic")
    autosync.run_once(db, s, reason="periodic")
    rows = audits(db)
    assert len(rows) == 4 and rows[-1]["failed_recorders"] == {}, "the run that cleared it (it also created the two missing streams)"
    with db.connection() as conn:
        autosync.ensure_streams(s, conn, reason="manual")
    assert len(audits(db)) == 5, "a manual run is always audited"


def test_health_says_how_many_of_how_many(sync):  # noqa: F811
    s, db, errors, _asked = sync
    errors[("nvr-2", 1, "main")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")
    errors[("nvr-2", 3, "sub")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")
    autosync.run_once(db, s, reason="periodic")
    assert autosync.STREAM_FAILURES["nvr-2"]["streams"] == 2 and autosync.STREAM_FAILURES["nvr-2"]["of"] == 6
    with db.connection(mode="read") as conn:
        item = next(i for i in health_report.summary(s, conn)["items"] if i["id"] == "stream_sync_nvr-2")
        check = next(c for c in health_report.build(s, conn, probe=False)["checks"] if c["id"] == "stream_sync")
    assert "2 מתוך 6" in item["label"] and "מקליט 2" in item["label"]
    assert "2 מתוך 6 זרמים" in check["detail"] and check["meta"]["recorders"][0]["of"] == 6


# ============================================================================================ 5. the manual sync and the wizard say so


def test_the_sync_result_names_the_failing_recorders(sync):  # noqa: F811
    s, db, errors, _asked = sync
    errors[("nvr-2", 1, "sub")] = ApiError(503, "source_unavailable", "ה־NVR אינו זמין.")
    with db.connection() as conn:
        r = autosync.ensure_streams(s, conn, reason="manual")
    assert r["failed_recorders"] == {"nvr-2": "source_unavailable"}
    assert r["failed_recorder_details"] == [{"recorder_id": "nvr-2", "name": "מקליט 2", "code": "source_unavailable", "streams": 6, "of": 6}]
    assert "example.invalid" not in json.dumps(r["failed_recorder_details"]) and "Canary" not in json.dumps(r)


def test_the_manual_sync_route_carries_them_and_takes_force(sync):  # noqa: F811
    from fastapi.testclient import TestClient

    from conftest import as_user
    from smplwise.main import create_app

    s, _db, errors, _asked = sync
    errors[("nvr-1", 2, "sub")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")
    c = TestClient(create_app(s))
    c.headers.update(as_user("joni"))
    r = c.post("/api/v1/media/streams/sync")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["failed_recorders"] == {"nvr-1": "nvr_not_supported"}
    assert body["failed_recorder_details"] == [{"recorder_id": "nvr-1", "name": "מקליט 1", "code": "nvr_not_supported", "streams": 1, "of": 4}]
    assert "forced" not in body
    forced = c.post("/api/v1/media/streams/sync", params={"force": "true"})
    assert forced.status_code == 200 and forced.json()["forced"] is False, "the stand-in client of this fixture takes no force"
    assert c.post("/api/v1/media/streams/sync", params={"force": "perhaps"}).status_code in (400, 422)


def test_the_wizard_step_names_them_and_fails_when_nothing_was_built(sync):  # noqa: F811
    s, db, errors, _asked = sync
    autosync.run_once(db, s, reason="periodic")
    with db.connection(mode="read") as conn:
        step = setup_wizard.go2rtc_background(s, conn)
    assert step["status"] == "done" and not step["warnings"]

    errors[("nvr-1", 1, "sub")] = ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.")
    autosync.run_once(db, s, reason="periodic")
    with db.connection(mode="read") as conn:
        step = setup_wizard.go2rtc_background(s, conn)
    assert step["status"] == "done" and step["warnings"][0]["code"] == "streams_partial"
    assert "מקליט 1: 1 מתוך 4 זרמים (nvr_not_supported)" in str(step["summary"])
    assert step["evidence"]["failed_recorders"] == [{"recorder_id": "nvr-1", "code": "nvr_not_supported", "streams": 1, "of": 4}]
    from smplwise.i18n import localize

    assert "Recorder" not in str(step["summary"]) and "1 of 4 streams" in json.dumps(localize(step, "en"), ensure_ascii=False)

    errors.clear()
    for rid in CAMS:
        errors[(rid, 1, "sub")] = ApiError(503, "source_unavailable", "ה־NVR אינו זמין.")
    autosync.run_once(db, s, reason="periodic")
    with db.connection(mode="read") as conn:
        step = setup_wizard.go2rtc_background(s, conn)
    assert step["status"] == "failed" and step["problem"]["code"] == "streams_not_built"
    assert "מקליט 3: 4 מתוך 4" in str(step["summary"])
    assert "example.invalid" not in json.dumps(step, ensure_ascii=False, default=str) and "Canary" not in json.dumps(step, ensure_ascii=False, default=str)

