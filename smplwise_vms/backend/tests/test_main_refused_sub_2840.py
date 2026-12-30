"""MAIN-REFUSED-SUB-2840: a recorder that has no main stream left to give (measured: nine at once, every further
request answered `404 Stream Not Found` while the nine are open, each camera fine on its own). The server's part:
- a MAIN socket of a recorder camera whose go2rtc error is the recorder's own refusal gets the fixed code `recorder_refused` instead of
  `upstream_error` - never go2rtc's text; every other error, and every sub socket, keeps `upstream_error`;
- the SUB socket the player opens instead names why (`fallback=main_refused` / `main_remembered`) and its audit rows carry it.
Fakes only (the go2rtc fake and the scripted relay); the refusal of a real recorder is not proven here."""
from __future__ import annotations

import asyncio
import contextlib
import json

import pytest
from conftest import as_user
from starlette.websockets import WebSocketDisconnect
from test_live_h265 import live as h265_live  # noqa: F401 - the fixture
from test_video_secfix_2520 import _no_leak, _scripted, live  # noqa: F401 - the fixture
from test_video_sub_fallback_2402 import _open, _stop_rows

from smplwise.routers import media
from smplwise.services import live_diag, stream_codecs

HOST = "rtsp://fixture-user:fixture-pass@192.0.2.44:554/Streaming/Channels/101"
REFUSED = f"streams: exec/rtsp: [rtsp] method DESCRIBE failed: 404 Stream Not Found; Error opening input file {HOST}"


@pytest.mark.parametrize(("text", "refused"), [
    (REFUSED, True),
    ("Server returned 404 Not Found", True),
    ("method SETUP failed: 453 Not Enough Bandwidth", True),
    ("stream not found", False),  # go2rtc's own words: it does not hold the stream (a restart) - the recorder was never asked
    ("open rtsp://192.0.2.44:554/live/404 failed: i/o timeout", False),  # a number inside an address is no answer
    ("dial tcp 192.0.2.44:554: connect: connection refused", False),
    ("401 Unauthorized", False),
    ("codecs not matched", False),
    ("", False),
])
def test_what_counts_as_the_recorders_refusal(text, refused):
    assert live_diag.recorder_refused(text) is refused


def _frames(c, cam, query: str) -> list[dict]:
    out: list[dict] = []
    with contextlib.suppress(WebSocketDisconnect):
        with c.websocket_connect(f"/api/v1/media/live/{cam['id']}/ws?{query}") as ws:
            while True:
                out.append(json.loads(ws.receive_text()))
    return [f for f in out if f["type"] == "error"]


LISTED = {"main": {"codec": "H.264", "source": "isapi", "webrtc": "ok"}, "sub": {"codec": "H.264", "source": "isapi", "webrtc": "ok"}}


def _encoding(c, cam, enc: dict | None) -> None:
    with c.app.state.db.connection() as conn:
        conn.execute("UPDATE cameras SET capabilities_json = ? WHERE id = ?", (json.dumps({"encoding": enc} if enc is not None else {}), cam["id"]))


@pytest.fixture(autouse=True)
def _listed(request):
    """The recorder said that the camera has a main stream, unless the test says otherwise."""
    if "live" in request.fixturenames:
        c, _s, cam, _media = request.getfixturevalue("live")
        _encoding(c, cam, LISTED)


@pytest.mark.parametrize(("enc", "value"), [
    (LISTED, "recorder_refused"),
    ({**LISTED, "main": {**LISTED["main"], "source": "provision_isr"}}, "recorder_refused"),
    (None, "main_unavailable"),  # nobody asked the recorder yet
    ({**LISTED, "main": None}, "main_unavailable"),  # it listed only the regular quality
    ({"main": None, "sub": None, "error": "nvr_unreachable"}, "main_unavailable"),
    ({"main": {"codec": "H.264", "source": "track"}}, "main_unavailable"),  # the description of a recording says nothing of what it gives now
    ({"main": {"codec": "H.264", "source": "frigate_config"}}, "main_unavailable"),
])
def test_the_limit_is_named_only_when_the_recorder_said_that_there_is_a_main_stream(live, relay, enc, value):  # noqa: F811
    c, _s, cam, _media = live
    _encoding(c, cam, enc)
    assert _frames(c, cam, "profile=main") == [{"type": "error", "value": value}]
    with c.app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'video.live.stop' ORDER BY rowid DESC").fetchone()
    assert json.loads(row["details_json"])["reason"] == "recorder_refused", "the recorder did refuse it, whatever the viewer is told"


def test_a_camera_with_an_address_of_its_own_is_not_judged_by_the_recorders_list():
    assert stream_codecs.has_main({"capabilities_json": json.dumps({"encoding": LISTED})}) is True
    assert stream_codecs.has_main({"capabilities_json": json.dumps({"encoding": {"main": {"codec": "H.264"}}})}) is False  # what with_source leaves
    assert stream_codecs.has_main({"capabilities_json": "{nope"}) is False


@pytest.mark.parametrize(("query", "text", "value"), [
    ("profile=main", REFUSED, "recorder_refused"),
    ("profile=main", "dial tcp 192.0.2.44:554: connect: connection refused", "upstream_error"),
    ("profile=sub", REFUSED, "upstream_error"),
])
def test_the_viewer_gets_a_fixed_code(live, monkeypatch, query, text, value):  # noqa: F811
    c, _s, cam, _media = live
    monkeypatch.setattr(media, "relay_ws", _scripted([json.dumps({"type": "error", "value": text})]))
    frames = _frames(c, cam, query)
    assert frames == [{"type": "error", "value": value}]
    _no_leak(json.dumps(frames), "to the viewer")


