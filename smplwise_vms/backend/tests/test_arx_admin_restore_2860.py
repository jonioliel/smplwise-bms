"""ARX-SYSTEM-ADMIN-2860: a restore decides nothing about who is a system administrator. Who is one here stays one; whom the archive makes one
waits - an Arx-only user always, and when an Arx-only user restores, a person of the home system and a group as well. An administrator of the
home system answers, from inside. Both kinds of restore, both ways of bringing an archive."""
from __future__ import annotations

import pytest
from test_arx_system_admin_2860 import ARX, USERS, _archive, _is_admin, arx_admin
from test_local_identity import Lx, _remote_admin

from smplwise import rbac
from smplwise.services import arx_admins
from smplwise.services import ha_user_auth as hua

API = "/api/v1"
HELD = f"{API}/identity/held-admins"
FULL = {"role_id": "system_admin", "scope_type": "installation", "scope_id": "*"}
MODES = pytest.mark.parametrize("mode", ["replace", "merge"])


@pytest.fixture()
def lx(settings, tmp_path, monkeypatch):
    a = Lx(settings, tmp_path, monkeypatch)
    a.enable()
    yield a
    hua.reset_for_tests()


def restore(c, path, mode: str, prefix: str = ARX):
    with open(path, "rb") as f:
        up = c.post(f"{prefix}/backups/upload", files={"file": ("a.zip", f.read(), "application/zip")})
    assert up.status_code == 201, up.text
    return c.post(f"{prefix}/backups/{up.json()['name']}/restore", json={"mode": mode, "scope": "project+access", "confirm": "RESTORE", "skip_sensitive": True})


def sql(w: Lx, *statements) -> None:
    with w.db.connection() as conn:
        for s in statements:
            conn.execute(*s) if isinstance(s, tuple) else conn.execute(s)


def home_admins(w: Lx) -> int:
    with w.db.connection(mode="read") as conn:
        return rbac.admin_count(conn)


def held(w: Lx) -> dict[str, str]:
    return {h["id"]: h["kind"] for h in w.admin.get(USERS).json()["held_admins"]}


def group(w: Lx, *members: str, role: bool = True) -> str:
    g = w.admin.post(f"{API}/access/groups", json={"name": "Managers"}).json()
    if role:
        r = w.admin.post(f"{API}/access/groups/{g['id']}/bindings", json={**FULL, "revision": g["revision"]})
        assert r.status_code == 201, r.text
        g = r.json()["group"]
    r = w.admin.put(f"{API}/access/groups/{g['id']}/members", json={"user_ids": list(members), "revision": g["revision"]})
    assert r.status_code == 200, r.text
    return g["id"]


# ---------------------------------------------------------------- whom the archive makes one

@MODES
def test_a_person_of_the_home_system_waits_when_an_arx_administrator_restores(lx, mode):
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    path = _archive(lx)
    sql(lx, "DELETE FROM bindings WHERE subject_id = 'u-viewer'")
    me, admin, _ = arx_admin(lx)
    r = restore(admin, path, mode)
    assert r.status_code == 200 and r.json()["held_admins"] == 1, r.text
    assert not _is_admin(lx, "u-viewer") and _is_admin(lx, me) and _is_admin(lx, "dev-joni")
    assert held(lx) == {"u-viewer": "user"}


@MODES
def test_a_group_with_the_role_waits_and_so_do_its_members(lx, mode):
    lx.flag("u-viewer")
    gid = group(lx, "u-viewer")
    path = _archive(lx)
    sql(lx, ("DELETE FROM bindings WHERE subject_id = ?", (gid,)))
    _me, admin, _ = arx_admin(lx)
    assert restore(admin, path, mode).status_code == 200
    assert not _is_admin(lx, "u-viewer") and held(lx) == {gid: "group"}


