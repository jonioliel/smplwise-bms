"""NVR-PUSH-AUTOCONF-2620 (owner request 10.12): Arx sets a Provision-ISR recorder's alarm server itself
(POST /recorders/{id}/push-setup/apply, services/recorders/provision_push_apply.py) instead of the installer typing the values.

Covered: system administrators only, `confirm: true`, every refusal / the attempt / the outcome audited without the address, the port or
the token; the writes switch off = 409 and nothing sent; a v1 firmware refused before the Set; the address from the Supervisor (the
host interface that holds the recorder's address, else the primary one) and the add-on's mapped port; a manual address wins; inside the
add-on an unknown address or port is refused (never the container's); a url longer than the recorder's 60 is refused; a read-back
that differs answers `applied: false`; the token never reaches a log, an audit row or the answer; the events mode is reported, not
changed. Fake device only (tests/fixtures/fake_provision.py); nothing reaches a real recorder or Supervisor."""
from __future__ import annotations

import dataclasses
import json
import logging
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from smplwise.services import self_update
from smplwise.services.camera_discovery import ranges
from smplwise.services.recorders import provision_events as pe
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import provision_push_apply as ppa
from smplwise.services.recorders import registry

FIX = Path(__file__).resolve().parent / "fixtures"
sys.path.insert(0, str(FIX))
from fake_provision import FakeProvision, settings_for  # noqa: E402

APPLY = "/api/v1/recorders/nvr-1/push-setup/apply"
SETUP = "/api/v1/recorders/nvr-1/push-setup"
HOST = "192.0.2.40"
V2_APIS = ["GetDeviceInfo", "GetChannelList", "GetAlarmServerConfig", "SetAlarmServerConfig", "GetChannelInfo"]


@pytest.fixture()
def fake() -> FakeProvision:
    pisr.clear_auth_cache()
    f = FakeProvision()
    f.supported_apis = list(V2_APIS)  # a v2 firmware that lists the Set
    f.alarm_server_switch = False  # v2 form: switch, address, port, url, heartbeat
    return f


def _client(settings, fake, monkeypatch, **extra):
    from smplwise.main import create_app

    fake.install(monkeypatch)
    monkeypatch.setitem(registry.VENDORS, "provision_isr", pisr.ProvisionIsrAdapter)
    monkeypatch.setattr(self_update, "configured", lambda s: False)
    return TestClient(create_app(settings_for(settings, auth="basic", **extra)))


@pytest.fixture()
def app_on(settings, fake, monkeypatch):
    """The recorder's writes switch on (the legacy per-unit flag), a manual address."""
    with _client(settings, fake, monkeypatch, push_advertise_host=HOST, writes_enabled=True) as c:
        yield c


@pytest.fixture()
def app_off(settings, fake, monkeypatch):
    with _client(settings, fake, monkeypatch, push_advertise_host=HOST) as c:
        yield c


def _rows(settings, action: str = "recorder.push_setup.apply") -> list[dict]:
    from smplwise.db import Database

    with Database(settings.db_path).connection() as conn:
        return [dict(r) for r in conn.execute("SELECT actor_user_id, decision, resource_type, resource_id, reason, details_json FROM audit_log "
                                              "WHERE action = ? ORDER BY rowid", (action,)).fetchall()]


def _details(row: dict) -> dict:
    return json.loads(row["details_json"] or "{}") or {}


# ---------------------------------------------------------------------------------------------- the route: success

def test_an_administrator_configures_the_recorder_and_it_is_verified(app_on, fake, settings):
    r = app_on.post(APPLY, json={"confirm": True})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["applied"] is True and body["reason"] is None and body["recorder_id"] == "nvr-1"
    assert body["readback"] == {"address_configured": True, "address_matches": True, "port": 18091, "port_matches": True,
                                "heartbeat_enabled": True, "heartbeat_s": 30, "enabled": True, "path_supported": True, "path_matches": True}
    assert body["previous"] == {"configured": False, "port": 8010}
    assert body["heartbeat_s"] == 30 and body["advertise_source"] == "configured" and body["auth"] == "token"
    assert "no-store" in r.headers.get("cache-control", "")
    token = pe.push_token(settings_for(settings), "nvr-1")
    assert fake.alarm_server["addr"] == HOST and fake.alarm_server["url"] == f"/{token}/SendAlarmStatus" and fake.alarm_server["interval"] == 30
    assert fake.writes.count("SetAlarmServerConfig") == 1, "sent once, never retried"
    rows = _rows(settings)
    assert [(x["decision"], _details(x).get("stage")) for x in rows] == [("allowed", "attempt"), ("allowed", "outcome")]
    assert _details(rows[0]) == {"stage": "attempt", "host_source": "configured", "port_source": "default", "heartbeat_s": 30}
    assert _details(rows[1])["outcome"] == "applied" and _details(rows[1])["applied"] is True


