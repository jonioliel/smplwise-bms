"""SITE-HANDOVER-2640, owner decision 2026-12-12 (CR-024 section 7.4): the equipment register keeps the serial Arx already reads from a
device on its read-only discovery paths - the Hikvision recorder (deviceInfo), the camera behind a Hikvision channel (InputProxy
sourceInputPortDescriptor) and the Provision-ISR recorder (GetDeviceInfo <sn>) - as "read from the device" with its read time. A typed
serial wins; clearing it falls back to the device's; forgetting the typed fields keeps the device's. The serial is never in the audit
log or in a log line, never in another answer, and the PDF switches per copy are unchanged. Fakes only, obviously fake serials only."""
from __future__ import annotations

import dataclasses
import json
import logging
import sys
from pathlib import Path

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.services import autosync
from smplwise.services import equipment_register as reg
from smplwise.services import site_handover as svc
from smplwise.services.recorders import provision_isr as pisr

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_devices import NVR_HOST, FakeDevices  # noqa: E402
from fake_provision import FakeProvision, settings_for  # noqa: E402

API = "/api/v1"
REC = "FAKESERIAL0001"
CAM1, CAM2 = "FAKESERIAL0101", "FAKESERIAL0102"
TYPED = "FAKESERIAL-TYPED-9"
ALL = (REC, CAM1, CAM2, TYPED)


@pytest.fixture()
def hik(settings, monkeypatch):
    f = FakeDevices()
    f.nvr["serial"] = REC
    f.nvr["serials"] = {1: CAM1, 2: CAM2}
    f.install(monkeypatch)
    for k in list(autosync.STATE):
        monkeypatch.setitem(autosync.STATE, k, None)
    monkeypatch.setattr(autosync, "RECORDER_STATE", {})
    s = dataclasses.replace(settings, nvr_host=NVR_HOST, nvr_user="viewer", nvr_password="Canary-Pw-Serial-1")
    from smplwise.main import create_app

    app = create_app(s)
    c = TestClient(app)
    c.headers.update(as_user("joni"))
    c.get(f"{API}/me")
    return {"fake": f, "app": app, "c": c, "db": Database(s.db_path), "settings": s}


def discover(env) -> dict:
    with env["db"].connection() as conn:
        return autosync.sync_cameras(env["settings"], conn, reason="manual")


def rows(db: Database) -> dict[tuple[str, str], dict]:
    with db.connection(mode="read") as conn:
        return {(r["device_kind"], r["device_id"]): dict(r) for r in conn.execute("SELECT * FROM equipment_register").fetchall()}


def camera_id(db: Database, channel: int) -> str:
    with db.connection(mode="read") as conn:
        return conn.execute("SELECT id FROM cameras WHERE recorder_id = 'nvr-1' AND channel = ?", (channel,)).fetchone()[0]


def audit_text(db: Database) -> str:
    with db.connection(mode="read") as conn:
        return json.dumps([dict(r) for r in conn.execute("SELECT * FROM audit_log").fetchall()], ensure_ascii=False)


def device(body: dict, kind: str, device_id: str) -> dict:
    return next(d for d in body["devices"] if d["kind"] == kind and d["device_id"] == device_id)


# ================================================================ read from the device (Hikvision)

