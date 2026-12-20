"""TENANTS-COMMITTEE-SCHEDULES-UI-2750: what the management board's exposure preview says before a schedule value is exposed to a
building's committee (change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md; the review of row SCHEDULES, F2 (c), F3 and its
opinion on question 3).

The preview answer gains `warnings`, closed words in a fixed order, that the panel draws one line each:

* `relay` - a plain switch: the system cannot see what a relay drives (a lock, a siren or a gate wired to it would move too);
* `protected` - a device carrying the switch-protection mark: every change waits for a manager;
* `door` - a door, gate or garage: every change waits for a manager;
* `lowering` - a change may lower security: the approver confirms it explicitly;
* `disabled` - the schedule is off: every change waits for a manager;
* `other_building` - a device of the schedule is placed in another building.

INFORMATION ONLY: the rules that decide are unchanged (a helper, a script, a scene, an alarm, a siren or a lock is still refused; what
waits for a manager is still `sensitive`). Everything runs against the fake scheduler component and bridge (tests/fake_scheduler.py);
nothing reaches a network, Home Assistant or a device. Invented names only.
"""
from __future__ import annotations

import typing

import pytest
from committee_items_world import GATE, OFFICE, build_world, teardown_world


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


def _state(w, eid: str, state: str, attrs: dict, name: str | None = None) -> None:
    """An entity as Home Assistant reports it now (the system's entity table and the fake bridge's world)."""
    from smplwise.services import ha_sync

    st = {"entity_id": eid, "state": state, "attributes": {"friendly_name": name or eid, **attrs}, "last_changed": "2026-12-19T09:00:00+00:00",
          "last_updated": "2026-12-19T09:00:00+00:00"}
    w.fake.world[eid] = st
    with w.g.db.connection() as conn:
        ha_sync.upsert_state(conn, st)


def _unmark(w, entity_id: str) -> None:
    with w.g.db.connection() as conn:
        conn.execute("DELETE FROM device_bulk_protected WHERE entity_id = ?", (entity_id,))


def _mark(w, entity_id: str) -> None:
    with w.g.db.connection() as conn:
        conn.execute("INSERT INTO device_bulk_protected(entity_id, source, marked_at, reviewed) VALUES (?, 'manual', ?, 1)",
                     (entity_id, "2026-12-19T09:00:00Z"))


def _place(w, entity_id: str, floor_key: str) -> None:
    """The home mapping places the entity's area on one of our floors (the per-area row: services/building_scope.py)."""
    stamp = "2026-12-19T09:00:00Z"
    with w.g.db.connection() as conn:
        conn.execute("INSERT OR REPLACE INTO ha_areas(area_id, name, floor_id, icon, position, updated_at) VALUES ('area_t2750', 'Area', NULL, NULL, 0, ?)",
                     (stamp,))
        conn.execute("UPDATE ha_entities SET area_id = 'area_t2750' WHERE entity_id = ?", (entity_id,))
        conn.execute("INSERT OR REPLACE INTO home_area_links(area_id, floor_id, updated_at, updated_by) VALUES ('area_t2750', ?, ?, 'test')",
                     (w.g.ids[floor_key], stamp))


def test_a_plain_light_has_no_warning(w):
    r = w.preview()
    assert r["warnings"] == []
    assert (r["sensitive"], r["enabled"]) == (False, True)


def test_a_plain_relay_says_the_system_cannot_see_what_it_drives(w):
    """F2 (c): a plain switch stays plain (its changes are not held), but the administrator reads that a relay may drive anything."""
    _schedule(w, "relay", "Lobby relay", "switch.turn_on", "switch.hall_lights")
    _unmark(w, "switch.hall_lights")
    r = w.preview(pattern="relay", lo=420, hi=540, step=15)
    assert r["warnings"] == ["relay"]
    assert r["sensitive"] is False, "information only: an unmarked relay is still plain"