def test_fallback_details_name_the_direction():
    for r in ("main_refused", "main_remembered"):
        assert media.profile_fallback_details("sub", r) == {"profile_fallback": {"from": "main", "to": "sub", "reason": r}}
        assert media.profile_fallback_details("main", r) is None
    assert media.profile_fallback_details("sub", "sub_error") is None


def test_the_sub_socket_of_a_refused_main_is_audited_with_its_reason(h265_live):  # noqa: F811
    h265_live.codecs("H.264", "H.264")
    _open(h265_live, "profile=sub&fallback=main_refused")
    rows = _stop_rows(h265_live)
    assert len(rows) == 2, rows
    assert all(r["profile_fallback"] == {"from": "main", "to": "sub", "reason": "main_refused"} for r in rows)


# ---------------------------------------------------------------- the move is not a way around the permission or the viewing limits

class _Relay:
    """Stands in for relay_ws on a real socket: a main stream is refused and the socket stays open until it is told to stop (go2rtc does
    not close it) or the viewer leaves; a sub stream says it plays."""

    def __init__(self) -> None:
        self.opened: list[str] = []

    async def __call__(self, websocket, upstream_url, headers, on_down, should_stop=None, on_text=None, stop_event=None, **_kw):
        profile = "main" if "main" in upstream_url else "sub"
        self.opened.append(profile)
        if profile == "sub":
            await websocket.send_text('{"type":"mse","value":"video/mp4"}')
            return "client_closed"
        out = on_text(json.dumps({"type": "error", "value": REFUSED}))
        if out is not None:
            await websocket.send_text(out)
        waits = [asyncio.create_task(websocket.receive())] + ([asyncio.create_task(stop_event.wait())] if stop_event is not None else [])
        _done, pending = await asyncio.wait(waits, timeout=5, return_when=asyncio.FIRST_COMPLETED)  # bounded: a server that never ends it fails, not hangs
        for t in pending:
            t.cancel()
        return "client_closed"


@pytest.fixture
def relay(live, monkeypatch):  # noqa: F811
    r = _Relay()
    monkeypatch.setattr(media, "relay_ws", r)
    return r


def _fill(n: int, chain: str | None = None) -> None:
    for i in range(n):
        media.REGISTRY.sessions[f"other{i}"] = media.LiveSession(id=f"other{i}", camera_id="other", stream="s", user_id="u", username="x", remote_chain=chain)


def _setting(c, key: str) -> int:
    return int(c.get("/api/v1/settings").json()["settings"][key])


def _refused_open(c, cam, headers=None) -> tuple[list[dict], int]:
    frames: list[dict] = []
    with pytest.raises(WebSocketDisconnect) as ei:
        with c.websocket_connect(f"/api/v1/media/live/{cam['id']}/ws?profile=sub&fallback=main_refused", headers=headers or {}) as ws:
            while True:
                frames.append(json.loads(ws.receive_text()))
    return frames, ei.value.code


def test_a_viewer_without_the_camera_does_not_get_its_sub_stream(live, relay):  # noqa: F811
    c, _s, cam, _media = live
    c.get("/api/v1/me", headers=as_user("stranger"))
    assert _refused_open(c, cam, dict(as_user("stranger"))) == ([], 4403)
    assert relay.opened == [], "nothing was asked of go2rtc"


def test_the_installation_limit_holds_for_the_sub_stream(live, relay):  # noqa: F811
    c, _s, cam, _media = live
    _fill(_setting(c, "media.max_live_sessions"))
    assert _refused_open(c, cam) == ([], 4429)
    assert relay.opened == []


def test_the_remote_limit_holds_for_the_sub_stream(live, relay, monkeypatch):  # noqa: F811
    c, _s, cam, _media = live
    monkeypatch.setattr(media, "_remote_chain", lambda _ws: "chain-1")
    assert c.patch("/api/v1/settings", json={"media.max_live_sessions": 20}).status_code == 200  # so that the remote limit is the one that refuses
    _fill(_setting(c, "remote.max_live_streams"), "chain-1")
    frames, code = _refused_open(c, cam)
    assert [f["value"] for f in frames] == ["remote_live_cap"] and code == 4429
    assert relay.opened == []


@pytest.mark.parametrize(("key", "chain"), [("media.max_live_sessions", None), ("remote.max_live_streams", "chain-1")])
def test_the_move_takes_one_place_not_two(live, relay, monkeypatch, key, chain):  # noqa: F811
    """The last free place: the refused main stream has given it back before the viewer hears of the refusal, so the sub stream fits even
    while the browser's first socket is still closing."""
    c, _s, cam, _media = live
    monkeypatch.setattr(media, "_remote_chain", lambda _ws: chain)
    if chain:
        assert c.patch("/api/v1/settings", json={"media.max_live_sessions": 20}).status_code == 200  # the remote limit is the tight one
    others = _setting(c, key) - 1
    _fill(others, chain)
    url = f"/api/v1/media/live/{cam['id']}/ws"
    with c.websocket_connect(f"{url}?profile=main") as first:
        assert json.loads(first.receive_text()) == {"type": "error", "value": "recorder_refused"}
        assert media.REGISTRY.count() == others, "the refused stream is not counted any more"
        with c.websocket_connect(f"{url}?profile=sub&fallback=main_refused") as second:
            assert json.loads(second.receive_text())["type"] == "mse"
    assert relay.opened == ["main", "sub"]


def test_the_refused_session_says_why_it_ended(live, relay):  # noqa: F811
    c, _s, cam, _media = live
    assert _frames(c, cam, "profile=main") == [{"type": "error", "value": "recorder_refused"}]
    with c.app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'video.live.stop' ORDER BY rowid DESC").fetchone()
    assert json.loads(row["details_json"])["reason"] == "recorder_refused"
