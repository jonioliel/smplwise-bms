"""ARX-SYSTEM-ADMIN-2860: every other way to change something about a person, when the person is a system administrator of either kind: from outside
it is refused with the reason, whoever asks; from inside it works as before; and about everybody else nothing changed."""
from __future__ import annotations

import pytest
from test_arx_system_admin_2860 import ARX, arx_admin, lx  # noqa: F401 - `lx` is a fixture
from test_local_identity import _remote_admin

API = "/api/v1"
USER = "identity/local-users"
# name -> (which of the people, method, path, body)
WAYS = {
    "mail": ("arx", "PATCH", USER + "/{uid}", {"email": "other@example.test"}),
    "name": ("arx", "PATCH", USER + "/{uid}", {"display_name": "Other"}),
    "reset mode": ("arx", "PATCH", USER + "/{uid}", {"reset_mode": "manager_only", "notes": "x"}),
    "link of an administrator of Arx": ("arx", "PUT", USER + "/{uid}/ha-link", {"ha_user_id": "u-plain"}),
    "link to an administrator of the home system": ("home", "PUT", USER + "/{plain}/ha-link", {"ha_user_id": "{uid}"}),
    "sign-in rule": ("both", "PUT", "auth/second-factor/overrides/user/{uid}", {"policy": "optional"}),
    "sign-in rule of the policy": ("both", "PUT", "security/factor-policy/overrides/user/{uid}", {"sign_in": "exempt"}),
    "outside access": ("home", "PUT", "access/users/{uid}/remote-access", {"enabled": False}),
    "the interface": ("both", "PUT", "home/policies/{uid}", {"default_interface": "home"}),
    "a wall screen": ("home", "POST", "wall/profiles", {"user_id": "{uid}", "title": "Hall", "cameras": []}),
    "the alarm rule": ("both", "PUT", "alarm/users/{uid}/policy", {"disarm_policy": "code_required"}),
    "steps of doors in automations": ("both", "PUT", "door-automations/users/{uid}", {"removed": True, "confirmed": True}),
    "the alarm code": ("both", "PUT", "alarm/users/{uid}/pin", {"pin": "482915"}),
}


def fill(x, **names):
    if isinstance(x, dict):
        return {k: fill(v, **names) for k, v in x.items()}
    return x.format(**names) if isinstance(x, str) else x


@pytest.fixture()
def people(lx):  # noqa: F811
    callers = {"arx": arx_admin(lx)[1], "home": _remote_admin(lx)}
    rina = arx_admin(lx, "rina")[0]
    noa = lx.ready("noa")[0]["user"]["id"]
    lx.flag("u-viewer")
    lx.bind("u-viewer", "system_admin")
    with lx.db.connection() as conn:
        conn.execute("INSERT OR IGNORE INTO ha_users(id, name, username, is_active, is_admin, group_ids_json, synced_at) VALUES ('u-plain', 'Plain', 'plain', 1, 0, '[]', 'x')")
        for uid in ("u-viewer", "u-plain"):
            conn.execute("INSERT OR IGNORE INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at) VALUES (?, ?, 'N', 'ingress', 1, 'x', 'x')", (uid, uid))
    return callers, {"arx": rina, "home": "u-viewer"}, {"arx": noa, "home": "u-plain"}


@pytest.mark.parametrize("name", WAYS)
def test_a_system_administrator_from_inside_only(lx, people, name):  # noqa: F811
    callers, admins, others = people
    kind, method, path, body = WAYS[name]
    for k in ("arx", "home") if kind == "both" else (kind,):
        names = {"uid": admins[k], "plain": others["arx"]}
        for who, c in callers.items():
            r = c.request(method, f"{ARX}/{fill(path, **names)}", json=fill(body, **names))
            assert r.status_code == 403 and r.json()["code"] == "system_admin_inside_only", f"{who} {k}: {r.text}"
            assert "מתוך הרשת של הבניין" in r.json()["user_message"]
        said = lx.rows("SELECT resource_id FROM audit_log WHERE decision = 'denied' AND reason = 'system_admin_inside_only'")
        assert {x["resource_id"] for x in said} >= {admins[k]}
        r = lx.admin.request(method, f"{API}/{fill(path, **names)}", json=fill(body, **names))
        assert r.status_code < 300, r.text


@pytest.mark.parametrize("name", WAYS)
def test_everybody_else_as_before(lx, people, name):  # noqa: F811
    callers, _admins, others = people
    kind, method, path, body = WAYS[name]
    for k in ("arx", "home") if kind == "both" else (kind,):
        names = {"uid": others[k], "plain": others["arx"]}
        r = callers["arx"].request(method, f"{ARX}/{fill(path, **names)}", json=fill(body, **names))
        assert r.status_code < 300, r.text


def test_the_end_of_a_link_to_an_administrator(lx, people):  # noqa: F811
    callers, admins, others = people
    path = f"{USER}/{others['arx']}/ha-link"
    assert lx.admin.put(f"{API}/{path}", json={"ha_user_id": admins["home"]}).status_code == 200
    for c in callers.values():
        r = c.delete(f"{ARX}/{path}")
        assert r.status_code == 403 and r.json()["code"] == "system_admin_inside_only", r.text
        r = c.put(f"{ARX}/{path}", json={"ha_user_id": "u-plain"})
        assert r.status_code == 403, r.text
    assert lx.admin.delete(f"{API}/{path}").status_code == 200


def test_ending_the_sign_ins_of_an_administrator_stays_open(lx, people):  # noqa: F811
    callers, admins, _others = people
    for c in callers.values():
        assert c.post(f"{ARX}/{USER}/{admins['arx']}/sessions/revoke").status_code == 200


def test_what_he_changes_about_himself(lx, people):  # noqa: F811
    c = people[0]["arx"]
    me = c.get(f"{ARX}/me").json()["user"]["id"]
    assert c.patch(f"{ARX}/{USER}/{me}", json={"email": "me@example.test"}).status_code == 200


def test_an_administrator_with_a_block_is_still_one(lx, people):  # noqa: F811
    callers, admins, _others = people
    everywhere = {"scope_type": "installation", "scope_id": "*"}
    block = {"subject_kind": "user", "subject_id": admins["home"], "role_id": "system_admin", **everywhere, "effect": "deny"}
    assert lx.admin.post(f"{API}/access/bindings", json=block).status_code == 201
    for c in callers.values():
        r = c.put(f"{ARX}/access/users/{admins['home']}/remote-access", json={"enabled": False})
        assert r.status_code == 403 and r.json()["code"] == "system_admin_inside_only", r.text
