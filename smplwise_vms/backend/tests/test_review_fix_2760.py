"""REVIEW-FIX-2760 (change note docs/changes/REVIEW-FIX-2760.md): four findings of the review of what 2.76 adds on 2.75 (21.12.2026).

1. A request WAITING for a manager could not be closed by the system: `waiting_approval` never moves to `failed` (the forward-only rule of
   migration 0258), so pausing its item, a manager's approve that finds something changed, and an item that stops all ended in an unexpected
   error, and the item was neither paused nor stopped. Such a request now ends `expired` with the reason, as after a restore.
2. A bound was written over whatever the item had become while the schedule was read (the read releases the write lock).
5. The diagnostics file of a support window kept the overall status of the whole system over the checks it lists.
6. The read that settles a change took the new value as proof, whatever else in the schedule had changed meanwhile.

Fake scheduler component and bridge only: nothing reaches a network, Home Assistant or a device. Invented names."""
from __future__ import annotations

import datetime as dt

import httpx
import pytest
from committee_items_world import OFFICE, build_world, teardown_world
from tenants_gate_world import API
from test_tenants_committee_schedules_2740 import _activity, _during_the_read
from test_tenants_committee_schedules_widen_relay_ack_2750 import _bound, _changed, _patch, _relay_item, _schedule

LEGACY = "legacy"


@pytest.fixture()
def w(settings, monkeypatch):
    world = build_world(settings, monkeypatch)
    yield world
    teardown_world()


def _waiting(w) -> tuple[dict, dict]:
    """The office schedule's start exposed (07:00-09:00, now 08:00) in a building in approval mode, and a request for 07:30 that waits."""
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    ch = w.ask(item["id"], 480, 450)["change"]
    assert w.change_row(ch["id"])["state"] == "waiting_approval"
    return item, ch


def _closed(w, change_id: str, reason: str) -> None:
    row = w.change_row(change_id)
    assert (row["state"], row["reason"]) == ("expired", reason)
    assert [x for x in _activity(w, "committee.change_expired") if change_id in x["detail_json"] and reason in x["detail_json"]], "no log row"
    assert not [x for x in _activity(w, "committee.change_failed") if change_id in x["detail_json"]]
    assert w.edits() == [], "nothing is sent"


# ================================================================ 1: a waiting request can be closed

def test_pausing_an_item_with_a_waiting_request_pauses_it_and_closes_the_request(w):
    item, ch = _waiting(w)
    cur = w.item(item["id"])
    p = w.c.patch(f"{API}/tenants/committee/items/{item['id']}", json={"revision": cur["revision"], "paused": True})
    assert p.status_code == 200, p.text
    assert w.item_row(item["id"])["state"] == "paused"
    _closed(w, ch["id"], "item_paused")
    seen = w.gate_items()["items"][0]
    assert (seen["state"], seen["change"]["state"], seen["change"]["reason"]) == ("paused", "expired", "item_paused"), "the phone reads why"
    assert w.c.post(f"{API}/tenants/committee/changes/{ch['id']}/approve", json={}).status_code == 409


def _narrow(w, item: dict) -> None:
    _patch(w, item["id"], {"revision": w.item(item["id"])["revision"], "min": 465, "max": 540})


def _seat_ends(w, item: dict) -> None:
    with w.g.db.connection() as conn:
        conn.execute("UPDATE tenant_committee_members SET state = 'suspended' WHERE id = ?", (w.member["id"],))


def _changed_outside(w, item: dict) -> None:
    w.slot(OFFICE, 1)["start"] = "20:00:00"  # another part of the schedule


def _value_far_outside(w, item: dict) -> None:
    w.slot(OFFICE, 0)["start"] = "10:00:00"  # the exposed value, outside the bound: the item stops before the request is judged


def _schedule_gone(w, item: dict) -> None:
    w.fake.items.pop(w.sids[OFFICE])


