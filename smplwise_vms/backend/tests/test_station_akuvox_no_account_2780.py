"""STATION-AKUVOX-NO-ACCOUNT-2780, part 1: where a station's picture comes from when Arx has no video account for it.

From rc.27 on WisKey publishes an Akuvox station's address and RTSP route. The rule (services/station_camera_source.py `route`):
- Arx has an account that applies to the station (its own, else the shared one): the station's own source, as before;
- it has none: the station's Home Assistant camera, when that path can be used - the same go2rtc stream name, never a second stream;
- it has none and there is no such path: `no_credentials`, as before.
The choice is made on every request, so an account added or removed while Arx runs changes it at once, and the cleanup removes the
stream that is no longer the station's source.

Made-up addresses, users and passwords only; WisKey, go2rtc and the bridge are the fakes of tests/test_akuvox_media_2700.py."""
from __future__ import annotations

import copy
from dataclasses import replace
from types import SimpleNamespace
from typing import Any

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient
from test_akuvox_media_2700 import (
    HA_URL,
    SNAP,
    access,
    assert_no_secret,
    audit_rows,
    media_env,
    no_still_cache,
    pair_bridge,
    station,
)
from test_akuvox_media_contract_2700 import akuvox
from test_intercom import JPEG, OVERVIEW, STATION, feed  # noqa: F401 - the WisKey feed fixture

from smplwise.main import create_app
from smplwise.services import intercom_media as im
from smplwise.services import station_camera_source as scs
from smplwise.services import wiskey_camera

CREDS = "/api/v1/intercom/stations/{}/credentials"
AK, HK, AK2 = "na-gate", "na-hik", "na-side"
AK_HOST, HK_HOST = "192.0.2.60", "192.0.2.61"
RTSP = {"rtsp": {"scheme": "rtsp", "port": 10554, "path": "/live/ch00_0"}}
SHARED = "door:p%40ss%20word"
OWN_AK, OWN_AK_PW = "ak-video", "Ak-Pw-2780"
CAMERA = {AK: "camera.na_gate_snapshot", AK2: "camera.na_side_snapshot", HK: "camera.na_hik"}
HA_SRC = {sid: HA_URL.replace("/live/ch00_0", f"/live/{sid}") for sid in CAMERA}
STATIONS = [
    akuvox(AK, AK_HOST, media=copy.deepcopy(RTSP), observations={"snapshot": False, "video_channel": True}),
    akuvox(AK2, "192.0.2.62", media=copy.deepcopy(RTSP)),
    {**copy.deepcopy(STATION), "id": HK, "name": "Hik gate", "host": HK_HOST, "entities": {"camera": CAMERA[HK], "online": "binary_sensor.na_hik_online"}},
]


def name_of(sid: str) -> str:
    return f"smplwise_wiskey_{sid}"


@pytest.fixture()
def shared(feed, monkeypatch):  # noqa: F811
    """Arx has the shared video account."""
    for m in media_env(feed, monkeypatch, {**OVERVIEW, "stations": STATIONS}):
        m.bridge.sources.update({CAMERA[sid]: src for sid, src in HA_SRC.items()})
        no_still_cache(monkeypatch)
        yield m


@pytest.fixture()
def none(shared):
    """Arx has no video account at all (the site: an address and a route from WisKey, no account in Arx)."""
    s = replace(shared.s, wiskey_user=None, wiskey_password=None)
    m = SimpleNamespace(**{**vars(shared), "s": s, "c": TestClient(create_app(s))})
    m.c.get("/api/v1/me")  # the administrator's user row
    return m


def still(m: Any, sid: str, user: str | None = None) -> Any:
    return m.c.get(SNAP.format(sid), headers=as_user(user) if user else None)


def shown(m: Any, sid: str) -> str:
    """A still that arrived, and the source go2rtc now holds for the station."""
    r = still(m, sid)
    assert r.status_code == 200 and r.content == JPEG, r.text
    return m.go.streams[name_of(sid)]


def reconcile(m: Any) -> dict[str, int]:
    return scs.reconcile(m.db, m.s, force=True)


def removed(m: Any) -> list[tuple[str, str]]:
    return [(r["resource_id"], r["reason"]) for r in audit_rows(m, scs.REMOVED_ACTION)]


def of_station(m: Any, sid: str) -> list[str]:
    """Every go2rtc stream whose name speaks of the station."""
    return [n for n in m.go.streams if sid in n]


def set_account(m: Any, sid: str) -> None:
    r = m.c.put(CREDS.format(sid), json={"username": OWN_AK, "password": OWN_AK_PW})
    assert r.status_code == 200, r.text


# ---------------------------------------------------------------- the choice

@pytest.mark.parametrize("sid", [AK, HK])
def test_without_an_account_the_home_assistant_camera_is_shown(none, sid):
    pair_bridge(none)
    assert access(none)[sid] == "ready"
    assert shown(none, sid) == HA_SRC[sid]
    assert [p["entity_id"] for p in none.bridge.payloads] == [CAMERA[sid]]
    assert of_station(none, sid) == [name_of(sid)]


