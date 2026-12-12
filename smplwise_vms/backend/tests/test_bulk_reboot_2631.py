"""BULK-REBOOT-2631 (owner request 11.12): reboot every camera of one recorder, and reboot the recorder, for Hikvision and Provision-ISR.

Fakes only (a MockTransport Hikvision NVR, tests/fixtures/fake_provision.py); nothing reaches a real recorder or camera. Covered: the
CAMERA-REBOOT-2407 request per camera through the NVR, staggered (fake clock) with at most `concurrency` in flight; honest per-camera
results (sent / refused / not_sent / timeout / unknown) and never a retry; the writes switch (refused before anything, and a switch
turned off mid-job halts the rest); the sensitive permission at installation and camera scope; `confirm` / `expected_count`; one job per
recorder (409), the single camera reboot and both recorder reboot routes refused while it runs; stop; an audit row per request and per
camera; the change-log rows (batch id); the recorder reboot of both vendors (Provision `POST /Reboot` behind its switch and its API
list, an unknown outcome when the link drops); the bounded "rebooting" window in the notification passes."""
from __future__ import annotations

import dataclasses
import datetime as dt
import json
import sqlite3
import sys
import threading
import time
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.services import bulk_reboot, camera_reboot, nvr_system, reboot_window

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import FakeProvision, settings_for  # noqa: E402

OK = '<?xml version="1.0" encoding="UTF-8" ?><ResponseStatus><statusCode>1</statusCode><statusString>OK</statusString><subStatusCode>ok</subStatusCode></ResponseStatus>'
NOT_SUPPORT = '<?xml version="1.0" encoding="UTF-8" ?><ResponseStatus><statusCode>4</statusCode><statusString>Invalid Operation</statusString><subStatusCode>notSupport</subStatusCode></ResponseStatus>'
BASE = "/api/v1/recorders/nvr-1"


