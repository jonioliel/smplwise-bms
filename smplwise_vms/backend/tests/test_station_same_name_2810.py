"""STATION-SAME-NAME-2810: two stations of one name are told apart by the building they stand in; when that does not help either, the
administrator is asked to rename one of them. A served copy with invented stations; no WisKey, no device."""
from __future__ import annotations

import pytest
from fake_trusted_bridge import station
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.services import intercom_adapter, intercom_doors, intercom_sync, notify_sources, wiskey_triage

API = "/api/v1"
NAME = "כניסה ראשית"


# ---------------------------------------------------------------- the rule

@pytest.fixture()
def station_names():
    from smplwise.services import station_names as rule  # inside: the readers below fail by what they say on the code before, not by an import

    return rule


def _s(sid: str, name: str) -> dict:
    return {"id": sid, "name": name}


def _names(station_names, stations: list[dict], places: dict[str, str]) -> list[str]:
    return [s["name"] for s in station_names.shown(stations, lambda: places)]


def test_one_station_of_a_name_keeps_it_and_no_building_is_read(station_names):
    def never() -> dict[str, str]:
        raise AssertionError("the buildings are read only when two stations have one name")

    stations = [_s("a", NAME), _s("b", "חניון"), _s("c", ""), _s("d", "")]
    assert station_names.shown(stations, never) is stations


def test_two_stations_of_one_name_say_their_building(station_names):
    stations = [_s("a", NAME), _s("b", f" {NAME.upper()} "), _s("c", "חניון")]
    assert _names(station_names, stations, {"a": "בניין א", "b": "בניין ב", "c": "בניין א"}) == [f"{NAME} (בניין א)", f"{NAME} (בניין ב)", "חניון"]
    assert stations[0]["name"] == NAME, "the copy itself is not changed"
    assert station_names.same(station_names.shown(stations, lambda: {"a": "בניין א", "b": "בניין ב"})) == set()


def test_a_station_without_a_building_keeps_its_name(station_names):
    out = station_names.shown([_s("a", NAME), _s("b", NAME)], lambda: {"a": "בניין א"})
    assert [s["name"] for s in out] == [f"{NAME} (בניין א)", NAME]
    assert station_names.same(out) == set()


@pytest.mark.parametrize("places", [{}, {"a": "בניין א", "b": "בניין א"}])
def test_the_same_building_or_none_is_still_one_name(station_names, places):
    out = station_names.shown([_s("a", NAME), _s("b", NAME), _s("c", "חניון")], lambda: places)
    assert station_names.same(out) == {"a", "b"}


def test_a_long_name_never_cuts_its_building(station_names):
    """Many readers keep 64 characters of a station's name."""
    long = "כניסה " * 20
    out = _names(station_names, [_s("a", long.strip()), _s("b", long.strip())], {"a": "מגדל " * 20 + "צפון", "b": "בניין ב"})
    assert all(len(n) <= station_names.LONGEST for n in out)
    assert out[1].endswith("… (בניין ב)") and out[0].endswith("…)")


def test_buildings_that_cannot_be_read_leave_the_names(station_names):
    def broken() -> dict[str, str]:
        raise OSError("no database")

    assert [s["name"] for s in station_names.shown([_s("a", NAME), _s("b", NAME)], broken)] == [NAME, NAME]


# ---------------------------------------------------------------- where it is read

@pytest.fixture()
def w(settings, monkeypatch):
    app = create_app(settings)
    with TestClient(app) as c:
        monkeypatch.setattr(intercom_sync.STATE, "state", "ready")
        monkeypatch.setattr(intercom_sync.STATE, "fetched_at", "2026-12-24T06:00:00Z")
        monkeypatch.setattr(intercom_sync.ha_client, "configured", lambda _s: True)
        with intercom_sync.SYNC._cache_lock:
            intercom_sync.SYNC._cache = intercom_sync.project_overview({"stations": [
                station("st-a", NAME, relays=[1]), station("st-b", NAME, relays=[1]), station("st-c", "חניון")]})
        site = c.post(f"{API}/sites", json={"name": "אתר"}).json()["id"]
        ids = [c.post(f"{API}/sites/{site}/buildings", json={"name": n}).json()["id"] for n in ("בניין א", "בניין ב")]
        yield c, ids
        with intercom_sync.SYNC._cache_lock:
            intercom_sync.SYNC._cache = None


