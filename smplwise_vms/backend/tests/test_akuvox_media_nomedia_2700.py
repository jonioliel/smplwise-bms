"""AKUVOX-MEDIA-NOMEDIA-2700: an Akuvox row of WisKey's media contract without a published RTSP route means "no video now".

WisKey's answer of 17.12 (its rc.26 review, "answers to the media questions", answer 1 - read only, nothing of WisKey's is copied here):
on an Akuvox row of the current contract - recognised by `provider` and `api_profile` - a `host` with the connection fields and no
`media` means WisKey publishes no media route for the station now (its camera is off, the station is offline, or the profile offers no
supported route). The host belongs to the station's connection: no RTSP source may be inferred from it. The old default may still apply
to rows from WisKey versions before the contract.

So (services/station_camera_source.py `own_host` / `no_media_now` / `sources_with`):
- a contract Akuvox row with a host and no published RTSP route Arx accepts builds no station source at all - no media, only routes Arx
  refuses, a still route only (`media.snapshot` is never fetched over http(s)), or a refused RTSP route beside a valid still: nothing
  handed to go2rtc, no password test against it; the still answers 503 `intercom_camera_no_media_route`, live video the same code (and
  `no_media_route` from the descriptor), and the entry center's `camera_access` is `unavailable` ("no picture from the camera right now");
- a contract row is `provider` akuvox (strip, lower) with an `api_profile` of any value but None;
- the rule is enforced again where the source is built, on the same copy of WisKey's reply it is built from (review finding 1: a copy
  stored between the decision and the build never yields a guessed source);
- the station's Home Assistant camera stays its fallback (a separate source the owner chose, not an inference from WisKey's host);
- a row from before the contract (no `provider`, or no `api_profile`: WisKey rc.23 at the site) keeps the Akuvox default `/live/ch00_0`;
- Hikvision is unchanged, even on a row that carries both fields (the contract speaks of Akuvox rows only);
- when WisKey withdraws the route of a station whose own source go2rtc holds, the station cleanup removes that stream (reason
  `no_media_route`); a Home Assistant fallback stream is kept, and handed back to the station's own source once a route returns.
Every change of WisKey's reply here goes through the real feed path (`republish` -> intercom_sync._store), not a replaced function.

The fakes are those of tests/test_akuvox_media_2700.py. Every address, user and password is made up (RFC 5737 / example names)."""
from __future__ import annotations

import copy
from typing import Any

import pytest
from conftest import as_user, bind
from test_akuvox_media_2700 import (DROP, HA_URL, JPEG, access, audit_rows, edit_raw, media_env, no_still_cache, pair_bridge, republish,
                                    station)
from test_akuvox_media_contract_2700 import CRED, akuvox
from test_intercom import OVERVIEW, STATION, feed, normal  # noqa: F401 - the WisKey feed fixture

from smplwise import error_text
from smplwise.errors import ApiError
from smplwise.services import intercom_media as im
from smplwise.services import intercom_sync
from smplwise.services import station_camera_source as scs
from smplwise.services import wiskey_camera
from smplwise.services import wiskey_live_validation as lv

SNAP = "/api/v1/intercom/stations/{}/camera-snapshot.jpg"
REMOVED = "intercom.station_camera.stream_removed"
NO_MEDIA_CODE = "intercom_camera_no_media_route"
ROUTE = {"rtsp": {"scheme": "rtsp", "port": 10554, "path": "/live/ch00_0"}}
STILL = {"scheme": "https", "port": 443, "path": "/picture.jpg"}


def plain(sid: str, **fields: Any) -> dict[str, Any]:
    """A station row in the old shape (test_intercom.STATION) with its own camera entity."""
    slug = sid.replace("-", "_")
    return {**copy.deepcopy(STATION), "id": sid, "name": sid, "entities": {"camera": f"camera.{slug}", "online": f"binary_sensor.{slug}_online"},
            **fields}


