"""MIRROR-BIND-ON-START-2720 (2.72): the automations and schedules mirrors know the database from the add-on's start, not from the
first request to an automations / schedules route.

Found by reading the code in TEST-APP-TIMER-LEAK (docs/changes/TEST-APP-TIMER-LEAK.md, section 6 question 1) and proven here first
(red): `automations.MIRROR` and `schedules.MIRROR` were bound to the database only by a request to an automations / schedules route
(`MIRROR.bind(request.app.state.db, ...)`). After a restart, until such a request came:
  * the full pulls at the start of the Home Assistant session answered `skipped` (no database): both caches kept what they held
    before the restart, and so did the periodic pulls;
  * a deferred refresh (an automation the cache does not know yet, a reload, a scheduler event) was dropped;
  * an `automation_triggered` reached the door-automation and door-window hooks with no database, and they returned without acting:
    an ARMED door automation ignored its automation's run, and the run itself was not noted.
Proven here, after a restart with no automations / schedules page opened:
  * the start-up binds both mirrors before the Home Assistant session starts;
  * the session start pulls both mirrors in full;
  * an armed door automation opens its door on `automation_triggered`, and the run is noted;
  * a refresh deferred before any page was opened is done, not dropped.

Everything runs on fakes: a fake Home Assistant session (`ha_client.ws_session` replaced, as in tests/test_ha_structure_refresh.py),
fake automations / scheduler transports (read only), the fake WisKey copy and a recording door sender. Nothing is sent anywhere."""
from __future__ import annotations

import asyncio
import copy
import datetime as dt
import json
from typing import Any, Callable

import pytest
from fake_trusted_bridge import FakeWisKeyFeed, station
from fastapi.testclient import TestClient
from test_door_automation_295 import ENTRY, MONDAY_9, POLICY, Clock, FakeSender, frame

from smplwise.db import now_iso, set_setting
from smplwise.main import create_app
from smplwise.routers import access_control
from smplwise.services import automation_model, automation_transport, automations, door_automation, ha_client, ha_sync, intercom_sync, schedules

API = "/api/v1"
ITEM = "9001"
LATER = "9100"  # an automation created in Home Assistant while the add-on was down: the cache does not know it yet


def _config(item_id: str, alias: str) -> dict[str, Any]:
    return {"id": item_id, "alias": alias, "triggers": [{"trigger": "state", "entity_id": "binary_sensor.lobby_motion", "to": "on"}], "conditions": [],
            "actions": [{"action": "light.turn_on", "target": {"entity_id": "light.lobby"}}], "mode": "single"}


CONFIGS = {("automation", ITEM): _config(ITEM, "פתיחת שער בבוקר"), ("automation", LATER): _config(LATER, "נוספה בזמן ההפעלה מחדש")}


class FakeConfigs:
    """The automations transport (services/automation_transport.AutomationsTransport) of Home Assistant's config API, read only: the
    stored config of each item by id, a 404 with a JSON body for an id it does not have."""

    def __init__(self) -> None:
        self.reads: list[tuple[str, str]] = []

    def rest_config(self, kind: str, config_id: str) -> tuple[int, Any]:
        self.reads.append((kind, config_id))
        cfg = CONFIGS.get((kind, config_id))
        return (200, copy.deepcopy(cfg)) if cfg is not None else (404, {"message": "Resource not found"})

    def ws(self, msg_type: str, **kw: Any) -> dict[str, Any]:
        return {"success": False, "error": {"code": "unknown_command"}}

    def bridge(self, payload: dict[str, Any]) -> dict[str, Any]:
        raise AssertionError("this file writes nothing to Home Assistant")

    def state(self, entity_id: str) -> dict[str, Any] | None:
        return None

    def connected(self) -> bool:
        return True

    def configured(self) -> bool:
        return True


class FakeSchedulerReads:
    """The scheduler transport (services/schedules.SchedulerTransport), read only: an installed scheduler component with no schedule."""

    def __init__(self) -> None:
        self.calls: list[str] = []

    def ws(self, msg_type: str, **kw: Any) -> dict[str, Any]:
        self.calls.append(msg_type)
        if msg_type == "scheduler":
            return {"success": True, "result": []}
        if msg_type == "manifest/get":
            return {"success": True, "result": {"version": "3.3.8"}}
        return {"success": False, "error": {"code": "unknown_command"}}

    def bridge(self, payload: dict[str, Any]) -> dict[str, Any]:
        raise AssertionError("this file writes nothing to Home Assistant")

    def connected(self) -> bool:
        return True

    def configured(self) -> bool:
        return True