def test_discovery_stores_the_recorder_and_camera_serials_read_from_the_device(hik, caplog):
    caplog.set_level(logging.DEBUG)
    answer = discover(hik)
    stored = rows(hik["db"])
    cam1, cam2 = camera_id(hik["db"], 1), camera_id(hik["db"], 2)
    assert stored[("recorder", "nvr-1")]["device_serial"] == REC and stored[("recorder", "nvr-1")]["device_serial_at"]
    assert stored[("camera", cam1)]["device_serial"] == CAM1 and stored[("camera", cam2)]["device_serial"] == CAM2
    assert all(r["serial"] is None and r["updated_at"] is None for r in stored.values()), "nothing was typed: no typed serial, no edit time"
    assert not any(s in json.dumps(answer) for s in ALL), "the discovery answer never carries a serial"
    assert not any(s in audit_text(hik["db"]) for s in ALL), "never in the audit log"
    assert not any(s in caplog.text for s in ALL), "never in a log line"
    body = hik["c"].get(f"{API}/equipment-register").json()
    rec = device(body, "recorder", "nvr-1")
    assert rec["serial"] == REC and rec["serial_source"] == "device" and rec["device_serial"] == REC and rec["typed_serial"] is None
    assert rec["device_serial_at"] == stored[("recorder", "nvr-1")]["device_serial_at"] and rec["updated_at"] is None
    assert device(body, "camera", cam1)["serial"] == CAM1 and device(body, "camera", cam1)["serial_source"] == "device"


def test_a_rediscovery_keeps_the_read_time_and_a_new_device_serial_replaces_it(hik):
    discover(hik)
    first = rows(hik["db"])[("recorder", "nvr-1")]
    discover(hik)
    assert rows(hik["db"])[("recorder", "nvr-1")] == first, "the same value within the refresh interval is not rewritten"
    with hik["db"].connection() as conn:
        conn.execute("UPDATE equipment_register SET device_serial_at = '2026-01-01T00:00:00Z' WHERE device_kind = 'recorder'")
    discover(hik)
    assert rows(hik["db"])[("recorder", "nvr-1")]["device_serial_at"] > "2026-01-01T00:00:00Z", "an old read time is refreshed"
    hik["fake"].nvr["serial"] = "FAKESERIAL0009"
    discover(hik)
    assert rows(hik["db"])[("recorder", "nvr-1")]["device_serial"] == "FAKESERIAL0009"
    hik["fake"].nvr["serial"] = None
    discover(hik)
    assert rows(hik["db"])[("recorder", "nvr-1")]["device_serial"] == "FAKESERIAL0009", "a device that stops reporting keeps the last read value"


def test_a_device_value_that_is_not_a_plain_serial_is_not_stored(hik):
    hik["fake"].nvr["serial"] = "X" * (reg.DEVICE_SERIAL_MAX + 1)
    hik["fake"].nvr["serials"] = {1: "   "}
    discover(hik)
    stored = rows(hik["db"])
    assert ("recorder", "nvr-1") not in stored and ("camera", camera_id(hik["db"], 1)) not in stored
    with hik["db"].connection() as conn:
        assert reg.note_device_serial(conn, "recorder", "nvr-1", "FAKE\x00SERIAL") is False
        assert reg.note_device_serial(conn, "nonsense", "nvr-1", REC) is False


# ================================================================ typed override and precedence

def test_a_typed_serial_wins_clearing_it_falls_back_and_forgetting_keeps_the_device_value(hik, caplog):
    caplog.set_level(logging.DEBUG)
    discover(hik)
    c, db = hik["c"], hik["db"]
    url = f"{API}/equipment-register/recorder/nvr-1"
    r = c.put(url, json={"serial": TYPED, "installed_on": "2026-12-01"})
    assert r.status_code == 200, r.text
    d = r.json()["device"]
    assert d["serial"] == TYPED and d["serial_source"] == "typed" and d["typed_serial"] == TYPED and d["device_serial"] == REC
    assert r.json()["changed"] == ["installed_on", "serial"]
    discover(hik)
    assert device(c.get(f"{API}/equipment-register").json(), "recorder", "nvr-1")["serial"] == TYPED, "a rediscovery never overwrites the typed value"
    r = c.put(url, json={"installed_on": "2026-12-01", "serial": ""})
    d = r.json()["device"]
    assert d["serial"] == REC and d["serial_source"] == "device" and d["typed_serial"] is None and r.json()["changed"] == ["serial"]
    r = c.put(url, json={})
    assert r.json()["changed"] == ["installed_on"]
    kept = rows(db)[("recorder", "nvr-1")]
    assert kept["device_serial"] == REC and kept["installed_on"] is None and kept["updated_at"] is None, "the device's value outlives the typed fields"
    assert device(c.get(f"{API}/equipment-register").json(), "recorder", "nvr-1")["serial_source"] == "device"
    audit = audit_text(db)
    assert not any(s in audit for s in ALL) and not any(s in caplog.text for s in ALL)
    with db.connection(mode="read") as conn:
        details = [json.loads(x[0]) for x in conn.execute("SELECT details_json FROM audit_log WHERE action = 'equipment_register.changed' ORDER BY id")]
    assert [x.get("serial") for x in details] == ["set", "cleared", None], "the audit says only that the typed serial changed"


