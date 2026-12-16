"""WIRE-NULL-TIMES-2670: three response models declared a time as a required string where the route answers null for a legitimate state.
Found by the search of PERSON-VALIDUNTIL-2670 (docs/changes/PERSON-VALIDUNTIL-2670.md, section 6). Production would log a "response
contract drift" and send the answer unchanged; under SW_WIRE_STRICT=1 (the backend tests) each case below was refused before the fix.

1. GET /ha/entities/{id} (`HaEntity`): an entity Home Assistant lists in its registry before any state arrived (a disabled entity)
   is stored by `ha_sync.apply_registry` without a state and without `state_seen_at`. The list model (`HaEntitiesEntity`, the same
   `entity_row`) already says `str | None` for both; the detail model said `str`.
2. GET /automations/{kind}/{id}/runs and .../runs/{run_id} (`AutomationsRunsItem`, `AutomationsRun`): a run that is still going (a
   delay, a wait) has `timestamp.finish: null` in Home Assistant's trace - `automation_trace` reads it as the result `running` and
   passes the end and the duration as null.
3. GET / POST /wiskey/managed (`WiskeyManagedManagedJob`, `WiskeyManagedPostUpgradeJob`, `WiskeyManagedPostRollbackJob`): a managed run
   is created with `finished_at: None` (and no Core gate yet) and answered at once while its worker thread runs; the existing tests ran
   the worker inline (`SPAWN = lambda fn: fn()`), so every recorded answer was already finished.

The cases run the real code: the route against the add-on's own database (1), the trace projection with Home Assistant's running-trace
shape (2), the managed install's routes against the fake platform of tests/test_wiskey_managed_install_2382.py with the worker held (3)."""
from __future__ import annotations

import datetime as dt
from typing import Any

import pytest
from test_wiskey_managed_install_2382 import API as MANAGED, _adopted, world  # noqa: F401 - `world`: the fake platform and bundle

from smplwise.i18n import localize
from smplwise.services import automation_trace as trace
from smplwise.services import ha_client, ha_sync
from smplwise.services import wiskey_managed_install as wmi
from smplwise.wire import automations as A

UTC = dt.timezone.utc


@pytest.fixture(autouse=True)
def _strict(monkeypatch):
    monkeypatch.setenv("SW_WIRE_STRICT", "1")  # drift raises (conftest sets it too; explicit here because the test is about it)


# ---------------------------------------------------------------- 1. an entity HA lists before any state


REGISTRY_ONLY = {"entity_id": "switch.spare_pump", "id": "reg-spare-pump", "unique_id": "spare-pump-1", "platform": "demo", "name": None,
                 "original_name": "Spare pump", "icon": None, "entity_category": None, "device_id": None, "area_id": None, "disabled_by": "user",
                 "hidden_by": None}


def test_an_entity_listed_before_any_state_answers_its_detail(client):
    with client.app.state.db.connection() as conn:
        ha_sync.apply_registry(conn, ha_client.registry_maps([REGISTRY_ONLY], [], [], []))
    r = client.get("/api/v1/ha/entities/switch.spare_pump")
    assert r.status_code == 200, r.text
    e = r.json()
    assert e["state"] is None and e["state_seen_at"] is None and e["fresh"] is False and e["disabled"] is True


def test_an_entity_with_a_state_still_answers_its_detail(client):
    with client.app.state.db.connection() as conn:
        ha_sync.apply_registry(conn, ha_client.registry_maps([REGISTRY_ONLY], [], [], []))
        conn.execute("UPDATE ha_entities SET state = 'off', state_seen_at = '2026-12-15T21:00:00Z' WHERE entity_id = 'switch.spare_pump'")
    r = client.get("/api/v1/ha/entities/switch.spare_pump")
    assert r.status_code == 200, r.text
    assert (r.json()["state"], r.json()["state_seen_at"]) == ("off", "2026-12-15T21:00:00Z")


# ---------------------------------------------------------------- 2. an automation run that is still going


def _names(entity_id: str) -> str:
    return {"binary_sensor.door": "Front door", "light.hall": "Hall"}.get(entity_id, entity_id)


