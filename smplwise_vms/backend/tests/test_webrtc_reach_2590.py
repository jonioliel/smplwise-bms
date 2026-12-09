"""WEBRTC-REACH-2590: the administrator's "WebRTC from outside" check (services/webrtc_reach.py), the classes of go2rtc's candidates seen
by the relay's diagnostics (services/live_diag.py) and the MSE socket's `transport_fallback` audit detail (routers/media.py).

Synthetic candidates only: RFC 1918 / RFC 6598 / RFC 4193 for the site side, RFC 5737 (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24)
and RFC 3849 (2001:db8::/32) as stand-ins for public addresses."""
from __future__ import annotations

import json
from dataclasses import replace

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.remote_channel import BLOCKED_ON_REMOTE
from smplwise.routers import media as media_router
from smplwise.services import webrtc_reach as wr
from smplwise.services.live_diag import LiveDiag
from starlette.websockets import WebSocketDisconnect
from test_live_h265 import live  # noqa: F401 - the fixture (fake go2rtc + scripted relay)

API = "/api/v1/system/video-services/webrtc-reach"

# what go2rtc 1.10 offered in the field case, with synthetic addresses: LAN, VPN, IPv6 ULA host candidates on 8555, one srflx on a
# port the router chose
FIELD_SDP = "\r\n".join([
    "v=0",
    "a=candidate:1 1 udp 2130706431 192.168.1.20 8555 typ host",
    "a=candidate:2 1 tcp 1671430143 192.168.1.20 8555 typ host tcptype passive",
    "a=candidate:3 1 udp 2130706431 100.101.102.103 8555 typ host",
    "a=candidate:4 1 udp 2130706431 fd7a:115c:a1e0::1 8555 typ host",
    "a=candidate:5 1 udp 1694498815 203.0.113.7 61234 typ srflx raddr 0.0.0.0 rport 8555",
])
SECRET_CONFIG = """
streams:
  door_cam: rtsp://admin:VerySecret@192.168.1.50/stream1
webrtc:
  listen: ":8555"   # TCP and UDP
  candidates:
    - stun:8555
    - 198.51.100.9:8555
  ice_servers:
    - urls: [stun:stun.example.org:3478]
    - urls:
        - turn:turn.example.org:3478
      username: someone
      credential: VerySecret
api:
  listen: ":1984"
"""


# ---------------------------------------------------------------- the classifier

@pytest.mark.parametrize("address, expected", [
    ("10.1.2.3", "private"), ("172.16.0.9", "private"), ("192.168.1.20", "private"), ("169.254.10.1", "private"), ("127.0.0.1", "private"),
    ("fd7a:115c:a1e0::1", "private"), ("fe80::1", "private"), ("[fd00::5]", "private"),
    ("100.64.0.1", "cgnat_vpn"), ("100.127.255.254", "cgnat_vpn"),
    ("192.0.2.10", "public"), ("198.51.100.9", "public"), ("203.0.113.7", "public"), ("2001:db8::7", "public"),
    ("3b8d5e1c-4c1f-4b45-9d33-1f0e5b0a2c11.local", "mdns"), ("cam.example.org", "public"), ("", "unknown"), ("not an address", "unknown"),
])
def test_address_classes(address, expected):
    assert wr.address_class(address) == expected


def test_candidate_parse_and_classes():
    c = wr.parse_candidate("candidate:5 1 udp 1694498815 203.0.113.7 61234 typ srflx raddr 0.0.0.0 rport 8555")
    assert c == {"protocol": "udp", "address": "203.0.113.7", "port": 61234, "type": "srflx"}
    assert wr.classify(c) == "public_random"
    assert wr.classify({**c, "port": 8555}) == "public_fixed"
    assert wr.classify({**c, "port": 9000}, listen_port=9000) == "public_fixed"
    assert wr.classify({"type": "relay", "address": "192.0.2.1", "port": 3478}) == "relay"
    assert wr.parse_candidate("garbage") is None and wr.parse_candidate("") is None


def test_the_field_case_offers_nothing_reachable_from_outside():
    counts = wr.class_counts(wr.candidates_in_sdp(FIELD_SDP))
    assert counts == {"private": 3, "cgnat_vpn": 1, "public_random": 1}
    v = wr.verdict(None, {"sessions": 1, "classes": counts, "ice_timeouts": {"remote": 2, "local": 0}})
    assert v["verdict"] == "inside_only" and v["steps"] == ["forward_port", "add_candidate", "turn_relay"]