def test_the_device_serial_is_answered_only_to_an_editor(hik):
    discover(hik)
    c, s = hik["c"], hik["settings"]
    bind(c, s, "sam", "site_admin", "installation", "*")
    body = c.get(f"{API}/equipment-register", headers=as_user("sam")).json()
    assert body["can_edit"] is False
    keys = {"serial", "serial_source", "typed_serial", "device_serial", "device_serial_at"}
    assert all(not (keys & set(d)) for d in body["devices"]) and not any(x in json.dumps(body) for x in ALL)
    for path in ("/recorders", "/cameras", "/reports/handover", "/health"):
        text = c.get(f"{API}{path}").text
        assert not any(x in text for x in ALL), f"no serial in {path}"


# ================================================================ the PDF: the switches per copy are unchanged

def test_the_device_serial_follows_the_copy_switches_in_the_pdf(hik):
    discover(hik)
    db, s = hik["db"], hik["settings"]
    with db.connection(mode="read") as conn:
        installer = svc.build(conn, s, lang="he", copy="installer", now_ts=1_765_500_000, register_rows=reg.for_report(conn, "he"))
        customer = svc.build(conn, s, lang="he", copy="customer", now_ts=1_765_500_000, register_rows=reg.for_report(conn, "he"))
    first = next(r for r in installer["register"] if r["device_id"] == "nvr-1")
    assert installer["options"]["serials"] is True and first["serial"] == REC and REC in svc.html_of(installer)
    assert customer["options"]["serials"] is False and not any(x in json.dumps(customer) for x in ALL) and REC not in svc.html_of(customer)
    assert customer["register"] == [], "a device whose only entry is a serial the copy hides is not printed as an empty row"


# ================================================================ Provision-ISR: GetDeviceInfo <sn>

def test_provision_discovery_stores_the_sn_but_the_adapter_answers_never_carry_it(settings, monkeypatch, caplog):
    caplog.set_level(logging.DEBUG)
    pisr.clear_auth_cache()
    fake = FakeProvision()
    fake.install(monkeypatch)
    for k in list(autosync.STATE):
        monkeypatch.setitem(autosync.STATE, k, None)
    monkeypatch.setattr(autosync, "RECORDER_STATE", {})
    s = settings_for(settings, auth="basic")
    from smplwise.main import create_app

    app = create_app(s)
    db = Database(s.db_path)
    with db.connection() as conn:
        answer = autosync.sync_cameras(app.state.settings, conn, reason="manual")
    assert rows(db)[("recorder", "nvr-1")]["device_serial"] == "FAKESERIAL0001"
    assert "FAKESERIAL0001" not in json.dumps(answer) and "FAKESERIAL0001" not in caplog.text
    assert "FAKESERIAL0001" not in audit_text(db)
    a = pisr.ProvisionIsrAdapter("nvr-1", s)
    info = a.device_info(refresh=True)
    assert "FAKESERIAL0001" not in json.dumps(info), "the cached device info (health, kind, capabilities) never holds the serial"
    assert a.device_serial() == "FAKESERIAL0001"
    assert fake.writes == [], "read-only"
