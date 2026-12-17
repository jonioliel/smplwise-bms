"""AKUVOX-MEDIA-2700, part 2: WisKey's published media routes of an Akuvox station (WisKey candidate of 16.12, its document
`AKUVOX_ARX_MEDIA_WIRE_HE.md` and its offline check `verify_akuvox_overview_offline.py`; read only, nothing of WisKey's is copied here).

What WisKey publishes, in the channel that may see a station's connection (a Home Assistant administrator, or the paired Arx bridge),
on the station's row of `overview` / `sync/status`:
    {"provider": "akuvox", "api_profile": "legacy", "host": ..., "scheme": "https", "port": 443,
     "media": {"rtsp": {"scheme": "rtsp", "port": 554, "path": "/live/ch00_0"},
               "snapshot": {"scheme": "https", "port": 443, "path": "/picture.jpg"}},
     "observations": {"snapshot": true, "video_channel": true}}
- paths and ports only, never a credential (Arx adds its own, from its secrets store);
- a model with a still only (R29S) publishes `snapshot` alone; a camera turned off publishes no `snapshot` / no `rtsp`; a stale station
  publishes no `media` at all; a Hikvision row keeps `host` only.

Arx's order of the source (services/station_camera_source.py):
1. the published RTSP route (`media.rtsp`: scheme, port and path as given, after Arx's own checks and the camera-source policy). A
   published still route (`media.snapshot`) is http(s), a class that policy refuses: it is never used (review of 16.12, F1); on a row
   of this contract a still route alone is no route at all (the lead's decision of 17.12, AKUVOX-MEDIA-NOMEDIA-2700: RTSP is never
   guessed there) - the station's Home Assistant camera, else 503 `intercom_camera_no_media_route`;
2. a host without published routes - the maker's default path (Akuvox `/live/ch00_0`, else Hikvision's) on port 554, as before - but
   not on an Akuvox row of this contract (`provider` + `api_profile`): there no route Arx accepts means WisKey has no media route now
   (WisKey's answer of 17.12; tests/test_akuvox_media_nomedia_2700.py) - no source from the host, 503 `intercom_camera_no_media_route`;
3. no host (WisKey rc.23 at the site), or a contract row without a route - the station's Home Assistant camera through the bridge
   (tests/test_akuvox_media_2700.py);
4. `no_host` (`no_media_route` for the contract row; `unavailable` in `camera_access`).
The signed W10 path (`media/station_descriptor` + `media/stream_lease`) is unchanged and maker-agnostic: an Akuvox lease is registered as
WisKey gives it; a lease WisKey cannot give falls back to step 1.

Every address, user and password below is made up (RFC 5737 / example names)."""
from __future__ import annotations

import copy
import json
import logging
from datetime import timedelta
from typing import Any

import pytest
from test_akuvox_media_2700 import HA_URL, JPEG, access, assert_no_secret, media_env, pair_bridge, station
from test_intercom import OVERVIEW, STATION, feed, normal  # noqa: F401 - the WisKey feed fixture
from w10_fake_station import FakeStation

from smplwise.errors import ApiError
from smplwise.services import go2rtc as g2
from smplwise.services import intercom_media as im
from smplwise.services import intercom_sync
from smplwise.services import wiskey_media_contract as w10

SNAP = "/api/v1/intercom/stations/{}/camera-snapshot.jpg"
CRED = "door:p%40ss%20word"  # Arx's own credentials (the `media` fixture's wiskey_user / wiskey_password), percent-encoded


def akuvox(sid: str, host: str | None, *, media: dict[str, Any] | None = None, connection: bool = True, **extra: Any) -> dict[str, Any]:
    """A station row in the shape WisKey publishes for an Akuvox station (the authorized channel when `connection`)."""
    row: dict[str, Any] = {**copy.deepcopy(STATION), "id": sid, "name": f"Akuvox {sid}", "provider": "akuvox", "model": "R20K",
                           "entities": {"camera": f"camera.{sid.replace('-', '_')}_snapshot", "online": f"binary_sensor.{sid.replace('-', '_')}_online"}}
    row.pop("host", None)
    if connection and host:
        row.update({"host": host, "scheme": "https", "port": 443, "api_profile": "legacy"})
    if media is not None:
        row["media"] = media
    row.update(extra)
    return row


