"""MODULE-HEALTH-2610 (owner plan 2026-12-07 item 8): a health page per module, the start-up times kept, the Home Assistant components.

`GET /health/modules` (system.configure): the health report's checks grouped by module with each module's workers and "active since",
this start's phases ("loading now", "slowest") with the last starts (setting `health.boot_history`), and the Home Assistant components
Arx depends on - read only, through a fake reader. No device, no Home Assistant, no network."""
from __future__ import annotations

import json
import threading
import time

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import get_setting, set_setting
from smplwise.main import create_app
from smplwise.services import ha_client, module_health as mh

URL = "/api/v1/health/modules"


def _history(app) -> list[dict]:
    with app.state.db.connection(mode="read") as conn:
        return mh.read_history(get_setting(conn, mh.HISTORY_KEY))


# ------------------------------------------------------------------------------------------------------------- the route

def test_route_answers_every_module_and_the_start_phases(settings):
    app = create_app(settings)
    c = TestClient(app)
    r = c.get(URL)
    assert r.status_code == 200, r.text
    doc = r.json()
    assert [m["id"] for m in doc["modules"]] == list(mh.MODULE_IDS)
    core = next(m for m in doc["modules"] if m["id"] == "core")
    assert {"db", "storage", "backups"} <= {x["id"] for x in core["checks"]}
    assert core["active_since"] and core["since_kind"] == "start"
    # every check of the report is on exactly one module's page
    report = c.get("/api/v1/health/report").json()
    on_pages = [x["id"] for m in doc["modules"] for x in m["checks"]]
    assert sorted(on_pages) == sorted(x["id"] for x in report["checks"])
    # the phases of create_app are timed; without the start-up handler (no lifespan here) nothing is "ready" yet
    phases = {p["id"]: p for p in doc["boot"]["phases"]}
    assert {"migrations", "repairs", "connections", "routes"} <= set(phases)
    assert all(phases[k]["state"] == "done" and phases[k]["ms"] >= 0 for k in ("migrations", "repairs", "connections", "routes"))
    assert doc["boot"]["ready_at"] is None and doc["boot"]["loading"] == []
    assert [p["ms"] for p in doc["boot"]["slowest"]] == sorted((p["ms"] for p in doc["boot"]["slowest"]), reverse=True)
    # Home Assistant is not configured in the test settings: said so, nothing read
    assert doc["ha"] == {"available": False, "reason": "not_configured", "checked_at": None, "components": []}


def test_route_is_for_system_configure_only(settings):
    app = create_app(settings)
    c = TestClient(app)
    ids = seed_tree(c)
    bind(c, settings, "ron", "site_admin", "site", ids["site"])
    assert c.get(URL, headers=as_user("ron")).status_code == 403
    bind(c, settings, "dana", "viewer", "floor", ids["floor2"])
    assert c.get(URL, headers=as_user("dana")).status_code == 403


def test_a_full_start_is_ready_marks_its_modules_and_is_kept(settings):
    app = create_app(settings)
    with TestClient(app) as c:
        doc = c.get(URL).json()
        phases = {p["id"]: p for p in doc["boot"]["phases"]}
        assert phases["workers"]["state"] == "done" and doc["boot"]["ready_at"] and doc["boot"]["ready_ms"] >= phases["workers"]["ms"]
        home = next(m for m in doc["modules"] if m["id"] == "home")
        assert home["active_since"] and home["since_kind"] == "start"
        # no warm-up thread in the tests (SW_STARTUP_WARMUP=0): the start is settled at once and kept
        kept = _history(app)
        assert len(kept) == 1 and kept[0]["ready_ms"] == doc["boot"]["ready_ms"] and "workers" in kept[0]["phases"]
        assert doc["boot"]["history"][0]["at"] == kept[0]["at"]
        assert kept[0]["slowest"]["ms"] == max(kept[0]["phases"].values())


