"""AKUVOX-MEDIA-NOMEDIA-2700: an Akuvox row of WisKey's media contract with a host and no media route means "no video now".

WisKey's answer of 17.12 (its rc.26 review, "answers to the media questions", answer 1 - read only, nothing of WisKey's is copied here):
on an Akuvox row of the current contract - recognised by `provider` and `api_profile` - a `host` with the connection fields and no
`media` means WisKey publishes no media route for the station now (its camera is off, the station is offline, or the profile offers no
supported route). The host belongs to the station's connection: no RTSP source may be inferred from it. The old default may still apply
to rows from WisKey versions before the contract.

So (services/station_camera_source.py `own_host` / `no_media_now`):
- a contract Akuvox row with a host and no media route Arx accepts builds no station source at all: no `/live/ch00_0`, nothing handed to
  go2rtc, no password test against it; the still answers 503 `intercom_camera_no_media_route`, live video the same code (and
  `no_media_route` from the descriptor), and the entry center's `camera_access` is `unavailable` ("no picture from the camera right now");
- the station's Home Assistant camera stays its fallback (a separate source the owner chose, not an inference from WisKey's host);
- a row from before the contract (no `provider`, or no `api_profile`: WisKey rc.23 at the site) keeps the Akuvox default `/live/ch00_0`;
- Hikvision is unchanged, even on a row that carries both fields (the contract speaks of Akuvox rows only);
- when WisKey withdraws the route of a station whose own source go2rtc holds, the station cleanup removes that stream (reason
  `no_media_route`); a Home Assistant fallback stream is kept, and handed back to the station's own source once a route returns.

The fakes are those of tests/test_akuvox_media_2700.py. Every address, user and password is made up (RFC 5737 / example names)."""
from __future__ import annotations

import copy
from typing import Any

import pytest
from test_akuvox_media_2700 import HA_URL, JPEG, access, audit_rows, media_env, no_still_cache, pair_bridge, station
from test_akuvox_media_contract_2700 import CRED, akuvox
from test_intercom import OVERVIEW, STATION, feed, normal  # noqa: F401 - the WisKey feed fixture

from smplwise import error_text
from smplwise.errors import ApiError
from smplwise.services import intercom_media as im
from smplwise.services import intercom_sync
from smplwise.services import station_camera_source as scs

SNAP = "/api/v1/intercom/stations/{}/camera-snapshot.jpg"
REMOVED = "intercom.station_camera.stream_removed"
NO_MEDIA_CODE = "intercom_camera_no_media_route"
ROUTE = {"rtsp": {"scheme": "rtsp", "port": 10554, "path": "/live/ch00_0"}}


def plain(sid: str, **fields: Any) -> dict[str, Any]:
    """A station row in the old shape (test_intercom.STATION) with its own camera entity."""
    slug = sid.replace("-", "_")
    return {**copy.deepcopy(STATION), "id": sid, "name": sid, "entities": {"camera": f"camera.{slug}", "online": f"binary_sensor.{slug}_online"},
            **fields}


PRE_AK = akuvox("pre-ak", "192.0.2.53")
PRE_AK.pop("api_profile")  # WisKey before the contract (rc.23): the maker, a host, no api_profile
STATIONS = [
    akuvox("nm-off", "192.0.2.50"),  # the contract row: host and connection fields, no media (camera off, station offline, no route)
    akuvox("nm-bad", "192.0.2.51", media={"rtsp": {"scheme": "rtsp", "port": 554, "path": "/live/ch00_0?u=x"}}),  # a route Arx refuses
    akuvox("nm-live", "192.0.2.52", media=copy.deepcopy(ROUTE)),
    PRE_AK,
    plain("pre-caps", host="192.0.2.54"),  # neither field; the capabilities say Akuvox
    plain("hk-contract", host="192.0.2.55", provider="hikvision", api_profile="isapi", scheme="https", port=443),
]
NOMEDIA_OVERVIEW = {**OVERVIEW, "stations": STATIONS}


@pytest.fixture()
def nm(feed, monkeypatch):  # noqa: F811
    yield from media_env(feed, monkeypatch, NOMEDIA_OVERVIEW)


