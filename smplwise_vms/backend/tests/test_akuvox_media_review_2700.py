"""AKUVOX-MEDIA-2700, round 2: the findings of the security review of 16.12, each with its test (services/station_camera_source.py).

F1 - a station host and a published media route come from WisKey's row: untrusted. Before go2rtc is given a station source, the camera-
     source policy (services/source_policy.py: rtsp(s) only, no loopback / localhost / link-local / IPv6 zone id, never go2rtc's own
     host - on any port) and the foreign-stream rule (go2rtc.names_foreign_stream) apply, as on the Home Assistant path. A published
     still route is http(s), a class the policy refuses: it is never used (Arx's password never travels in an http URL); the still comes
     from the station's RTSP stream.
F2 - a station stream go2rtc holds is removed once nothing wants it: the station left WisKey, its camera changed or went, its host appeared
     or went, the live-video opt-in it was read under was turned off, or the person it was read as lost `sources.configure`.
F3 - a read records the viewer who caused it; the camera must be in Arx's catalogue and not an NVR channel (enable()'s checks); an Arx-only
     identity never reads.
F4 - a Hikvision station WITH a host is unchanged, live video included (without a host it now shows its camera through the bridge: on purpose).
F5 - a failing station backs off (30 s, doubling, at most 10 min), writes one audit row per failure streak, and has a read budget of its
     own (the standalone cameras' re-read budget is never used).
F6 - the secret sweep covers live video, the thumbnail and the opt-in path.

Round 3 (the second review, 17.12):
N1 - a refusal of the reading identity by the bridge is not a failure of the station: the right administrator reads at once, identity
     refusals never double, a streak belongs to the identity that built it, and while the opt-in's identity is refused a viewer who may
     read sources reads as themself.
N6 - the foreign-stream rule compares the exact stream name (`ev-pre` may not name `smplwise_wiskey_ev-pre0`).
N2 - a station id that is not a plain stream name (a dot, a leased `.w10.` name, the probe namespace) gets a 422 code, never a 500, and
     never breaks the cleanup.
The cleanup's limits: it never deletes a leased, sub-profile, probe, camera or foreign stream, and a cleanup that starts during a read
never drops what the read registers. (N4, the Frigate answer: tests/test_frigate_restream.py.)

The fakes are those of tests/test_akuvox_media_2700.py. Every address, user and password is made up (RFC 5737 / example names)."""
from __future__ import annotations

import copy
import json
import logging
from typing import Any, Callable

import pytest
from conftest import as_user, bind
from test_akuvox_media_2700 import (FOREIGN, HA_PASSWORD, HA_USER, JPEG, MEDIA_OVERVIEW, access, assert_no_secret, audit_rows, media_env,
                                    no_still_cache, opt_in, pair_bridge, station)
from test_akuvox_media_contract_2700 import CRED, akuvox
from test_intercom import OVERVIEW, feed, normal  # noqa: F401 - the WisKey feed fixture

from smplwise.db import new_id, now_iso, permission_revision, set_setting
from smplwise.errors import ApiError
from smplwise.rbac import Principal
from smplwise.services import camera_cards
from smplwise.services import go2rtc as g2
from smplwise.services import ha_camera_streams as hls
from smplwise.services import intercom_media as im
from smplwise.services import intercom_sync
from smplwise.services import station_camera_source as scs
from smplwise.services import wiskey_media_contract as w10

SNAP = "/api/v1/intercom/stations/{}/camera-snapshot.jpg"
THUMB = "/api/v1/access-control/stations/{}/thumbnail.jpg"
ENTITY = "camera.ak_lobby_snapshot"
LOBBY = "smplwise_wiskey_ak-lobby"
REMOVED = "intercom.station_camera.stream_removed"
HOSTILE = {"rtsp": {"scheme": "rtsp", "port": 8554, "path": "/door-1"}}  # go2rtc's RTSP restream of the other project's stream
REFUSED_HOSTS = {"ev-loop": "127.0.0.1", "ev-localhost": "localhost", "ev-go2rtc": "go2rtc.test", "ev-v6loop": "::1", "ev-linklocal": "169.254.10.1"}
REVIEW_STATIONS = [akuvox(sid, host, media=HOSTILE) for sid, host in REFUSED_HOSTS.items()] + [
    akuvox("ev-go2rtc-port", "go2rtc.test", media={"rtsp": {"scheme": "rtsp", "port": 10554, "path": "/live/ch00_0"}}),  # go2rtc's host, any port
    # a published route, so the zone id is judged on the host path (a contract row without one never builds a source: NOMEDIA-2700)
    akuvox("ev-zone", "fe80::1%eth0", media={"rtsp": {"scheme": "rtsp", "port": 554, "path": "/live/ch00_0"}}),
    akuvox("ev-alias", "192.0.2.40", media=HOSTILE),  # an address the policy allows (an alias of go2rtc it cannot know) naming another stream
    akuvox("ev-snap", "192.0.2.41", media={"snapshot": {"scheme": "http", "port": 8080, "path": "/picture.jpg"}}),
    akuvox("ev-snap-tls", "192.0.2.42", media={"snapshot": {"scheme": "https", "port": 443, "path": "/picture.jpg"}}),
    akuvox("ev-ok", "192.0.2.43", media={"rtsp": {"scheme": "rtsp", "port": 10554, "path": "/live/ch00_0"}}),
]
REVIEW_OVERVIEW = {**OVERVIEW, "stations": [*MEDIA_OVERVIEW["stations"], *REVIEW_STATIONS]}


