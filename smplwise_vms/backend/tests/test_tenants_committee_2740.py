"""TENANTS-COMMITTEE-SCREEN-2740 (docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md; design docs/changes/CR-TENANTS-1B-2740.md sections 2, 4,
5.4, 6, 7 and 9): the "committee and permissions" screen of Tenant Relations phase 1B - explicit committee membership per card, the
approval of a phone for committee mode, the building's committee settings and "recently done".

What is pinned here:
* a label is not authority: a card whose role is a committee role is NOT a member until a manager enables a membership on the screen;
  after the upgrade no card is a member and no phone is approved, and the committee seat of such a card is closed;
* one live membership per card, for a card of the same building only; a manager scoped to one building gets "not found" for another
  building's member; without `tenants.committee.manage` the audited 403; the module off answers the uniform 404 first;
* the three new permissions: the system administrator holds all three, the management company `manage` and `approve` (never
  `expose`), the committee roles none, no other existing role any;
* a phone is approved only when it is an active paired phone of the member card's own number; ending a membership revokes its
  approvals; a number change revokes the approvals, a move or a removal ends the membership - in the same transaction as the card's
  change; a phone that ends (signed out, revoked) loses its approval with it;
* every action writes a content-free activity row and its audit row (never a name or a number);
* the new settings: bounds, owner, per-building; the old `phase1b.committee_schedules` is read once as `committee.schedules`;
  `committee.app` off for a building keeps the memberships and closes the seat on the next read;
* a backup carries the memberships and never a phone approval; after a restore every approval is gone (the phones pair again).

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import json

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, PHONE_C, build_gate, set_switch

DANA, ELI, BINA = "דנה לוי", "אלי מזרחי", "בינה כץ"
NEW_PERMISSIONS = {"tenants.committee.manage", "tenants.committee.expose", "tenants.committee.approve"}


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def _committee(g, building: str = "building", headers: dict | None = None, expect: int = 200) -> dict:
    r = g.c.get(f"{API}/tenants/committee", params={"building_id": g.ids[building]}, headers=headers)
    assert r.status_code == expect, r.text
    return r.json()


def _add(g, who: str, capacity: str = "member", building: str = "building", headers: dict | None = None, expect: int = 201) -> dict:
    r = g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids[building], "card_id": g.cards[who]["id"], "capacity": capacity},
                 headers=headers)
    assert r.status_code == expect, r.text
    return r.json()


def _patch(g, member: dict, headers: dict | None = None, expect: int = 200, **fields) -> dict:
    r = g.c.patch(f"{API}/tenants/committee/members/{member['id']}", json={"revision": member["revision"], **fields}, headers=headers)
    assert r.status_code == expect, r.text
    return r.json()


def _end(g, member: dict, headers: dict | None = None, expect: int = 200) -> dict:
    r = g.c.delete(f"{API}/tenants/committee/members/{member['id']}", params={"revision": member["revision"]}, headers=headers)
    assert r.status_code == expect, r.text
    return r.json()


def _approve(g, member: dict, device_id: str, headers: dict | None = None, expect: int = 200, verb: str = "approve") -> dict:
    r = g.c.post(f"{API}/tenants/committee/devices/{device_id}/{verb}", json={"member_id": member["id"]}, headers=headers)
    assert r.status_code == expect, r.text
    return r.json()


def _seat(g, who: str, device_id: str):
    from smplwise.services.tenants import committee

    with g.db.connection(mode="read") as conn:
        return committee.seat(conn, g.cards[who]["id"], device_id)


def _activity(g, prefix: str = "committee.") -> list[dict]:
    return g.rows("SELECT action, actor_kind, card_id, building_id, detail_json FROM tenant_activity WHERE action LIKE ? ORDER BY id", prefix + "%")


def _audit(g, action: str) -> list[dict]:
    return g.rows("SELECT action, decision, details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)


def _card(g, who: str) -> dict:
    return g.card_now(who)


# ================================================================ a label is not authority

def test_after_the_upgrade_no_card_is_a_member_and_a_committee_label_grants_nothing(g):
    card = _card(g, DANA)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "role": "committee_chair"})
    assert r.status_code == 200, r.text
    p = g.pair(PHONE_A)
    g.put_settings(buildings={g.ids["building"]: {"committee.app": True}})
    view = _committee(g)
    assert view["members"] == [] and view["counts"] == {"members": 0, "suspended": 0, "approved": 0, "pending": 0}
    assert g.rows("SELECT * FROM tenant_committee_members") == [] and g.rows("SELECT * FROM tenant_committee_devices") == []
    assert _seat(g, DANA, p["device_id"]) is None, "the role label alone opens no seat"


def test_a_membership_is_explicit_one_live_per_card_and_only_for_a_card_of_the_building(g):
    m = _add(g, DANA, "chair")["member"]
    assert (m["capacity"], m["state"], m["name"], m["unit_label"]) == ("chair", "active", DANA, "5")
    r = _add(g, DANA, "member", expect=409)
    assert r["code"] == "tenants_committee_member_exists"
    # a card of building B named with building A: not found (the card is not of that building)
    r = g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids["building"], "card_id": g.cards[BINA]["id"], "capacity": "member"})
    assert r.status_code == 404
    # a capacity outside the closed list
    r = g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids["building"], "card_id": g.cards[ELI]["id"], "capacity": "boss"})
    assert r.status_code == 422
    # after it ended, a new membership may start
    _end(g, m)
    again = _add(g, DANA, "member")["member"]
    assert again["id"] != m["id"] and again["state"] == "active"


def test_suspend_resume_capacity_and_a_stale_revision(g):
    m = _add(g, ELI)["member"]
    s = _patch(g, m, state="suspended")["member"]
    assert s["state"] == "suspended" and s["revision"] == m["revision"] + 1
    r = _patch(g, m, expect=409, state="active")
    assert r["code"] == "tenants_committee_member_moved"
    back = _patch(g, s, state="active", capacity="treasurer")["member"]
    assert (back["state"], back["capacity"]) == ("active", "treasurer")
    r = _patch(g, back, expect=422, state="ended")  # ending is the DELETE route, with its own rules
    ended = _end(g, back)["member"]
    assert ended["state"] == "ended"
    r = _patch(g, ended, expect=409, state="active")
    assert r["code"] == "tenants_committee_member_ended"


def test_a_manager_of_one_building_gets_not_found_for_another_buildings_member(g):
    b_member = _add(g, BINA, building="building_b")["member"]
    h = g.bind("noa", "tenants_manager", "building", g.ids["building"])
    assert _committee(g, headers=h)["building_id"] == g.ids["building"]
    _committee(g, building="building_b", headers=h, expect=404)
    _patch(g, b_member, headers=h, expect=404, state="suspended")
    _end(g, b_member, headers=h, expect=404)
    _add(g, BINA, building="building_b", headers=h, expect=404)
    # her own building works
    mine = _add(g, DANA, headers=h)["member"]
    assert mine["building_id"] == g.ids["building"]


def test_without_the_manage_permission_the_refusal_is_audited_and_nothing_is_written(g):
    h = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    r = g.c.get(f"{API}/tenants/committee", params={"building_id": g.ids["building"]}, headers=h)
    assert r.status_code == 403
    r = g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids["building"], "card_id": g.cards[DANA]["id"], "capacity": "member"},
                 headers=h)
    assert r.status_code == 403
    assert [a for a in _audit(g, "tenants.committee.manage") if a["decision"] == "denied"], "the refusal is audited"
    assert g.rows("SELECT * FROM tenant_committee_members") == []
    # a holder of approve only (a custom role) reads the screen but changes nothing
    from smplwise.db import bump_permission_revision, now_iso

    with g.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                     ("approver", "approver", json.dumps(["tenants.view", "tenants.committee.approve"]), now_iso(), now_iso()))
        bump_permission_revision(conn)
    ha = g.bind("dor", "approver", "building", g.ids["building"])
    view = _committee(g, headers=ha)
    assert view["can"]["manage"] is False and view["can"]["approve"] is True
    _add(g, DANA, headers=ha, expect=403)
    # "recently done" is the managers' (CR 5.4): a reader by approve only is refused, audited
    r = g.c.get(f"{API}/tenants/committee/activity", params={"building_id": g.ids["building"]}, headers=ha)
    assert r.status_code == 403, r.text


def test_the_module_off_answers_the_uniform_not_found_before_any_permission(g):
    m = _add(g, DANA)["member"]
    set_switch(g.db, "tenants.enabled", False)
    h = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    for headers in (None, h):
        for method, path, body in (("GET", "/tenants/committee", None), ("GET", "/tenants/committee/activity", None),
                                   ("POST", "/tenants/committee/members", {"x": 1}), ("PATCH", f"/tenants/committee/members/{m['id']}", {"x": 1}),
                                   ("DELETE", f"/tenants/committee/members/{m['id']}?revision=1", None),
                                   ("POST", "/tenants/committee/devices/d1/approve", {"x": 1}), ("POST", "/tenants/committee/devices/d1/revoke", {"x": 1})):
            r = g.c.request(method, f"{API}{path}", json=body, headers=headers)
            assert r.status_code == 404, (method, path, r.status_code)
    assert not [a for a in _audit(g, "tenants.committee.manage") if a["decision"] == "denied"], "no permission check ran"


# ================================================================ the permissions

def test_the_three_permissions_go_to_the_administrator_and_the_management_only():
    from smplwise.rbac import ROLES
    from smplwise.services.rbac_admin import PERMISSION_LABELS, SENSITIVE
    from smplwise.services.tenants import model

    assert NEW_PERMISSIONS <= set(model.PERMISSIONS) and len(model.PERMISSIONS) == 19
    assert NEW_PERMISSIONS <= set(ROLES["system_admin"])
    assert {"tenants.committee.manage", "tenants.committee.approve"} <= set(ROLES["tenants_manager"])
    assert "tenants.committee.expose" not in ROLES["tenants_manager"]
    for role in ("tenants_committee", "tenants_treasurer"):
        assert not NEW_PERMISSIONS & set(ROLES[role]), role
    for role, perms in ROLES.items():
        if role not in ("system_admin", "tenants_manager"):
            assert not NEW_PERMISSIONS & set(perms), role
    from smplwise.i18n import CATALOGUE

    for p in NEW_PERMISSIONS:
        assert p in PERMISSION_LABELS and p in SENSITIVE, p
        assert CATALOGUE[f"perm.{p}"]["he"] and CATALOGUE[f"perm.{p}"]["en"], p


# ================================================================ phones for committee mode

def test_a_phone_is_approved_only_when_it_is_an_active_phone_of_the_members_number(g):
    m = _add(g, DANA, "chair")["member"]
    mine = g.pair(PHONE_A)
    his = g.pair(PHONE_B)
    view = _committee(g)
    devices = view["members"][0]["devices"]
    assert [d["id"] for d in devices] == [mine["device_id"]] and devices[0]["committee"] == "none"
    _approve(g, m, his["device_id"], expect=404)  # another number's phone
    _approve(g, m, "ffffffffffffffff", expect=404)
    one = _approve(g, m, mine["device_id"])["member"]
    assert one["devices"][0]["committee"] == "approved"
    again = _approve(g, m, mine["device_id"])["member"]  # approving twice changes nothing
    assert again["devices"][0]["committee"] == "approved"
    assert len(g.rows("SELECT * FROM tenant_committee_devices")) == 1
    g.put_settings(buildings={g.ids["building"]: {"committee.app": True}})
    seat = _seat(g, DANA, mine["device_id"])
    assert seat is not None and (seat.capacity, seat.building_id) == ("chair", g.ids["building"])
    # a second phone of the same number is not in committee mode until it is approved itself
    second = g.pair(PHONE_A)
    assert _seat(g, DANA, second["device_id"]) is None
    revoked = _approve(g, m, mine["device_id"], verb="revoke")["member"]
    assert {d["id"]: d["committee"] for d in revoked["devices"]}[mine["device_id"]] == "none"
    assert _seat(g, DANA, mine["device_id"]) is None
    _approve(g, m, mine["device_id"], verb="revoke", expect=404)  # nothing to revoke


def test_a_phone_that_ends_loses_its_approval_with_it(g):
    m = _add(g, DANA)["member"]
    p = g.pair(PHONE_A)
    _approve(g, m, p["device_id"])
    r = g.c.delete(f"{API}/tenants/devices/{p['device_id']}")
    assert r.status_code == 200, r.text
    assert [x["state"] for x in g.rows("SELECT state FROM tenant_committee_devices")] == ["revoked"]


def test_ending_a_membership_revokes_its_phones(g):
    m = _add(g, DANA)["member"]
    p = g.pair(PHONE_A)
    m = _approve(g, m, p["device_id"])["member"]
    _end(g, m)
    assert [x["state"] for x in g.rows("SELECT state FROM tenant_committee_devices")] == ["revoked"]
    g.put_settings(buildings={g.ids["building"]: {"committee.app": True}})
    assert _seat(g, DANA, p["device_id"]) is None


def test_a_number_change_revokes_the_phones_and_a_move_or_a_removal_ends_the_membership(g):
    m = _add(g, DANA)["member"]
    p = g.pair(PHONE_A)
    _approve(g, m, p["device_id"])
    card = _card(g, DANA)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "phone": "050-000-0177"})
    assert r.status_code == 200, r.text
    assert [x["state"] for x in g.rows("SELECT state FROM tenant_committee_devices")] == ["revoked"]
    assert g.rows("SELECT state FROM tenant_committee_members")[0]["state"] == "active", "a new number keeps the membership"
    card = _card(g, DANA)
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/move", json={"revision": card["revision"], "unit_id": g.ids["a9"]})
    assert r.status_code == 200, r.text
    row = g.rows("SELECT state, ended_reason FROM tenant_committee_members WHERE id = ?", m["id"])[0]
    assert (row["state"], row["ended_reason"]) == ("ended", "moved")
    m2 = _add(g, ELI)["member"]
    card = _card(g, ELI)
    r = g.c.delete(f"{API}/tenants/cards/{card['id']}", params={"revision": card["revision"]})
    assert r.status_code == 200, r.text
    row = g.rows("SELECT state, ended_reason FROM tenant_committee_members WHERE id = ?", m2["id"])[0]
    assert (row["state"], row["ended_reason"]) == ("ended", "card_removed")


def test_the_card_hook_runs_in_the_cards_own_transaction(g, monkeypatch):
    """A hook that fails rolls the card's change back - the membership and the card never disagree."""
    from smplwise.services.tenants import committee

    _add(g, DANA)
    monkeypatch.setattr(committee, "_end_member", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("boom")))
    card = _card(g, DANA)
    with pytest.raises(RuntimeError):
        g.c.delete(f"{API}/tenants/cards/{card['id']}", params={"revision": card["revision"]})
    assert _card(g, DANA)["revision"] == card["revision"], "the removal was rolled back with the hook"


