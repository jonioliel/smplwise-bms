"""HA-2701-READY-2810: the compatibility scan names the triggers Home Assistant 2027.1 starts to refuse (core#197554, merged 2026-12-17):
a trigger written with `options` whose `options` hold a field of the trigger itself (`alias`, `enabled`, `id`, `note`, `platform`,
`variables`). Until 2026.12 such a trigger loads, and the value inside `options` wins; from 2027.1 the automation fails its configuration check.
Pure data: no Home Assistant, no device, no network."""
from __future__ import annotations

import json

import pytest
from automations_fixture import API
from automations_fixture import autos_app  # noqa: F401 - the fixture
from smplwise.services import ha_compat

CODE = "trigger_options_base_key"


def _trig(options, key="trigger", **extra):
    return {key: "state", "options": options, **extra}


def _found(kind, cfg):
    return [(f["path"], f["keys"]) for f in ha_compat.scan_config(kind, cfg) if f["code"] == CODE]


@pytest.mark.parametrize("key", ["alias", "enabled", "id", "note", "platform", "variables"])
def test_every_base_field_inside_options_is_flagged(key):
    cfg = {"alias": "x", "triggers": [_trig({"entity_id": "light.hall", key: "secret-value"}, id="outer")], "actions": []}
    assert ha_compat.scan_config("automation", cfg) == [{"code": CODE, "path": "triggers[0]", "keys": [key]}]
    assert "secret-value" not in json.dumps(ha_compat.scan_config("automation", cfg)), "names only, never a value"


@pytest.mark.parametrize("trigger", [
    {"trigger": "state", "entity_id": "light.hall", "id": "a", "enabled": False},             # the flat style: these fields belong here
    {"trigger": "state", "id": "a", "options": {"entity_id": "light.hall", "to": "on"}},      # the right place next to `options`
    {"trigger": "state", "options": ["id"]},                                                  # not a mapping: not this finding
    {"trigger": "state", "entity_id": "light.hall", "options": {"id": "a"}},                  # refused today already, for another reason
    {"trigger": "state"},
])
def test_a_trigger_that_2027_1_judges_as_before_is_not_flagged(trigger):
    assert _found("automation", {"alias": "x", "triggers": [trigger], "actions": []}) == []


def test_only_triggers_count_at_every_nesting():
    cfg = {"trigger": _trig({"id": "a"}, key="platform"),  # the old spelling, a single mapping
           "triggers": [{"triggers": [_trig({"note": "n", "enabled": True})]}],
           "actions": [{"action": "notify.x", "data": {"platform": "x", "options": {"id": 1}}},  # somebody else's fields
                       {"choose": [{"conditions": [], "sequence": [{"wait_for_trigger": [_trig({"alias": "b"})]}]}]}]}
    assert _found("script", cfg) == [("trigger", ["id"]), ("triggers[0].triggers[0]", ["enabled", "note"]),
                                     ("actions[1].choose[0].sequence[0].wait_for_trigger[0]", ["alias"])]


def test_both_trigger_findings_of_2027_1_can_sit_on_one_trigger():
    cfg = {"triggers": [{"trigger": "light.turned_on", "options": {"behavior": "any", "id": "a"}}]}
    assert [f["code"] for f in ha_compat.scan_config("automation", cfg)] == ["trigger_behavior_legacy", CODE]


def test_the_code_is_counted_and_answered(autos_app):  # noqa: F811
    from smplwise.services import automations

    app, s, c, fake, tr = autos_app
    assert c.get(f"{API}/automations").status_code == 200
    before = c.get(f"{API}/automations/compat").json()["counts"][CODE]
    item = next(i for i in fake.automations if str(i.get("id")) == "1727000000002")
    item["triggers"] = [*(item.get("triggers") or []), _trig({"entity_id": "light.hall", "id": "a"})]
    automations.MIRROR.pull(None, "test")
    body = c.get(f"{API}/automations/compat").json()
    assert body["counts"][CODE] == before + 1
    hit = next(i for i in body["items"] if i["id"] == "1727000000002")
    assert any(x["code"] == CODE and x["keys"] == ["id"] for x in hit["issues"])