def test_the_events_mode_is_reported_not_changed(settings, fake, monkeypatch):
    with _client(settings, fake, monkeypatch, push_advertise_host=HOST, writes_enabled=True) as c:
        body = c.post(APPLY, json={"confirm": True}).json()
        assert (body["event_mode"], body["event_mode_action"]) == ("poll", "set_push")
        conn = c.get("/api/v1/recorders/nvr-1/connection").json()
        assert (conn.get("extra") or {}).get("event_mode") in (None, "poll"), "the stored connection is untouched"
    pisr.clear_auth_cache()
    with _client(settings, fake, monkeypatch, push_advertise_host=HOST, writes_enabled=True, event_mode="push") as c:
        body = c.post(APPLY, json={"confirm": True}).json()
        assert (body["event_mode"], body["event_mode_action"]) == ("push", "none")


# ---------------------------------------------------------------------------------------------- the route: refusals

def test_a_delegated_configure_holder_is_refused_and_audited(app_on, fake, settings):
    from conftest import as_user
    from test_admin_gate_2438 import _bind, _configure_only_role

    from smplwise.db import Database

    app_on.get("/api/v1/me", headers=as_user("cfg"))
    with Database(settings.db_path).connection() as conn:
        _bind(conn, "user", "dev-cfg", _configure_only_role(conn))
    r = app_on.post(APPLY, json={"confirm": True}, headers=as_user("cfg"))
    assert r.status_code == 403 and r.json()["code"] == "not_system_admin", r.text
    assert fake.writes == [] and fake.set_alarm_bodies == []
    rows = _rows(settings)
    assert len(rows) == 1 and (rows[0]["actor_user_id"], rows[0]["decision"], rows[0]["resource_id"], rows[0]["reason"]) == (
        "dev-cfg", "denied", "nvr-1", "not_system_admin")


def test_confirm_is_required(app_on, fake, settings):
    for payload in ({}, {"confirm": False}, {"confirm": "yes"}, {"confirm": 1}):
        r = app_on.post(APPLY, json=payload)
        assert r.status_code == 422, (payload, r.text)
    assert fake.set_alarm_bodies == []
    assert _rows(settings)[0]["reason"] == "confirm_required"


def test_writes_off_is_409_with_a_reason_and_nothing_is_sent(app_off, fake, settings):
    r = app_off.post(APPLY, json={"confirm": True})
    assert r.status_code == 409 and r.json()["code"] == "nvr_writes_off", r.text
    assert r.json()["details"]["reason"] == "writes_off"
    assert fake.set_alarm_bodies == [] and "GetAlarmServerConfig" not in " ".join(fake.hits), "refused before any device call"
    rows = _rows(settings)
    assert [(x["decision"], x["reason"]) for x in rows] == [("denied", "nvr_writes_off")]
    # the push-setup read says so, for the button
    got = app_off.get(SETUP).json()
    assert got["writes_enabled"] is False and got["auto_configure"] == {"ready": False, "reason": "writes_off", "reasons": ["writes_off"]}


def test_the_writes_switch_turned_on_in_arx_allows_it(app_off, fake):
    r = app_off.patch("/api/v1/recorders/nvr-1/writes", json={"enabled": True, "confirm": True})
    assert r.status_code == 200 and r.json()["enabled"] is True, r.text
    assert app_off.get(SETUP).json()["auto_configure"] == {"ready": True, "reason": None, "reasons": []}
    assert app_off.post(APPLY, json={"confirm": True}).json()["applied"] is True
    app_off.patch("/api/v1/recorders/nvr-1/writes", json={"enabled": False})
    assert app_off.post(APPLY, json={"confirm": True}).status_code == 409


def test_a_v1_firmware_is_refused_before_the_set(app_on, fake, settings):
    fake.supported_apis = None  # v1: no GetSupportedAPIs
    fake.alarm_server_switch = None
    fake.shape = "live"  # the owner's 1.4.7 unit: address + port stub only
    pisr.clear_auth_cache()
    r = app_on.post(APPLY, json={"confirm": True})
    assert r.status_code == 409 and r.json()["code"] == "nvr_not_supported", r.text
    assert r.json()["details"]["reason"] == "v1_nvr_ipc_only"
    assert fake.set_alarm_bodies == [] and "SetAlarmServerConfig" not in fake.writes
    rows = _rows(settings)
    assert [(x["decision"], _details(x).get("stage"), x["reason"]) for x in rows] == [
        ("allowed", "attempt", None), ("denied", "outcome", "nvr_not_supported")]
    assert _details(rows[1]) == {"stage": "outcome", "outcome": "refused", "cause": "v1_nvr_ipc_only"}