def pre_contract(row: dict[str, Any]) -> dict[str, Any]:
    row.pop("api_profile")  # WisKey before the contract (rc.23): the maker and a host, no api_profile
    return row


STATIONS = [
    akuvox("nm-off", "192.0.2.50"),  # the contract row: host and connection fields, no media (camera off, station offline, no route)
    akuvox("nm-bad", "192.0.2.51", media={"rtsp": {"scheme": "rtsp", "port": 554, "path": "/live/ch00_0?u=x"}}),  # a route Arx refuses
    akuvox("nm-live", "192.0.2.52", media=copy.deepcopy(ROUTE)),
    pre_contract(akuvox("pre-ak", "192.0.2.53")),
    plain("pre-caps", host="192.0.2.54"),  # neither field; the capabilities say Akuvox
    plain("hk-contract", host="192.0.2.55", provider="hikvision", api_profile="isapi", scheme="https", port=443),
    # review finding 2: a still route only, and a refused RTSP route beside a valid still - no published RTSP route either way
    akuvox("nm-snap", "192.0.2.56", media={"snapshot": dict(STILL)}, model="R29S"),
    akuvox("nm-snapbad", "192.0.2.57", media={"rtsp": {"scheme": "rtsp", "port": 554, "path": "/live/../x"}, "snapshot": dict(STILL)}),
    pre_contract(akuvox("pre-snap", "192.0.2.58", media={"snapshot": dict(STILL)})),  # not a contract row: the reviewed still path
    # review finding 3: the maker normalised, any api_profile but None marks a contract row
    akuvox("nm-int", "192.0.2.61", provider=" AKUVOX ", api_profile=1),
    akuvox("nm-obj", "192.0.2.62", api_profile={}),
    akuvox("nm-empty", "192.0.2.63", provider="Akuvox", api_profile=""),
    akuvox("nm-null", "192.0.2.64", api_profile=None),  # None: a row from before the contract
]
NOMEDIA_OVERVIEW = {**OVERVIEW, "stations": STATIONS}
NO_ROUTE = ("nm-off", "nm-bad", "nm-snap", "nm-snapbad", "nm-int", "nm-obj", "nm-empty")


@pytest.fixture()
def nm(feed, monkeypatch):  # noqa: F811
    yield from media_env(feed, monkeypatch, NOMEDIA_OVERVIEW)


def sent_for(m: Any, sid: str) -> list[dict[str, str]]:
    return [f for f in m.go.frames() if f.get("name") == f"smplwise_wiskey_{sid}" or f.get("src") == f"smplwise_wiskey_{sid}"]


def grab(m: Any, sid: str) -> dict[str, str]:
    r = m.c.get(SNAP.format(sid))
    assert r.status_code == 200 and r.content == JPEG, r.text
    return sent_for(m, sid)[-1]


def removed(m: Any) -> list[tuple[str, str]]:
    return [(r["resource_id"], r["reason"]) for r in audit_rows(m, REMOVED)]


def reconcile(m: Any) -> dict[str, int]:
    return scs.reconcile(m.db, m.s, force=True)


# ---------------------------------------------------------------- the contract row without an RTSP route: no source, "no video now"

@pytest.mark.parametrize("sid", NO_ROUTE)
def test_a_contract_row_without_a_published_rtsp_route_builds_no_source(nm, sid):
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
        with pytest.raises(ApiError) as built:  # the builder refuses on its own too
            scs.sources_with(nm.s, sid, "door", "p@ss word")
        assert built.value.code == NO_MEDIA_CODE
        assert lv.ArxProbes(nm.s).media_arx(conn, station(nm, sid)).reason == "no_media_route"
    assert access(nm)[sid] == "unavailable", "the entry center's own words: no picture from the camera right now"
    assert sent_for(nm, sid) == [] and f"smplwise_wiskey_{sid}" not in nm.go.streams, "nothing handed to go2rtc"
    assert not any(f.get("src", "").startswith(("http://", "https://")) for f in nm.go.frames()), "a still route is never fetched"
    assert nm.bridge.payloads == []