# ================================================================ logs

def test_every_action_writes_a_content_free_activity_row_and_its_audit_row(g):
    m = _add(g, DANA, "treasurer")["member"]
    p = g.pair(PHONE_A)
    m = _approve(g, m, p["device_id"])["member"]
    m = _approve(g, m, p["device_id"], verb="revoke")["member"]
    m = _patch(g, m, state="suspended")["member"]
    _end(g, m)
    acts = _activity(g)
    assert [a["action"] for a in acts] == ["committee.member_added", "committee.device_approved", "committee.device_revoked",
                                           "committee.member_changed", "committee.member_ended"]
    for a in acts:
        assert a["building_id"] == g.ids["building"] and a["card_id"] == g.cards[DANA]["id"]
        text = a["detail_json"]
        assert DANA not in text and "0000101" not in text and "+972" not in text, text
    assert json.loads(acts[3]["detail_json"])["state"] == {"from": "active", "to": "suspended"}
    for action in ("tenants.committee.member_added", "tenants.committee.device_approved", "tenants.committee.device_revoked",
                   "tenants.committee.member_changed", "tenants.committee.member_ended"):
        assert _audit(g, action), action


def test_recently_done_pages_the_buildings_committee_rows_only(g):
    for who in (DANA, ELI):
        _add(g, who)
    _add(g, BINA, building="building_b")
    r = g.c.get(f"{API}/tenants/committee/activity", params={"building_id": g.ids["building"], "offset": 0, "limit": 1})
    assert r.status_code == 200, r.text
    page = r.json()
    assert page["total"] == 2 and len(page["rows"]) == 1
    row = page["rows"][0]
    assert row["action"] == "committee.member_added" and row["actor"]["kind"] == "user" and row["card"]["name"] == ELI
    assert "detail" in row and "0000" not in json.dumps(row["detail"])
    h = g.bind("noa", "tenants_manager", "building", g.ids["building"])
    assert g.c.get(f"{API}/tenants/committee/activity", params={"building_id": g.ids["building_b"]}, headers=h).status_code == 404


