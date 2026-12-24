"""AKUVOX-MEDIA-2700: a WisKey station's camera picture and live video, whatever the station's maker and whether WisKey sent its host.

Order of the source (services/station_camera_source.py):
1. the station host WisKey reported - the station's own RTSP source with Arx's credentials, its path by the maker: Hikvision (and any maker
   Arx does not know) `/Streaming/Channels/101` exactly as before, Akuvox `/live/ch00_0`;
2. no host, but the station names a Home Assistant camera entity and the bridge answers `stream_source` (paired, >= 0.3.1): that entity's
   stream source, read through the bridge as services/ha_camera_streams.py reads one (the same transport, the same checks), registered
   in go2rtc's memory under the station's own stream `smplwise_wiskey_<station>`;
3. neither: `no_host` (bridge too old: `bridge_too_old`).

The fakes: WisKey's overview over the scripted Home Assistant WebSocket of test_intercom.py, go2rtc's HTTP API behind an httpx
MockTransport (in-memory streams like GetOrPatch, plus a foreign stream of another project), and the bridge transport answering a
made-up source. Every address, user, password and token below is made up (RFC 5737 / example names); the secret checks grep for them."""
from __future__ import annotations

import copy
import json
import logging
import re
from dataclasses import replace
from types import SimpleNamespace
from typing import Any

import httpx
import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient
from test_intercom import JPEG, OVERVIEW, STATION, feed, normal  # noqa: F401 - the WisKey feed fixture
from support.waiting import wait_for

from smplwise.db import Database, now_iso, set_setting
from smplwise.main import create_app
from smplwise.services import go2rtc as g2
from smplwise.services import ha_bridge
from smplwise.services import ha_camera_streams as hls
from smplwise.services import intercom_media as im
from smplwise.services import intercom_sync
from smplwise.services import source_policy as sp
from smplwise.services import wiskey_camera

SNAP = "/api/v1/intercom/stations/{}/camera-snapshot.jpg"
GO2RTC = "http://go2rtc.test:1984"
HA_USER, HA_PASSWORD, HA_HOST, HA_TOKEN = "cam-viewer", "Cam-Pw-2700", "192.0.2.77", "tok-2700ab"
HA_URL = f"rtsp://{HA_USER}:{HA_PASSWORD}@{HA_HOST}:554/live/ch00_0?token={HA_TOKEN}"
SECRETS = (HA_URL, HA_PASSWORD, HA_HOST, HA_TOKEN, HA_USER, "p@ss word", "p%40ss%20word")
FOREIGN = {"door-1": "rtsp://intercom:pw@203.0.113.5/1"}  # the other project's stream on the shared go2rtc

AK_HOST = "192.0.2.20"
# the stations: an Akuvox station WisKey gave a host for, one it did not (the site today), a Hikvision station with and without one
AK_GATE = {**copy.deepcopy(STATION), "id": "ak-gate", "name": "Akuvox gate", "provider": "akuvox", "host": AK_HOST,
           "entities": {"camera": "camera.ak_gate_snapshot", "online": "binary_sensor.ak_gate_online"}}
AK_LOBBY = {**copy.deepcopy(STATION), "id": "ak-lobby", "name": "Akuvox lobby", "provider": "akuvox", "host": None,
            "entities": {"camera": "camera.ak_lobby_snapshot", "online": "binary_sensor.ak_lobby_online"}}
HK_DOOR = {**copy.deepcopy(STATION), "id": "hk-door", "name": "Hik door"}  # host 192.0.2.10, camera.main_gate, no provider key
HK_NOHOST = {**copy.deepcopy(STATION), "id": "hk-nohost", "name": "Hik no host", "host": None,
             "entities": {"camera": "camera.hk_nohost", "online": "binary_sensor.hk_nohost_online"}}
MEDIA_OVERVIEW = {**OVERVIEW, "stations": [AK_GATE, AK_LOBBY, HK_DOOR, HK_NOHOST]}


