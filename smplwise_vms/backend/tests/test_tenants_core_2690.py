"""TENANTS-CORE-2690 (docs/changes/TENANTS-CORE-2690.md; design docs/changes/CR-TENANTS-2690.md sections 5.1, 5.9, 5.10, 6, 7, 8.1):
the foundation of Tenant Relations - units and resident cards, the activity log, the module settings, the permissions and the built-in
delegated roles, the module switch, the backup lists and the registries later rows plug into.

Negative first: module off = the uniform 404 on every route before any permission check (the settings answer: they turn it on); no
existing role gains a `tenants.*` permission; a user without one sees nothing of the list; a building-scoped holder never receives a row
of another building (list, id probe, move); a number once per apartment; the X limit; a list never carries a full number; "show" logs
before the number leaves; the activity log refuses UPDATE and only the retention pass deletes; settings keep their bounds, their owner
(management / system) and their revision. Then the flow, the committee visibility matrix, board-only mode, the backup lists and the
migration from a 0239 database. Fakes only: no Home Assistant, device, phone or network."""
from __future__ import annotations

import json
import re
import shutil
import sqlite3
from pathlib import Path

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.db import Database
from smplwise.main import create_app

API = "/api/v1"
ROOT = Path(__file__).resolve().parents[3]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
PHONE = "050-1234567"
DIGITS = "972501234567"
TENANTS_PERMISSIONS = {
    "tenants.view", "tenants.manage", "tenants.structure", "tenants.phones", "tenants.file", "tenants.file.export", "tenants.reveal",
    "tenants.messages.send", "tenants.messages.urgent", "tenants.receipts", "tenants.inbox", "tenants.inbox.committee",
    "tenants.payments.view", "tenants.payments.manage", "tenants.committee", "tenants.configure",
    # TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 4.1): committee mode of phase 1B - 16 -> 19
    "tenants.committee.manage", "tenants.committee.expose", "tenants.committee.approve",
}


# ---------------------------------------------------------------- fixtures and helpers

@pytest.fixture()
def w(settings):
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    ids = seed_tree(c)
    other = c.post(f"{API}/sites/{ids['site']}/buildings", json={"name": "מבנה ב"}).json()
    f1 = c.post(f"{API}/buildings/{other['id']}/floors", json={"name": "קומה 1", "level": 1}).json()
    ids.update(building_b=other["id"], floor_b1=f1["id"])
    world = {"c": c, "db": Database(settings.db_path), "settings": settings, "ids": ids}
    world["u_a2"] = unit(world, ids["floor2"], "5")
    world["u_a3"] = unit(world, ids["floor3"], "9")
    world["u_b1"] = unit(world, ids["floor_b1"], "1")
    return world


def turn_on(w, on: bool = True, key: str = "tenants.enabled") -> None:
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, "true" if on else "false"))


def unit(w, floor_id: str, label: str, kind: str = "apartment") -> str:
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with w["db"].connection() as conn:
        return store.create_unit(conn, floor_id=floor_id, label=label, kind=kind, actor=SYSTEM)["id"]


def h(user: str | None) -> dict[str, str]:
    return as_user(user) if user else {}


