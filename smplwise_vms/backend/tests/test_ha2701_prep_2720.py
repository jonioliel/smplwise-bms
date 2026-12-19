"""HA-2701-PREP-2720: three small tripwires for the Home Assistant 2027.1 changes the early scan (rows 9, 11 and 16) marked as "no code change expected".

Each runs against fake data only (no Home Assistant, no network) and fails at once if Arx breaks under the new Home Assistant behaviour:
- row 9  (trace history kept per finish reason, `trace/list` sorted by time): the runs list must stay newest first and an old failed run must never be re-announced;
- row 11 (an action that names an entity of another domain raises `ServiceNotSupported`): no allowed action may pair a service with an entity of another domain
  (except the declared integration services on media players), and the bridge must answer such a refusal cleanly;
- row 16 (button event types revised: `single_press`, `multi_press`, `press_count`; later `multi_press_end` and `multi_press_ongoing` are removed): a press word Arx
  does not know stays the integration's own word, in the builder and in the event feed.
"""
from __future__ import annotations

import ast
import copy
import datetime as dt
import random

import pytest
from automations_fixture import *  # noqa: F401,F403
from automations_fixture import autos_app  # noqa: F401
from automations_fixture import API, item_by_name
from bridge_loader import init_tree
from smplwise.services import automation_model as model
from smplwise.services import correlation, ha_bridge, ha_sync
from smplwise.services import wall_buttons as wb
from smplwise.services.automation_text import ModelContext
from smplwise.services.automations import TRACE_LIST_MAX

# ================================================================ row 9: traces kept per finish reason

BUCKET = 5  # Home Assistant 2027.1: five stored runs per finish reason by default


def _file(fake, item_id):
    return next(i for i in fake.automations if str(i.get("id")) == item_id)


def _failed_rows(app):
    with app.state.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE source = 'automation.failed' ORDER BY first_at, id").fetchall()]


def _bucketed(fake, item_id):
    """The stored runs of one automation the way 2027.1 keeps them: a bucket per finish reason, five each (15 runs), listed bucket by bucket - not by time - with a
    failed run from a day ago (a rare failure persists) and a fresh one."""
    cfg = _file(fake, item_id)
    runs: list[dict] = []
    for i in range(BUCKET):
        runs.append(fake.add_run("automation", item_id, cfg, minutes_ago=10 + i))
        fake.traces[("automation", item_id)] = []  # the fake keeps five in all: collect the runs here instead
    for i in range(BUCKET):
        runs.append(fake.add_run("automation", item_id, cfg, minutes_ago=20 + i, conditions_pass=False))
        fake.traces[("automation", item_id)] = []
    old_error = fake.add_run("automation", item_id, cfg, minutes_ago=24 * 60, fail_step="action/0")
    fake.traces[("automation", item_id)] = []
    fresh_error = fake.add_run("automation", item_id, cfg, minutes_ago=1, fail_step="action/0")
    fake.traces[("automation", item_id)] = []
    runs += [old_error, fresh_error]
    listed = [dict(r) for r in runs]
    random.Random(7).shuffle(listed)  # the order Home Assistant lists them in is not a promise
    fake.traces[("automation", item_id)] = listed
    return runs, old_error, fresh_error


def test_runs_stay_newest_first_with_every_finish_reason_and_an_old_failure_is_never_announced(autos_app):
    app, s, c, fake, tr = autos_app
    it = item_by_name(c, "תאורה בפרוזדור בתנועה")
    runs, old_error, fresh_error = _bucketed(fake, it["id"])
    r = c.get(f"{API}/automations/automation/{it['id']}/runs")
    assert r.status_code == 200, r.text
    items = r.json()["items"]
    assert len(items) == len(runs) <= TRACE_LIST_MAX
    stamps = [x["at"] for x in items]
    assert stamps == sorted(stamps, reverse=True), "newest first, whatever order the buckets are listed in"
    by_id = {x["run_id"]: x["result"] for x in items}
    assert by_id[fresh_error["run_id"]] == "error" and by_id[old_error["run_id"]] == "error"
    assert sorted(by_id.values()).count("not_triggered") == BUCKET and sorted(by_id.values()).count("ok") == BUCKET
    rows = _failed_rows(app)
    assert len(rows) == 1, "only the fresh failure is news; the failed run kept from a day ago is history"
    assert fresh_error["run_id"] in rows[0]["link"] and old_error["run_id"] not in rows[0]["link"]
    c.get(f"{API}/automations/automation/{it['id']}/runs")  # read again: silent
    assert len(_failed_rows(app)) == 1 and _failed_rows(app)[0]["count"] == 1


# ================================================================ row 11: an action never names an entity of another domain

# Integration services (registered on the media-player platform) that take a media player: the one declared exception, true on every Home Assistant
DECLARED_CROSS_DOMAIN = {"webostv.button", "webostv.select_sound_output", "music_assistant.play_media", "music_assistant.transfer_queue"}


