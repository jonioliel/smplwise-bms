"""STATION-CAPS-2600: Arx consumes WisKey's per-station capabilities (`stations/capabilities`, schema 1) and offers only what a station
supports (services/wiskey_station_caps.py, routers/access_control_station_caps.py). Nothing contacts a device, Home Assistant or WisKey:
a fake SYNC answers; the vectors are Arx's own SYNTHETIC reader vectors (tests/fixtures/station_caps_2600/vectors.json), modelled on the
four contract vectors (legacy reader, restricted reader, offline station, firmware replaced) plus unknown provider and missing field.

Proven here:
- the closed `station_capabilities` channel carries exactly the one READ; ONE frame `{type}` (parameters exactly {}, no api_contract);
- an old WisKey (not listed / no command list / unknown_command): nothing (more) is sent, mode `not_reported`, the gate allows;
- the reader's rules: missing field / unknown state / unknown source -> unknown; unknown provider (or another schema version) -> every
  capability unknown; a future event type is ignored; `limits` holds requires_call only;
- restricted reader: the object is the same for every caller who sees the station; a caller sees only the stations he may see; a caller
  without visible stations gets an empty list;
- offline: the last verified capabilities stay (no health field in the answer); a failed read keeps them (stale);
- firmware replaced: the cache is invalidated by the model / firmware change and the station's old entry is never kept;
- the cache: TTL, one read for many callers, re-read after the TTL;
- the gate: only `supported` is offered; relays are checked against the reported count."""
from __future__ import annotations

import asyncio
import copy
import json
from pathlib import Path
from typing import Any

import pytest
from intercom_station_scope import station_scope  # noqa: F401 - a fixture

from smplwise.errors import ApiError
from smplwise.services import wiskey_channels as ch
from smplwise.services import wiskey_station_caps as sc

VECTORS = json.loads((Path(__file__).parent / "fixtures" / "station_caps_2600" / "vectors.json").read_text(encoding="utf-8"))["vectors"]
PREFIX = "hikvision_intercom/"
COMMAND = "stations/capabilities"
LISTED = ["overview", COMMAND]


def vec(name: str) -> dict[str, Any]:
    return copy.deepcopy(VECTORS[name])


# ---------------------------------------------------------------- the channel and the frame

def test_the_channel_holds_exactly_the_one_read():
    assert ch.STATION_CAPABILITIES == {COMMAND} and ch.ALLOWLISTS[sc.CHANNEL] is ch.STATION_CAPABILITIES
    assert sc.CHANNEL in ch.UNPINNED_CHANNELS and sc.CHANNEL in ch.ADAPTER_CHANNELS and ch.HA_FRAMES[sc.CHANNEL] == frozenset()
    assert ch.allowed(sc.CHANNEL, PREFIX + COMMAND)
    for other in ("stations/test_unlock", "stations/get", "overview", "stations/relay_inventory_v1", "users/update", "media/signal"):
        assert not ch.allowed(sc.CHANNEL, PREFIX + other), other
    assert [n for n, c in ch.ALLOWLISTS.items() if COMMAND in c] == [sc.CHANNEL], "no other channel can carry the read"
    assert ch.describe()[sc.CHANNEL] == {"commands": [COMMAND], "in_use": True}


def _frames(answer: Any) -> tuple[list[tuple[str, dict[str, Any]]], Any, Exception | None]:
    sent: list[tuple[str, dict[str, Any]]] = []

    async def call(msg_type: str, **kw: Any) -> Any:
        sent.append((msg_type, kw))
        return answer

    try:
        return sent, asyncio.run(sc.send(call)), None
    except Exception as exc:  # noqa: BLE001 - the test inspects it
        return sent, None, exc


def test_one_frame_with_the_type_and_parameters_exactly_empty():
    sent, result, exc = _frames({"success": True, "result": {"station_capabilities": []}})
    assert exc is None and result == {"station_capabilities": []}
    # STATION-AKUVOX-NO-ACCOUNT-2780: the contract's `parameters` is a field of the frame (WisKey refuses a frame without it)
    assert sent == [(PREFIX + COMMAND, {"parameters": {}})], "a READ with parameters {}: no api_contract, no station_id, no other key"