def card(w, unit_id: str, name: str = "דנה כהן", phone: str | None = PHONE, user: str | None = None, expect: int = 201, **extra) -> dict:
    body = {"unit_id": unit_id, "name": name, "role": "tenant", **({"phone": phone} if phone is not None else {}), **extra}
    r = w["c"].post(f"{API}/tenants/cards", json=body, headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def audit_rows(w, action: str) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        rows = conn.execute("SELECT actor_user_id, decision, resource_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", (action,)).fetchall()
    return [{"actor": r[0], "decision": r[1], "resource": r[2], "details": json.loads(r[3] or "{}")} for r in rows]


def activity(w, action: str | None = None) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        sql = "SELECT * FROM tenant_activity" + (" WHERE action = ?" if action else "") + " ORDER BY id"
        return [dict(r) for r in conn.execute(sql, (action,) if action else ()).fetchall()]


def settings_doc(w, user: str | None = None) -> dict:
    r = w["c"].get(f"{API}/tenants/settings", headers=h(user))
    assert r.status_code == 200, r.text
    return r.json()


def put_settings(w, body: dict, user: str | None = None, expect: int = 200) -> dict:
    if "revision" not in body:
        body = {"revision": settings_doc(w)["revision"], **body}
    r = w["c"].put(f"{API}/tenants/settings", json=body, headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def routes(w) -> list[tuple[str, str, dict | None]]:
    ids = w["ids"]
    return [("get", "/tenants/summary", None), ("get", f"/tenants/buildings/{ids['building']}/structure", None),
            ("get", f"/tenants/units/{w['u_a2']}/cards", None), ("post", "/tenants/cards", {"unit_id": w["u_a2"], "name": "x", "role": "tenant"}),
            ("get", "/tenants/cards/c1", None), ("patch", "/tenants/cards/c1", {"revision": 1, "name": "y"}), ("delete", "/tenants/cards/c1?revision=1", None),
            ("post", "/tenants/cards/c1/move", {"revision": 1, "unit_id": w["u_a3"]}), ("post", "/tenants/cards/c1/phone/reveal", None)]


def call(w, method: str, path: str, body: dict | None, user: str | None):
    return getattr(w["c"], method)(f"{API}{path}", headers=h(user), **({"json": body} if body is not None else {}))


# ---------------------------------------------------------------- negative first: module off, roles, scope

@pytest.mark.parametrize("user", [None, "olga", "nobody"])
def test_module_off_is_a_uniform_404_on_every_route_and_nothing_is_written(w, user):
    bind(w["c"], w["settings"], "olga", "tenants_manager", "installation", "*")
    for method, path, body in routes(w):
        r = call(w, method, path, body, user)
        assert r.status_code == 404, (method, path, r.text)
        assert r.json()["code"] == "not_found", (method, path, r.text)
    with w["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM tenant_cards").fetchone()[0] == 0
    assert [a["action"] for a in activity(w)] == ["unit.created"] * 3, "only the fixture's three units"
    me = w["c"].get(f"{API}/me", headers=h(user)).json()
    assert me["modules"]["tenants"] is False and me["modules"]["tenants_kind"] == "residential"


def test_module_off_the_settings_still_answer_their_configurers_and_refuse_everyone_else(w):
    doc = settings_doc(w)
    assert doc["switches"] == {"enabled": False, "gate_enabled": False, "gate_prefix": "home", "gate_browser": True}
    bind(w["c"], w["settings"], "olga", "operator", "installation", "*")
    assert w["c"].get(f"{API}/tenants/settings", headers=h("olga")).status_code == 403
    assert [r for r in audit_rows(w, "tenants.configure") if r["decision"] == "denied"], "the refusal is audited"
    put_settings(w, {"switches": {"enabled": True}})
    assert w["c"].get(f"{API}/me").json()["modules"]["tenants"] is True
    assert w["c"].get(f"{API}/tenants/summary").status_code == 200


def test_no_existing_role_gains_a_tenants_permission_and_system_admin_holds_them_all():
    from smplwise.rbac import ROLES

    new_roles = {"tenants_manager", "tenants_committee", "tenants_treasurer"}
    # CUSTOMER-ROLE-2800: "customer management" reads the residents and holds nothing else of theirs; a further permission has to be decided here
    assert {p for p in ROLES["customers_manager"] if p.startswith("tenants.")} == {"tenants.view"}
    for role, perms in ROLES.items():
        if role in new_roles or role in ("system_admin", "customers_manager"):
            continue
        assert not [p for p in perms if p.startswith("tenants.")], role
    assert TENANTS_PERMISSIONS <= set(ROLES["system_admin"])
    assert {p for perms in ROLES.values() for p in perms if p.startswith("tenants.")} == TENANTS_PERMISSIONS


def test_the_built_in_delegated_roles_are_exactly_the_change_request():
    from smplwise.rbac import ROLES

    # TENANTS-COMMITTEE-SCREEN-2740: the management also manages committee memberships and decides committee changes; exposing a
    # schedule value to a committee is the system administrator's alone
    assert set(ROLES["tenants_manager"]) == TENANTS_PERMISSIONS - {"tenants.committee", "tenants.committee.expose"}
    committee = {"tenants.view", "tenants.committee", "tenants.inbox.committee", "tenants.messages.send", "notices.view"}
    assert set(ROLES["tenants_committee"]) == committee
    assert set(ROLES["tenants_treasurer"]) == committee | {"tenants.payments.view", "tenants.payments.manage"}


def test_every_tenants_permission_and_role_has_a_hebrew_and_an_english_text():
    from smplwise.i18n import CATALOGUE
    from smplwise.services.rbac_admin import PERMISSION_LABELS, SENSITIVE, DEFAULT_DELEGABLE

    for p in TENANTS_PERMISSIONS:
        assert p in PERMISSION_LABELS, p
        entry = CATALOGUE[f"perm.{p}"]
        assert entry["he"] and entry["en"] and not re.search(r"[֐-׿]", entry["en"]), p
    for role in ("tenants_manager", "tenants_committee", "tenants_treasurer"):
        entry = CATALOGUE[f"role.{role}"]
        assert entry["he"] and entry["en"], role
        assert role not in DEFAULT_DELEGABLE, "not delegable by default (open question in the change note)"
    assert {"tenants.phones", "tenants.file", "tenants.file.export", "tenants.reveal", "tenants.configure"} <= set(SENSITIVE)


def test_a_user_without_a_tenants_permission_sees_nothing_of_the_list(w):
    turn_on(w)
    created = card(w, w["u_a2"])["card"]
    for role in ("viewer", "operator", "editor", "site_admin", "notices_manage"):
        user = f"u-{role.replace('_', '')}"
        bind(w["c"], w["settings"], user, role, "installation", "*")
        summary = w["c"].get(f"{API}/tenants/summary", headers=h(user))
        assert summary.status_code == 200 and summary.json()["buildings"] == [], role
        assert not any(summary.json()["can"][k] for k in summary.json()["can"]), role
        for method, path in (("get", f"/tenants/buildings/{w['ids']['building']}/structure"), ("get", f"/tenants/units/{w['u_a2']}/cards"),
                             ("get", f"/tenants/cards/{created['id']}"), ("post", f"/tenants/cards/{created['id']}/phone/reveal")):
            r = call(w, method, path, None, user)
            assert r.status_code == 404, (role, path, r.text)
        assert DIGITS not in summary.text


def test_a_building_scoped_holder_never_receives_a_row_of_another_building(w):
    turn_on(w)
    a = card(w, w["u_a2"])["card"]
    b = card(w, w["u_b1"], name="יוסי לוי", phone="052-7654321")["card"]
    bind(w["c"], w["settings"], "mara", "tenants_manager", "building", w["ids"]["building"])
    summary = w["c"].get(f"{API}/tenants/summary", headers=h("mara")).json()
    assert [x["id"] for x in summary["buildings"]] == [w["ids"]["building"]]
    assert w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards", headers=h("mara")).status_code == 200
    for method, path, body in (("get", f"/tenants/units/{w['u_b1']}/cards", None), ("get", f"/tenants/buildings/{w['ids']['building_b']}/structure", None),
                               ("get", f"/tenants/cards/{b['id']}", None), ("patch", f"/tenants/cards/{b['id']}", {"revision": 1, "name": "x"}),
                               ("post", f"/tenants/cards/{b['id']}/phone/reveal", None), ("delete", f"/tenants/cards/{b['id']}?revision=1", None),
                               ("post", f"/tenants/cards/{a['id']}/move", {"revision": a["revision"], "unit_id": w["u_b1"]}),
                               ("post", "/tenants/cards", {"unit_id": w["u_b1"], "name": "x", "role": "tenant"})):
        r = call(w, method, path, body, "mara")
        assert r.status_code == 404, (method, path, r.text)
        assert "יוסי" not in r.text
    with w["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT unit_id FROM tenant_cards WHERE id = ?", (a["id"],)).fetchone()[0] == w["u_a2"]


def test_a_committee_member_reads_but_cannot_write_and_the_refusal_is_audited(w):
    turn_on(w)
    a = card(w, w["u_a2"])["card"]
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", w["ids"]["building"])
    assert w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards", headers=h("kobi")).status_code == 200
    r = w["c"].patch(f"{API}/tenants/cards/{a['id']}", json={"revision": a["revision"], "name": "x"}, headers=h("kobi"))
    assert r.status_code == 403, r.text
    assert [x for x in audit_rows(w, "tenants.manage") if x["decision"] == "denied"]


# ---------------------------------------------------------------- cards: numbers, limits, masking, reveal

def test_a_number_is_stored_once_per_apartment_and_may_repeat_elsewhere(w):
    turn_on(w)
    card(w, w["u_a2"])
    r = card(w, w["u_a2"], name="אחר", phone="+972 50 123 4567", expect=409)
    assert r["code"] == "tenants_phone_taken"
    card(w, w["u_a3"], name="אותו מספר בדירה אחרת")
    card(w, w["u_b1"], name="ובבניין אחר")
    with w["db"].connection(mode="read") as conn:
        keys = {r[0] for r in conn.execute("SELECT phone_key FROM tenant_cards")}
        assert len(keys) == 1 and DIGITS not in next(iter(keys)), "one keyed hash, never the number"


def test_the_phone_limit_per_apartment_holds_with_its_per_building_override(w):
    turn_on(w)
    for i in range(4):
        card(w, w["u_a2"], name=f"שותף {i}", phone=f"050-000000{i}")
    card(w, w["u_a2"], name="בלי טלפון", phone=None)  # a card without a number does not count
    r = card(w, w["u_a2"], name="חמישי", phone="050-0000009", expect=409)
    assert r["code"] == "tenants_phone_limit" and r["details"]["limit"] == 4
    put_settings(w, {"buildings": {w["ids"]["building_b"]: {"pairing.phones_per_unit": 1}}})
    card(w, w["u_b1"], name="א", phone="050-1111111")
    assert card(w, w["u_b1"], name="ב", phone="050-2222222", expect=409)["details"]["limit"] == 1


def test_a_list_never_carries_a_full_number(w):
    turn_on(w)
    card(w, w["u_a2"])
    put_settings(w, {"values": {"privacy.phones_masked": "shown"}})
    for user, role in (("mara", "tenants_manager"), ("kobi", "tenants_committee")):
        bind(w["c"], w["settings"], user, role, "building", w["ids"]["building"])
        r = w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards", headers=h(user))
        assert r.status_code == 200
        assert DIGITS not in r.text and "4567" not in r.text, user
        masked = r.json()["cards"][0]["phone_masked"]
        assert masked is not None and masked.endswith("67") and "1234" not in masked, (user, masked)
    bind(w["c"], w["settings"], "tali", "tenants_treasurer", "building", w["ids"]["building"])
    put_settings(w, {"buildings": {w["ids"]["building"]: {"committee.phones": False}}})
    for user in ("kobi", "tali"):
        assert w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards", headers=h(user)).json()["cards"][0]["phone_masked"] is None


def test_show_writes_its_log_rows_before_the_number_leaves(w, monkeypatch):
    turn_on(w)
    a = card(w, w["u_a2"])["card"]
    r = w["c"].post(f"{API}/tenants/cards/{a['id']}/phone/reveal")
    assert r.status_code == 200 and r.json()["phone"] == DIGITS
    rows = activity(w, "reveal.phone")
    assert len(rows) == 1 and rows[0]["class"] == "sensitive" and rows[0]["card_id"] == a["id"] and DIGITS not in rows[0]["detail_json"]
    assert len(audit_rows(w, "tenants.reveal.phone")) == 1
    from smplwise.services.tenants import activity as act

    def broken(*args, **kwargs):
        raise sqlite3.OperationalError("disk full")

    monkeypatch.setattr(act, "record", broken)
    c2 = TestClient(w["c"].app, raise_server_exceptions=False)
    r = c2.post(f"{API}/tenants/cards/{a['id']}/phone/reveal")
    assert r.status_code >= 500 and DIGITS not in r.text
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", w["ids"]["building"])
    put_settings(w, {"buildings": {w["ids"]["building"]: {"committee.phones": False}}})
    assert w["c"].post(f"{API}/tenants/cards/{a['id']}/phone/reveal", headers=h("kobi")).status_code == 404


def test_a_number_change_clears_confirmation_and_consent_and_tells_the_card_hooks(w, monkeypatch):
    from smplwise.services.tenants import registry

    turn_on(w)
    seen: list[tuple[str, str]] = []
    monkeypatch.setattr(registry, "_CARD_HOOKS", [lambda conn, event, before, after: seen.append((event, before["id"]))])
    a = card(w, w["u_a2"], wa_consent="yes")["card"]
    with w["db"].connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone_confirmed_at = '2026-12-01T00:00:00Z' WHERE id = ?", (a["id"],))
    r = w["c"].patch(f"{API}/tenants/cards/{a['id']}", json={"revision": a["revision"], "phone": "052-9998877"})
    assert r.status_code == 200, r.text
    after = r.json()["card"]
    assert after["wa_consent"] == "unknown" and after["phone_confirmed"] is False and after["revision"] == a["revision"] + 1
    assert ("phone_changed", a["id"]) in seen
    row = activity(w, "card.updated")[-1]
    detail = json.loads(row["detail_json"])
    assert detail["phone"] == {"from": "··67", "to": "··77"} and DIGITS not in row["detail_json"] and "9998877" not in row["detail_json"]
    stale = w["c"].patch(f"{API}/tenants/cards/{a['id']}", json={"revision": a["revision"], "name": "x"})
    assert stale.status_code == 409 and stale.json()["code"] == "tenants_card_moved"


def test_a_removed_card_is_a_tombstone_and_a_move_checks_the_target(w, monkeypatch):
    from smplwise.services.tenants import registry

    turn_on(w)
    seen: list[str] = []
    monkeypatch.setattr(registry, "_CARD_HOOKS", [lambda conn, event, before, after: seen.append(event)])
    a = card(w, w["u_a2"])["card"]
    card(w, w["u_a3"], name="תופס", phone=PHONE)
    r = w["c"].post(f"{API}/tenants/cards/{a['id']}/move", json={"revision": a["revision"], "unit_id": w["u_a3"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_phone_taken"
    moved = w["c"].post(f"{API}/tenants/cards/{a['id']}/move", json={"revision": a["revision"], "unit_id": w["u_b1"]}).json()["card"]
    assert moved["unit_id"] == w["u_b1"] and "moved" in seen
    r = w["c"].delete(f"{API}/tenants/cards/{a['id']}?revision={moved['revision']}")
    assert r.status_code == 200, r.text
    assert "removed" in seen
    assert w["c"].get(f"{API}/tenants/cards/{a['id']}").status_code == 404
    assert w["c"].get(f"{API}/tenants/units/{w['u_b1']}/cards").json()["cards"] == []
    with w["db"].connection(mode="read") as conn:
        row = conn.execute("SELECT removed_at, name FROM tenant_cards WHERE id = ?", (a["id"],)).fetchone()
    assert row[0] is not None and row[1] == "דנה כהן", "a tombstone until the purge of row PRIVACY"
    assert [x["action"] for x in activity(w) if x["card_id"] == a["id"]] == ["card.created", "card.moved", "card.removed"]


def test_bad_input_is_a_422(w):
    turn_on(w)
    for body in ({"unit_id": w["u_a2"], "name": "", "role": "tenant"}, {"unit_id": w["u_a2"], "name": "x", "role": "king"},
                 {"unit_id": w["u_a2"], "name": "x", "role": "tenant", "phone": "12"}, {"unit_id": w["u_a2"], "name": "x" * 81, "role": "tenant"},
                 {"unit_id": w["u_a2"], "name": "x", "role": "tenant", "lang": "fr"}, {"unit_id": w["u_a2"], "name": "x", "role": "tenant", "code": "1234"}):
        r = w["c"].post(f"{API}/tenants/cards", json=body)
        assert r.status_code == 422, (body, r.text)


# ---------------------------------------------------------------- units (store) and the structure read

def test_unit_rules_label_unique_per_building_and_no_removal_with_live_cards(w):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    turn_on(w)
    with w["db"].connection() as conn:
        with pytest.raises(store.TenantsError) as e:
            store.create_unit(conn, floor_id=w["ids"]["floor3"], label="5", actor=SYSTEM)  # "5" is on floor 2 of the same building
        assert e.value.code == "tenants_label_taken"
        store.create_unit(conn, floor_id=w["ids"]["floor_b1"], label="5", actor=SYSTEM)  # another building: allowed
    card(w, w["u_a2"])
    with w["db"].connection() as conn:
        with pytest.raises(store.TenantsError) as e:
            store.remove_unit(conn, w["u_a2"], revision=1, actor=SYSTEM)
        assert e.value.code == "tenants_unit_has_cards"
    structure = w["c"].get(f"{API}/tenants/buildings/{w['ids']['building']}/structure").json()
    assert [f["name"] for f in structure["floors"]] == ["קומה 2", "קומה 3"]
    assert [(u["label"], u["cards"], u["state"]) for u in structure["floors"][0]["units"]] == [("5", 1, "occupied")]
    assert structure["floors"][1]["units"][0]["state"] == "empty" and structure["revision"]


# ---------------------------------------------------------------- the activity log

def test_the_activity_log_refuses_updates_and_only_the_retention_pass_deletes(w):
    turn_on(w)
    card(w, w["u_a2"])
    with w["db"].connection() as conn:
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute("UPDATE tenant_activity SET action = 'card.removed'")
    offenders = []
    for path in PKG.rglob("*.py"):
        text = path.read_text(encoding="utf-8")
        if re.search(r"(DELETE\s+FROM|REPLACE\s+INTO)\s+tenant_activity\b", text, re.IGNORECASE) and path.name != "retention.py":
            offenders.append(str(path.relative_to(PKG)))
        if "retention_pass(" in text and path.name not in ("retention.py", "activity.py"):  # the delete window: row PRIVACY's pass only
            offenders.append(f"{path.relative_to(PKG)}: retention_pass")
    assert offenders == [], offenders


def test_the_activity_writer_refuses_content_and_unknown_actions(w):
    from smplwise.services.tenants import activity as act

    with w["db"].connection() as conn:
        with pytest.raises(ValueError):
            act.record(conn, action="card.flew", actor=act.SYSTEM)
        for detail in ({"phone": DIGITS}, {"code": "123456"}, {"text": "שלום"}, {"note": {"from": "a", "to": "050 1234567"}}):
            with pytest.raises(ValueError):
                act.record(conn, action="card.updated", actor=act.SYSTEM, detail=detail)
        rid = act.record(conn, action="file.exported", actor=act.SYSTEM, detail={"parts": 6})
        row = conn.execute("SELECT class FROM tenant_activity WHERE id = ?", (rid,)).fetchone()
    assert row[0] == "sensitive"
    assert {"pair.started", "device.revoked", "message.read", "payment.approved", "privacy.erase", "reveal.code"} <= act.ACTIONS


# ---------------------------------------------------------------- settings

def test_the_settings_defaults_are_the_change_request(w):
    doc = settings_doc(w)
    v = doc["values"]
    expected = {"site.kind": "residential", "pairing.phones_per_unit": 4, "pairing.devices_per_phone": 2, "pairing.at_limit": "release_oldest",
                "pairing.approval": False, "pairing.code_minutes": 5, "pairing.idle_revoke_days": 180, "pairing.browser_idle_days": 30,
                "pairing.browser_max_days": 90, "messages.whatsapp": "unpaired_or_urgent", "messages.whatsapp_share_pct": 50,
                "messages.urgent_by": "management", "messages.receipts": "names_management", "messages.confirm_over": 1,
                "inquiries.address": "committee_and_management", "inquiries.photo": True, "payments.enabled": True,
                "payments.paid_mark": "report_then_approve", "payments.remind_before_days": 3, "payments.remind_on_day": True,
                "payments.remind_weekly_after": True, "committee.phones": True, "committee.payments": "chair_treasurer",
                "committee.file": "basic", "committee.messages": True, "structure.merge_duplicates": True, "messages.preview_names": False,
                "privacy.phones_masked": "masked",
                "privacy.codes": "hidden_reveal", "privacy.consent_question": "after_first_sign_in", "retention.messages_months": 12,
                "retention.inquiries_months": 24, "retention.payments_months": 24, "retention.activity_months": 24,
                "retention.activity_sensitive_months": 36, "retention.former_resident_days": 30, "retention.link_sends_months": 12,
                "app.name": "", "app.support_line": "", "app.min_version": 0, "phase1b.door": "off", "phase1b.guests": False,
                # TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 4.4): phase1b.committee_schedules is replaced
                "committee.app": False, "committee.app_devices": "approved", "committee.app_messages_per_day": 2, "committee.schedules": "off",
                "committee.schedules_by": "chair", "committee.schedules_devices": "app", "committee.schedules_per_day": 4,
                "committee.undo_hours": 24,
                "count.words": "by_type",  # COUNT-BY-TYPE-2810
                "committee.app_links": True}  # TENANTS-COMMITTEE-MODE-2740: the owner's answer to question 8 (links kept, a setting)
    for key, value in expected.items():
        assert v[key] == value, key
    schema = {s["key"]: s for s in doc["schema"]}
    assert set(schema) >= set(expected)
    per_building = {k for k, s in schema.items() if s["per_building"]}
    assert per_building == {"site.kind", "pairing.phones_per_unit", "pairing.devices_per_phone", "inquiries.address", "payments.enabled",
                            "committee.phones", "committee.payments", "committee.file", "committee.messages", "phase1b.door", "phase1b.guests",
                            "committee.app", "committee.app_messages_per_day", "committee.schedules", "committee.schedules_by",
                            "committee.app_links", "documents.enabled", "documents.ask_read", "documents.notify"}  # TENANT-DOCUMENTS-2820
    assert schema["pairing.phones_per_unit"]["min"] == 1 and schema["pairing.phones_per_unit"]["max"] == 20
    assert schema["pairing.devices_per_phone"]["max"] == 10 and schema["site.kind"]["who"] == "sys" and schema["pairing.approval"]["who"] == "mgmt"
    assert doc["revision"] == 0 and doc["buildings"] == {}


def test_the_settings_keep_bounds_owner_revision_and_audit_every_change(w):
    bind(w["c"], w["settings"], "mgmt", "tenants_manager", "installation", "*")
    bind(w["c"], w["settings"], "bmgr", "tenants_manager", "building", w["ids"]["building"])
    for bad in ({"pairing.phones_per_unit": 21}, {"pairing.phones_per_unit": 0}, {"pairing.devices_per_phone": "2"}, {"site.kind": "castle"},
                {"pairing.nope": 1}, {"pairing.idle_revoke_days": 10}, {"retention.activity_months": 0}):
        put_settings(w, {"values": bad}, expect=422)
    put_settings(w, {"values": {"pairing.idle_revoke_days": 0}})  # "never"
    put_settings(w, {"values": {"site.kind": "commercial"}}, user="mgmt", expect=403)  # a system key
    put_settings(w, {"switches": {"enabled": True}}, user="mgmt", expect=403)
    put_settings(w, {"values": {"pairing.devices_per_phone": 3}}, user="bmgr", expect=403)  # installation value: installation scope
    put_settings(w, {"buildings": {w["ids"]["building_b"]: {"committee.phones": False}}}, user="bmgr", expect=404)  # another building
    put_settings(w, {"buildings": {w["ids"]["building"]: {"pairing.approval": True}}}, user="bmgr", expect=422)  # not per building
    doc = put_settings(w, {"buildings": {w["ids"]["building"]: {"committee.phones": False}}}, user="bmgr")
    assert doc["buildings"] == {w["ids"]["building"]: {"committee.phones": False}}
    assert [b["id"] for b in doc["places"]] == [w["ids"]["building"]] and doc["can"] == {"mgmt": False, "sys": False, "mgmt_buildings": [w["ids"]["building"]]}
    assert {b["id"] for b in settings_doc(w)["places"]} == {w["ids"]["building"], w["ids"]["building_b"]}, "the system administrator: every building"
    rev = doc["revision"]
    put_settings(w, {"revision": rev - 1, "values": {"pairing.devices_per_phone": 3}}, expect=409)
    doc = put_settings(w, {"revision": rev, "values": {"pairing.devices_per_phone": 3}}, user="mgmt")
    assert doc["values"]["pairing.devices_per_phone"] == 3 and doc["revision"] == rev + 1
    doc = put_settings(w, {"buildings": {w["ids"]["building"]: {"committee.phones": None}}}, user="bmgr")
    assert doc["buildings"] == {}
    changes = [r["details"]["changes"] for r in audit_rows(w, "tenants.settings") if r["decision"] == "allowed"]
    assert {"from": 2, "to": 3} in [c.get("pairing.devices_per_phone") for c in changes]
    assert {"from": True, "to": False} in [c.get(f"buildings.{w['ids']['building']}.committee.phones") for c in changes]


def test_effective_values_follow_the_building_override(w):
    from smplwise.services.tenants import settings_doc as sd

    put_settings(w, {"values": {"pairing.devices_per_phone": 5}, "buildings": {w["ids"]["building_b"]: {"pairing.devices_per_phone": 1, "site.kind": "mixed"}}})
    with w["db"].connection(mode="read") as conn:
        assert sd.effective(conn, "pairing.devices_per_phone") == 5
        assert sd.effective(conn, "pairing.devices_per_phone", w["ids"]["building"]) == 5
        assert sd.effective(conn, "pairing.devices_per_phone", w["ids"]["building_b"]) == 1
        assert sd.effective(conn, "site.kind", w["ids"]["building_b"]) == "mixed"
        assert sd.effective(conn, "pairing.approval", w["ids"]["building_b"]) is False


def test_the_committee_visibility_matrix(w):
    from smplwise.rbac import Principal
    from smplwise.services.tenants import access

    turn_on(w)
    bid = w["ids"]["building"]
    for user, role in (("mara", "tenants_manager"), ("kobi", "tenants_committee"), ("tali", "tenants_treasurer")):
        bind(w["c"], w["settings"], user, role, "building", bid)
    matrix = {}
    for phones in (True, False):
        for payments in ("chair_treasurer", "committee", "nobody"):
            put_settings(w, {"buildings": {bid: {"committee.phones": phones, "committee.payments": payments}}})
            with w["db"].connection(mode="read") as conn:
                for user in ("mara", "kobi", "tali"):
                    v = access.Viewer(conn, Principal(f"dev-{user}", user, user, "dev"))
                    matrix[(phones, payments, user)] = (v.sees_phones(bid), v.sees_payments(bid))
                    assert v.sees_phones(w["ids"]["building_b"]) is False and v.sees_payments(w["ids"]["building_b"]) is False
    for phones in (True, False):
        for payments in ("chair_treasurer", "committee", "nobody"):
            assert matrix[(phones, payments, "mara")] == (True, True), "management: by permission"
            assert matrix[(phones, payments, "kobi")] == (phones, payments == "committee")
            assert matrix[(phones, payments, "tali")] == (phones, payments != "nobody")


# ---------------------------------------------------------------- notice-board-only mode, registries, separation

def test_board_only_mode_keeps_the_notice_board_and_shows_empty_buildings(w, settings):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    turn_on(w)
    turn_on(w, key="notices.enabled")
    with w["db"].connection() as conn:
        for uid in (w["u_a2"], w["u_a3"], w["u_b1"]):
            store.remove_unit(conn, uid, revision=1, actor=SYSTEM)
    bind(w["c"], w["settings"], "nora", "notices_manage", "installation", "*")
    me = w["c"].get(f"{API}/me", headers=h("nora")).json()
    assert me["modules"]["tenants"] is True and me["modules"]["notices"] is True
    assert w["c"].get(f"{API}/tenants/summary", headers=h("nora")).json()["buildings"] == []
    assert w["c"].get(f"{API}/notices/module", headers=h("nora")).status_code == 200
    r = w["c"].post(f"{API}/notices", json={"title": "מעלית בתחזוקה", "audience": {"everyone": True}, "publish": True}, headers=h("nora"))
    assert r.status_code == 200, r.text
    summary = w["c"].get(f"{API}/tenants/summary").json()
    assert {b["id"]: b["units"] for b in summary["buildings"]} == {w["ids"]["building"]: 0, w["ids"]["building_b"]: 0}
    assert w["c"].get(f"{API}/tenants/buildings/{w['ids']['building']}/structure").json()["floors"][0]["units"] == []


def test_the_registries_exist_and_are_empty(w):
    from smplwise.services.tenants import registry

    assert registry.FILE_PART_IDS == ("details", "inquiries", "access", "payments", "messages", "activity")
    # RELEASE-2690-TRAIN: exactly the parts and the gate routers of the rows merged on this train, in the registry's order (row FILE
    # adds details, access and activity; row PRIVACY adds no part - its copy is made without a file section - and adds its gate router)
    assert [p.id for p in registry.file_parts()] == ["details", "inquiries", "access", "payments", "messages", "activity"]
    # TENANTS-COMMITTEE-MODE-2740 and TENANTS-COMMITTEE-SCHEDULES-2740: both committee gate modules are present
    assert [r.gate_module for r in registry.gate_routers()] == ["gate_messages", "gate_inquiries", "gate_payments", "gate_download", "gate_privacy",
                                                                "gate_bills", "gate_documents", "gate_committee", "gate_committee_items"]
    # TENANTS-COMMITTEE-SCREEN-2740: the committee's two gate modules are named for rows MODE and SCHEDULES (absent until they merge)
    assert set(registry.GATE_ROUTER_MODULES) == {"gate_messages", "gate_inquiries", "gate_payments", "gate_download", "gate_privacy", "gate_committee",
                                               "gate_committee_items", "gate_bills",  # RESIDENT-BILLS-2790
                                               "gate_documents"}  # TENANT-DOCUMENTS-2820
    with w["db"].connection(mode="read") as conn:
        assert registry.device_counts(conn, ["x"]) == {"x": 0}


def test_the_tenants_package_never_reaches_the_identity_services():
    forbidden = re.compile(r"\b(ha_users|ha_users_store|ha_user_admin|ha_user_auth|local_identity|local_identity_store|local_passwords|rbac_admin|"
                           r"access_bindings_store|user_prefs)\b")
    for path in (PKG / "services" / "tenants").rglob("*.py"):
        imports = "\n".join(line for line in path.read_text(encoding="utf-8").splitlines() if line.lstrip().startswith(("import ", "from ")))
        assert not forbidden.search(imports), path.name


# ---------------------------------------------------------------- backup lists and the migration

def test_the_backup_lists(w):
    from smplwise.services import backup

    turn_on(w)
    card(w, w["u_a2"])
    for t in ("tenant_units", "tenant_cards", "tenant_activity"):
        assert t in backup.PROJECT_TABLES and t in backup.KEEP_WHEN_ABSENT, t
    assert backup.PROJECT_TABLES.index("floors") < backup.PROJECT_TABLES.index("tenant_units") < backup.PROJECT_TABLES.index("tenant_cards")
    for t in ("tenant_building_links", "tenant_pair_attempts", "tenant_devices", "tenant_device_tokens", "tenant_gate_requests", "tenant_app_seen"):
        assert t in backup.NEVER_EXPORTED_TABLES, t
    put_settings(w, {"switches": {"gate_enabled": True, "gate_prefix": "dayarim"}, "values": {"pairing.devices_per_phone": 3}})
    with w["db"].connection(mode="read") as conn:
        snap = backup.snapshot(conn)
    keys = {r["key"] for r in snap["settings"]}
    assert "tenants.settings" in keys and "tenants.enabled" in keys
    assert not [k for k in keys if k.startswith("tenants.gate.")]
    assert len(snap["tenant_cards"]) == 1 and len(snap["tenant_units"]) == 3 and snap["tenant_activity"]


def test_migration_0243_runs_on_a_0239_database_and_touches_nothing_else(settings, tmp_path, monkeypatch):
    real = dbmod.MIGRATIONS_DIR
    older = tmp_path / "older"
    older.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) <= 239:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 239
    with database.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('notices.enabled', 'true')")
        before = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type IN ('table', 'index', 'trigger')")}
        assert "tenant_cards" not in before
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    applied = database.migrate()
    assert 243 in applied and applied == sorted(applied)  # RELEASE-2690-TRAIN: 0250 on the row branch
    with database.connection() as conn:
        after = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type IN ('table', 'index', 'trigger')")}
        assert {"tenant_units", "tenant_cards", "tenant_activity", "tenant_activity_no_update", "uq_tenant_cards_unit_phone"} <= after
        assert conn.execute("SELECT value FROM settings WHERE key = 'notices.enabled'").fetchone()[0] == "true"
        cols = {r[1] for r in conn.execute("PRAGMA table_info(tenant_cards)")}
        assert not [c for c in cols if "code" in c], "no door code column in phase 1A"
    sql = (real / "0243_tenants_core.sql").read_text(encoding="utf-8")
    assert all(s.strip().upper().startswith(("CREATE TABLE IF NOT EXISTS", "CREATE INDEX IF NOT EXISTS", "CREATE UNIQUE INDEX IF NOT EXISTS",
                                             "CREATE TRIGGER IF NOT EXISTS", "BEGIN", "SELECT RAISE", "END"))
               for s in re.split(r";\s*\n", re.sub(r"--[^\n]*", "", sql)) if s.strip()), "additive and idempotent only"


# ---------------------------------------------------------------- review fixes (docs/changes/TENANTS-CORE-2690.md "Review fixes")

def test_shown_mode_card_writes_answer_at_once_and_never_carry_the_number(w):
    """H1: with numbers shown, a write route never opens a side write (it holds the single write gate): create, edit and move answer at
    once and without the number; the next read of the card shows it and logs that reveal."""
    import time

    turn_on(w)
    put_settings(w, {"values": {"privacy.phones_masked": "shown"}})
    c = TestClient(w["c"].app, raise_server_exceptions=False)
    took: dict[str, float] = {}
    t = time.monotonic()
    r = c.post(f"{API}/tenants/cards", json={"unit_id": w["u_a2"], "name": "דנה", "role": "tenant", "phone": PHONE})
    took["create"] = time.monotonic() - t
    assert r.status_code == 201, (r.status_code, r.text[:200], took)
    a = r.json()["card"]
    assert a.get("phone_shown") is None and DIGITS not in r.text
    t = time.monotonic()
    r = c.patch(f"{API}/tenants/cards/{a['id']}", json={"revision": a["revision"], "name": "דנה ב"})
    took["edit"] = time.monotonic() - t
    assert r.status_code == 200 and r.json()["card"].get("phone_shown") is None, (r.status_code, r.text[:200], took)
    t = time.monotonic()
    r = c.post(f"{API}/tenants/cards/{a['id']}/move", json={"revision": r.json()["card"]["revision"], "unit_id": w["u_a3"]})
    took["move"] = time.monotonic() - t
    assert r.status_code == 200 and r.json()["card"].get("phone_shown") is None, (r.status_code, r.text[:200], took)
    assert all(s < 3.0 for s in took.values()), took
    assert activity(w, "reveal.phone") == []
    with w["db"].connection(mode="read") as conn:
        assert tuple(conn.execute("SELECT name, unit_id FROM tenant_cards WHERE id = ?", (a["id"],)).fetchone()) == ("דנה ב", w["u_a3"])
    r = c.get(f"{API}/tenants/cards/{a['id']}")
    assert r.status_code == 200 and r.json()["card"]["phone_shown"] == "050-123-4567"
    assert len(activity(w, "reveal.phone")) == 1 and len(audit_rows(w, "tenants.reveal.phone")) == 1


def _router_calls() -> dict[str, set[str]]:
    """{function name: the plain names it calls, and `write_aside` when it calls that method} over every routers/tenants*.py - a call
    graph of the routers' own helpers by name (a service call such as `store.get_card` is not followed)."""
    import ast

    calls: dict[str, set[str]] = {}
    for path in (PKG / "routers").glob("tenants*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                names = calls.setdefault(node.name, set())
                for sub in ast.walk(node):
                    if isinstance(sub, ast.Call):
                        f = sub.func
                        if isinstance(f, ast.Name):
                            names.add(f.id)
                        elif isinstance(f, ast.Attribute) and f.attr == "write_aside":
                            names.add(f.attr)
    return calls


def test_no_write_route_of_the_module_reaches_a_side_write(w):
    """H1 guard: a handler that holds the request's write connection (`get_conn`) never reaches `write_aside` (the gate is not
    re-entrant: the side write would wait for the request that waits for it)."""
    import inspect

    from fastapi.routing import APIRoute, iter_route_contexts

    from smplwise.auth import get_conn

    calls = _router_calls()

    def reach(name: str, seen: set[str]) -> set[str]:
        for n in calls.get(name, ()):
            if n not in seen:
                seen.add(n)
                reach(n, seen)
        return seen

    checked, offenders = 0, []
    for ctx in iter_route_contexts(w["c"].app.router.routes):  # FastAPI keeps an included router as one lazy entry
        route = ctx.original_route
        if not isinstance(route, APIRoute) or not route.endpoint.__module__.startswith("smplwise.routers.tenants"):
            continue
        if not any(getattr(p.default, "dependency", None) is get_conn for p in inspect.signature(route.endpoint).parameters.values()):
            continue
        checked += 1
        if "write_aside" in reach(route.endpoint.__name__, set()):
            offenders.append(f"{sorted(route.methods)} {route.path}")
    assert checked >= 5 and offenders == [], offenders


def test_the_administrator_and_a_manager_on_the_committee_are_never_bound_by_the_committee_settings(w):
    """M3: the committee settings bind a committee holder who does not manage the building; the system administrator (who holds every
    tenants permission) and a manager who is also bound as committee keep numbers, payments, the full file and sending under every
    setting. The committee and the treasurer roles keep their rows of the matrix."""
    from smplwise.rbac import Principal
    from smplwise.services.tenants import access

    turn_on(w)
    bid = w["ids"]["building"]
    a = card(w, w["u_a2"])["card"]
    bind(w["c"], w["settings"], "mara", "tenants_manager", "building", bid)
    bind(w["c"], w["settings"], "mara", "tenants_committee", "building", bid)
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", bid)
    bind(w["c"], w["settings"], "tali", "tenants_treasurer", "building", bid)
    for phones, payments, file, messages in ((False, "nobody", "basic", False), (True, "committee", "full", True), (False, "chair_treasurer", "with_payments", True)):
        put_settings(w, {"buildings": {bid: {"committee.phones": phones, "committee.payments": payments, "committee.file": file, "committee.messages": messages}}})
        with w["db"].connection(mode="read") as conn:
            for user in ("joni", "mara"):
                v = access.Viewer(conn, Principal(f"dev-{user}", user, user, "dev"))
                got = (v.sees_phones(bid), v.sees_payments(bid), v.sees_full_file(bid), v.may_send_messages(bid), v.committee_file(bid))
                assert got == (True, True, True, True, None), (user, phones, payments, file, messages, got)
            kobi = access.Viewer(conn, Principal("dev-kobi", "kobi", "kobi", "dev"))
            tali = access.Viewer(conn, Principal("dev-tali", "tali", "tali", "dev"))
            assert (kobi.sees_phones(bid), kobi.sees_payments(bid), kobi.may_send_messages(bid), kobi.committee_file(bid)) == (phones, payments == "committee", messages, file)
            assert (tali.sees_phones(bid), tali.sees_payments(bid)) == (phones, payments != "nobody")
        for user in (None, "mara"):
            assert w["c"].post(f"{API}/tenants/cards/{a['id']}/phone/reveal", headers=h(user)).status_code == 200, (user, phones)
            masked = w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards", headers=h(user)).json()["cards"][0]["phone_masked"]
            assert masked is not None, (user, phones)


def test_a_restore_rekeys_the_numbers_under_this_installations_key(w):
    """M4: the keyed number hash is made with this installation's messaging key, which never travels; a restore recomputes it, so the
    once-per-apartment rule and the lookup by number hold on a box with another key."""
    from smplwise.services import messaging_runtime as mr

    turn_on(w)
    a = card(w, w["u_a2"])["card"]
    e = w["c"].post(f"{API}/backups", json={"note": "rekey"}).json()
    data_dir = w["settings"].data_dir
    old = mr.key_path(data_dir).read_bytes()
    mr.key_path(data_dir).unlink()
    new = mr.messaging_key(data_dir)
    assert new and new != old
    r = w["c"].post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    with w["db"].connection(mode="read") as conn:
        stored = conn.execute("SELECT phone_key FROM tenant_cards WHERE id = ?", (a["id"],)).fetchone()[0]
    assert stored == mr.recipient_key(new, DIGITS)
    assert card(w, w["u_a2"], name="שני", expect=409)["code"] == "tenants_phone_taken"


def test_the_activity_log_refuses_delete_and_replace_outside_the_retention_pass(w):
    """L1: at the database level DELETE is refused and INSERT OR REPLACE never replaces a row; the retention pass's window lets its
    DELETE through and closes again."""
    from smplwise.services.tenants import activity as act

    turn_on(w)
    card(w, w["u_a2"])
    with w["db"].connection() as conn:
        first_id, first_action = conn.execute("SELECT id, action FROM tenant_activity ORDER BY id LIMIT 1").fetchone()
        n = conn.execute("SELECT COUNT(*) FROM tenant_activity").fetchone()[0]
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute("DELETE FROM tenant_activity WHERE id = ?", (first_id,))
        conn.execute("INSERT OR REPLACE INTO tenant_activity(id, at, actor_kind, action) VALUES (?, '2026-01-01', 'system', 'card.removed')", (first_id,))
        assert conn.execute("SELECT action FROM tenant_activity WHERE id = ?", (first_id,)).fetchone()[0] == first_action
        assert conn.execute("SELECT COUNT(*) FROM tenant_activity").fetchone()[0] == n
        with act.retention_pass(conn):
            conn.execute("DELETE FROM tenant_activity WHERE id = ?", (first_id,))
        assert conn.execute("SELECT COUNT(*) FROM tenant_activity").fetchone()[0] == n - 1
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute("DELETE FROM tenant_activity")


def test_a_replace_restore_keeps_the_activity_rows_that_were_there(w):
    """L1: a replace restore merges the activity log (never empties it); the cards are the archive's."""
    turn_on(w)
    card(w, w["u_a2"])
    e = w["c"].post(f"{API}/backups", json={"note": "activity"}).json()
    card(w, w["u_a3"], name="יוסי", phone="052-7654321")
    before = {r["id"] for r in activity(w)}
    r = w["c"].post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert before <= {r["id"] for r in activity(w)}
    with w["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM tenant_cards").fetchone()[0] == 1


def test_a_committee_member_gets_only_the_fields_of_the_change_request(w):
    """L2 (owner decision: the committee sees what CR 7.1 lists for tenants.view - name, apartment, role, app state - and the number
    per its setting): consent, dates, language and the card's bookkeeping are the management's."""
    turn_on(w)
    bid = w["ids"]["building"]
    a = card(w, w["u_a2"], wa_consent="no", lives_from="2026-01-01", lives_until="2027-06-30", lang="en", marketing_consent="yes")["card"]
    hidden = ("wa_consent", "lives_from", "lives_until", "lang")
    detail_hidden = (*hidden, "phone_confirmed", "wa_consent_via", "marketing_consent", "link_sent_count", "created_at", "updated_at")
    for user, role in (("kobi", "tenants_committee"), ("tali", "tenants_treasurer")):
        bind(w["c"], w["settings"], user, role, "building", bid)
        row = w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards", headers=h(user)).json()["cards"][0]
        assert [k for k in hidden if row[k] is not None] == [], (user, row)
        assert row["name"] and row["role"] == "tenant" and row["app"]["state"] == "none" and row["phone_masked"], row
        det = w["c"].get(f"{API}/tenants/cards/{a['id']}", headers=h(user)).json()["card"]
        assert [k for k in detail_hidden if det[k] is not None] == [] and det.get("note") is None, (user, det)
    bind(w["c"], w["settings"], "mara", "tenants_manager", "building", bid)
    row = w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards", headers=h("mara")).json()["cards"][0]
    assert (row["wa_consent"], row["lives_from"], row["lives_until"], row["lang"]) == ("no", "2026-01-01", "2027-06-30", "en")
    det = w["c"].get(f"{API}/tenants/cards/{a['id']}", headers=h("mara")).json()["card"]
    assert det["marketing_consent"] == "yes" and det["wa_consent_via"] == "management" and det["created_at"]


def test_show_asks_the_step_up_hook_before_its_log_rows(w, monkeypatch):
    """L3: the reveal calls the step-up hook (CR 7.3); with step-up applying and no fresh proof it is refused and writes no reveal row."""
    from smplwise.services import step_up

    turn_on(w)
    a = card(w, w["u_a2"])["card"]
    monkeypatch.setattr(step_up, "not_applicable", lambda *args, **kwargs: None)
    monkeypatch.setattr(step_up, "session_key", lambda request, principal: "tenants-test-session")
    r = w["c"].post(f"{API}/tenants/cards/{a['id']}/phone/reveal")
    assert r.status_code == 403 and r.json()["code"] == "step_up_required" and DIGITS not in r.text, r.text
    assert activity(w, "reveal.phone") == []
    monkeypatch.setattr(step_up, "not_applicable", lambda *args, **kwargs: "off")
    assert w["c"].post(f"{API}/tenants/cards/{a['id']}/phone/reveal").status_code == 200
    assert len(activity(w, "reveal.phone")) == 1


def test_module_off_a_malformed_body_still_answers_the_uniform_404(w):
    """L4: the module gate runs before the body is read - a body that is not JSON answers the same 404 as any other while the module
    is off (an unknown caller still gets 401 first)."""
    import dataclasses

    bad = {"content": b"{not json", "headers": {"content-type": "application/json"}}
    targets = (("post", "/tenants/cards"), ("patch", "/tenants/cards/c1"), ("post", "/tenants/cards/c1/move"))
    for method, path in targets:
        r = getattr(w["c"], method)(f"{API}{path}", **bad)
        assert r.status_code == 404 and r.json()["code"] == "not_found", (method, path, r.status_code, r.text[:120])
    stranger = TestClient(create_app(dataclasses.replace(w["settings"], dev_user=None)), raise_server_exceptions=False)
    for method, path in targets:
        assert getattr(stranger, method)(f"{API}{path}", **bad).status_code == 401, (method, path)


def test_single_line_fields_never_keep_a_line_break(w):
    """L6: a line break is kept in the note only; a name, a unit label and an entrance store it as a space."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    turn_on(w)
    a = card(w, w["u_a2"], name="דנה\nדחוף: לשלם לחשבון", note="שורה א\nשורה ב")["card"]
    with w["db"].connection() as conn:
        name, note = conn.execute("SELECT name, note FROM tenant_cards WHERE id = ?", (a["id"],)).fetchone()
        u = store.create_unit(conn, floor_id=w["ids"]["floor2"], label="7\r\nב", entrance="צפון דרום", actor=SYSTEM)
    assert name == "דנה דחוף: לשלם לחשבון" and note == "שורה א\nשורה ב"
    assert u["label"] == "7 ב" and u["entrance"] == "צפון דרום"


def test_the_number_search_hooks_for_the_residents_list(w):
    """M1 (core part): the residents list's whole-number search is a sensitive, audited activity row, and its per-user rate is a
    system setting (default 10 a minute)."""
    from smplwise.services.tenants import activity as act

    assert "search.phone" in act.ACTIONS and "search.phone" in act.SENSITIVE_ACTIONS and "search.phone" in act.AUDITED_ACTIONS
    doc = settings_doc(w)
    spec = {s["key"]: s for s in doc["schema"]}["privacy.phone_search_per_minute"]
    assert doc["values"]["privacy.phone_search_per_minute"] == 10 and spec["who"] == "sys" and not spec["per_building"]
    assert (spec["min"], spec["max"]) == (1, 60)


def test_the_gate_prefix_refuses_a_reserved_name_and_the_tickets_prefix(w):
    """Asked by the gate's review (its L4): the residents' page prefix is refused when it is saved if it is a name the tickets listener
    or another route of the same address keeps, or if it is the tickets prefix - the gate would answer nothing there. The refusal names
    the reason, in Hebrew and in English; the stored value stays."""
    from smplwise.services.tenants import text

    def put(name: str, lang: str = "he"):
        assert w["c"].put(f"{API}/me/prefs", json={"ui.lang": lang}).status_code == 200  # the answer's language is the user's
        body = {"revision": settings_doc(w)["revision"], "switches": {"gate_prefix": name}}
        return w["c"].put(f"{API}/tenants/settings", json=body)

    put_settings(w, {"switches": {"gate_prefix": "dayarim"}})
    for name, code in (("admin", "reserved"), ("healthz", "reserved"), ("hassio", "reserved"), ("well-known", "reserved"),
                       ("support", "tickets")):
        r = put(name)
        assert r.status_code == 422, (name, r.text)
        assert r.json()["details"]["problems"] == [{"field": "switch.gate_prefix", "code": code}], (name, r.json())
        assert r.json()["user_message"] == text.TEXTS[f"gate_prefix_{code}"][0], (name, r.json())
        en = put(name, "en")
        assert en.status_code == 422 and en.json()["user_message"] == text.TEXTS[f"gate_prefix_{code}"][1], (name, en.json())
    assert put("ab_c").json()["details"]["problems"] == [{"field": "switch.gate_prefix", "code": "invalid"}]
    assert settings_doc(w)["switches"]["gate_prefix"] == "dayarim"
    with w["db"].connection() as conn:  # the tickets prefix moves: the old default is free, the new one is taken
        conn.execute("INSERT INTO settings(key, value) VALUES ('tickets.settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     (json.dumps({"public": {"path_prefix": "lobby"}}),))
    assert put("lobby").json()["details"]["problems"] == [{"field": "switch.gate_prefix", "code": "tickets"}]
    assert put_settings(w, {"switches": {"gate_prefix": "support"}})["switches"]["gate_prefix"] == "support"


def test_a_change_under_the_configure_permission_asks_the_step_up_when_it_is_on(w, monkeypatch):
    """`tenants.configure` is one of the step-up's settings permissions: while the administrator has step-up on, a write that needs it
    (here a management setting; a building link's replacement in row LINK is the same permission) asks a fresh proof and changes
    nothing; with step-up off (the default) it asks nothing."""
    from smplwise.services import step_up

    assert "tenants.configure" in step_up.GATED_PERMISSIONS
    before = settings_doc(w)
    monkeypatch.setattr(step_up, "not_applicable", lambda *args, **kwargs: None)
    monkeypatch.setattr(step_up, "session_key", lambda request, principal: "tenants-test-session")
    r = w["c"].put(f"{API}/tenants/settings", json={"revision": before["revision"], "values": {"pairing.approval": True}})
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert r.json()["details"]["action"] == "tenants.configure", r.json()
    assert settings_doc(w)["values"]["pairing.approval"] is False and settings_doc(w)["revision"] == before["revision"]
    monkeypatch.setattr(step_up, "not_applicable", lambda *args, **kwargs: "off")
    assert put_settings(w, {"values": {"pairing.approval": True}})["values"]["pairing.approval"] is True


def test_every_setting_has_its_screen_text_in_hebrew_and_english():
    """The settings page shows a key by its text `k.<key>` and a choice by `c.<key>.<value>` (the raw key otherwise). Every key of the
    schema has both packs' texts - also the three keys row WA adds at the merge (pairing codes an hour and a day on the whole system,
    the ceiling of all residents' WhatsApp), so the page never shows a raw key when they arrive."""
    from smplwise.services.tenants import settings_doc as sd

    root = Path(__file__).resolve().parents[3] / "frontend/src/i18n"
    packs = {lang: set(re.findall(r"^\s*'([^']+)':", (root / rel).read_text(encoding="utf-8"), re.M))
             for lang, rel in (("he", "tenants-screens.ts"), ("en", "lang/en/i18n/tenants-screens.ts"))}
    keys = set(sd.SCHEMA) | {"pairing.code_allowance_hour", "pairing.code_allowance_day", "messages.whatsapp_ceiling_pct"}
    wanted = {f"k.{k}" for k in keys} | {f"c.{k}.{c}" for k, s in sd.SCHEMA.items() if s.kind == "choice" for c in s.choices}
    for lang, have in packs.items():
        assert sorted(wanted - have) == [], lang


FORMULA_LIKE = ("=1+1", "+972501234567", "-2+3", "@SUM(A1:A2)", "\t=1", "\r=1", " =HYPERLINK(\"x\")", "​=1", "﻿+1", "＝1", "＠x")


def test_an_export_cell_that_starts_like_a_formula_is_text():
    """Every cell of a file the module writes (the building file, a privacy export) passes `export_cells.cell`: a value that starts like
    a spreadsheet formula (= + - @, a tab or a carriage return - also after leading spaces or invisible marks, and the full-width forms)
    gets a leading apostrophe, so a spreadsheet shows it as text and never runs it. Numbers stay numbers, nothing else changes."""
    from smplwise.services.tenants import export_cells

    for value in FORMULA_LIKE:
        assert export_cells.cell(value) == "'" + value, repr(value)
    assert export_cells.cell("דנה כהן") == "דנה כהן" and export_cells.cell("050-1234567") == "050-1234567"
    assert export_cells.cell(None) == "" and export_cells.cell(-5) == -5 and export_cells.cell(2.5) == 2.5 and export_cells.cell(True) == "true"
    assert export_cells.row(["=1", "דירה 5", 3, None]) == ["'=1", "דירה 5", 3, ""]


EXPORT_WRITERS = re.compile(r"^\s*import csv\b|^\s*from csv import|csv\.(?:writer|DictWriter)\(|\bopenpyxl\b|\bxlsxwriter\b|text/csv", re.M)
# RELEASE-2690-TRAIN: the modules of the package that only READ a CSV (the import of row STRUCT: `csv.reader`) and write no file. Each
# stays checked: it must still use the csv module and must hold no writer, no spreadsheet library and no CSV answer - the day it writes,
# the test below names it again.
EXPORT_READERS = {"services/tenants/importer.py"}
EXPORT_WRITE_CALLS = re.compile(r"csv\.(?:writer|DictWriter)\(|^\s*from csv import[^\n]*\b(?:writer|DictWriter)\b|\bopenpyxl\b|\bxlsxwriter\b|text/csv",
                                re.M)


def test_every_tenants_file_that_writes_an_export_goes_through_the_cell_guard():
    """A Tenant Relations module (services/tenants/, routers/tenants*.py) that writes a CSV or a spreadsheet imports `export_cells`:
    a later row's export (the building file, the privacy export) cannot write a raw value by accident."""
    pkg = Path(__file__).resolve().parents[1] / "smplwise"
    files = [*sorted((pkg / "services/tenants").rglob("*.py")), *sorted((pkg / "routers").glob("tenants*.py"))]
    assert files
    unguarded = [f.relative_to(pkg).as_posix() for f in files
                 if f.name != "export_cells.py" and f.relative_to(pkg).as_posix() not in EXPORT_READERS
                 and EXPORT_WRITERS.search(t := f.read_text(encoding="utf-8")) and "export_cells" not in t]
    assert unguarded == []
    for name in sorted(EXPORT_READERS):
        text = (pkg / name).read_text(encoding="utf-8")
        assert EXPORT_WRITERS.search(text), f"{name} no longer reads a CSV: drop it from EXPORT_READERS"
        assert not EXPORT_WRITE_CALLS.search(text), f"{name} writes a CSV or a spreadsheet: it goes through export_cells"
