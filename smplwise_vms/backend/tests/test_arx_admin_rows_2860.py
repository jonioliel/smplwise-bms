"""ARX-SYSTEM-ADMIN-2860: a restore by an Arx-only user leaves every system administrator exactly as he was: every row about him, in every table, the
groups he is in and the roles their entries name. Whatever the archive says about him is not taken. Every kind of restore; and a list of the tables."""
from __future__ import annotations

import json
import re
import zipfile

import pytest
from test_arx_admin_restore_2860 import API, group, restore, sql
from test_arx_system_admin_2860 import ARX, _archive, _is_admin, _role, arx_admin, lx  # noqa: F401 - `lx` is a fixture
from test_local_identity import GOOD, GOOD2

from smplwise.services import backup
from smplwise.services import local_passwords as lp

NEW = "another long sentence 9"
WAYS = pytest.mark.parametrize("way", ["replace", "merge", "copy"])


def edited(path, change):
    """The archive with other rows in it: `change` gets {table: rows}. The password hashes are in the rows, as in an archive of an old version."""
    out = path.with_name("edited.zip")
    with zipfile.ZipFile(path) as z, zipfile.ZipFile(out, "w") as o:
        data = {n[5:-5]: json.loads(z.read(n)) for n in z.namelist() if n.startswith("data/") and n.endswith(".json")}
        change(data)
        for n in z.namelist():
            raw = z.read(n)
            if n == "manifest.json":
                m = json.loads(raw)
                m.pop("sensitive", None)
                raw = json.dumps(m).encode()
            if not (n.startswith("data/") and n.endswith(".json")):
                o.writestr(n, raw)
        for t, rows in data.items():
            o.writestr(f"data/{t}.json", json.dumps(rows))
    return out


def run(c, path, way: str, monkeypatch):
    if way != "copy":
        return restore(c, path, way)
    from smplwise.services import offbox_restore

    monkeypatch.setattr(offbox_restore, "load_stage", lambda *_a: ({"id": "a" * 16, "object": "a.zip", "target_id": "t1", "key_id": "k", "schema_version": 0}, path))
    return c.post(f"{ARX}/backups/offbox/restore", json={"stage_id": "a" * 16, "mode": "replace", "scope": "project+access", "confirm": "RESTORE", "skip_sensitive": True})


def about(w, uid: str) -> dict[str, list]:
    """Every row that names the person as its subject, in every table a restore writes or empties. Independent of the list in admin_rows.py."""
    out = {}
    with w.db.connection(mode="read") as conn:
        for t in sorted(written(conn)):
            columns = [c for c in person_columns(conn, t) if c != "actor_ref"]
            columns += ["id"] if t == "users" else []
            if columns:
                rows = conn.execute(f"SELECT * FROM {t} WHERE {' OR '.join(f'{c} = ?' for c in columns)}", (uid,) * len(columns)).fetchall()
                out[t] = sorted(json.dumps(dict(r), sort_keys=True, default=str) for r in rows)
    return out


PERSON = re.compile(r"(^|_)(user|subject|member|person|owner|principal|assignee|worker|manager|actor)(_|$)")
AUTHOR = re.compile(r"(^|_)by(_|$)")  # who wrote the row; it is not about him


def written(conn) -> set[str]:
    """What a restore writes, and what goes with a row of the users or the groups."""
    tables = (set(backup.PROJECT_TABLES) | set(backup.ACCESS_TABLES)) - set(backup.NEVER_EXPORTED_TABLES) - set(backup.EXPORT_ONLY_TABLES)
    every = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()]
    return {t for t in every if t in tables or any(f[2] in ("users", "groups") for f in conn.execute(f"PRAGMA foreign_key_list({t})").fetchall())}


def person_columns(conn, table: str) -> list[str]:
    return [r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall() if PERSON.search(r[1]) and not AUTHOR.search(r[1]) and r[1] != "user_agent"]


# ---------------------------------------------------------------- the list

def test_every_table_about_a_person_is_decided(lx):  # noqa: F811
    from smplwise.services import admin_rows

    decided = {**dict.fromkeys(admin_rows.THEIRS), **dict.fromkeys(admin_rows.WITH_THEM), **admin_rows.NOT_THEIRS}
    assert len(decided) == len(admin_rows.THEIRS) + len(admin_rows.WITH_THEM) + len(admin_rows.NOT_THEIRS), "a table is in one list only"
    with lx.db.connection(mode="read") as conn:
        tables = written(conn)
        need = {t for t in tables if t in backup.ACCESS_TABLES or person_columns(conn, t) or t not in backup.PROJECT_TABLES}
    missing = sorted(need - set(decided))
    assert not missing, f"decide in services/admin_rows.py whether a restore by an Arx user keeps these rows of an administrator: {missing}"
    assert not set(decided) - tables, "a table that is gone, or that no restore writes"