def test_another_vendor_is_refused(client):
    r = client.post(APPLY, json={"confirm": True})
    assert r.status_code == 409 and r.json()["code"] == "nvr_not_supported"


def test_a_too_long_url_is_refused_before_anything_is_sent(app_on, fake, monkeypatch):
    monkeypatch.setattr(pe, "push_token", lambda s, rid: "a" * 50)
    r = app_on.post(APPLY, json={"confirm": True})
    assert r.status_code == 409 and r.json()["code"] == "push_path_too_long" and r.json()["details"]["reason"] == "path_too_long", r.text
    assert all("AlarmServer" not in h for h in fake.hits), "refused before any device call"
    assert fake.set_alarm_bodies == []


def test_a_readback_mismatch_answers_applied_false(app_on, fake, settings):
    # the device answers success but keeps its old configuration (a fixed answer to every GetAlarmServerConfig)
    fake.answers["GetAlarmServerConfig"] = (FIX / "provision_v2" / "nmc" / "alarm_server_config_v2.xml").read_text(encoding="utf-8")
    r = app_on.post(APPLY, json={"confirm": True})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["applied"] is False and body["reason"] == "readback_mismatch"
    assert body["readback"]["address_matches"] is False or body["readback"]["path_matches"] is False
    rows = _rows(settings)
    assert _details(rows[-1])["outcome"] == "mismatch" and _details(rows[-1])["applied"] is False


def test_a_failed_readback_after_the_set_is_an_unknown_outcome(app_on, fake, settings, monkeypatch):
    calls = {"n": 0}
    real = fake._GetAlarmServerConfig

    def flaky(request, ch):
        calls["n"] += 1
        if calls["n"] >= 2:
            raise __import__("httpx").ConnectError("gone")
        return real(request, ch)

    monkeypatch.setattr(fake, "_GetAlarmServerConfig", flaky)
    r = app_on.post(APPLY, json={"confirm": True})
    assert r.status_code == 503 and r.json()["code"] == "source_unavailable", r.text
    assert r.json()["details"]["outcome"] == "unknown"
    assert _details(_rows(settings)[-1])["outcome"] == "unknown"


def test_the_token_and_the_address_never_reach_a_log_an_audit_row_or_the_answer(app_on, fake, settings, caplog):
    token = pe.push_token(settings_for(settings), "nvr-1")
    with caplog.at_level(logging.DEBUG):
        r = app_on.post(APPLY, json={"confirm": True})
    assert r.status_code == 200 and fake.alarm_server["url"].startswith(f"/{token}/"), "the device got it"
    assert token not in r.text and HOST not in r.text
    logged = "\n".join(rec.getMessage() for rec in caplog.records)
    assert token not in logged and HOST not in logged
    assert any("provision push setup (nvr-1): applied=True" in rec.getMessage() for rec in caplog.records)
    audit_text = json.dumps(_rows(settings), ensure_ascii=False)
    assert token not in audit_text and HOST not in audit_text and "18091" not in audit_text


# ---------------------------------------------------------------------------------------------- the address

NETWORK_INFO = {"interfaces": [
    {"interface": "eth1", "enabled": True, "connected": True, "primary": False, "ipv4": {"address": ["10.20.0.5/24"]}},
    {"interface": "eth0", "enabled": True, "connected": True, "primary": True, "ipv4": {"address": ["192.168.50.10/24"]}},
    {"interface": "hassio", "enabled": True, "connected": True, "ipv4": {"address": ["172.30.32.1/23"]}},
]}


@pytest.fixture()
def supervisor(monkeypatch):
    """A Supervisor that answers the two allow-listed reads (host network, the add-on's own info: 18091/tcp -> 28091)."""
    calls: list[tuple[str, str]] = []
    state = {"network": {"18091/tcp": 28091}}

    def call(s, method, path, **kw):
        calls.append((method, path))
        if path == self_update.P_NETWORK_INFO:
            return self_update.Reply(kind="ok", status=200, data=NETWORK_INFO)
        if path == self_update.P_INFO:
            return self_update.Reply(kind="ok", status=200, data={"network": state["network"]})
        raise AssertionError(path)

    monkeypatch.setattr(self_update, "configured", lambda s: True)
    monkeypatch.setattr(self_update, "call", call)
    monkeypatch.setattr(ranges, "_CACHE", {})
    monkeypatch.setattr(pe, "_local_address_towards", lambda host: "172.30.33.7")  # the container's own address
    return types_ns(calls=calls, state=state)