def test_a_refusal_is_wiskeys_code_and_a_malformed_frame_is_invalid():
    _, _, exc = _frames({"success": False, "error": vec("legacy_reader")["unknown_command_error"]})
    assert isinstance(exc, sc.IntercomError) and exc.code == "unknown_command"
    _, _, exc = _frames({"success": False, "error": {"code": "Bad Code\n"}})
    assert isinstance(exc, sc.IntercomError) and exc.code == "other"
    for frame in (["x"], {"success": 1}, {"result": {}}):
        _, _, exc = _frames(frame)
        assert isinstance(exc, sc.IntercomError) and exc.code == "invalid_response", frame


# ---------------------------------------------------------------- the reader's rules

def test_a_full_station_is_read_field_by_field():
    doc = sc.project(vec("restricted_reader")["result"])["stations"]
    b = doc["example-b"]
    assert b["provider"] == "hikvision" and b["provider_known"] and b["schema_known"] and b["relay_count"] == 2
    assert b["checked_at"] == "2026-12-08T10:00:00Z" and b["model"] == "synthetic-hik" and b["firmware"] == "synthetic-fw-9"
    assert b["event_types"] == ["access_granted", "door_unlocked", "ring"]
    assert b["capabilities"]["talk"] == {"state": "supported", "source": "observed", "requires_call": True}
    assert b["capabilities"]["writes_pin"] == {"state": "unsupported", "source": "profile", "requires_call": None}
    assert b["capabilities"]["writes_schedules"]["state"] == "supported"
    assert set(b["capabilities"]) == set(sc.CAPABILITIES)
    assert "online" not in b and "health" not in b, "health is not part of the capabilities"


def test_missing_fields_and_unknown_values_read_as_unknown():
    (st,) = sc.project(vec("missing_field")["result"])["stations"].values()
    caps = st["capabilities"]
    assert caps["video"] == {"state": "unknown", "source": None, "requires_call": None}, "a missing capability"
    assert caps["talk"]["state"] == "unknown", "a capability without its source"
    assert caps["snapshot"]["state"] == "unknown", "an unknown state"
    assert caps["audio_receive"]["state"] == "unknown", "an unknown source"
    assert caps["writes_schedules"]["state"] == "unknown", "a missing writes field"
    assert caps["relays"]["state"] == "supported" and st["relay_count"] is None, "a missing relay count is unknown, never 0"
    assert st["event_types"] == ["ring"], "a future event type is ignored"
    assert caps["writes_users"]["state"] == "supported", "the rest of the station is still read"


def test_an_unknown_provider_makes_every_capability_unknown():
    stations = sc.project(vec("unknown_provider")["result"])["stations"]
    c, d = stations["example-c"], stations["example-d"]
    assert c["provider"] == "vendor_x" and not c["provider_known"], "a well-formed provider this reader does not know is shown as such"
    assert d["provider"] is None and not d["provider_known"], "a provider outside the pattern is not even shown"
    for st in (c, d):
        assert {v["state"] for v in st["capabilities"].values()} == {"unknown"}
        assert st["relay_count"] is None and st["event_types"] is None
        assert sc.can(sc.REPORTED, st, "video") == {"allowed": False, "reason": "provider_unknown"}


def test_another_schema_version_makes_every_capability_unknown():
    (st,) = sc.project(vec("schema_version")["result"])["stations"].values()
    assert not st["schema_known"] and {v["state"] for v in st["capabilities"].values()} == {"unknown"}
    assert sc.can(sc.REPORTED, st, "talk")["reason"] == "schema_unknown"


def test_limits_is_closed_and_a_bad_station_id_is_skipped():
    raw = vec("restricted_reader")["result"]
    raw["station_capabilities"][1]["talk"]["limits"] = {"requires_call": "yes", "max_seconds": 30}
    raw["station_capabilities"].append({**raw["station_capabilities"][0], "station_id": "bad id/with slash"})
    doc = sc.project(raw)["stations"]
    assert doc["example-b"]["capabilities"]["talk"]["requires_call"] is None and set(doc) == {"example-a", "example-b"}


