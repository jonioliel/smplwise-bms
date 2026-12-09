"""AKUVOX-READONLY-2610: an installed Akuvox station, read only, from WisKey's contracts alone (no device, no WisKey code).

The contracts (tests/fixtures/akuvox_readonly_2610/contract_r2.json is Arx's transcription; synthetic station data only):
- WisKey's station capabilities schema v1 r2 and its NINE vectors (legacy_reader, restricted_reader, offline_station, firmware_replaced,
  missing_field, unknown_state, unknown_source, unknown_provider, future_event), approved in Arx's unified reply of 09.12, section 4;
  plus Arx's own `missing_metadata` (that reply, 4.4: a missing firmware / checked_at reads as null, never an error);
- WisKey's event catalog v1 r2 (13 rows, three "not in v1" events, the card / PIN rule), approved in the same reply, section 3.

Proven here:
- the reader answers every vector exactly as the vector says (Arx's model turned back into the contract's shape);
- an Akuvox station is READ ONLY in this version: video, snapshot and events are offered when supported; door (relays), talk, listen,
  people / cards / PIN / QR / schedules writes are not offered even when WisKey reports them supported (`phase_not_approved`);
  an unknown capability stays `unknown` (the vectors' word), never a phase refusal;
- health is not part of the capabilities answer; the station's health source is named per provider;
- the server refuses every physical / write action at an Akuvox station (409 `intercom_station_read_only`, nothing sent, audited);
- Akuvox events are mapped into the timeline by the catalog: a type with no Akuvox source in the catalog, or a type the catalog does not
  know, is `unknown` (with authentication and result unknown); no card value of any provider leaves Arx, so the catalog's card rule
  (and "Akuvox passes no card or PIN") holds end to end;
- the browser gets the same answers (a generated fixture the node spec checks: frontend/tests/fixtures/akuvox_readonly_2610.json)."""
from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient
from intercom_station_scope import station_scope  # noqa: F401 - a fixture
from test_intercom import _fresh_relays, actions_feed, env, feed, ok, sent  # noqa: F401 - fixtures and the scripted HA

from smplwise.services import akuvox_readonly as ro
from smplwise.services import intercom_adapter as adapter
from smplwise.services import intercom_sync
from smplwise.services import wiskey_station_caps as sc

FIXTURE = json.loads((Path(__file__).parent / "fixtures" / "akuvox_readonly_2610" / "contract_r2.json").read_text(encoding="utf-8"))
VECTORS = FIXTURE["vectors"]
CATALOG = FIXTURE["catalog"]
NINE = ("legacy_reader", "restricted_reader", "offline_station", "firmware_replaced", "missing_field", "unknown_state", "unknown_source",
        "unknown_provider", "future_event")
WRITES = ("users", "cards", "pin", "qr", "schedules")


def vec(name: str) -> dict[str, Any]:
    return copy.deepcopy(VECTORS[name] if name in VECTORS else FIXTURE["arx_vectors"][name])


def contract_shape(st: dict[str, Any]) -> dict[str, Any]:
    """Arx's station model turned back into the contract's reader shape (what the vectors' `reader_result` holds)."""
    def cap(c: dict[str, Any]) -> dict[str, Any]:
        out = {"state": c["state"], "source": c["source"]}
        if c.get("requires_call") is not None:
            out["limits"] = {"requires_call": c["requires_call"]}
        return out

    caps = st["capabilities"]
    return {
        "schema_version": 1, "station_id": st["station_id"], "provider": st["provider"], "model": st["model"], "firmware": st["firmware"],
        "checked_at": st["checked_at"],
        **{k: cap(caps[k]) for k in ("video", "snapshot", "audio_receive", "talk")},
        "relays": {"count": st["relay_count"], "control": cap(caps["relays"])},
        "writes": {w: cap(caps[f"writes_{w}"]) for w in WRITES},
        "events": {"state": cap(caps["events"]), "types": st["event_types"]},
    }


def read_all(result: dict[str, Any]) -> list[dict[str, Any]]:
    return [contract_shape(s) for s in sc.project(result)["stations"].values()]


