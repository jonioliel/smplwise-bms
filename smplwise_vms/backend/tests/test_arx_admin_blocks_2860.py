"""ARX-SYSTEM-ADMIN-2860: a block (a `deny` entry) on a system administrator, of any role and at any place, his own or a group's. From outside it is
neither set nor ended, by anybody. An administrator of the home system who works from inside always sees the blocks on himself and ends them."""
from __future__ import annotations

import pytest
from test_arx_system_admin_2860 import ARX, _is_admin, arx_admin, lx  # noqa: F401 - `lx` is a fixture
from test_inside_only_targets_2860 import refused
from test_local_identity import _remote_admin

API = "/api/v1"
ALL = {"scope_type": "installation", "scope_id": "*"}
ROLES = pytest.mark.parametrize("role", ["site_admin", "operator", "viewer"])


def callers(w):
    return {"arx": arx_admin(w)[1], "home": _remote_admin(w)}


def deny(uid: str, role: str = "site_admin", kind: str = "user", **scope) -> dict:
    return {"subject_kind": kind, "subject_id": uid, "role_id": role, **ALL, **scope, "effect": "deny"}


def blocks(w) -> list[str]:
    return [r["id"] for r in w.rows("SELECT id FROM bindings WHERE effect = 'deny' AND revoked_at IS NULL")]


def group(w, *members: str, role: str | None = None) -> tuple[str, int]:
    g = w.admin.post(f"{API}/access/groups", json={"name": "Night"}).json()
    if members:
        g = w.admin.put(f"{API}/access/groups/{g['id']}/members", json={"user_ids": list(members), "revision": g["revision"]}).json()
    if role:
        g = w.admin.post(f"{API}/access/groups/{g['id']}/bindings", json={"role_id": role, **ALL, "effect": "deny", "revision": g["revision"]}).json()["group"]
    return g["id"], g["revision"]


# ---------------------------------------------------------------- from outside

@ROLES
def test_a_block_of_any_role(lx, role):  # noqa: F811
    for c in callers(lx).values():
        r = c.post(f"{ARX}/access/bindings", json=deny("dev-joni", role))
        assert refused(r), r.text
        assert refused(c.post(f"{ARX}/access/bindings/bulk", json={"items": [deny("dev-joni", role)]}))
    assert blocks(lx) == [] and lx.admin.get(f"{API}/settings").json()["can_edit"] is True
    assert {a["reason"] for a in lx.audit("rbac.bind") if a["decision"] == "denied"} == {"local_admin_target_remote"}


def test_a_block_at_one_place(lx):  # noqa: F811
    site = lx.admin.post(f"{API}/sites", json={"name": "North"}).json()["id"]
    for c in callers(lx).values():
        assert refused(c.post(f"{ARX}/access/bindings", json=deny("dev-joni", "viewer", scope_type="site", scope_id=site)))
    assert blocks(lx) == []


def test_a_block_of_a_group_he_is_in(lx):  # noqa: F811
    cs = callers(lx)
    gid, rev = group(lx, "dev-joni", "u-viewer")
    for c in cs.values():
        assert refused(c.post(f"{ARX}/access/groups/{gid}/bindings", json={"role_id": "site_admin", **ALL, "effect": "deny", "revision": rev}))
        assert refused(c.post(f"{ARX}/access/bindings", json=deny(gid, kind="group")))
    assert blocks(lx) == []


def test_joining_and_leaving_a_group_with_a_block(lx):  # noqa: F811
    cs = callers(lx)
    gid, rev = group(lx, role="operator")
    for c in cs.values():
        assert refused(c.put(f"{ARX}/access/groups/{gid}/members", json={"user_ids": ["dev-joni"], "revision": rev}))
    rev = lx.admin.put(f"{API}/access/groups/{gid}/members", json={"user_ids": ["dev-joni"], "revision": rev}).json()["revision"]
    for c in cs.values():
        assert refused(c.put(f"{ARX}/access/groups/{gid}/members", json={"user_ids": [], "revision": rev}))
    assert lx.rows("SELECT user_id FROM group_members WHERE group_id = ?", (gid,)) == [{"user_id": "dev-joni"}]


def test_the_end_of_a_block(lx):  # noqa: F811
    cs = callers(lx)
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    own = lx.admin.post(f"{API}/access/bindings", json=deny("u-viewer", "operator")).json()["id"]
    for c in cs.values():
        assert refused(c.delete(f"{ARX}/access/bindings/{own}"))
    assert blocks(lx) == [own] and lx.admin.delete(f"{API}/access/bindings/{own}").status_code == 200


@pytest.mark.parametrize("through", ["user", "group"])
def test_an_edit_of_a_role_that_blocks_him(lx, through):  # noqa: F811
    cs = callers(lx)
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    r = lx.admin.post(f"{API}/access/roles", json={"name": "Narrow", "permissions": ["events.read"], "sensitive": []}).json()
    to = "u-viewer" if through == "user" else group(lx, "u-viewer")[0]
    assert lx.admin.post(f"{API}/access/bindings", json=deny(to, r["id"], through)).status_code == 201
    body = {"name": "Narrow", "permissions": ["events.read", "map.read", "video.live"], "sensitive": [], "revision": r["revision"]}
    for c in cs.values():
        assert refused(c.patch(f"{ARX}/access/roles/{r['id']}", json=body))
        assert refused(c.put(f"{ARX}/access/door-grants/roles/{r['id']}", json={"enabled": True, "revision": r["revision"], "confirmed": True}))
    assert lx.admin.patch(f"{API}/access/roles/{r['id']}", json=body).status_code == 200