def test_the_live_check_explains_the_reason_in_words():
    text = lv.reason_text("no_media_route")
    assert text and text != "no_media_route" and "WisKey" in text


def test_the_password_test_skips_a_station_without_a_route_and_tests_the_next_one(feed, monkeypatch):  # noqa: F811
    from smplwise.routers import app_secrets

    stations = [akuvox("nm-off", "192.0.2.50"), akuvox("nm-snap", "192.0.2.56", media={"snapshot": dict(STILL)}),
                akuvox("nm-live", "192.0.2.52", media=copy.deepcopy(ROUTE))]
    for m in media_env(feed, monkeypatch, {**OVERVIEW, "stations": stations}):
        with m.db.connection() as conn:
            assert app_secrets._probe_wiskey(conn, m.s, "Cand-Pw-2700") == "ok"
        [probe] = m.go.frames()
        assert probe["src"] == "rtsp://door:Cand-Pw-2700@192.0.2.52:10554/live/ch00_0", "the station with a published route only"
        assert probe["name"].startswith("smplwise_wiskey_probe_")


def test_the_password_test_finds_no_station_when_none_has_a_route(feed, monkeypatch):  # noqa: F811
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


# ---------------------------------------------------------------- review finding 1: decided and built on the same copy

@pytest.mark.parametrize("path", ["still", "video"])
def test_a_copy_stored_between_the_decision_and_the_build_never_yields_a_guessed_source(nm, monkeypatch, path):
    """The route is published when the request decides (own_host) and withdrawn by WisKey's next copy - stored through the real feed
    path - while the request reads Arx's credentials, before the source is built: the builder sees that copy and refuses."""
    no_still_cache(monkeypatch)
    real = wiskey_camera.credentials
    calls: list[str] = []

    def credentials(conn: Any, settings: Any, station_id: str) -> tuple[str, str]:
        if station_id == "nm-live" and not calls:
            calls.append(station_id)
            republish(nm, edit_raw("nm-live", media=DROP))  # the camera turned off: WisKey's next copy has no media
        return real(conn, settings, station_id)

    monkeypatch.setattr(wiskey_camera, "credentials", credentials)
    if path == "still":
        r = nm.c.get(SNAP.format("nm-live"))
        assert (r.status_code, r.json()["code"]) == (503, NO_MEDIA_CODE), r.text
    else:
        with nm.db.connection(mode="read") as conn:
            with pytest.raises(ApiError) as e:
                im._local.video_stream(conn, nm.s, station(nm, "nm-live"), "main")
        assert e.value.code == NO_MEDIA_CODE
    assert calls == ["nm-live"], "the copy changed inside the window"
    assert sent_for(nm, "nm-live") == [] and "smplwise_wiskey_nm-live" not in nm.go.streams
    assert not any("192.0.2.52" in f.get("src", "") for f in nm.go.frames()), "no source of the station at all"


# ---------------------------------------------------------------- what stays as it was

def test_a_row_from_before_the_contract_keeps_the_akuvox_default(nm, monkeypatch):
    from smplwise.services import akuvox_readonly

    for sid in ("pre-ak", "nm-null"):
        assert not scs.no_media_now(nm.s, sid), sid
    assert grab(nm, "pre-ak")["src"] == f"rtsp://{CRED}@192.0.2.53:554/live/ch00_0"
    assert grab(nm, "nm-null")["src"] == f"rtsp://{CRED}@192.0.2.64:554/live/ch00_0", "api_profile None: before the contract"
    monkeypatch.setattr(akuvox_readonly, "provider_of", lambda sid: "akuvox" if sid == "pre-caps" else None)
    assert grab(nm, "pre-caps")["src"] == f"rtsp://{CRED}@192.0.2.54:554/live/ch00_0"
    acc = access(nm)
    assert acc["pre-ak"] == acc["pre-caps"] == acc["nm-null"] == "ready"


