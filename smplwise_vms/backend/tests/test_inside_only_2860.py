"""ARX-SYSTEM-ADMIN-2860: smplwise/inside_only.py, the one list of what is done from inside the building only. Every action of it is tried
here from outside: an open one by an Arx system administrator (yes), by an administrator of the home system and by another Arx manager (no,
as before); a closed one by all of them (no). An action that is added to the list without a try here fails `test_every_action_is_tried`."""
from __future__ import annotations

import re

import pytest
from test_arx_system_admin_2860 import ARX, USERS, _role, arx_admin
from test_local_identity import Lx, _remote_admin

from smplwise import inside_only, remote_channel
from smplwise.services import ha_user_auth as hua
from smplwise.services import local_identity as li

API = "/api/v1"


@pytest.fixture()
def lx(settings, tmp_path, monkeypatch):
    a = Lx(settings, tmp_path, monkeypatch)
    a.enable()
    yield a
    hua.reset_for_tests()


def edge(r) -> bool:
    """The remote channel's own answer, before anybody is identified."""
    return r.status_code == 404 and r.json() == {"code": "not_found", "user_message": "Not found", "retryable": False, "correlation_id": "", "details": {}}


def manager(w: Lx, name: str = "sitey"):
    """An Arx user with a managing role that is not system administrator, signed in with the second factor."""
    from test_arx_system_admin_2860 import _enrol

    _created, c = w.ready(name, "site_admin")
    _enrol(c)
    return c


# ---------------------------------------------------------------- the list itself

ROUTES = {k for k, a in inside_only.ACTIONS.items() if a.prefixes}
TRIED = {"recorder_push_key", "home_system_area", "service_identity_extended", "backup_key", "door_test", "factor_reset_from_anywhere", "system_admin_target", "tickets_address", "arx_sign_in_settings",
         "arx_users_purge", "backup_targets", "app_sign_in", "partner_api", "calendar_document_switch", "admin_target"}


def test_the_closed_ones_are_exactly_these():
    """The owner's decision of 2026-12-29: the system's own keys, the stored passwords and the service user. Changing this list is his call."""
    assert {k for k, a in inside_only.ACTIONS.items() if not a.open} == {
        "home_bridge", "stored_secrets", "service_identity", "service_identity_extended", "bridge_key", "wiskey_pairing", "backup_key", "calendar_document",
        "door_test", "factor_reset_from_anywhere", "system_admin_target", "recorder_push_key",
        "home_system_area"}


def test_every_action_is_tried():
    assert ROUTES | TRIED == set(inside_only.ACTIONS) and not ROUTES & TRIED
    assert set(remote_channel.BLOCKED_ON_REMOTE) == set(inside_only.PREFIXES)


def test_every_key_that_the_code_asks_about_is_in_the_list():
    from pathlib import Path

    import smplwise

    asked = set()
    for p in Path(smplwise.__file__).parent.rglob("*.py"):
        text = p.read_text(encoding="utf-8")
        asked |= set(re.findall(r'inside_only\.refuses\([^"\n]*"(\w+)"\)', text))
    assert asked and asked <= set(inside_only.ACTIONS)


# ---------------------------------------------------------------- whole routes

def test_the_routes_that_are_refused_at_the_edge(lx):
    _uid, admin, _ = arx_admin(lx)
    other = manager(lx)
    home = _remote_admin(lx)
    for prefix, action in inside_only.PREFIXES.items():
        for path in (prefix, prefix + "/anything"):
            assert edge(admin.get(f"/arx{path}")) is not action.open, (path, action.key)
            assert edge(other.get(f"/arx{path}")) and edge(home.get(f"/arx{path}")) and edge(lx.remote().get(f"/arx{path}")), path


def test_the_open_routes_answer_and_show_no_password(lx):
    _uid, admin, _ = arx_admin(lx)
    for path in ("/nvr/connection", "/nvr/vendors", "/recorders", "/system/video-services", "/multimedia/admin/ma-connection", "/multimedia/cast/config"):
        r = admin.get(ARX + path)
        assert r.status_code == 200, (path, r.text)
        assert not re.search(r'"(password|token|secret)": *"[^"]', r.text), path


def test_an_open_route_keeps_the_rule_against_other_sites(lx):
    _uid, admin, _ = arx_admin(lx)
    r = admin.post(f"{ARX}/tickets/key/rotate", json={}, headers={"Origin": "https://elsewhere.example"})
    assert r.status_code == 403 and r.json()["code"] == "csrf_refused"


