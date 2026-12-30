"""ARX-SYSTEM-ADMIN-2860: an Arx-only identity as a system administrator: the role at the whole installation and nowhere else, the last
administrator, a support user, a restore, the way in (an authenticator app before anything), who appoints, and a list of every place that
asks `is_system_admin`. Fakes only: no home system, no device."""
from __future__ import annotations

import ast
from pathlib import Path

import pytest
from test_local_identity import Lx, _code, _remote_admin
from test_support_window_2670 import sx  # noqa: F401 - a fixture of theirs

import smplwise
from smplwise import rbac
from smplwise.services import backup
from smplwise.services import ha_user_auth as hua
from smplwise.services import local_identity as li

USERS = "/api/v1/identity/local-users"


@pytest.fixture()
def lx(settings, tmp_path, monkeypatch):
    a = Lx(settings, tmp_path, monkeypatch)
    a.enable()
    yield a
    hua.reset_for_tests()


def _role(w: Lx, uid: str, scope=("installation", "*"), role="system_admin"):
    return w.admin.put(f"{USERS}/{uid}/role", json={"role_id": role, "scope_type": scope[0], "scope_id": scope[1]})


def _is_admin(w: Lx, uid: str) -> bool:
    with w.db.connection(mode="read") as conn:
        return rbac.is_system_admin(conn, uid)


def _live_admin_rows(w: Lx, uid: str) -> int:
    return len(w.rows("SELECT id FROM bindings WHERE subject_id = ? AND role_id = 'system_admin' AND revoked_at IS NULL", (uid,)))


# ---------------------------------------------------------------- the scope

def test_the_role_is_given_for_the_whole_installation(lx):
    uid = lx.create("maria")["user"]["id"]
    r = _role(lx, uid)
    assert r.status_code == 200, r.text
    assert _is_admin(lx, uid)


