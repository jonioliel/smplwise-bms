"""TENANTS-COMMITTEE-SCHEDULES-2740 (docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md; design docs/changes/CR-TENANTS-1B-2740.md sections
4.1, 5.3, 5.5, 5.6, 6, 7 and 12): schedule values exposed to a building's committee. A schedule change is a PHYSICAL action, so every test
here runs against the FAKE scheduler component and bridge (tests/fake_scheduler.py) - never a real system.

What is pinned here, one rule per test group:
* exposing: a system administrator exposes ONE value (a clock time or a duration) of ONE slot inside a bound; it needs
  `tenants.committee.expose` on the building AND the schedule rights (`schedule.manage`, `schedule.sensitive` for a sensitive item, the
  control rights) on EVERY device of the schedule; a schedule the product does not fully understand, and any alarm, siren or lock action,
  is refused; a sun time or a point slot offers no clock value; the bound holds the current value on its step and never crosses the
  neighbouring slot; one live item per schedule;
* the gate routes only RECORD a request: they import no schedule code, answer 202 with a state and never "applied" before the executor
  finished; the seat (membership, approved phone, the building's settings, the capacity, the phone kind) is re-read and anything missing
  is the uniform 404; the value is inside the bound, on the step and `from` is the current value; the daily cap;
* the executor checks everything AGAIN when it applies (seat, device, capacity, live item, the schedule's fingerprint, the bound, the
  step, the current value, the caps, the exposer's standing authority) and fails closed on any mismatch - a schedule changed outside
  breaks the item; it writes through the existing schedule update path (its audit row says `via: tenants.committee`);
* a sensitive item, or a building in approval mode, waits for a manager holding `tenants.committee.approve` and the schedule rights;
* an unknown device outcome is never sent again: the schedule is read and the decision follows what is found;
* undo inside the configured window, only while the value is still the current one;
* the change rows move forward only; after a restore every item needs re-exposure and open requests expire.

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import ast
import datetime as dt
import sqlite3
from pathlib import Path

import pytest
from committee_items_world import ALARM, ELI, GATE, OFFICE, SHUTTER, SUNSET, UNKNOWN, build_world, teardown_world
from tenants_gate_world import API, PHONE_B, crid

PKG = Path(__file__).resolve().parents[1] / "smplwise"


@pytest.fixture()
def w(settings, monkeypatch):
    world = build_world(settings, monkeypatch)
    yield world
    teardown_world()


@pytest.fixture()
def wq(settings, monkeypatch):
    """The same world with the executor NOT woken by the gate: a request stays queued until the test runs `w.run()`."""
    world = build_world(settings, monkeypatch, sync=False)
    yield world
    teardown_world()


def _role(w, name: str, permissions: list[str], sensitive: list[str]) -> str:
    plain = [x for x in permissions if x not in sensitive]  # a sensitive permission is given only in the sensitive list
    r = w.c.post(f"{API}/access/roles", json={"name": name, "permissions": plain, "sensitive": sensitive})
    assert r.status_code in (200, 201), r.text
    return r.json()["id"]


def _grant(w, user: str, name: str, permissions: list[str], sensitive: list[str], scope_type: str = "installation", scope_id: str = "*") -> dict:
    from conftest import as_user

    w.c.get(f"{API}/me", headers=as_user(user))
    role_id = _role(w, name, permissions, sensitive)
    r = w.c.post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": f"dev-{user}", "role_id": role_id, "scope_type": scope_type,
                                                 "scope_id": scope_id})
    assert r.status_code == 201, r.text
    return {"headers": as_user(user), "binding": r.json()["id"]}


EXPOSER = ["tenants.view", "tenants.committee.expose", "schedule.view", "devices.read", "entity.state.read", "devices.control",
           "schedule.manage", "ha.entity.control"]


def _exposer(w, user: str = "eve", sensitive: bool = False) -> dict:
    perms = EXPOSER + (["schedule.sensitive"] if sensitive else [])
    sens = ["tenants.committee.expose", "schedule.manage", "ha.entity.control"] + (["schedule.sensitive"] if sensitive else [])
    return _grant(w, user, f"exposer-{user}", perms, sens)


def _activity(w, action: str) -> list[dict]:
    return w.g.rows("SELECT action, actor_kind, building_id, detail_json FROM tenant_activity WHERE action = ? ORDER BY id", action)


def _audit(w, action: str) -> list[dict]:
    return w.g.rows("SELECT action, decision, actor_user_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)


# ================================================================ exposing

def test_exposing_needs_the_expose_permission_and_the_schedule_rights_on_every_device(w):
    # the management company holds `approve` and `manage`, never `expose`: the audited 403
    manager = w.g.bind("noa", "tenants_manager", "building", w.building)
    w.expose(headers=manager, expect=403)
    # `expose` alone, without the schedule rights: refused for the schedule's device
    bare = _grant(w, "rina", "expose-only", ["tenants.view", "tenants.committee.expose"], ["tenants.committee.expose"])
    r = w.expose(headers=bare["headers"], expect=403)
    assert r["code"] in ("forbidden", "entity_not_controllable"), r
    # `expose` with the schedule rights on the light: allowed
    eve = _exposer(w)
    item = w.expose(headers=eve["headers"])["item"]
    assert (item["field"], item["value"], item["min"], item["max"], item["step"], item["state"]) == ("start", 480, 420, 540, 15, "active")
    # the gate is a door-class device: without `schedule.sensitive` the same person may not expose it
    r = w.expose(GATE, headers=eve["headers"], expect=403, lo=360, hi=450, step=30)
    assert r["code"] == "sensitive_permission_required"


def test_alarm_siren_lock_and_schedules_not_fully_understood_are_never_exposed(w):
    r = w.expose(ALARM, expect=422, fld="start", lo=1380, hi=1439, step=1)
    assert r["code"] == "tenants_committee_class_forbidden"
    r = w.expose(UNKNOWN, expect=422, fld="start", lo=240, hi=360, step=15)
    assert r["code"] == "tenants_committee_not_understood"
    # a lock (and a siren) is refused whatever the bound: a schedule that also locks the front door
    sid = w.fake._add({"name": "Lock at night", "weekdays": ["daily"], "repeat_type": "repeat",
                       "timeslots": [{"start": "22:00:00", "stop": None, "conditions": [], "condition_type": None, "track_conditions": False,
                                      "actions": [{"service": "lock.lock", "entity_id": "lock.front_door", "service_data": {}}]}]})
    from smplwise.services import schedules

    schedules.MIRROR.pull(None, "test")
    w.sids["lock"] = sid
    r = w.expose("lock", expect=422, lo=1260, hi=1380, step=30)
    assert r["code"] == "tenants_committee_class_forbidden"
    # none of them is offered as a candidate
    cands = w.c.get(f"{API}/tenants/committee/items/candidates", params={"building_id": w.building})
    assert cands.status_code == 200, cands.text
    offered = {c["schedule_id"] for c in cands.json()["candidates"]}
    assert w.sids[OFFICE] in offered and w.sids[SHUTTER] in offered
    assert not {w.sids[ALARM], w.sids[UNKNOWN], sid} & offered
    assert not _activity(w, "committee.item_exposed")


def test_a_sun_time_or_a_point_slot_offers_no_clock_value(w):
    r = w.expose(SUNSET, expect=422, fld="start", lo=1000, hi=1100, step=10)
    assert r["code"] == "tenants_committee_not_a_clock_time"
    r = w.expose(OFFICE, expect=422, slot=1, fld="duration", lo=10, hi=60, step=10)
    assert r["code"] == "tenants_committee_not_a_clock_time"  # a point action has no stop and no duration
    # a duration of a fixed window is a value: 08:00-18:00 is 600 minutes
    p = w.preview(fld="duration", lo=540, hi=600, step=30)
    assert (p["kind"], p["current"], p["sensitive"]) == ("duration", 600, False)
    r = w.preview(fld="duration", lo=540, hi=660, step=30, expect=422)  # 08:00 + 11:00 would pass 18:00, where slot 1 starts
    assert r["details"]["problem"] == "overlaps"


def test_the_bound_holds_the_current_value_on_its_step_and_never_crosses_a_neighbour(w):
    r = w.expose(expect=422, lo=500, hi=600, step=10)  # 08:00 outside 08:20-10:00
    assert r["code"] == "tenants_committee_bound" and r["details"]["problem"] == "current_outside"
    r = w.expose(expect=422, lo=420, hi=540, step=7)
    assert r["code"] == "tenants_committee_bound" and r["details"]["problem"] == "step"
    # the stop of slot 0 may not pass 18:00, where slot 1 starts
    r = w.expose(expect=422, fld="stop", lo=1020, hi=1140, step=30)
    assert r["code"] == "tenants_committee_bound" and r["details"]["problem"] == "overlaps"
    assert w.expose(fld="stop", lo=1020, hi=1080, step=30)["item"]["value"] == 1080


def test_one_live_item_per_schedule_and_a_stale_revision_is_refused(w):
    w.expose()
    r = w.expose(expect=409, fld="stop", lo=1020, hi=1080, step=30)
    assert r["code"] == "tenants_committee_item_exists"
    r = w.expose(SHUTTER, expect=409, lo=360, hi=480, step=30, base_revision="0" * 16)
    assert r["code"] == "schedule_changed"


def test_exposing_writes_the_item_and_its_log_rows_content_free(w):
    item = w.expose()["item"]
    [row] = _activity(w, "committee.item_exposed")
    assert row["building_id"] == w.building and item["id"] in row["detail_json"] and "תאורת" not in row["detail_json"]
    assert _audit(w, "tenants.committee.item_exposed"), "an exposure is in the installation's audit log"
    listed = w.items()
    assert [i["id"] for i in listed] == [item["id"]] and listed[0]["schedule_name"]


# ================================================================ the gate routes record only

def test_the_gate_modules_import_no_schedule_identity_or_router_code():
    for name in ("gate_committee_items.py", "committee_items.py"):
        tree = ast.parse((PKG / "services" / "tenants" / name).read_text(encoding="utf-8"))
        mods: set[str] = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom):
                base = {0: "", 1: "smplwise.services.tenants", 2: "smplwise.services", 3: "smplwise"}[node.level]
                mods.add(f"{base}.{node.module}" if node.level and node.module else (node.module or base))
                if node.level and not node.module:
                    mods.update(f"{base}.{a.name}" for a in node.names)
            elif isinstance(node, ast.Import):
                mods.update(a.name for a in node.names)
        bad = [m for m in mods if any(x in m for x in ("schedule", "rbac", "routers", "committee_schedules", "service_identity", "auth", "ha_"))]
        assert not bad, (name, bad)


def test_the_gate_records_a_request_answers_202_with_a_state_and_never_applied(wq):
    w = wq
    item = w.expose()["item"]
    listed = w.gate_items()["items"]
    assert [(i["id"], i["value"], i["min"], i["max"], i["step"], i["kind"]) for i in listed] == [(item["id"], 480, 420, 540, 15, "time")]
    r = w.ask(item["id"], 480, 450)
    assert r["change"]["state"] == "queued" and (r["change"]["from"], r["change"]["to"]) == (480, 450)
    assert w.edits() == [], "the gate route itself sends nothing"
    assert w.slot(OFFICE, 0)["start"] == "08:00:00"
    assert w.gate_items()["items"][0]["change"]["state"] == "queued"
    assert w.run() == 1
    row = w.change_row(r["change"]["id"])
    assert row["state"] == "applied" and row["authority"] == w.item_row(item["id"])["exposed_by"]
    assert w.slot(OFFICE, 0)["start"] == "07:30:00"
    shown = w.gate_items()["items"][0]
    assert shown["value"] == 450 and shown["change"]["state"] == "applied"


def test_an_immediate_change_goes_through_the_schedule_update_path_with_its_audit(w):
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 510)
    assert r["change"]["state"] == "queued", "the answer is written before the executor ran"
    row = w.change_row(r["change"]["id"])
    assert row["state"] == "applied" and row["op_id"]
    assert w.slot(OFFICE, 0)["start"] == "08:30:00" and w.slot(OFFICE, 0)["stop"] == "18:00:00"
    assert len(w.edits()) == 1 and w.edits()[0]["sensitive"] is False
    [upd] = [a for a in _audit(w, "schedule.update") if a["decision"] == "allowed"]
    assert '"via": "tenants.committee"' in upd["details_json"] or '"via":"tenants.committee"' in upd["details_json"]
    for key in (item["id"], r["change"]["id"], w.member["id"]):
        assert key in upd["details_json"]
    assert _activity(w, "committee.change_requested") and _activity(w, "committee.change_applied")
    assert not _audit(w, "tenants.committee.change_requested"), "a request alone changes nothing: not in the audit log"
    assert _audit(w, "tenants.committee.change_applied")


def test_a_duration_change_moves_the_stop_only(w):
    item = w.expose(fld="duration", lo=540, hi=600, step=30)["item"]
    r = w.ask(item["id"], 600, 570)
    assert w.change_row(r["change"]["id"])["state"] == "applied"
    assert (w.slot(OFFICE, 0)["start"], w.slot(OFFICE, 0)["stop"]) == ("08:00:00", "17:30:00")


def test_without_a_live_seat_every_route_is_the_uniform_404(w):
    item = w.expose()["item"]
    # no membership: Eli's phone
    eli = w.g.pair(PHONE_B, kind="android")
    w.g.session(eli)
    w.gate_items(eli, expect=404)
    w.ask(item["id"], 480, 450, paired=eli, expect=404)
    # a member, but `committee.schedules_by` = chair and Eli is a member: no schedules part
    m = w.c.post(f"{API}/tenants/committee/members", json={"building_id": w.building, "card_id": w.g.cards[ELI]["id"], "capacity": "member"}).json()["member"]
    assert w.c.post(f"{API}/tenants/committee/devices/{eli['device_id']}/approve", json={"member_id": m["id"]}).status_code == 200
    w.gate_items(eli, expect=404)
    w.settings(**{"committee.schedules_by": "committee"})
    assert w.gate_items(eli)["items"], "the whole committee may change once the setting says so"
    # committee.schedules off for the building
    w.settings(**{"committee.schedules": "off"})
    w.gate_items(expect=404)
    w.ask(item["id"], 480, 450, expect=404)
    w.settings(**{"committee.schedules": "immediate"})
    # committee mode off for the building
    w.settings(**{"committee.app": False})
    w.gate_items(expect=404)
    w.settings(**{"committee.app": True})
    # a suspended membership
    member = w.c.get(f"{API}/tenants/committee", params={"building_id": w.building}).json()["members"]
    dana = next(x for x in member if x["id"] == w.member["id"])
    assert w.c.patch(f"{API}/tenants/committee/members/{dana['id']}", json={"revision": dana["revision"], "state": "suspended"}).status_code == 200
    w.gate_items(expect=404)
    assert w.edits() == []


def test_a_browser_phone_cannot_change_a_schedule_while_the_setting_says_app(w):
    item = w.expose()["item"]
    browser = w.g.pair("050-000-0101", kind="browser")
    w.g.session(browser)
    assert w.c.post(f"{API}/tenants/committee/devices/{browser['device_id']}/approve", json={"member_id": w.member["id"]}).status_code == 200
    w.gate_items(browser, expect=404)
    w.ask(item["id"], 480, 450, paired=browser, expect=404)
    w.g.put_settings(values={"committee.schedules_devices": "app_and_browser"})
    assert w.gate_items(browser)["items"]


def test_the_value_must_be_inside_the_bound_on_the_step_and_from_the_current_value(wq):
    w = wq
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 600, expect=422)
    assert r["code"] == "out_of_bound"
    w.ask(item["id"], 480, 400, expect=422)
    assert len(_activity(w, "committee.limited")) == 1, "one limited row per item, kind and day"
    r = w.ask(item["id"], 480, 455, expect=422)
    assert r["code"] == "off_step"
    r = w.ask(item["id"], 450, 465, expect=409)
    assert r["code"] == "value_moved" and r["current"] == 480
    w.ask(item["id"], 480, 465)
    r = w.ask(item["id"], 480, 495, expect=409)
    assert r["code"] == "change_pending", "one open request per item"
    assert w.edits() == []


def test_the_daily_cap_per_item(w):
    w.g.put_settings(values={"committee.schedules_per_day": 2})
    item = w.expose()["item"]
    w.ask(item["id"], 480, 465)
    w.ask(item["id"], 465, 450)
    r = w.ask(item["id"], 450, 435, expect=429)
    assert r["code"] == "limited"
    assert [json for json in (x["detail_json"] for x in _activity(w, "committee.limited")) if '"cap"' in json]
    w.clock["t"] += dt.timedelta(hours=25)
    w.ask(item["id"], 450, 435)


def test_the_same_request_id_is_answered_once(wq):
    w = wq
    item = w.expose()["item"]
    rid = crid()
    first = w.ask(item["id"], 480, 465, rid=rid)
    again = w.ask(item["id"], 480, 465, rid=rid)
    assert first == again
    assert len(w.g.rows("SELECT id FROM tenant_committee_changes")) == 1
    w.ask(item["id"], 480, 450, rid=rid, expect=409)


# ================================================================ waits for a manager

def test_a_sensitive_item_waits_for_a_manager_and_nothing_is_sent_before(w):
    item = w.expose(GATE, lo=360, hi=450, step=30)["item"]
    assert item["sensitive"] is True
    r = w.ask(item["id"], 420, 390)
    assert r["change"]["state"] == "waiting_approval"
    assert w.change_row(r["change"]["id"])["wait_reason"] == "sensitive"
    assert w.edits() == []
    # the management company may approve only with the schedule rights on the gate: tenants_manager alone is refused
    manager = w.g.bind("noa", "tenants_manager", "building", w.building)
    w.decide(r["change"]["id"], "approve", {"confirm_lowering": True}, headers=manager, expect=403)
    assert w.edits() == []
    # opening a gate lowers protection: the explicit confirmation is required
    out = w.decide(r["change"]["id"], "approve", {}, expect=409)
    assert out["code"] == "lowering_confirmation_required"
    done = w.decide(r["change"]["id"], "approve", {"confirm_lowering": True})
    assert done["change"]["state"] == "applied"
    assert w.slot(GATE, 0)["start"] == "06:30:00" and w.edits()[-1]["sensitive"] is True
    row = w.change_row(r["change"]["id"])
    assert row["authority"] and row["decided_by"] == row["authority"]


def test_approval_mode_makes_every_change_wait_and_a_decline_takes_a_closed_reason(w):
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    assert r["change"]["state"] == "waiting_approval" and w.change_row(r["change"]["id"])["wait_reason"] == "approval_mode"
    w.decide(r["change"]["id"], "decline", {"reason": "because"}, expect=422)
    out = w.decide(r["change"]["id"], "decline", {"reason": "not_now"})
    assert out["change"]["state"] == "declined"
    assert w.edits() == [] and w.slot(OFFICE, 0)["start"] == "08:00:00"
    assert _activity(w, "committee.change_declined")
    w.decide(r["change"]["id"], "approve", {}, expect=409)


def test_a_member_withdraws_a_waiting_request(w):
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    out = w.withdraw(item["id"])
    assert out["change"]["state"] == "withdrawn" and w.change_row(r["change"]["id"])["state"] == "withdrawn"
    w.withdraw(item["id"], expect=404)


# ================================================================ checked again when applied

def test_a_schedule_changed_outside_breaks_the_item_and_the_change_fails(wq):
    w = wq
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    w.fake.items[w.sids[OFFICE]]["timeslots"][1]["start"] = "18:30:00"  # someone edited the schedule in the original component
    assert w.run() == 1
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", "changed_outside")
    assert w.item_row(item["id"])["state"] == "needs_exposure" and w.edits() == []
    assert _activity(w, "committee.item_broken") and _activity(w, "committee.change_failed")
    assert w.gate_items()["items"][0]["state"] == "needs_exposure"  # shown as stopped, never changeable
    r2 = w.g.post(w.dana, f"/api/c/items/{item['id']}/value", {"client_request_id": crid(), "from": 480, "to": 450})
    assert r2.status_code in (404, 409)


def test_the_exposed_value_changed_outside_fails_closed(wq):
    w = wq
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    w.fake.items[w.sids[OFFICE]]["timeslots"][0]["start"] = "07:45:00"
    w.run()
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", "value_moved") and w.edits() == []
    assert w.item_row(item["id"])["value"] == 465, "the item learns the value it found"


def test_the_seat_is_checked_again_when_applied(wq):
    w = wq
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    dana = next(x for x in w.c.get(f"{API}/tenants/committee", params={"building_id": w.building}).json()["members"] if x["id"] == w.member["id"])
    assert w.c.patch(f"{API}/tenants/committee/members/{dana['id']}", json={"revision": dana["revision"], "state": "suspended"}).status_code == 200
    w.run()
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", "seat_lost") and w.edits() == []


def test_the_bound_and_the_item_state_are_checked_again_when_applied(wq):
    w = wq
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    p = w.c.patch(f"{API}/tenants/committee/items/{item['id']}", json={"revision": item["revision"], "min": 465, "max": 540})
    assert p.status_code == 200, p.text
    w.run()
    assert (w.change_row(r["change"]["id"])["state"], w.change_row(r["change"]["id"])["reason"]) == ("failed", "out_of_bound")
    cur = w.item(item["id"])
    r2 = w.ask(item["id"], 480, 495)
    p = w.c.patch(f"{API}/tenants/committee/items/{item['id']}", json={"revision": cur["revision"], "paused": True})
    assert p.status_code == 200, p.text
    w.run()
    assert w.change_row(r2["change"]["id"])["reason"] == "item_paused" and w.edits() == []
    assert w.gate_items()["items"][0]["state"] == "paused"
    w.ask(item["id"], 480, 495, expect=409)


def test_an_exposer_who_lost_the_permission_stops_the_item(wq):
    w = wq
    eve = _exposer(w)
    item = w.expose(headers=eve["headers"])["item"]
    r = w.ask(item["id"], 480, 450)
    assert w.c.delete(f"{API}/access/bindings/{eve['binding']}").status_code in (200, 204)
    w.run()
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", "authority_lost") and w.edits() == []
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == ("needs_exposure", "authority_lost")


def test_the_daily_cap_is_checked_again_when_applied(wq):
    w = wq
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    w.g.put_settings(values={"committee.schedules_per_day": 1})
    # another request of the same item slipped in directly (a second process): the executor counts again
    with w.g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_committee_changes(id, item_id, building_id, kind, by_kind, member_id, device_id, value_from, value_to, state, "
                     "requested_at, updated_at) VALUES ('ffffffffffffff01', ?, ?, 'change', 'member', ?, ?, 480, 465, 'declined', ?, ?)",
                     (item["id"], w.building, w.member["id"], w.dana["device_id"], "2026-12-19T08:59:00Z", "2026-12-19T08:59:00Z"))
    w.run()
    assert (w.change_row(r["change"]["id"])["state"], w.change_row(r["change"]["id"])["reason"]) == ("failed", "limited")


# ================================================================ unknown outcomes are never sent again

def test_an_answer_lost_after_the_change_was_made_is_settled_by_a_read(w, monkeypatch):
    item = w.expose()["item"]
    real = w.tr.bridge

    def lost(payload):
        real(payload)  # the component made the change ...
        from smplwise.errors import ApiError

        raise ApiError(504, "scheduler_timeout", "lost")  # ... and the answer was lost

    monkeypatch.setattr(w.tr, "bridge", lost)
    r = w.ask(item["id"], 480, 450)
    row = w.change_row(r["change"]["id"])
    assert row["state"] == "applied" and len(w.edits()) == 1, "read back, never sent again"


def test_a_timeout_before_the_change_is_held_then_failed_by_a_later_read_and_never_retried(w):
    """Review F7 (question 7 = b): the old value read right after a timeout does not settle the change - it stays `unknown` for
    UNKNOWN_HOLD_S after it was handed over and is read again; only a read after the hold fails it. Nothing is ever sent again."""
    item = w.expose()["item"]
    w.fake.timeout_next.add("edit")
    r = w.ask(item["id"], 480, 450)
    row = w.change_row(r["change"]["id"])
    assert row["state"] == "unknown" and row["sent_at"] and len(w.edits()) == 1
    w.run()
    assert w.change_row(r["change"]["id"])["state"] == "unknown", "inside the hold: read again, still undecided"
    w.clock["t"] += dt.timedelta(minutes=4)
    w.run()
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", "not_applied") and len(w.edits()) == 1
    w.run()
    assert len(w.edits()) == 1


def test_a_change_the_component_made_late_is_found_by_the_next_read_and_never_sent_again(w):
    item = w.expose()["item"]
    w.fake.timeout_next.add("edit")
    r = w.ask(item["id"], 480, 450)
    assert w.change_row(r["change"]["id"])["state"] == "unknown"
    w.fake.items[w.sids[OFFICE]]["timeslots"][0]["start"] = "07:30:00"  # the component applied it a moment after the timeout
    w.run()
    row = w.change_row(r["change"]["id"])
    assert row["state"] == "applied" and len(w.edits()) == 1
    assert w.item_row(item["id"])["value"] == 450


def test_an_unknown_outcome_waits_for_a_read_when_the_system_is_unreachable(w, monkeypatch):
    item = w.expose()["item"]
    real = w.tr.bridge

    def lost(payload):
        real(payload)
        w.tr.up = False  # the system went away with the answer
        from smplwise.errors import ApiError

        raise ApiError(504, "scheduler_timeout", "lost")

    monkeypatch.setattr(w.tr, "bridge", lost)
    r = w.ask(item["id"], 480, 450)
    assert w.change_row(r["change"]["id"])["state"] == "unknown"
    w.run()
    assert w.change_row(r["change"]["id"])["state"] == "unknown" and len(w.edits()) == 1
    w.tr.up = True
    monkeypatch.setattr(w.tr, "bridge", real)
    from smplwise.services import committee_schedules

    committee_schedules.settle_unknown(w.g.db)
    assert w.change_row(r["change"]["id"])["state"] == "applied" and len(w.edits()) == 1


def test_a_refused_change_fails_and_is_not_retried(w):
    item = w.expose()["item"]
    w.fake.fail_next["edit"] = "unauthorized"
    r = w.ask(item["id"], 480, 450)
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", "refused") and len(w.edits()) == 1
    w.run()
    assert len(w.edits()) == 1


# ================================================================ undo

def test_undo_inside_the_window_restores_the_previous_value(w):
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    shown = w.gate_items()["items"][0]
    assert shown["undo"] and shown["undo"]["change_id"] == r["change"]["id"]
    u = w.undo(item["id"])
    assert u["change"]["state"] == "queued" and (u["change"]["from"], u["change"]["to"]) == (450, 480)
    assert w.slot(OFFICE, 0)["start"] == "08:00:00"
    assert w.change_row(r["change"]["id"])["state"] == "undone"
    assert _activity(w, "committee.change_undone")
    w.undo(item["id"], expect=409)


def test_undo_after_the_window_or_after_the_value_moved_is_refused(w):
    item = w.expose()["item"]
    w.ask(item["id"], 480, 450)
    w.clock["t"] += dt.timedelta(hours=25)
    r = w.undo(item["id"], expect=409)
    assert r["code"] == "no_undo"
    w.g.put_settings(values={"committee.undo_hours": 48})
    assert w.gate_items()["items"][0]["undo"]
    w.fake.items[w.sids[OFFICE]]["timeslots"][0]["start"] = "07:45:00"
    from smplwise.services import schedules

    schedules.MIRROR.pull(None, "test")
    w.run()
    r = w.undo(item["id"])
    assert w.change_row(r["change"]["id"])["state"] == "failed"
    assert w.slot(OFFICE, 0)["start"] == "07:45:00", "the value found outside is never overwritten by an undo"


def test_a_manager_undoes_a_change_on_his_own_authority(w):
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    out = w.decide(r["change"]["id"], "undo", {})
    assert out["change"]["state"] == "applied" and out["change"]["kind"] == "undo"
    assert w.slot(OFFICE, 0)["start"] == "08:00:00"
    manager = w.g.bind("noa", "tenants_manager", "building", w.building)
    r2 = w.ask(item["id"], 480, 450)
    w.decide(r2["change"]["id"], "undo", {}, headers=manager, expect=403)


# ================================================================ rows, withdrawal, restore

def test_change_states_move_forward_only(w):
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    with pytest.raises(sqlite3.IntegrityError):
        with w.g.db.connection() as conn:
            conn.execute("UPDATE tenant_committee_changes SET state = 'queued' WHERE id = ?", (r["change"]["id"],))
    with pytest.raises(sqlite3.IntegrityError):
        with w.g.db.connection() as conn:
            conn.execute("UPDATE tenant_committee_changes SET value_to = 400 WHERE id = ?", (r["change"]["id"],))
    with pytest.raises(sqlite3.IntegrityError):
        with w.g.db.connection() as conn:
            conn.execute("DELETE FROM tenant_committee_changes WHERE id = ?", (r["change"]["id"],))
    from smplwise.services.tenants import committee_items

    text = (PKG / "migrations" / "0258_tenants_committee_items.sql").read_text(encoding="utf-8")
    for old, new in committee_items.FORWARD.items():
        assert f"OLD.state = '{old}'" in text, old
        for s in new:
            assert f"'{s}'" in text


def test_withdrawing_an_item_closes_its_open_requests(w):
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    d = w.c.delete(f"{API}/tenants/committee/items/{item['id']}", params={"revision": w.item(item["id"])["revision"]})
    assert d.status_code == 200, d.text
    assert w.change_row(r["change"]["id"])["state"] == "withdrawn"
    assert w.items() == [] and _activity(w, "committee.item_withdrawn")
    assert w.gate_items()["items"] == []
    w.expose(fld="stop", lo=1020, hi=1080, step=30)  # a new exposure of the schedule is possible again


def test_after_a_restore_every_item_needs_re_exposure_and_open_requests_expire(w):
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    from smplwise.services.tenants import backup_lists

    with w.g.db.connection() as conn:
        backup_lists.after_restore(conn)
    assert w.change_row(r["change"]["id"])["state"] == "expired"
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == ("needs_exposure", "restore")


def test_the_new_tables_have_retention_backup_and_copy_decisions(w):
    from smplwise.services.tenants import backup_lists, retention
    from smplwise.services.tenants import gate_privacy_data as pd

    for t in ("tenant_committee_items", "tenant_committee_changes"):
        assert t in retention.RULES
        assert t in backup_lists.PROJECT or t in backup_lists.NEVER
        assert t in pd.NOT_ABOUT_A_PERSON or t in pd.EXPORT_COLUMNS


def test_the_operator_routes_answer_the_uniform_404_while_the_module_is_off(w):
    from tenants_gate_world import set_switch

    set_switch(w.g.db, "tenants.enabled", False)
    for method, path in (("get", "/tenants/committee/items"), ("get", "/tenants/committee/changes"), ("get", "/tenants/committee/items/candidates")):
        r = getattr(w.c, method)(f"{API}{path}", params={"building_id": w.building})
        assert r.status_code == 404, (path, r.text)
    r = w.c.post(f"{API}/tenants/committee/items", json=w.body(name_he="x", base_revision="0"))
    assert r.status_code == 404


# ================================================================ the janitor

def test_the_janitor_expires_requests_nobody_approved(w):
    from smplwise.services import committee_schedules

    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    committee_schedules.janitor(w.g.db, None)
    assert w.change_row(r["change"]["id"])["state"] == "waiting_approval"
    w.clock["t"] += dt.timedelta(hours=25)
    committee_schedules.janitor(w.g.db, None)
    assert w.change_row(r["change"]["id"])["state"] == "expired" and w.edits() == []
    assert _activity(w, "committee.change_expired")


def test_a_change_left_applying_is_settled_by_a_read_and_never_sent_again(w):
    from smplwise.services import committee_schedules

    item = w.expose()["item"]
    with w.g.db.connection() as conn:  # the process stopped in the middle of a write, long ago
        conn.execute("INSERT INTO tenant_committee_changes(id, item_id, building_id, kind, by_kind, member_id, device_id, value_from, value_to, "
                     "state, requested_at, updated_at) VALUES ('ffffffffffffff02', ?, ?, 'change', 'member', ?, ?, 480, 450, 'applying', ?, ?)",
                     (item["id"], w.building, w.member["id"], w.dana["device_id"], "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"))
    committee_schedules.settle_unknown(w.g.db)
    row = w.change_row("ffffffffffffff02")
    assert (row["state"], row["reason"]) == ("failed", "not_applied") and w.edits() == []


def test_the_janitor_learns_a_value_changed_outside_and_stops_an_item_changed_otherwise(w):
    from smplwise.services import committee_schedules, schedules

    item = w.expose()["item"]
    w.fake.items[w.sids[OFFICE]]["timeslots"][0]["start"] = "07:45:00"
    schedules.MIRROR.pull(None, "test")
    committee_schedules.janitor(w.g.db, None)
    assert (w.item_row(item["id"])["value"], w.item_row(item["id"])["state"]) == (465, "active")
    w.fake.items[w.sids[OFFICE]]["timeslots"][0]["actions"][0]["service_data"]["brightness"] = 200
    schedules.MIRROR.pull(None, "test")
    committee_schedules.janitor(w.g.db, None)
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == ("needs_exposure", "changed_outside") and w.edits() == []


def test_a_point_action_moves_only_where_no_other_slot_is(w):
    r = w.preview(slot=1, fld="start", lo=1050, hi=1110, step=30, expect=422)  # 17:30 would fall inside 08:00-18:00
    assert r["details"]["problem"] == "overlaps"
    assert w.preview(slot=1, fld="start", lo=1080, hi=1200, step=30)["current"] == 1080


# ================================================================ security review fixes (private review 2026-12-19: F1-F8, I1)

def _state(w, eid: str, state: str, attrs: dict, name: str | None = None) -> None:
    """An entity as Home Assistant reports it now (the system's entity table and the fake bridge's world)."""
    from smplwise.services import ha_sync

    st = {"entity_id": eid, "state": state, "attributes": {"friendly_name": name or eid, **attrs}, "last_changed": "2026-12-19T09:00:00+00:00",
          "last_updated": "2026-12-19T09:00:00+00:00"}
    w.fake.world[eid] = st
    with w.g.db.connection() as conn:
        ha_sync.upsert_state(conn, st)


def _schedule(w, key: str, name: str, service: str, entity_id: str, start: str = "08:00:00", stop: str | None = "10:00:00") -> None:
    from smplwise.services import schedules

    w.sids[key] = w.fake._add({"name": name, "weekdays": ["daily"], "repeat_type": "repeat",
                               "timeslots": [{"start": start, "stop": stop, "conditions": [], "condition_type": None, "track_conditions": False,
                                              "actions": [{"service": service, "entity_id": entity_id, "service_data": {}}]}]})
    schedules.MIRROR.pull(None, "test")


def _step_up_on(w, monkeypatch) -> None:
    """Step-up switched on (also on the local channel) and every user holding a method - the guard decides for real."""
    from smplwise.services import second_factor

    monkeypatch.setattr(second_factor, "is_enrolled", lambda conn, user_id: True)
    with w.g.db.connection() as conn:
        for key in ("security.step_up", "security.step_up_local"):
            conn.execute("INSERT INTO settings(key, value) VALUES (?, 'on') ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key,))


def _during_the_read(w, monkeypatch, act) -> None:
    """Run `act(conn)` on a second connection while the executor's first schedule read is in flight (its write lock released)."""
    real = w.tr.ws
    armed = {"on": True}

    def ws(msg_type, **kw):
        if armed["on"] and msg_type == "scheduler/item":
            armed["on"] = False
            with w.g.db.connection() as conn:
                act(conn)
        return real(msg_type, **kw)

    monkeypatch.setattr(w.tr, "ws", ws)


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_a_restore_merges_the_committee_rows_and_closes_the_open_ones_in_both_modes(w, mode):
    """F1: the requests' delete trigger keeps the live and the recent rows, so a `replace` restore that empties the table was refused
    once one request existed. Both tables are merged like the activity log: the rows that are there stay as they are, the archive's
    rows of the same ids are skipped, every item then needs re-exposure and the open request expires - through the real restore route."""
    item = w.expose()["item"]
    a = w.ask(item["id"], 480, 450)
    w.settings(**{"committee.schedules": "approval"})
    b = w.ask(item["id"], 450, 435)
    assert (w.change_row(a["change"]["id"])["state"], w.change_row(b["change"]["id"])["state"]) == ("applied", "waiting_approval")
    e = w.c.post(f"{API}/backups", json={"note": "committee schedules"}).json()
    expected = [(a["change"]["id"], "applied"), (b["change"]["id"], "expired")]
    for _ in range(2):  # the second restore of the same archive: the expired request does not come back open, nothing is doubled
        r = w.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": mode, "confirm": "RESTORE"})
        assert r.status_code == 200, r.text
        assert [(x["id"], x["state"]) for x in w.g.rows("SELECT id, state FROM tenant_committee_changes ORDER BY requested_at, rowid")] == expected
        it = w.item_row(item["id"])
        assert (it["state"], it["broken_reason"]) == ("needs_exposure", "restore")
    assert len(w.g.rows("SELECT id FROM tenant_committee_items")) == 1
    assert [x for x in _activity(w, "committee.change_expired") if b["change"]["id"] in x["detail_json"]]
    assert len(w.edits()) == 1


