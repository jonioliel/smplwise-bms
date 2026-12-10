"""AKUVOX-READONLY-2610, review round 3 (09.12), L1 and L5: the read-only guard hands the request's write lock on while a due capabilities
read runs (`akuvox_readonly._snapshot`, db.unlocked).

- L1 (probe b1 inverted): the hand-off commits and lets other writers in, so a twin request with the same `client_request_id` could pass
  its own duplicate check meanwhile. The command envelope (routers/access_control_command._envelope) registers its duplicate check and the
  guard runs it again once the lock is back: the request is refused `intercom_duplicate_command` and nothing is sent - the TTS
  announcement, the call signal, the door release and the door technical settings (which have no relay hold or cool-down of their own).
- L5 (probe b7 inverted): a guard called without `conn` inside such a request (the people writes, the capture confirm, the profiles apply)
  hands the registered write connection on too, instead of reading WisKey with the write gate held.

Fakes only; synthetic station ids; nothing reaches a real WisKey or station. Run with SW_WIRE_STRICT=1.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from conftest import as_user
from intercom_station_scope import station_scope  # noqa: F401 - a fixture
from test_akuvox_readonly_2610 import _read_only_feed
from test_intercom import _fresh_relays, env, feed, sent  # noqa: F401 - fixtures
from test_wiskey_door_tech import API as DT_API
from test_wiskey_door_tech import POLICY, wx  # noqa: F401 - wx is a fixture
from test_wiskey_door_tech import sent as dt_sent

from smplwise import db as dbm
from smplwise.audit import audit
from smplwise.db import Database
from smplwise.services import akuvox_readonly as ro
from smplwise.services import wiskey_station_caps as sc


@pytest.fixture()
def clean():
    sc._reset_for_tests()
    ro._reset_for_tests()
    yield
    ro.flush()
    sc._reset_for_tests()
    ro._reset_for_tests()


class _Who:
    def __init__(self, user_id: str) -> None:
        self.user_id = user_id


def _twin_during_the_read(monkeypatch: pytest.MonkeyPatch, settings: Any, action: str, user_id: str, crid: str, station: str) -> dict[str, Any]:
    """A due capabilities read; while it runs (the request's lock handed on) a twin request with the same client_request_id writes its
    attempt row. Returns what the read saw (`held`: whether the write gate was still held during it)."""
    seen: dict[str, Any] = {"reads": 0, "held": []}
    gate = dbm.gate_for(Path(settings.db_path))

    def snap(_s: Any, who: str = "") -> Any:
        seen["reads"] += 1
        seen["held"].append(bool(gate.state()["held"]))
        if seen["reads"] == 1:
            with Database(settings.db_path).connection(label="twin request") as w:
                audit(w, actor=_Who(user_id), action=action, decision="allowed", resource_type="intercom_station", resource_id=station,
                      details={"client_request_id": crid, "phase": "attempt"})
        return sc.Snapshot(sc.REPORTED, None, {station: {"station_id": station, "provider": "hikvision", "provider_known": True, "read_only": False}})

    monkeypatch.setattr(sc, "snapshot", snap)
    monkeypatch.setattr(sc, "due", lambda s: True)
    return seen


@pytest.mark.parametrize("path,body,action,kind", [
    ("/api/v1/intercom/stations/entry-c/tts", {"engine_id": "tts.piper", "language": "he", "message": "שלום"}, "intercom.tts", "tts/start"),
    ("/api/v1/intercom/stations/entry-c/call", {"command": "answer"}, "intercom.call", "media/signal"),
    ("/api/v1/intercom/stations/entry-c/release", {"confirmed": True, "lock": 2}, "intercom.release", "stations/test_unlock"),
], ids=["tts", "call_signal", "door_release"])
def test_l1_a_twin_that_lands_during_the_handed_on_read_is_refused_as_a_duplicate_and_nothing_is_sent(feed, monkeypatch, clean, path, body, action,  # noqa: F811
                                                                                                    kind):
    _, fakes, c = _read_only_feed(feed)
    s = feed[1]
    request = env(**body)
    seen = _twin_during_the_read(monkeypatch, s, action, "dev-sam", request["client_request_id"], "entry-c")
    r = c.post(path, json=request, headers=as_user("sam"))
    assert seen["reads"] >= 1 and seen["held"][0] is False, "the read ran with the request's write lock handed on"
    assert r.status_code == 409 and r.json()["code"] == "intercom_duplicate_command", r.text
    assert not sent(fakes, kind), f"{kind} was not sent a second time"


def test_l1_the_door_technical_write_is_refused_as_a_duplicate_after_the_handed_on_read(wx, monkeypatch, clean):  # noqa: F811
    fake, c, s, *_ = wx
    request = env(revision=0, policy=POLICY, confirmed=True)
    seen = _twin_during_the_read(monkeypatch, s, "intercom.door_hold_save", "dev-root", request["client_request_id"], "entry-a")
    r = c.post(f"{DT_API}/entry-a/doors/1/hold", json=request, headers=as_user("root"))
    assert seen["reads"] >= 1 and seen["held"][0] is False, "the read ran with the request's write lock handed on"
    assert r.status_code == 409 and r.json()["code"] == "intercom_duplicate_command", r.text
    assert not dt_sent(fake, "stations/technical_hold_save")


def test_l1_without_a_twin_the_request_goes_on_after_the_handed_on_read(wx, monkeypatch, clean):  # noqa: F811
    fake, c, s, *_ = wx
    seen: dict[str, Any] = {"held": []}
    gate = dbm.gate_for(Path(s.db_path))

    def snap(_s: Any, who: str = "") -> Any:
        seen["held"].append(bool(gate.state()["held"]))
        return sc.Snapshot(sc.REPORTED, None, {"entry-a": {"station_id": "entry-a", "provider": "hikvision", "provider_known": True, "read_only": False}})

    monkeypatch.setattr(sc, "snapshot", snap)
    monkeypatch.setattr(sc, "due", lambda _s: True)
    r = c.post(f"{DT_API}/entry-a/doors/1/hold", json=env(revision=0, policy=POLICY, confirmed=True), headers=as_user("root"))
    assert r.status_code == 200, r.text
    assert seen["held"] and seen["held"][0] is False
    assert len(dt_sent(fake, "stations/technical_hold_save")) == 1


def test_l5_a_guard_without_conn_inside_a_request_hands_the_registered_write_connection_on(settings, monkeypatch, clean):
    """Probe b7 inverted: the people-write guard (intercom_writes) inside a request whose envelope registered its write connection."""
    from smplwise.services import intercom_writes

    Database(settings.db_path).migrate()
    gate = dbm.gate_for(Path(settings.db_path))
    held: list[bool] = []
    rechecked: list[bool] = []

    def snap(_s: Any, who: str = "") -> Any:
        held.append(bool(gate.state()["held"]))
        return sc.Snapshot(sc.REPORTED, None, {"st-a": {"station_id": "st-a", "provider": "hikvision", "provider_known": True, "read_only": False}})

    monkeypatch.setattr(sc, "snapshot", snap)
    monkeypatch.setattr(sc, "due", lambda s: True)
    with Database(settings.db_path).connection() as conn:  # the request's write connection (get_conn)
        conn.execute("SELECT 1").fetchone()
        ro.after_handoff(conn, lambda: rechecked.append(True))  # what the command envelope registers
        assert intercom_writes._read_only_ids(settings) == frozenset()
        assert bool(gate.state()["held"]) is True, "the lock is taken back"
    assert held == [False], "the WisKey read ran with the write gate handed on"
    assert rechecked == [True], "and the request's duplicate check ran again afterwards"


def test_l5_a_registration_of_another_connection_is_never_used(settings, monkeypatch, clean):
    Database(settings.db_path).migrate()
    gate = dbm.gate_for(Path(settings.db_path))
    held: list[bool] = []

    def snap(_s: Any, who: str = "") -> Any:
        held.append(bool(gate.state()["held"]))
        return sc.Snapshot(sc.REPORTED, None, {})

    monkeypatch.setattr(sc, "snapshot", snap)
    monkeypatch.setattr(sc, "due", lambda s: True)
    with Database(settings.db_path).connection(mode="read") as other:
        ro.after_handoff(other, lambda: (_ for _ in ()).throw(AssertionError("never run for a read connection")))
        with Database(settings.db_path).connection() as conn:
            conn.execute("SELECT 1").fetchone()
            assert ro.read_only_ids(settings, conn=conn) == frozenset()  # the explicit connection wins; the registered one is not it
    assert held == [False]
