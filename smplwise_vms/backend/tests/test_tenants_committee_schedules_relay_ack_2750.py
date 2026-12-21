"""TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 (change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750.md): finding R6 of the
review of row TENANTS-COMMITTEE-SCHEDULES-UI-2750, question 1 = a - the relay confirmation becomes the server's rule.

A schedule with an action on a plain switch (the class `switch`: a relay - the system cannot see what is wired to it, a lock, a siren or
a gate would move with the committee's change) is exposed only when the exposure body carries `relay_ack: true`. Without it the exposure
is refused (422 `tenants_committee_relay_ack`) and nothing is written. The confirmation is recorded in the exposure's log row
(`committee.item_exposed`, detail `relay_ack: true`) - who is the row's user, when is the row's time - and in its audit row. A schedule
without a relay needs no confirmation and records none. The confirmation never stands in for any other rule.

Fake scheduler component and bridge only (tests/fake_scheduler.py): nothing reaches a network, Home Assistant or a device. Invented names."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from committee_items_world import OFFICE, build_world, teardown_world
from tenants_gate_world import API

RELAY = "relay"


@pytest.fixture()
def w(settings, monkeypatch):
    world = build_world(settings, monkeypatch)
    yield world
    teardown_world()


def _schedule(w, key: str, name: str, service: str, entity_id: str, start: str = "08:00:00", stop: str | None = "10:00:00") -> None:
    from smplwise.services import schedules

    w.sids[key] = w.fake._add({"name": name, "weekdays": ["daily"], "repeat_type": "repeat",
                               "timeslots": [{"start": start, "stop": stop, "conditions": [], "condition_type": None, "track_conditions": False,
                                              "actions": [{"service": service, "entity_id": entity_id, "service_data": {}}]}]})
    schedules.MIRROR.pull(None, "test")


def _relay(w, *, protected: bool = False) -> None:
    """A schedule switching a plain relay; the world marks `switch.hall_lights` protected - unmarked unless `protected`."""
    _schedule(w, RELAY, "Lobby relay", "switch.turn_on", "switch.hall_lights")
    if not protected:
        with w.g.db.connection() as conn:
            conn.execute("DELETE FROM device_bulk_protected WHERE entity_id = 'switch.hall_lights'")


def _exposed(w) -> list[dict]:
    return w.g.rows("SELECT at, actor_kind, actor_ref, detail_json FROM tenant_activity WHERE action = 'committee.item_exposed' ORDER BY id")


def _audited(w) -> list[dict]:
    return w.g.rows("SELECT at, actor_user_id, decision, details_json FROM audit_log WHERE action = 'tenants.committee.item_exposed' ORDER BY rowid")


def _when(stamp: str) -> dt.datetime:
    return dt.datetime.fromisoformat(stamp.replace("Z", "+00:00"))


@pytest.mark.parametrize("protected", [False, True], ids=["plain", "protected"])
@pytest.mark.parametrize("ack", [{}, {"relay_ack": False}], ids=["left_out", "false"])
def test_a_relay_schedule_is_not_exposed_without_the_confirmation(w, protected, ack):
    """Review R6: the check box was the screen's only; an exposure sent any other way skipped it. Now the server refuses it - a plain
    relay or a protected one alike - and writes nothing: no item, no log row."""
    _relay(w, protected=protected)
    r = w.expose(RELAY, expect=422, lo=420, hi=540, step=15, **ack)
    assert r["code"] == "tenants_committee_relay_ack"
    assert r["details"]["message_en"] and "relay" in r["details"]["message_en"]
    assert w.g.rows("SELECT id FROM tenant_committee_items") == []
    assert _exposed(w) == [] and _audited(w) == []


def test_a_relay_schedule_with_the_confirmation_is_exposed_and_the_log_says_who_and_when(w):
    _relay(w)
    item = w.expose(RELAY, lo=420, hi=540, step=15, relay_ack=True)["item"]
    assert item["sensitive"] is False, "the confirmation changes no rule: an unmarked relay stays plain"
    (row,) = _exposed(w)
    detail = json.loads(row["detail_json"])
    assert detail["item"] == item["id"] and detail["relay_ack"] is True
    assert (row["actor_kind"], row["actor_ref"]) == ("user", item["exposed_by"]), "who confirmed"
    assert abs(_when(row["at"]) - _when(item["exposed_at"])) <= dt.timedelta(seconds=5), "when it was confirmed"
    (audit,) = _audited(w)
    assert audit["decision"] == "allowed" and audit["actor_user_id"] == item["exposed_by"]
    assert json.loads(audit["details_json"])["relay_ack"] is True


@pytest.mark.parametrize("ack", [{}, {"relay_ack": True}], ids=["left_out", "sent"])
def test_a_schedule_without_a_relay_needs_no_confirmation_and_records_none(w, ack):
    item = w.expose(OFFICE, **ack)["item"]
    (row,) = _exposed(w)
    detail = json.loads(row["detail_json"])
    assert detail["item"] == item["id"] and "relay_ack" not in detail, "nothing to confirm on a light"


def _light_and_relay(w, where: str) -> None:
    """A schedule whose exposed value (slot 0, the start) belongs to a light, with a plain relay further on: in a second slot, or as the
    second action of the same slot."""
    from smplwise.services import schedules

    light = {"service": "light.turn_on", "entity_id": "light.office", "service_data": {}}
    relay = {"service": "switch.turn_on", "entity_id": "switch.hall_lights", "service_data": {}}

    def slot(start: str, stop: str, actions: list[dict]) -> dict:
        return {"start": start, "stop": stop, "conditions": [], "condition_type": None, "track_conditions": False, "actions": actions}

    slots = ([slot("08:00:00", "10:00:00", [light]), slot("12:00:00", "14:00:00", [relay])] if where == "second_slot"
             else [slot("08:00:00", "10:00:00", [light, relay])])
    w.sids[RELAY] = w.fake._add({"name": "Office light and relay", "weekdays": ["daily"], "repeat_type": "repeat", "timeslots": slots})
    schedules.MIRROR.pull(None, "test")
    with w.g.db.connection() as conn:
        conn.execute("DELETE FROM device_bulk_protected WHERE entity_id = 'switch.hall_lights'")


@pytest.mark.parametrize("where", ["second_slot", "second_action"])
def test_a_relay_anywhere_in_the_schedule_needs_the_confirmation(w, where):
    """Chain review C5 (a), mutants N9 / N9b: the relay is not where the exposed value is - in the schedule's second slot, or as the
    second action of the exposed slot. It moves with the committee's change all the same, so the confirmation is asked and recorded."""
    _light_and_relay(w, where)
    r = w.expose(RELAY, expect=422, lo=420, hi=540, step=15)
    assert r["code"] == "tenants_committee_relay_ack"
    assert w.g.rows("SELECT id FROM tenant_committee_items") == [] and _exposed(w) == []
    item = w.expose(RELAY, lo=420, hi=540, step=15, relay_ack=True)["item"]
    (row,) = _exposed(w)
    detail = json.loads(row["detail_json"])
    assert detail["item"] == item["id"] and detail["relay_ack"] is True


def test_the_confirmation_stands_in_for_no_other_rule(w):
    """The content's rules come first and the confirmation never replaces one: a relay with a bound off its step is refused for the
    bound; the confirmation is a strict boolean."""
    _relay(w)
    r = w.expose(RELAY, expect=422, lo=420, hi=540, step=7, relay_ack=True)
    assert r["code"] == "tenants_committee_bound"
    body = w.body(RELAY, lo=420, hi=540, step=15)
    body.update(name_he="ממסר הלובי", name_en="Lobby relay", base_revision=w.revision(RELAY), relay_ack="yes")
    assert w.c.post(f"{API}/tenants/committee/items", json=body).status_code == 422
    assert w.g.rows("SELECT id FROM tenant_committee_items") == [] and _exposed(w) == []