def test_a_still_route_on_a_row_from_before_the_contract_keeps_the_reviewed_path(nm):
    assert grab(nm, "pre-snap")["src"] == f"rtsp://{CRED}@192.0.2.58:554/live/ch00_0", "the still from the RTSP stream, never over https"
    with nm.db.connection(mode="read") as conn:
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, nm.s, station(nm, "pre-snap"))
    assert e.value.code == "no_video"


def test_a_contract_row_with_a_published_route_is_unchanged(nm):
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    assert access(nm)["nm-live"] == "ready"


def test_hikvision_is_unchanged_even_with_the_contract_fields(nm):
    assert not scs.no_media_now(nm.s, "hk-contract")
    assert grab(nm, "hk-contract")["src"] == f"rtsp://{CRED}@192.0.2.55:554/Streaming/Channels/101"
    assert access(nm)["hk-contract"] == "ready"


# ---------------------------------------------------------------- the station's Home Assistant camera stays the fallback

@pytest.mark.parametrize("sid", ["nm-off", "nm-snap"])
def test_the_home_assistant_camera_stays_the_fallback_of_a_contract_row_without_a_route(nm, sid):
    entity = f"camera.{sid.replace('-', '_')}_snapshot"
    pair_bridge(nm)
    nm.c.get("/api/v1/me")
    nm.bridge.sources[entity] = HA_URL
    assert access(nm)[sid] == "ready"
    assert grab(nm, sid)["src"] == HA_URL
    assert [p["entity_id"] for p in nm.bridge.payloads] == [entity]
    with nm.db.connection(mode="read") as conn:
        assert scs.route(conn, nm.s, station(nm, sid)) == scs.HA
        assert im._local.video_stream(conn, nm.s, station(nm, sid), "main") == f"smplwise_wiskey_{sid}"
    assert nm.go.streams[f"smplwise_wiskey_{sid}"] == HA_URL
    assert reconcile(nm)["deleted"] == 0 and removed(nm) == [], "the fallback is kept while there is no route"
    assert all("192.0.2.5" not in f.get("src", "") for f in nm.go.frames()), "never a source guessed from the host"