def sent_for(m: Any, sid: str) -> list[dict[str, str]]:
    return [f for f in m.go.frames() if f.get("name") == f"smplwise_wiskey_{sid}" or f.get("src") == f"smplwise_wiskey_{sid}"]


def grab(m: Any, sid: str) -> dict[str, str]:
    r = m.c.get(SNAP.format(sid))
    assert r.status_code == 200 and r.content == JPEG, r.text
    return sent_for(m, sid)[-1]


def media_of(m: Any, monkeypatch: Any, routes: dict[str, dict[str, tuple[str, int, str]]]) -> None:
    """The media routes WisKey publishes from now on (`routes` may be changed by the test afterwards)."""
    real = intercom_sync.SYNC.station_media
    monkeypatch.setattr(intercom_sync.SYNC, "station_media", lambda settings, sid: dict(routes[sid]) if sid in routes else real(settings, sid))


def removed(m: Any) -> list[tuple[str, str]]:
    return [(r["resource_id"], r["reason"]) for r in audit_rows(m, REMOVED)]


# ---------------------------------------------------------------- the contract row without media: no source, "no video now"

@pytest.mark.parametrize("sid", ["nm-off", "nm-bad"])
def test_a_contract_row_with_a_host_and_no_media_route_builds_no_source(nm, sid):
    assert intercom_sync.SYNC.station_host(nm.s, sid), "WisKey did send the host (the station's connection)"
    assert scs.no_media_now(nm.s, sid) and scs.own_host(nm.s, sid) is None
    r = nm.c.get(SNAP.format(sid))
    assert (r.status_code, r.json()["code"]) == (503, NO_MEDIA_CODE), r.text
    assert r.json()["retryable"] is True, "WisKey may publish the route again (the camera back on, the station back online)"
    with nm.db.connection(mode="read") as conn:
        assert scs.route(conn, nm.s, station(nm, sid)) == scs.NO_MEDIA_ROUTE
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, nm.s, station(nm, sid))
        assert e.value.code == "no_media_route"
        with pytest.raises(ApiError) as err:
            im._local.video_stream(conn, nm.s, station(nm, sid), "main")
        assert (err.value.status, err.value.code) == (503, NO_MEDIA_CODE)
    assert access(nm)[sid] == "unavailable", "the entry center's own words: no picture from the camera right now"
    assert sent_for(nm, sid) == [] and f"smplwise_wiskey_{sid}" not in nm.go.streams, "nothing handed to go2rtc"
    assert not any("192.0.2.5" in f.get("src", "") and sid in f.get("name", "") for f in nm.go.frames())
    assert nm.bridge.payloads == []


def test_the_password_test_skips_a_station_without_a_media_route(feed, monkeypatch):  # noqa: F811
    from smplwise.routers import app_secrets

    for m in media_env(feed, monkeypatch, {**OVERVIEW, "stations": [akuvox("nm-off", "192.0.2.50")]}):
        with m.db.connection() as conn:
            assert app_secrets._probe_wiskey(conn, m.s, "Cand-Pw-2700") == "no_station"
        assert m.go.frames() == [], "the candidate password never went to a guessed source"


def test_the_new_code_has_its_english_text():
    with pytest.raises(ApiError) as e:
        raise scs.no_media_route()
    assert e.value.code == NO_MEDIA_CODE and e.value.status == 503 and e.value.retryable
    assert error_text.english(e.value.user_message)


# ---------------------------------------------------------------- what stays as it was

def test_a_row_from_before_the_contract_keeps_the_akuvox_default(nm, monkeypatch):
    from smplwise.services import akuvox_readonly

    assert not scs.no_media_now(nm.s, "pre-ak")
    assert grab(nm, "pre-ak")["src"] == f"rtsp://{CRED}@192.0.2.53:554/live/ch00_0"
    monkeypatch.setattr(akuvox_readonly, "provider_of", lambda sid: "akuvox" if sid == "pre-caps" else None)
    assert grab(nm, "pre-caps")["src"] == f"rtsp://{CRED}@192.0.2.54:554/live/ch00_0"
    acc = access(nm)
    assert acc["pre-ak"] == "ready" and acc["pre-caps"] == "ready"