R20K_MEDIA = {"rtsp": {"scheme": "rtsp", "port": 10554, "path": "/live/ch00_0"}, "snapshot": {"scheme": "https", "port": 443, "path": "/picture.jpg"}}
STATIONS = [
    akuvox("ak-r20k", "192.0.2.30", media=R20K_MEDIA, observations={"snapshot": True, "video_channel": True}),
    akuvox("ak-tls", "192.0.2.34", media={"rtsp": {"scheme": "rtsps", "port": 322, "path": "/live/ch01_0"}}),
    akuvox("ak-r29s", "192.0.2.31", media={"snapshot": {"scheme": "http", "port": 8080, "path": "/picture.jpg"}}, model="R29S",
           observations={"snapshot": True, "video_channel": False}),
    akuvox("ak-off", "192.0.2.32"),  # the camera is off or the station is stale: WisKey withholds the routes
    akuvox("ak-bad", "192.0.2.33", media={
        "rtsp": {"scheme": "rtsp", "port": 554, "path": "/live/ch00_0?u=evil@198.51.100.9"},
        "snapshot": {"scheme": "ftp", "port": 21, "path": "/picture.jpg"},
    }),
    akuvox("ak-site", None, connection=False),  # the site today (WisKey rc.23): no host at all
    {**copy.deepcopy(STATION), "id": "hk-door", "name": "Hik door"},  # Hikvision: host 192.0.2.10 only
]
CONTRACT_OVERVIEW = {**OVERVIEW, "stations": STATIONS}
LEASE = "rtsps://wk-lease:Lease-Pw-2700@192.0.2.30:10554/live/ch00_0"


@pytest.fixture()
def contract(feed, monkeypatch):  # noqa: F811
    yield from media_env(feed, monkeypatch, CONTRACT_OVERVIEW)


def grab_of(m: Any, sid: str) -> dict[str, str]:
    r = m.c.get(SNAP.format(sid))
    assert r.status_code == 200 and r.content == JPEG, r.text
    return [f for f in m.go.frames() if f.get("name") == f"smplwise_wiskey_{sid}"][-1]


# ---------------------------------------------------------------- the published routes: kept server-side, checked

def test_the_published_routes_are_kept_server_side_and_checked(contract):
    media = intercom_sync.SYNC.station_media
    assert media(contract.s, "ak-r20k") == {"rtsp": ("rtsp", 10554, "/live/ch00_0"), "snapshot": ("https", 443, "/picture.jpg")}
    assert media(contract.s, "ak-tls") == {"rtsp": ("rtsps", 322, "/live/ch01_0")}
    assert media(contract.s, "ak-r29s") == {"snapshot": ("http", 8080, "/picture.jpg")}
    assert media(contract.s, "ak-off") == {} and media(contract.s, "hk-door") == {} and media(contract.s, "ak-site") == {}
    assert media(contract.s, "ak-bad") == {}, "a path with a query or an address, a scheme that is not the route's: refused"
    assert media(contract.s, "nobody") == {}


@pytest.mark.parametrize("route,kind", [
    ({"scheme": "rtsp", "port": 554, "path": "/live/ch00_0"}, "rtsp"),
    ({"scheme": "RTSPS", "port": 65535, "path": "/a/b-c_d.e~f"}, "rtsp"),
    ({"scheme": "https", "port": 443, "path": "/picture.jpg"}, "snapshot"),
])
def test_a_route_arx_accepts(route, kind):
    assert intercom_sync.media_route(route, kind) == (route["scheme"].lower(), route["port"], route["path"])


