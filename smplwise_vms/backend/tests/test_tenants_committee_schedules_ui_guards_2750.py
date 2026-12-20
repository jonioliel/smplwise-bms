"""TENANTS-COMMITTEE-SCHEDULES-UI-2750, the row's security review of 2026-12-20 (findings R1 and R5): the guards of the routes the row's
screens are the first to call, each pinned by a test (every test here kills a server mutation that survived the row's own tests: M03,
M04, M05, M07, M08, M15, M16, M17, M18, M24), and the names an exposure may carry.

* step-up: changing an item's bound, its name or its pause, removing it, and a manager's undo answer `step_up_required` while step-up is
  on, and nothing moves;
* permissions: a viewer of the building is refused on every route; schedule rights without `tenants.committee.expose` are refused on
  every exposer route (the preview and the candidates included); `expose` without `approve` is refused on approve, decline and undo;
* the gate: a committee seat of another building never reaches this building's item (the uniform not-found, nothing recorded), and the
  phone's answer carries exactly the agreed keys - never who decided, never the schedule;
* a name is trimmed, never empty, and holds no control character and no direction override (422 `validation`).

Against the FAKE scheduler world only (tests/committee_items_world.py): no network, no Home Assistant, no device. Every name and number
is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import pytest
from committee_items_world import BINA, OFFICE, SHUTTER, build_world, teardown_world
from tenants_gate_world import API, PHONE_C, crid


@pytest.fixture()
def w(settings, monkeypatch):
    world = build_world(settings, monkeypatch)
    yield world
    teardown_world()


def _grant(w, user: str, name: str, permissions: list[str], sensitive: list[str]) -> dict:
    from conftest import as_user

    w.c.get(f"{API}/me", headers=as_user(user))
    plain = [x for x in permissions if x not in sensitive]
    r = w.c.post(f"{API}/access/roles", json={"name": name, "permissions": plain, "sensitive": sensitive})
    assert r.status_code in (200, 201), r.text
    b = w.c.post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": f"dev-{user}", "role_id": r.json()["id"],
                                                 "scope_type": "installation", "scope_id": "*"})
    assert b.status_code == 201, b.text
    return as_user(user)


# the schedule rights over the fake world's devices (the light, the shutter), as in test_tenants_committee_schedules_2740.py
SCHEDULE_RIGHTS = ["schedule.view", "devices.read", "entity.state.read", "devices.control", "schedule.manage", "ha.entity.control"]
SENSITIVE_RIGHTS = ["schedule.manage", "ha.entity.control"]


def _viewer(w) -> dict:
    return _grant(w, "vera", "viewer-t2750", ["tenants.view"], [])


def _scheduler(w) -> dict:
    """The schedule rights and the building's view, never `tenants.committee.expose`: what the preview and the candidates must refuse."""
    return _grant(w, "sami", "scheduler-t2750", ["tenants.view", *SCHEDULE_RIGHTS], SENSITIVE_RIGHTS)


def _exposer(w) -> dict:
    """`expose` with the schedule rights, never `approve`."""
    return _grant(w, "eve", "exposer-t2750", ["tenants.view", "tenants.committee.expose", *SCHEDULE_RIGHTS], ["tenants.committee.expose", *SENSITIVE_RIGHTS])