def test_a_contract_row_with_a_published_route_is_unchanged(nm):
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    assert access(nm)["nm-live"] == "ready"


def test_hikvision_is_unchanged_even_with_the_contract_fields(nm):
    assert not scs.no_media_now(nm.s, "hk-contract")
    assert grab(nm, "hk-contract")["src"] == f"rtsp://{CRED}@192.0.2.55:554/Streaming/Channels/101"
    assert access(nm)["hk-contract"] == "ready"


# ---------------------------------------------------------------- the station's Home Assistant camera stays the fallback

def test_the_home_assistant_camera_stays_the_fallback_of_a_contract_row_without_media(nm):
    pair_bridge(nm)
    nm.c.get("/api/v1/me")
    nm.bridge.sources["camera.nm_off_snapshot"] = HA_URL
    assert access(nm)["nm-off"] == "ready"
    assert grab(nm, "nm-off")["src"] == HA_URL
    assert [p["entity_id"] for p in nm.bridge.payloads] == ["camera.nm_off_snapshot"]
    with nm.db.connection(mode="read") as conn:
        assert scs.route(conn, nm.s, station(nm, "nm-off")) == scs.HA
        assert im._local.video_stream(conn, nm.s, station(nm, "nm-off"), "main") == "smplwise_wiskey_nm-off"
    assert nm.go.streams["smplwise_wiskey_nm-off"] == HA_URL
    assert scs.reconcile(nm.db, nm.s, force=True)["deleted"] == 0 and removed(nm) == [], "the fallback is kept while there is no route"
    assert all("192.0.2.50" not in f.get("src", "") for f in nm.go.frames()), "never a source guessed from the host"


def test_an_old_bridge_is_still_named_for_a_contract_row_without_media(nm):
    pair_bridge(nm, "0.3.0")
    assert access(nm)["nm-off"] == "bridge_too_old"
    r = nm.c.get(SNAP.format("nm-off"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_bridge_too_old")


# ---------------------------------------------------------------- the cleanup when the route goes or comes back

def test_a_withdrawn_route_removes_the_station_stream(nm, monkeypatch):
    no_still_cache(monkeypatch)
    name = "smplwise_wiskey_nm-live"
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    assert name in nm.go.streams
    routes: dict[str, dict[str, tuple[str, int, str]]] = {"nm-live": {}}  # WisKey withdraws the route (the camera turned off)
    media_of(nm, monkeypatch, routes)
    assert scs.reconcile(nm.db, nm.s, force=True)["deleted"] == 1
    assert name not in nm.go.streams and removed(nm) == [(name, "no_media_route")], "Arx's credentials do not stay in go2rtc"
    assert nm.go.streams["door-1"], "the other project's stream untouched"
    r = nm.c.get(SNAP.format("nm-live"))
    assert (r.status_code, r.json()["code"]) == (503, NO_MEDIA_CODE)
    assert scs.reconcile(nm.db, nm.s, force=True)["deleted"] == 0 and len(removed(nm)) == 1, "once"
    routes["nm-live"] = {"rtsp": ("rtsp", 10554, "/live/ch00_0")}  # the route is back
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    assert scs.reconcile(nm.db, nm.s, force=True)["deleted"] == 0 and name in nm.go.streams


def test_a_route_that_returns_takes_the_name_back_from_the_home_assistant_fallback(nm, monkeypatch):
    no_still_cache(monkeypatch)
    pair_bridge(nm)
    nm.c.get("/api/v1/me")
    nm.bridge.sources["camera.nm_off_snapshot"] = HA_URL
    assert grab(nm, "nm-off")["src"] == HA_URL
    media_of(nm, monkeypatch, {"nm-off": {"rtsp": ("rtsp", 10554, "/live/ch00_0")}})
    assert scs.reconcile(nm.db, nm.s, force=True)["deleted"] == 1
    assert removed(nm) == [("smplwise_wiskey_nm-off", "host_reported")]
    assert grab(nm, "nm-off")["src"] == f"rtsp://{CRED}@192.0.2.50:10554/live/ch00_0"