class Go2rtcFake:
    """go2rtc's HTTP API: GET /api/streams (the listing), DELETE /api/streams?src=<name>, GET /api/frame.jpeg (GetOrPatch: a raw rtsp
    `src` with `name` registers the stream in memory, a bare name it does not know is a 404 - clearing `streams` is a go2rtc restart).
    Every request is recorded."""

    def __init__(self) -> None:
        self.streams: dict[str, str] = dict(FOREIGN)
        self.requests: list[httpx.Request] = []
        self.frame_status = 200

    def handler(self, req: httpx.Request) -> httpx.Response:
        self.requests.append(req)
        if req.url.path == "/api" and req.method == "GET":
            return httpx.Response(200, json={"version": "1.9.15-fake"})
        if req.url.path == "/api/streams" and req.method == "GET":
            return httpx.Response(200, json={n: {"producers": [{"url": s}]} for n, s in self.streams.items()})
        if req.url.path == "/api/streams" and req.method == "DELETE":
            self.streams.pop(req.url.params.get("src", ""), None)
            return httpx.Response(200)
        if req.url.path == "/api/frame.jpeg":
            src = req.url.params.get("src", "")
            if src.startswith(("rtsp://", "rtsps://", "http://", "https://")):
                self.streams[req.url.params.get("name") or src] = src
            elif src not in self.streams:
                return httpx.Response(404, text="streams: source not supported")
            if self.frame_status != 200:
                return httpx.Response(self.frame_status, text="frame failed")
            return httpx.Response(200, content=JPEG, headers={"Content-Type": "image/jpeg"})
        return httpx.Response(404)

    def frames(self) -> list[dict[str, str]]:
        return [dict(r.url.params) for r in self.requests if r.url.path == "/api/frame.jpeg"]


class BridgeFake:
    """The signed `smplwise_bridge.stream_source` answer (services/ha_camera_streams.py's transport seam): one source per entity."""

    def __init__(self) -> None:
        self.sources: dict[str, str] = {"camera.ak_lobby_snapshot": HA_URL, "camera.hk_nohost": HA_URL}
        self.payloads: list[dict[str, Any]] = []
        self.refuse: str | None = None
        self.refuse_users: dict[str, str] = {}  # user id -> the bridge's refusal for that identity only (e.g. `admin_required`)

    def stream_source(self, settings: Any, payload: dict[str, Any]) -> dict[str, Any]:
        self.payloads.append(dict(payload))
        refusal = self.refuse or self.refuse_users.get(str(payload.get("user_id")))
        if refusal:
            return {"ok": False, "request_id": payload["request_id"], "error": refusal}
        src = self.sources.get(payload["entity_id"])
        if src is None:
            return {"ok": False, "request_id": payload["request_id"], "error": "no_stream_source"}
        return {"ok": True, "request_id": payload["request_id"], "stream_source": src}


@pytest.fixture()
def media(feed, monkeypatch):  # noqa: F811
    yield from media_env(feed, monkeypatch, MEDIA_OVERVIEW)