def test_a_restore_onto_an_empty_database_brings_the_items_and_their_requests_back(w, tmp_path):
    """RELEASE-2740-TRAIN (re-check R2): the restore inserts backup_lists.PROJECT in its order and a request whose item is not there is
    skipped, so the items must come before the requests. The test above restores onto a database that still has the rows; this one
    restores the archive onto an empty one (a fresh installation) - the applied request comes back with its item. Reordering the two
    tables in the list fails it."""
    from smplwise import db as dbmod
    from smplwise.services import backup
    from smplwise.services.tenants import backup_lists

    assert backup_lists.PROJECT.index("tenant_committee_items") < backup_lists.PROJECT.index("tenant_committee_changes")
    item = w.expose()["item"]
    a = w.ask(item["id"], 480, 450)
    assert w.change_row(a["change"]["id"])["state"] == "applied"
    e = w.c.post(f"{API}/backups", json={"note": "committee schedules, empty database"}).json()
    fresh = dbmod.Database(tmp_path / "fresh.db")
    fresh.migrate()
    with fresh.connection() as conn:
        assert conn.execute("SELECT COUNT(*) FROM tenant_committee_items").fetchone()[0] == 0
        backup.restore(w.g.settings, conn, backup.backups_dir(w.g.settings) / e["name"], mode="replace", process_hooks=False)
    with fresh.connection(mode="read") as conn:
        items = [dict(r) for r in conn.execute("SELECT id, state FROM tenant_committee_items")]
        changes = [dict(r) for r in conn.execute("SELECT id, item_id, state FROM tenant_committee_changes")]
    assert [x["id"] for x in items] == [item["id"]]
    assert changes == [{"id": a["change"]["id"], "item_id": item["id"], "state": "applied"}]


