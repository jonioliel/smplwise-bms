"""DOOR-NAMES-AND-STALE-2800: a door opens only over a live WisKey session and with its copy of the stations - one rule in the one door
path (`open_door`) for both transports and every caller: the stations screen, a devices tile and an automation (a converted run).

A refusal reads the same in both transports, is audited for every caller, and comes before anything is signed. A live session opens,
also while an announcement plays and the refresh of the copy waits for it.

Fakes only: the feed's real code over a recorded socket, a fake bridge, synthetic stations. No WisKey, no station, no door."""
from __future__ import annotations

import asyncio
import json
import threading
from typing import Any

import pytest
from conftest import bind
from fake_trusted_bridge import FakeTrustedBridge
from starlette.requests import Request
from test_security_review_wxd_fixes import API, ENTRY, SIDE, _clean, _map_all, _release, _tile, door_world  # noqa: F401  (fixtures)

from smplwise.db import set_setting
from smplwise.rbac import Principal
from smplwise.routers import access_control
from smplwise.services import door_run_guard, intercom_sync, trusted_door

REAL = {name: getattr(intercom_sync.IntercomSync, name) for name in ("action", "served", "not_live")}
CALLERS = ("screen", "tile", "automation")
ENTRY_POINT = {"screen": ("wiskey_screen", None), "tile": ("devices_tile", None), "automation": ("run", "automation:8001")}
NOT_LIVE = ("ha_unavailable", "connecting", "error")  # the connection fell, is being made again, ended in an error


@pytest.fixture()
def doors(door_world, monkeypatch):
    """`door_world` with the feed's own rules back in place over a recorded socket, a bridge that offers the signed transport, and the
    signatures counted. `at(mode, state, deferred)` sets the transport and the session; `open(caller)` tries the door of the entrance."""
    c, db, sync = door_world["c"], door_world["db"], intercom_sync.SYNC
    monkeypatch.setattr(trusted_door, "MIN_BRIDGE_FOR_TRUSTED_PATH", "0.9.0")
    bridge = FakeTrustedBridge({ENTRY: [1], SIDE: [1]}).install(monkeypatch)
    with db.connection() as conn:
        set_setting(conn, "bridge.integration_version", "0.9.0")
    _map_all(c)
    bind(c, door_world["settings"], "dana", "door_opener", "installation", "*")
    signed: list[Any] = []
    sign = trusted_door.sign_message
    monkeypatch.setattr(trusted_door, "sign_message", lambda *a, **k: signed.append(a[1]) or sign(*a, **k))
    for name, real in REAL.items():
        monkeypatch.setattr(sync, name, real.__get__(sync))
    monkeypatch.setattr("smplwise.services.ha_client.configured", lambda _s: True)
    monkeypatch.setattr(sync, "_viewed", lambda: None)  # the recorded socket has no overview to give: nothing refetches it
    monkeypatch.setattr(sync, "_kick", lambda: None)
    loop = asyncio.new_event_loop()
    thread = threading.Thread(target=loop.run_forever, daemon=True)
    thread.start()
    frames: list[str] = []

    async def call(kind: str, **_fields: Any) -> dict[str, Any]:
        frames.append(kind)
        return {"success": True, "result": {"accepted": True}}

    def at(mode: str, state: str, deferred: str | None = None) -> None:
        assert c.put(f"{API}/doors/settings", json={"trusted_path": mode, "confirmed": True}).status_code == 200
        monkeypatch.setattr(sync, "_event_loop", loop)
        monkeypatch.setattr(sync, "_call", call if state == "ready" else None)
        monkeypatch.setattr(sync, "_deferred", deferred)
        monkeypatch.setattr(intercom_sync.STATE, "state", state)

    def by_automation() -> tuple[str, str | None]:
        request = Request({"type": "http", "method": "POST", "path": "/", "query_string": b"", "headers": [], "app": door_world["app"], "state": {}})
        plan = door_run_guard.RunPlan("automation", "8001", "r1", [door_run_guard.ConvertedDoor(ENTRY, 1, "lock.entrance")])
        with db.connection() as conn:
            (out,) = door_run_guard.open_plan_doors(request, conn, Principal("dev-dana", "dana", "dana", "dev"), plan, origin="automation:8001", op_id="op-1", dev_mode=True)
        return out["outcome"], out.get("message")

    def open_(caller: str) -> tuple[str, str | None]:
        """(`sent`, None), or the outcome of the refusal and the words the person reads."""
        access_control.RELAYS.clear()
        if caller == "automation":
            return by_automation()
        r = _release(c, ENTRY, "dana") if caller == "screen" else _tile(c, "lock.entrance", "dana")
        body = r.json()
        if r.status_code < 300:
            return "sent", None
        assert (r.status_code, body["code"]) == (503, "intercom_unavailable"), r.text
        return body["details"]["outcome"], body["user_message"]

    def audited() -> list[dict[str, Any]]:
        with db.connection(mode="read") as conn:
            return [{"decision": r[0], "reason": r[1], **json.loads(r[2])} for r in
                    conn.execute("SELECT decision, reason, details_json FROM audit_log WHERE action = 'intercom.release' ORDER BY id")]

    yield {"at": at, "open": open_, "audited": audited, "signed": signed, "bridge": bridge, "frames": frames}
    loop.call_soon_threadsafe(loop.stop)
    thread.join(5)
    loop.close()