def _entry(finish: Any) -> dict[str, Any]:
    """Home Assistant's `trace/get` shape: while the run waits in its second step, `state` is running, `script_execution` null and
    `timestamp.finish` null."""
    running = finish is None
    return {"run_id": "r7", "state": "running" if running else "stopped", "script_execution": None if running else "finished", "last_step": "action/1",
            "timestamp": {"start": "2026-12-15T21:00:00Z", "finish": finish}, "trigger": "state of binary_sensor.door",
            "trace": {"trigger/0": [{"path": "trigger/0", "timestamp": "2026-12-15T21:00:00Z",
                                     "changed_variables": {"trigger": {"description": "state of binary_sensor.door"}}}],
                      "action/0": [{"path": "action/0", "timestamp": "2026-12-15T21:00:00.100Z"}],
                      "action/1": [{"path": "action/1", "timestamp": "2026-12-15T21:00:00.200Z"}]}}


def _detail(entry: dict[str, Any]) -> dict[str, Any]:
    out = trace.detail(entry, step_paths=["actions.0", "actions.1"], sentences={"actions.0": "Hall", "actions.1": "Wait ten minutes"}, name_of=_names,
                       tz=UTC, user_name=lambda u: None)
    return localize(out, "he")  # as the route's `_out`: the sentences as text


def test_a_running_run_in_the_list_validates():
    row = localize(trace.summary(_entry(None), _names, UTC), "he")
    assert row["result"] == "running" and row["finished_at"] is None
    A.AutomationsRunsItem.model_validate(row)
    A.AutomationsRuns.model_validate({"items": [row]})


def test_a_running_run_trace_validates():
    d = _detail(_entry(None))
    assert d["result"] == "running" and d["finished_at"] is None and d["duration_ms"] is None
    assert [s["result"] for s in d["steps"]] == ["done", "running"]
    A.AutomationsRun.model_validate(d)


def test_a_finished_run_still_validates():
    entry = _entry("2026-12-15T21:10:00.200Z")
    A.AutomationsRunsItem.model_validate(localize(trace.summary(entry, _names, UTC), "he"))
    d = _detail(entry)
    assert isinstance(d["finished_at"], str) and isinstance(d["duration_ms"], int)
    A.AutomationsRun.model_validate(d)


# ---------------------------------------------------------------- 3. a managed WisKey run while it runs


@pytest.fixture()
def held(world, monkeypatch):  # noqa: F811
    """The worker is held (as the real thread is still running when the route answers) and run at the end, so the run lock is always freed."""
    pending: list[Any] = []
    monkeypatch.setattr(wmi, "SPAWN", lambda fn: pending.append(fn))
    yield pending
    while pending:
        pending.pop(0)()


def test_a_managed_run_answers_and_reads_as_running_until_it_ends(world, held):  # noqa: F811
    _adopted(world)
    c = world["client"]
    r = c.post(MANAGED + "/upgrade")
    assert r.status_code == 202, r.text
    job = r.json()["job"]
    assert job["state"] == "running" and job["finished_at"] is None and job["core_gate"] is None
    view = c.get(MANAGED)
    assert view.status_code == 200, view.text
    assert view.json()["running"] is True and view.json()["job"]["finished_at"] is None
    held.pop(0)()  # the worker ends the run
    job = c.get(MANAGED).json()["job"]
    assert job["state"] == "succeeded" and isinstance(job["finished_at"], str)


def test_the_owners_rollback_answers_while_it_runs(world, monkeypatch):  # noqa: F811
    """The forward run finishes inline (its answer is a finished job); then the rollback is held and answered while it runs."""
    _adopted(world)
    c = world["client"]
    assert c.post(MANAGED + "/upgrade").status_code == 202
    pending: list[Any] = []
    monkeypatch.setattr(wmi, "SPAWN", lambda fn: pending.append(fn))
    try:
        r = c.post(MANAGED + "/rollback")
        assert r.status_code == 202, r.text
        job = r.json()["job"]
        assert job["kind"] == "rollback" and job["state"] == "running" and job["finished_at"] is None
    finally:
        while pending:  # the held worker ends the rollback and frees the run lock
            pending.pop(0)()
