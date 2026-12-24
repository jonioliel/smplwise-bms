"""STATION-AKUVOX-NO-ACCOUNT-2780, part 2: only the actions a station really supports are offered.

1. The capabilities read is sent the way WisKey's contract asks for it: `{type, parameters: {}}` (rc.23 and later refuse a frame without
   the field, so the read never succeeded and every screen said "the capabilities could not be read").
2. The maker WisKey names on the station's own overview row counts for the read-only decision, on the server and on the screens, also
   while the capabilities were not read. A row without a maker (every Hikvision row today) changes nothing.
3. A report that says nothing about a Hikvision station's actions (WisKey rc.27: every action `unknown`) does not take its doors, talk
   and people away while the administrator's switch keeps today's behaviour; `unsupported` and the relay count still decide, the strict
   switch still hides, and `unknown` at a read-only maker still offers nothing.

WisKey is the scripted Home Assistant of tests/test_intercom.py; the documents have the SHAPE of rc.27's answer with made-up values."""
from __future__ import annotations

import copy
from typing import Any

import pytest
from conftest import as_user
from test_intercom import ACTIONS_OVERVIEW, _fresh_relays, actions_feed, audit_rows, env, feed, normal, ok, sent  # noqa: F401 - fixtures and the scripted HA

from smplwise.services import akuvox_readonly as ro
from smplwise.services import intercom_sync
from smplwise.services import wiskey_station_caps as sc

FRAME = "hikvision_intercom/" + sc.COMMAND
URL = "/api/v1/access-control/station-capabilities"
SWITCH = "access.station_caps_only_when_read"
ACTIONS = ("audio_receive", "talk", "relays", "writes_users", "writes_cards", "writes_pin", "writes_qr", "writes_schedules")
PHYSICAL = ("stations/test_unlock", "media/signal", "tts/start")
UNKNOWN = {"state": "unknown", "source": None}
SEEN = {"state": "supported", "source": "observed"}
NEVER = {"state": "unsupported", "source": "profile"}


def report(sid: str, provider: str, **over: Any) -> dict[str, Any]:
    """One station of rc.27's answer: the actions are all `unknown`, video and snapshot as observed."""
    doc: dict[str, Any] = {
        "schema_version": 1, "station_id": sid, "provider": provider, "model": "SYN-1", "firmware": "1.0", "checked_at": "2026-12-22T08:00:00Z",
        "video": dict(SEEN), "snapshot": dict(SEEN), "audio_receive": dict(UNKNOWN), "talk": dict(UNKNOWN),
        "relays": {"count": None, "control": dict(UNKNOWN)},
        "writes": {name: dict(UNKNOWN) for name in ("users", "cards", "pin", "qr", "schedules")},
        "events": {"state": dict(UNKNOWN), "types": None},
    }
    doc.update(over)
    return doc


SITE = {"station_capabilities": [report("entry-a", "akuvox", snapshot=dict(UNKNOWN), relays={"count": 2, "control": dict(NEVER)}, events={"state": dict(NEVER), "types": None}),
                                 report("entry-b", "hikvision"), report("entry-c", "hikvision")]}


def refused(msg: dict[str, Any], code: str) -> dict[str, Any]:
    return {"id": msg["id"], "type": "result", "success": False, "error": {"code": code, "message": code}}


def wiskey(feed: Any, *, answer: Any = SITE, commands: list[str] | None = None, maker: Any = "akuvox") -> tuple[list[Any], Any]:  # noqa: F811
    """A ready feed: entry-a's row names its maker (`maker`; None: the row has no such field), the others name none. The scripted WisKey
    keeps the contract: a capabilities frame whose fields are not exactly `parameters: {}` is refused `invalid_fields`. `answer`: the
    document, or a refusal code."""
    overview = copy.deepcopy(ACTIONS_OVERVIEW)
    overview["api"]["commands"] = commands or ["overview", "subscribe", "events/list", sc.COMMAND]
    if maker is not None:
        overview["stations"][0]["provider"] = maker

    def script(msg: dict[str, Any]) -> list[Any] | None:
        if msg["type"] == FRAME:
            if {k: v for k, v in msg.items() if k not in ("id", "type")} != {"parameters": {}}:
                return [refused(msg, "invalid_fields")]
            return [refused(msg, answer)] if isinstance(answer, str) else [ok(msg, copy.deepcopy(answer))]
        if msg["type"] == "hikvision_intercom/stations/test_unlock":
            return [ok(msg, {"accepted": True})]
        return None

    sc.invalidate()
    _app, fakes, c = actions_feed(feed, script, overview=overview)
    return fakes, c