# ================================================================ settings

def test_the_committee_settings_keep_bounds_owner_and_building(g):
    from smplwise.services.tenants import settings_doc as sd

    expect = {"committee.app": (False, "mgmt", True), "committee.app_devices": ("approved", "sys", False),
              "committee.app_messages_per_day": (2, "mgmt", True), "committee.schedules": ("off", "sys", True),
              "committee.schedules_by": ("chair", "mgmt", True), "committee.schedules_devices": ("app", "sys", False),
              "committee.schedules_per_day": (4, "sys", False), "committee.undo_hours": (24, "mgmt", False)}
    for key, (default, who, per_building) in expect.items():
        spec = sd.SCHEMA[key]
        assert (spec.default, spec.who, spec.per_building) == (default, who, per_building), key
    assert "phase1b.committee_schedules" not in sd.SCHEMA, "replaced by committee.schedules"
    assert sd.SCHEMA["committee.schedules"].choices == ("off", "immediate", "approval")
    for bad in ({"committee.app_messages_per_day": 11}, {"committee.app_messages_per_day": 0}, {"committee.schedules_per_day": 21},
                {"committee.undo_hours": 169}, {"committee.undo_hours": 0}, {"committee.schedules": "always"}, {"committee.app_devices": "all"}):
        rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
        assert g.c.put(f"{API}/tenants/settings", json={"revision": rev, "values": bad}).status_code == 422, bad
    h = g.bind("mara", "tenants_manager", "building", g.ids["building"])
    rev = g.c.get(f"{API}/tenants/settings", headers=h).json()["revision"]
    ok = g.c.put(f"{API}/tenants/settings", json={"revision": rev, "buildings": {g.ids["building"]: {"committee.app": True}}}, headers=h)
    assert ok.status_code == 200, ok.text
    no = g.c.put(f"{API}/tenants/settings", json={"revision": ok.json()["revision"], "buildings": {g.ids["building"]: {"committee.schedules": "immediate"}}},
                 headers=h)
    assert no.status_code == 403, "a system key"
    view = _committee(g)
    shown = {s["key"]: s for s in view["settings"]}
    assert shown["committee.app"]["value"] is True and shown["committee.app"]["overridden"] is True
    assert shown["committee.schedules"]["value"] == "off" and shown["committee.schedules"]["who"] == "sys"
    mine = {s["key"]: s for s in _committee(g, headers=h)["settings"]}
    assert mine["committee.app"]["may_change"] is True and mine["committee.schedules"]["may_change"] is False