def test_a_station_named_twice_is_not_trusted():
    raw = vec("restricted_reader")["result"]
    raw["station_capabilities"].append(copy.deepcopy(raw["station_capabilities"][0]))
    assert set(sc.project(raw)["stations"]) == {"example-b"}


@pytest.mark.parametrize("raw", [None, [], {"stations": []}, {"station_capabilities": {}}])
def test_a_document_that_is_not_the_document_is_refused(raw):
    with pytest.raises(sc.ContractMismatch):
        sc.project(raw)


# ---------------------------------------------------------------- the gate

def test_the_gate_offers_supported_only():
    b = sc.project(vec("restricted_reader")["result"])["stations"]["example-b"]
    assert sc.can(sc.REPORTED, b, "video") == {"allowed": True, "reason": None}
    assert sc.can(sc.REPORTED, b, "writes_pin") == {"allowed": False, "reason": "unsupported"}
    assert sc.can(sc.REPORTED, b, "writes_qr") == {"allowed": False, "reason": "unsupported"}
    a = sc.project(vec("restricted_reader")["result"])["stations"]["example-a"]
    assert sc.can(sc.REPORTED, a, "talk") == {"allowed": False, "reason": "unknown"}
    assert sc.can(sc.REPORTED, None, "video") == {"allowed": False, "reason": "station_not_reported"}
    assert sc.can(sc.UNAVAILABLE, b, "video") == {"allowed": False, "reason": "not_read"}
    assert sc.can(sc.NOT_REPORTED, None, "writes_qr") == {"allowed": True, "reason": "not_reported"}, "an old WisKey: today's behaviour"
    with pytest.raises(ValueError):
        sc.can(sc.REPORTED, b, "writes.users")


def test_relays_are_checked_against_the_reported_count():
    b = sc.project(vec("restricted_reader")["result"])["stations"]["example-b"]
    assert sc.can(sc.REPORTED, b, "relays", index=1)["allowed"] and sc.can(sc.REPORTED, b, "relays", index=2)["allowed"]
    assert sc.can(sc.REPORTED, b, "relays", index=3) == {"allowed": False, "reason": "relay_missing"}
    (m,) = sc.project(vec("missing_field")["result"])["stations"].values()
    assert sc.can(sc.REPORTED, m, "relays", index=1) == {"allowed": False, "reason": "relay_count_unknown"}


# ---------------------------------------------------------------- the read and the cache (fake SYNC)

class FakeSync:
    def __init__(self, commands: Any = LISTED, answer: Any = None, refuse: str | None = None, state: str = "ready", min_client: Any = None,
                 copy_stations: list[dict[str, Any]] | None = None, raise_api: ApiError | None = None):
        self.facts: dict[str, Any] | None = {"version": "x", "min_client": min_client, "commands": commands}
        self.answer, self.refuse, self.state, self.raise_api = answer, refuse, state, raise_api
        self.copy = copy_stations if copy_stations is not None else []
        self.calls: list[tuple[str, str]] = []
        self.frames: list[tuple[str, dict[str, Any]]] = []

    def api_facts(self, _settings: Any) -> dict[str, Any] | None:
        return dict(self.facts) if self.facts is not None else None

    def stations_superset(self, _settings: Any) -> dict[str, Any]:
        return {"stations": copy.deepcopy(self.copy)}

    def stations(self) -> list[dict[str, Any]]:
        return copy.deepcopy(self.copy)

    def command(self, _settings: Any, key: str, send: Any, project: Any, who: str = "", channel: str = "service", **_kw: Any) -> dict[str, Any]:
        self.calls.append((key, channel))
        if self.raise_api is not None:
            raise self.raise_api
        if self.state != "ready":
            return {"state": self.state, "last_error": self.refuse, key: None}

        async def call(msg_type: str, **kw: Any) -> Any:
            assert ch.allowed(channel, msg_type), "the frame goes through the channel's guard"
            self.frames.append((msg_type, kw))
            if self.refuse:
                return {"success": False, "error": {"code": self.refuse, "message": "x"}}
            return {"success": True, "result": copy.deepcopy(self.answer)}

        try:
            raw = asyncio.run(send(call))
        except sc.IntercomError as exc:
            return {"state": "unsupported" if exc.code == "unknown_command" else "error", "last_error": exc.code, key: None}
        try:
            return {"state": "ready", "last_error": None, "fetched_at": "2026-12-08T10:05:00Z", key: project(raw)}
        except Exception:  # noqa: BLE001 - intercom_sync's own rule
            return {"state": "error", "last_error": "invalid_response", key: None}