@pytest.mark.parametrize("sid,src", [(AK, f"rtsp://{SHARED}@{AK_HOST}:10554/live/ch00_0"), (HK, f"rtsp://{SHARED}@{HK_HOST}:554/Streaming/Channels/101")])
def test_with_an_account_the_direct_path_is_used_and_home_assistant_is_never_asked(shared, sid, src):
    pair_bridge(shared)
    assert access(shared)[sid] == "ready"
    assert shown(shared, sid) == src
    assert shared.bridge.payloads == []


def test_a_stations_own_account_decides_for_that_station_only(none):
    pair_bridge(none)
    set_account(none, AK)
    assert shown(none, AK) == f"rtsp://{OWN_AK}:{OWN_AK_PW}@{AK_HOST}:10554/live/ch00_0"
    assert shown(none, AK2) == HA_SRC[AK2], "its neighbour without an account stays on its Home Assistant camera"
    assert {access(none)[s] for s in (AK, AK2, HK)} == {"ready"}
    assert [p["entity_id"] for p in none.bridge.payloads] == [CAMERA[AK2]]


def test_live_video_follows_the_same_choice(none):
    pair_bridge(none)
    actor = im.w10.Actor("dev-joni", "joni")
    with none.db.connection(mode="read") as conn:
        assert im._local.describe(conn, none.s, station(none, AK)).default_profile == "main"
        assert im._local.video_stream(conn, none.s, station(none, AK), "main", actor=actor) == name_of(AK)
    assert none.go.streams[name_of(AK)] == HA_SRC[AK]
    set_account(none, AK)
    with none.db.connection(mode="read") as conn:
        assert im._local.describe(conn, none.s, station(none, AK)).default_profile == "main"
        assert im._local.video_stream(conn, none.s, station(none, AK), "main", actor=actor) == name_of(AK)
    assert none.go.streams[name_of(AK)] == f"rtsp://{OWN_AK}:{OWN_AK_PW}@{AK_HOST}:10554/live/ch00_0"
    assert of_station(none, AK) == [name_of(AK)]


# ---------------------------------------------------------------- no way to show it: the account is what is missing

def missing(m: Any, sid: str) -> None:
    assert access(m)[sid] == "no_credentials"
    r = still(m, sid)
    assert (r.status_code, r.json()["code"]) == (503, "source_not_configured"), r.text
    with m.db.connection(mode="read") as conn:
        with pytest.raises(im.Unavailable) as e:
            im._local.describe(conn, m.s, station(m, sid))
        assert e.value.code == "no_credentials"
        with pytest.raises(im.ApiError) as e2:
            im._local.video_stream(conn, m.s, station(m, sid), "main")
        assert (e2.value.status, e2.value.code) == (503, "source_not_configured")
    assert m.bridge.payloads == [] and not of_station(m, sid)


def test_without_an_account_and_without_a_bridge_the_account_is_named(none):
    missing(none, AK)
    missing(none, HK)


def test_without_an_account_and_with_an_old_bridge_the_account_is_named(none):
    pair_bridge(none, "0.3.0")
    missing(none, AK)


def test_without_an_account_a_camera_outside_the_catalogue_is_not_read(none):
    pair_bridge(none)
    with none.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities WHERE entity_id = ?", (CAMERA[AK],))
    missing(none, AK)


def test_the_message_names_where_the_account_is_defined(none):
    text = still(none, AK).json()["user_message"]
    assert "הגדרות › חיבורים" in text and "מצלמות עמדות WisKey" in text
    for wrong in ("wiskey_username", "Add-on", "Home Assistant"):
        assert wrong not in text, wrong


def test_a_reader_who_may_not_read_camera_sources_needs_an_administrator_once(none):
    pair_bridge(none)
    bind(none.c, none.s, "vera", "viewer", "installation", "*")
    assert access(none, "vera")[AK] == "needs_admin"
    r = still(none, AK, "vera")
    assert (r.status_code, r.json()["code"]) == (503, "intercom_camera_needs_admin")
    assert none.bridge.payloads == []
    shown(none, AK)  # an administrator opened it once
    assert access(none, "vera")[AK] == "ready" and still(none, AK, "vera").status_code == 200


def test_an_account_that_cannot_be_read_never_falls_back(none, monkeypatch):
    """A station that has an account whose stored password cannot be opened keeps failing closed (the administrator must see it)."""
    pair_bridge(none)
    set_account(none, AK)

    def broken(*_a: Any) -> str:
        raise wiskey_camera.SecretError("synthetic")

    monkeypatch.setattr(wiskey_camera, "open_station_secret", broken)
    r = still(none, AK)
    assert (r.status_code, r.json()["code"]) == (503, "credentials_unreadable")
    assert none.bridge.payloads == [] and not of_station(none, AK)


# ---------------------------------------------------------------- an account added or removed while Arx runs