class FakeHome:
    """Home Assistant's side of one WebSocket session, the least a session needs: its config, the subscriptions and an empty state
    listing. The registry listings are refused, so the session keeps the entity mirror as it is (ha_sync._refresh_registry): the
    entities stored before the restart stay as they were."""

    def __init__(self) -> None:
        self.calls: list[str] = []

    async def call(self, msg_type: str, **kw: Any) -> dict[str, Any]:
        self.calls.append(msg_type if msg_type != "subscribe_events" else f"subscribe_events:{kw.get('event_type')}")
        if msg_type == "get_config":
            return {"type": "result", "success": True, "result": {"version": "2026.12.0"}}
        if msg_type == "subscribe_events":
            return {"type": "result", "success": True, "result": None}
        if msg_type == "get_states":
            return {"type": "result", "success": True, "result": []}
        return {"type": "result", "success": False, "error": {"code": "unknown_error"}}


@pytest.fixture(autouse=True)
def _clean():
    access_control.RELAYS.clear()
    intercom_sync.SYNC.reset()
    door_automation.reset_for_tests()
    yield
    access_control.RELAYS.clear()
    intercom_sync.SYNC.reset()
    door_automation.reset_for_tests()


@pytest.fixture()
def site(settings, monkeypatch) -> dict[str, Any]:
    """A site before its restart: an automation in the cache, an armed door automation on it (the feature switch on), the schedules
    feature on. Only the door-automation routes are used - they do not bind the mirrors - and the app's start-up never ran."""
    monkeypatch.setattr(door_automation, "GO_LIVE_PERMITTED", True)
    monkeypatch.setattr(door_automation, "CORROBORATE_WAIT_S", 0.0)
    FakeWisKeyFeed([station(ENTRY, "כניסה ראשית")]).install(monkeypatch)
    sender, clock = FakeSender(), Clock(MONDAY_9)
    machine: dict[str, dict[str, Any]] = {}  # DA-01: Home Assistant's own state machine, read directly at decision time
    door_automation.SENDER = sender
    door_automation.set_clock(clock)
    door_automation.DISPATCH = lambda fn: fn()  # synchronous: the decision is made before on_message returns
    door_automation.STATE_READER = lambda _settings, entity_id: machine.get(entity_id)
    configs, scheduler = FakeConfigs(), FakeSchedulerReads()
    monkeypatch.setattr(automation_transport, "_TRANSPORT", configs)
    monkeypatch.setattr(schedules, "_TRANSPORT", scheduler)
    monkeypatch.setattr(automations.MIRROR, "debounce_s", 0)  # deferred work runs at flush(); no timer thread outlives the test

    before = create_app(settings)
    c = TestClient(before)  # no `with`: the start-up of the app before the restart does not matter here
    c.get(f"{API}/me")  # joni: the bootstrap system administrator
    cfg = CONFIGS[("automation", ITEM)]
    stamp = now_iso()
    with before.state.db.connection() as conn:
        set_setting(conn, "time.zone", "Asia/Jerusalem")
        set_setting(conn, "schedules.enabled", "true")
        for eid, platform, entry, attrs in (("automation.a_9001", "automation", None, {"id": ITEM}), ("binary_sensor.lobby_motion", "zha", None, {}),
                                            ("lock.entrance", "hikvision_intercom", ENTRY, {}), ("light.lobby", "zha", None, {})):
            conn.execute("INSERT INTO ha_entities(entity_id, domain, name, platform, config_entry_id, state, attributes_json, state_seen_at, first_seen_at, updated_at) "
                         "VALUES (?,?,?,?,?,?,?,?,?,?)", (eid, eid.split(".")[0], eid.split(".")[1], platform, entry, "off", json.dumps(attrs), stamp, stamp, stamp))
        conn.execute("INSERT INTO intercom_door_map(entity_id, config_entry_id, physical_index, source, mapped_by, mapped_at) VALUES ('lock.entrance', ?, 1, 'manual', 'test', ?)",
                     (ENTRY, stamp))
        # the cache as the last pull before the restart left it (the revision is the one the transport above answers)
        conn.execute("INSERT INTO ha_config_items(kind, item_id, config_id, entity_id, source, revision, config_json, seen_at, changed_at) VALUES ('automation',?,?,?,'ui',?,?,?,?)",
                     (ITEM, ITEM, "automation.a_9001", automation_model.revision_of(cfg), json.dumps(cfg, ensure_ascii=False), stamp, stamp))
    r = c.post(f"{API}/door-automations", json={"automation_id": ITEM, "name": "שער בוקר", "policy": POLICY})
    assert r.status_code == 201, r.text
    r = c.post(f"{API}/door-automations/{r.json()['id']}/arm", json={"confirmed": True, "policy_revision": r.json()["policy_revision"]})
    assert r.status_code == 200 and r.json()["state"] == "armed", r.text
    with before.state.db.connection() as conn:
        set_setting(conn, door_automation.FLAG_KEY, "on")
    before.state.db.close_pool()  # the process ends
    # nothing above bound a mirror: the routes used are not automations / schedules routes
    assert automations.MIRROR.db is None and schedules.MIRROR.db is None
    return {"settings": settings, "block": r.json(), "sender": sender, "clock": clock, "machine": machine, "configs": configs, "scheduler": scheduler}