@MODES
def test_a_group_that_has_the_role_here_brings_nobody_in(lx, mode):
    lx.flag("u-viewer")
    lx.flag("u-owner")
    gid = group(lx, "u-viewer", "u-owner")
    path = _archive(lx)
    sql(lx, "DELETE FROM group_members WHERE user_id = 'u-viewer'")
    _me, admin, _ = arx_admin(lx)
    assert restore(admin, path, mode).status_code == 200
    assert not _is_admin(lx, "u-viewer") and _is_admin(lx, "u-owner")
    assert held(lx) == {"u-viewer": "user"} and lx.rows("SELECT user_id FROM group_members WHERE group_id = ?", (gid,)) == [{"user_id": "u-owner"}]


def test_a_person_who_is_disabled_here_does_not_come_back_as_an_administrator(lx):
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    path = _archive(lx)
    sql(lx, "UPDATE ha_users SET is_active = 0 WHERE id = 'u-viewer'")
    _me, admin, _ = arx_admin(lx)
    assert restore(admin, path, "replace").status_code == 200
    assert not _is_admin(lx, "u-viewer") and held(lx) == {"u-viewer": "user"}


def test_an_administrator_of_the_home_system_restores_as_before(lx):
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    path = _archive(lx)
    sql(lx, "DELETE FROM bindings WHERE subject_id = 'u-viewer'")
    assert restore(lx.admin, path, "replace", API).status_code == 200
    assert _is_admin(lx, "u-viewer") and held(lx) == {}


def test_a_copy_from_a_backup_target_is_the_same(lx, monkeypatch):
    from smplwise.services import offbox_restore

    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    path = _archive(lx)
    sql(lx, "DELETE FROM bindings WHERE subject_id = 'u-viewer'")
    _me, admin, _ = arx_admin(lx)
    monkeypatch.setattr(offbox_restore, "load_stage", lambda *_a: ({"id": "a" * 16, "object": "a.zip", "target_id": "t1", "key_id": "k", "schema_version": 0}, path))
    r = admin.post(f"{ARX}/backups/offbox/restore", json={"stage_id": "a" * 16, "mode": "replace", "scope": "project+access", "confirm": "RESTORE", "skip_sensitive": True})
    assert r.status_code == 200, r.text
    assert not _is_admin(lx, "u-viewer") and held(lx) == {"u-viewer": "user"}


# ---------------------------------------------------------------- who is one here

@MODES
def test_the_administrators_of_the_home_system_stay(lx, mode):
    """An archive from before anybody was an administrator here, one that blocks the role, and one in which the person is disabled."""
    [own] = lx.rows("SELECT * FROM bindings WHERE role_id = 'system_admin' AND subject_id = 'dev-joni'")
    sql(lx, "DELETE FROM bindings WHERE role_id = 'system_admin'", "UPDATE users SET active = 0 WHERE id = 'dev-joni'",
        "INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
        "VALUES ('deny1', 'user', 'dev-joni', 'system_admin', 'installation', '*', 'deny', 0, 't', '2026-01-01T00:00:00Z')")
    path = _archive(lx)
    sql(lx, "DELETE FROM bindings WHERE id = 'deny1'", "UPDATE users SET active = 1 WHERE id = 'dev-joni'",
        (f"INSERT INTO bindings({', '.join(own)}) VALUES ({', '.join('?' * len(own))})", tuple(own.values())))
    me, admin, _ = arx_admin(lx)
    r = restore(admin, path, mode)
    assert r.status_code == 200, r.text
    assert home_admins(lx) == 1 and _is_admin(lx, "dev-joni") and _is_admin(lx, me)
    assert lx.admin.get(USERS).status_code == 200


def test_an_administrator_through_a_group_stays_when_the_archive_does_not_have_it(lx):
    path = _archive(lx)
    lx.flag("u-viewer")
    group(lx, "u-viewer")
    _me, admin, _ = arx_admin(lx)
    assert restore(admin, path, "replace").status_code == 200
    assert _is_admin(lx, "u-viewer") and home_admins(lx) == 2


def test_another_arx_administrator_stays_when_the_archive_does_not_have_him(lx):
    path = _archive(lx)
    _me, admin, _ = arx_admin(lx)
    rina, _c, _ = arx_admin(lx, "rina")
    assert restore(admin, path, "replace").status_code == 200
    assert _is_admin(lx, rina) and held(lx) == {}
    x = lx.remote()
    assert lx.sign_in(x, "rina").status_code == 202  # with the password and the second step he had