def test_a_part_of_the_installation_is_refused_and_keeps_the_role_the_user_had(lx):
    site = lx.admin.post("/api/v1/sites", json={"name": "North"})
    assert site.status_code in (200, 201), site.text
    uid = lx.create("maria")["user"]["id"]
    r = _role(lx, uid, ("site", site.json()["id"]))
    assert r.status_code == 422 and r.json()["code"] == "scope_not_allowed_for_role", r.text
    assert _live_admin_rows(lx, uid) == 0 and not _is_admin(lx, uid)
    assert lx.rows("SELECT role_id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (uid,)) == [{"role_id": "viewer"}]


# ---------------------------------------------------------------- the last administrator

def test_an_arx_administrator_never_stands_in_for_the_last_one_of_the_home_system(lx):
    uid = lx.create("maria")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    with lx.db.connection(mode="read") as conn:
        assert rbac.is_system_admin(conn, uid) and rbac.admin_count(conn) == 1  # dev-joni alone is counted
    [own] = lx.rows("SELECT id FROM bindings WHERE subject_id = 'dev-joni' AND role_id = 'system_admin' AND revoked_at IS NULL")
    r = lx.admin.delete(f"/api/v1/access/bindings/{own['id']}")
    assert r.status_code == 409 and r.json()["code"] == "last_admin", r.text
    assert _live_admin_rows(lx, "dev-joni") == 1


def test_an_arx_administrator_can_be_taken_off(lx):
    uid = lx.create("maria")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    assert _role(lx, uid, role="viewer").status_code == 200
    assert not _is_admin(lx, uid) and _live_admin_rows(lx, uid) == 0


# ---------------------------------------------------------------- a support user

def test_a_support_user_is_never_an_administrator(sx):  # noqa: F811
    sx.installer()
    uid = sx.uid()
    assert _role(sx, uid).status_code in (403, 404, 409, 422)
    sx.bind(uid, "system_admin")  # a row written behind the routes' back gives nothing either
    assert not _is_admin(sx, uid)


# ---------------------------------------------------------------- a restore

def _archive(w: Lx):
    with w.db.connection() as conn:
        return backup.backups_dir(w.settings) / backup.create(w.settings, conn)["name"]


def _restore(w: Lx, path) -> dict:
    with w.db.connection() as conn:
        return backup.restore(w.settings, conn, path, mode="replace", scope="project+access")


def test_a_restore_does_not_make_an_administrator_of_who_was_not_one_here(lx):
    uid = lx.create("maria")["user"]["id"]
    lx.bind(uid, "system_admin")
    path = _archive(lx)
    with lx.db.connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id = ? AND role_id = 'system_admin'", (uid,))
    said = _restore(lx, path)
    assert _live_admin_rows(lx, uid) == 0 and not _is_admin(lx, uid)
    assert said.get("held_admins") == 1
    held = [a for a in lx.audit("identity.local.admin_held") if a["resource_id"] == uid]
    assert len(held) == 1 and held[0]["reason"] == "restored"
    assert [h["id"] for h in lx.admin.get(USERS).json()["held_admins"]] == [uid]
    assert _live_admin_rows(lx, "dev-joni") == 1


def test_a_restore_leaves_who_was_already_an_administrator_here(lx):
    uid = lx.create("maria")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    said = _restore(lx, _archive(lx))
    assert _is_admin(lx, uid) and said.get("held_admins") == 0


# ---------------------------------------------------------------- every place that asks

# `is_system_admin` is given a user id only: it knows nothing of the sign-in the request came with. A new use is added here after answering:
# does it run for a request (then the sign-in was already checked at the door), or by itself (a job, a notice: who is told, who is counted)?
USES = {
    "rbac.py": 4, "inside_only.py": 2, "services/arx_admins.py": 4, "services/local_identity.py": 1, "routers/access_control_schedule_execution.py": 1, "routers/access_grants.py": 1, "routers/access_wiskey_visits.py":
    1, "routers/app_refresh.py": 1, "routers/bridge_key.py": 1, "routers/bulk_people.py": 4, "routers/capture_lease.py": 2,
    "routers/compliance_export.py": 1, "routers/fleet.py": 1, "routers/health.py": 1, "routers/local_identity.py": 2,
    "routers/messaging_accounts.py": 1, "routers/partner.py": 1, "routers/service_identity.py": 1,
    "routers/settings_patch/identity.py": 8, "routers/settings_patch/modules.py": 3, "routers/wiskey_validation.py": 3,
    "services/access_external.py": 4, "services/access_grants.py": 3, "services/access_history.py": 1, "services/access_request.py":
    3, "services/access_station_permissions.py": 1, "services/access_visitors.py": 1, "services/bridge_key_notice.py": 2,
    "services/bulk_people.py": 2, "services/calendar/access.py": 1, "services/camera_discovery/service.py": 2,
    "services/door_emergency.py": 1, "services/door_emergency_grants.py": 1, "services/factor_reset.py": 2,
    "services/ha_user_auth.py": 1, "services/home_interface.py": 9, "services/notify_mail_people.py": 1, "services/page_access.py": 1,
    "services/page_access_admin.py": 1, "services/page_sources.py": 1, "services/presence.py": 1, "services/rbac_admin.py": 1,
    "services/schedule_ops.py": 2, "services/schedule_view.py": 2, "services/service_identity.py": 1,
    "services/tickets/dept_handlers.py": 1
}


def test_every_use_of_is_system_admin_is_known():
    root = Path(smplwise.__file__).parent
    found: dict[str, int] = {}
    for path in sorted(root.rglob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        n = sum(1 for x in ast.walk(tree)
                if (isinstance(x, ast.Name) and x.id == "is_system_admin") or (isinstance(x, ast.Attribute) and x.attr == "is_system_admin"))
        if n:
            found[path.relative_to(root).as_posix()] = n
    assert found == USES


# ---------------------------------------------------------------- the way in

ARX = "/arx/api/v1"


def _enrol(c) -> dict:
    secret = c.post(f"{ARX}/auth/second-factor/enroll").json()["secret"]
    r = c.post(f"{ARX}/auth/second-factor/confirm", json={"code": _code(secret)})
    assert r.status_code == 200, r.text
    return {"secret": secret, **r.json()}


def arx_admin(w: Lx, name: str = "maria"):
    """An appointed Arx administrator whose session showed the authenticator code. Returns (user id, client, the enrolment's answer)."""
    created, c = w.ready(name)
    assert _role(w, created["user"]["id"]).status_code == 200
    c = w.remote()
    assert w.sign_in(c, name).status_code == 200
    return created["user"]["id"], c, _enrol(c)


def test_no_access_before_an_authenticator_app_is_connected(lx):
    created, before = lx.ready("maria")
    assert before.get(f"{ARX}/me").status_code == 200
    assert _role(lx, created["user"]["id"]).status_code == 200
    assert before.get(f"{ARX}/me").status_code == 401  # the sign-in from before the appointment ended
    c = lx.remote()
    assert lx.sign_in(c, "maria").status_code == 200
    assert c.get(f"{ARX}/me").status_code == 200
    for path in ("/settings", "/identity/local-users", "/sites"):
        r = c.get(ARX + path)
        assert r.status_code == 403 and r.json()["code"] == "second_factor_enrollment_required", path
    started = c.post(f"{ARX}/auth/second-factor/enroll").json()
    assert started["otpauth_uri"].startswith("otpauth://totp/") and f"secret={started['secret']}" in started["otpauth_uri"]
    r = c.post(f"{ARX}/auth/second-factor/confirm", json={"code": _code(started["secret"])})
    assert r.status_code == 200 and len(r.json()["recovery_codes"]) == 10
    for path in ("/settings", "/identity/local-users", "/sites"):
        assert c.get(ARX + path).status_code == 200, path


def test_every_later_sign_in_asks_for_the_code_once(lx):
    _uid, _c, enrolled = arx_admin(lx)
    c = lx.remote()
    r = lx.sign_in(c, "maria")
    assert r.status_code == 202 and r.json()["second_factor"] == "required"
    assert c.get(f"{ARX}/settings").status_code == 401
    r = c.post(f"{ARX}/auth/local/sign-in/second-factor", json={"code": enrolled["recovery_codes"][0]})
    assert r.status_code == 200, r.text
    assert c.get(f"{ARX}/settings").status_code == 200


def test_a_session_without_the_factor_is_closed_even_when_the_user_has_one(lx):
    uid, c, _ = arx_admin(lx)
    with lx.db.connection() as conn:
        conn.execute("UPDATE auth_local_sessions SET factor_at = NULL WHERE user_id = ?", (uid,))
    li.CACHE.clear()
    assert c.get(f"{ARX}/settings").status_code == 403


# ---------------------------------------------------------------- who appoints

def test_only_from_inside_and_only_by_the_home_system(lx):
    uid = lx.create("rina")["user"]["id"]
    away = _remote_admin(lx)
    listed = away.get(f"{ARX}/identity/local-users").json()
    assert listed["can_appoint"] is False and lx.admin.get(USERS).json()["can_appoint"] is True
    body = {"role_id": "system_admin", "scope_type": "installation", "scope_id": "*"}
    binding = {"subject_kind": "user", "subject_id": uid, **body}
    for r in (away.put(f"{ARX}/identity/local-users/{uid}/role", json=body), away.post(f"{ARX}/access/bindings", json=binding),
              away.post(f"{ARX}/access/bindings/bulk", json={"items": [binding]}),
              away.post(f"{ARX}/identity/local-users", json={"username": "tamar", "display_name": "Tamar", **body})):
        assert r.status_code == 403 and r.json()["code"] == "system_admin_appoint_inside_only", r.text
    assert _live_admin_rows(lx, uid) == 0


def test_an_arx_administrator_makes_nobody_an_administrator(lx):
    _me, c, _ = arx_admin(lx)
    uid = lx.create("rina")["user"]["id"]
    lx.flag("u-viewer")
    lx.bind("u-viewer", "viewer")
    body = {"role_id": "system_admin", "scope_type": "installation", "scope_id": "*"}
    for r in (c.put(f"{ARX}/identity/local-users/{uid}/role", json=body),
              c.post(f"{ARX}/access/bindings", json={"subject_kind": "user", "subject_id": uid, **body}),
              c.post(f"{ARX}/access/bindings", json={"subject_kind": "user", "subject_id": "u-viewer", **body})):
        assert r.status_code == 403 and r.json()["code"] == "system_admin_appoint_home_only", r.text
    # a group that holds the role
    g = lx.admin.post("/api/v1/access/groups", json={"name": "Managers"}).json()
    r = c.post(f"{ARX}/access/groups/{g['id']}/bindings", json={**body, "revision": g["revision"]})
    assert r.status_code == 403, r.text
    r = lx.admin.post(f"/api/v1/access/groups/{g['id']}/bindings", json={**body, "revision": g["revision"]})
    assert r.status_code == 201, r.text
    rev = lx.rows("SELECT revision FROM groups WHERE id = ?", (g["id"],))[0]["revision"]
    r = c.put(f"{ARX}/access/groups/{g['id']}/members", json={"user_ids": ["u-viewer"], "revision": rev})
    assert r.status_code == 403 and r.json()["code"] == "system_admin_appoint_home_only", r.text
    assert not _is_admin(lx, "u-viewer")


def test_an_arx_administrator_does_not_lock_himself_out(lx):
    uid, c, _ = arx_admin(lx)
    [own] = lx.rows("SELECT id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (uid,))
    for r in (c.put(f"{ARX}/identity/local-users/{uid}/role", json={"role_id": "viewer", "scope_type": "installation", "scope_id": "*"}),
              c.delete(f"{ARX}/access/bindings/{own['id']}"), c.patch(f"{ARX}/settings", json={"security.local_identity": "off"})):
        assert r.status_code == 409 and r.json()["code"] == "self_target", r.text
    assert _is_admin(lx, uid)


def test_a_disabled_administrator_is_enabled_only_from_inside(lx):
    uid = lx.create("maria")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    assert lx.admin.patch(f"{USERS}/{uid}", json={"active": False}).status_code == 200
    r = _remote_admin(lx).patch(f"{ARX}/identity/local-users/{uid}", json={"active": True})
    assert r.status_code == 403 and r.json()["code"] == "system_admin_appoint_inside_only"
    assert lx.admin.patch(f"{USERS}/{uid}", json={"active": True}).status_code == 200


# ---------------------------------------------------------------- what a restore left waiting

def _held(w: Lx, name: str = "maria") -> str:
    uid = w.create(name)["user"]["id"]
    assert _role(w, uid).status_code == 200
    path = _archive(w)
    assert _role(w, uid, role="viewer").status_code == 200
    assert _restore(w, path)["held_admins"] == 1
    assert not _is_admin(w, uid)
    return uid


def test_a_waiting_role_is_given_like_any_appointment(lx):
    uid = _held(lx)
    assert _role(lx, uid).status_code == 200
    assert _is_admin(lx, uid) and lx.admin.get(USERS).json()["held_admins"] == []


def test_a_waiting_role_is_declined_once(lx):
    uid = _held(lx)
    r = lx.admin.delete(f"/api/v1/identity/held-admins/{uid}")
    assert r.status_code == 200 and r.json() == {"id": uid, "given": False}, r.text
    assert lx.admin.get(USERS).json()["held_admins"] == [] and not _is_admin(lx, uid)
    assert lx.admin.delete(f"/api/v1/identity/held-admins/{uid}").status_code == 404


def test_another_role_or_the_deletion_ends_the_waiting(lx):
    uid = _held(lx)
    assert _role(lx, uid, role="viewer").status_code == 200
    assert lx.admin.get(USERS).json()["held_admins"] == []
    other = _held(lx, "rina")
    assert lx.admin.delete(f"{USERS}/{other}").status_code == 200
    assert lx.rows("SELECT * FROM arx_system_admins WHERE user_id = ?", (other,)) == []


def test_an_administrator_who_was_deleted_does_not_come_back_as_one(lx):
    uid = lx.create("maria")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    path = _archive(lx)
    assert lx.admin.delete(f"{USERS}/{uid}").status_code == 200
    _restore(lx, path)
    assert _live_admin_rows(lx, uid) == 0 and not _is_admin(lx, uid)