# ---------------------------------------------------------------- the people

def world(w):
    """dev-joni in a group, a person of the home system known only by its list, one with a row, and two Arx users: with a method and without."""
    w.flag("u-viewer")
    w.bind("u-viewer", "system_admin")
    sql(w, "DELETE FROM users WHERE id = 'u-viewer'")
    w.flag("u-owner")
    w.bind("u-owner", "system_admin")
    sql(w, "INSERT OR IGNORE INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at) VALUES ('u-owner', 'owner', 'Owner', 'ingress', 1, 'x', 'x')")
    gid = group(w, "dev-joni", role=False)
    narrow = w.admin.post(f"{API}/access/roles", json={"name": "Narrow", "permissions": ["events.read"], "sensitive": []}).json()["id"]
    r = w.admin.post(f"{API}/access/bindings", json={"subject_kind": "group", "subject_id": gid, "role_id": narrow, "scope_type": "installation", "scope_id": "*", "effect": "deny"})
    assert r.status_code == 201, r.text
    me, c, _ = arx_admin(w)
    rina = arx_admin(w, "rina")[0]
    tamar = w.ready("tamar")[0]["user"]["id"]
    assert _role(w, tamar).status_code == 200
    return c, {"me": me, "rina": rina, "tamar": tamar, "joni": "dev-joni", "known": "u-viewer", "row": "u-owner"}, gid, narrow


def other_story(data, people: dict[str, str], gid: str, narrow: str) -> None:
    """The archive tells something else about each of them, in every way there is."""
    phc, version = lp.hash_password(NEW)
    stamp = "2026-01-01T00:00:00Z"
    base = {"display_name": "Else", "active": 1, "first_seen_at": stamp, "last_seen_at": stamp, "email": "else@example.test", "source": "local"}
    entry = {"scope_type": "installation", "scope_id": "*", "permission_revision": 0, "assigned_by": None, "created_at": stamp, "expires_at": None, "revoked_at": None}
    ids = list(people.values())
    data["users"] = [u for u in data["users"] if u["id"] not in ids] + [{**base, "id": uid, "username": f"x{i}", "source": "local" if uid.startswith("l_") else "ingress"}
                                                                             for i, uid in enumerate(ids)]
    data["users"].append({**base, "id": "l_00000000000000000000000009", "username": "Rina"})
    keep = [c for c in data["auth_local_credentials"] if c["user_id"] not in ids]
    data["auth_local_credentials"] = keep + [{"user_id": uid, "password_hash": phc, "params_version": version, "reset_mode": "self_service", "must_change": 0, "updated_at": stamp}
                                             for uid in [*ids, "l_00000000000000000000000009"]]
    data["identity_links"] = [{"ha_user_id": "dev-joni", "local_user_id": people["rina"], "linked_by": "x", "linked_at": stamp}]
    data["groups"] = [{**g, "name": "Other"} for g in data["groups"]] + [{"id": "g-new", "name": "New", "created_at": stamp}]
    data["group_members"] = [{"group_id": "g-new", "user_id": uid} for uid in ids]
    data["bindings"] = [b for b in data["bindings"] if b["subject_id"] not in [*ids, gid]]
    data["bindings"] += [{**entry, "id": f"b{i}{r}", "subject_kind": "user", "subject_id": uid, "role_id": r, "effect": "deny"} for i, uid in enumerate(ids) for r in ("site_admin", "viewer")]
    data["bindings"] += [{**entry, "id": f"g{g}", "subject_kind": "group", "subject_id": g, "role_id": "site_admin", "effect": "deny"} for g in (gid, "g-new")]
    data["custom_roles"] = [{**r, "permissions_json": json.dumps(["events.read", "video.live", "map.read"])} for r in data["custom_roles"]]
    data["page_access"] = [{"subject_kind": "user", "subject_id": uid, "mode": "only", "updated_at": stamp, "updated_by": "x"} for uid in ids]
    data["home_interface_policy"] = [{"user_id": uid, "default_interface": "home", "home_only": 1, "kiosk": 1, "updated_at": stamp} for uid in ids]