def run_home_session(app: Any, monkeypatch, script: Callable[[Callable[[dict[str, Any]], None]], None] | None = None) -> FakeHome:
    """One real HaSync session of `app` against FakeHome. Once both mirrors' session starts (subscribe + full pull) have finished,
    `script(on_message)` runs: it hands the session frames as Home Assistant's socket would."""
    home = FakeHome()
    done: list[str] = []
    sync = ha_sync.HaSync()
    sync.db, sync.settings = app.state.db, app.state.settings
    for name in ("_automations_start", "_schedules_start"):
        real = getattr(sync, name)

        async def wrapped(call: Any, reason: str, _real: Any = real, _name: str = name) -> None:
            try:
                await _real(call, reason)
            finally:
                done.append(_name)

        setattr(sync, name, wrapped)

    async def ws_session(_settings, on_ready, on_event, stop, on_message=None):
        await on_ready(home.call)
        loop = asyncio.get_running_loop()
        end = loop.time() + 30  # a busy machine is slower; never a fixed sleep
        while len(done) < 2:
            assert loop.time() < end, f"the mirrors' session start never finished ({done})"
            await asyncio.sleep(0.01)
        if script is not None:
            script(on_message)

    monkeypatch.setattr(ha_client, "ws_session", ws_session)
    asyncio.run(sync._session(asyncio.Event()))
    return home


def corroborate(app: Any, site: dict[str, Any]) -> None:
    """What Home Assistant holds after a REAL run of the automation: its `last_triggered` and the watched sensor's change, in the mirror
    (the pre-filter) and in Home Assistant's own state machine (DA-01, DA-06)."""
    at = site["clock"].at
    last = (at - dt.timedelta(seconds=1)).isoformat()
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET attributes_json = ? WHERE entity_id = 'automation.a_9001'", (json.dumps({"id": ITEM, "last_triggered": last}),))
        conn.execute("UPDATE ha_entities SET last_changed = ?, last_updated = ? WHERE entity_id = 'binary_sensor.lobby_motion'", (at.isoformat(), at.isoformat()))
    site["machine"]["automation.a_9001"] = {"entity_id": "automation.a_9001", "state": "on", "attributes": {"last_triggered": last}}
    site["machine"]["binary_sensor.lobby_motion"] = {"entity_id": "binary_sensor.lobby_motion", "state": "on", "last_changed": at.isoformat(), "last_updated": at.isoformat()}


# ---------------------------------------------------------------- the start-up

def test_start_up_binds_both_mirrors_before_the_home_session_starts(settings, monkeypatch) -> None:
    app = create_app(settings)
    seen: dict[str, tuple[Any, Any]] = {}
    real_start = ha_sync.HaSync.start

    def start(self: ha_sync.HaSync, db: Any, s: Any) -> None:
        seen["automations"] = (automations.MIRROR.db, automations.MIRROR.settings)
        seen["schedules"] = (schedules.MIRROR.db, schedules.MIRROR.settings)
        real_start(self, db, s)

    monkeypatch.setattr(ha_sync.HaSync, "start", start)
    assert automations.MIRROR.db is None and schedules.MIRROR.db is None  # a fresh process
    with TestClient(app) as c:
        assert c.get("/healthz").status_code == 200
    assert "automations" in seen, "the start-up never started the Home Assistant session"
    assert seen["automations"] == (app.state.db, app.state.settings), "the automations mirror was not bound when the Home Assistant session started"
    assert seen["schedules"] == (app.state.db, app.state.settings), "the schedules mirror was not bound when the Home Assistant session started"


# ---------------------------------------------------------------- after a restart, with no automations / schedules page opened