def media_env(feed: Any, monkeypatch: Any, overview: dict[str, Any], *, fast: bool = True) -> Any:  # noqa: F811
    """The environment of these tests over a given WisKey overview (tests/test_akuvox_media_contract_2700.py uses another one).
    Every station's camera entity is in the catalogue (a standalone camera, not an NVR channel). `fast`: a test may ask again at once
    (the read interval 0); tests/test_akuvox_media_review_2700.py keeps the real interval and moves a fake clock instead. The fake
    serves its own copy of `overview` (`m.overview`), which `republish` changes."""
    app, s, install = feed
    overview = copy.deepcopy(overview)
    install(lambda msg, fake: normal(msg, fake, overview))
    intercom_sync.SYNC.start(s)
    wait_for(lambda: intercom_sync.STATE.state == "ready")
    s2 = replace(s, go2rtc_url=GO2RTC, wiskey_user="door", wiskey_password="p@ss word")
    go = Go2rtcFake()
    real = httpx.Client

    def factory(**kw: Any) -> httpx.Client:
        if str(kw.get("base_url", "")).rstrip("/") == GO2RTC:
            return real(transport=httpx.MockTransport(go.handler), **kw)
        return real(**kw)

    monkeypatch.setattr(g2.httpx, "Client", factory)
    monkeypatch.setattr(g2, "_REGISTERED", {}, raising=False)
    monkeypatch.setattr(sp, "resolve_host", lambda host, timeout=2.0: [])
    bridge = BridgeFake()
    hls.set_transport(SimpleNamespace(stream_source=bridge.stream_source))
    if fast:
        monkeypatch.setattr(hls, "REREAD_MIN_INTERVAL_S", 0.0)
        monkeypatch.setattr("smplwise.services.station_camera_source.REREAD_MIN_INTERVAL_S", 0.0)  # a test asks again at once
    with hls._LOCK:
        hls._REREADS.clear()
    c = TestClient(create_app(s2))
    out = SimpleNamespace(c=c, s=s2, go=go, bridge=bridge, db=Database(s2.db_path), overview=overview)
    for st in overview.get("stations", []):
        entity = (st.get("entities") or {}).get("camera")
        if entity:
            seed_camera(out, entity)
    yield out
    hls.set_transport(None)


DROP = object()  # edit_raw: remove the field


