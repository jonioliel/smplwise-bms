"""SCHEDULE-AREA-TARGET-2850, the bridge 0.11.0: the one action of a slot of a schedule on a place, and the service it names. The policy is loaded alone, the
service in the real integration under the key-rotation harness; nothing here reaches a Home Assistant."""
from __future__ import annotations

import asyncio
from types import SimpleNamespace

import keyrot_harness as kh
import pytest
import test_bridge_schedule_service as tbs
from bridge_loader import load

policy = load("schedule_policy")
fence = load("schedule_fence")
service = load("schedule_service")

RUN = "smplwise_bridge.run_target"
TID = "0123456789abcdef01234567"


@pytest.fixture(autouse=True)
def fake_ha(monkeypatch):
    monkeypatch.setattr(service, "_ha", lambda: SimpleNamespace(Context=tbs.FakeContext, Unauthorized=tbs.FakeUnauthorized, ServiceValidationError=ValueError, POLICY_CONTROL="control"))
    monkeypatch.setattr(service, "_registry", lambda hass: hass.registry)
    monkeypatch.setattr(service, "ID_POLL_INTERVAL_S", 0.01)
    monkeypatch.setattr(service, "ID_POLL_TIMEOUT_S", 0.3)


def run_action(**kw):
    return {"service": RUN, "service_data": {"target_id": TID}, **kw}


def payload(*slots):
    return {"weekdays": ["daily"], "repeat_type": "repeat", "name": "Floor off",
            "timeslots": [{"start": f"{20 + n}:00:00", "stop": None, "conditions": [], "condition_type": None, "track_conditions": False, "actions": list(a)} for n, a in enumerate(slots)]}


def refs(*slots):
    return policy._validate_slot({**payload(*slots)["timeslots"][0]}, "timeslots[0]")


def test_the_action_with_the_id_alone_is_accepted():
    assert refs([run_action()]) == [] and refs([run_action(entity_id=None)]) == []


@pytest.mark.parametrize(("actions", "path"), [
    ([run_action(), run_action()], "timeslots[0].actions"),
    ([run_action(), {"service": "light.turn_off", "entity_id": "light.hall", "service_data": {}}], "timeslots[0].actions"),
    ([run_action(entity_id="light.hall")], "timeslots[0].actions[0].entity_id"),
    ([run_action(service_data={})], "timeslots[0].actions[0].service_data"),
    ([run_action(service_data={"target_id": TID, "entity_id": "light.hall"})], "timeslots[0].actions[0].service_data"),
    ([run_action(service_data={"target_id": TID.upper()})], "timeslots[0].actions[0].service_data"),
    ([run_action(service_data={"target_id": TID + "\n"})], "timeslots[0].actions[0].service_data"),
    ([run_action(service_data={"target_id": 7})], "timeslots[0].actions[0].service_data"),
])
def test_anything_beside_it_is_refused(actions, path):
    with pytest.raises(policy.PolicyError) as e:
        refs(actions)
    assert (e.value.code, e.value.path) == ("invalid_payload", path)


def test_another_service_of_the_bridge_is_not_an_action():
    with pytest.raises(policy.PolicyError) as e:
        refs([{"service": "smplwise_bridge.execute", "entity_id": "light.hall", "service_data": {}}])
    assert e.value.code == "service_not_allowed"


def test_the_fence_of_a_person_of_arx_lets_it_pass_new_and_existing():
    for extended in (False, True):
        assert fence.run_items([(RUN, None)], extended) == ([], None)
    state = SimpleNamespace(attributes={"entities": [], "actions": [{"service": RUN, "data": {"target_id": TID}}]})
    hass = SimpleNamespace(states=SimpleNamespace(get=lambda eid: state))
    for op in ("enable", "copy"):
        assert asyncio.run(fence.schedule_refusal(hass, None, op, [], {"schedule_entity_id": "switch.schedule_1"}, frozenset(), False)) is None


def test_a_schedule_on_a_place_is_written_to_the_component():
    hass = tbs.FakeHass(tbs.FakeUser(admin=False, allowed=set()))
    answer = tbs.call(hass, tbs.body("add", payload=payload([run_action()])))
    assert answer["ok"] is True, answer


@pytest.fixture()
def side():
    s = kh.BridgeSide(lambda: (_ for _ in ()).throw(AssertionError("no add-on here")), "0123456789abcdef" * 4, kh.Clock())
    yield s
    s.stop()


def test_the_service_says_that_the_target_is_due_and_nothing_more(side):
    who = object()
    assert side.call_service("smplwise_bridge", "run_target", {"target_id": TID, "entity_id": "light.hall"}, context=who) is None
    assert side.hass.fired == [("smplwise_arx_schedule_target", {"target_id": TID}, who)]


@pytest.mark.parametrize("data", [{}, {"target_id": "x"}, {"target_id": TID + "0"}, {"target_id": None}])
def test_a_call_without_an_id_is_refused(side, data):
    with pytest.raises(kh.ServiceValidationError):
        side.call_service("smplwise_bridge", "run_target", data)
    assert side.hass.fired == []


def test_the_service_leaves_with_the_integration(side):
    services = side.hass.services
    assert services.has("smplwise_bridge", "run_target")
    side.stop()
    assert not services.has("smplwise_bridge", "run_target")