class FakeNvr:
    """A Hikvision NVR answering the camera reboot (per channel: an answer, or an exception to raise) and the recorder reboot. `gate`
    (an Event) holds every camera request until it is set; `clock` is the fake clock the stagger advances."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.requests: list[tuple[str, str]] = []
        self.answers: dict[int, tuple[int, str] | Exception] = {}
        self.gate: threading.Event | None = None
        self.in_flight = 0
        self.max_in_flight = 0
        self.clock = 0.0
        self.sent_at: dict[int, float] = {}

    def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/ISAPI/System/reboot":
            with self.lock:
                self.requests.append((request.method, path))
            return httpx.Response(200, text=OK)
        if not path.endswith("/reboot"):
            return httpx.Response(404)
        ch = int(path.split("/")[-2])
        with self.lock:
            self.requests.append((request.method, path))
            self.sent_at.setdefault(ch, self.clock)
            self.in_flight += 1
            self.max_in_flight = max(self.max_in_flight, self.in_flight)
        try:
            if self.gate is not None:
                assert self.gate.wait(10), "the test never opened the gate"
            answer = self.answers.get(ch, (200, OK))
            if isinstance(answer, Exception):
                raise answer
            status, text = answer
            return httpx.Response(status, text=text)
        finally:
            with self.lock:
                self.in_flight -= 1

    def client(self, _settings=None, timeout: float = 8.0) -> httpx.Client:
        return httpx.Client(transport=httpx.MockTransport(self.handler), base_url="http://nvr")

    def camera_requests(self) -> list[tuple[str, str]]:
        with self.lock:
            return [r for r in self.requests if r[1] != "/ISAPI/System/reboot"]


@pytest.fixture()
def fake(monkeypatch) -> FakeNvr:
    f = FakeNvr()
    monkeypatch.setattr(camera_reboot, "_client", f.client)
    monkeypatch.setattr(nvr_system, "_client", f.client)
    return f


@pytest.fixture()
def waits(monkeypatch, fake) -> list[float]:
    """The fake clock of the stagger: each pause waits until the previous camera's request reached the NVR (so the order is
    deterministic), then advances the clock by the pause instead of sleeping."""
    seen: list[float] = []

    def fake_wait(event: threading.Event, seconds: float) -> bool:
        end = time.monotonic() + 5
        while len(fake.camera_requests()) < len(seen) + 1 and time.monotonic() < end and not event.is_set():
            time.sleep(0.005)
        seen.append(seconds)
        fake.clock += seconds
        return event.is_set()

    monkeypatch.setattr(bulk_reboot, "_wait", fake_wait)
    return seen


@pytest.fixture()
def app(settings, fake, waits):
    with TestClient(create_app(settings)) as c:
        yield c
    bulk_reboot.wait_idle(10)


def _cams(c: TestClient, n: int, first: int = 1) -> list[dict]:
    return [c.post("/api/v1/cameras", json={"channel": ch, "alias": f"מצלמה {ch}"}).json() for ch in range(first, first + n)]


def _start(c: TestClient, headers: dict | None = None, **body) -> httpx.Response:
    return c.post(f"{BASE}/reboot-cameras", json={"confirm": True, **body}, headers=headers or {})


def _done(c: TestClient, job_id: str) -> dict:
    assert bulk_reboot.wait_idle(10), "the job ended"
    return c.get(f"{BASE}/reboot-cameras/{job_id}").json()


def _db(settings) -> sqlite3.Connection:
    conn = sqlite3.connect(settings.db_path)
    conn.row_factory = sqlite3.Row
    return conn


def _audit(settings, kind: str) -> list[dict]:
    with _db(settings) as db:
        rows = db.execute("SELECT decision, reason, resource_type, resource_id, details_json FROM audit_log WHERE action = 'nvr.write' ORDER BY id").fetchall()
    out = []
    for r in rows:
        d = json.loads(r["details_json"] or "{}")
        if d.get("kind") == kind:
            out.append({**dict(r), "details": d})
    return out


def _role(c: TestClient, settings, user: str, sensitive: list[str], scope: tuple[str, str] = ("installation", "*")) -> dict[str, str]:
    role = c.post("/api/v1/access/roles", json={"name": f"אתחול {user}", "description": "", "permissions": ["map.read", "video.live"], "sensitive": sensitive}).json()
    bind(c, settings, user, role["id"], *scope)
    return as_user(user)


# ------------------------------------------------------------------------------------------------ Hikvision: the bulk camera job

def test_every_camera_is_sent_staggered_recorded_and_audited(settings, app, fake, waits):
    c = app
    cams = _cams(c, 5)
    st = c.get(f"{BASE}/reboot").json()
    assert st["vendor"] == "hikvision" and st["writes_enabled"] is True
    assert st["cameras"]["supported"] and st["cameras"]["can_start"] and st["cameras"]["count"] == 5 and st["cameras"]["reason"] is None
    assert st["cameras"]["evidence"] == "legacy" and st["cameras"]["verified_on_device"] is False, "honest: never executed on a real unit by Arx"
    assert st["recorder"]["supported"] and st["recorder"]["can_reboot"] and st["job"] is None
    r = _start(c, expected_count=5)
    assert r.status_code == 202, r.text
    job = _done(c, r.json()["id"])
    assert job["state"] == "done" and job["total"] == 5 and job["counts"]["sent"] == 5 and job["concurrency"] == 4 and job["stagger_s"] == 3.0
    assert [i["result"] for i in job["items"]] == ["sent"] * 5 and all(i["method"] == "GET" for i in job["items"])
    assert sorted(fake.camera_requests()) == sorted(("GET", camera_reboot.reboot_path(ch)) for ch in range(1, 6)), "one request per camera, the legacy shape"
    # the stagger: a pause of stagger_s between two sends, on the fake clock
    assert waits == [3.0] * 4
    assert [fake.sent_at[ch] for ch in range(1, 6)] == [0.0, 3.0, 6.0, 9.0, 12.0]
    with _db(settings) as db:
        rows = db.execute("SELECT camera_id, status, batch_id, batch_index, kind, permission, target FROM nvr_changes WHERE kind = 'camera_reboot' ORDER BY batch_index").fetchall()
    assert [r["camera_id"] for r in rows] == [x["id"] for x in cams] and {r["status"] for r in rows} == {"applied"}
    assert {r["batch_id"] for r in rows} == {job["id"]} and [r["batch_index"] for r in rows] == list(range(5))
    assert {r["permission"] for r in rows} == {"nvr.camera.reboot"}
    per_camera = _audit(settings, "camera_reboot")
    assert len(per_camera) == 5 and {a["decision"] for a in per_camera} == {"allowed"} and {a["details"]["batch_id"] for a in per_camera} == {job["id"]}
    assert {a["details"]["result"] for a in per_camera} == {"sent"}
    phases = [a["details"]["phase"] for a in _audit(settings, "camera_reboot_bulk")]
    assert phases == ["start", "end"]
    end = _audit(settings, "camera_reboot_bulk")[-1]["details"]
    assert end["counts"]["sent"] == 5 and end["state"] == "done"
    # the screen's view: the last job, every camera in its cooldown now
    st = c.get(f"{BASE}/reboot").json()
    assert st["job"]["id"] == job["id"] and st["cameras"]["cooling"] == 5
    # the bulk rows do not count against the single reboot's per-user limit (a camera added later can still be rebooted alone)
    (late,) = _cams(c, 1, first=9)
    assert c.post(f"/api/v1/cameras/{late['id']}/reboot", json={"confirm": True}).status_code == 201


def test_partial_failure_timeouts_and_unknown_are_reported_honestly(settings, app, fake):
    c = app
    _cams(c, 6)
    fake.answers = {
        2: (403, NOT_SUPPORT),  # GET and the one PUT refused: refused, never retried further
        3: httpx.ReadTimeout("no answer in time"),  # left, no answer: timeout (unknown outcome)
        4: httpx.ConnectError("refused"),  # never left: not sent
        5: httpx.RemoteProtocolError("dropped"),  # left, link dropped: unknown
        6: (500, ""),  # a 5xx after sending: unknown
    }
    job = _done(c, _start(c).json()["id"])
    by_ch = {i["channel"]: i for i in job["items"]}
    assert by_ch[1]["result"] == "sent"
    assert by_ch[2]["result"] == "refused" and by_ch[2]["reason"] == "nvr_not_supported"
    assert by_ch[3]["result"] == "timeout"
    assert by_ch[4]["result"] == "not_sent" and by_ch[4]["reason"] == "recorder_unreachable"
    assert by_ch[5]["result"] == "unknown"
    assert by_ch[6]["result"] == "unknown"
    assert job["counts"] == {"queued": 0, "sending": 0, "sent": 1, "refused": 1, "not_sent": 1, "timeout": 1, "unknown": 2}
    paths = [p for _m, p in fake.camera_requests()]
    assert paths.count(camera_reboot.reboot_path(2)) == 2, "GET, then the documented PUT once"
    assert all(paths.count(camera_reboot.reboot_path(ch)) == 1 for ch in (1, 3, 4, 5, 6)), "never retried"
    with _db(settings) as db:
        status = {r["target"]: r["status"] for r in db.execute("SELECT target, status FROM nvr_changes WHERE kind = 'camera_reboot'")}
    assert status == {"camera-1": "applied", "camera-2": "failed", "camera-3": "unknown", "camera-4": "failed", "camera-5": "unknown", "camera-6": "unknown"}
    # an unknown outcome holds the camera's cooldown like a delivered command; a refusal does not
    st = c.get(f"{BASE}/reboot").json()
    assert st["cameras"]["cooling"] == 4


def test_at_most_concurrency_commands_in_flight(settings, app, fake):
    c = app
    _cams(c, 5)
    fake.gate = threading.Event()
    job_id = _start(c, concurrency=2, stagger_s=1).json()["id"]
    end = time.monotonic() + 5
    while fake.in_flight < 2 and time.monotonic() < end:
        time.sleep(0.01)
    time.sleep(0.3)
    assert fake.in_flight == 2 and len(fake.camera_requests()) == 2, "the third camera waits for a free slot"
    fake.gate.set()
    job = _done(c, job_id)
    assert job["counts"]["sent"] == 5 and fake.max_in_flight == 2


def test_limits_of_the_request_body(settings, app, fake):
    c = app
    _cams(c, 2)
    for body in ({"concurrency": 0}, {"concurrency": bulk_reboot.CONCURRENCY_MAX + 1}, {"stagger_s": 0.5}, {"stagger_s": 61}, {"surprise": 1}, {"confirm": "yes"}):
        r = c.post(f"{BASE}/reboot-cameras", json={"confirm": True, **body})
        assert r.status_code == 422, (body, r.text)
    r = c.post(f"{BASE}/reboot-cameras", json={})
    assert r.status_code == 422 and r.json()["code"] == "confirm_required"
    r = _start(c, expected_count=3)
    assert r.status_code == 409 and r.json()["code"] == "count_changed", "the confirmation showed another count: nothing is sent"
    assert c.post("/api/v1/recorders/nvr-9/reboot-cameras", json={"confirm": True}).status_code == 404
    assert fake.requests == []
    assert {a["reason"] for a in _audit(settings, "camera_reboot_bulk")} >= {"confirm_required", "count_changed"}


def test_no_cameras_and_a_camera_of_another_recorder(settings, app, fake):
    c = app
    r = _start(c)
    assert r.status_code == 409 and r.json()["code"] == "no_cameras"
    cams = _cams(c, 2)
    r = _start(c, camera_ids=[cams[0]["id"], "no-such-camera"])
    assert r.status_code in (403, 404, 422)
    job = _done(c, _start(c, camera_ids=[cams[1]["id"]], expected_count=1).json()["id"])
    assert [i["channel"] for i in job["items"]] == [2] and fake.camera_requests() == [("GET", camera_reboot.reboot_path(2))]


def test_writes_switch_off_refuses_and_turning_it_off_halts_the_rest(settings, app, fake, waits, monkeypatch):
    c = app
    _cams(c, 4)
    assert c.patch(f"{BASE}/writes", json={"enabled": False}).status_code == 200
    st = c.get(f"{BASE}/reboot").json()
    assert st["writes_enabled"] is False and st["cameras"]["reason"] == "writes_off" and st["recorder"]["reason"] == "writes_off"
    r = _start(c)
    assert r.status_code == 409 and r.json()["code"] == "nvr_writes_off"
    assert fake.requests == []
    assert c.patch(f"{BASE}/writes", json={"enabled": True, "confirm": True}).status_code == 200
    # the switch goes off while the job runs (after the first send): the rest is never sent
    real = bulk_reboot.writes_on
    switch = {"on": True}
    monkeypatch.setattr(bulk_reboot, "writes_on", lambda s: switch["on"] and real(s))
    inner = bulk_reboot._wait

    def wait_then_off(event, seconds):
        out = inner(event, seconds)
        switch["on"] = False
        return out

    monkeypatch.setattr(bulk_reboot, "_wait", wait_then_off)
    job = _done(c, _start(c).json()["id"])
    assert job["state"] == "halted" and job["halt"] == "writes_off"
    assert [i["result"] for i in job["items"]] == ["sent", "not_sent", "not_sent", "not_sent"]
    assert {i["reason"] for i in job["items"][1:]} == {"writes_off"}
    assert len(fake.camera_requests()) == 1
    not_sent = [a for a in _audit(settings, "camera_reboot") if a["details"].get("result") == "not_sent"]
    assert len(not_sent) == 3 and {a["decision"] for a in not_sent} == {"denied"}


def test_permission_and_camera_scope(settings, app, fake):
    c = app
    a, b = _cams(c, 2)
    bind(c, settings, "sam", "site_admin", "installation", "*")  # a site administrator does not hold the sensitive permission
    hs = as_user("sam")
    assert _start(c, hs).status_code == 403
    assert c.get(f"{BASE}/reboot", headers=hs).status_code == 403, "no recorder read permission: nothing about the recorder"
    hn = _role(c, settings, "nadav", ["nvr.system.reboot"])  # the recorder reboot permission is not the camera reboot permission
    assert _start(c, hn).status_code == 403
    st = c.get(f"{BASE}/reboot", headers=hn).json()
    assert st["recorder"]["permitted"] is True and st["cameras"]["permitted"] is False
    assert st["cameras"]["reason"] == "no_permission" and st["cameras"]["count"] == 0 and st["cameras"]["can_start"] is False
    # camera scope: the permission bound to camera A (and the installation grant the route needs) reaches A only
    hc = _role(c, settings, "carmel", ["nvr.camera.reboot"], ("camera", a["id"]))
    assert _start(c, hc).status_code == 403, "without the installation-level grant the bulk route is refused"
    assert fake.requests == []
    hd = _role(c, settings, "dana", ["nvr.camera.reboot"])
    job = _done(c, _start(c, hd, expected_count=2).json()["id"])
    assert job["counts"]["sent"] == 2 and {a["details"]["result"] for a in _audit(settings, "camera_reboot")} == {"sent"}
    assert b["id"] in {i["camera_id"] for i in job["items"]}


def test_one_job_per_recorder_and_the_other_reboots_wait(settings, app, fake):
    c = app
    cams = _cams(c, 3)
    (extra,) = _cams(c, 1, first=8)
    fake.gate = threading.Event()
    job_id = _start(c, camera_ids=[x["id"] for x in cams]).json()["id"]
    try:
        end = time.monotonic() + 5
        while not fake.camera_requests() and time.monotonic() < end:
            time.sleep(0.01)
        r = _start(c)
        assert r.status_code == 409 and r.json()["code"] == "bulk_reboot_running" and r.json()["details"]["job_id"] == job_id
        single = c.post(f"/api/v1/cameras/{extra['id']}/reboot", json={"confirm": True})
        assert single.status_code == 409 and single.json()["code"] == "bulk_reboot_running"
        old = c.post("/api/v1/nvr/reboot", json={"confirm": "RESTART"})
        assert old.status_code == 409 and old.json()["code"] == "bulk_reboot_running"
        new = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
        assert new.status_code == 409 and new.json()["code"] == "bulk_reboot_running"
        st = c.get(f"{BASE}/reboot").json()
        assert st["cameras"]["reason"] == "job_running" and st["recorder"]["reason"] == "job_running" and st["job"]["state"] == "running"
        assert ("PUT", "/ISAPI/System/reboot") not in fake.requests
    finally:
        fake.gate.set()
    assert _done(c, job_id)["counts"]["sent"] == 3
    assert any(a["reason"] == "bulk_reboot_running" for a in _audit(settings, "reboot"))


def test_stop_sends_nothing_more(settings, app, fake):
    c = app
    _cams(c, 4)
    fake.gate = threading.Event()
    job_id = _start(c, concurrency=1).json()["id"]
    end = time.monotonic() + 5
    while not fake.camera_requests() and time.monotonic() < end:
        time.sleep(0.01)
    r = c.post(f"{BASE}/reboot-cameras/{job_id}/stop")
    assert r.status_code == 200 and r.json()["id"] == job_id
    fake.gate.set()
    job = _done(c, job_id)
    assert job["state"] == "stopped"
    assert [i["result"] for i in job["items"]] == ["sent", "not_sent", "not_sent", "not_sent"], "the command in flight finishes; nothing more is sent"
    assert {i["reason"] for i in job["items"][1:]} == {"stopped"} and len(fake.camera_requests()) == 1
    assert [a["details"]["phase"] for a in _audit(settings, "camera_reboot_bulk")] == ["start", "stop", "end"]
    assert c.get(f"{BASE}/reboot-cameras/no-such-job").status_code == 404


# ------------------------------------------------------------------------------------------------ Hikvision: the recorder reboot

def test_hikvision_recorder_reboot_and_the_camera_job_waits_for_it(settings, app, fake):
    c = app
    _cams(c, 2)
    assert c.post(f"{BASE}/reboot", json={"confirm": "no"}).status_code == 422
    r = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["vendor"] == "hikvision" and body["status"] == "applied" and body["verified_on_device"] is False and body["rebooting_until"]
    assert fake.requests == [("PUT", "/ISAPI/System/reboot")]
    again = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
    assert again.status_code == 429 and again.json()["code"] == "rate_limited", "the existing 5-minute hold"
    st = c.get(f"{BASE}/reboot").json()
    assert st["recorder"]["reason"] == "cooldown" and st["recorder"]["hold_s"] > 0 and st["rebooting_until"]
    assert st["cameras"]["reason"] == "recorder_rebooting"
    r = _start(c)
    assert r.status_code == 409 and r.json()["code"] == "recorder_rebooting"
    assert len(fake.requests) == 1


def test_the_capability_table(settings):
    frig = dataclasses.replace(settings, nvr_vendor="frigate")
    assert bulk_reboot.capabilities("frigate")["recorder"]["supported"] is False
    assert bulk_reboot.capabilities("provision_isr") == {
        "cameras": {"supported": False, "evidence": None, "verified_on_device": False, "reason": "no_channel_reboot"},
        "recorder": {"supported": True, "evidence": "vendor_doc", "verified_on_device": False, "reason": None}}
    assert bulk_reboot.vendor_of(frig) == "frigate"


# ------------------------------------------------------------------------------------------------ Provision-ISR

@pytest.fixture()
def prov(settings, monkeypatch):
    from smplwise.services import self_update
    from smplwise.services.recorders import provision_isr as pisr
    from smplwise.services.recorders import registry

    def make(**extra):
        pisr.clear_auth_cache()
        f = FakeProvision()
        f.install(monkeypatch)
        monkeypatch.setitem(registry.VENDORS, "provision_isr", pisr.ProvisionIsrAdapter)
        monkeypatch.setattr(self_update, "configured", lambda s: False)
        app = create_app(settings_for(settings, auth="basic", **extra))
        return f, app

    return make


def _provision_cameras(app) -> None:
    end = time.monotonic() + 20
    while time.monotonic() < end:
        with app.state.db.connection(mode="read") as conn:
            if conn.execute("SELECT 1 FROM cameras WHERE recorder_id = 'nvr-1' AND channel = 1").fetchone():
                return
        time.sleep(0.05)
    raise AssertionError("the fake Provision recorder's cameras were discovered")


def test_provision_camera_bulk_is_not_supported_and_sends_nothing(settings, prov):
    f, app = prov(writes_enabled=True)
    with TestClient(app) as c:
        _provision_cameras(app)
        f.hits.clear()
        f.writes.clear()
        st = c.get(f"{BASE}/reboot").json()
        assert st["vendor"] == "provision_isr" and st["cameras"]["supported"] is False and st["cameras"]["reason"] == "no_channel_reboot"
        assert st["cameras"]["can_start"] is False and st["recorder"]["supported"] is True and st["recorder"]["evidence"] == "vendor_doc"
        r = _start(c)
        assert r.status_code == 409 and r.json()["code"] == "camera_reboot_not_supported"
        assert f.writes == [] and f.reboots == 0, "nothing was sent - never a guessed /Reboot/{channel}"


def test_provision_recorder_reboot_off_by_default(settings, prov):
    f, app = prov()  # the legacy per-unit switch: Provision writes are OFF unless the owner turned them on
    with TestClient(app) as c:
        _provision_cameras(app)
        st = c.get(f"{BASE}/reboot").json()
        assert st["writes_enabled"] is False and st["recorder"]["reason"] == "writes_off"
        r = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
        assert r.status_code == 409 and r.json()["code"] == "nvr_writes_off"
        assert f.reboots == 0 and "Reboot" not in f.writes
        # the old ISAPI route still refuses a Provision recorder (security review finding 3)
        assert c.post("/api/v1/nvr/reboot", json={"confirm": "RESTART"}).json()["code"] == "vendor_unsupported"


def test_provision_recorder_reboot_sent_once_recorded_and_held(settings, prov):
    f, app = prov(writes_enabled=True)
    with TestClient(app) as c:
        _provision_cameras(app)
        f.hits.clear()
        assert c.post(f"{BASE}/reboot", json={"confirm": "restart?"}).status_code == 422
        assert f.reboots == 0
        r = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
        assert r.status_code == 201, r.text
        body = r.json()
        assert body["vendor"] == "provision_isr" and body["status"] == "applied" and body["verified_on_device"] is False
        assert f.reboots == 1 and "POST /Reboot" in f.hits, "the documented whole-device request, no channel"
        assert not any(h.startswith("POST /Reboot/") for h in f.hits)
        with _db(settings) as db:
            row = db.execute("SELECT kind, target, path, status, recorder_id FROM nvr_changes WHERE kind = 'reboot'").fetchone()
        assert dict(row) == {"kind": "reboot", "target": "system", "path": "/Reboot", "status": "applied", "recorder_id": "nvr-1"}
        allowed = [a for a in _audit(settings, "reboot") if a["decision"] == "allowed"]
        assert allowed and allowed[-1]["details"]["vendor"] == "provision_isr" and allowed[-1]["details"]["verified_on_device"] is False
        again = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
        assert again.status_code == 429 and f.reboots == 1


def test_provision_recorder_reboot_refused_when_the_device_does_not_list_it(settings, prov):
    f, app = prov(writes_enabled=True)
    f.supported_apis = ["GetDeviceInfo", "GetChannelList", "GetChannelInfo"]  # a v2 firmware whose own list lacks Reboot
    with TestClient(app) as c:
        _provision_cameras(app)
        r = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
        assert r.status_code == 409 and r.json()["code"] == "nvr_not_supported"
        assert f.reboots == 0
        with _db(settings) as db:
            assert db.execute("SELECT status FROM nvr_changes WHERE kind = 'reboot'").fetchone()["status"] == "failed"


def test_provision_recorder_reboot_link_drop_is_an_unknown_outcome(settings, prov):
    f, app = prov(writes_enabled=True)
    f.reboot_effect = "drop"
    with TestClient(app) as c:
        _provision_cameras(app)
        r = c.post(f"{BASE}/reboot", json={"confirm": "RESTART"})
        assert r.status_code == 504 and r.json()["code"] == "action_outcome_unknown"
        assert f.reboots == 1, "sent once, never retried"
        with _db(settings) as db:
            assert db.execute("SELECT status FROM nvr_changes WHERE kind = 'reboot'").fetchone()["status"] == "unknown"
        assert c.post(f"{BASE}/reboot", json={"confirm": "RESTART"}).status_code == 429, "an unknown outcome holds the next press too"
        assert f.reboots == 1


# ------------------------------------------------------------------------------------------------ "rebooting", not an alarm storm

def _iso(t: dt.datetime) -> str:
    return t.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _change(conn, kind: str, status: str, at: dt.datetime, camera_id: str | None = None, recorder_id: str = "nvr-1") -> None:
    from smplwise.services.nvr_write import _record

    rec = _record(conn, SimpleNamespace(user_id="u1", username="u1"), kind=kind, permission="nvr.camera.reboot", target="x", path="/x", before=None, after=None,
                  status=status, recorder_id=recorder_id, camera_id=camera_id)
    conn.execute("UPDATE nvr_changes SET created_at = ? WHERE id = ?", (_iso(at), rec["id"]))


def test_the_window_is_bounded_and_a_refused_command_opens_none(settings, app):
    c = app
    a, b, d = _cams(c, 3)
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    db = c.app.state.db
    with db.connection() as conn:
        _change(conn, "camera_reboot", "applied", now, a["id"])
        _change(conn, "camera_reboot", "failed", now, b["id"])
        _change(conn, "camera_reboot", "unknown", now - dt.timedelta(seconds=reboot_window.CAMERA_WINDOW_S + 5), d["id"])
        exp = reboot_window.expected(conn, now + dt.timedelta(seconds=60))
        assert exp.camera(a["id"]) == now + dt.timedelta(seconds=reboot_window.CAMERA_WINDOW_S)
        assert exp.camera(b["id"]) is None, "a refused command opens no window"
        assert exp.camera(d["id"]) is None, "a window ends"
        assert reboot_window.expected(conn, now + dt.timedelta(seconds=reboot_window.CAMERA_WINDOW_S + 1)).camera(a["id"]) is None
        # a recorder reboot: the recorder and every camera of it, for the recorder's (longer) window
        _change(conn, "reboot", "unknown", now)
        exp = reboot_window.expected(conn, now + dt.timedelta(seconds=reboot_window.CAMERA_WINDOW_S + 60))
        assert exp.recorder("nvr-1") is not None and exp.camera(b["id"]) == now + dt.timedelta(seconds=reboot_window.RECORDER_WINDOW_S)
        assert not reboot_window.expected(conn, now + dt.timedelta(seconds=reboot_window.RECORDER_WINDOW_S + 1))


def test_camera_offline_is_held_back_inside_the_window_only(settings, app, daytime_clock):
    from smplwise.services import notify, notify_sources

    c = app
    rebooted, control = _cams(c, 2)
    db = c.app.state.db
    notify_sources.reset()
    now = notify.now_utc()
    with db.connection() as conn:
        conn.execute("UPDATE cameras SET status = 'offline' WHERE id IN (?, ?)", (rebooted["id"], control["id"]))
        _change(conn, "camera_reboot", "applied", now, rebooted["id"])
        notify_sources.cameras_tick(conn, now)  # both conditions start their hold
        notify_sources.cameras_tick(conn, now + dt.timedelta(seconds=200))  # past the policy's 120 s, inside the 600 s window
        open_ = {r["subject_id"] for r in conn.execute("SELECT subject_id FROM notifications WHERE source = 'camera.offline' AND state != 'resolved'")}
    assert control["id"] in open_ and rebooted["id"] not in open_, "the rebooted camera is expected down, the other one is an alarm"
    with db.connection() as conn:
        notify_sources.cameras_tick(conn, now + dt.timedelta(seconds=reboot_window.CAMERA_WINDOW_S + 30))  # the window ended, still down
        open_ = {r["subject_id"] for r in conn.execute("SELECT subject_id FROM notifications WHERE source = 'camera.offline' AND state != 'resolved'")}
    assert rebooted["id"] in open_, "a camera that never came back is an alarm again once the window ends"