def test_the_rows_are_written_once_whatever_the_insert_says(w):
    """F5: an INSERT OR REPLACE never rewrites a request or an item, a request of an item that is not there is skipped, and who carried
    a change out is written once."""
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    cid = r["change"]["id"]
    before = w.item_row(item["id"])
    stamp = "2026-12-19T09:00:00Z"
    with w.g.db.connection() as conn:
        conn.execute("INSERT OR REPLACE INTO tenant_committee_changes(id, item_id, building_id, kind, by_kind, member_id, device_id, value_from, value_to, "
                     "state, requested_at, updated_at) VALUES (?, ?, ?, 'change', 'member', ?, ?, 480, 300, 'queued', ?, ?)",
                     (cid, item["id"], w.building, w.member["id"], w.dana["device_id"], stamp, stamp))
        conn.execute("INSERT OR REPLACE INTO tenant_committee_items(id, building_id, schedule_id, slot_index, field, value_min, value_max, step, value, "
                     "name_he, fingerprint, schedule_revision, state, exposed_by, exposed_at, updated_by, updated_at) VALUES (?, ?, ?, 0, 'start', 0, "
                     "1440, 1, 480, 'x', 'f', 'r', 'active', 'someone', ?, 'someone', ?)", (item["id"], w.building, w.sids[OFFICE], stamp, stamp))
        conn.execute("INSERT INTO tenant_committee_changes(id, item_id, building_id, kind, by_kind, member_id, device_id, value_from, value_to, state, "
                     "requested_at, updated_at) VALUES ('ffffffffffffff03', 'no-such-item', ?, 'change', 'member', ?, ?, 480, 450, 'queued', ?, ?)",
                     (w.building, w.member["id"], w.dana["device_id"], stamp, stamp))
    row = w.change_row(cid)
    assert (row["state"], row["value_to"]) == ("applied", 450)
    after = w.item_row(item["id"])
    assert (after["value_min"], after["value_max"], after["step"], after["exposed_by"]) == (before["value_min"], before["value_max"], before["step"],
                                                                                         before["exposed_by"])
    assert w.g.rows("SELECT id FROM tenant_committee_changes WHERE id = 'ffffffffffffff03'") == []
    for col in ("authority", "op_id", "sent_at"):
        with pytest.raises(sqlite3.IntegrityError):
            with w.g.db.connection() as conn:
                conn.execute(f"UPDATE tenant_committee_changes SET {col} = 'another' WHERE id = ?", (cid,))