def test_route_never_leaks_home_assistant_entry_details(settings, monkeypatch):
    monkeypatch.setattr(ha_client, "configured", lambda _s: True)
    calls = []

    def fake(_settings):
        calls.append(1)
        return {"entries": [{"entry_id": "01SECRETENTRYID", "domain": "smplwise_bridge", "title": "Arx at 192.0.2.10", "state": "loaded"},
                            {"entry_id": "01OTHER", "domain": "hikvision_intercom", "title": "Lobby", "state": "setup_retry"},
                            {"entry_id": "01X", "domain": "hue", "title": "Hue", "state": "loaded"}],
                "setup": [{"domain": "smplwise_bridge", "seconds": 0.734}, {"domain": "hue", "seconds": 3.0}]}

    monkeypatch.setattr(mh, "HA_READ", fake)
    app = create_app(settings)
    c = TestClient(app)
    r = c.get(URL)
    text = r.text
    assert "01SECRETENTRYID" not in text and "192.0.2.10" not in text and "Lobby" not in text and "hue" not in text
    ha = r.json()["ha"]
    assert ha["available"] is True
    rows = {x["domain"]: x for x in ha["components"]}
    assert set(rows) == {"smplwise_bridge", "hikvision_intercom"}
    assert rows["smplwise_bridge"]["status"] == "ok" and rows["smplwise_bridge"]["setup_s"] == 0.73 and rows["smplwise_bridge"]["seen_up_since"]
    assert rows["hikvision_intercom"]["status"] == "warn" and rows["hikvision_intercom"]["state"] == "setup_retry"
    # cached: a second read inside the TTL does not ask Home Assistant again; fresh=1 does
    c.get(URL)
    assert len(calls) == 1
    c.get(URL + "?fresh=1")
    assert len(calls) == 2


# ------------------------------------------------------------------------------------------------------------- the start-up clock

def test_boot_clock_phases_loading_and_slowest():
    clock = mh.BootClock()
    with clock.phase("a"):
        time.sleep(0.01)
    row = clock.begin("discovery", "background")
    clock.record("warmup.devices", "background", 42.5)
    clock.record("warmup.catalog", "background", None, "skipped")
    with pytest.raises(RuntimeError), clock.phase("broken"):
        raise RuntimeError("x")
    v = clock.view()
    assert [x["id"] for x in v["loading"]] == ["discovery"] and v["loading"][0]["running_ms"] >= 0
    assert [x["id"] for x in v["slowest"]][0] == "warmup.devices"
    states = {p["id"]: p["state"] for p in v["phases"]}
    assert states == {"a": "done", "discovery": "running", "warmup.devices": "done", "warmup.catalog": "skipped", "broken": "failed"}
    assert all("_t" not in p for p in v["phases"])
    clock.end(row)
    assert clock.view()["loading"] == []


def test_settle_keeps_the_last_ten_starts_once_each(settings):
    app = create_app(settings)
    with app.state.db.connection() as conn:
        set_setting(conn, mh.HISTORY_KEY, json.dumps([{"at": f"2026-12-0{i % 9 + 1}T00:00:00Z", "ready_ms": i, "total_ms": i, "phases": {}, "slowest": None}
                                                       for i in range(12)]))
    clock = mh.BootClock()
    clock.record("migrations", "start", 5.0)
    clock.ready()
    assert clock.settle(app.state.db) is True
    assert clock.settle(app.state.db) is False  # once per start
    kept = _history(app)
    assert len(kept) == mh.HISTORY_MAX and kept[-1]["phases"] == {"migrations": 5.0} and kept[-1]["slowest"] == {"id": "migrations", "ms": 5.0}


@pytest.mark.parametrize("raw", [None, "", "not json", "{}", "[1, 2]", '[{"at": 5}]'])
def test_an_unreadable_history_is_empty(raw):
    assert mh.read_history(raw) == []


def test_warmup_steps_are_recorded():
    from smplwise.services import startup_warmup

    mh.BOOT.reset()
    startup_warmup.note({"routes": 880, "routes_ms": 12.5, "imports": 3.0, "devices": "skipped: budget", "total_ms": 20.0})
    got = {p["id"]: (p["ms"], p["state"]) for p in mh.BOOT.view()["phases"]}
    assert got == {"warmup.routes": (12.5, "done"), "warmup.imports": (3.0, "done"), "warmup.devices": (None, "skipped")}


# ------------------------------------------------------------------------------------------------------------- modules

class _Worker:
    def __init__(self, alive: bool | None):
        self.thread = None
        if alive is not None:
            ev = threading.Event()
            self.thread = threading.Thread(target=ev.wait, daemon=True)
            self._ev = ev
            if alive:
                self.thread.start()
            else:
                self.thread.start()
                ev.set()
                self.thread.join()

    def stop(self):
        if self.thread is not None:
            self._ev.set()