def _copy_of(marks: dict[str, list[Any]], online: bool = True) -> list[dict[str, Any]]:
    return [{"id": sid, "online": online, "technical": {"model": m, "firmware": f}} for sid, (m, f) in marks.items()]


@pytest.fixture()
def fake(monkeypatch):
    clock = {"t": 1000.0}
    monkeypatch.setattr(sc, "_mono", lambda: clock["t"])

    def install(**kw: Any) -> FakeSync:
        f = FakeSync(**kw)
        monkeypatch.setattr(sc.intercom_sync, "SYNC", f)
        return f

    install.clock = clock  # type: ignore[attr-defined]
    sc.invalidate()
    yield install
    sc.invalidate()


@pytest.mark.parametrize("commands,min_client,reason", [
    (["overview", "stations/get"], None, "not_listed"),  # the legacy reader: today's rc.10 lists nothing of it
])
def test_legacy_reader_nothing_is_sent_and_capabilities_are_not_reported(fake, commands, min_client, reason):
    f = fake(commands=commands, min_client=min_client, answer=vec("restricted_reader")["result"])
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.NOT_REPORTED and snap.reason == reason and snap.stations == {}
    assert f.calls == [] and f.frames == []
    assert sc.can(snap.mode, None, "relays", index=2) == {"allowed": True, "reason": "not_reported"}, "today's Hikvision behaviour stays"


@pytest.mark.parametrize("commands,min_client,reason", [
    (None, None, "commands_unknown"),
    (LISTED, 99, "api_incompatible"),
])
def test_unknown_command_list_or_incompatible_api_keeps_what_was_verified_like_no_copy(fake, commands, min_client, reason):
    """AKUVOX-READONLY-2610 (review finding 2): an unreadable command list (one station's malformed overview drops the api facts) or a
    WisKey that needs a newer client says nothing about the stations - it is `unavailable` (the last verified stations kept, nothing
    stored), never `not_reported`, which would replace a verified copy. Nothing is sent."""
    f = fake(commands=commands, min_client=min_client, answer=vec("restricted_reader")["result"])
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.UNAVAILABLE and snap.reason == reason and snap.stations == {}
    assert sc._current() is None, "nothing stored"
    assert f.calls == [] and f.frames == []
    assert sc.can(snap.mode, None, "relays", index=2, fallback=True) == {"allowed": True, "reason": "not_read"}, "the base's fallback"


def test_legacy_reader_wiskey_that_does_not_know_the_command_is_not_reported_and_not_hammered(fake):
    f = fake(refuse="unknown_command")
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.NOT_REPORTED and snap.reason == "wiskey_unknown_command"
    assert [t for t, _ in f.frames] == [PREFIX + COMMAND], "one frame; no other command instead"
    sc.snapshot(object(), "u2")
    assert len(f.frames) == 1, "not asked again before FAIL_TTL_S"
    fake.clock["t"] += sc.FAIL_TTL_S + 1
    sc.snapshot(object(), "u3")
    assert len(f.frames) == 2


def test_a_ready_read_goes_once_on_the_closed_channel_and_is_cached(fake):
    marks = vec("firmware_replaced")["marks_before"]
    f = fake(answer=vec("restricted_reader")["result"], copy_stations=_copy_of({**marks, "example-b": ["synthetic-hik", "synthetic-fw-9"]}))
    first = sc.snapshot(object(), "u1")
    assert first.mode == sc.REPORTED and set(first.stations) == {"example-a", "example-b"} and not first.stale
    assert f.calls == [(sc.KEY, sc.CHANNEL)] and f.frames == [(PREFIX + COMMAND, {"parameters": {}})]
    for who in ("u2", "u3"):
        assert sc.snapshot(object(), who) is first
    assert len(f.frames) == 1, "one read serves every caller within the TTL"
    fake.clock["t"] += sc.TTL_S + 1
    sc.snapshot(object(), "u4")
    assert len(f.frames) == 2, "read again after the TTL"