def test_a_helper_is_never_exposed(w):
    """F2: automations the product does not see may read a helper (and unlock a door when it moves): opaque, like a script."""
    _state(w, "input_boolean.lobby_mode", "off", {}, name="Lobby mode")
    _schedule(w, "helper", "Lobby mode at night", "input_boolean.turn_on", "input_boolean.lobby_mode", start="22:00:00", stop="23:00:00")
    r = w.expose("helper", expect=422, lo=1260, hi=1350, step=30)
    assert r["code"] == "tenants_committee_not_understood"
    cands = w.c.get(f"{API}/tenants/committee/items/candidates", params={"building_id": w.building}).json()["candidates"]
    assert w.sids["helper"] not in {c["schedule_id"] for c in cands}
    assert not _activity(w, "committee.item_exposed")


def test_a_protected_switch_is_sensitive_for_the_committee(w):
    """F2: a plain relay may drive a lock, a siren or a gate; a switch carrying the protection mark waits for a manager - marked
    before the exposure or after it (the next request waits and the item turns sensitive)."""
    _schedule(w, "relay", "Lobby relay", "switch.turn_on", "switch.hall_lights")
    with w.g.db.connection() as conn:
        conn.execute("DELETE FROM device_bulk_protected WHERE entity_id = 'switch.hall_lights'")
    item = w.expose("relay", lo=420, hi=540, step=15, relay_ack=True)["item"]  # row RELAY-ACK-2750: a relay is exposed with its confirmation
    assert item["sensitive"] is False
    first = w.ask(item["id"], 480, 465)
    assert w.change_row(first["change"]["id"])["state"] == "applied", "an unmarked relay is plain"
    with w.g.db.connection() as conn:
        conn.execute("INSERT INTO device_bulk_protected(entity_id, source, marked_at, reviewed) VALUES ('switch.hall_lights', 'manual', ?, 1)",
                     ("2026-12-19T09:00:00Z",))
    assert w.preview(pattern="relay", lo=420, hi=540, step=15)["sensitive"] is True
    r = w.ask(item["id"], 465, 450)
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["wait_reason"]) == ("waiting_approval", "sensitive") and len(w.edits()) == 1
    assert w.item_row(item["id"])["sensitive"] == 1