def test_no_allowed_action_pairs_a_service_with_an_entity_of_another_domain():
    crossing = {k for k, spec in ha_bridge.ACTIONS.items() if spec.get("entity_domain", spec["domain"]) != spec["domain"]}
    assert crossing == DECLARED_CROSS_DOMAIN, "a new cross-domain action needs a look at Home Assistant 2027.1 (ServiceNotSupported) first"
    for k in crossing:
        assert ha_bridge.ACTIONS[k]["entity_domain"] == "media_player"


@pytest.mark.parametrize("action_id", sorted(ha_bridge.ACTIONS))
def test_the_cleaned_call_of_every_action_names_an_entity_of_the_declared_domain(action_id):
    spec = ha_bridge.ACTIONS[action_id]
    domain = spec.get("entity_domain", spec["domain"])
    other = "lock" if domain != "lock" else "cover"
    with pytest.raises(Exception) as bad:  # the add-on refuses it before anything is sent
        ha_bridge.validate_action(action_id, f"{other}.x", {})
    assert getattr(bad.value, "code", None) == "action_domain_mismatch"
    try:
        _spec, data = ha_bridge.validate_action(action_id, f"{domain}.x", {})
    except Exception as exc:  # noqa: BLE001 - a required argument is missing: the domain check (first) passed
        assert getattr(exc, "code", None) == "validation"
        return
    assert data["entity_id"].split(".", 1)[0] == domain


def _function(tree: ast.Module, name: str):
    return next(n for n in ast.walk(tree) if isinstance(n, (ast.AsyncFunctionDef, ast.FunctionDef)) and n.name == name)


def test_the_bridge_answers_a_refused_service_call_cleanly():
    """Home Assistant 2027.1 raises ServiceNotSupported from `async_call`: the bridge's `execute` must answer `{ok: False, error: <class name>}` and never let it out."""
    execute = _function(init_tree(), "execute")
    calls = [n for n in ast.walk(execute) if isinstance(n, ast.Await) and isinstance(n.value, ast.Call) and getattr(n.value.func, "attr", "") == "async_call"]
    assert len(calls) == 1
    tries = [n for n in ast.walk(execute) if isinstance(n, ast.Try) and calls[0] in set(ast.walk(n))]
    guarded = [t for t in tries if any(isinstance(h.type, ast.Name) and h.type.id == "Exception" for h in t.handlers)]
    assert guarded, "async_call must sit in a try with an `except Exception` fallback"
    handler = next(h for h in guarded[0].handlers if isinstance(h.type, ast.Name) and h.type.id == "Exception")
    text = ast.unparse(handler)
    assert "'ok': False" in text and "type(exc).__name__" in text, text


# ================================================================ row 16: the revised button event types

NEW_WORDS = ("single_press", "multi_press", "multi_press_end", "multi_press_ongoing", "press_end", "press_start")
ON = ModelContext(wall_buttons=True)


def _cfg(trigger: dict) -> dict:
    return {"id": "1", "alias": "button", "description": "", "mode": "single", "triggers": [trigger],
            "conditions": [], "actions": [{"action": "light.turn_on", "target": {"entity_id": ["light.living"]}, "data": {}}]}


@pytest.mark.parametrize("word", NEW_WORDS)
def test_a_device_trigger_with_a_new_press_word_is_kept_as_the_integrations_own_word(word):
    raw = {"trigger": "device", "device_id": "dev1", "domain": "matter", "type": word, "subtype": "button_1"}
    assert wb.is_press(word, "button_1") and wb.is_button_trigger(raw)
    assert wb.press_kind(word) == wb.OTHER and wb.type_for(word, wb.OTHER) == word
    cfg = _cfg(raw)
    rd = model.config_to_draft("automation", copy.deepcopy(cfg), ON)
    block = rd.draft["triggers"][0]
    assert block["kind"] == "typed" and block["type"] == "button" and block["press"] == wb.OTHER and block["ha_type"] == word
    out = model.draft_to_config("automation", rd.draft, cfg, ON, item_id="1")
    assert model.dumps_exact(out) == model.dumps_exact(cfg), "unchanged, it is written back byte for byte"


@pytest.mark.parametrize("word", NEW_WORDS)
def test_the_event_feed_ignores_the_new_button_event_types_without_breaking(word):
    assert correlation.event_type_kind(word) is None
    assert correlation.tracked_kind("event.remote", "event", "button", "", [word, "single_press", "multi_press"]) is None
    old = {"entity_id": "event.remote", "state": "2026-12-18T09:00:00.000+00:00", "attributes": {"event_types": ["single_press", "multi_press"]}}
    new = {"entity_id": "event.remote", "state": "2026-12-18T09:00:01.000+00:00", "attributes": {"event_types": ["single_press", "multi_press"], "event_type": word, "press_count": 3}}
    assert not correlation.may_record(old, new)
    kept = ha_sync.trim_attributes({"event_type": word, "event_types": [word], "press_count": 3, "friendly_name": "x"}, "event")
    assert word in kept and "friendly_name" in kept  # the type is kept verbatim; the unknown attribute is simply dropped, never an error