def test_a_station_change_invalidates_the_cache(fake):
    f = fake(answer=vec("restricted_reader")["result"], copy_stations=_copy_of({"example-a": ["example-model", "demo-fw-1"]}))
    sc.snapshot(object(), "u1")
    f.copy = _copy_of({"example-a": ["example-model", "demo-fw-1"], "example-b": ["synthetic-hik", "synthetic-fw-9"]})
    sc.snapshot(object(), "u1")
    assert len(f.frames) == 2, "a station added"
    f.copy = _copy_of({"example-b": ["synthetic-hik", "synthetic-fw-9"]})
    sc.snapshot(object(), "u1")
    assert len(f.frames) == 3, "a station removed"
    sc.invalidate()
    sc.snapshot(object(), "u1")
    assert len(f.frames) == 4, "invalidate()"


def test_offline_station_keeps_its_last_verified_capabilities(fake):
    v = vec("offline_station")
    f = fake(answer=v["result"], copy_stations=_copy_of({"example-a": ["example-model", "demo-fw-1"]}))
    snap = sc.snapshot(object(), "u1")
    # the station goes offline: its technical part may be withheld - that is not a station change
    f.copy = [{"id": "example-a", "online": False, "technical": None}]
    again = sc.snapshot(object(), "u1")
    assert again is snap and len(f.frames) == 1
    assert sc.can(again.mode, again.stations["example-a"], "video")["allowed"], "offline shows only in health"
    # WisKey itself cannot be read for a while: the last verified stations stay, marked stale
    fake.clock["t"] += sc.TTL_S + 1
    f.state, f.refuse = "error", "timeout"
    stale = sc.snapshot(object(), "u1")
    assert stale.mode == sc.REPORTED and stale.stale and stale.reason == "timeout"
    assert stale.stations["example-a"] == snap.stations["example-a"]


def test_firmware_replaced_drops_the_old_entry_and_reads_the_new_one(fake):
    v = vec("firmware_replaced")
    f = fake(answer=v["before"], copy_stations=_copy_of(v["marks_before"]))
    before = sc.snapshot(object(), "u1")
    assert sc.can(before.mode, before.stations["example-a"], "video")["allowed"]
    # the overview shows the new firmware: the cache is invalidated at once (no TTL wait)
    f.copy, f.answer = _copy_of(v["marks_after"]), v["after"]
    after = sc.snapshot(object(), "u1")
    assert len(f.frames) == 2 and after.stations["example-a"]["firmware"] == "demo-fw-2"
    assert after.stations["example-a"]["checked_at"] == "2026-12-08T10:30:00Z"
    assert sc.can(after.mode, after.stations["example-a"], "video") == {"allowed": False, "reason": "unknown"}
    assert after.stations["example-a"]["relay_count"] is None and after.stations["example-a"]["event_types"] is None


def test_firmware_replaced_and_the_read_fails_never_keeps_the_old_entry(fake):
    v = vec("firmware_replaced")
    f = fake(answer=v["before"], copy_stations=_copy_of(v["marks_before"]))
    sc.snapshot(object(), "u1")
    f.copy, f.state, f.refuse = _copy_of(v["marks_after"]), "error", "timeout"
    snap = sc.snapshot(object(), "u1")
    assert "example-a" not in snap.stations and snap.mode == sc.UNAVAILABLE
    assert sc.can(snap.mode, snap.stations.get("example-a"), "video")["allowed"] is False


def test_a_failed_first_read_offers_nothing(fake):
    fake(state="ha_unavailable", refuse="session_ended")
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.UNAVAILABLE and snap.stations == {} and snap.reason == "session_ended"