def test_a_disabled_schedule_is_never_changed_on_standing_authority(w):
    """F3: an edit of a disabled schedule may leave it enabled; on the exposer's standing authority it waits for a manager."""
    from smplwise.services import schedules

    w.fake.items[w.sids[OFFICE]]["enabled"] = False
    schedules.MIRROR.pull(None, "test")
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["wait_reason"]) == ("waiting_approval", "disabled") and w.edits() == []
    done = w.decide(r["change"]["id"], "approve", {})
    assert done["change"]["state"] == "applied" and w.fake.items[w.sids[OFFICE]]["enabled"] is False
    assert w.item_row(item["id"])["state"] == "active"


def test_a_disabled_schedule_the_update_path_left_enabled_stops_the_item(w):
    """F3: when the update path answers `not_disabled` (the schedule stayed enabled after the edit), the item stops with its log row.
    Row TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 (question 1 = a of row UNKNOWN-2750): the request fails with `left_enabled`, like a
    lost answer that found the same - it is no longer `applied`."""
    from smplwise.services import schedules

    w.settings(**{"committee.schedules": "approval"})
    w.fake.items[w.sids[OFFICE]]["enabled"] = False
    schedules.MIRROR.pull(None, "test")
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    w.fake.edit_resets_enabled = True  # the worst case the update path's own comment names
    w.fake.fail_next["disable"] = "unauthorized"
    done = w.decide(r["change"]["id"], "approve", {})
    assert (done["change"]["state"], done["change"].get("reason")) == ("failed", "left_enabled")
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == ("needs_exposure", "left_enabled")
    assert [x for x in _activity(w, "committee.item_broken") if "left_enabled" in x["detail_json"]]


