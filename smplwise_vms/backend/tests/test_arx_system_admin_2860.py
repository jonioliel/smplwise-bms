"""ARX-SYSTEM-ADMIN-2860: an Arx-only identity as a system administrator. Written BEFORE the code, and only for what does not depend on an
open decision of the owner: the role at the whole installation and nowhere else, the last administrator, a support user, a restore, and a
list of every place that asks `is_system_admin`. Until the feature is built the tests marked "new" fail. Fakes only: no Home Assistant, no device."""
from __future__ import annotations

import ast
from pathlib import Path

import pytest
from test_local_identity import Lx
from test_support_window_2670 import sx  # noqa: F401 - a fixture of theirs

import smplwise
from smplwise import rbac
from smplwise.services import backup
from smplwise.services import ha_user_auth as hua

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

def test_new_the_role_is_given_for_the_whole_installation(lx):
    uid = lx.create("maria")["user"]["id"]
    r = _role(lx, uid)
    assert r.status_code == 200, r.text
    assert _is_admin(lx, uid)


def test_new_a_part_of_the_installation_is_refused_and_keeps_the_role_the_user_had(lx):
    site = lx.admin.post("/api/v1/sites", json={"name": "North"})
    assert site.status_code in (200, 201), site.text
    uid = lx.create("maria")["user"]["id"]
    r = _role(lx, uid, ("site", site.json()["id"]))
    assert r.status_code == 422 and r.json()["code"] == "system_admin_installation_only", r.text
    assert _live_admin_rows(lx, uid) == 0 and not _is_admin(lx, uid)
    assert lx.rows("SELECT role_id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (uid,)) == [{"role_id": "viewer"}]


# ---------------------------------------------------------------- the last administrator

def test_new_an_arx_administrator_never_stands_in_for_the_last_one_of_the_home_system(lx):
    uid = lx.create("maria")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    with lx.db.connection(mode="read") as conn:
        assert rbac.is_system_admin(conn, uid) and rbac.admin_count(conn) == 1  # dev-joni alone is counted
    [own] = lx.rows("SELECT id FROM bindings WHERE subject_id = 'dev-joni' AND role_id = 'system_admin' AND revoked_at IS NULL")
    r = lx.admin.delete(f"/api/v1/access/bindings/{own['id']}")
    assert r.status_code == 409 and r.json()["code"] == "last_admin", r.text
    assert _live_admin_rows(lx, "dev-joni") == 1


def test_new_an_arx_administrator_can_be_taken_off(lx):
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


def test_new_a_restore_does_not_make_an_administrator_of_who_was_not_one_here(lx):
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


def test_new_a_restore_leaves_who_was_already_an_administrator_here(lx):
    uid = lx.create("maria")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    said = _restore(lx, _archive(lx))
    assert _is_admin(lx, uid) and said.get("held_admins") == 0


# ---------------------------------------------------------------- every place that asks

# `is_system_admin` is given a user id only: it knows nothing of the sign-in the request came with. A new use is added here after answering:
# does it run for a request (then the sign-in was already checked at the door), or by itself (a job, a notice: who is told, who is counted)?
USES = {
    "rbac.py": 4, "routers/access_control_schedule_execution.py": 1, "routers/access_grants.py": 1, "routers/access_wiskey_visits.py":
    1, "routers/app_refresh.py": 1, "routers/bridge_key.py": 1, "routers/bulk_people.py": 4, "routers/capture_lease.py": 2,
    "routers/compliance_export.py": 1, "routers/fleet.py": 1, "routers/health.py": 1, "routers/local_identity.py": 1,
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