def _place(c: TestClient, sid: str, building: str | None) -> None:
    r = c.put(f"{API}/intercom/stations/{sid}/placement", json={"building_id": building, "confirmed": True})
    assert r.status_code == 200, r.text


def _map(c: TestClient) -> dict[str, tuple[str, bool]]:
    r = c.get(f"{API}/intercom/door-map")
    assert r.status_code == 200, r.text
    return {s["id"]: (s["name"], s["same_name"]) for s in r.json()["stations"]}


def test_the_settings_ask_for_a_new_name_until_the_buildings_differ(w):
    c, (a, b) = w
    assert _map(c) == {"st-a": (NAME, True), "st-b": (NAME, True), "st-c": ("חניון", False)}
    _place(c, "st-a", a)
    _place(c, "st-b", a)
    assert _map(c)["st-b"] == (f"{NAME} (בניין א)", True)
    _place(c, "st-b", b)
    assert _map(c) == {"st-a": (f"{NAME} (בניין א)", False), "st-b": (f"{NAME} (בניין ב)", False), "st-c": ("חניון", False)}


def test_every_reader_of_the_served_copy_says_the_building(w):
    c, (a, b) = w
    _place(c, "st-a", a)
    _place(c, "st-b", b)
    assert intercom_sync.SYNC.station("st-b")["name"] == f"{NAME} (בניין ב)"
    assert [s["name"] for s in c.get(f"{API}/intercom/overview").json()["overview"]["stations"]] == [f"{NAME} (בניין א)", f"{NAME} (בניין ב)", "חניון"]
    assert [s["name"] for s in c.get(f"{API}/access-control/stations").json()["stations"]][:2] == [f"{NAME} (בניין א)", f"{NAME} (בניין ב)"]
    assert [s["name"] for s in intercom_sync.SYNC._cache["stations"]] == [NAME, NAME, "חניון"], "what WisKey said stays as it is"


def test_a_name_wiskey_repeats_in_an_answer_is_the_shown_one(w):
    c, (a, b) = w
    _place(c, "st-a", a)
    _place(c, "st-b", b)
    said = intercom_sync.SYNC.namer()
    assert said("st-b", NAME) == f"{NAME} (בניין ב)"
    assert said("st-b", "שם מלפני שנה") == "שם מלפני שנה", "a name of its own time stays"
    assert said("gone", NAME) == NAME and said("st-a", None) is None
    alerts = intercom_adapter.project_alerts({"items": [{"id": "x", "station_id": "st-b", "station_name": NAME, "kind": "offline", "severity": "error"}], "total": 1})
    assert alerts["items"][0]["station_name"] == f"{NAME} (בניין ב)"
    due, _ = wiskey_triage.feed_signals(alerts["items"])
    assert [s.params["name"] for s in due.values()] == [f"{NAME} (בניין ב)"]


def test_the_ring_and_the_call_log_say_the_building(w, monkeypatch):
    c, (a, b) = w
    _place(c, "st-a", a)
    _place(c, "st-b", b)
    sent: list = []
    monkeypatch.setattr(notify_sources, "submit", sent.append)
    notify_sources.on_stations([], [{"id": "st-b", "name": NAME, "call_state": "ringing", "online": True}])
    assert sent[0].params["name"] == f"{NAME} (בניין ב)"
    with c.app.state.db.connection() as conn:
        conn.execute("INSERT INTO intercom_calls (id, station_id, station_name, rang_at, state, outcome, ended_at, updated_at) "
                     "VALUES ('c1', 'st-a', ?, '2026-12-24T06:00:00Z', 'ended', 'missed', '2026-12-24T06:01:00Z', '2026-12-24T06:01:00Z')", (NAME,))
    r = c.get(f"{API}/intercom/calls")
    assert r.status_code == 200, r.text
    # the recorder is one for the process: rings of an earlier test file may still land here
    assert [x["station_name"] for x in r.json()["calls"] if x["id"] == "c1"] == [f"{NAME} (בניין א)"]


def test_a_building_that_was_removed_is_not_said(w):
    c, (a, b) = w
    _place(c, "st-a", a)
    _place(c, "st-b", b)
    with c.app.state.db.connection() as conn:
        conn.execute("UPDATE buildings SET deleted_at = '2026-12-24T06:00:00Z' WHERE id = ?", (b,))
        assert intercom_doors.station_places(conn) == {"st-a": "בניין א"}
    assert intercom_sync.SYNC.station("st-b")["name"] == NAME