def test_an_account_added_while_running_takes_the_stream_over(none):
    pair_bridge(none)
    assert shown(none, AK) == HA_SRC[AK]
    set_account(none, AK)
    assert access(none)[AK] == "ready"
    assert shown(none, AK) == f"rtsp://{OWN_AK}:{OWN_AK_PW}@{AK_HOST}:10554/live/ch00_0", "at the next picture, before any cleanup"
    assert of_station(none, AK) == [name_of(AK)], "one stream: the same name"
    assert reconcile(none)["deleted"] == 0 and len(none.bridge.payloads) == 1


def test_the_cleanup_removes_the_home_assistant_source_once_an_account_exists(none):
    pair_bridge(none)
    shown(none, AK)
    set_account(none, AK)
    assert reconcile(none)["deleted"] == 1 and removed(none) == [(name_of(AK), "host_reported")]
    assert of_station(none, AK) == []


def test_an_account_removed_while_running_goes_back_to_home_assistant(none):
    pair_bridge(none)
    set_account(none, AK)
    direct = shown(none, AK)
    assert OWN_AK_PW in direct
    assert none.c.delete(CREDS.format(AK)).status_code == 200
    assert access(none)[AK] == "ready"
    assert shown(none, AK) == HA_SRC[AK], "at the next picture, before any cleanup"
    assert of_station(none, AK) == [name_of(AK)]
    assert reconcile(none)["deleted"] == 0, "the Home Assistant source is wanted"


@pytest.mark.parametrize("bridge", [True, False])
def test_the_cleanup_removes_the_stream_of_a_removed_account(none, bridge):
    """Arx's own account does not stay in go2rtc once it was removed, whether or not another path exists."""
    if bridge:
        pair_bridge(none)
    set_account(none, AK)
    shown(none, AK)
    assert reconcile(none)["deleted"] == 0, "wanted while the account exists"
    none.c.delete(CREDS.format(AK))
    assert reconcile(none)["deleted"] == 1 and removed(none) == [(name_of(AK), "no_account")]
    assert of_station(none, AK) == [] and none.go.streams["door-1"], "nothing of another project is touched"
    assert access(none)[AK] == ("ready" if bridge else "no_credentials")


def test_the_shared_account_removed_removes_its_streams(shared):
    shown(shared, AK)
    shown(shared, HK)
    gone = replace(shared.s, wiskey_password=None)
    assert scs.reconcile(shared.db, gone, force=True)["deleted"] == 2
    assert sorted(removed(shared)) == [(name_of(AK), "no_account"), (name_of(HK), "no_account")]


# ---------------------------------------------------------------- one camera per station, and nothing leaks

def test_one_camera_per_station_through_every_change(none):
    pair_bridge(none)
    for step in (lambda: None, lambda: set_account(none, AK), lambda: none.c.delete(CREDS.format(AK)), lambda: set_account(none, AK)):
        step()
        shown(none, AK)
        shown(none, AK2)
        assert sorted(n for n in none.go.streams if n.startswith("smplwise_wiskey_")) == [name_of(AK), name_of(AK2)]
        body = none.c.get("/api/v1/intercom/overview").json()
        ids = [s["id"] for s in body["overview"]["stations"]]
        assert sorted(ids) == sorted({AK, AK2, HK}) and sorted(body["camera_access"]) == sorted(ids)


def test_no_account_and_no_source_leaves_arx(none):
    pair_bridge(none)
    set_account(none, AK)
    shown(none, AK)
    none.c.delete(CREDS.format(AK))
    shown(none, AK)
    reconcile(none)
    body = none.c.get("/api/v1/intercom/overview").text + str(audit_rows(none, scs.AUDIT_ACTION)) + str(audit_rows(none, scs.REMOVED_ACTION))
    assert_no_secret(body, "the overview or the audit")
    assert OWN_AK_PW not in body and OWN_AK not in body


def test_the_accounts_are_read_once_per_answer(none, monkeypatch):
    """The entry center's list asks the accounts table and the bridge once, whatever the number of stations."""
    pair_bridge(none)
    asked = {"bridge": 0}
    real = scs.bridge_state

    def counted(conn: Any, settings: Any) -> str:
        asked["bridge"] += 1
        return real(conn, settings)

    monkeypatch.setattr(scs, "bridge_state", counted)
    shown(none, AK)  # its stream is held: judging it asks nothing more
    asked["bridge"] = 0
    statements: list[str] = []
    _state, overview = scs.intercom_sync.SYNC.served(none.s)
    with none.db.connection(mode="read") as conn:
        conn.set_trace_callback(statements.append)
        out = wiskey_camera.camera_access(conn, none.s, overview, scs.viewer_of(im.w10.Actor("dev-joni", "joni")))
        conn.set_trace_callback(None)
    assert out == {AK: "ready", AK2: "ready", HK: "ready"}
    assert asked["bridge"] == 1 and sum("wiskey_station_credentials" in s for s in statements) == 1