def test_the_old_committee_schedules_switch_is_read_once_as_the_new_setting(g):
    from smplwise.db import set_setting
    from smplwise.services.tenants import settings_doc as sd

    with g.db.connection() as conn:
        set_setting(conn, sd.SETTING_KEY, json.dumps({"revision": 4, "values": {"phase1b.committee_schedules": True},
                                                      "buildings": {g.ids["building_b"]: {"phase1b.committee_schedules": False}}}))
    with g.db.connection(mode="read") as conn:
        doc = sd.read(conn)
        assert doc["values"]["committee.schedules"] == "immediate"
        assert sd.effective(conn, "committee.schedules", g.ids["building_b"], doc=doc) == "off"
        assert "phase1b.committee_schedules" not in doc["values"]
    g.put_settings(values={"committee.undo_hours": 12})
    with g.db.connection(mode="read") as conn:
        stored = json.loads(conn.execute("SELECT value FROM settings WHERE key = ?", (sd.SETTING_KEY,)).fetchone()[0])
    assert "phase1b.committee_schedules" not in json.dumps(stored), "the old key is gone after the first write"
    assert stored["values"]["committee.schedules"] == "immediate"
    assert stored["buildings"][g.ids["building_b"]]["committee.schedules"] == "off"


def test_committee_app_off_keeps_the_memberships_and_closes_the_seat_on_the_next_read(g):
    m = _add(g, DANA, "chair")["member"]
    p = g.pair(PHONE_A)
    _approve(g, m, p["device_id"])
    assert _seat(g, DANA, p["device_id"]) is None, "committee.app is off by default"
    g.put_settings(buildings={g.ids["building"]: {"committee.app": True}})
    seat = _seat(g, DANA, p["device_id"])
    assert seat is not None and seat.can["inquiries"] is True and seat.can["payments"] is True and seat.can["schedules"] is False
    g.put_settings(buildings={g.ids["building"]: {"committee.app": False}})
    assert _seat(g, DANA, p["device_id"]) is None
    assert g.rows("SELECT state FROM tenant_committee_members")[0]["state"] == "active"
    g.put_settings(buildings={g.ids["building"]: {"committee.app": True}})
    _patch(g, _committee(g)["members"][0], state="suspended")
    assert _seat(g, DANA, p["device_id"]) is None, "a suspended membership opens no seat"