@pytest.mark.parametrize("state", NOT_LIVE)
@pytest.mark.parametrize("caller", CALLERS)
def test_without_a_live_session_no_door_opens_and_nothing_is_signed(doors, caller, state):
    said = {}
    for mode in ("on", "off"):
        doors["at"](mode, state)
        before = len(doors["audited"]())
        outcome, said[mode] = doors["open"](caller)
        assert outcome == "not_sent", (mode, outcome, said[mode])
        rows = doors["audited"]()[before:]
        assert [(r["decision"], r["reason"], r["phase"], r["outcome"]) for r in rows] == [("denied", "intercom_unavailable", "refused", "not_sent")], (mode, rows)
        assert (rows[0]["entry_point"], rows[0].get("origin")) == ENTRY_POINT[caller] and rows[0]["mode"] == ("signed" if mode == "on" else "interim")
    assert said["on"] == said["off"] == f"הפקודה לא נשלחה: {intercom_sync.NOT_SENT_REASONS[state]}."
    assert doors["signed"] == [] and doors["bridge"].opens() == [] and doors["frames"] == []


@pytest.mark.parametrize("deferred", [None, "timeout"], ids=["live", "during an announcement"])
@pytest.mark.parametrize("caller", CALLERS)
def test_a_live_session_opens_also_while_an_announcement_plays(doors, caller, deferred):
    doors["at"]("on", "ready", deferred)
    assert doors["open"](caller) == ("sent", None)
    assert doors["signed"] == ["door_open"] and len(doors["bridge"].opens()) == 1 and doors["frames"] == []
    doors["at"]("off", "ready", deferred)
    assert doors["open"](caller) == ("sent", None)
    assert len(doors["signed"]) == 1 and len(doors["bridge"].opens()) == 1 and [f.rsplit("/", 1)[-1] for f in doors["frames"]] == ["test_unlock"]


@pytest.mark.parametrize("caller", CALLERS)
def test_a_live_session_without_a_copy_of_the_stations_opens_nothing(doors, caller, monkeypatch):
    for mode in ("on", "off"):
        doors["at"](mode, "ready")
        with intercom_sync.SYNC._cache_lock:
            monkeypatch.setattr(intercom_sync.SYNC, "_cache", None)
        assert doors["open"](caller)[0] == "not_sent", mode
    assert doors["signed"] == [] and doors["bridge"].opens() == [] and doors["frames"] == []