# ---------------------------------------------------------------- the contract as transcribed

def test_the_fixture_holds_the_nine_vectors_and_the_catalog_rows():
    assert tuple(VECTORS) == NINE, "WisKey's nine vectors, in the published order"
    assert FIXTURE["source"]["capabilities_vectors_sha256"] == "b7de841cda2f38a214bfa1846b8782edb6ba1d83ce019867542da36edfff1aad"
    assert FIXTURE["source"]["event_catalog_sha256"] == "2db943a751e6ea014af65103d5d5b6f0959588c13062f8914fde5f82eda52530"
    assert [r["event_type"] for r in CATALOG["rows"]] == list(sc.EVENT_TYPES_ORDER), "the reader's event types are the catalog's"
    text = json.dumps(FIXTURE)
    for private in ("host", ".invalid", "192.", "mac", "serial", "password", "token"):
        assert private not in text.lower(), f"synthetic data only: {private}"


# ---------------------------------------------------------------- the reader against the vectors

@pytest.mark.parametrize("name", ["missing_field", "unknown_state", "unknown_source", "unknown_provider", "future_event", "missing_metadata"])
def test_reader_answers_the_unknown_vectors_exactly(name):
    v = vec(name)
    assert read_all(v["input"]["result"]) == v["expected"]["reader_result"]["station_capabilities"]


def test_missing_metadata_reads_as_null_and_the_station_is_still_read():
    (st,) = sc.project(vec("missing_metadata")["input"]["result"])["stations"].values()
    assert st["model"] is None and st["firmware"] is None and st["checked_at"] is None
    assert st["provider"] == "akuvox" and st["read_only"] is True
    assert sc.can(sc.REPORTED, st, "events") == {"allowed": True, "reason": None}, "the rest of the station is still read"


def test_unknown_provider_keeps_its_name_and_offers_nothing():
    (st,) = sc.project(vec("unknown_provider")["input"]["result"])["stations"].values()
    # review fixes (Fable 09.12, finding 6): an allow-list - a provider that is not write approved is read only, an unknown one included
    assert st["provider"] == "example_next" and not st["provider_known"] and st["read_only"] is True and st["health_source"] is None
    for capability in sc.CAPABILITIES:
        assert sc.can(sc.REPORTED, st, capability) == {"allowed": False, "reason": "provider_unknown"}


def test_future_event_type_is_dropped_from_the_list():
    (st,) = sc.project(vec("future_event")["input"]["result"])["stations"].values()
    assert st["event_types"] == ["ring"]


# ---------------------------------------------------------------- restricted reader, offline, firmware, legacy (fake SYNC)

class FakeSync:
    def __init__(self, answer: Any, copy_stations: list[dict[str, Any]], commands: Any = ("overview", sc.COMMAND), refuse: str | None = None):
        self.facts: dict[str, Any] = {"version": "x", "min_client": None, "commands": list(commands)}
        self.answer, self.copy, self.refuse = answer, copy_stations, refuse
        self.frames: list[str] = []

    def api_facts(self, _settings: Any) -> dict[str, Any]:
        return dict(self.facts)

    def stations_superset(self, _settings: Any) -> dict[str, Any]:
        return {"stations": copy.deepcopy(self.copy)}

    def stations(self) -> list[dict[str, Any]]:
        return copy.deepcopy(self.copy)

    def command(self, _settings: Any, key: str, send: Any, project: Any, **_kw: Any) -> dict[str, Any]:
        import asyncio

        async def call(msg_type: str, **_kw: Any) -> Any:
            self.frames.append(msg_type)
            if self.refuse:
                return {"success": False, "error": {"code": self.refuse, "message": "Unknown command."}}
            return {"success": True, "result": copy.deepcopy(self.answer)}

        try:
            raw = asyncio.run(send(call))
        except sc.IntercomError as exc:
            return {"state": "unsupported" if exc.code == "unknown_command" else "error", "last_error": exc.code, key: None}
        return {"state": "ready", "last_error": None, "fetched_at": "2026-12-08T10:05:00Z", key: project(raw)}