def test_a_restore_that_would_leave_no_administrator_goes_back(lx, monkeypatch):
    _me, admin, _ = arx_admin(lx)
    path = _archive(lx)
    before = lx.rows("SELECT id, name FROM sites ORDER BY id")
    lx.admin.post(f"{API}/sites", json={"name": "North"})
    now = lx.rows("SELECT id, name FROM sites ORDER BY id")
    assert now != before
    real = arx_admins.after_restore

    def nobody_left(conn, *a, **k):
        n = real(conn, *a, **k)
        conn.execute("UPDATE bindings SET revoked_at = '2026-01-01T00:00:00Z' WHERE subject_id = 'dev-joni'")
        return n

    monkeypatch.setattr(arx_admins, "after_restore", nobody_left)
    r = restore(admin, path, "replace")
    assert r.status_code == 409 and r.json()["code"] == "restore_refused", r.text
    assert "מנהל מערכת" in r.json()["user_message"]
    assert home_admins(lx) == 1 and lx.rows("SELECT id, name FROM sites ORDER BY id") == now


# ---------------------------------------------------------------- the answer

def waiting(w: Lx):
    """A person and a group of the home system that wait, and an Arx-only user."""
    w.flag("u-viewer")
    w.bind("u-viewer", "system_admin")
    gid = group(w)
    guest = w.create("guest")["user"]["id"]
    sql(w, ("DELETE FROM bindings WHERE subject_id = ?", (guest,)))
    w.bind(guest, "system_admin")
    path = _archive(w)
    sql(w, "DELETE FROM bindings WHERE subject_id = 'u-viewer'", ("DELETE FROM bindings WHERE subject_id IN (?, ?)", (gid, guest)))
    _me, admin, _ = arx_admin(w)
    assert restore(admin, path, "merge").json()["held_admins"] == 3
    return gid, guest, admin


def test_only_the_home_system_answers_and_only_from_inside(lx):
    gid, guest, admin = waiting(lx)
    home = _remote_admin(lx)
    for who in ("u-viewer", gid, guest):
        for c, code in ((admin, "system_admin_appoint_home_only"), (home, "system_admin_appoint_inside_only")):
            for r in (c.post(f"{ARX}/identity/held-admins/{who}"), c.delete(f"{ARX}/identity/held-admins/{who}")):
                assert r.status_code == 403 and r.json()["code"] == code, r.text
    assert held(lx) == {"u-viewer": "user", gid: "group", guest: "user"}


def test_yes_gives_the_role(lx):
    gid, guest, _ = waiting(lx)
    for who in ("u-viewer", gid, guest):
        r = lx.admin.post(f"{HELD}/{who}")
        assert r.status_code == 200 and r.json()["given"] is True, r.text
        assert lx.admin.post(f"{HELD}/{who}").status_code == 404
    assert _is_admin(lx, "u-viewer") and _is_admin(lx, guest) and held(lx) == {}
    assert lx.rows("SELECT role_id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (gid,)) == [{"role_id": "system_admin"}]


def test_no_gives_nothing(lx):
    gid, guest, _ = waiting(lx)
    for who in ("u-viewer", gid, guest):
        r = lx.admin.delete(f"{HELD}/{who}")
        assert r.status_code == 200 and r.json()["given"] is False, r.text
    assert not _is_admin(lx, "u-viewer") and not _is_admin(lx, guest) and held(lx) == {}
    assert len([a for a in lx.audit("identity.local.admin_held") if a["reason"] == "declined"]) == 3


def test_giving_the_role_in_another_way_is_an_answer_too(lx):
    waiting(lx)
    r = lx.admin.post(f"{API}/access/bindings", json={**FULL, "subject_kind": "user", "subject_id": "u-viewer"})
    assert r.status_code == 201, r.text
    assert "u-viewer" not in held(lx)