def test_checks_are_grouped_by_module():
    assert mh.module_of("recorder_time_nvr-2") == "video"
    assert mh.module_of("events_derive") == "events"
    assert mh.module_of("a_future_check") == "core"
    checks = [{"id": "nvr", "label": "NVR", "status": "error", "detail": "x"}, {"id": "go2rtc", "label": "go2rtc", "status": "ok", "detail": ""},
              {"id": "ha_sync", "label": "HA", "status": "warn", "detail": ""}, {"id": "transit", "label": "T", "status": "ok", "detail": ""}]
    rows = {m["id"]: m for m in mh.modules_view(checks, None, workers={})}
    assert rows["video"]["status"] == "error" and rows["home"]["status"] == "warn" and rows["transit"]["status"] == "ok"
    assert rows["generator"]["status"] == "off" and rows["generator"]["active_since"] is None


def test_worker_states_and_active_since(monkeypatch):
    mh.BOOT.reset()
    running, ended, never = _Worker(True), _Worker(False), _Worker(None)
    try:
        monkeypatch.setattr(mh, "_resolve", lambda path: {"a": running, "b": ended, "c": never}[path])
        rows = {m["id"]: m for m in mh.modules_view([], None, workers={"generator": (("g", "a"),), "elevators": (("e", "b"), ("n", "c"))}, now=1000.0)}
        gen, ele = rows["generator"], rows["elevators"]
        assert gen["status"] == "ok" and gen["since_kind"] == "seen" and gen["active_since"] == "1970-01-01T00:16:40Z"
        assert [w["state"] for w in ele["workers"]] == ["stopped", "idle"] and ele["status"] == "off"
        # the start's own mark wins over "seen"
        mh.BOOT.started("generator")
        again = {m["id"]: m for m in mh.modules_view([], None, workers={"generator": (("g", "a"),)}, now=2000.0)}["generator"]
        assert again["since_kind"] == "start"
        # "since" of a worker changes only with its state
        assert again["workers"][0]["since"] == "1970-01-01T00:16:40Z"
    finally:
        running.stop()


def test_a_switched_off_module_is_off_whatever_its_workers(settings, monkeypatch):
    app = create_app(settings)
    w = _Worker(True)
    try:
        monkeypatch.setattr(mh, "_resolve", lambda path: (lambda _c: False) if path.endswith("module_on") else w)
        with app.state.db.connection(mode="read") as conn:
            rows = {m["id"]: m for m in mh.modules_view([], conn, workers={"scenarios": (("s", "x:Y"),)})}
        assert rows["scenarios"]["status"] == "off" and rows["scenarios"]["on"] is False and rows["scenarios"]["active_since"] is None
        assert rows["tickets"]["status"] == "off" and rows["notices"]["on"] is False
    finally:
        w.stop()


def test_every_listed_worker_and_switch_resolves():
    """A renamed worker or switch would silently read "idle" / unknown on the page: each path must resolve in this build."""
    for paths in mh.WORKERS.values():
        for _wid, path in paths:
            assert mh._resolve(path) is not None, path
    for path in mh.SWITCHES.values():
        assert callable(mh._resolve(path)), path


# ------------------------------------------------------------------------------------------------------------- Home Assistant components

def test_components_states_and_seen_since():
    mh._HA_UP.clear()
    raw = {"entries": [{"domain": "smplwise_bridge", "state": "loaded"}, {"domain": "onvif", "state": "setup_error"}], "setup": None}
    rows = {x["domain"]: x for x in mh.components_of(raw, now=100.0)}
    assert rows["smplwise_bridge"]["seen_up_since"] == "1970-01-01T00:01:40Z" and rows["smplwise_bridge"]["setup_s"] is None
    assert rows["onvif"]["status"] == "warn" and rows["onvif"]["state"] == "setup_error"  # optional: never an error
    # still loaded later: the first sighting stays; not loaded: forgotten, then a new sighting
    assert mh.components_of(raw, now=500.0)[0]["seen_up_since"] == "1970-01-01T00:01:40Z"
    down = mh.components_of({"entries": [{"domain": "smplwise_bridge", "state": "setup_error"}]}, now=600.0)
    assert down[0]["status"] == "error" and down[0]["seen_up_since"] is None
    assert mh.components_of(raw, now=700.0)[0]["seen_up_since"] == "1970-01-01T00:11:40Z"
    # the bridge missing altogether is an error; optional components that are not installed are not listed
    missing = mh.components_of({"entries": []}, now=800.0)
    assert missing == [{"domain": "smplwise_bridge", "required": True, "state": "not_installed", "status": "error", "entries": 0, "loaded": 0,
                        "setup_s": None, "seen_up_since": None}]