def caps_of(c: Any) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    r = c.get(URL)
    assert r.status_code == 200, r.text
    body = r.json()
    return body, {s["station_id"]: s for s in body["stations"]}


def gate(body: dict[str, Any], st: dict[str, Any] | None, capability: str, index: int | None = None) -> dict[str, Any]:
    return sc.can(body["mode"], st, capability, index=index, fallback=body["fallback"])


# ---------------------------------------------------------------- 1. the frame

def test_the_read_is_sent_with_empty_parameters_and_succeeds(feed):  # noqa: F811
    fakes, c = wiskey(feed)
    body, stations = caps_of(c)
    [frame] = sent(fakes, sc.COMMAND)
    assert {k: v for k, v in frame.items() if k != "id"} == {"type": FRAME, "parameters": {}}
    assert (body["mode"], body["fallback"]) == ("reported", False) and set(stations) == {"entry-a", "entry-b", "entry-c"}


# ---------------------------------------------------------------- 2. the maker named on the station's row

@pytest.mark.parametrize("how", ["read_failed", "not_listed", "not_named"])
def test_an_akuvox_row_is_read_only_whatever_the_capabilities_say(feed, how):  # noqa: F811
    kw: dict[str, Any] = {"read_failed": {"answer": "timeout"}, "not_listed": {"commands": ["overview", "subscribe", "events/list"]},
                          "not_named": {"answer": {"station_capabilities": [report("entry-c", "hikvision")]}}}[how]
    fakes, c = wiskey(feed, **kw)
    body, stations = caps_of(c)
    assert body["mode"] == {"read_failed": "unavailable", "not_listed": "not_reported", "not_named": "reported"}[how]
    st = stations["entry-a"]
    assert st["read_only"] is True and st["provider"] == "akuvox"
    for capability in ACTIONS:
        assert gate(body, st, capability)["allowed"] is False, capability
    if how != "not_named":
        assert gate(body, st, "video")["allowed"] and gate(body, st, "snapshot")["allowed"], "its picture stays"
    for path, extra, action in (("release", {"confirmed": True}, "intercom.release"), ("call", {"command": "answer"}, "intercom.call"),
                                ("tts", {"engine_id": "tts.piper", "language": "he", "message": "בדיקה"}, "intercom.tts")):
        r = c.post(f"/api/v1/intercom/stations/entry-a/{path}", json=env(**extra), headers=as_user("sam"))
        assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, (path, r.text)
        assert [row["reason"] for row in audit_rows(feed[1], action, "refused")] == [ro.READ_ONLY_CODE]
    for kind in PHYSICAL:
        assert not sent(fakes, kind), kind


def test_a_caller_without_settings_knows_it_too(feed):  # noqa: F811
    _fakes, _c = wiskey(feed, answer="timeout")
    from smplwise.db import Database

    with Database(feed[1].db_path).connection(mode="read") as conn:
        assert ro.read_only_ids_conn(conn) == {"entry-a"}


@pytest.mark.parametrize("maker", ["Akuvox ", "vendor_x"])
def test_the_row_follows_the_same_allow_list(feed, maker):  # noqa: F811
    _fakes, c = wiskey(feed, answer="timeout", maker=maker)
    _body, stations = caps_of(c)
    assert stations["entry-a"]["read_only"] is True


@pytest.mark.parametrize("maker", [None, "hikvision", "", 7])
def test_a_row_without_a_maker_or_a_hikvision_row_is_unchanged(feed, maker):  # noqa: F811
    fakes, c = wiskey(feed, answer="timeout", maker=maker)
    body, stations = caps_of(c)
    assert stations == {} and body["fallback"] is True, "nothing is known, today's behaviour"
    r = c.post("/api/v1/intercom/stations/entry-a/release", json=env(confirmed=True), headers=as_user("sam"))
    assert r.status_code == 200, r.text
    assert len(sent(fakes, "stations/test_unlock")) == 1