def edit_raw(sid: str, **fields: Any) -> Any:
    """A change of WisKey's raw station rows for `republish`: the station's fields set (DROP removes one)."""
    def change(stations: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out = []
        for st in stations:
            if st.get("id") == sid:
                st = {k: v for k, v in {**st, **fields}.items() if v is not DROP}
            out.append(st)
        return out
    return change


def republish(m: Any, change: Any) -> None:
    """WisKey's next copy through the REAL feed path (intercom_sync._store - the host, maker, `api_profile` and media routes are
    stored with it, under one lock); the fake serves the same copy from now on (AKUVOX-MEDIA-NOMEDIA-2700 review finding 5)."""
    m.overview["stations"] = change(copy.deepcopy(m.overview["stations"]))
    intercom_sync.SYNC._store(copy.deepcopy(m.overview))


def seed_camera(m: Any, entity: str) -> None:
    """The camera entity in Arx's catalogue (the mirrored `ha_entities`): present, enabled, a standalone camera."""
    with m.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities WHERE entity_id = ?", (entity,))
        conn.execute(
            "INSERT INTO ha_entities(entity_id, platform, device_id, area_id, area_name, name, domain, disabled, state, available, first_seen_at, updated_at)"
            " VALUES (?, 'generic', NULL, NULL, NULL, ?, 'camera', 0, 'idle', 1, ?, ?)",
            (entity, entity, now_iso(), now_iso()),
        )


def pair_bridge(m: Any, version: str = "0.3.1") -> None:
    with m.db.connection() as conn:
        ha_bridge.ensure_pairing(conn)
        set_setting(conn, "bridge.paired_at", now_iso())
        set_setting(conn, "bridge.integration_version", version)


def opt_in(m: Any, entity: str, by: str = "dev-joni") -> None:
    """The administrator's existing live-video opt-in of that camera (services/ha_camera_streams.py, `camera_card.ha_live`)."""
    with m.db.connection() as conn:
        set_setting(conn, hls.KEY, json.dumps({"v": 1, "cameras": {entity: {"enabled_at": now_iso(), "enabled_by": by}}}))


def access(m: Any, user: str | None = None) -> dict[str, str]:
    r = m.c.get("/api/v1/intercom/overview", headers=as_user(user) if user else None)
    assert r.status_code == 200, r.text
    return r.json()["camera_access"]


def station(m: Any, sid: str) -> dict[str, Any]:
    _state, overview = intercom_sync.SYNC.served(m.s)
    return next(s for s in overview["stations"] if s["id"] == sid)


def audit_rows(m: Any, action: str) -> list[dict[str, Any]]:
    with m.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT actor_user_id, decision, resource_id, reason, details_json FROM audit_log WHERE action = ? ORDER BY rowid", (action,))]


def assert_no_secret(text: str, where: str) -> None:
    for part in SECRETS:
        assert part not in text, f"{part!r} leaked in {where}"
    assert not re.search(r"rtsps?://(?!\*\*\*)", text), f"a source address leaked in {where}"


# ---------------------------------------------------------------- 1. the source by the station's maker (a host from WisKey)

def test_the_station_path_is_chosen_by_the_maker():
    assert g2.wiskey_rtsp_url("192.0.2.20", "u", "p", provider="akuvox") == "rtsp://u:p@192.0.2.20:554/live/ch00_0"
    assert g2.wiskey_rtsp_url("192.0.2.20", "u", "p", provider=" Akuvox ") == "rtsp://u:p@192.0.2.20:554/live/ch00_0"
    for provider in (None, "hikvision", "unknown_maker"):
        assert g2.wiskey_rtsp_url("192.0.2.10", "u", "p", provider=provider) == "rtsp://u:p@192.0.2.10:554/Streaming/Channels/101", provider
    assert g2.wiskey_rtsp_url("192.0.2.10", "u", "p") == "rtsp://u:p@192.0.2.10:554/Streaming/Channels/101", "unchanged without a maker"


def test_an_akuvox_station_with_a_host_gets_the_akuvox_path(media):
    assert intercom_sync.SYNC.station_provider(media.s, "ak-gate") == "akuvox"
    assert intercom_sync.SYNC.station_provider(media.s, "hk-door") is None
    r = media.c.get(SNAP.format("ak-gate"))
    assert r.status_code == 200 and r.content == JPEG, r.text
    [grab] = media.go.frames()
    assert grab == {"src": f"rtsp://door:p%40ss%20word@{AK_HOST}:554/live/ch00_0", "name": "smplwise_wiskey_ak-gate"}
    assert media.bridge.payloads == [], "a station with a host never asks Home Assistant"


def test_a_hikvision_station_is_unchanged(media):
    pair_bridge(media)  # a paired bridge changes nothing for a station WisKey gave a host for
    r = media.c.get(SNAP.format("hk-door"))
    assert r.status_code == 200, r.text
    [grab] = media.go.frames()
    assert grab == {"src": "rtsp://door:p%40ss%20word@192.0.2.10:554/Streaming/Channels/101", "name": "smplwise_wiskey_hk-door"}
    assert access(media)["hk-door"] == "ready"
    assert media.bridge.payloads == []


def test_the_maker_known_from_the_capabilities_counts_too(media, monkeypatch):
    """No `provider` in the overview: the maker Arx verified through the capabilities (akuvox_readonly.provider_of)."""
    from smplwise.services import akuvox_readonly

    monkeypatch.setattr(akuvox_readonly, "provider_of", lambda sid: "akuvox" if sid == "hk-door" else None)
    assert media.c.get(SNAP.format("hk-door")).status_code == 200
    [grab] = media.go.frames()
    assert grab["src"].endswith("@192.0.2.10:554/live/ch00_0")


def test_the_station_path_is_shown_redacted_and_a_foreign_path_not_at_all():
    assert g2.redact_source("smplwise_wiskey_ak-gate", f"rtsp://door:pw@{AK_HOST}:554/live/ch00_0") == "rtsp://***/live/ch00_0"
    assert g2.redact_source("smplwise_wiskey_hk-door", "rtsp://door:pw@192.0.2.10:554/Streaming/Channels/101") == "rtsp://***/Streaming/Channels/101"
    assert g2.redact_source("smplwise_wiskey_ak-lobby", HA_URL) == "rtsp://***", "a Home Assistant camera's own source: the scheme only"
    assert g2.redact_source("smplwise_wiskey_ak-lobby", f"rtsp://{HA_HOST}/stream/{HA_TOKEN}") == "rtsp://***"


# ---------------------------------------------------------------- 2. no host: the Home Assistant camera, through the bridge

def test_no_host_and_no_bridge_is_no_host(media):
    acc = access(media)
    assert acc["ak-lobby"] == "no_host" and acc["hk-nohost"] == "no_host"
    r = media.c.get(SNAP.format("ak-lobby"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_host_unknown")
    assert media.go.requests == [] and media.bridge.payloads == []


def test_no_host_with_a_paired_bridge_uses_the_stream_source(media):
    pair_bridge(media)
    acc = access(media)
    assert acc["ak-lobby"] == "ready" and acc["hk-nohost"] == "ready", "no Arx credentials needed on this path"
    assert acc["ak-gate"] == "ready" and acc["hk-door"] == "ready"
    r = media.c.get(SNAP.format("ak-lobby"))
    assert r.status_code == 200 and r.content == JPEG, r.text
    [payload] = media.bridge.payloads
    assert payload["entity_id"] == "camera.ak_lobby_snapshot" and payload["user_id"] == "dev-joni"
    [grab] = media.go.frames()
    assert grab == {"src": HA_URL, "name": "smplwise_wiskey_ak-lobby"}, "the station's own stream, from the entity's stream source"
    # the same for a Hikvision station without a host
    assert media.c.get(SNAP.format("hk-nohost")).status_code == 200
    assert media.go.frames()[-1] == {"src": HA_URL, "name": "smplwise_wiskey_hk-nohost"}


def test_without_arx_credentials_the_home_assistant_path_is_still_ready(media):
    pair_bridge(media)
    c = TestClient(create_app(replace(media.s, wiskey_password=None)))
    acc = c.get("/api/v1/intercom/overview").json()["camera_access"]
    assert acc["ak-lobby"] == "ready"
    # STATION-AKUVOX-NO-ACCOUNT-2780: a host without an Arx account goes to the Home Assistant camera too (it was `no_credentials`)
    assert acc["ak-gate"] == "ready"
    assert c.get(SNAP.format("ak-lobby")).status_code == 200


def test_an_old_bridge_is_named(media):
    pair_bridge(media, "0.3.0")
    acc = access(media)
    assert acc["ak-lobby"] == "bridge_too_old" and acc["ak-gate"] == "ready"
    r = media.c.get(SNAP.format("ak-lobby"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_bridge_too_old")
    assert r.json()["details"]["required"] == "0.3.1"
    assert media.bridge.payloads == [] and media.go.requests == []


def no_still_cache(monkeypatch: Any) -> None:
    """`snapshots.max_age_s` 0: every still request asks go2rtc (a failed one may still answer the older copy, flagged stale)."""
    monkeypatch.setattr("smplwise.routers.access_control_stills.setting_value", lambda conn, key: 0)


def test_a_registered_stream_is_reused_and_read_again_after_a_go2rtc_restart(media, monkeypatch):
    pair_bridge(media)
    no_still_cache(monkeypatch)
    assert media.c.get(SNAP.format("ak-lobby")).status_code == 200
    assert media.c.get(SNAP.format("ak-lobby")).status_code == 200
    assert len(media.bridge.payloads) == 1, "registered once: the next still is asked for by name"
    assert media.go.frames()[-1] == {"src": "smplwise_wiskey_ak-lobby"}
    media.go.streams.pop("smplwise_wiskey_ak-lobby")  # go2rtc restarted
    assert media.c.get(SNAP.format("ak-lobby")).status_code == 200
    assert len(media.bridge.payloads) == 2 and media.go.frames()[-1] == {"src": HA_URL, "name": "smplwise_wiskey_ak-lobby"}


def test_a_host_that_arrives_later_takes_over(media, monkeypatch):
    """WisKey's host comes first: once WisKey reports one, the station's own source (Akuvox path) replaces the Home Assistant one."""
    pair_bridge(media)
    no_still_cache(monkeypatch)
    assert media.c.get(SNAP.format("ak-lobby")).status_code == 200
    republish(media, edit_raw("ak-lobby", host="192.0.2.21"))
    assert access(media)["ak-lobby"] == "ready"
    assert media.c.get(SNAP.format("ak-lobby")).status_code == 200
    assert media.go.frames()[-1] == {"src": "rtsp://door:p%40ss%20word@192.0.2.21:554/live/ch00_0", "name": "smplwise_wiskey_ak-lobby"}
    assert len(media.bridge.payloads) == 1


def test_a_viewer_who_may_not_configure_sources_needs_an_administrator(media):
    pair_bridge(media)
    bind(media.c, media.s, "vera", "viewer", "installation", "*")
    assert access(media, "vera")["ak-lobby"] == "needs_admin"
    r = media.c.get(SNAP.format("ak-lobby"), headers=as_user("vera"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_needs_admin")
    assert media.bridge.payloads == []
    # once an administrator opened it, go2rtc holds the stream and everyone sees the still (by name; nothing read as vera)
    assert media.c.get(SNAP.format("ak-lobby")).status_code == 200
    assert access(media, "vera")["ak-lobby"] == "ready"
    assert media.c.get(SNAP.format("ak-lobby"), headers=as_user("vera")).status_code == 200
    assert [p["user_id"] for p in media.bridge.payloads] == ["dev-joni"]


def test_the_cameras_live_opt_in_reads_as_the_administrator_who_enabled_it(media):
    pair_bridge(media)
    bind(media.c, media.s, "vera", "viewer", "installation", "*")
    media.c.get("/api/v1/me")  # the enabling administrator's user row
    opt_in(media, "camera.ak_lobby_snapshot")
    assert access(media, "vera")["ak-lobby"] == "ready"
    r = media.c.get(SNAP.format("ak-lobby"), headers=as_user("vera"))
    assert r.status_code == 200, r.text
    [payload] = media.bridge.payloads
    assert payload["user_id"] == "dev-joni", "never as the viewer: as the administrator who chose to show the camera live"


def test_a_source_that_names_another_go2rtc_stream_is_refused(media):
    pair_bridge(media)
    media.bridge.sources["camera.ak_lobby_snapshot"] = "rtsp://198.51.100.9:554/door-1"
    r = media.c.get(SNAP.format("ak-lobby"))
    assert (r.status_code, r.json()["code"]) == (422, "source_not_allowed")
    assert all(f.get("name") != "smplwise_wiskey_ak-lobby" for f in media.go.frames()), "nothing registered"
    assert media.go.streams["door-1"] == FOREIGN["door-1"], "the other project's stream untouched"


def test_a_bridge_refusal_is_a_code_only(media):
    pair_bridge(media)
    media.bridge.refuse = "admin_required"
    r = media.c.get(SNAP.format("ak-lobby"))
    assert (r.status_code, r.json()["code"]) == (403, "ha_admin_required")
    assert media.go.requests == []


# ---------------------------------------------------------------- live video (the station drawer, the call): LocalProvider

def test_local_provider_describes_and_streams_the_home_assistant_path(media):
    pair_bridge(media)
    media.c.get("/api/v1/me")  # the viewer's user row (an authenticated viewer always has one)
    with media.db.connection(mode="read") as conn:
        d = im._local.describe(conn, media.s, station(media, "ak-lobby"))
        assert d.default_profile == "main"
        name = im._local.video_stream(conn, media.s, station(media, "ak-lobby"), "main", actor=im.w10.Actor("dev-joni", "joni"))
    assert name == "smplwise_wiskey_ak-lobby"
    assert media.go.streams[name] == HA_URL and [p["entity_id"] for p in media.bridge.payloads] == ["camera.ak_lobby_snapshot"]
    with media.db.connection(mode="read") as conn:
        assert im._local.video_stream(conn, media.s, station(media, "ak-lobby"), "main") == name
    assert len(media.bridge.payloads) == 1, "present in go2rtc: named only"


def test_local_provider_without_host_or_bridge_is_no_host(media):
    with media.db.connection(mode="read") as conn:
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, media.s, station(media, "ak-lobby"))
    assert e.value.code == "no_host"
    pair_bridge(media, "0.2.9")
    with media.db.connection(mode="read") as conn:
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, media.s, station(media, "ak-lobby"))
    assert e.value.code == "bridge_too_old"


def test_local_provider_with_an_akuvox_host_uses_the_akuvox_path(media):
    with media.db.connection(mode="read") as conn:
        name = im._local.video_stream(conn, media.s, station(media, "ak-gate"), "main")
    assert media.go.streams[name] == f"rtsp://door:p%40ss%20word@{AK_HOST}:554/live/ch00_0"


# ---------------------------------------------------------------- secrets: never in a log, an answer, the database or the audit

def test_the_stream_source_never_leaves_the_server(media, caplog, monkeypatch):
    caplog.set_level(logging.DEBUG)
    pair_bridge(media)
    no_still_cache(monkeypatch)
    bodies: list[str] = []
    bodies.append(json.dumps(media.c.get("/api/v1/intercom/overview").json()))
    r = media.c.get(SNAP.format("ak-lobby"))
    assert r.status_code == 200
    bodies.append(json.dumps(dict(r.headers)))
    listing = media.c.get("/api/v1/media/streams")
    assert listing.status_code == 200, listing.text
    bodies.append(listing.text)
    assert next(st for st in listing.json()["streams"] if st["name"] == "smplwise_wiskey_ak-lobby")["sources"] == ["rtsp://***"]
    # a frame that fails after the source was read again (go2rtc restarted): the older copy, flagged stale, and nothing more
    media.go.frame_status = 500
    media.go.streams.pop("smplwise_wiskey_ak-lobby")
    failed = media.c.get(SNAP.format("ak-lobby"))
    assert failed.headers.get("x-snapshot-stale") == "true", failed.text
    bodies.append(failed.text + json.dumps(dict(failed.headers)))
    # a source the policy refuses (it points go2rtc at itself): a code, never the value
    media.go.frame_status = 200
    media.bridge.sources["camera.ak_lobby_snapshot"] = f"rtsp://{HA_USER}:{HA_PASSWORD}@localhost/x"
    media.go.streams.pop("smplwise_wiskey_ak-lobby", None)
    refused = media.c.get(SNAP.format("ak-lobby"))
    bodies.append(refused.text + json.dumps(dict(refused.headers)))
    # without the older copy the refusal itself is the answer
    from smplwise.routers import access_control_stills as stills

    stills._still_path(media.s, "ak-lobby").unlink(missing_ok=True)
    refused = media.c.get(SNAP.format("ak-lobby"))
    assert (refused.status_code, refused.json()["code"]) == (422, "source_not_allowed")
    bodies.append(refused.text)
    for body in bodies:
        assert_no_secret(body, "an answer")
    assert_no_secret(caplog.text, "the log")
    rows = audit_rows(media, "intercom.station_camera.source")
    assert rows and all(r["resource_id"] == "ak-lobby" for r in rows)
    assert_no_secret(json.dumps(rows), "the audit")
    with media.db.connection(mode="read") as conn:
        dump = []
        for (name,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall():
            try:
                dump.extend(str(tuple(row)) for row in conn.execute(f'SELECT * FROM "{name}"').fetchall())
            except Exception:  # noqa: BLE001
                pass
    assert_no_secret("\n".join(dump), "the database")


def test_camera_access_keeps_its_old_answers(media):
    """The states the screens knew before (ready / no_media / no_host / no_credentials) mean what they meant."""
    with media.db.connection(mode="read") as conn:
        _state, overview = intercom_sync.SYNC.served(media.s)
        acc = wiskey_camera.camera_access(conn, media.s, overview)
        assert acc == {"ak-gate": "ready", "ak-lobby": "no_host", "hk-door": "ready", "hk-nohost": "no_host"}
        assert set(wiskey_camera.camera_access(conn, replace(media.s, go2rtc_url=None), overview).values()) == {"no_media"}