@pytest.mark.parametrize("route,kind", [
    (None, "rtsp"), ("rtsp://x/y", "rtsp"), ({}, "rtsp"),
    ({"scheme": "http", "port": 554, "path": "/live/ch00_0"}, "rtsp"),        # a still's scheme on the video route
    ({"scheme": "rtsp", "port": 554, "path": "/live"}, "snapshot"),           # and the other way round
    ({"scheme": "rtsp", "port": "554", "path": "/live/ch00_0"}, "rtsp"),      # a port as text
    ({"scheme": "rtsp", "port": True, "path": "/live/ch00_0"}, "rtsp"),
    ({"scheme": "rtsp", "port": 0, "path": "/live/ch00_0"}, "rtsp"),
    ({"scheme": "rtsp", "port": 65536, "path": "/live/ch00_0"}, "rtsp"),
    ({"scheme": "rtsp", "port": 554, "path": "live/ch00_0"}, "rtsp"),         # not absolute
    ({"scheme": "rtsp", "port": 554, "path": "/live/ch00_0?token=x"}, "rtsp"),
    ({"scheme": "rtsp", "port": 554, "path": "/live/../admin"}, "rtsp"),
    ({"scheme": "rtsp", "port": 554, "path": "//198.51.100.9/x"}, "rtsp"),
    ({"scheme": "rtsp", "port": 554, "path": "/u:p@198.51.100.9/x"}, "rtsp"),
    ({"scheme": "rtsp", "port": 554, "path": "/live/ch 00"}, "rtsp"),
    ({"scheme": "rtsp", "port": 554, "path": "/" + "a" * 200}, "rtsp"),
])
def test_a_route_arx_refuses(route, kind):
    assert intercom_sync.media_route(route, kind) is None


# ---------------------------------------------------------------- 1. the published routes come first

def test_the_still_uses_the_published_rtsp_port_and_path(contract):
    assert grab_of(contract, "ak-r20k")["src"] == f"rtsp://{CRED}@192.0.2.30:10554/live/ch00_0"
    assert contract.bridge.payloads == []


def test_live_video_uses_the_published_rtsp_route(contract):
    with contract.db.connection(mode="read") as conn:
        d = im._local.describe(conn, contract.s, station(contract, "ak-r20k"))
        assert d.default_profile == "main"
        name = im._local.video_stream(conn, contract.s, station(contract, "ak-r20k"), "main")
    assert name == "smplwise_wiskey_ak-r20k"
    assert contract.go.streams[name] == f"rtsp://{CRED}@192.0.2.30:10554/live/ch00_0"


def test_an_encrypted_route_and_another_published_path_are_used_as_given(contract):
    assert grab_of(contract, "ak-tls")["src"] == f"rtsps://{CRED}@192.0.2.34:322/live/ch01_0"