def _marks(stations: dict[str, tuple[str, str]], online: bool = True) -> list[dict[str, Any]]:
    return [{"id": sid, "online": online, "technical": {"model": m, "firmware": f}} for sid, (m, f) in stations.items()]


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


@pytest.fixture()
def restricted_app(settings, station_scope, fake):  # noqa: F811
    v = vec("restricted_reader")
    f = fake(answer=v["expected"]["admin"], copy_stations=_marks({"example-a": ("example-model", "demo-fw-1"), "example-b": ("other", "fw")}))
    c = TestClient(__import__("smplwise.main", fromlist=["create_app"]).create_app(settings))
    bind(c, settings, "root", "system_admin", "installation", "*")
    c.get("/api/v1/me", headers=as_user("rita"))
    station_scope.bind("dev-rita", "viewer", "example-a")  # the restricted reader: one visible station
    c.get("/api/v1/me", headers=as_user("nora"))
    station_scope.bind("dev-nora", "viewer", "elsewhere-z")  # access.read somewhere, no visible station
    return c, f


def test_restricted_reader_vector_admin_and_restricted_get_the_same_object_none_visible_gets_nothing(restricted_app):
    c, f = restricted_app
    want = vec("restricted_reader")["expected"]
    got = {who: c.get("/api/v1/access-control/station-capabilities", headers=as_user(who)) for who in ("root", "rita", "nora")}
    assert all(r.status_code == 200 for r in got.values()), {k: r.text for k, r in got.items()}
    # the merge with release/2600-all (its review finding 9): a reader below the station's technical level gets model / firmware null
    untechnical = [{**s, "model": None, "firmware": None} for s in want["restricted"]["station_capabilities"]]
    assert [contract_shape(s) for s in got["root"].json()["stations"]] == want["admin"]["station_capabilities"]
    assert [contract_shape(s) for s in got["rita"].json()["stations"]] == untechnical, "rita"
    root_a = [s for s in got["root"].json()["stations"] if s["station_id"] == "example-a"]
    assert [{**s, "model": None, "firmware": None} for s in root_a] == got["rita"].json()["stations"], "the same object, technical part aside"
    assert got["nora"].json()["stations"] == want["none_visible"]["station_capabilities"] == []
    assert len(f.frames) == 1, "one read of WisKey serves every caller"
    st = got["rita"].json()["stations"][0]
    assert st["read_only"] is True and st["health_source"] == "akuvox_diagnostics_sensor"


def test_offline_station_vector_health_is_not_in_the_answer_and_the_last_verified_capabilities_stay(fake):
    v = vec("offline_station")
    f = fake(answer=v["expected"]["result"], copy_stations=_marks({"example-a": ("example-model", "demo-fw-1")}))
    snap = sc.snapshot(object(), "u1")
    f.copy = [{"id": "example-a", "online": False, "technical": None}]  # offline: the technical part may be withheld
    again = sc.snapshot(object(), "u1")
    assert again is snap and len(f.frames) == 1
    assert [contract_shape(s) for s in again.stations.values()] == [v["input"]["last_verified"]] == v["expected"]["result"]["station_capabilities"]
    st = again.stations["example-a"]
    assert v["expected"]["health_in_capabilities_result"] is False and "online" not in st and "health" not in st
    assert st["health_source"] == "akuvox_diagnostics_sensor", v["input"]["health"]["akuvox_source"]
    assert sc.HEALTH_SOURCES["hikvision"] == "hikvision_health_get", v["input"]["health"]["hikvision_source"]
    assert sc.can(again.mode, st, "video")["allowed"], "offline belongs to health only"


def test_firmware_replaced_vector_drops_the_old_entry_and_reads_unknown(fake):
    v = vec("firmware_replaced")
    before = {"station_capabilities": [v["input"]["last_verified"]]}
    f = fake(answer=before, copy_stations=_marks({"example-a": ("example-model", "demo-fw-1")}))
    first = sc.snapshot(object(), "u1")
    assert sc.can(first.mode, first.stations["example-a"], "video")["allowed"]
    f.copy, f.answer = _marks({"example-a": ("example-model", v["input"]["observed_firmware"])}), v["expected"]["result"]
    after = sc.snapshot(object(), "u1")
    assert len(f.frames) == 2, "the firmware change invalidated the cache at once"
    assert [contract_shape(s) for s in after.stations.values()] == v["expected"]["result"]["station_capabilities"]
    st = after.stations["example-a"]
    assert st["checked_at"] == v["input"]["evaluated_at_utc"]
    for capability in ("video", "snapshot", "events"):
        assert sc.can(after.mode, st, capability) == {"allowed": False, "reason": "unknown"}, capability