@pytest.mark.parametrize("act, reason, stopped", [
    (_narrow, "out_of_bound", None), (_seat_ends, "seat_lost", None), (_changed_outside, "changed_outside", "changed_outside"),
    (_value_far_outside, "needs_exposure", "changed_outside"), (_schedule_gone, "item_gone", "schedule_gone"),
], ids=["bound_narrowed", "seat_ended", "changed_outside", "value_outside_the_bound", "schedule_gone"])
def test_an_approval_that_finds_something_changed_closes_the_request_and_says_why(w, act, reason, stopped):
    item, ch = _waiting(w)
    act(w, item)
    done = w.decide(ch["id"], "approve", {})["change"]
    assert (done["state"], done["reason"]) == ("expired", reason)
    _closed(w, ch["id"], reason)
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == (("needs_exposure", stopped) if stopped else ("active", None))


def test_an_item_that_stops_closes_its_waiting_request(w):
    from smplwise.services.tenants import activity
    from smplwise.services.tenants import committee_items as I

    item, ch = _waiting(w)
    with w.g.db.connection() as conn:
        I.break_item(conn, I.get_item(conn, item["id"]), "authority_lost", activity.Actor("system", "test"))
    assert w.item_row(item["id"])["state"] == "needs_exposure"
    _closed(w, ch["id"], "needs_exposure")


# ================================================================ 2: a bound is written over the item it was judged on

def test_a_bound_narrowed_during_the_read_is_not_widened_back(w, monkeypatch):
    """The dialog sends the bound with a new name. While administrator A's read is in flight administrator B narrows the relay's bound: A's
    write would put the wide bound back - with no relay confirmation and no word in the log."""
    item = _relay_item(w)
    _during_the_read(w, monkeypatch, lambda conn: conn.execute(
        "UPDATE tenant_committee_items SET value_min = 465, value_max = 495, revision = revision + 1, updated_by = 'dev-eve' WHERE id = ?", (item["id"],)))
    before = len(_changed(w))
    out = _patch(w, item["id"], {"revision": item["revision"], "min": 420, "max": 540, "step": 15, "name_he": "ממסר הלובי"}, expect=409)
    assert out["code"] == "tenants_committee_item_moved"
    assert _bound(w, item["id"])[:3] == (465, 495, 15) and len(_changed(w)) == before
    now = w.item(item["id"])
    out = _patch(w, item["id"], {"revision": now["revision"], "min": 420, "max": 540, "step": 15}, expect=422)
    assert out["code"] == "tenants_committee_relay_ack", "asked again on what is there now, widening a relay needs its confirmation"


def test_an_item_removed_during_the_read_does_not_come_back(w, monkeypatch):
    item = _relay_item(w)
    _during_the_read(w, monkeypatch, lambda conn: conn.execute(
        "UPDATE tenant_committee_items SET state = 'withdrawn', withdrawn_at = '2026-12-19T09:00:00Z', revision = revision + 1 WHERE id = ?",
        (item["id"],)))
    out = _patch(w, item["id"], {"revision": item["revision"], "min": 435, "max": 540, "paused": False}, expect=409)
    assert out["code"] == "tenants_committee_item_moved"
    assert w.item_row(item["id"])["state"] == "withdrawn" and w.gate_items()["items"] == []


# ================================================================ 5: the diagnostics file's own overall status

@pytest.mark.parametrize("shown, expect", [("ok", "ok"), ("warn", "warn"), ("error", "error")])
def test_the_diagnostics_file_counts_only_the_checks_it_lists(w, shown, expect):
    """A warning of a check the file does not hold left `status: warn` over checks that are all fine: a riddle, and a hint that something is
    hidden."""
    from smplwise.services import support_technical

    def check(cid: str, status: str) -> dict:
        return {"id": cid, "label": cid, "status": status, "level": {"ok": "ok", "warn": "warning", "error": "error"}[status], "detail": "", "meta": {}}

    report = {"status": "error", "level": "error", "checks": [check("db", "ok"), check("storage", shown), check("recorder_time_7", "ok"),
                                                              check("public_origin", "error")]}
    with w.g.db.connection(mode="read") as conn:
        health = support_technical.diagnostics(conn, report, None)["health"]
    assert [c["id"] for c in health["checks"]] == ["db", "storage", "recorder_time_7"]
    assert health["status"] == expect


# ================================================================ 6: the new value is not proof that the rest is what was exposed