def test_a_contract_station_with_a_still_route_only_gets_no_guessed_source(contract):
    # AKUVOX-MEDIA-NOMEDIA-2700 (the lead's decision of 17.12): its published still route is http - never fetched (Arx's password never
    # travels in an http URL) - and without a published RTSP route no RTSP path is guessed on a contract row either
    r = contract.c.get(SNAP.format("ak-r29s"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_no_media_route"), r.text
    assert access(contract)["ak-r29s"] == "unavailable"
    with contract.db.connection(mode="read") as conn:
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, contract.s, station(contract, "ak-r29s"))
        assert e.value.code == "no_media_route"
        with pytest.raises(ApiError) as err:
            im._local.video_stream(conn, contract.s, station(contract, "ak-r29s"), "main")
        assert err.value.status == 503 and err.value.code == "intercom_camera_no_media_route"
    assert not any(f.get("name") == "smplwise_wiskey_ak-r29s" or f.get("src", "").startswith("http") for f in contract.go.frames())


# ---------------------------------------------------------------- 2. a host without published routes: Hikvision's default, as before

def test_without_published_routes_hikvision_keeps_its_default_and_a_contract_akuvox_row_has_no_video_now(contract):
    # AKUVOX-MEDIA-NOMEDIA-2700 (WisKey's answer of 17.12): the host of a contract row is the station's connection, not an RTSP source
    r = contract.c.get(SNAP.format("ak-off"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_no_media_route"), r.text
    assert not any(f.get("name") == "smplwise_wiskey_ak-off" for f in contract.go.frames())
    assert grab_of(contract, "hk-door")["src"] == f"rtsp://{CRED}@192.0.2.10:554/Streaming/Channels/101"


def test_published_routes_arx_refuses_are_ignored_and_never_reach_go2rtc(contract):
    r = contract.c.get(SNAP.format("ak-bad"))  # nothing left Arx accepts: no route now, and no source guessed from the host either
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_no_media_route"), r.text
    assert not any(f.get("name") == "smplwise_wiskey_ak-bad" for f in contract.go.frames())
    assert all("198.51.100.9" not in json.dumps(f) and not f.get("src", "").startswith("ftp") for f in contract.go.frames())


# ---------------------------------------------------------------- 3. the order: published, host, Home Assistant, no_host

def test_the_order_published_then_host_then_home_assistant_then_no_host(contract):
    before = access(contract)
    assert {k: before[k] for k in ("ak-r20k", "ak-tls", "hk-door")} == dict.fromkeys(("ak-r20k", "ak-tls", "hk-door"), "ready")
    assert before["ak-off"] == before["ak-bad"] == before["ak-r29s"] == "unavailable", "a contract row without an RTSP route Arx accepts"
    assert before["ak-site"] == "no_host", "no host and no bridge"
    pair_bridge(contract)
    contract.c.get("/api/v1/me")
    assert access(contract)["ak-site"] == "ready"
    contract.bridge.sources["camera.ak_site_snapshot"] = HA_URL
    assert grab_of(contract, "ak-site")["src"] == HA_URL
    assert contract.go.streams["smplwise_wiskey_ak-site"] == HA_URL
    assert [p["entity_id"] for p in contract.bridge.payloads] == ["camera.ak_site_snapshot"], "only the station WisKey gave no host for"


# ---------------------------------------------------------------- nothing published leaves the server

def test_no_published_route_reaches_an_answer_the_served_copy_or_a_log(contract, caplog):
    caplog.set_level(logging.DEBUG)
    for sid in ("ak-r20k", "ak-tls"):
        grab_of(contract, sid)
    for sid in ("ak-off", "ak-r29s"):
        assert contract.c.get(SNAP.format(sid)).status_code == 503  # no RTSP route now (AKUVOX-MEDIA-NOMEDIA-2700)
    texts = [json.dumps(intercom_sync.SYNC.served(contract.s)[1])]
    for path in ("/api/v1/intercom/overview", "/api/v1/access-control/stations"):
        r = contract.c.get(path)
        assert r.status_code == 200, r.text
        texts.append(r.text)
    listing = contract.c.get("/api/v1/media/streams")
    assert listing.status_code == 200, listing.text
    shown = {s["name"]: s["sources"] for s in listing.json()["streams"] if s["name"].startswith("smplwise_wiskey_ak-")}
    assert shown["smplwise_wiskey_ak-r20k"] == ["rtsp://***/live/ch00_0"]
    assert "smplwise_wiskey_ak-r29s" not in shown, "a still route only: nothing guessed, nothing fetched"
    assert shown["smplwise_wiskey_ak-tls"] == ["rtsps://***"], "a path Arx does not know: the scheme only"
    texts.append(caplog.text)
    for text in [*texts, listing.text]:
        for part in ("192.0.2.3", "10554", "p%40ss", "p@ss word", "api_profile", "video_channel", "ch01_0"):
            assert part not in text, f"{part!r} leaked: {text[:300]}"
    for text in texts:  # the listing alone shows a path Arx knows, redacted (above)
        assert "/picture.jpg" not in text and "/live/ch00_0" not in text, text[:300]
    assert_no_secret(caplog.text, "the log")


# ---------------------------------------------------------------- the signed W10 path: maker-agnostic, falls back to the published route

class AkuvoxLeaseStation(FakeStation):
    """WisKey's signed media commands for an Akuvox station: the lease carries the station's private source (the one secret)."""

    def _stream_lease(self, conn: Any, p: dict[str, Any]) -> dict[str, Any]:
        self._resolve(conn, p)
        return {"source": LEASE, "expires_at": (self.utcnow() + timedelta(seconds=15)).isoformat()}


@pytest.fixture()
def w10_provider(contract, monkeypatch):
    from test_wiskey_media_v11 import OPTS, load, transport_for

    monkeypatch.setattr(g2.Go2rtc, "delete_stream", lambda self, name, **_kw: None)
    im._LEASED.clear()
    fake = AkuvoxLeaseStation()
    p = im.WiskeyBridgeProvider(transport_for(fake), discovery=lambda _s: load("overview_api.json"), pump_options=dict(OPTS))
    im.set_provider(p)
    yield p, fake
    p.video.close()
    im.set_provider(None)
    im.MEDIA.reset()
    with im._LEASE_LOCK:
        rows = list(im._LEASED.values())
        im._LEASED.clear()
    for rec in rows:
        for timer in rec.timers:
            timer.cancel()


def test_an_akuvox_lease_is_registered_as_wiskey_gives_it_and_never_shown(contract, w10_provider, caplog):
    provider, fake = w10_provider
    caplog.set_level(logging.DEBUG)
    name = provider.video_stream(None, contract.s, station(contract, "ak-r20k"), "main", actor=w10.Actor("dev-joni", "joni"))
    assert name.startswith("smplwise_wiskey_ak-r20k.w10.")
    assert contract.go.streams[name] == LEASE, "the lease's own source: no path or port of Arx's"
    lease = fake.by_command(w10.STREAM_LEASE)[0]
    assert lease.params["actor"] == {"id": "arx", "display_name": "Arx"}, "the video actor is Arx, never the operator"
    for text in (caplog.text, repr(provider), name):
        assert "Lease-Pw-2700" not in text and "wk-lease" not in text and "192.0.2.30" not in text


def test_a_lease_wiskey_cannot_give_falls_back_to_the_published_route(contract, w10_provider):
    provider, fake = w10_provider
    fake.errors[w10.STREAM_LEASE] = "media_not_supported"
    with contract.db.connection(mode="read") as conn:
        name = provider.video_stream(conn, contract.s, station(contract, "ak-r20k"), "main")
    assert name == "smplwise_wiskey_ak-r20k"
    assert contract.go.streams[name] == f"rtsp://{CRED}@192.0.2.30:10554/live/ch00_0"


def test_a_lease_wiskey_cannot_give_for_a_station_without_a_route_keeps_wiskeys_refusal(contract, w10_provider):
    """AKUVOX-MEDIA-NOMEDIA-2700: the local fallback of a refused lease has no route either - WisKey's own refusal stands, nothing guessed."""
    provider, fake = w10_provider
    fake.errors[w10.STREAM_LEASE] = "media_not_supported"
    with contract.db.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            provider.video_stream(conn, contract.s, station(contract, "ak-off"), "main")
    assert e.value.status == 503 and e.value.code != "intercom_camera_no_media_route", "WisKey's refusal, not the local path's"
    assert "smplwise_wiskey_ak-off" not in contract.go.streams
    assert not any("192.0.2.32" in src for src in contract.go.streams.values())


def test_the_fixture_follows_wiskeys_published_shape():
    """The rows above are exactly what WisKey's offline check asserts for an administrator / the paired bridge (names and nesting)."""
    r20k = STATIONS[0]
    assert {"host", "scheme", "port", "provider", "api_profile", "media", "observations"} <= set(r20k)
    assert set(r20k["media"]) == {"rtsp", "snapshot"} and all(set(v) == {"scheme", "port", "path"} for v in r20k["media"].values())
    assert set(STATIONS[2]["media"]) == {"snapshot"} and "media" not in STATIONS[3]
    hik = STATIONS[-1]
    assert {"scheme", "port", "media", "api_profile"}.isdisjoint(hik) and hik["host"]