def test_a_contract_mismatch_and_a_request_level_refusal_are_failures(fake):
    fake(answer={"stations": []})
    assert sc.snapshot(object(), "u1").reason == "contract_mismatch"
    sc.invalidate()
    fake(raise_api=ApiError(503, "intercom_unavailable", "x", details={"wiskey_code": "not_ready"}))
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.UNAVAILABLE and snap.reason == "not_ready"


def test_no_served_copy_offers_nothing_new_and_keeps_the_verified(fake):
    f = fake(answer=vec("offline_station")["result"], copy_stations=_copy_of({"example-a": ["example-model", "demo-fw-1"]}))
    sc.snapshot(object(), "u1")
    f.facts = None
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.UNAVAILABLE and snap.reason == "no_copy" and snap.stale and "example-a" in snap.stations
    assert len(f.frames) == 1


# ---------------------------------------------------------------- the route (restricted reader)

@pytest.fixture()
def app(settings, monkeypatch, station_scope, fake):  # noqa: F811
    from conftest import as_user, bind
    from fastapi.testclient import TestClient

    from smplwise.main import create_app

    v = vec("restricted_reader")
    f = fake(answer=v["result"], copy_stations=_copy_of({"example-a": ["example-model", "demo-fw-1"], "example-b": ["synthetic-hik", "synthetic-fw-9"]}))
    c = TestClient(create_app(settings))
    bind(c, settings, "root", "system_admin", "installation", "*")
    bind(c, settings, "sam", "site_admin", "installation", "*")
    station_scope.bind("dev-sam", "site_admin", "example-b", effect="deny")
    c.get("/api/v1/me", headers=as_user("vera"))
    station_scope.bind("dev-vera", "viewer", "elsewhere-z")  # access.read somewhere, on no station of the copy
    c.get("/api/v1/me", headers=as_user("gil"))
    station_scope.bind("dev-gil", "viewer", "example-a")  # access.read on the station only: not its technical part
    c.get("/api/v1/me", headers=as_user("kim"))  # no access.read anywhere
    return c, f


def test_route_restricted_reader_sees_only_his_stations_with_the_same_object(app):
    from conftest import as_user

    c, f = app
    root = c.get("/api/v1/access-control/station-capabilities", headers=as_user("root"))
    sam = c.get("/api/v1/access-control/station-capabilities", headers=as_user("sam"))
    assert root.status_code == 200 and sam.status_code == 200, (root.text, sam.text)
    r, s = root.json(), sam.json()
    assert r["mode"] == "reported" and [x["station_id"] for x in r["stations"]] == ["example-a", "example-b"]
    assert [x["station_id"] for x in s["stations"]] == ["example-a"], "a station denied on its chain is omitted"
    assert s["stations"][0] == r["stations"][0], "the object describes the station, not the reader"
    assert len(f.frames) == 1, "one read of WisKey serves both callers"


def test_route_reader_without_visible_stations_gets_an_empty_list_and_no_permission_is_403(app):
    from conftest import as_user

    c, _ = app
    vera = c.get("/api/v1/access-control/station-capabilities", headers=as_user("vera"))
    assert vera.status_code == 200 and vera.json()["stations"] == []
    assert c.get("/api/v1/access-control/station-capabilities", headers=as_user("kim")).status_code == 403


def test_route_finding9_model_and_firmware_only_at_the_technical_level(app):
    from conftest import as_user

    c, _ = app
    gil = c.get("/api/v1/access-control/station-capabilities", headers=as_user("gil"))
    root = c.get("/api/v1/access-control/station-capabilities", headers=as_user("root")).json()
    assert gil.status_code == 200, gil.text
    (a,) = gil.json()["stations"]
    assert a["station_id"] == "example-a" and a["model"] is None and a["firmware"] is None, "access.read only: no technical part"
    full = {x["station_id"]: x for x in root["stations"]}["example-a"]
    assert full["model"] and full["firmware"], "a system administrator sees them"
    assert {k: v for k, v in a.items() if k not in ("model", "firmware")} == {k: v for k, v in full.items() if k not in ("model", "firmware")}