@pytest.fixture()
def review(feed, monkeypatch):  # noqa: F811
    yield from media_env(feed, monkeypatch, REVIEW_OVERVIEW)


@pytest.fixture()
def slow(feed, monkeypatch):  # noqa: F811
    """The real read interval (30 s) and a fake monotonic clock the test moves."""
    clock = Clock()
    monkeypatch.setattr(scs, "_now", clock)
    for m in media_env(feed, monkeypatch, MEDIA_OVERVIEW, fast=False):
        m.clock = clock
        yield m


class Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def sent_for(m: Any, sid: str) -> list[dict[str, str]]:
    """Every frame request that named the station's stream or carried one of its sources."""
    return [f for f in m.go.frames() if f.get("name") == f"smplwise_wiskey_{sid}" or f.get("src") == f"smplwise_wiskey_{sid}"]


def serve(m: Any, monkeypatch: Any, change: Callable[[list[dict[str, Any]]], list[dict[str, Any]]]) -> None:
    """WisKey's next served copy, with `change` applied to its stations (the feed's own refresh, without its timing)."""
    state, overview = intercom_sync.SYNC.served(m.s)
    new = copy.deepcopy(overview)
    new["stations"] = change(copy.deepcopy(overview["stations"]))
    monkeypatch.setattr(intercom_sync.SYNC, "served", lambda settings: (state, new))


def edit(sid: str, **fields: Any) -> Callable[[list[dict[str, Any]]], list[dict[str, Any]]]:
    return lambda stations: [{**s, **fields} if s["id"] == sid else s for s in stations]


def hosts_of(m: Any, monkeypatch: Any, hosts: dict[str, str | None]) -> None:
    """The station hosts WisKey reports from now on (`hosts` may be changed by the test afterwards)."""
    real = intercom_sync.SYNC.station_host
    monkeypatch.setattr(intercom_sync.SYNC, "station_host", lambda settings, sid: hosts[sid] if sid in hosts else real(settings, sid))


def read_lobby(m: Any, headers: dict[str, str] | None = None) -> None:
    r = m.c.get(SNAP.format("ak-lobby"), headers=headers)
    assert r.status_code == 200 and r.content == JPEG, r.text
    assert LOBBY in m.go.streams


def reconcile(m: Any) -> dict[str, int]:
    return scs.reconcile(m.db, m.s, force=True)


def removed(m: Any) -> list[tuple[str, str]]:
    return [(r["resource_id"], r["reason"]) for r in audit_rows(m, REMOVED)]


def deletes(m: Any) -> list[str]:
    return [r.url.params.get("src", "") for r in m.go.requests if r.method == "DELETE"]