def test_after_a_restart_the_session_start_pulls_both_mirrors(site, monkeypatch) -> None:
    app = create_app(site["settings"])
    with TestClient(app):
        home = run_home_session(app, monkeypatch)
        assert "subscribe_events:automation_triggered" in home.calls, home.calls
        with app.state.db.connection(mode="read") as conn:
            auto_state = automation_transport.mirror_state(conn)
            sched_state = schedules.MIRROR.state(conn)
    assert site["configs"].reads == [("automation", ITEM)], "the automations full pull of the session start did not run"
    assert auto_state["last_sync_at"] is not None and auto_state["last_error"] is None, auto_state
    assert "scheduler" in site["scheduler"].calls, "the schedules full pull of the session start did not run"
    assert sched_state["last_sync_at"] is not None and sched_state["last_error"] is None, sched_state


def test_after_a_restart_an_armed_door_automation_acts_on_automation_triggered(site, monkeypatch) -> None:
    app = create_app(site["settings"])
    with TestClient(app) as c:
        def script(on_message: Callable[[dict[str, Any]], None]) -> None:
            corroborate(app, site)  # the automation really ran in Home Assistant
            on_message(frame(ITEM))  # ... and Home Assistant announces the run on the session

        run_home_session(app, monkeypatch, script)
        fires = c.get(f"{API}/door-automations/{site['block']['id']}/fires").json()["fires"]
        with app.state.db.connection(mode="read") as conn:
            runs = [dict(r) for r in conn.execute("SELECT kind, item_id, source FROM automation_runs").fetchall()]
        with automations.MIRROR._lock:  # read before the shutdown, which drops what is still queued (MIRROR.stop)
            checks = set(automations.MIRROR._run_checks)
    sender = site["sender"]
    assert len(sender.calls) == 1, "the armed door automation ignored its automation's run after the restart"
    assert sender.calls[0]["station_id"] == ENTRY and sender.calls[0]["relay"] == 1
    assert sender.calls[0]["operator"] == door_automation.operator_of(site["block"]["id"], site["block"]["name"])
    assert [f["outcome"] for f in fires] == ["sent"], fires
    assert runs == [{"kind": "automation", "item_id": ITEM, "source": "event"}], "the run was not noted"
    assert ("automation", ITEM) in checks, "the run's check (a failed run is announced) was not queued"


def test_after_a_restart_a_refresh_deferred_before_any_page_was_opened_is_not_dropped(site, monkeypatch) -> None:
    app = create_app(site["settings"])
    stamp = "2026-12-18T08:00:00+00:00"
    new = {"entity_id": "automation.a_9100", "state": "on", "attributes": {"id": LATER, "friendly_name": "a_9100"}, "last_changed": stamp, "last_updated": stamp}
    with TestClient(app):
        # Home Assistant announces an automation the cache does not know yet: the mirror defers a full pull (done at flush() here)
        ha_sync.handle_state_event(app.state.db, {"entity_id": "automation.a_9100", "old_state": None, "new_state": new})
        with app.state.db.connection(mode="read") as conn:
            items = sorted(r["item_id"] for r in conn.execute("SELECT item_id FROM ha_config_items WHERE kind = 'automation'").fetchall())
    assert ("automation", LATER) in site["configs"].reads, "the deferred refresh was dropped"
    assert items == [ITEM, LATER], items


# ---------------------------------------------------------------- stop() is final until the next bind (security review 2.72, F4)
# The shutdown (main.py) stops both mirrors before the pool closes; conftest's per-test reset stops them between tests. `Timer.cancel()`
# cannot stop a callback that has already started, so a stopped mirror itself refuses new timers and its own connections.

def _timers() -> list[Any]:
    a, s = automations.MIRROR, schedules.MIRROR
    with a._lock, s._lock:
        out = [a._timer, *a._run_timers.values(), s._timer]
    return [t for t in out if t is not None]


def _opened(monkeypatch, db: Any) -> list[str]:
    """Every connection `db` opens from now on (its label)."""
    opened: list[str] = []
    real = db.connection

    def connection(*a: Any, **kw: Any) -> Any:
        opened.append(str(kw.get("label") or "?"))
        return real(*a, **kw)

    monkeypatch.setattr(db, "connection", connection)
    return opened


def _bound_app(settings, monkeypatch) -> Any:
    app = create_app(settings)
    for m in (automations.MIRROR, schedules.MIRROR):
        m.bind(app.state.db, settings)
        monkeypatch.setattr(m, "debounce_s", 60.0)  # nothing fires by itself while the test looks
    return app