def test_route_finding2_failed_first_read_keeps_the_door_and_the_switch_is_the_administrators(app):
    from conftest import as_user

    c, f = app
    f.state, f.refuse = "ha_unavailable", "session_ended"
    url = "/api/v1/access-control/station-capabilities"
    body = c.get(url, headers=as_user("root")).json()
    assert body["mode"] == "unavailable" and body["fallback"] is True and body["stations"] == []
    assert sc.can(body["mode"], None, "relays", index=1, fallback=body["fallback"])["allowed"], "the door button stays as before"
    # only a system administrator turns the switch off (a site administrator holds system.configure but is refused, audited)
    sam = c.patch("/api/v1/settings", json={"access.station_caps_only_when_read": "off"}, headers=as_user("sam"))
    assert sam.status_code == 403, sam.text
    assert c.patch("/api/v1/settings", json={"access.station_caps_only_when_read": "bad"}, headers=as_user("root")).status_code == 422
    ok = c.patch("/api/v1/settings", json={"access.station_caps_only_when_read": "off"}, headers=as_user("root"))
    assert ok.status_code == 200, ok.text
    strict = c.get(url, headers=as_user("root")).json()
    assert strict["mode"] == "unavailable" and strict["fallback"] is False
    assert not sc.can(strict["mode"], None, "relays", index=1, fallback=strict["fallback"])["allowed"]


def test_route_old_wiskey_answers_not_reported(app):
    from conftest import as_user

    c, f = app
    f.facts = {"version": "x", "min_client": None, "commands": ["overview"]}
    body = c.get("/api/v1/access-control/station-capabilities", headers=as_user("root")).json()
    assert body == {"mode": "not_reported", "reason": "not_listed", "fetched_at": None, "stale": False, "fallback": False, "stations": []}
    assert f.frames == []


# ---------------------------------------------------------------- review fixes (Fable 09.12): findings 2 and 9

def no_relay_document() -> dict[str, Any]:
    """A verified copy that says the Hikvision example station has no relay control (and no relay)."""
    raw = vec("restricted_reader")["result"]
    for st in raw["station_capabilities"]:
        if st["station_id"] == "example-b":
            st["relays"] = {"count": 0, "control": {"state": "unsupported", "source": "profile"}}
    return raw


def test_finding2_unavailable_without_a_verified_copy_keeps_the_door_as_before(fake):
    fake(state="ha_unavailable", refuse="session_ended")
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.UNAVAILABLE and snap.stations == {}
    body = sc.view(snap, lambda _sid: True)
    assert body["fallback"] is True, "the switch is on by default: capabilities are enforced only once read"
    for capability, index in (("relays", 1), ("relays", 2), ("talk", None), ("video", None)):
        assert sc.can(body["mode"], None, capability, index=index, fallback=body["fallback"]) == {"allowed": True, "reason": "not_read"}
    strict = sc.view(snap, lambda _sid: True, only_when_read_on=False)
    assert strict["fallback"] is False
    assert sc.can(strict["mode"], None, "relays", index=1, fallback=strict["fallback"]) == {"allowed": False, "reason": "not_read"}


def test_finding2_a_verified_copy_that_says_no_relay_hides_the_door_whatever_the_switch(fake):
    f = fake(answer=no_relay_document(), copy_stations=_copy_of({"example-b": ["synthetic-hik", "synthetic-fw-9"]}))
    snap = sc.snapshot(object(), "u1")
    for on in (True, False):
        body = sc.view(snap, lambda _sid: True, only_when_read_on=on)
        st = {x["station_id"]: x for x in body["stations"]}["example-b"]
        assert body["mode"] == "reported" and body["fallback"] is False
        assert sc.can(body["mode"], st, "relays", index=1, fallback=body["fallback"]) == {"allowed": False, "reason": "unsupported"}
    # the read fails later: the verified copy is kept (stale) and still enforced - never the legacy fallback
    fake.clock["t"] += sc.TTL_S + 1
    f.state, f.refuse = "error", "timeout"
    stale = sc.snapshot(object(), "u1")
    body = sc.view(stale, lambda _sid: True)
    assert stale.stale and body["mode"] == "reported" and body["fallback"] is False
    assert sc.can(body["mode"], stale.stations["example-b"], "relays", index=1, fallback=body["fallback"])["allowed"] is False