@pytest.mark.parametrize("what", ["bound", "seat"])
def test_what_changed_while_the_schedule_was_read_is_judged_again(wq, monkeypatch, what):
    """F4: the schedule read releases the write lock; a bound narrowed or a seat suspended in that moment stops the request."""
    w = wq
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    sql = {"bound": ("UPDATE tenant_committee_items SET value_min = 465 WHERE id = ?", item["id"]),
           "seat": ("UPDATE tenant_committee_members SET state = 'suspended' WHERE id = ?", w.member["id"])}[what]
    _during_the_read(w, monkeypatch, lambda conn: conn.execute(sql[0], (sql[1],)))
    w.run()
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", {"bound": "out_of_bound", "seat": "seat_lost"}[what]) and w.edits() == []


def test_a_wider_bound_moves_the_responsibility_to_the_one_who_widened_it(wq):
    """F6: a narrower bound stays on the exposer's name; a wider one moves to the administrator who widened it (with the log row), so
    the first exposer's later loss of rights no longer decides it."""
    w = wq
    eve = _exposer(w)
    item = w.expose(headers=eve["headers"])["item"]
    eve_id = w.item_row(item["id"])["exposed_by"]
    p = w.c.patch(f"{API}/tenants/committee/items/{item['id']}", json={"revision": item["revision"], "min": 450, "max": 540})
    assert p.status_code == 200, p.text
    assert w.item_row(item["id"])["exposed_by"] == eve_id, "narrowing does not move it"
    p = w.c.patch(f"{API}/tenants/committee/items/{item['id']}", json={"revision": w.item(item["id"])["revision"], "min": 420, "max": 570})
    assert p.status_code == 200, p.text
    it = w.item_row(item["id"])
    assert it["exposed_by"] != eve_id and it["exposed_by"] == it["updated_by"]
    assert [x for x in _activity(w, "committee.item_changed") if "exposed_by" in x["detail_json"]]
    assert w.c.delete(f"{API}/access/bindings/{eve['binding']}").status_code in (200, 204)
    r = w.ask(item["id"], 480, 555)
    w.run()
    assert w.change_row(r["change"]["id"])["state"] == "applied"


def test_approving_asks_for_step_up_when_it_is_on_and_nothing_moves(w, monkeypatch):
    """F8 (mutation M3): approve and decline carry the step-up guard of `tenants.committee.approve`."""
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    _step_up_on(w, monkeypatch)
    assert w.decide(r["change"]["id"], "approve", {}, expect=403)["code"] == "step_up_required"
    assert w.decide(r["change"]["id"], "decline", {"reason": "not_now"}, expect=403)["code"] == "step_up_required"
    assert w.change_row(r["change"]["id"])["state"] == "waiting_approval" and w.edits() == []
    assert w.slot(OFFICE, 0)["start"] == "08:00:00"
    assert [a for a in _audit(w, "auth.step_up.required") if "tenants.committee.approve" in (a["details_json"] or "")]