def _step_up_on(w, monkeypatch) -> None:
    """Step-up on (also on the local channel) and every user holding a method: the guard decides for real."""
    from smplwise.services import second_factor

    monkeypatch.setattr(second_factor, "is_enrolled", lambda conn, user_id: True)
    with w.g.db.connection() as conn:
        for key in ("security.step_up", "security.step_up_local"):
            conn.execute("INSERT INTO settings(key, value) VALUES (?, 'on') ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key,))


def _setup(w) -> tuple[dict, str, str]:
    """An exposed light with one applied change (undoable) and one request waiting for a manager."""
    item = w.expose()["item"]
    applied = w.ask(item["id"], 480, 450)["change"]["id"]
    assert w.change_row(applied)["state"] == "applied"
    w.settings(**{"committee.schedules": "approval"})
    waiting = w.ask(item["id"], 450, 465)["change"]["id"]
    assert w.change_row(waiting)["state"] == "waiting_approval"
    return w.item(item["id"]), applied, waiting


def _patch(w, item: dict, body: dict, headers: dict | None = None):
    return w.c.patch(f"{API}/tenants/committee/items/{item['id']}", json={"revision": item["revision"], **body}, headers=headers)


def _delete(w, item: dict, headers: dict | None = None):
    return w.c.delete(f"{API}/tenants/committee/items/{item['id']}", params={"revision": item["revision"]}, headers=headers)


def _unmoved(w, item: dict, applied: str, waiting: str) -> None:
    row = w.item_row(item["id"])
    assert (row["state"], row["value_min"], row["value_max"], row["name_he"]) == ("active", item["min"], item["max"], item["name_he"])
    assert w.change_row(applied)["state"] == "applied" and w.change_row(waiting)["state"] == "waiting_approval"
    assert len(w.g.rows("SELECT id FROM tenant_committee_changes")) == 2
    assert w.slot(OFFICE, 0)["start"] == "07:30:00"


# ================================================================ R1 (a): step-up on every write the board sends

def test_step_up_guards_the_bound_the_name_the_pause_the_removal_and_a_managers_undo(w, monkeypatch):
    """M03, M04, M05: PATCH and DELETE carry the exposer's guard, a manager's undo the approver's."""
    item, applied, waiting = _setup(w)
    _step_up_on(w, monkeypatch)
    for body in ({"min": 405}, {"name_he": "שם אחר"}, {"paused": True}):
        r = _patch(w, item, body)
        assert r.status_code == 403 and r.json()["code"] == "step_up_required", (body, r.text)
    r = _delete(w, item)
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert w.decide(applied, "undo", {"confirm_lowering": False}, expect=403)["code"] == "step_up_required"
    _unmoved(w, item, applied, waiting)


# ================================================================ R1 (b): who may call which route

def test_a_viewer_of_the_building_is_refused_on_every_route(w):
    """M17 (the list), M18 (`approve` itself), M03 / M04: a holder of `tenants.view` alone reads and writes nothing of the items."""
    item, applied, waiting = _setup(w)
    viewer = _viewer(w)
    q = {"building_id": w.building}
    assert w.c.get(f"{API}/tenants/committee/items", params=q, headers=viewer).status_code == 403
    assert w.c.get(f"{API}/tenants/committee/changes", params=q, headers=viewer).status_code == 403
    assert w.c.get(f"{API}/tenants/committee/items/candidates", params=q, headers=viewer).status_code == 403
    w.preview(headers=viewer, expect=403)
    w.expose(SHUTTER, headers=viewer, expect=403, lo=360, hi=480, step=30)
    assert _patch(w, item, {"paused": True}, headers=viewer).status_code == 403
    assert _delete(w, item, headers=viewer).status_code == 403
    w.decide(waiting, "approve", {}, headers=viewer, expect=403)
    w.decide(waiting, "decline", {"reason": "not_now"}, headers=viewer, expect=403)
    w.decide(applied, "undo", {"confirm_lowering": False}, headers=viewer, expect=403)
    _unmoved(w, item, applied, waiting)
    assert not w.g.rows("SELECT id FROM tenant_committee_items WHERE schedule_id = ?", w.sids[SHUTTER])


def test_schedule_rights_without_the_expose_permission_are_refused_on_every_exposer_route(w):
    """M07 (the preview), M08 (the candidates), M17, M03 / M04: the schedule rights alone never expose, preview or change an item."""
    item, applied, waiting = _setup(w)
    sami = _scheduler(w)
    q = {"building_id": w.building}
    assert w.c.get(f"{API}/tenants/committee/items/candidates", params=q, headers=sami).status_code == 403
    w.preview(headers=sami, expect=403, pattern=SHUTTER, lo=360, hi=480, step=30)
    w.expose(SHUTTER, headers=sami, expect=403, lo=360, hi=480, step=30)
    assert w.c.get(f"{API}/tenants/committee/items", params=q, headers=sami).status_code == 403
    assert _patch(w, item, {"min": 405}, headers=sami).status_code == 403
    assert _patch(w, item, {"paused": True}, headers=sami).status_code == 403
    assert _delete(w, item, headers=sami).status_code == 403
    w.decide(waiting, "approve", {}, headers=sami, expect=403)
    w.decide(waiting, "decline", {"reason": "not_now"}, headers=sami, expect=403)
    w.decide(applied, "undo", {"confirm_lowering": False}, headers=sami, expect=403)
    _unmoved(w, item, applied, waiting)


def test_the_expose_permission_alone_never_approves_declines_or_undoes(w):
    """M05 (a manager's undo), M18: `expose` with the schedule rights reads the list but decides nothing."""
    item, applied, waiting = _setup(w)
    eve = _exposer(w)
    assert w.c.get(f"{API}/tenants/committee/items", params={"building_id": w.building}, headers=eve).status_code == 200
    w.decide(waiting, "approve", {}, headers=eve, expect=403)
    w.decide(waiting, "decline", {"reason": "not_now"}, headers=eve, expect=403)
    w.decide(applied, "undo", {"confirm_lowering": False}, headers=eve, expect=403)
    _unmoved(w, item, applied, waiting)


def test_the_management_company_approves_but_never_exposes(w):
    """The building's manager (`approve`, `manage`, never `expose`): the exposer routes are refused, the list is read."""
    item, applied, waiting = _setup(w)
    noa = w.g.bind("noa", "tenants_manager", "building", w.building)
    q = {"building_id": w.building}
    assert w.c.get(f"{API}/tenants/committee/items", params=q, headers=noa).status_code == 200
    assert w.c.get(f"{API}/tenants/committee/items/candidates", params=q, headers=noa).status_code == 403
    w.preview(headers=noa, expect=403)
    assert _patch(w, item, {"paused": True}, headers=noa).status_code == 403
    assert _delete(w, item, headers=noa).status_code == 403
    _unmoved(w, item, applied, waiting)


# ================================================================ R1 (c): the gate - a seat of another building

def _seat_in_building_b(w) -> dict:
    """Bina, the chair of building B, with an approved Android phone; committee mode and schedule changes on in building B."""
    bina = w.g.pair(PHONE_C, kind="android", building="building_b")
    w.g.session(bina)
    b = w.g.ids["building_b"]
    m = w.c.post(f"{API}/tenants/committee/members", json={"building_id": b, "card_id": w.g.cards[BINA]["id"], "capacity": "chair"})
    assert m.status_code == 201, m.text
    r = w.c.post(f"{API}/tenants/committee/devices/{bina['device_id']}/approve", json={"member_id": m.json()["member"]["id"]})
    assert r.status_code == 200, r.text
    w.g.put_settings(buildings={b: {"committee.app": True, "committee.schedules": "immediate"}})
    return bina


def test_a_seat_of_another_building_never_reaches_this_buildings_item(w):
    """M24: the item's building must be one of the caller's seats - the uniform not-found otherwise, and nothing is recorded."""
    item = w.expose()["item"]
    bina = _seat_in_building_b(w)
    assert w.gate_items(bina)["items"] == [], "a seat of building B sees nothing of building A"
    nobody = "0123456789abcdef" if item["id"] != "0123456789abcdef" else "fedcba9876543210"
    unknown = w.g.post(bina, f"/api/c/items/{nobody}/value", {"client_request_id": crid(), "from": 480, "to": 450})
    assert unknown.status_code == 404
    for verb, body in (("value", {"from": 480, "to": 450}), ("undo", {}), ("withdraw", {})):
        r = w.g.post(bina, f"/api/c/items/{item['id']}/{verb}", {"client_request_id": crid(), **body})
        assert (r.status_code, r.json()) == (404, unknown.json()), (verb, r.text)
    assert w.g.rows("SELECT id FROM tenant_committee_changes") == []
    assert w.slot(OFFICE, 0)["start"] == "08:00:00" and w.edits() == []
    # building A's own chair still reaches it
    w.ask(item["id"], 480, 450)


# ================================================================ R1 (d): exactly what the phone is told

ITEM_KEYS = {"id", "name_he", "name_en", "field", "kind", "value", "min", "max", "step", "state", "needs_approval", "left_today", "change", "undo"}
CHANGE_KEYS = {"id", "item_id", "kind", "state", "from", "to", "requested_at", "by_committee"}
CHANGE_OPTIONAL = {"reason", "wait_reason", "applied_at"}


def _told(w) -> list[dict]:
    answer = w.gate_items()
    assert set(answer) == {"items", "per_day", "undo_hours"}
    for it in answer["items"]:
        assert set(it) == ITEM_KEYS, sorted(set(it) ^ ITEM_KEYS)
        ch = it["change"]
        if ch is not None:
            assert CHANGE_KEYS <= set(ch) <= CHANGE_KEYS | CHANGE_OPTIONAL, sorted(set(ch) - CHANGE_KEYS - CHANGE_OPTIONAL)
        if it["undo"] is not None:
            assert set(it["undo"]) == {"change_id", "to", "until"}
    return answer["items"]


def test_the_phone_is_told_exactly_the_agreed_keys_never_who_decided_or_the_schedule(w):
    """M15 (`decided_by`), M16 (`schedule_id`): the item and its request in a closed set of keys, in every state they pass through."""
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    _told(w)  # no request yet
    waiting = w.ask(item["id"], 480, 450)["change"]["id"]
    told = _told(w)
    assert told[0]["change"]["wait_reason"] == "approval_mode"
    w.decide(waiting, "approve", {})  # a manager decided: the operator's answer says who, the phone's never does
    assert w.change_row(waiting)["state"] == "applied"
    assert w.change_row(waiting).get("decided_by"), "the request records the manager who decided"
    told = _told(w)
    assert told[0]["change"]["state"] == "applied" and "decided_by" not in told[0]["change"]
    w.settings(**{"committee.schedules": "immediate"})
    w.ask(item["id"], 450, 465)  # made now: the answer carries the undo the gate offers
    told = _told(w)
    assert told[0]["change"]["state"] == "applied" and told[0]["undo"] is not None


# ================================================================ R5: the names an exposure may carry

BAD_NAMES = ["\x00a", "a\nb", "a\tb", "a\x7fb", "a\x85b", "‮evil", "‪x", "⁦x⁩", "⁧x", "x⁨"]


def test_a_name_is_trimmed_never_empty_and_holds_no_control_or_direction_character(w):
    for name in [" ", "   ", *BAD_NAMES]:
        r = w.expose(name=name, expect=422)
        assert r["code"] == "validation", (repr(name), r)
    for name in BAD_NAMES:
        r = w.expose(expect=422, name_en=name)
        assert r["code"] == "validation", (repr(name), r)
    assert w.g.rows("SELECT id FROM tenant_committee_items") == []
    item = w.expose(name="  תאורת הלובי  ", name_en="  Lobby lights ")["item"]
    assert (item["name_he"], item["name_en"]) == ("תאורת הלובי", "Lobby lights")
    for body in ({"name_he": " "}, {"name_he": "‮evil"}, {"name_he": "a\x00"}, {"name_en": "a\nb"}, {"name_en": "⁦x"}):
        r = _patch(w, item, body)
        assert (r.status_code, r.json()["code"]) == (422, "validation"), (body, r.text)
    row = w.item_row(item["id"])
    assert (row["name_he"], row["name_en"], row["revision"]) == ("תאורת הלובי", "Lobby lights", item["revision"])
    # an English name may be left empty (the Hebrew one is shown); spaces alone are an empty one
    r = _patch(w, item, {"name_en": "   "})
    assert r.status_code == 200, r.text
    assert r.json()["item"]["name_en"] == ""