def db_text(m: Any) -> str:
    with m.db.connection(mode="read") as conn:
        dump = []
        for (name,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall():
            try:
                dump.extend(str(tuple(row)) for row in conn.execute(f'SELECT * FROM "{name}"').fetchall())
            except Exception:  # noqa: BLE001
                pass
    return "\n".join(dump)


# ---------------------------------------------------------------- F1: the source policy and the foreign-stream rule on the host path

@pytest.mark.parametrize("sid", [*REFUSED_HOSTS, "ev-go2rtc-port"])
def test_a_station_source_that_points_at_go2rtc_or_this_machine_is_refused(review, sid):
    r = review.c.get(SNAP.format(sid))
    assert (r.status_code, r.json()["code"]) == (422, "source_not_allowed"), r.text
    with review.db.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            im._local.video_stream(conn, review.s, station(review, sid), "main")
    assert (e.value.status, e.value.code) == (422, "source_not_allowed")
    assert sent_for(review, sid) == [], "nothing handed to go2rtc"
    assert f"smplwise_wiskey_{sid}" not in review.go.streams
    assert review.go.streams["door-1"] == FOREIGN["door-1"], "the other project's stream untouched"


def test_an_ipv6_zone_id_is_not_a_station_host(review):
    for bad in ("fe80::1%eth0", "[fe80::1%25eth0]", "fe80::1%a b", "fe80::1%x#y", "[fe80::1%eth0]"):
        assert g2.rtsp_host(bad) is None, bad
    assert g2.rtsp_host("2001:db8::5") == "[2001:db8::5]" and g2.rtsp_host("192.0.2.43") == "192.0.2.43"
    r = review.c.get(SNAP.format("ev-zone"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_host_unknown")
    assert sent_for(review, "ev-zone") == []


def test_a_station_route_that_names_another_go2rtc_stream_is_refused(review):
    r = review.c.get(SNAP.format("ev-alias"))
    assert (r.status_code, r.json()["code"]) == (422, "source_not_allowed"), r.text
    with review.db.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            im._local.video_stream(conn, review.s, station(review, "ev-alias"), "main")
    assert e.value.code == "source_not_allowed"
    assert sent_for(review, "ev-alias") == [] and review.go.streams["door-1"] == FOREIGN["door-1"]


@pytest.mark.parametrize("sid,host", [("ev-snap", "192.0.2.41"), ("ev-snap-tls", "192.0.2.42")])
def test_a_published_still_route_is_never_used_the_still_comes_from_the_rtsp_stream(review, sid, host):
    r = review.c.get(SNAP.format(sid))
    assert r.status_code == 200 and r.content == JPEG, r.text
    [grab] = sent_for(review, sid)
    assert grab == {"src": f"rtsp://{CRED}@{host}:554/live/ch00_0", "name": f"smplwise_wiskey_{sid}"}
    assert not any(f.get("src", "").startswith(("http://", "https://")) for f in review.go.frames()), "no password in an http(s) URL"
    with review.db.connection(mode="read") as conn:  # WisKey published no live video for the station: still none
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, review.s, station(review, sid))
    assert e.value.code == "no_video"


def test_a_station_source_the_policy_allows_is_used(review):
    assert review.c.get(SNAP.format("ev-ok")).status_code == 200
    assert sent_for(review, "ev-ok") == [{"src": f"rtsp://{CRED}@192.0.2.43:10554/live/ch00_0", "name": "smplwise_wiskey_ev-ok"}]


@pytest.fixture()
def hostile_only(feed, monkeypatch):  # noqa: F811
    yield from media_env(feed, monkeypatch, {**OVERVIEW, "stations": [akuvox("ev-loop", "127.0.0.1", media=HOSTILE)]})


def test_the_password_test_never_hands_go2rtc_a_refused_source(hostile_only):
    from smplwise.routers import app_secrets

    with hostile_only.db.connection() as conn:
        assert app_secrets._probe_wiskey(conn, hostile_only.s, "Cand-Pw-2700") == "station_failed"
    assert hostile_only.go.frames() == [], "the candidate password never went to go2rtc"


# ---------------------------------------------------------------- F2: a stream nobody wants any more is removed

def test_a_station_that_left_wiskey_has_its_stream_removed(review, monkeypatch):
    pair_bridge(review)
    read_lobby(review)
    assert review.c.get(SNAP.format("ak-gate")).status_code == 200  # a station source with a host, too
    serve(review, monkeypatch, lambda stations: [s for s in stations if s["id"] not in ("ak-lobby", "ak-gate")])
    reconcile(review)
    assert LOBBY not in review.go.streams and "smplwise_wiskey_ak-gate" not in review.go.streams
    assert sorted(removed(review)) == [("smplwise_wiskey_ak-gate", "station_gone"), (LOBBY, "station_gone")]
    assert all(name.startswith("smplwise_wiskey_") for name in deletes(review)), "never a stream outside smplwise_wiskey_"
    assert review.go.streams["door-1"] == FOREIGN["door-1"]
    assert LOBBY not in scs._RECS and "ak-lobby" not in scs._STATION_LOCKS, "this process's records go with it"
    reconcile(review)
    assert len(removed(review)) == 2, "once"


def test_a_station_whose_camera_changed_or_went_has_its_stream_removed(review, monkeypatch):
    pair_bridge(review)
    read_lobby(review)
    assert review.c.get(SNAP.format("hk-nohost")).status_code == 200
    serve(review, monkeypatch, edit("ak-lobby", camera_entity="camera.ak_lobby_other"))
    reconcile(review)
    assert LOBBY not in review.go.streams and removed(review) == [(LOBBY, "camera_changed")]
    serve(review, monkeypatch, edit("hk-nohost", camera_entity=None))
    reconcile(review)
    assert "smplwise_wiskey_hk-nohost" not in review.go.streams
    assert removed(review)[-1] == ("smplwise_wiskey_hk-nohost", "no_camera")


def test_a_host_that_appears_replaces_and_a_host_that_goes_removes_the_stream(review, monkeypatch):
    pair_bridge(review)
    no_still_cache(monkeypatch)
    read_lobby(review)  # the Home Assistant camera's source under the station's name
    hosts: dict[str, str | None] = {"ak-lobby": "192.0.2.21"}
    hosts_of(review, monkeypatch, hosts)
    reconcile(review)
    assert LOBBY not in review.go.streams and removed(review) == [(LOBBY, "host_reported")]
    assert review.c.get(SNAP.format("ak-lobby")).status_code == 200  # the station's own source takes the name
    assert review.go.streams[LOBBY] == f"rtsp://{CRED}@192.0.2.21:554/live/ch00_0"
    hosts["ak-lobby"] = None  # WisKey stops sending the host: Arx's credentials do not stay in go2rtc
    reconcile(review)
    assert LOBBY not in review.go.streams and removed(review)[-1] == (LOBBY, "not_held")


def test_turning_the_live_video_opt_in_off_stops_the_stream(review, monkeypatch):
    pair_bridge(review)
    no_still_cache(monkeypatch)
    bind(review.c, review.s, "vera", "viewer", "installation", "*")
    review.c.get("/api/v1/me")
    opt_in(review, ENTITY)
    read_lobby(review, as_user("vera"))
    assert [p["user_id"] for p in review.bridge.payloads] == ["dev-joni"]
    assert access(review, "vera")["ak-lobby"] == "ready"
    with review.db.connection() as conn:
        set_setting(conn, hls.KEY, json.dumps({"v": 1, "cameras": {}}))
    assert access(review, "vera")["ak-lobby"] == "needs_admin", "not held any more: the opt-in it was read under is gone"
    r = review.c.get(SNAP.format("ak-lobby"), headers=as_user("vera"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_needs_admin")
    with review.db.connection(mode="read") as conn:  # the live view as vera: not served by name either, and the stream goes
        with pytest.raises(ApiError) as e:
            scs.stream(conn, review.s, station(review, "ak-lobby"), scs.viewer_of(w10.Actor("dev-vera", "vera")))
    assert e.value.code == "intercom_camera_needs_admin"
    reconcile(review)
    assert LOBBY not in review.go.streams and removed(review) == [(LOBBY, "reader_revoked")]
    assert len(review.bridge.payloads) == 1, "nothing read as anybody else"


def test_an_administrator_who_lost_sources_configure_no_longer_keeps_the_stream(review, monkeypatch):
    pair_bridge(review)
    no_still_cache(monkeypatch)
    bind(review.c, review.s, "ada", "system_admin", "installation", "*")
    bind(review.c, review.s, "vera", "viewer", "installation", "*")
    opt_in(review, ENTITY, by="dev-ada")
    read_lobby(review, as_user("vera"))
    assert [p["user_id"] for p in review.bridge.payloads] == ["dev-ada"]
    with review.db.connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id = 'dev-ada'")
    assert access(review, "vera")["ak-lobby"] == "needs_admin"
    reconcile(review)
    assert LOBBY not in review.go.streams and removed(review) == [(LOBBY, "reader_revoked")]
    # the same for a still the administrator opened themself (no opt-in): it is held while they may configure sources
    with review.db.connection() as conn:
        set_setting(conn, hls.KEY, json.dumps({"v": 1, "cameras": {}}))
    bind(review.c, review.s, "ada", "system_admin", "installation", "*")
    read_lobby(review, as_user("ada"))
    assert access(review, "vera")["ak-lobby"] == "ready"
    with review.db.connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id = 'dev-ada'")
    assert access(review, "vera")["ak-lobby"] == "needs_admin"
    reconcile(review)
    assert LOBBY not in review.go.streams and removed(review)[-1] == (LOBBY, "reader_revoked")


def test_the_janitor_runs_the_station_reconcile():
    from smplwise.services import janitors

    [step] = [s for s in janitors.STEPS if s.target == "services.station_camera_source:reconcile"]
    assert step.needs == ("db", "settings") and step.failure


# ---------------------------------------------------------------- F3: who caused a read; enable()'s checks; Arx-only identities

def test_a_read_records_the_viewer_who_caused_it(review):
    pair_bridge(review)
    bind(review.c, review.s, "vera", "viewer", "installation", "*")
    review.c.get("/api/v1/me")
    opt_in(review, ENTITY)
    read_lobby(review, as_user("vera"))
    [row] = audit_rows(review, scs.AUDIT_ACTION)
    details = json.loads(row["details_json"])
    assert row["actor_user_id"] == "dev-vera", "the viewer who caused the read"
    assert details["read_as"] == "camera_opt_in" and details["read_by"] == "dev-joni", "and whose identity it was read as"
    assert_no_secret(json.dumps(row), "the audit")


@pytest.mark.parametrize("why", ["not_in_catalogue", "disabled", "nvr_channel"])
def test_a_camera_outside_the_catalogue_or_an_nvr_channel_is_never_read(review, monkeypatch, why):
    pair_bridge(review)
    review.c.get("/api/v1/me")
    opt_in(review, ENTITY)
    with review.db.connection() as conn:
        if why == "not_in_catalogue":
            conn.execute("DELETE FROM ha_entities WHERE entity_id = ?", (ENTITY,))
        elif why == "disabled":
            conn.execute("UPDATE ha_entities SET disabled = 1 WHERE entity_id = ?", (ENTITY,))
    if why == "nvr_channel":
        monkeypatch.setattr(camera_cards, "link_ha_cameras", lambda conn: {ENTITY: {"recorder_id": "r1", "channel": 1, "camera_id": "c1", "profile": "main"}})
    assert access(review)["ak-lobby"] == "no_host"
    r = review.c.get(SNAP.format("ak-lobby"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_host_unknown")
    with review.db.connection(mode="read") as conn:
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, review.s, station(review, "ak-lobby"))
    assert e.value.code == "no_host"
    assert review.bridge.payloads == [] and review.go.frames() == []


def test_an_arx_only_identity_never_reads_the_source(review):
    pair_bridge(review)
    with review.db.connection() as conn:  # an Arx-only administrator who may configure sources: still never the identity a source is read as
        conn.execute(
            "INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at)"
            " VALUES (?, 'user', 'l_ada', 'system_admin', 'installation', '*', 'allow', ?, 'test', ?)",
            (new_id(), permission_revision(conn), now_iso()),
        )
    local = Principal(user_id="l_ada", username="ada", display_name="ada", source="local", factor_ok=True)
    as_actor = scs.viewer_of(w10.Actor("l_ada", "ada"))  # a live view's actor: judged by the id form alone
    st = station(review, "ak-lobby")
    with review.db.connection(mode="read") as conn:
        for viewer in (local, as_actor):
            assert scs.reader(conn, review.s, ENTITY, viewer) is None
            assert scs.access(conn, review.s, st, viewer) == "needs_admin"
            for call in (scs.frame, scs.stream):
                with pytest.raises(ApiError) as e:
                    call(conn, review.s, st, viewer)
                assert e.value.code == "intercom_camera_needs_admin", call
    opt_in(review, ENTITY, by="l_ada")  # an opt-in an Arx-only administrator gave, outside the extended mode: not read either
    with review.db.connection(mode="read") as conn:
        assert scs.reader(conn, review.s, ENTITY, None) is None
        with pytest.raises(ApiError) as e:
            scs.frame(conn, review.s, st, None)
    assert e.value.code == "intercom_camera_needs_admin"
    assert review.bridge.payloads == []


# ---------------------------------------------------------------- F4: Hikvision with a host, live video included

def test_a_hikvision_station_with_a_host_is_unchanged_in_live_video_too(review):
    pair_bridge(review)
    exact = "rtsp://door:p%40ss%20word@192.0.2.10:554/Streaming/Channels/101"  # the source Arx built before this change
    with review.db.connection(mode="read") as conn:
        d = im._local.describe(conn, review.s, station(review, "hk-door"))
        assert d.default_profile == "main" and d.provider == "local"
        name = im._local.video_stream(conn, review.s, station(review, "hk-door"), "main")
    assert name == "smplwise_wiskey_hk-door"
    assert review.go.streams[name] == exact
    assert review.go.frames() == [{"src": exact, "name": name}]
    assert review.c.get(SNAP.format("hk-door")).status_code == 200  # the still shares the stream: by name
    assert review.go.frames()[-1] == {"src": name}
    assert review.bridge.payloads == [] and audit_rows(review, scs.AUDIT_ACTION) == []


# ---------------------------------------------------------------- F5: a failing station backs off; one audit row per streak; own budget

def test_a_failing_station_backs_off_and_writes_one_audit_row_per_streak(slow, monkeypatch):
    assert scs.REREAD_MIN_INTERVAL_S == 30.0 and scs.BACKOFF_MAX_S == 600.0, "the real interval: nothing zeroed"
    pair_bridge(slow)
    no_still_cache(monkeypatch)
    slow.bridge.refuse = "camera_offline"

    def still() -> Any:
        return slow.c.get(SNAP.format("ak-lobby"))

    assert still().json()["code"] == "bridge_error"
    reads = 1
    for delay in (30, 60, 120, 240, 480, 600, 600):
        r = still()
        assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_source_unavailable"), r.text
        assert r.json()["details"]["retry_after_s"] == delay
        slow.clock.t += delay - 1
        assert still().json()["details"]["retry_after_s"] == 1
        assert len(slow.bridge.payloads) == reads, "no read inside the delay"
        slow.clock.t += 1
        assert still().json()["code"] == "bridge_error"
        reads += 1
        assert len(slow.bridge.payloads) == reads
    rows = audit_rows(slow, scs.AUDIT_ACTION)
    assert [(r["decision"], r["reason"]) for r in rows] == [("denied", "bridge_error")], "one row for the whole streak"
    slow.bridge.refuse = None  # the camera answers again: one row, with the streak's length
    slow.clock.t += 600
    assert still().status_code == 200
    rows = audit_rows(slow, scs.AUDIT_ACTION)
    assert rows[-1]["decision"] == "allowed" and json.loads(rows[-1]["details_json"])["failures"] == reads
    slow.go.streams.pop(LOBBY)  # go2rtc restarted, and the camera fails again: a new streak starts at 30 s
    slow.bridge.refuse = "camera_offline"
    slow.clock.t += 30
    r = still()
    assert r.headers.get("x-snapshot-error") == "bridge_error", r.headers
    r = still()
    assert r.headers.get("x-snapshot-error") == "intercom_camera_source_unavailable"
    assert [(r["decision"], r["reason"]) for r in audit_rows(slow, scs.AUDIT_ACTION)] == [
        ("denied", "bridge_error"), ("allowed", None), ("denied", "bridge_error")]


def test_a_registered_stream_that_gives_no_frame_is_not_read_again_on_every_request(slow, monkeypatch):
    pair_bridge(slow)
    no_still_cache(monkeypatch)
    slow.go.frame_status = 500  # go2rtc takes the stream, the camera gives no frame
    assert slow.c.get(SNAP.format("ak-lobby")).status_code >= 500
    assert LOBBY in slow.go.streams and len(slow.bridge.payloads) == 1
    for _ in range(5):
        assert slow.c.get(SNAP.format("ak-lobby")).status_code >= 500
    assert len(slow.bridge.payloads) == 1, "inside the delay: by name only"
    slow.clock.t += 30
    slow.c.get(SNAP.format("ak-lobby"))
    assert len(slow.bridge.payloads) == 2
    slow.clock.t += 30
    slow.c.get(SNAP.format("ak-lobby"))
    assert len(slow.bridge.payloads) == 2, "the second delay is 60 s"
    slow.clock.t += 30
    slow.c.get(SNAP.format("ak-lobby"))
    assert len(slow.bridge.payloads) == 3
    assert len(audit_rows(slow, scs.AUDIT_ACTION)) == 1


def test_a_failing_station_never_uses_the_standalone_cameras_budget(slow, monkeypatch):
    pair_bridge(slow)
    no_still_cache(monkeypatch)
    slow.bridge.refuse = "camera_offline"
    for _ in range(12):
        slow.c.get(SNAP.format("ak-lobby"))
        slow.clock.t += 600
    assert len(slow.bridge.payloads) == 12
    with hls._LOCK:
        assert len(hls._REREADS) == 0, "the standalone cameras' re-read budget is untouched"
    slow.bridge.refuse = None
    assert slow.c.get(SNAP.format("hk-nohost")).status_code == 200, "another station reads at once"


def test_the_station_read_budget_is_its_own(slow, monkeypatch):
    pair_bridge(slow)
    no_still_cache(monkeypatch)
    monkeypatch.setattr(scs, "READ_BUDGET_PER_MIN", 1)
    assert slow.c.get(SNAP.format("ak-lobby")).status_code == 200
    r = slow.c.get(SNAP.format("hk-nohost"))
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_source_unavailable")
    assert r.json()["details"]["reason"] == "budget"
    with hls._LOCK:
        assert len(hls._REREADS) == 0
    assert hls._reread_budget(), "the cameras' own budget still has room"
    slow.clock.t += 61
    assert slow.c.get(SNAP.format("hk-nohost")).status_code == 200


# ---------------------------------------------------------------- F6: the secret sweep - live video, the thumbnail, the opt-in path

def test_no_source_leaves_through_live_video_the_thumbnail_or_the_opt_in_path(review, caplog, monkeypatch):
    caplog.set_level(logging.DEBUG)
    pair_bridge(review)
    no_still_cache(monkeypatch)
    bind(review.c, review.s, "vera", "viewer", "installation", "*")
    review.c.get("/api/v1/me")
    opt_in(review, ENTITY)
    bodies: list[str] = []
    # the opt-in path: a viewer's still, read as the administrator who enabled the camera
    r = review.c.get(SNAP.format("ak-lobby"), headers=as_user("vera"))
    assert r.status_code == 200
    bodies.append(json.dumps(dict(r.headers)))
    # live video: the drawer's answer and the stream the relay opens (its make_stream)
    r = review.c.get("/api/v1/access-control/stations/ak-lobby/media", headers=as_user("vera"))
    assert r.status_code == 200, r.text
    bodies.append(r.text)
    review.go.streams.pop(LOBBY)  # go2rtc restarted: the live view reads the source again
    with review.db.connection(mode="read") as conn:
        name = im._local.video_stream(conn, review.s, station(review, "ak-lobby"), "main", actor=w10.Actor("dev-vera", "vera"))
    assert name == LOBBY and len(review.bridge.payloads) == 2
    # the thumbnail
    r = review.c.get(THUMB.format("ak-lobby"), headers=as_user("vera"))
    assert r.status_code == 200 and r.content == JPEG, r.text
    bodies.append(json.dumps(dict(r.headers)))
    # a live-video read the policy refuses (the source points at this machine): a code, never the value
    review.bridge.sources[ENTITY] = f"rtsp://{HA_USER}:{HA_PASSWORD}@localhost/x"
    review.go.streams.pop(LOBBY)
    with review.db.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            im._local.video_stream(conn, review.s, station(review, "ak-lobby"), "main", actor=w10.Actor("dev-vera", "vera"))
    assert e.value.code == "source_not_allowed"
    bodies.append(f"{e.value} {e.value.user_message} {e.value.details}")
    r = review.c.get(THUMB.format("ak-lobby"), headers=as_user("vera"))
    bodies.append(r.text + json.dumps(dict(r.headers)))
    listing = review.c.get("/api/v1/media/streams")
    assert listing.status_code == 200
    bodies.append(listing.text)
    for body in bodies:
        assert_no_secret(body, "an answer")
    assert_no_secret(caplog.text, "the log")
    rows = audit_rows(review, scs.AUDIT_ACTION) + audit_rows(review, REMOVED)
    assert rows
    assert_no_secret(json.dumps(rows), "the audit")
    assert_no_secret(db_text(review), "the database")


# ================================================================ round 3: the light fixes of the second review (17.12)

R3_STATIONS = [
    # names another station's stream whose name merely starts with its own (`ev-pre` / `ev-pre0`): foreign all the same (N6)
    akuvox("ev-pre", "192.0.2.44", media={"rtsp": {"scheme": "rtsp", "port": 8554, "path": "/smplwise_wiskey_ev-pre0"}}),
    # station ids whose stream name would not be a plain station stream name (N2): a leased name, a dot, the probe namespace
    akuvox("ev-odd.w10.0123456789abcdef", "192.0.2.45", entities={"camera": "camera.ev_odd_snapshot", "online": "binary_sensor.ev_odd_online"}),
    akuvox("ev-dot.1", None, entities={"camera": "camera.ev_dot_1_snapshot", "online": "binary_sensor.ev_dot_1_online"}),
    akuvox("probe_ev", "192.0.2.46"),
]
R3_OVERVIEW = {**OVERVIEW, "stations": [*MEDIA_OVERVIEW["stations"], *R3_STATIONS]}
ODD_IDS = ["ev-odd.w10.0123456789abcdef", "ev-dot.1", "probe_ev"]
HA_URL_R3 = "rtsp://198.51.100.33:554/live"  # the dotted station's Home Assistant camera source (made up)


@pytest.fixture()
def r3(feed, monkeypatch):  # noqa: F811
    yield from media_env(feed, monkeypatch, R3_OVERVIEW)


# ---------------------------------------------------------------- N1: an identity the bridge refuses is not the station's failure

def test_an_identity_the_bridge_refuses_never_holds_back_the_right_administrator(slow, monkeypatch):
    pair_bridge(slow)
    no_still_cache(monkeypatch)
    bind(slow.c, slow.s, "ada", "system_admin", "installation", "*")  # an Arx administrator who is not a Home Assistant administrator
    slow.bridge.refuse_users["dev-ada"] = "admin_required"
    r = slow.c.get(SNAP.format("ak-lobby"), headers=as_user("ada"))
    assert (r.status_code, r.json()["code"]) == (403, "ha_admin_required"), r.text
    r = slow.c.get(SNAP.format("ak-lobby"))  # the right administrator, at once (the clock has not moved)
    assert r.status_code == 200 and r.content == JPEG, r.text
    assert [p["user_id"] for p in slow.bridge.payloads] == ["dev-ada", "dev-joni"]
    # identity refusals in a row never double: the refused identity waits the plain interval, and one audit row per run
    ada = scs.viewer_of(w10.Actor("dev-ada", "ada"))
    joni = scs.viewer_of(w10.Actor("dev-joni", "joni"))
    st = station(slow, "hk-nohost")
    with slow.db.connection(mode="read") as conn:
        for _ in range(3):
            with pytest.raises(ApiError) as e:
                scs.frame(conn, slow.s, st, ada)
            assert e.value.code == "ha_admin_required"
            with pytest.raises(ApiError) as e:
                scs.frame(conn, slow.s, st, ada)
            assert (e.value.code, e.value.details["retry_after_s"]) == ("intercom_camera_source_unavailable", 30)
            slow.clock.t += 30
    refused = [r for r in audit_rows(slow, scs.AUDIT_ACTION) if r["reason"] == "ha_admin_required"]
    assert [r["resource_id"] for r in refused] == ["ak-lobby", "hk-nohost"], "one row per refusal run"
    # a failure streak belongs to the identity that built it: another identity reads at once
    slow.bridge.refuse_users.clear()
    slow.bridge.refuse = "camera_offline"
    with slow.db.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            scs.frame(conn, slow.s, st, ada)
        assert e.value.code == "bridge_error"
        with pytest.raises(ApiError) as e:
            scs.frame(conn, slow.s, st, ada)
        assert e.value.code == "intercom_camera_source_unavailable", "the same identity waits its delay"
        reads = len(slow.bridge.payloads)
        with pytest.raises(ApiError) as e:
            scs.frame(conn, slow.s, st, joni)
        assert e.value.code == "bridge_error", "another identity: a streak of its own"
    assert len(slow.bridge.payloads) == reads + 1


def test_an_opt_in_whose_identity_the_bridge_refuses_lets_an_administrator_read_as_themself(slow, monkeypatch):
    pair_bridge(slow)
    no_still_cache(monkeypatch)
    bind(slow.c, slow.s, "ada", "system_admin", "installation", "*")
    bind(slow.c, slow.s, "vera", "viewer", "installation", "*")
    opt_in(slow, ENTITY, by="dev-ada")  # ada chose to show the camera live, and is no longer a Home Assistant administrator
    slow.bridge.refuse_users["dev-ada"] = "admin_required"
    r = slow.c.get(SNAP.format("ak-lobby"), headers=as_user("vera"))
    assert (r.status_code, r.json()["code"]) == (403, "ha_admin_required"), r.text
    r = slow.c.get(SNAP.format("ak-lobby"))  # an administrator who may read sources, at once: read as themself
    assert r.status_code == 200 and r.content == JPEG, r.text
    assert [p["user_id"] for p in slow.bridge.payloads] == ["dev-ada", "dev-joni"]
    [ok] = [r for r in audit_rows(slow, scs.AUDIT_ACTION) if r["decision"] == "allowed"]
    assert json.loads(ok["details_json"])["read_as"] == "viewer"
    assert slow.c.get(SNAP.format("ak-lobby"), headers=as_user("vera")).status_code == 200, "and the viewer sees it by name"
    assert len(slow.bridge.payloads) == 2


# ---------------------------------------------------------------- N6: the foreign-stream rule compares the exact stream name

def test_a_station_may_not_name_a_stream_whose_name_only_starts_with_its_own(r3):
    pair_bridge(r3)
    r3.go.streams["smplwise_wiskey_ev-pre0"] = "rtsp://198.51.100.30/other"  # another station's stream on the same go2rtc
    r = r3.c.get(SNAP.format("ev-pre"))
    assert (r.status_code, r.json()["code"]) == (422, "source_not_allowed"), r.text
    with r3.db.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            im._local.video_stream(conn, r3.s, station(r3, "ev-pre"), "main")
    assert e.value.code == "source_not_allowed"
    assert sent_for(r3, "ev-pre") == []
    # the Home Assistant path, the same rule
    r3.go.streams["smplwise_wiskey_ak-lobby0"] = "rtsp://198.51.100.31/other"
    r3.bridge.sources[ENTITY] = "rtsp://198.51.100.9:8554/smplwise_wiskey_ak-lobby0"
    r = r3.c.get(SNAP.format("ak-lobby"))
    assert (r.status_code, r.json()["code"]) == (422, "source_not_allowed"), r.text
    assert LOBBY not in r3.go.streams
    assert r3.go.streams["smplwise_wiskey_ev-pre0"] == "rtsp://198.51.100.30/other"


# ---------------------------------------------------------------- N2: a station id that is not a plain stream name

@pytest.mark.parametrize("sid", ODD_IDS)
def test_a_station_id_that_is_not_a_plain_stream_name_gets_a_code_not_a_500(r3, sid):
    pair_bridge(r3)
    r3.bridge.sources["camera.ev_dot_1_snapshot"] = HA_URL_R3
    r = r3.c.get(SNAP.format(sid))
    assert (r.status_code, r.json()["code"]) == (422, "intercom_station_id_unsupported"), r.text
    with r3.db.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            im._local.video_stream(conn, r3.s, station(r3, sid), "main")
    assert (e.value.status, e.value.code) == (422, "intercom_station_id_unsupported")
    assert r3.go.frames() == [] and r3.bridge.payloads == [], "nothing read, nothing handed to go2rtc"
    assert sid in access(r3), "the overview still answers"


def test_the_station_reconcile_survives_an_odd_station_id_and_leaves_the_lease_it_names(r3, monkeypatch):
    lease = "smplwise_wiskey_ak-lobby.w10.0123456789abcdef"  # a leased stream (W10) of ak-lobby
    r3.go.streams[lease] = "rtsp://198.51.100.32/lease"
    serve(r3, monkeypatch, lambda stations: [*stations, {**station(r3, "ak-lobby"), "id": "ak-lobby.w10.0123456789abcdef"}])
    assert reconcile(r3) == {"deleted": 0, "forgotten": 0}
    assert r3.go.streams[lease] == "rtsp://198.51.100.32/lease" and deletes(r3) == []


# ---------------------------------------------------------------- the cleanup's limits: what it never deletes; a read in progress

def test_the_station_reconcile_never_touches_a_lease_a_probe_a_camera_stream_or_another_project(review):
    others = {
        "smplwise_wiskey_ak-gone.w10.0123456789abcdef": "rtsp://198.51.100.20/lease",  # a leased stream (W10) of a station that is gone
        "smplwise_wiskey_ak-gone.sub": "rtsp://198.51.100.20/sub",  # a sub-profile name
        "smplwise_wiskey_probe_0123456789ab": "rtsp://198.51.100.21/probe",  # a password test in progress
        "smplwise_ha_camera_front": "rtsp://198.51.100.22/ha",  # a standalone camera's live stream
        "door-1": FOREIGN["door-1"],  # the other project's door station
    }
    review.go.streams.update(others)
    review.go.streams["smplwise_wiskey_ak-gone"] = "rtsp://198.51.100.20/main"  # the one stream nothing wants
    assert reconcile(review)["deleted"] == 1
    assert deletes(review) == ["smplwise_wiskey_ak-gone"], "exactly the station stream nothing wants"
    for name, src in others.items():
        assert review.go.streams.get(name) == src, name


def test_a_cleanup_that_starts_during_a_read_never_drops_what_the_read_registers(review, monkeypatch):
    import threading
    from types import SimpleNamespace

    pair_bridge(review)
    review.go.streams[LOBBY] = "rtsp://198.51.100.23/earlier-run"  # left by an earlier run: nothing here holds it, so it is judged unwanted
    cleaner: list[threading.Thread] = []
    waiting = threading.Event()
    result: dict[str, Any] = {}
    real_lock = scs._station_lock

    def station_lock(station_id: str) -> Any:
        if threading.current_thread() in cleaner:
            waiting.set()  # the cleanup judged the stream and now waits for the station the read holds
        return real_lock(station_id)

    monkeypatch.setattr(scs, "_station_lock", station_lock)
    real_source = review.bridge.stream_source

    def source_mid_read(settings: Any, payload: dict[str, Any]) -> dict[str, Any]:
        t = threading.Thread(target=lambda: result.update(out=reconcile(review)), daemon=True)
        cleaner.append(t)
        t.start()
        assert waiting.wait(5), "the cleanup reached the station while the read held it"
        return real_source(settings, payload)

    hls.set_transport(SimpleNamespace(stream_source=source_mid_read))
    read_lobby(review)
    cleaner[0].join(5)
    assert not cleaner[0].is_alive() and result["out"] == {"deleted": 0, "forgotten": 0}
    assert review.go.streams[LOBBY] != "rtsp://198.51.100.23/earlier-run", "the read's own source took the name"
    assert deletes(review) == [] and removed(review) == []
    assert LOBBY in scs._RECS
    assert review.c.get(SNAP.format("ak-lobby")).status_code == 200 and len(review.bridge.payloads) == 1, "served by name afterwards"