def test_exposing_asks_for_step_up_when_it_is_on_and_nothing_is_written(w, monkeypatch):
    """F8 (mutation M3b): an exposure carries the step-up guard of `tenants.committee.expose`."""
    _step_up_on(w, monkeypatch)
    assert w.expose(expect=403)["code"] == "step_up_required"
    assert w.g.rows("SELECT id FROM tenant_committee_items") == [] and not _activity(w, "committee.item_exposed")
    assert [a for a in _audit(w, "auth.step_up.required") if "tenants.committee.expose" in (a["details_json"] or "")]


def test_changing_withdrawing_and_undoing_ask_for_step_up_when_it_is_on(w, monkeypatch):
    """RELEASE-2740-TRAIN (STEPUP's route lists, RS3): a route in STEPUP's ASKS needs its own behaviour test - exposing, approving and
    declining have theirs above; changing and withdrawing an item and a manager's undo are refused here with step-up on, and nothing
    moves (the item stays active, the applied value stays, one edit of the schedule)."""
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    assert w.change_row(r["change"]["id"])["state"] == "applied" and w.slot(OFFICE, 0)["start"] == "07:30:00"
    _step_up_on(w, monkeypatch)
    rev = w.item(item["id"])["revision"]
    p = w.c.patch(f"{API}/tenants/committee/items/{item['id']}", json={"revision": rev, "paused": True})
    assert p.status_code == 403 and p.json()["code"] == "step_up_required", p.text
    d = w.c.delete(f"{API}/tenants/committee/items/{item['id']}", params={"revision": rev})
    assert d.status_code == 403 and d.json()["code"] == "step_up_required", d.text
    assert w.decide(r["change"]["id"], "undo", {}, expect=403)["code"] == "step_up_required"
    assert w.item_row(item["id"])["state"] == "active" and w.slot(OFFICE, 0)["start"] == "07:30:00" and len(w.edits()) == 1
    asked = [a["details_json"] or "" for a in _audit(w, "auth.step_up.required")]
    assert sum("tenants.committee.expose" in a for a in asked) == 2 and sum("tenants.committee.approve" in a for a in asked) == 1


def test_a_plain_item_whose_device_became_a_door_waits_and_turns_sensitive(w):
    """F8 (mutation M4): the content is judged again on every change - a shutter that is now a gate waits for a manager."""
    item = w.expose(SHUTTER, lo=360, hi=480, step=30)["item"]
    assert item["sensitive"] is False
    _state(w, "cover.gym_shutter", "open", {"current_position": 100, "device_class": "gate", "supported_features": 15}, name="Gym shutter")
    r = w.ask(item["id"], 420, 390)
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["wait_reason"]) == ("waiting_approval", "sensitive") and w.edits() == []
    assert w.item_row(item["id"])["sensitive"] == 1


def test_an_exposer_who_keeps_the_schedule_rights_but_loses_the_expose_permission_stops_the_item(wq):
    """F8 (mutation M7): the standing authority needs `tenants.committee.expose` itself, not only the schedule rights."""
    w = wq
    _grant(w, "eve", "eve-schedules", [x for x in EXPOSER if x != "tenants.committee.expose"], ["schedule.manage", "ha.entity.control"])
    expose = _grant(w, "eve", "eve-expose", ["tenants.view", "tenants.committee.expose"], ["tenants.committee.expose"])
    item = w.expose(headers=expose["headers"])["item"]
    r = w.ask(item["id"], 480, 450)
    assert w.c.delete(f"{API}/access/bindings/{expose['binding']}").status_code in (200, 204)
    w.run()
    row = w.change_row(r["change"]["id"])
    assert (row["state"], row["reason"]) == ("failed", "authority_lost") and w.edits() == []
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == ("needs_exposure", "authority_lost")


def test_importing_the_gate_module_alone_loads_no_schedule_identity_or_router_code():
    """I1: the AST test above sees direct imports only. A fresh interpreter importing the gate module alone shows what it really loads,
    and that no executor registered its wake hook."""
    import json
    import subprocess
    import sys

    code = ("import json, sys; import smplwise.services.tenants.gate_committee_items; from smplwise.services.tenants import committee_items; "
            "print(json.dumps({'mods': sorted(m for m in sys.modules if m.startswith('smplwise')), 'wake': len(committee_items._WAKE)}))")
    out = subprocess.run([sys.executable, "-c", code], cwd=str(PKG.parent), capture_output=True, text=True, timeout=180)
    assert out.returncode == 0, out.stderr[-3000:]
    got = json.loads(out.stdout.strip().splitlines()[-1])
    bad = [m for m in got["mods"] if any(x in m for x in ("schedule", "rbac", "routers", "service_identity", "auth", "step_up", "bridge", "ha_"))]
    assert got["mods"] and not bad and got["wake"] == 0, (bad, got["wake"])


# ================================================================ TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750: a disabled schedule left enabled, answer lost

def _disabled_and_waiting(w) -> tuple[dict, dict]:
    """A building in approval mode, the office schedule DISABLED, its start exposed and a committee request waiting for a manager."""
    from smplwise.services import schedules

    w.settings(**{"committee.schedules": "approval"})
    w.fake.items[w.sids[OFFICE]]["enabled"] = False
    schedules.MIRROR.pull(None, "test")
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    assert w.change_row(r["change"]["id"])["state"] == "waiting_approval"
    return item, r["change"]


def _answer_lost(w, monkeypatch, code: str) -> None:
    """The component makes the edit and the answer is lost: a timeout (504), or the link dropped after the request left (503)."""
    from smplwise.errors import ApiError

    real = w.tr.bridge

    def lost(payload):
        out = real(payload)
        if payload.get("op") != "edit":
            return out
        raise ApiError(504 if code == "scheduler_timeout" else 503, code, "lost")

    monkeypatch.setattr(w.tr, "bridge", lost)


def _stopped_left_enabled(w, item: dict, change_id: str) -> None:
    row = w.change_row(change_id)
    assert row["state"] != "applied", "a change that left a disabled schedule running is never recorded as done"
    assert (row["state"], row["reason"]) == ("failed", "left_enabled")
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"]) == ("needs_exposure", "left_enabled")
    assert it["value"] == 450, "the item keeps the value the schedule holds"
    assert [x for x in _activity(w, "committee.item_broken") if "left_enabled" in x["detail_json"] and item["id"] in x["detail_json"]]
    assert [x for x in _activity(w, "committee.change_failed") if "left_enabled" in x["detail_json"] and change_id in x["detail_json"]]
    assert not [x for x in _activity(w, "committee.change_applied") if change_id in x["detail_json"]]


@pytest.mark.parametrize("code", ["scheduler_timeout", "ha_unavailable"])
def test_an_unknown_outcome_that_left_a_disabled_schedule_enabled_stops_the_item_and_is_not_done(w, monkeypatch, code):
    """Recheck R1: a manager approves a change of a DISABLED schedule, the component enables the schedule while editing, and the answer
    is lost. The read that settles the unknown outcome finds the new value AND the schedule enabled: the item stops with `left_enabled`
    (its log row), the request is not `applied`, and nothing is sent again (no edit, no disable)."""
    item, ch = _disabled_and_waiting(w)
    w.fake.edit_resets_enabled = True  # the worst case the update path's own comment names
    _answer_lost(w, monkeypatch, code)
    done = w.decide(ch["id"], "approve", {})
    assert w.slot(OFFICE, 0)["start"] == "07:30:00" and w.fake.items[w.sids[OFFICE]]["enabled"] is True, "what the settling read found"
    assert done["change"]["state"] == "failed" and done["change"].get("reason") == "left_enabled"
    _stopped_left_enabled(w, item, ch["id"])
    calls = len(w.fake.bridge_calls)
    w.run()
    assert len(w.edits()) == 1 and len(w.fake.bridge_calls) == calls, "settled by a read, never sent again"