def test_the_relay_warning_is_the_relay_ack_rule_itself(w, monkeypatch):
    """RELEASE-2750-TRAIN (the chain review's C1): the preview's `relay` warning is `has_relay`, the rule that asks for `relay_ack` at
    the exposure - if the rule says no relay the warning says none, and if it says relay the warning says it, whatever the classes."""
    from smplwise.services import committee_schedules as cs

    _schedule(w, "relay", "Lobby relay", "switch.turn_on", "switch.hall_lights")
    _unmark(w, "switch.hall_lights")
    real = cs.has_relay
    monkeypatch.setattr(cs, "has_relay", lambda cls: False)
    assert "relay" not in w.preview(pattern="relay", lo=420, hi=540, step=15)["warnings"]
    monkeypatch.setattr(cs, "has_relay", lambda cls: True)
    assert w.preview()["warnings"][:1] == ["relay"], "a plain light the rule calls a relay: the warning follows the rule"
    monkeypatch.setattr(cs, "has_relay", real)
    assert w.preview(pattern="relay", lo=420, hi=540, step=15)["warnings"] == ["relay"]


def test_a_protected_relay_says_protected_and_waits(w):
    """F2: a switch carrying the protection mark - every change will wait for a manager, and the preview says why."""
    _schedule(w, "relay", "Lobby relay", "switch.turn_on", "switch.hall_lights")
    _unmark(w, "switch.hall_lights")
    _mark(w, "switch.hall_lights")
    r = w.preview(pattern="relay", lo=420, hi=540, step=15)
    assert r["warnings"] == ["relay", "protected"]
    assert r["sensitive"] is True


def test_a_gate_that_is_off_says_door_and_disabled_in_order(w):
    """The gate pattern is a door-class cover and the schedule is disabled (F3): both are said, in the fixed order; `lowering` follows
    the classifier's own flag."""
    r = w.preview(pattern=GATE, slot=0, fld="start", lo=360, hi=450, step=15)
    assert r["enabled"] is False and r["sensitive"] is True
    assert "door" in r["warnings"] and "disabled" in r["warnings"]
    assert ("lowering" in r["warnings"]) is r["lowering"]
    order = ["relay", "protected", "door", "lowering", "disabled", "other_building"]
    assert r["warnings"] == [x for x in order if x in r["warnings"]]


def test_a_schedule_that_is_off_says_disabled(w):
    from smplwise.services import schedules

    w.fake.items[w.sids[OFFICE]]["enabled"] = False
    schedules.MIRROR.pull(None, "test")
    assert w.preview()["warnings"] == ["disabled"]


def test_a_device_placed_in_another_building_is_said(w):
    """The review's opinion on question 3: no refusal (the exposer holds the rights over every device), but the preview says it."""
    _place(w, "light.office", "floor_b1")
    assert w.preview()["warnings"] == ["other_building"]
    _place(w, "light.office", "floor2")  # the committee's own building
    assert w.preview()["warnings"] == []


def test_the_warnings_change_no_rule(w):
    """A relay with its warning is exposed with its confirmation (plain), and a helper is still refused before any preview answer."""
    _schedule(w, "relay", "Lobby relay", "switch.turn_on", "switch.hall_lights")
    _unmark(w, "switch.hall_lights")
    item = w.expose("relay", lo=420, hi=540, step=15, relay_ack=True)["item"]  # TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750
    assert item["sensitive"] is False
    _state(w, "input_boolean.lobby_mode", "off", {}, name="Lobby mode")
    _schedule(w, "helper", "Lobby mode at night", "input_boolean.turn_on", "input_boolean.lobby_mode", start="22:00:00", stop="23:00:00")
    assert w.preview(pattern="helper", lo=1260, hi=1350, step=30, expect=422)["code"] == "tenants_committee_not_understood"


def test_the_wire_model_names_exactly_the_closed_words():
    from smplwise.services import committee_schedules as S
    from smplwise.wire import tenants_committee_items as W

    field = W.TenantCommitteePreview.model_fields["warnings"]
    (inner,) = typing.get_args(field.annotation)
    assert tuple(typing.get_args(inner)) == S.PREVIEW_WARNINGS