def test_an_open_route_is_shut_without_the_second_factor_and_after_the_role(lx):
    uid, admin, _ = arx_admin(lx)
    assert admin.get(f"{ARX}/nvr/vendors").status_code == 200
    with lx.db.connection() as conn:
        conn.execute("UPDATE auth_local_sessions SET factor_at = NULL WHERE user_id = ?", (uid,))
    li.CACHE.clear()
    assert edge(admin.get(f"{ARX}/nvr/vendors"))
    _uid, second, _ = arx_admin(lx, "rina")
    assert second.get(f"{ARX}/nvr/vendors").status_code == 200
    assert _role(lx, _uid, role="viewer").status_code == 200
    assert edge(second.get(f"{ARX}/nvr/vendors"))


# ---------------------------------------------------------------- the settings

OPEN_SETTINGS = [("security.local_public_url", {"security.local_public_url": "https://arx.example.org"}),
                 ("security.local_passkey_first", {"security.local_passkey_first": "on"}),
                 ("security.local_passkey_android", {"security.local_passkey_android": "com.smplwise.arx.app:" + ":".join(["AB"] * 32)}),
                 ("privacy.local_purge_days", {"privacy.local_purge_days": 45})]


def test_the_sign_in_settings_and_the_purge(lx):
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    for key, body in OPEN_SETTINGS:
        r = home.patch(f"{ARX}/settings", json=body)
        assert r.status_code == 403 and r.json()["code"] == "local_only", (key, r.text)
        r = admin.patch(f"{ARX}/settings", json=body)
        assert r.status_code == 200, (key, r.text)


def test_the_two_settings_that_stay_inside(lx):
    _uid, admin, _ = arx_admin(lx)
    assert lx.admin.patch(f"{API}/settings", json={"security.factor_reset_channel": "local"}).status_code == 200
    for body in ({"security.factor_reset_channel": "any"}, {"security.local_identity_extended": "on"}):
        r = admin.patch(f"{ARX}/settings", json=body)
        assert r.status_code == 403 and r.json()["code"] == "local_only", r.text


# ---------------------------------------------------------------- the routes that refuse by themselves

def test_the_backup_targets_and_the_backup_key(lx):
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    target = {"name": "Office", "kind": "nowhere", "config": {}}
    r = home.post(f"{ARX}/backups/offbox/targets/none/test")
    assert r.status_code == 403 and r.json()["code"] == "offbox_local_only"
    assert admin.post(f"{ARX}/backups/offbox/targets/none/test").status_code == 404  # past the rule: there is no such target
    assert admin.post(f"{ARX}/backups/offbox/targets", json=target).json()["code"] != "offbox_local_only"
    for r in (admin.post(f"{ARX}/backups/offbox/key/export", json={"confirm": "EXPORT"}), admin.post(f"{ARX}/backups/offbox/key/import", json={"key": "x" * 60})):
        assert r.status_code == 403 and r.json()["code"] == "offbox_local_only", r.text


def test_the_saved_sign_in_of_the_phone_app(lx):
    from smplwise.services import app_refresh as svc

    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    r = home.put(f"{ARX}/auth/app/settings", json={svc.FEATURE_KEY: "on"})
    assert r.status_code == 403 and r.json()["code"] == "local_channel_only", r.text
    r = admin.put(f"{ARX}/auth/app/settings", json={svc.FEATURE_KEY: "on"})
    assert r.status_code == 200, r.text


def test_the_interface_for_partners(lx, monkeypatch):
    from smplwise.services.partner import core

    monkeypatch.setattr(core, "GO_LIVE_PERMITTED", True)
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    assert home.get(f"{ARX}/partners/settings").json()["remote"] is True
    r = home.put(f"{ARX}/partners/settings", json={"api": True})
    assert r.status_code == 409 and r.json()["code"] == "local_only", r.text
    assert admin.get(f"{ARX}/partners/settings").json()["remote"] is False
    assert admin.put(f"{ARX}/partners/settings", json={"api": True}).status_code == 200


