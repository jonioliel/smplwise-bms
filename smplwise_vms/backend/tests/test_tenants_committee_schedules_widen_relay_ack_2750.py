"""TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750 (change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750.md): finding
C4 of the chain review of 2026-12-20 (question 1 = a) - widening the bound of an item whose schedule has a relay needs the relay
confirmation, like the exposure (row TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750).

By review F6 the administrator who widens a bound answers for the item from then on (it runs on his name and rights). So a PATCH that
offers a value the item did not offer before (a lower start of the bound, a higher end, or a step that is not a sub-grid of the old one) on
a schedule with an action on a plain switch (`has_relay`, read fresh) is refused 422 `tenants_committee_relay_ack` unless the body carries
`relay_ack: true`; nothing is written. The confirmation is recorded in the `committee.item_changed` log row (detail `relay_ack: true`) - who
is the row's user, when is the row's time - and in its audit row. Narrowing, a name or a pause needs none and records none; a schedule
without a relay needs none; the confirmation stands in for no other rule.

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


def _schedule(w, key: str, name: str, slots: list[dict]) -> None:
    from smplwise.services import schedules

    w.sids[key] = w.fake._add({"name": name, "weekdays": ["daily"], "repeat_type": "repeat", "timeslots": slots})
    schedules.MIRROR.pull(None, "test")


def _slot(start: str, stop: str, *actions: tuple[str, str]) -> dict:
    return {"start": start, "stop": stop, "conditions": [], "condition_type": None, "track_conditions": False,
            "actions": [{"service": s, "entity_id": e, "service_data": {}} for s, e in actions]}


def _relay_item(w) -> dict:
    """A schedule switching a plain (unmarked) relay at 08:00-10:00, its start exposed 07:00-09:00 on 15 minutes - with the confirmation."""
    _schedule(w, RELAY, "Lobby relay", [_slot("08:00:00", "10:00:00", ("switch.turn_on", "switch.hall_lights"))])
    with w.g.db.connection() as conn:
        conn.execute("DELETE FROM device_bulk_protected WHERE entity_id = 'switch.hall_lights'")
    return w.expose(RELAY, lo=420, hi=540, step=15, relay_ack=True)["item"]


def _patch(w, item_id: str, body: dict, headers: dict | None = None, expect: int = 200) -> dict:
    r = w.c.patch(f"{API}/tenants/committee/items/{item_id}", json=body, headers=headers)
    assert r.status_code == expect, r.text
    return r.json()


def _changed(w) -> list[dict]:
    return w.g.rows("SELECT at, actor_kind, actor_ref, detail_json FROM tenant_activity WHERE action = 'committee.item_changed' ORDER BY id")


def _audited(w) -> list[dict]:
    return w.g.rows("SELECT at, actor_user_id, decision, details_json FROM audit_log WHERE action = 'tenants.committee.item_changed' ORDER BY rowid")


def _bound(w, item_id: str) -> tuple:
    it = w.item_row(item_id)
    return it["value_min"], it["value_max"], it["step"], it["exposed_by"], it["revision"]


def _when(stamp: str) -> dt.datetime:
    return dt.datetime.fromisoformat(stamp.replace("Z", "+00:00"))


EXPOSER = ["tenants.view", "tenants.committee.expose", "schedule.view", "devices.read", "entity.state.read", "devices.control",
           "schedule.manage", "ha.entity.control"]


def _another_administrator(w, user: str = "eve") -> dict:
    """A second system administrator with the exposure's rights (the review's scenario: B widens what A exposed)."""
    from conftest import as_user

    w.c.get(f"{API}/me", headers=as_user(user))
    sens = ["tenants.committee.expose", "schedule.manage", "ha.entity.control"]
    r = w.c.post(f"{API}/access/roles", json={"name": f"exposer-{user}", "permissions": [x for x in EXPOSER if x not in sens], "sensitive": sens})
    assert r.status_code in (200, 201), r.text
    b = w.c.post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": f"dev-{user}", "role_id": r.json()["id"],
                                                 "scope_type": "installation", "scope_id": "*"})
    assert b.status_code == 201, b.text
    return as_user(user)


WIDER = {"lower_start": {"min": 405}, "higher_end": {"max": 555}, "finer_step": {"step": 5}}


# ================================================================ the rule

@pytest.mark.parametrize("ack", [{}, {"relay_ack": False}], ids=["left_out", "false"])
@pytest.mark.parametrize("wider", list(WIDER), ids=list(WIDER))
def test_widening_a_relay_item_without_the_confirmation_is_refused_and_nothing_is_written(w, wider, ack):
    """C4: a wider bound of a relay item - a lower start, a higher end or a finer step - without `relay_ack: true` is refused 422
    `tenants_committee_relay_ack` with its English text; the item keeps its bound, its exposer and its revision; no log row, no audit row."""
    item = _relay_item(w)
    before = _bound(w, item["id"])
    r = _patch(w, item["id"], {"revision": item["revision"], **WIDER[wider], **ack}, expect=422)
    assert r["code"] == "tenants_committee_relay_ack"
    assert r["details"]["message_en"].startswith("The schedule drives a relay")
    assert _bound(w, item["id"]) == before
    assert _changed(w) == [] and _audited(w) == []


@pytest.mark.parametrize("who", ["the_exposer", "another_administrator"])
def test_widening_a_relay_item_with_the_confirmation_is_saved_and_the_log_says_who_and_when(w, who):
    """C4: with `relay_ack: true` the wider bound is saved. The `committee.item_changed` row carries `relay_ack: true`; who = the row's
    user (`actor_kind` user, `actor_ref` the one who widened), when = the row's time; the audit row has it too with `actor_user_id`. When
    another administrator widens it the item moves to his name (review F6) - and now on his own confirmation."""
    item = _relay_item(w)
    first = w.item_row(item["id"])["exposed_by"]
    headers = _another_administrator(w) if who == "another_administrator" else None
    out = _patch(w, item["id"], {"revision": item["revision"], "max": 555, "relay_ack": True}, headers=headers)["item"]
    it = w.item_row(item["id"])
    assert (out["max"], it["value_max"]) == (555, 555)
    if who == "another_administrator":
        assert it["exposed_by"] != first and it["exposed_by"] == it["updated_by"], "review F6: the one who widened answers for it"
    else:
        assert it["exposed_by"] == first
    (row,) = _changed(w)
    detail = json.loads(row["detail_json"])
    assert detail["item"] == item["id"] and detail["relay_ack"] is True
    assert "value_max" in detail["what"] and ("exposed_by" in detail["what"]) == (who == "another_administrator")
    assert (row["actor_kind"], row["actor_ref"]) == ("user", it["updated_by"]), "who: the row's user"
    assert abs((_when(row["at"]) - _when(it["updated_at"])).total_seconds()) < 5, "when: the row's time"
    (audit,) = _audited(w)
    assert audit["actor_user_id"] == it["updated_by"] and audit["decision"] == "allowed"
    assert json.loads(audit["details_json"])["relay_ack"] is True


# ================================================================ what needs no confirmation

@pytest.mark.parametrize("body", [{"min": 450}, {"max": 510, "relay_ack": True}, {"step": 30, "min": 420, "max": 540}, {"name_he": "ממסר"},
                                  {"paused": True}], ids=["narrower", "narrower_sent_anyway", "coarser_step", "a_name", "a_pause"])
def test_narrowing_renaming_or_pausing_a_relay_item_needs_no_confirmation_and_records_none(w, body):
    """Only a wider bound moves the responsibility, so only a wider bound asks: a narrower bound, a coarser step on the same grid, a name and
    a pause are saved without `relay_ack`, and one sent anyway is not recorded (nothing was confirmed)."""
    item = _relay_item(w)
    _patch(w, item["id"], {"revision": item["revision"], **body})
    (row,) = _changed(w)
    assert "relay_ack" not in json.loads(row["detail_json"])


@pytest.mark.parametrize("ack", [{}, {"relay_ack": True}], ids=["left_out", "sent"])
def test_widening_an_item_without_a_relay_needs_no_confirmation_and_records_none(w, ack):
    """A light schedule (no switch): a wider bound is saved without the confirmation; one sent anyway is not recorded."""
    item = w.expose(OFFICE)["item"]
    _patch(w, item["id"], {"revision": item["revision"], "max": 555, **ack})
    assert w.item_row(item["id"])["value_max"] == 555
    (row,) = _changed(w)
    assert "relay_ack" not in json.loads(row["detail_json"])


# ================================================================ judged on a fresh read, and nothing else replaced

def test_a_relay_added_after_the_exposure_asks_for_the_confirmation_at_the_widening(w):
    """`has_relay` is computed on the widening's own fresh read, never on what the exposure saw: a light schedule exposed without a
    confirmation, then a relay added as a second action of the slot - widening its bound now asks for it, and records it."""
    from smplwise.services import schedules

    _schedule(w, RELAY, "Office light", [_slot("08:00:00", "10:00:00", ("light.turn_on", "light.office"))])
    item = w.expose(RELAY, lo=420, hi=540, step=15)["item"]
    w.fake.items[w.sids[RELAY]]["timeslots"][0]["actions"].append({"service": "switch.turn_on", "entity_id": "switch.hall_lights", "service_data": {}})
    schedules.MIRROR.pull(None, "test")
    with w.g.db.connection() as conn:
        conn.execute("DELETE FROM device_bulk_protected WHERE entity_id = 'switch.hall_lights'")
    assert _patch(w, item["id"], {"revision": item["revision"], "max": 555}, expect=422)["code"] == "tenants_committee_relay_ack"
    assert w.item_row(item["id"])["value_max"] == 540 and _changed(w) == []
    _patch(w, item["id"], {"revision": item["revision"], "max": 555, "relay_ack": True})
    (row,) = _changed(w)
    assert json.loads(row["detail_json"])["relay_ack"] is True


def test_the_confirmation_stands_in_for_no_other_rule(w):
    """With `relay_ack: true` a bound off its step is still refused for the bound, a stale revision for the revision; `relay_ack` is a
    strict boolean (a string, a number or null is the 422 `validation`). Nothing is written by any of them."""
    item = _relay_item(w)
    before = _bound(w, item["id"])
    assert _patch(w, item["id"], {"revision": item["revision"], "max": 550, "relay_ack": True}, expect=422)["code"] == "tenants_committee_bound"
    assert _patch(w, item["id"], {"revision": item["revision"] + 7, "max": 555, "relay_ack": True}, expect=409)["code"] == "tenants_committee_item_moved"
    for bad in ("yes", 1, None):
        assert _patch(w, item["id"], {"revision": item["revision"], "max": 555, "relay_ack": bad}, expect=422)["code"] == "validation", bad
    assert _bound(w, item["id"]) == before and _changed(w) == []