def test_legacy_reader_vector_unknown_command_is_not_reported_and_the_station_list_is_unchanged(fake):
    v = vec("legacy_reader")
    wire = v["expected"]["capabilities_wire_response"]
    assert wire["error"] == {"code": "unknown_command", "message": "Unknown command."} and wire["success"] is False
    f = fake(answer=None, copy_stations=[], refuse=wire["error"]["code"])
    snap = sc.snapshot(object(), "u1")
    assert snap.mode == sc.NOT_REPORTED and snap.reason == "wiskey_unknown_command" and f.frames == ["hikvision_intercom/" + sc.COMMAND]
    assert sc.can(snap.mode, None, "relays", index=1) == {"allowed": True, "reason": "not_reported"}, "today's behaviour"
    assert v["expected"]["stations_list_identical_before_after"] is True
    st = intercom_sync._station(v["expected"]["station"])  # noqa: SLF001 - the entry center's projection of stations/list
    assert st["id"] == "synthetic-station-1" and st["locks"] == [{"physical_index": 1, "name": None}] and "provider" not in st
    assert ro.read_only_refusal(object(), st["id"]) is None, "an old WisKey: no station is known to be read only"


# ---------------------------------------------------------------- the read-only phase gate

def _all_supported(provider: str) -> dict[str, Any]:
    st = vec("restricted_reader")["expected"]["admin"]["station_capabilities"][0]
    st["provider"] = provider
    full = {"state": "supported", "source": "observed"}
    for k in ("video", "snapshot", "audio_receive", "talk"):
        st[k] = dict(full)
    st["relays"] = {"count": 2, "control": dict(full)}
    st["writes"] = {w: dict(full) for w in WRITES}
    st["events"] = {"state": dict(full), "types": [r["event_type"] for r in CATALOG["rows"]]}
    return {"station_capabilities": [st]}


def test_akuvox_offers_video_snapshot_and_events_only_even_when_everything_is_reported_supported():
    (st,) = sc.project(_all_supported("akuvox"))["stations"].values()
    assert st["read_only"] is True and st["health_source"] == "akuvox_diagnostics_sensor"
    for capability in sc.CAPABILITIES:
        got = sc.can(sc.REPORTED, st, capability)
        if capability in sc.READ_ONLY_CAPABILITIES:
            assert got == {"allowed": True, "reason": None}, capability
        else:
            assert got == {"allowed": False, "reason": sc.R_PHASE}, capability
    for index in (1, 2, 3):
        assert sc.can(sc.REPORTED, st, "relays", index=index) == {"allowed": False, "reason": sc.R_PHASE}, "no door at all"
    assert sc.READ_ONLY_CAPABILITIES == frozenset({"video", "snapshot", "events"})


def test_the_same_report_from_hikvision_offers_everything():
    (st,) = sc.project(_all_supported("hikvision"))["stations"].values()
    assert st["read_only"] is False and st["health_source"] == "hikvision_health_get"
    assert all(sc.can(sc.REPORTED, st, c)["allowed"] for c in sc.CAPABILITIES)


def test_an_unknown_akuvox_capability_stays_unknown_not_a_phase_refusal():
    (st,) = sc.project(vec("restricted_reader")["expected"]["admin"])["stations"].values()
    assert sc.can(sc.REPORTED, st, "talk") == {"allowed": False, "reason": "unknown"}
    assert sc.can(sc.REPORTED, st, "snapshot") == {"allowed": False, "reason": "unknown"}
    assert sc.can(sc.REPORTED, st, "video") == {"allowed": True, "reason": None}