def test_ha_unreachable_is_said(settings, monkeypatch):
    monkeypatch.setattr(ha_client, "configured", lambda _s: True)
    monkeypatch.setattr(mh, "HA_READ", lambda _s: None)
    v = mh.ha_view(settings, fresh=True, now=10.0)
    assert v["available"] is False and v["reason"] == "unreachable" and v["components"] == []


# ------------------------------------------------------------------------------------------------------------- review fixes (Fable 09.12)

def test_a_worker_that_is_itself_a_thread_reads_its_own_state():
    """Review finding 16: `thumbnails.WORKER` IS a Thread (no `thread` attribute) and always read "idle"."""
    from smplwise.services import thumbnails

    assert isinstance(thumbnails.WORKER, threading.Thread)
    ev = threading.Event()
    th = threading.Thread(target=ev.wait, daemon=True)
    assert mh.worker_state(th) == "idle"  # never started here
    th.start()
    try:
        assert mh.worker_state(th) == "running"
    finally:
        ev.set()
        th.join()
    assert mh.worker_state(th) == "stopped"
    assert mh.worker_state(thumbnails.WORKER) == ("running" if thumbnails.WORKER.is_alive() else
                                                  "idle" if thumbnails.WORKER.ident is None else "stopped")


def test_fresh_has_a_minimum_interval(settings, monkeypatch):
    """Review finding 16: `fresh=1` re-probes devices and opens a Home Assistant session; at most once per FRESH_MIN_S, a fresh asked
    sooner is answered from the cache."""
    monkeypatch.setattr(ha_client, "configured", lambda _s: True)
    calls = []
    monkeypatch.setattr(mh, "HA_READ", lambda _s: calls.append(1) or {"entries": [{"domain": "smplwise_bridge", "state": "loaded"}], "setup": []})
    clock = {"t": 1_000_000.0}
    monkeypatch.setattr(mh, "_now", lambda: clock["t"])
    probes = []
    from smplwise.services import health_report

    real_build = health_report.build
    monkeypatch.setattr(health_report, "build", lambda *a, **k: probes.append(k.get("probe")) or real_build(*a, **{**k, "probe": False}))
    app = create_app(settings)
    c = TestClient(app)
    assert c.get(URL + "?fresh=1").status_code == 200
    assert len(calls) == 1 and probes[-1] is True
    clock["t"] += 5
    assert c.get(URL + "?fresh=1").status_code == 200
    assert len(calls) == 1 and probes[-1] is False, "a second fresh inside the minimum interval started a new read"
    clock["t"] += mh.FRESH_MIN_S
    assert c.get(URL + "?fresh=1").status_code == 200
    assert len(calls) == 2 and probes[-1] is True


def test_concurrent_misses_share_one_home_assistant_session(settings, monkeypatch):
    """Review finding 16: two readers that miss the cache together open ONE session (a lock around the read), the second reuses it."""
    monkeypatch.setattr(ha_client, "configured", lambda _s: True)
    mh._HA_CACHE.clear()
    calls = []

    def slow(_s):
        calls.append(1)
        time.sleep(0.3)
        return {"entries": [{"domain": "smplwise_bridge", "state": "loaded"}], "setup": []}

    monkeypatch.setattr(mh, "HA_READ", slow)
    gate = threading.Barrier(3)
    out: list[dict] = []

    def reader():
        gate.wait()
        out.append(mh.ha_view(settings, now=500.0))

    threads = [threading.Thread(target=reader) for _ in range(3)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(10)
    assert len(out) == 3 and all(v["available"] for v in out)
    assert len(calls) == 1, f"{len(calls)} Home Assistant sessions for one cache miss"