def test_the_installation_switch_frees_an_akuvox_row(feed):  # noqa: F811
    fakes, c = wiskey(feed, answer="timeout")
    r = c.patch("/api/v1/settings", json={ro.AKUVOX_WRITES_KEY: "on"})
    assert r.status_code == 200, r.text
    _body, stations = caps_of(c)
    assert "entry-a" not in stations or stations["entry-a"]["read_only"] is False
    r = c.post("/api/v1/intercom/stations/entry-a/release", json=env(confirmed=True), headers=as_user("sam"))
    assert r.status_code == 200, r.text
    assert len(sent(fakes, "stations/test_unlock")) == 1


# ---------------------------------------------------------------- 3. a report that says nothing about the actions

def test_a_hikvision_station_keeps_its_actions_when_the_report_says_nothing_about_them(feed):  # noqa: F811
    fakes, c = wiskey(feed)
    body, stations = caps_of(c)
    st = stations["entry-c"]
    assert body["mode"] == "reported" and st["unknown_as_before"] is True and st["read_only"] is False
    for capability in ACTIONS:
        assert gate(body, st, capability) == {"allowed": True, "reason": "actions_not_reported"}, capability
    for index in (1, 2):
        assert gate(body, st, "relays", index)["allowed"], index
    assert gate(body, st, "video") == {"allowed": True, "reason": None}
    r = c.post("/api/v1/intercom/stations/entry-c/release", json=env(confirmed=True, lock=2), headers=as_user("sam"))
    assert r.status_code == 200 and len(sent(fakes, "stations/test_unlock")) == 1


def test_an_akuvox_station_in_the_same_report_offers_only_its_picture(feed):  # noqa: F811
    _fakes, c = wiskey(feed)
    body, stations = caps_of(c)
    st = stations["entry-a"]
    assert st["read_only"] is True and st["unknown_as_before"] is False
    assert gate(body, st, "video") == {"allowed": True, "reason": None}
    for capability in ACTIONS:
        assert gate(body, st, capability)["allowed"] is False, capability


def test_the_strict_switch_still_hides_what_is_unknown(feed):  # noqa: F811
    _fakes, c = wiskey(feed)
    assert c.patch("/api/v1/settings", json={SWITCH: "off"}).status_code == 200
    body, stations = caps_of(c)
    st = stations["entry-c"]
    assert st["unknown_as_before"] is False
    assert gate(body, st, "relays", 1) == {"allowed": False, "reason": "unknown"}


@pytest.mark.parametrize("over,capability,index,want", [
    ({"talk": NEVER}, "talk", None, {"allowed": False, "reason": "unsupported"}),
    ({"talk": NEVER}, "relays", 1, {"allowed": True, "reason": "actions_not_reported"}),
    ({"relays": {"count": 1, "control": UNKNOWN}}, "relays", 2, {"allowed": False, "reason": "relay_missing"}),
    ({"relays": {"count": 1, "control": UNKNOWN}}, "relays", 1, {"allowed": True, "reason": "actions_not_reported"}),
    ({"talk": SEEN}, "relays", 1, {"allowed": False, "reason": "unknown"}),  # it reports an action: the ordinary rule for all of them
    ({"schema_version": 2}, "relays", 1, {"allowed": False, "reason": "schema_unknown"}),
])
def test_what_the_report_does_say_still_decides(feed, over, capability, index, want):  # noqa: F811
    _fakes, c = wiskey(feed, answer={"station_capabilities": [report("entry-c", "hikvision", **copy.deepcopy(over))]})
    body, stations = caps_of(c)
    assert gate(body, stations["entry-c"], capability, index) == want


def test_the_feed_double_without_makers_changes_nothing(monkeypatch):
    """A feed that cannot say (a test double, a copy that went away) adds nothing and never raises."""
    class Bare:
        pass

    monkeypatch.setattr(intercom_sync, "SYNC", Bare())
    monkeypatch.setattr(sc, "snapshot", lambda *_a, **_k: sc.Snapshot(sc.UNAVAILABLE, "no_copy"))
    assert ro.read_only_ids(None) == frozenset()