# ---------------------------------------------------------------- the server refuses actions at a read-only station

CAPS_OVERVIEW_COMMANDS = ["overview", "subscribe", "events/list", sc.COMMAND]


def _caps_doc() -> dict[str, Any]:
    """entry-a is an Akuvox station (WisKey even says its relay and talk are supported); entry-c is a Hikvision station."""
    akuvox = _all_supported("akuvox")["station_capabilities"][0]
    akuvox["station_id"] = "entry-a"
    hik = _all_supported("hikvision")["station_capabilities"][0]
    hik["station_id"] = "entry-c"
    return {"station_capabilities": [akuvox, hik]}


def _read_only_feed(feed, extra=None):  # noqa: F811
    from test_intercom import ACTIONS_OVERVIEW

    overview = copy.deepcopy(ACTIONS_OVERVIEW)
    overview["api"]["commands"] = CAPS_OVERVIEW_COMMANDS

    def answer(msg: dict[str, Any]) -> list[Any] | None:
        if msg["type"] == "hikvision_intercom/" + sc.COMMAND:
            return [ok(msg, _caps_doc())]
        if msg["type"] == "hikvision_intercom/stations/test_unlock":
            return [ok(msg, {"accepted": True})]
        return extra(msg) if extra else None

    sc.invalidate()
    return actions_feed(feed, answer, overview=overview)


PHYSICAL = ("stations/test_unlock", "media/signal", "tts/start")


def test_every_physical_action_at_an_akuvox_station_is_refused_unsent_and_audited(feed):  # noqa: F811
    from test_intercom import audit_rows

    _, fakes, c = _read_only_feed(feed)
    s = feed[1]
    requests = (
        ("/api/v1/intercom/stations/entry-a/release", env(confirmed=True), "intercom.release"),
        ("/api/v1/intercom/stations/entry-a/call", env(command="answer"), "intercom.call"),
        ("/api/v1/intercom/stations/entry-a/tts", env(engine_id="tts.piper", language="he", message="שלום"), "intercom.tts"),
    )
    for path, body, action in requests:
        r = c.post(path, json=body, headers=as_user("sam"))
        assert r.status_code == 409, (path, r.text)
        assert r.json()["code"] == "intercom_station_read_only" and r.json()["details"]["outcome"] == "not_sent", path
        [row] = audit_rows(s, action, "refused")
        assert row["reason"] == "intercom_station_read_only" and row["resource_id"] == "entry-a"
    for kind in PHYSICAL:
        assert not sent(fakes, kind), f"{kind} never reaches WisKey for a read-only station"
    for path in ("/api/v1/access-control/stations/entry-a/talk", "/api/v1/access-control/stations/entry-a/listen"):
        r = c.post(path, json={}, headers=as_user("sam"))
        assert r.status_code == 409 and r.json()["code"] == "intercom_station_read_only", (path, r.text)
    # the Hikvision station next to it is untouched
    r = c.post("/api/v1/intercom/stations/entry-c/release", json=env(confirmed=True, lock=2), headers=as_user("sam"))
    assert r.status_code == 200, r.text
    assert len(sent(fakes, "stations/test_unlock")) == 1
    assert len(sent(fakes, sc.COMMAND)) == 1, "one capabilities read served every check"


def test_a_station_capabilities_do_not_name_is_not_refused_as_read_only(feed):  # noqa: F811
    _, fakes, c = _read_only_feed(feed)
    r = c.post("/api/v1/intercom/stations/entry-b/release", json=env(confirmed=True), headers=as_user("sam"))
    assert r.json().get("code") != "intercom_station_read_only", "only a station WisKey names as Akuvox is read only"
    # review round 3 (M1): but this WisKey offers the read and does not name it - not read yet, refused retryably, nothing sent
    assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE and r.json()["details"]["outcome"] == "not_sent", r.text
    assert r.json()["details"]["retry_after_s"] == ro.NOT_READ_RETRY_S
    for path, body in (("/api/v1/intercom/stations/entry-b/call", env(command="answer")),
                       ("/api/v1/intercom/stations/entry-b/tts", env(engine_id="tts.piper", language="he", message="שלום"))):
        r = c.post(path, json=body, headers=as_user("sam"))
        assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE, (path, r.text)
    for kind in PHYSICAL:
        assert not sent(fakes, kind), kind