def test_the_address_of_the_handlers_page(lx):
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    r = lx.admin.patch(f"{API}/settings", json={"tickets.enabled": "true"})
    assert r.status_code == 200, r.text
    body = {"revision": 999, "public": {"base_url": "https://tickets.example.org"}}
    assert home.put(f"{ARX}/tickets/settings", json=body).json()["code"] == "local_only"
    assert admin.put(f"{ARX}/tickets/settings", json=body).json()["code"] == "settings_stale"  # past the rule: the revision is an old one


def test_the_switch_of_a_calendar_address(lx):
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    r = lx.admin.put(f"{API}/calendar/settings", json={"enabled": True, "feeds_enabled": True})
    assert r.status_code == 200, r.text
    assert home.put(f"{ARX}/calendar/feeds/none/remote", json={"enabled": True}).json()["code"] == "local_only"
    assert admin.put(f"{ARX}/calendar/feeds/none/remote", json={"enabled": True}).json()["code"] != "local_only"


def test_a_real_door_stays_inside(lx):
    from types import SimpleNamespace

    from smplwise.rbac import Principal
    from smplwise.routers import wiskey_validation
    from smplwise.services import door_authority

    uid, _admin, _ = arx_admin(lx)
    who = Principal(uid, "maria", "Maria", "local", "cookie", True)
    with lx.db.connection(mode="read") as conn:
        assert inside_only.is_arx_admin(conn, who)
        assert wiskey_validation._from_outside(SimpleNamespace(principal=who, conn=conn))
        assert not door_authority.identity_ok(who, False, conn)


# ---------------------------------------------------------------- the users

def test_a_manager_who_is_not_a_system_administrator(lx):
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    new = {"username": "north", "display_name": "North", "role_id": "site_admin"}
    assert home.post(f"{ARX}/identity/local-users", json=new).status_code == 404
    r = admin.post(f"{ARX}/identity/local-users", json=new)
    assert r.status_code == 201, r.text
    uid = r.json()["user"]["id"]
    role = {"role_id": "site_admin", "scope_type": "installation", "scope_id": "*"}
    for c, ok in ((home, False), (admin, True)):
        assert (c.put(f"{ARX}/identity/local-users/{uid}/role", json=role).status_code == 200) is ok
        assert (c.post(f"{ARX}/identity/local-users/{uid}/link", json={"purpose": "first_login"}).status_code in (200, 201)) is ok
        assert (c.patch(f"{ARX}/identity/local-users/{uid}", json={"active": False}).status_code == 200) is ok
    assert home.delete(f"{ARX}/identity/local-users/{uid}").status_code == 404
    assert admin.delete(f"{ARX}/identity/local-users/{uid}").status_code == 200


def test_the_first_password_of_another_manager(lx):
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    uid = lx.create("north", role_id="site_admin")["user"]["id"]
    body = {"password": "seven green boats 91", "must_change": True}
    assert home.put(f"{ARX}/identity/local-users/{uid}/password", json=body).status_code == 404
    assert admin.put(f"{ARX}/identity/local-users/{uid}/password", json=body).status_code == 200


def test_another_system_administrator_stays_inside(lx):
    """Every way, by an Arx administrator and by one of the home system. test_inside_only_targets_2860.py has the same for a person of the
    home system, and the one thing that is open: changing a password that exists."""
    _uid, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    uid, _c, _ = arx_admin(lx, "rina")
    [b] = lx.rows("SELECT id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (uid,))
    at = f"{ARX}/identity/local-users/{uid}"
    for c in (admin, home):
        for r in (c.post(f"{at}/link", json={"purpose": "reset"}), c.patch(at, json={"active": False}), c.delete(at), c.put(f"{at}/passkey-only", json={"on": False}),
                  c.patch(at, json={"passkey_first": False}), c.put(f"{at}/ha-link", json={"ha_user_id": "u-owner"}), c.delete(f"{at}/ha-link"),
                  c.put(f"{at}/role", json={"role_id": "viewer", "scope_type": "installation", "scope_id": "*"}), c.delete(f"{ARX}/access/bindings/{b['id']}")):
            assert (r.status_code, r.json()["code"]) in ((404, "not_found"), (403, "system_admin_inside_only")), r.text
        r = c.request("DELETE", f"{ARX}/auth/second-factor/users/{uid}", json={"confirm": "rina"})
        assert r.status_code == 403 and r.json()["code"] == "system_admin_inside_only", r.text
    assert lx.admin.delete(f"{USERS}/{uid}").status_code == 200