class _Swap:
    """After the edit reached the component, somebody replaces the light by a relay in Home Assistant, before the settling read. `lost`: the
    answer of the edit never arrives; `blind`: how many reads after the edit fail."""

    def __init__(self, w, monkeypatch, *, lost: bool = False, blind: int = 0, pattern: str = OFFICE, swap: bool = True) -> None:
        self.edited, self.blind = False, blind
        real_bridge, real_ws = w.tr.bridge, w.tr.ws

        def bridge(payload):
            out = real_bridge(payload)
            if payload.get("op") == "edit":
                self.edited = True
                if swap:
                    w.slot(pattern, 0)["actions"] = [{"service": "switch.turn_on", "entity_id": "switch.hall_lights", "service_data": {}}]
                if lost:
                    raise httpx.ReadTimeout("the answer was lost")
            return out

        def ws(msg_type, **kw):
            if self.edited and self.blind > 0 and msg_type == "scheduler/item":
                self.blind -= 1
                from smplwise.errors import ApiError

                raise ApiError(503, "ha_unavailable", "busy")
            return real_ws(msg_type, **kw)

        monkeypatch.setattr(w.tr, "bridge", bridge)
        monkeypatch.setattr(w.tr, "ws", ws)


def _stopped_outside(w, item: dict, change_id: str) -> None:
    row = w.change_row(change_id)
    assert (row["state"], row["reason"]) == ("failed", "changed_outside") and row["applied_at"] is None
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == ("needs_exposure", "changed_outside"), "the relay was never exposed"
    assert len(w.edits()) == 1, "a read, never a write"
    w.ask(item["id"], 450, 465, expect=409)


@pytest.mark.parametrize("lost", [False, True], ids=["answered", "answer_lost"])
def test_a_schedule_changed_beside_the_new_value_stops_the_item(w, monkeypatch, lost):
    item = w.expose()["item"]
    _Swap(w, monkeypatch, lost=lost)
    ch = w.ask(item["id"], 480, 450)["change"]
    assert w.slot(OFFICE, 0)["start"] == "07:30:00", "the new value is in"
    _stopped_outside(w, item, ch["id"])


def test_a_schedule_changed_before_the_janitors_read_stops_the_item(w, monkeypatch):
    item = w.expose()["item"]
    s = _Swap(w, monkeypatch, blind=10**6)
    ch = w.ask(item["id"], 480, 450)["change"]
    assert w.change_row(ch["id"])["state"] == "unknown"
    s.blind = 0
    w.run()
    _stopped_outside(w, item, ch["id"])


def _legacy_item(w) -> dict:
    """A light schedule kept in an older form (the target inside the service data): the product's own edit rewrites that form."""
    _schedule(w, LEGACY, "Stairs light", [{"start": "08:00:00", "stop": "10:00:00", "conditions": [], "condition_type": None, "track_conditions": False,
                                           "actions": [{"service": "light.turn_on", "entity_id": None, "service_data": {"entity_id": "light.office"}}]}])
    return w.expose(LEGACY)["item"]


@pytest.mark.parametrize("lost, blind", [(False, 0), (True, 0), (False, 10**6)], ids=["answered", "answer_lost", "read_by_the_janitor"])
def test_the_products_own_rewriting_of_an_older_form_is_no_outside_change(w, monkeypatch, lost, blind):
    """The other side of the rule: the first edit writes the slots in the product's form. The schedule does the same thing, so the change is
    done and the item goes on - also when the janitor reads it later."""
    item = _legacy_item(w)
    s = _Swap(w, monkeypatch, lost=lost, blind=blind, pattern=LEGACY, swap=False)
    ch = w.ask(item["id"], 480, 450)["change"]
    if blind:
        assert w.change_row(ch["id"])["state"] == "unknown"
        s.blind = 0
        w.run()
    assert w.slot(LEGACY, 0)["actions"][0]["entity_id"] == "light.office", "the edit rewrote the older form"
    assert w.change_row(ch["id"])["state"] == "applied"
    it = w.item_row(item["id"])
    assert (it["state"], it["value"]) == ("active", 450)
    w.clock["t"] += dt.timedelta(minutes=1)
    again = w.ask(item["id"], 450, 465)["change"]
    if blind:
        w.run()
    assert w.change_row(again["id"])["state"] == "applied", "and the next change goes through"