# ---------------------------------------------------------------- the timeline: the catalog's words, no card

ROWS = {r["event_type"]: r for r in CATALOG["rows"]}


def test_arx_catalog_is_the_published_catalog():
    assert set(ro.CATALOG) == set(ROWS)
    for t, row in ROWS.items():
        mine = ro.CATALOG[t]
        assert (mine.stage, mine.attempt, mine.final, mine.akuvox_source, mine.akuvox_state) == (
            row["stage"], row["attempt"], row["final"], tuple(row["akuvox_source"]) if row["akuvox_source"] else None, row["akuvox_state"]), t
    assert {r["event"] for r in CATALOG["not_in_v1"]} == set(ro.NOT_IN_V1)
    assert all(r.akuvox_state == "unknown" for r in ro.CATALOG.values()), "v1 r2: every Akuvox row is still unknown"


def _raw(event_type: str, **over: Any) -> dict[str, Any]:
    row = {"id": f"ev-{event_type}", "station_id": "entry-a", "timestamp": "2026-12-08T10:00:00Z", "received_at": "2026-12-08T10:00:01Z",
           "time_source": "device", "person_name": "Synthetic Person", "employee_no": "9001", "door": 1, "api_door": 1,
           "authentication": "card", "result": "granted", "event_type": event_type, "card": "•••• 5678", "pin": "4321",
           "recovered": False, "major": 5, "minor": 1, "source": "stream"}
    row.update(over)
    return row


@pytest.mark.parametrize("event_type", [r["event_type"] for r in CATALOG["rows"]] + ["future_event_type"])
def test_an_akuvox_event_is_mapped_by_the_catalog(event_type):
    projected = adapter.project_event(_raw(event_type))
    mapped = ro.map_event(projected, "akuvox")
    row = ROWS.get(event_type)
    if row is not None and row["akuvox_source"]:
        assert mapped["event_type"] == event_type
        assert mapped["authentication"] == projected["authentication"] and mapped["result"] == projected["result"]
    else:
        assert mapped["event_type"] == "unknown", "no Akuvox source in the catalog (or a type it does not know)"
        assert mapped["authentication"] == "unknown" and mapped["result"] == "unknown", "the catalog: an unmapped code is unknown / unknown"
    assert "card" not in mapped and "pin" not in mapped
    assert ro.map_event(mapped, "akuvox") == mapped, "idempotent"


def test_a_hikvision_or_unread_event_is_not_remapped():
    projected = adapter.project_event(_raw("attempt_limit", authentication="pin", result="denied"))
    for provider in ("hikvision", None):
        assert ro.map_event(projected, provider) == projected


@pytest.mark.parametrize("example", CATALOG["card_rule"]["examples"], ids=lambda e: f"{e['provider']}-{e['card']!r}"[:40])
def test_no_card_value_of_any_provider_leaves_arx(example):
    """The catalog's rule allows at most '••••' + the last four; Akuvox passes none. Arx shows no card at all (stricter)."""
    raw = _raw("access_granted", card=example["card"])
    projected = adapter.project_event(raw)
    mapped = ro.map_event(projected, example["provider"])
    text = json.dumps(mapped, ensure_ascii=False)
    assert "card" not in mapped and "••••" not in text
    card = example["card"]
    if isinstance(card, str) and len(card) >= 4:
        assert card[-4:] not in text, "not even the rule's last four"
    assert example["shown"] is None or example["shown"].startswith("••••"), "the rule itself never shows more than the last four"