def test_an_old_bridge_is_still_named_for_a_contract_row_without_media(nm):
    pair_bridge(nm, "0.3.0")
    assert access(nm)["nm-off"] == "bridge_too_old"
    r = nm.c.get(SNAP.format("nm-off"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_bridge_too_old")


# ---------------------------------------------------------------- the cleanup when the route goes or comes back (real copies)

def test_a_withdrawn_route_removes_the_station_stream(nm, monkeypatch):
    no_still_cache(monkeypatch)
    name = "smplwise_wiskey_nm-live"
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    republish(nm, edit_raw("nm-live", media=DROP))  # WisKey withdraws the route (the camera turned off)
    assert reconcile(nm)["deleted"] == 1
    assert name not in nm.go.streams and removed(nm) == [(name, "no_media_route")], "Arx's credentials do not stay in go2rtc"
    assert nm.go.streams["door-1"], "the other project's stream untouched"
    r = nm.c.get(SNAP.format("nm-live"))
    assert (r.status_code, r.json()["code"]) == (503, NO_MEDIA_CODE)
    assert reconcile(nm)["deleted"] == 0 and len(removed(nm)) == 1, "once"
    republish(nm, edit_raw("nm-live", media=copy.deepcopy(ROUTE)))  # the route is back
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    assert reconcile(nm)["deleted"] == 0 and name in nm.go.streams


def test_a_withdrawn_route_with_a_camera_nobody_may_read_yet_still_removes_the_stream(nm, monkeypatch):
    no_still_cache(monkeypatch)
    pair_bridge(nm)
    bind(nm.c, nm.s, "vera", "viewer", "installation", "*")
    name = "smplwise_wiskey_nm-live"
    grab(nm, "nm-live")
    republish(nm, edit_raw("nm-live", media=DROP))
    assert access(nm, "vera")["nm-live"] == "needs_admin", "the Home Assistant camera is there, but nobody who may read it opened it"
    r = nm.c.get(SNAP.format("nm-live"), headers=as_user("vera"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_needs_admin")
    assert reconcile(nm)["deleted"] == 1 and name not in nm.go.streams and removed(nm) == [(name, "no_media_route")]
    assert nm.bridge.payloads == []


def test_the_full_cycle_route_fallback_route(nm, monkeypatch):
    """A route; WisKey withdraws it and the station's Home Assistant camera takes the same stream name (Arx's source replaced, nothing
    guessed); the route returns and takes the name back."""
    no_still_cache(monkeypatch)
    pair_bridge(nm)
    nm.c.get("/api/v1/me")
    nm.bridge.sources["camera.nm_live_snapshot"] = HA_URL
    name = "smplwise_wiskey_nm-live"
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    republish(nm, edit_raw("nm-live", media=DROP))
    assert grab(nm, "nm-live")["src"] == HA_URL and nm.go.streams[name] == HA_URL, "the station's own source replaced under its name"
    assert reconcile(nm)["deleted"] == 0, "the fallback is wanted"
    republish(nm, edit_raw("nm-live", media=copy.deepcopy(ROUTE)))
    assert reconcile(nm)["deleted"] == 1 and removed(nm) == [(name, "host_reported")]
    assert grab(nm, "nm-live")["src"] == f"rtsp://{CRED}@192.0.2.52:10554/live/ch00_0"
    assert [p["entity_id"] for p in nm.bridge.payloads] == ["camera.nm_live_snapshot"]


def test_the_site_upgrade_from_rc23_to_a_contract_row_without_a_route(nm, monkeypatch):
    """The site's case: a row from before the contract holds `/live/ch00_0` in go2rtc; WisKey is upgraded and its next copy is a
    contract row without media - the guessed stream goes, nothing is guessed again; with a route, the route is used."""
    no_still_cache(monkeypatch)
    name = "smplwise_wiskey_pre-ak"
    assert grab(nm, "pre-ak")["src"] == f"rtsp://{CRED}@192.0.2.53:554/live/ch00_0"
    republish(nm, edit_raw("pre-ak", api_profile="legacy", scheme="https", port=443))  # the upgrade: the contract fields, no media
    assert scs.no_media_now(nm.s, "pre-ak") and access(nm)["pre-ak"] == "unavailable"
    assert reconcile(nm)["deleted"] == 1 and name not in nm.go.streams and removed(nm) == [(name, "no_media_route")]
    assert nm.c.get(SNAP.format("pre-ak")).json()["code"] == NO_MEDIA_CODE
    republish(nm, edit_raw("pre-ak", media=copy.deepcopy(ROUTE)))
    assert grab(nm, "pre-ak")["src"] == f"rtsp://{CRED}@192.0.2.53:10554/live/ch00_0"


def test_a_route_that_returns_takes_the_name_back_from_the_home_assistant_fallback(nm, monkeypatch):
    no_still_cache(monkeypatch)
    pair_bridge(nm)
    nm.c.get("/api/v1/me")
    nm.bridge.sources["camera.nm_off_snapshot"] = HA_URL
    assert grab(nm, "nm-off")["src"] == HA_URL
    republish(nm, edit_raw("nm-off", media=copy.deepcopy(ROUTE)))
    assert reconcile(nm)["deleted"] == 1
    assert removed(nm) == [("smplwise_wiskey_nm-off", "host_reported")]
    assert grab(nm, "nm-off")["src"] == f"rtsp://{CRED}@192.0.2.50:10554/live/ch00_0"