def types_ns(**kw):
    import types

    return types.SimpleNamespace(**kw)


def _addon(settings, **extra):
    return dataclasses.replace(settings_for(settings, **extra), in_addon=True)


def test_inside_the_add_on_the_address_comes_from_the_supervisor(settings, supervisor):
    s = dataclasses.replace(_addon(settings), nvr_host="10.20.0.9")  # the recorder sits on eth1's network
    t = pe.push_target(s, "nvr-2")
    assert (t["host"], t["advertise_source"], t["port"], t["port_source"]) == ("10.20.0.5", "supervisor", 28091, "mapping")
    assert all(m == "GET" for m, _p in supervisor.calls), "reads only"
    # a recorder outside every host network (here: by name): the primary interface
    t = pe.push_target(_addon(settings), "nvr-2")
    assert (t["host"], t["advertise_source"]) == ("192.168.50.10", "supervisor")
    assert ppa.blocker(_addon(settings), "nvr-2", types_ns(writes_enabled=True))[0] is None


def test_a_manual_address_and_port_win_over_the_supervisor(settings, supervisor):
    t = pe.push_target(_addon(settings, push_advertise_host="192.0.2.77", push_advertise_port=19000), "nvr-2")
    assert (t["host"], t["advertise_source"], t["port"], t["port_source"]) == ("192.0.2.77", "configured", 19000, "configured")


def test_inside_the_add_on_an_unknown_address_or_port_is_refused(settings, supervisor, monkeypatch):
    on = types_ns(writes_enabled=True)
    supervisor.state["network"] = {"18091/tcp": None}  # the push port is not published
    assert ppa.blocker(_addon(settings), "nvr-2", on)[0] == "port_not_mapped"
    supervisor.state["network"] = {}
    assert ppa.blocker(_addon(settings), "nvr-2", on)[0] == "port_unknown"
    assert ppa.blocker(_addon(settings, push_advertise_port=28091), "nvr-2", on)[0] is None, "a port set by hand is enough"
    # no Supervisor answer: never the container's own address
    monkeypatch.setattr(ranges, "_CACHE", {})
    monkeypatch.setattr(self_update, "configured", lambda s: False)
    t = pe.push_target(_addon(settings, push_advertise_port=28091), "nvr-2")
    assert (t["host"], t["advertise_source"]) == (None, "unknown")
    reason, _t = ppa.blocker(_addon(settings, push_advertise_port=28091), "nvr-2", on)
    assert reason == "host_unknown"
    exc = ppa.refusal(reason)
    assert (exc.status, exc.code, exc.details["reason"]) == (409, "push_address_unknown", "host_unknown") and "ידנית" in exc.user_message
    assert ppa.blocker(_addon(settings, push_advertise_host="homeassistant.local", push_advertise_port=28091), "nvr-2", on)[0] == "host_unfit"


def test_outside_the_add_on_the_detected_address_is_used(settings, monkeypatch):
    monkeypatch.setattr(self_update, "configured", lambda s: False)
    monkeypatch.setattr(ranges, "_CACHE", {})
    monkeypatch.setattr(pe, "_local_address_towards", lambda host: "192.0.2.5")
    t = pe.push_target(settings_for(settings), "nvr-2")
    assert (t["host"], t["advertise_source"], t["port"], t["port_source"]) == ("192.0.2.5", "detected", 18091, "default")
    assert ppa.blocker(settings_for(settings), "nvr-2", types_ns(writes_enabled=True))[0] is None


def test_the_push_setup_read_reports_the_supervisor_source(settings, supervisor):
    got = pe.push_setup(_addon(settings), "nvr-2", writes_enabled=True)
    assert (got["host"], got["host_source"], got["port"], got["port_source"]) == ("192.168.50.10", "supervisor", 28091, "mapping")
    assert got["auto_configure"] == {"ready": True, "reason": None, "reasons": []} and got["writes_enabled"] is True


def test_the_primary_interface_comes_first():
    assert [str(i) for i in ranges.parse_network_info(NETWORK_INFO)] == ["192.168.50.10/24", "10.20.0.5/24"]