def test_the_events_route_maps_akuvox_rows_and_leaks_no_card(feed):  # noqa: F811
    page = {"records": [_raw("attempt_limit", id="ev-1", authentication="pin", result="denied"), _raw("access_denied", id="ev-2", result="denied", card="12345678"),
                        _raw("ring", id="ev-3", station_id="entry-c", authentication="unknown", result="unknown")],
            "next": None, "retention_days": 30, "capacity": 5000, "membership_basis": None, "storage_failed": False, "stations": {}}

    def extra(msg: dict[str, Any]) -> list[Any] | None:
        return [ok(msg, copy.deepcopy(page))] if msg["type"] == "hikvision_intercom/events/list" else None

    _, _, c = _read_only_feed(feed, extra)
    c.get("/api/v1/access-control/station-capabilities", headers=as_user("sam"))  # the screens read the capabilities first
    r = c.get("/api/v1/access-control/events", headers=as_user("sam"))
    assert r.status_code == 200, r.text
    assert r.json()["events"] is not None, r.text
    records = {e["id"]: e for e in r.json()["events"]["records"]}
    assert (records["ev-1"]["event_type"], records["ev-1"]["authentication"], records["ev-1"]["result"]) == ("unknown", "unknown", "unknown")
    assert records["ev-2"]["event_type"] == "access_denied", "an Akuvox source exists for it"
    assert records["ev-3"]["event_type"] == "ring", "entry-c is a Hikvision station: unchanged"
    text = r.text
    for private in ('"card":', "5678", "••••", '"pin":', "4321"):  # a key, not the method word "card"
        assert private not in text, private


# ---------------------------------------------------------------- the browser's copy

FRONTEND_FIXTURE = Path(__file__).resolve().parents[3] / "frontend" / "tests" / "fixtures" / "akuvox_readonly_2610.json"


def frontend_fixture() -> dict[str, Any]:
    """What the browser is checked against (frontend/tests/unit-akuvox-readonly-2610.spec.ts): the route's answer for every vector,
    the backend gate's verdict per station and capability, the catalog, and the timeline mapping per catalog row and provider."""
    replies: dict[str, Any] = {}

    def reply(result: dict[str, Any]) -> dict[str, Any]:
        return sc.view(sc.Snapshot(sc.REPORTED, None, sc.project(result)["stations"], "2026-12-08T10:05:00Z"), lambda _sid: True)

    for name in NINE[1:] + ("missing_metadata",):
        v = vec(name)
        result = (v["expected"]["admin"] if name == "restricted_reader" else v["expected"]["result"] if name in ("offline_station", "firmware_replaced")
                  else v["input"]["result"])
        replies[name] = reply(result)
    replies["legacy_reader"] = sc.view(sc.Snapshot(sc.NOT_REPORTED, "wiskey_unknown_command"), lambda _sid: True)
    replies["akuvox_all_supported"] = reply(_all_supported("akuvox"))
    replies["hikvision_all_supported"] = reply(_all_supported("hikvision"))
    gates = []
    for name, rep in sorted(replies.items()):
        stations = {s["station_id"]: s for s in rep["stations"]}
        for sid in sorted(stations):
            for capability in sc.CAPABILITIES:
                for index in ((None, 1, 2) if capability == "relays" else (None,)):
                    gates.append({"reply": name, "station": sid, "capability": capability, "index": index,
                                  **sc.can(rep["mode"], stations.get(sid), capability, index=index)})
    timeline = []
    for event_type in [r["event_type"] for r in CATALOG["rows"]] + ["future_event_type"]:
        projected = adapter.project_event(_raw(event_type))
        for provider in ("akuvox", "hikvision", None):
            timeline.append({"provider": provider, "event": projected, "mapped": ro.map_event(projected, provider)})
    return {"note": "GENERATED by smplwise_vms/backend/tests/test_akuvox_readonly_2610.py (frontend_fixture) from tests/fixtures/akuvox_readonly_2610/contract_r2.json",
            "replies": replies, "gates": gates, "catalog": CATALOG, "timeline": timeline}


def test_the_frontend_fixture_is_the_backend_projection_gate_and_mapping():
    want = frontend_fixture()
    assert json.loads(FRONTEND_FIXTURE.read_text(encoding="utf-8")) == want, "regenerate: write_frontend_fixture()"
    assert sc.R_PHASE in {g["reason"] for g in want["gates"]}


def write_frontend_fixture() -> None:
    FRONTEND_FIXTURE.write_text(json.dumps(frontend_fixture(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