def test_everybody_else_is_blocked_from_outside_as_before(lx):  # noqa: F811
    cs = callers(lx)
    lx.flag("u-viewer")
    lx.bind("u-viewer", "viewer")
    for c in cs.values():
        r = c.post(f"{ARX}/access/bindings", json=deny("u-viewer", "operator"))
        assert r.status_code == 201, r.text
        assert c.delete(f"{ARX}/access/bindings/{r.json()['id']}").status_code == 200
    gid, rev = group(lx, "u-viewer")
    r = cs["arx"].post(f"{ARX}/access/groups/{gid}/bindings", json={"role_id": "operator", **ALL, "effect": "deny", "revision": rev})
    assert r.status_code == 201, r.text


# ---------------------------------------------------------------- the blocks on oneself, from inside

def stored(w, bid: str, sid: str, role: str, kind: str = "user") -> str:
    with w.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, created_at) "
                     "VALUES (?, ?, ?, ?, 'installation', '*', 'deny', 0, '2026-12-01T00:00:00Z')", (bid, kind, sid, role))
    return bid


def own(c, prefix: str = API) -> list[str]:
    return sorted(b["id"] for b in c.get(f"{prefix}/me").json().get("own_blocks", []))


def test_he_sees_the_blocks_on_himself_and_ends_them(lx):  # noqa: F811
    gid = group(lx, "dev-joni")[0]
    mine = [stored(lx, "d1", "dev-joni", "site_admin"), stored(lx, "d2", "dev-joni", "system_admin"), stored(lx, "d3", gid, "site_admin", "group")]
    stored(lx, "d4", "u-viewer", "viewer")
    assert lx.admin.get(f"{API}/settings").json()["can_edit"] is False
    r = lx.admin.get(f"{API}/access/bindings")
    assert r.status_code == 200, r.text
    assert sorted(b["id"] for b in r.json()["bindings"]) == mine == own(lx.admin)
    assert {b["id"]: b["group"] for b in lx.admin.get(f"{API}/me").json()["own_blocks"]} == {"d1": None, "d2": None, "d3": "Night"}
    assert lx.admin.delete(f"{API}/access/bindings/d4").status_code == 403  # nothing but his own
    for bid in mine:
        r = lx.admin.delete(f"{API}/access/bindings/{bid}")
        assert r.status_code == 200, r.text
    assert _is_admin(lx, "dev-joni") and lx.admin.get(f"{API}/settings").json()["can_edit"] is True and own(lx.admin) == []
    assert len([a for a in lx.audit("rbac.unbind") if a["decision"] == "allowed" and a["reason"] == "own_block"]) == 3


@pytest.mark.parametrize("through", ["user", "group"])
def test_a_block_of_the_role_itself_is_ended_by_another_administrator(lx, through):  # noqa: F811
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    gid = group(lx, "dev-joni")[0]
    stored(lx, "d1", "dev-joni", "site_admin")
    stored(lx, "d2", *(("dev-joni", "system_admin") if through == "user" else (gid, "system_admin", "group")))
    assert own(lx.admin) == ["d1"]
    assert lx.admin.delete(f"{API}/access/bindings/d2").status_code == 403
    assert lx.admin.delete(f"{API}/access/bindings/d1").status_code == 200
    assert lx.admin.delete(f"{API}/access/bindings/d2").status_code == 403
    assert blocks(lx) == ["d2"] and not _is_admin(lx, "dev-joni")
    with lx.db.connection() as conn:  # nobody else is left: neither a disabled one nor an Arx user counts
        conn.execute("UPDATE ha_users SET is_active = 0 WHERE id = 'u-viewer'")
        conn.execute("UPDATE users SET active = 0 WHERE id = 'u-viewer'")
    assert own(lx.admin) == ["d2"] and lx.admin.delete(f"{API}/access/bindings/d2").status_code == 200
    assert _is_admin(lx, "dev-joni")


def test_from_outside_there_is_no_such_way(lx):  # noqa: F811
    home = _remote_admin(lx)
    stored(lx, "d1", "u-owner", "site_admin")
    assert home.get(f"{ARX}/access/bindings").status_code == 403 and own(home, ARX) == []
    assert home.delete(f"{ARX}/access/bindings/d1").status_code in (403, 404)
    assert blocks(lx) == ["d1"]


def test_whoever_is_no_administrator_has_no_such_way(lx):  # noqa: F811
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")  # somebody else keeps the installation going
    stored(lx, "d1", "dev-joni", "site_admin")
    with lx.db.connection() as conn:
        conn.execute("UPDATE bindings SET role_id = 'site_admin' WHERE subject_id = 'dev-joni' AND role_id = 'system_admin'")
    assert own(lx.admin) == [] and lx.admin.delete(f"{API}/access/bindings/d1").status_code == 403