def _unknown_automation_state(entity_id: str = "automation.f4_probe") -> dict[str, Any]:
    st = {"entity_id": entity_id, "state": "on", "attributes": {"friendly_name": "probe"}, "last_changed": "2026-12-18T08:00:00+00:00",
          "last_updated": "2026-12-18T08:00:00+00:00"}
    return {"entity_id": entity_id, "old_state": None, "new_state": st}


def _scheduler_event(schedule_id: str = "f4_probe") -> dict[str, Any]:
    return {"event": {"event": "scheduler_item_created", "schedule_id": schedule_id}}


def test_a_run_check_running_while_the_mirror_stops_arms_no_new_timer(settings, monkeypatch) -> None:
    from smplwise.services import automation_runs

    _bound_app(settings, monkeypatch)
    monkeypatch.setattr(automations, "RUN_CHECK_DELAYS", (0.01, 30.0))

    def check_item(db: Any, kind: str, item_id: str) -> str:
        automations.MIRROR.stop()  # the shutdown step runs while this check reads the run's trace
        return "running"  # ... and the run is still running: before, a new check was armed (up to 600 s in the product)

    monkeypatch.setattr(automation_runs, "check_item", check_item)
    try:
        automations.MIRROR.queue_run_check("automation", "f4_probe")
        with automations.MIRROR._lock:
            first = automations.MIRROR._run_timers.get(("automation", "f4_probe"))
        assert first is not None
        first.join(10)
        assert not first.is_alive()
        assert _timers() == [], "a run check armed a new timer after the mirror stopped"
    finally:
        automations.MIRROR.stop()


def test_a_callback_already_started_when_the_mirror_stops_opens_no_connection_even_after_a_new_bind(settings, monkeypatch) -> None:
    app = _bound_app(settings, monkeypatch)
    automations.MIRROR.on_ha_event({"event": {"event_type": "automation_reloaded", "data": {}}})  # a deferred full pull
    schedules.MIRROR.on_component_event(_scheduler_event())  # a deferred item fetch
    started = _timers()
    assert len(started) == 2, started
    automations.MIRROR.stop()
    schedules.MIRROR.stop()
    opened = _opened(monkeypatch, app.state.db)
    for t in started:  # the callbacks had already started: Timer.cancel() cannot stop them
        t.function(*t.args, **t.kwargs)
    assert opened == [], f"a stopped mirror opened a connection: {opened}"
    # a new bind (the next start, the next test) never revives work queued before the stop
    automations.MIRROR.bind(app.state.db, settings)
    schedules.MIRROR.bind(app.state.db, settings)
    for t in started:
        t.function(*t.args, **t.kwargs)
    assert opened == [], f"a callback of before the stop opened a connection after the new bind: {opened}"
    assert _timers() == []


def test_a_stopped_mirror_queues_nothing_until_the_next_bind_or_the_test_reset(settings, monkeypatch) -> None:
    app = _bound_app(settings, monkeypatch)
    monkeypatch.setattr(automations, "RUN_CHECK_DELAYS", (60.0,))  # no run check fires by itself while the test counts timers
    try:
        automations.MIRROR.stop()
        schedules.MIRROR.stop()
        # what the HA session thread could still hand over when its bounded join at the shutdown timed out
        ha_sync.handle_state_event(app.state.db, _unknown_automation_state())
        automations.MIRROR.queue_run_check("automation", "f4_probe")
        schedules.MIRROR.on_component_event(_scheduler_event())
        assert _timers() == [], "a stopped mirror armed a timer"
        with automations.MIRROR._lock, schedules.MIRROR._lock:
            assert not automations.MIRROR._pending and not automations.MIRROR._run_checks and not schedules.MIRROR._pending

        # the next bind (the start-up of MIRROR-BIND-ON-START-2720, or a route) starts it again
        automations.MIRROR.bind(app.state.db, settings)
        schedules.MIRROR.bind(app.state.db, settings)
        automations.MIRROR.queue_run_check("automation", "f4_probe")
        schedules.MIRROR.on_component_event(_scheduler_event())
        assert len(_timers()) == 2
        automations.MIRROR.stop()
        schedules.MIRROR.stop()

        # the per-test reset puts a fresh process back: not bound, not stopped
        automations._reset_for_tests()
        schedules._reset_for_tests()
        monkeypatch.setattr(automations.MIRROR, "debounce_s", 60.0)
        monkeypatch.setattr(schedules.MIRROR, "debounce_s", 60.0)
        automations.MIRROR.queue_run_check("automation", "f4_probe")
        schedules.MIRROR.on_component_event(_scheduler_event())
        assert len(_timers()) == 2
    finally:
        automations.MIRROR.stop()
        schedules.MIRROR.stop()
