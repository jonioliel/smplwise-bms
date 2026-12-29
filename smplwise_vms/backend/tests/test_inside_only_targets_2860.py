"""ARX-SYSTEM-ADMIN-2860: whoever has a managing role NOW, or would have one after the change, is changed from outside by the one rule of
smplwise/inside_only.py - whichever way the change is made: the role of an Arx user, the end of a binding, an edit of a custom role, a group.
An Arx system administrator may, for another manager; for a system administrator nobody may."""
from __future__ import annotations

import pytest
from test_arx_system_admin_2860 import ARX, _role, arx_admin
from test_local_identity import Lx, _remote_admin

from smplwise.services import ha_user_auth as hua

API = "/api/v1"
VIEWER = {"role_id": "viewer", "scope_type": "installation", "scope_id": "*"}


@pytest.fixture()
def lx(settings, tmp_path, monkeypatch):
    a = Lx(settings, tmp_path, monkeypatch)
    a.enable()
    yield a
    hua.reset_for_tests()


def role_now(w: Lx, uid: str) -> str | None:
    rows = w.rows("SELECT role_id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (uid,))
    return rows[0]["role_id"] if rows else None


def binding(w: Lx, uid: str) -> str:
    return w.rows("SELECT id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (uid,))[0]["id"]


def denied(w: Lx, reason: str) -> int:
    return len(w.rows("SELECT id FROM audit_log WHERE decision = 'denied' AND reason = ?", (reason,)))


def test_a_smaller_role_for_a_manager(lx):
    _me, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    uid = lx.create("north", "site_admin")["user"]["id"]
    assert home.put(f"{ARX}/identity/local-users/{uid}/role", json=VIEWER).status_code == 404
    assert role_now(lx, uid) == "site_admin" and denied(lx, "local_admin_target_remote") == 1
    assert admin.put(f"{ARX}/identity/local-users/{uid}/role", json=VIEWER).status_code == 200
    assert role_now(lx, uid) == "viewer"


def test_the_end_of_a_managers_binding(lx):
    _me, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    uid = lx.create("north", "site_admin")["user"]["id"]
    assert home.delete(f"{ARX}/access/bindings/{binding(lx, uid)}").status_code == 404
    assert role_now(lx, uid) == "site_admin" and denied(lx, "local_admin_target_remote") == 1
    assert admin.delete(f"{ARX}/access/bindings/{binding(lx, uid)}").status_code == 200
    assert role_now(lx, uid) is None


def test_a_system_administrator_is_changed_by_nobody_from_outside(lx):
    _me, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    uid = lx.create("rina")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    for c in (home, admin):
        assert c.put(f"{ARX}/identity/local-users/{uid}/role", json=VIEWER).status_code == 404
        assert c.delete(f"{ARX}/access/bindings/{binding(lx, uid)}").status_code == 404
    assert role_now(lx, uid) == "system_admin"
    assert _role(lx, uid, role="viewer").status_code == 200  # from inside, as before


def test_whoever_is_no_manager_is_changed_from_outside_as_before(lx):
    home = _remote_admin(lx)
    uid = lx.create("maria")["user"]["id"]
    assert home.put(f"{ARX}/identity/local-users/{uid}/role", json={**VIEWER, "role_id": "operator"}).status_code == 200
    assert home.delete(f"{ARX}/access/bindings/{binding(lx, uid)}").status_code == 200


def custom(w: Lx, name: str, permissions: list[str]) -> dict:
    r = w.admin.post(f"{API}/access/roles", json={"name": name, "permissions": permissions, "sensitive": []})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.mark.parametrize("before,after", [(["map.read", "rbac.assign"], ["map.read"]), (["map.read"], ["map.read", "rbac.assign"])])
def test_an_edit_of_a_role_that_an_arx_user_holds(lx, before, after):
    """The edit ends, or begins, the managing role of whoever holds it."""
    _me, admin, _ = arx_admin(lx)
    home = _remote_admin(lx)
    role = custom(lx, "Lobby", before)
    body = {"name": "Lobby", "permissions": after, "sensitive": [], "revision": role["revision"]}
    lx.create("guest", role["id"])
    assert home.patch(f"{ARX}/access/roles/{role['id']}", json=body).status_code == 404
    assert denied(lx, "local_admin_target_remote") == 1
    assert admin.patch(f"{ARX}/access/roles/{role['id']}", json=body).status_code == 200


def test_an_edit_of_a_role_that_touches_no_arx_manager(lx):
    home = _remote_admin(lx)
    free = custom(lx, "Free", ["map.read", "rbac.assign"])
    plain = custom(lx, "Plain", ["map.read"])
    lx.create("guest", plain["id"])
    for role, after in ((free, ["map.read"]), (plain, ["map.read", "video.live"])):
        r = home.patch(f"{ARX}/access/roles/{role['id']}", json={"name": role["name"], "permissions": after, "sensitive": [], "revision": role["revision"]})
        assert r.status_code == 200, r.text


def test_a_manager_whose_pages_were_chosen_is_still_a_manager(lx):
    """Choosing pages withdraws permissions, and is not the end of the role: what is done to him from outside keeps the same rule."""
    from smplwise.services import local_identity as li

    home = _remote_admin(lx)
    uid = lx.create("north", "site_admin")["user"]["id"]
    full = {"live": True, "rec": True, "exp": True}
    body = {"access": {"mode": "only", "open": ["#/live/wall"], "closed": [], "home": "", "views": []}, "recorders": {"mode": "all", "all": full, "each": {}}, "revision": 0}
    r = lx.admin.put(f"{API}/access/page-access/user/{uid}", json=body)
    assert r.status_code == 200, r.text
    with lx.db.connection(mode="read") as conn:
        assert not li.holds_admin(conn, uid)  # nothing managing is left to use
    at = f"{ARX}/identity/local-users/{uid}"
    for r in (home.post(f"{at}/link", json={"purpose": "first_login"}), home.put(f"{at}/role", json=VIEWER), home.delete(f"{ARX}/access/bindings/{binding(lx, uid)}"),
              home.patch(at, json={"active": False}), home.delete(at)):
        assert r.status_code == 404, r.text
    assert role_now(lx, uid) == "site_admin"


def test_an_arx_administrator_takes_the_role_from_no_administrator_of_the_home_system(lx):
    """Who is a system administrator is decided from inside; whoever works only from outside does not decide it for the others either."""
    _me, admin, _ = arx_admin(lx)
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    assert admin.delete(f"{ARX}/access/bindings/{binding(lx, 'u-viewer')}").status_code == 404
    assert role_now(lx, "u-viewer") == "system_admin"
    # a block of the role is the same thing
    deny = {"subject_kind": "user", "subject_id": "u-viewer", "role_id": "system_admin", "scope_type": "installation", "scope_id": "*", "effect": "deny"}
    assert admin.post(f"{ARX}/access/bindings", json=deny).status_code == 404
    # through a group: out of it, or the group's own binding
    g = lx.admin.post(f"{API}/access/groups", json={"name": "Managers"}).json()
    body = {"role_id": "system_admin", "scope_type": "installation", "scope_id": "*"}
    r = lx.admin.post(f"{API}/access/groups/{g['id']}/bindings", json={**body, "revision": g["revision"]})
    assert r.status_code == 201, r.text
    g = r.json()["group"]
    r = lx.admin.put(f"{API}/access/groups/{g['id']}/members", json={"user_ids": ["u-viewer"], "revision": g["revision"]})
    assert r.status_code == 200, r.text
    rev = r.json()["revision"]
    assert admin.put(f"{ARX}/access/groups/{g['id']}/members", json={"user_ids": [], "revision": rev}).status_code == 404
    [b] = lx.rows("SELECT id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (g["id"],))
    assert admin.delete(f"{ARX}/access/groups/{g['id']}/bindings/{b['id']}?revision={rev}").status_code == 404
    assert lx.rows("SELECT user_id FROM group_members WHERE group_id = ?", (g["id"],)) == [{"user_id": "u-viewer"}]