def test_what_each_capacity_may_do_follows_the_buildings_settings():
    from smplwise.services.tenants import committee

    def can(capacity, **s):
        base = {"committee.messages": True, "committee.payments": "chair_treasurer", "committee.schedules": "off", "committee.schedules_by": "chair"}
        base.update({k.replace("__", "."): v for k, v in s.items()})
        return committee.capacity_can(capacity, base.__getitem__)

    assert can("member") == {"inquiries": True, "messages": True, "payments": False, "schedules": False}
    assert can("treasurer")["payments"] is True and can("chair")["payments"] is True
    assert can("member", committee__payments="committee")["payments"] is True
    assert can("chair", committee__payments="nobody")["payments"] is False
    assert can("member", committee__messages=False)["messages"] is False
    assert can("chair", committee__schedules="immediate")["schedules"] is True
    assert can("member", committee__schedules="immediate")["schedules"] is False
    assert can("treasurer", committee__schedules="approval", committee__schedules_by="committee")["schedules"] is True


# ================================================================ backup and restore

def test_a_backup_carries_the_memberships_and_never_a_phone_approval(g):
    from smplwise.services import backup
    from smplwise.services.tenants import backup_lists, retention

    assert "tenant_committee_members" in backup_lists.PROJECT and "tenant_committee_devices" in backup_lists.NEVER
    assert {"tenant_committee_members", "tenant_committee_devices"} <= set(retention.RULES)
    m = _add(g, DANA, "chair")["member"]
    p = g.pair(PHONE_A)
    _approve(g, m, p["device_id"])
    with g.db.connection(mode="read") as conn:
        snap = backup.snapshot(conn)
    assert len(snap["tenant_committee_members"]) == 1 and not snap.get("tenant_committee_devices")
    e = g.c.post(f"{API}/backups", json={"note": "committee"}).json()
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert [x["state"] for x in g.rows("SELECT state FROM tenant_committee_members")] == ["active"]
    assert [x["state"] for x in g.rows("SELECT state FROM tenant_committee_devices")] in ([], ["revoked"])
    g.put_settings(buildings={g.ids["building"]: {"committee.app": True}})
    assert _seat(g, DANA, p["device_id"]) is None