# ---------------------------------------------------------------- go2rtc's configuration

def test_config_reader_takes_only_the_webrtc_section():
    cfg = wr.parse_webrtc_config(SECRET_CONFIG)
    assert cfg == {"present": True, "listen_port": 8555, "candidates": ["stun:8555", "198.51.100.9:8555"],
                   "ice_urls": ["stun:stun.example.org:3478", "turn:turn.example.org:3478"]}
    assert "VerySecret" not in json.dumps(cfg)


def test_config_reader_shapes():
    assert wr.parse_webrtc_config("api:\n  listen: ':1984'\n") == {"present": False, "listen_port": 8555, "candidates": [], "ice_urls": []}
    flow = wr.parse_webrtc_config("webrtc:\n  listen: ':18555'\n  candidates: [stun:18555, '203.0.113.5']\nlog:\n  level: info\n")
    assert flow["listen_port"] == 18555 and flow["candidates"] == ["stun:18555", "203.0.113.5"]
    assert wr.parse_webrtc_config("webrtc:\n  ice_servers:\n    - urls: turns:turn.example.org:5349\n")["ice_urls"] == ["turns:turn.example.org:5349"]


@pytest.mark.parametrize("entry, expected", [
    ("stun:8555", "public_fixed"), ("stun:9999", "public_random"), ("203.0.113.5:8555", "public_fixed"), ("203.0.113.5", "public_fixed"),
    ("203.0.113.5:9000", "public_random"), ("192.168.1.20:8555", "private"), ("100.100.1.1:8555", "cgnat_vpn"),
    ("cam.example.org:8555", "public_fixed"), ("[2001:db8::7]:8555", "public_fixed"), ("2001:db8::7", "public_fixed"),
])
def test_configured_candidate_classes(entry, expected):
    assert wr.configured_class(entry, 8555) == expected


# ---------------------------------------------------------------- the verdict

def test_verdicts():
    none = {"sessions": 0, "classes": {}, "ice_timeouts": {}}
    assert wr.verdict(None, none)["verdict"] == "unknown" and wr.verdict(None, none)["steps"] == ["open_live_once"]
    plain = {"present": False, "listen_port": 8555, "candidates": [], "ice_urls": []}
    assert wr.verdict(plain, none)["verdict"] == "inside_only", "a read configuration without candidates: inside only"
    fixed = {**plain, "present": True, "candidates": ["stun:8555"]}
    assert wr.verdict(fixed, none) | {} == {"verdict": "outside_ok", "steps": ["check_forward"], "notes": [], "listen_port": 8555,
                                             "configured_classes": ["public_fixed"], "turn": False}
    failing = wr.verdict(fixed, {"sessions": 3, "classes": {"public_fixed": 1}, "ice_timeouts": {"remote": 1, "local": 1},
                                 "ice_timeout_viewers": 2})
    assert failing["verdict"] == "outside_failing" and failing["steps"] == ["check_forward", "turn_relay"] and failing["notes"] == []
    single = wr.verdict(fixed, {"sessions": 3, "classes": {"public_fixed": 1}, "ice_timeouts": {"remote": 1}, "ice_timeout_viewers": 1})
    assert single["verdict"] == "outside_ok" and single["steps"] == ["check_forward"] and single["notes"] == ["single_viewer_ice_timeout"]
    bare = wr.verdict(fixed, {"sessions": 3, "classes": {"public_fixed": 1}, "ice_timeouts": {"remote": 4}})
    assert bare["verdict"] == "outside_ok", "misses without the viewer count are not two viewers"
    assert wr.verdict({**plain, "ice_urls": ["turn:turn.example.org:3478"]}, none)["verdict"] == "outside_relay"
    assert wr.verdict(None, {"sessions": 1, "classes": {"relay": 1}, "ice_timeouts": {}})["verdict"] == "outside_relay"
    assert wr.verdict(plain, none, arx_turn=True)["verdict"] == "outside_relay"


# ---------------------------------------------------------------- what the relay saw

def _frames(diag: LiveDiag) -> None:
    diag.down_text(json.dumps({"type": "webrtc/answer", "value": FIELD_SDP}))
    diag.down_text(json.dumps({"type": "webrtc/candidate", "value": "candidate:9 1 udp 1 198.51.100.20 8555 typ srflx raddr 0.0.0.0 rport 0"}))
    diag.down_text(json.dumps({"type": "webrtc/candidate", "value": 17}))  # not a string: ignored