# ---------------------------------------------------------------- the frontend's copy (the same gate in the browser)

FRONTEND_FIXTURE = Path(__file__).resolve().parents[3] / "frontend" / "tests" / "fixtures" / "station_caps_2600.json"


def frontend_fixture() -> dict[str, Any]:
    """What the browser's gate (frontend/src/access-control/station-caps-logic.ts) is checked against: the route's answers for the
    vectors and the backend gate's verdict for every station, capability and relay index (tests/unit-station-caps-2600.spec.ts)."""
    replies: dict[str, Any] = {}
    for name in ("restricted_reader", "offline_station", "unknown_provider", "missing_field", "schema_version"):
        entry = sc.Snapshot(sc.REPORTED, None, sc.project(vec(name)["result"])["stations"], "2026-12-08T10:05:00Z")
        replies[name] = sc.view(entry, lambda _sid: True)
    v = vec("firmware_replaced")
    replies["firmware_replaced"] = sc.view(sc.Snapshot(sc.REPORTED, None, sc.project(v["after"])["stations"], "2026-12-08T10:35:00Z"), lambda _sid: True)
    replies["legacy_reader"] = sc.view(sc.Snapshot(sc.NOT_REPORTED, "not_listed"), lambda _sid: True)
    # review fixes (Fable 09.12, finding 2): `unavailable` with nothing verified before - the administrator's switch on (the default:
    # today's behaviour, `fallback` true) and off (strict: nothing offered)
    replies["unavailable"] = sc.view(sc.Snapshot(sc.UNAVAILABLE, "timeout"), lambda _sid: True)
    replies["unavailable_strict"] = sc.view(sc.Snapshot(sc.UNAVAILABLE, "timeout"), lambda _sid: True, only_when_read_on=False)
    no_relay = sc.project(no_relay_document())["stations"]
    replies["reported_no_relay"] = sc.view(sc.Snapshot(sc.REPORTED, None, no_relay, "2026-12-08T10:05:00Z"), lambda _sid: True)
    # STATION-AKUVOX-NO-ACCOUNT-2780: a report that says nothing about a Hikvision station's actions (the switch on and off), and a read
    # that failed while Arx knows one station is read only
    from test_station_actions_2780 import SITE

    silent = sc.project(copy.deepcopy(SITE))["stations"]
    for name, on in (("reported_no_actions", True), ("reported_no_actions_strict", False)):
        replies[name] = sc.view(sc.Snapshot(sc.REPORTED, None, silent, "2026-12-22T08:05:00Z"), lambda _sid: True, only_when_read_on=on, read_only={"entry-a"})
    replies["unavailable_read_only"] = sc.view(sc.Snapshot(sc.UNAVAILABLE, "timeout"), lambda _sid: True, read_only={"entry-a"}, known={"entry-a": "akuvox"})
    gates = []
    for name, reply in sorted(replies.items()):
        stations = {s["station_id"]: s for s in reply["stations"]}
        for sid in sorted(stations) + ["example-z"]:
            for capability in sc.CAPABILITIES:
                for index in ((None, 1, 2, 3) if capability == "relays" else (None,)):
                    got = sc.can(reply["mode"], stations.get(sid), capability, index=index, fallback=reply["fallback"])
                    gates.append({"reply": name, "station": sid, "capability": capability, "index": index, **got})
    return {"note": "GENERATED from tests/fixtures/station_caps_2600/vectors.json by tests/test_station_caps_2600.py (frontend_fixture)",
            "replies": replies, "gates": gates}


def test_the_frontend_fixture_is_the_backend_projection_and_gate():
    want = frontend_fixture()
    assert json.loads(FRONTEND_FIXTURE.read_text(encoding="utf-8")) == want, "regenerate: python -c 'import tests.test_station_caps_2600 as t; t.write_frontend_fixture()'"
    assert {g["reason"] for g in want["gates"]} == {None, *sc.REASONS, sc.R_PHASE}, "every reason is covered"


def write_frontend_fixture() -> None:
    FRONTEND_FIXTURE.write_text(json.dumps(frontend_fixture(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