def test_a_later_read_that_finds_a_disabled_schedule_left_enabled_stops_the_item(w):
    """Recheck R1, the later read: the edit timed out before any answer and the change waits `unknown` (inside the hold); the component
    made it late AND enabled the schedule. The janitor's read settles it from what the update path recorded before the call (the
    schedule was disabled): the item stops with `left_enabled`, the request is not `applied`, nothing is sent again."""
    item, ch = _disabled_and_waiting(w)
    w.fake.timeout_next.add("edit")
    assert w.decide(ch["id"], "approve", {})["change"]["state"] == "unknown"
    sched = w.fake.items[w.sids[OFFICE]]
    sched["timeslots"][0]["start"], sched["enabled"] = "07:30:00", True  # applied late, with the schedule enabled
    w.run()
    _stopped_left_enabled(w, item, ch["id"])
    w.run()
    assert len(w.edits()) == 1


def test_an_unknown_outcome_on_a_disabled_schedule_that_stayed_disabled_is_applied(w, monkeypatch):
    """The control of R1: the answer is lost but the schedule is still disabled when read - the change is `applied` and the item stays
    active (a disabled schedule alone never stops it)."""
    item, ch = _disabled_and_waiting(w)
    _answer_lost(w, monkeypatch, "scheduler_timeout")
    assert w.decide(ch["id"], "approve", {})["change"]["state"] == "applied"
    assert w.fake.items[w.sids[OFFICE]]["enabled"] is False
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"], it["value"]) == ("active", None, 450)


# ================================================================ TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750: the same, answer received

def test_an_answered_edit_that_left_a_disabled_schedule_enabled_ends_like_a_lost_answer(w):
    """Row LEFT-ENABLED-2750 (question 1 = a of row UNKNOWN-2750): the answer ARRIVES and says the schedule, disabled before the edit,
    stayed enabled (`not_disabled`: the component enabled it and the disable was refused). The request ends exactly as when the answer is
    lost: failed with `left_enabled`, never `applied` (no `change_applied` row, no applied time), the item stops with the value the
    schedule holds, the request keeps the schedule operation's id, and nothing is sent again - no edit, no second disable."""
    item, ch = _disabled_and_waiting(w)
    w.fake.edit_resets_enabled = True  # the worst case the update path's own comment names
    w.fake.fail_next["disable"] = "unauthorized"
    done = w.decide(ch["id"], "approve", {})
    assert w.slot(OFFICE, 0)["start"] == "07:30:00" and w.fake.items[w.sids[OFFICE]]["enabled"] is True, "what the answer said"
    assert (done["change"]["state"], done["change"].get("reason")) == ("failed", "left_enabled")
    assert "applied_at" not in done["change"]
    _stopped_left_enabled(w, item, ch["id"])
    row = w.change_row(ch["id"])
    ops = w.g.rows("SELECT id FROM schedule_ops WHERE client_request_id = ?", f"tc-{ch['id']}")
    assert row["op_id"] and [o["id"] for o in ops] == [row["op_id"]], "the request names the operation that wrote the value"
    assert row["applied_at"] is None and row["revision_after"] is None
    calls = len(w.fake.bridge_calls)
    w.run()
    assert len(w.edits()) == 1 and len(w.fake.bridge_calls) == calls, "nothing is sent again"


def test_an_answered_undo_that_left_a_disabled_schedule_enabled_fails_and_stops_the_item(w):
    """Row LEFT-ENABLED-2750, a manager's undo: the same answer on an undo fails it with `left_enabled` and stops the item (its value =
    the one the schedule holds). The change it reversed stays `applied` - known limit 2 of row UNKNOWN-2750, now the same on both paths;
    nothing can be asked or undone on the item until it is exposed again."""
    item, ch = _disabled_and_waiting(w)
    assert w.decide(ch["id"], "approve", {})["change"]["state"] == "applied"  # the edit kept the schedule disabled: done
    assert w.fake.items[w.sids[OFFICE]]["enabled"] is False
    w.fake.edit_resets_enabled = True
    w.fake.fail_next["disable"] = "unauthorized"
    u = w.decide(ch["id"], "undo", {})["change"]
    assert (u["kind"], u["state"], u.get("reason")) == ("undo", "failed", "left_enabled")
    assert w.slot(OFFICE, 0)["start"] == "08:00:00" and w.fake.items[w.sids[OFFICE]]["enabled"] is True
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"], it["value"]) == ("needs_exposure", "left_enabled", 480)
    assert w.change_row(ch["id"])["state"] == "applied"
    assert not [x for x in _activity(w, "committee.change_undone") if ch["id"] in x["detail_json"]]
    assert not [x for x in _activity(w, "committee.change_applied") if u["id"] in x["detail_json"]]


# ================================================================ the chain review (2026-12-20), finding C5: the two paths no test walked

class _Stopped(BaseException):
    """The process stops right after the component took the edit (a restart, a kill): nothing after the bridge call runs, and what the
    request wrote before the call (committed when the write lock was released for it) stays."""


def _edit_then(w, monkeypatch, exc: BaseException) -> None:
    """The component makes the edit (enabling the disabled schedule), then `exc` is raised instead of the answer."""
    real = w.tr.bridge

    def edit_then(payload):
        out = real(payload)
        if payload.get("op") == "edit":
            raise exc
        return out

    monkeypatch.setattr(w.tr, "bridge", edit_then)


def test_a_process_stopped_after_the_edit_of_a_disabled_schedule_is_settled_left_enabled(w, monkeypatch):
    """Chain review C5 (b), mutant N3: the process stops after the component made the approved edit of a DISABLED schedule and enabled it.
    The request stays `applying` with NO operation id, and only the schedule update path's own operation row says the schedule was
    disabled. After the stale window one read settles it through the lookup by the acting user and the request id (`_sent_disabled`):
    `failed / left_enabled`, the item stops with the value the schedule holds, nothing is sent again."""
    from smplwise.services import committee_schedules as S
    from smplwise.services.tenants import committee_items as I

    item, ch = _disabled_and_waiting(w)
    w.fake.edit_resets_enabled = True  # the worst case the update path's own comment names
    _edit_then(w, monkeypatch, _Stopped())
    uid = w.item_row(item["id"])["exposed_by"]  # the system administrator of the world, who also holds the approval
    with pytest.raises(_Stopped):
        with w.g.db.connection() as conn:
            approver = S.principal_of(conn, uid)
            assert approver is not None
            S.carry_out(conn, I.get_change(conn, ch["id"]), principal=approver, decided_by=uid)  # what the approve route runs
    row = w.change_row(ch["id"])
    assert (row["state"], row["op_id"]) == ("applying", None), "what a stopped process leaves"
    assert w.slot(OFFICE, 0)["start"] == "07:30:00" and w.fake.items[w.sids[OFFICE]]["enabled"] is True
    with w.g.db.connection() as conn:  # the process stopped long ago: past the stale window (APPLYING_STALE_S)
        conn.execute("UPDATE tenant_committee_changes SET updated_at = ? WHERE id = ?", ("2026-12-19T08:00:00Z", ch["id"]))
    calls = len(w.fake.bridge_calls)
    w.run()
    _stopped_left_enabled(w, item, ch["id"])
    w.run()
    assert len(w.edits()) == 1 and len(w.fake.bridge_calls) == calls, "settled by a read, never sent again"


def test_an_unexpected_failure_after_the_edit_of_a_disabled_schedule_left_enabled_stops_the_item(w, monkeypatch):
    """Chain review C5 (c), mutant N4: the bridge breaks with an unexpected error (neither an answer nor a timeout) after the component made
    the approved edit of a DISABLED schedule and enabled it. The executor never sends again; it reads, and the unexpected-failure path
    hands the settling read what it saw right before the hand-over (`disabled`): `failed / left_enabled`, the item stops."""
    item, ch = _disabled_and_waiting(w)
    w.fake.edit_resets_enabled = True
    _edit_then(w, monkeypatch, RuntimeError("the link broke in a way nobody expected"))
    done = w.decide(ch["id"], "approve", {})
    assert w.slot(OFFICE, 0)["start"] == "07:30:00" and w.fake.items[w.sids[OFFICE]]["enabled"] is True
    assert (done["change"]["state"], done["change"].get("reason")) == ("failed", "left_enabled")
    _stopped_left_enabled(w, item, ch["id"])
    calls = len(w.fake.bridge_calls)
    w.run()
    assert len(w.edits()) == 1 and len(w.fake.bridge_calls) == calls, "settled by a read, never sent again"