def test_live_diag_files_the_classes_once_and_keeps_no_address():
    diag = LiveDiag(now=0.0)
    _frames(diag)
    d1 = diag.details()
    diag.details()
    assert d1["transport"] == "webrtc" and "candidates" not in json.dumps(d1)
    view = wr.OBSERVED.view()
    assert view["sessions"] == 1, "filed once although details() was read twice"
    assert view["classes"] == {"private": 3, "cgnat_vpn": 1, "public_random": 1, "public_fixed": 1}
    blob = json.dumps(view)
    assert "192.168" not in blob and "203.0.113" not in blob and "198.51.100" not in blob


def test_an_mse_session_files_nothing():
    diag = LiveDiag(now=0.0)
    diag.down_text(json.dumps({"type": "mse", "value": "video/mp4; codecs=\"avc1.640029\""}))
    diag.details()
    assert wr.OBSERVED.view()["sessions"] == 0


def test_observed_keeps_the_last_sessions_and_counts_ice_timeouts_per_channel():
    for _ in range(wr.OBSERVED_SESSIONS + 5):
        wr.OBSERVED.note_session({"private": 1}, now=1000.0)
    wr.OBSERVED.note_ice_timeout("remote", now=1000.0)
    wr.OBSERVED.note_ice_timeout("weird", now=1000.0)
    wr.OBSERVED.note_ice_timeout("remote", now=1000.0 - wr.TIMEOUT_WINDOW_S - 1)
    v = wr.OBSERVED.view(now=1001.0)
    assert v["sessions"] == wr.OBSERVED_SESSIONS and v["ice_timeouts"] == {"local": 1, "remote": 1}
    assert v["ice_timeout_viewers"] == 1, "misses with no viewer named count as one viewer"


def test_transport_fallback_details_and_count():
    class Ws:
        scope = {"state": {"sw_channel": "remote"}}

    assert media_router.transport_fallback_details(Ws(), None) is None
    assert media_router.transport_fallback_details(Ws(), "anything") is None
    d = media_router.transport_fallback_details(Ws(), "ice_timeout")
    assert d == {"transport_fallback": {"from": "webrtc", "to": "mse", "reason": "ice_timeout", "channel": "remote"}}
    media_router.transport_fallback_details(Ws(), "ice_remembered")
    assert wr.OBSERVED.view()["ice_timeouts"] == {"local": 0, "remote": 1}, "a remembered fallback is not a new timeout"
    assert media_router._merge(None, {"a": 1}, None, {"b": 2}) == {"a": 1, "b": 2} and media_router._merge(None, None) is None


def test_one_viewer_counts_at_most_one_ice_miss_per_ten_minutes():
    """SEC-2600-LOW finding 9: `transport_fallback=ice_timeout` is the player's own report, so a viewer opening many sockets with it
    counts once per VIEWER_MISS_INTERVAL_S; another viewer still counts; after the interval the same viewer counts again."""
    assert wr.VIEWER_MISS_INTERVAL_S == 600.0
    t0 = 10_000.0
    assert wr.OBSERVED.note_ice_timeout("remote", now=t0, viewer="u-viewer") is True
    for i in range(50):
        assert wr.OBSERVED.note_ice_timeout("remote", now=t0 + i, viewer="u-viewer") is False
    assert wr.OBSERVED.note_ice_timeout("local", now=t0 + 60, viewer="u-viewer") is False, "per viewer, whatever the channel"
    assert wr.OBSERVED.note_ice_timeout("remote", now=t0 + 1, viewer="u-other") is True
    assert wr.OBSERVED.view(now=t0 + 100)["ice_timeouts"] == {"local": 0, "remote": 2}
    assert wr.OBSERVED.note_ice_timeout("remote", now=t0 + 599.0, viewer="u-viewer") is False
    assert wr.OBSERVED.note_ice_timeout("remote", now=t0 + 600.0, viewer="u-viewer") is True
    assert wr.OBSERVED.note_ice_timeout("local", now=t0 + 700.0, viewer="u-third") is True
    assert wr.OBSERVED.view(now=t0 + 701)["ice_timeouts"] == {"local": 1, "remote": 3}
    assert wr.OBSERVED.view(now=t0 + 701)["ice_timeout_viewers"] == 3
    assert set(wr.OBSERVED.viewer_last) == {"u-viewer", "u-third"}, "viewers past the interval are pruned (the table stays small)"
    wr.OBSERVED.reset()
    assert wr.OBSERVED.viewer_last == {}