def test_a_purge_of_the_card_deletes_its_memberships(g):
    m = _add(g, DANA)["member"]
    p = g.pair(PHONE_A)
    _approve(g, m, p["device_id"])
    from smplwise.services.tenants import activity, privacy

    with g.db.connection() as conn:
        privacy.erase_card(conn, g.settings.data_dir, g.cards[DANA]["id"], activity.SYSTEM)
    assert g.rows("SELECT * FROM tenant_committee_members") == [] and g.rows("SELECT * FROM tenant_committee_devices") == []


def test_the_gate_names_its_committee_modules_for_the_next_rows():
    from smplwise.services.tenants import registry

    assert registry.GATE_ROUTER_MODULES[-2:] == ("gate_committee", "gate_committee_items")


def test_the_screen_shows_buildings_members_and_counts(g):
    _add(g, DANA, "chair")
    m = _add(g, ELI)["member"]
    _patch(g, m, state="suspended")
    view = _committee(g)
    assert [b["id"] for b in view["buildings"]] == [g.ids["building"], g.ids["building_b"]] or {b["id"] for b in view["buildings"]} == {
        g.ids["building"], g.ids["building_b"]}
    assert [x["name"] for x in view["members"]] == [DANA, ELI], "active first, then suspended"
    assert view["counts"]["members"] == 1 and view["counts"]["suspended"] == 1
    assert view["can"] == {"manage": True, "expose": True, "approve": True}
    assert PHONE_C  # building B's card stays out of building A's screen
    assert all(x["building_id"] == g.ids["building"] for x in view["members"])