@WAYS
def test_nothing_the_archive_says_about_them_is_taken(lx, way, monkeypatch):  # noqa: F811
    c, people, gid, narrow = world(lx)
    before = {name: about(lx, uid) for name, uid in people.items()}
    of_group = lx.rows("SELECT * FROM bindings WHERE subject_id = ? ORDER BY id", (gid,)), lx.rows("SELECT id, name FROM groups WHERE id = ?", (gid,))
    path = edited(_archive(lx), lambda data: other_story(data, people, gid, narrow))
    r = run(c, path, way, monkeypatch)
    assert r.status_code == 200, r.text
    for name, uid in people.items():
        now = about(lx, uid)
        assert {t: v for t, v in now.items() if v != before[name][t]} == {}, name
        assert _is_admin(lx, uid), name
    assert (lx.rows("SELECT * FROM bindings WHERE subject_id = ? ORDER BY id", (gid,)), lx.rows("SELECT id, name FROM groups WHERE id = ?", (gid,))) == of_group
    assert json.loads(lx.rows("SELECT permissions_json p FROM custom_roles WHERE id = ?", (narrow,))[0]["p"]) == ["events.read"]
    assert lx.sign_in(lx.remote(), "rina", GOOD).status_code == 202 and lx.sign_in(lx.remote(), "rina", NEW).status_code == 401
    assert lx.sign_in(lx.remote(), "x4", NEW).status_code == 401
    for p in ("/settings", "/identity/local-users", "/access/bindings", "/backups"):
        assert lx.admin.get(f"{API}{p}").status_code == 200, p
        assert c.get(f"{ARX}{p}").status_code == 200, p  # the one who restores goes on in the same session


@WAYS
def test_an_archive_that_knows_none_of_them(lx, way, monkeypatch):  # noqa: F811
    c, people, gid, narrow = world(lx)
    before = {name: about(lx, uid) for name, uid in people.items()}

    def nobody(data) -> None:
        for t in ("users", "auth_local_credentials", "identity_links", "groups", "group_members", "bindings", "custom_roles", "page_access", "home_interface_policy"):
            data[t] = []

    r = run(c, edited(_archive(lx), nobody), way, monkeypatch)
    assert r.status_code == 200, r.text
    assert {name: about(lx, uid) for name, uid in people.items()} == before
    assert all(_is_admin(lx, uid) for uid in people.values())


def test_everybody_else_is_restored(lx):  # noqa: F811
    c, people, gid, _narrow = world(lx)
    uid = lx.ready("noa")[0]["user"]["id"]
    path = _archive(lx)
    sql(lx, ("UPDATE users SET display_name = 'Changed' WHERE id = ?", (uid,)))
    assert restore(c, path, "replace").status_code == 200
    assert lx.rows("SELECT display_name FROM users WHERE id = ?", (uid,)) == [{"display_name": "Noa"}]
    assert lx.rows("SELECT role_id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", (uid,)) == [{"role_id": "viewer"}]


@WAYS
def test_a_sign_in_of_arx_belongs_to_a_user_of_arx(lx, way, monkeypatch):  # noqa: F811
    """In every restore, also by the home system: a row that says a person of another kind signs in with a password of Arx is not taken."""
    phc, version = lp.hash_password(GOOD2)
    stamp = "2026-01-01T00:00:00Z"

    def change(data) -> None:
        data["users"].append({"id": "u-new", "username": "noa", "display_name": "Noa", "source": "local", "active": 1, "first_seen_at": stamp, "last_seen_at": stamp})
        data["auth_local_credentials"] += [{"user_id": u, "password_hash": phc, "params_version": version, "updated_at": stamp} for u in ("u-new", "dev-joni")]

    path = edited(_archive(lx), change)
    if way == "copy":
        r = run(arx_admin(lx)[1], path, way, monkeypatch)
    else:
        r = restore(lx.admin, path, way, API)
    assert r.status_code == 200, r.text
    assert lx.rows("SELECT id FROM users WHERE id = 'u-new'") == []
    assert lx.rows("SELECT user_id FROM auth_local_credentials WHERE user_id IN ('u-new', 'dev-joni')") == []
    assert r.json()["skipped_unsafe"]["users"] == 1 and r.json()["skipped_unsafe"]["auth_local_credentials"] == 2
    assert lx.sign_in(lx.remote(), "noa", GOOD2).status_code == 401