def test_the_socket_detail_is_kept_but_the_miss_counts_once_per_viewer():
    class Ws:
        scope = {"state": {"sw_channel": "remote"}}

    want = {"transport_fallback": {"from": "webrtc", "to": "mse", "reason": "ice_timeout", "channel": "remote"}}
    for _ in range(20):
        assert media_router.transport_fallback_details(Ws(), "ice_timeout", "u-viewer") == want, "every socket keeps its audit detail"
    assert wr.OBSERVED.view()["ice_timeouts"] == {"local": 0, "remote": 1}
    media_router.transport_fallback_details(Ws(), "ice_timeout", "u-other")
    assert wr.OBSERVED.view()["ice_timeouts"] == {"local": 0, "remote": 2}


def test_many_ice_timeout_sockets_of_one_viewer_count_once(live):  # noqa: F811
    """End to end through the NVR camera's live socket: one viewer opens five MSE sockets that each say `ice_timeout`; the audit rows
    keep the reason on every session, the administrator's count rises by one."""
    live.codecs("H.264", "H.264")

    def open_socket() -> None:
        try:
            with live.c.websocket_connect(f"/api/v1/media/live/{live.cam['id']}/ws?profile=sub&transport_fallback=ice_timeout") as ws:
                while True:
                    ws.receive_text()
        except WebSocketDisconnect:
            pass

    for _ in range(5):
        open_socket()
    assert sum(wr.OBSERVED.view()["ice_timeouts"].values()) == 1
    with live.app.state.db.connection(mode="read") as conn:
        rows = [json.loads(r["details_json"] or "{}") for r in conn.execute(
            "SELECT details_json FROM audit_log WHERE action = 'video.live.start' ORDER BY rowid").fetchall()]
    assert len(rows) == 5 and all(r.get("transport_fallback", {}).get("reason") == "ice_timeout" for r in rows)


def test_both_live_sockets_pass_the_viewer():
    """Both live sockets (NVR camera and Home Assistant camera) name the signed-in user, so the per-viewer bound applies to both."""
    import inspect

    src = inspect.getsource(media_router)
    assert src.count("transport_fallback_details(websocket, transport_fallback, principal.user_id)") == 2
    assert "transport_fallback_details(websocket, transport_fallback)" not in src


# ---------------------------------------------------------------- the API

@pytest.fixture()
def gsettings(settings):
    return replace(settings, go2rtc_url="http://go2rtc.invalid:1984")


def test_api_is_for_administrators_only_blocked_remotely_and_shows_no_address(gsettings, monkeypatch):
    reads: list[int] = []

    def reader(_settings):
        reads.append(1)
        return 200, SECRET_CONFIG

    monkeypatch.setattr(wr, "READER", reader)
    c = TestClient(create_app(gsettings))
    ids = seed_tree(c)
    bind(c, gsettings, "ron", "viewer", "floor", ids["floor2"])
    assert c.get(API, headers=as_user("ron")).status_code == 403
    d = LiveDiag(now=0.0)
    _frames(d)
    d.details()
    r = c.get(API)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["verdict"] == "outside_relay" and body["turn"] is True and body["config"] == {
        "state": "read", "webrtc_section": True, "candidates": 2, "ice_servers": 2}
    assert body["observed"]["sessions"] == 1 and body["observed"]["classes"]["public_random"] == 1
    blob = r.text
    for secret in ("VerySecret", "192.168", "203.0.113", "198.51.100", "turn.example.org", "go2rtc.invalid", "someone"):
        assert secret not in blob, secret
    c.get(API)
    assert len(reads) == 1, "the configuration is cached"
    c.get(API + "?fresh=true")
    assert len(reads) == 2
    assert any(API.startswith(p) for p in BLOCKED_ON_REMOTE), "infrastructure: not on the remote channel"


@pytest.mark.parametrize("status, state", [(404, "no_file"), (401, "forbidden"), (500, "unreachable")])
def test_config_states(gsettings, monkeypatch, status, state):
    monkeypatch.setattr(wr, "READER", lambda _s: (status, ""))
    cfg, got = wr.config_view(gsettings, fresh=True)
    assert cfg is None and got == state
    assert wr.report(gsettings)["verdict"] == "unknown"


def test_go2rtc_down_or_not_configured(settings, monkeypatch):
    def boom(_s):
        raise RuntimeError("down")

    monkeypatch.setattr(wr, "READER", boom)
    assert wr.config_view(replace(settings, go2rtc_url="http://go2rtc.invalid:1984"), fresh=True) == (None, "unreachable")
    assert wr.config_view(replace(settings, go2rtc_url=None), fresh=True) == (None, "not_configured")


# ---------------------------------------------------------------- REVIEW-2600B finding 4: the verdict needs two different viewers

FIXED_CFG = {"present": True, "listen_port": 8555, "candidates": ["stun:8555"], "ice_urls": []}


def _verdict_at(now: float) -> dict:
    return wr.verdict(FIXED_CFG, wr.OBSERVED.view(now=now))


def test_one_viewers_miss_keeps_outside_ok_with_a_note():
    """The review's scenario: one user with `video.live` opens one live socket with `transport_fallback=ice_timeout`. Before the fix the
    administrator's check said `outside_failing` for 24 hours; now it stays `outside_ok` and says a single report was seen."""
    t0 = 50_000.0
    assert _verdict_at(t0)["verdict"] == "outside_ok" and _verdict_at(t0)["notes"] == []
    assert wr.OBSERVED.note_ice_timeout("remote", now=t0, viewer="u1") is True
    v = _verdict_at(t0 + 1)
    assert v["verdict"] == "outside_ok" and v["steps"] == ["check_forward"] and v["notes"] == ["single_viewer_ice_timeout"]
    # the same viewer again after the 10-minute limit, on the other channel: still one viewer
    assert wr.OBSERVED.note_ice_timeout("local", now=t0 + wr.VIEWER_MISS_INTERVAL_S, viewer="u1") is True
    v = _verdict_at(t0 + wr.VIEWER_MISS_INTERVAL_S + 1)
    assert wr.OBSERVED.view(now=t0 + wr.VIEWER_MISS_INTERVAL_S + 1)["ice_timeouts"] == {"local": 1, "remote": 1}
    assert v["verdict"] == "outside_ok" and v["notes"] == ["single_viewer_ice_timeout"]


def test_two_viewers_misses_turn_the_verdict_to_outside_failing():
    t0 = 60_000.0
    wr.OBSERVED.note_ice_timeout("remote", now=t0, viewer="u1")
    assert _verdict_at(t0 + 1)["verdict"] == "outside_ok"
    wr.OBSERVED.note_ice_timeout("local", now=t0 + 5, viewer="u2")  # a viewer outside over a tunnel: the other channel counts too
    v = _verdict_at(t0 + 6)
    assert v["verdict"] == "outside_failing" and v["steps"] == ["check_forward", "turn_relay"] and v["notes"] == []
    assert wr.OBSERVED.view(now=t0 + 6)["ice_timeout_viewers"] == 2


def test_the_viewers_leave_the_verdict_with_the_window():
    """A miss counts TIMEOUT_WINDOW_S: past it the viewer no longer counts - two viewers become one (a note), then none (no note)."""
    t0 = 70_000.0
    wr.OBSERVED.note_ice_timeout("remote", now=t0, viewer="u1")
    wr.OBSERVED.note_ice_timeout("remote", now=t0 + 3600.0, viewer="u2")
    assert _verdict_at(t0 + wr.TIMEOUT_WINDOW_S)["verdict"] == "outside_failing", "the first miss is still inside the window"
    v = _verdict_at(t0 + wr.TIMEOUT_WINDOW_S + 1)
    assert v["verdict"] == "outside_ok" and v["notes"] == ["single_viewer_ice_timeout"], "u1's miss left the window"
    v = _verdict_at(t0 + 3600.0 + wr.TIMEOUT_WINDOW_S + 1)
    assert v["verdict"] == "outside_ok" and v["notes"] == [], "both misses left the window"
    assert wr.OBSERVED.view(now=t0 + 3600.0 + wr.TIMEOUT_WINDOW_S + 1)["ice_timeout_viewers"] == 0


def test_the_report_carries_the_viewer_count_and_the_note():
    class Settings:
        go2rtc_url = "http://go2rtc.test:1984"

    wr.READER = lambda _s: (200, "webrtc:\n  candidates: [stun:8555]\n")
    try:
        wr.OBSERVED.note_ice_timeout("remote", viewer="u1")
        r = wr.report(Settings(), fresh=True)
    finally:
        wr.READER = None
    assert r["verdict"] == "outside_ok" and r["notes"] == ["single_viewer_ice_timeout"]
    assert r["observed"]["ice_timeout_viewers"] == 1 and r["observed"]["ice_timeouts"] == {"local": 0, "remote": 1}
    assert "u1" not in json.dumps(r), "the answer names no viewer"
