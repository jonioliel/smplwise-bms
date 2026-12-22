"""PAGE-ACCESS-2770 - the independent review of the page and recorder choice (docs/changes/PAGE-ACCESS-2770-CONTRACT.md).

Each test states what the contract promises and fails while the promise is broken. The world and the people are those of
test_page_access_sweep_2770 (`shut`: one recorder closed, `view`: one saved view, `norec`: every page but the recordings, `free`: no choice)."""
from __future__ import annotations

import json
from typing import Any

import pytest
from conftest import as_user
from test_page_access_2770 import EVENTS, EXPORTS, FULL, PLAYBACK, SHUT, URL, WALL, _put
from test_page_access_sweep_2770 import API, CLOSED, _p, _read, _row, _seed
from test_rbac_camera_scope import _binding, _settings, _world

from smplwise.db import Database, bump_permission_revision, now_iso
from smplwise.services import page_access as pa
from smplwise.services.access import camera_allowed


@pytest.fixture()
def own(tmp_path) -> dict[str, Any]:
    return _seed(_world(_settings(tmp_path)))


# ---------------------------------------------------------------- 1. "add permission", then "clear"

def test_clearing_a_choice_does_not_open_what_his_role_keeps_closed(own):
    """`clear` goes "back to the role's choice". The role's choice closes the second recorder and so did his own: nobody ever opened its
    recordings to him."""
    w, c, cam = own, own["c"], own["cams"]["cam3"]
    lines = {"mode": "list", "all": FULL, "each": {w["main"]: FULL, CLOSED: SHUT, "other": FULL}}
    c.get(f"{API}/me", headers=as_user("dana"))
    _binding(w["settings"], "dana", "viewer", "installation", "*")
    assert _put(c, "viewer", {"mode": "perm"}, lines, kind="role").status_code == 200

    def reach() -> dict[str, bool]:
        with _read(w) as conn:
            return {p: camera_allowed(conn, _p("dana"), cam, p) for p in ("video.live", "video.playback")}

    shut = {"video.live": False, "video.playback": False}
    assert reach() == shut
    assert _put(c, "dev-dana", {"mode": "only", "open": [WALL, PLAYBACK]}, lines).status_code == 200
    r = c.post(f"{URL}/user/dev-dana/permissions", json={"pages": [PLAYBACK]})
    assert r.status_code == 200 and r.json()["added"] == ["video.playback"], r.text
    assert reach() == shut
    assert c.delete(f"{URL}/user/dev-dana").status_code == 200
    assert reach() == shut, "the recordings of a recorder that both choices kept closed"


# ---------------------------------------------------------------- 2. a backup from before the feature

def test_a_backup_from_before_the_feature_does_not_open_everybody(own, monkeypatch):
    """The same rule as the switch protection (backup.KEEP_WHEN_ABSENT): an archive that does not know the table must not empty it."""
    from smplwise.services import backup

    w, c = own, own["c"]
    with Database(w["settings"].db_path).connection() as conn:
        with monkeypatch.context() as m:
            m.setattr(backup, "ACCESS_TABLES", [t for t in backup.ACCESS_TABLES if t != "page_access"])
            made = backup.create(w["settings"], conn)
    live = f"{API}/media/live/{w['cams']['cam3']}"
    assert c.get(live, headers=as_user("shut")).status_code == 403
    r = c.post(f"{API}/backups/{made['name']}/restore", json={"mode": "replace", "scope": "project+access", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    with _read(w) as conn:
        left = {x[0] for x in conn.execute("SELECT subject_id FROM page_access").fetchall()}
        assert pa.limits(conn, _p("shut")) is not None, f"the restore dropped every choice (left: {left}): {r.text[:300]}"
    assert c.get(live, headers=as_user("shut")).status_code == 403


# ---------------------------------------------------------------- 3. the assigned view

def test_a_delegated_administrator_does_not_widen_a_limited_person(own):
    """Only somebody with full authority sets a choice, and it is audited on its subject. The content of the assigned view is the choice."""
    w, c, cams = own, own["c"], own["cams"]
    c.get(f"{API}/me", headers=as_user("deleg"))
    _binding(w["settings"], "deleg", "site_admin", "installation", "*")
    d = as_user("deleg")
    v = c.post(f"{API}/views", json={"name": "כניסה", "cameras": [cams["cam2"]], "shared": True}, headers=d)
    assert v.status_code == 201, v.text
    c.get(f"{API}/me", headers=as_user("guest"))
    _binding(w["settings"], "guest", "operator", "installation", "*")
    assert _put(c, "dev-guest", {"views": [v.json()["id"]]}).status_code == 200
    live = f"{API}/media/live/{cams['cam_far']}"
    assert c.get(live, headers=as_user("guest")).status_code == 403
    assert _put(c, "dev-guest", {"mode": "perm"}, revision=1, headers=d).status_code == 403, "he may not change the choice itself"
    c.put(f"{API}/views/{v.json()['id']}", json={"name": "כניסה", "cameras": [cams["cam2"], cams["cam_far"]], "shared": True}, headers=d)
    assert c.get(live, headers=as_user("guest")).status_code == 403, "the delegated administrator opened a camera to a limited person"


def test_the_owner_of_a_personal_view_does_not_widen_a_limited_person(own):
    """The API accepts anybody's personal view as an assigned one; its owner needs no right at all to change it."""
    w, c, cams = own, own["c"], own["cams"]
    for u, role in (("peer", "operator"), ("guest", "operator")):
        c.get(f"{API}/me", headers=as_user(u))
        _binding(w["settings"], u, role, "installation", "*")
    v = c.post(f"{API}/views", json={"name": "שלי", "cameras": [cams["cam2"]]}, headers=as_user("peer")).json()
    r = _put(c, "dev-guest", {"views": [v["id"]]})
    if r.status_code == 422:
        return  # refused: closed
    c.put(f"{API}/views/{v['id']}", json={"name": "שלי", "cameras": [cams["cam2"], cams["cam_far"]]}, headers=as_user("peer"))
    assert c.get(f"{API}/media/live/{cams['cam_far']}", headers=as_user("guest")).status_code == 403


# ---------------------------------------------------------------- 4. an Arx-only user

def test_add_permission_to_a_local_user_leaves_no_orphan_role(own):
    """An Arx-only user holds one role. Either the button works for him, or it is refused before anything is written."""
    w, c, uid = own, own["c"], "l_guard"
    with Database(w["settings"].db_path).connection() as conn:
        _row(conn, "users", id=uid, username="guard", display_name="guard", source="local", active=1, first_seen_at=now_iso(), last_seen_at=now_iso())
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('bl', 'user', ?, 'viewer', 'installation', '*', 'allow', 1, 'test', ?)", (uid, now_iso()))
        bump_permission_revision(conn)
    assert _put(c, uid, {"mode": "only", "open": [WALL, PLAYBACK]}).status_code == 200
    assert c.get(f"{URL}/user/{uid}").json()["can_add_permission"] in (True, False)
    r = c.post(f"{URL}/user/{uid}/permissions", json={"pages": [PLAYBACK]})
    with _read(w) as conn:
        roles = [x["name_he"] for x in conn.execute("SELECT name_he FROM custom_roles WHERE id LIKE 'custom-%' AND deleted_at IS NULL").fetchall()]
        extra = conn.execute("SELECT extra_role_id FROM page_access WHERE subject_id = ?", (uid,)).fetchone()[0]
    assert r.status_code == 200 or (roles == [] and not extra), (r.status_code, r.json().get("code"), roles, extra)


# ---------------------------------------------------------------- 5. "add permission": where, and to whom

def _saved_only(w: dict[str, Any], user: str) -> None:
    assert _put(w["c"], f"dev-{user}", {"mode": "only", "open": [WALL, PLAYBACK]}).status_code == 200


def test_add_permission_does_not_widen_the_place_of_the_cameras(own):
    """Decision 8: "in the places where he is already bound, and never silently wider". He watches the cameras of one floor and opens doors
    everywhere; the recordings of the other floors are not a place he had."""
    w, c, cam = own, own["c"], own["cams"]["cam3"]
    c.get(f"{API}/me", headers=as_user("dana"))
    _binding(w["settings"], "dana", "viewer", "floor", w["floor2"])
    _binding(w["settings"], "dana", "door_opener", "installation", "*")
    _saved_only(w, "dana")
    with _read(w) as conn:
        assert not any(camera_allowed(conn, _p("dana"), cam, p) for p in ("video.live", "events.read", "video.playback"))
    r = c.post(f"{URL}/user/dev-dana/permissions", json={"pages": [PLAYBACK]})
    with _read(w) as conn:
        assert not camera_allowed(conn, _p("dana"), cam, "video.playback"), (r.status_code, r.json(), "the recordings of a camera of another floor")


def test_add_permission_to_one_person_gives_nothing_to_another(own):
    """The role the button made is an ordinary role: once somebody else holds it too, a second press must not change what HE may do."""
    w, c = own, own["c"]
    for u in ("dana", "eli"):
        c.get(f"{API}/me", headers=as_user(u))
        _binding(w["settings"], u, "viewer", "installation", "*")
    _saved_only(w, "dana")
    assert c.post(f"{URL}/user/dev-dana/permissions", json={"pages": [PLAYBACK]}).status_code == 200
    with _read(w) as conn:
        extra = conn.execute("SELECT extra_role_id FROM page_access WHERE subject_id = 'dev-dana'").fetchone()[0]
    _binding(w["settings"], "eli", extra, "installation", "*")
    now = c.get(f"{URL}/user/dev-dana").json()["revision"]
    assert _put(c, "dev-dana", {"mode": "only", "open": [WALL, PLAYBACK, EXPORTS]}, revision=now).status_code == 200
    with _read(w) as conn:
        assert not camera_allowed(conn, _p("eli"), w["cams"]["cam2"], "video.export")
    r = c.post(f"{URL}/user/dev-dana/permissions", json={"pages": [EXPORTS]})
    with _read(w) as conn:
        assert not camera_allowed(conn, _p("eli"), w["cams"]["cam2"], "video.export"), (r.status_code, r.json())


# ---------------------------------------------------------------- 6. an old editor window

def test_a_window_opened_before_a_clear_does_not_overwrite_the_new_choice(own):
    """The revision tells an old editor window that the choice changed. After a clear the numbers start again."""
    c, sid = own["c"], "dev-free"
    first = _put(c, sid, {"mode": "only", "open": [WALL]})  # two windows are open on this revision
    assert first.status_code == 200
    assert c.delete(f"{URL}/user/{sid}").status_code == 200
    assert _put(c, sid, {"mode": "only", "open": [EVENTS]}).status_code == 200  # somebody else's new choice
    r = _put(c, sid, {"mode": "perm"}, revision=first.json()["revision"])  # the old window
    assert r.status_code == 409, (r.status_code, "the old window opened everything again")


# ---------------------------------------------------------------- 7. load

def test_a_limit_to_saved_views_is_not_read_again_for_every_camera(own, monkeypatch):
    w, seen, real = own, [], pa.view_cameras
    monkeypatch.setattr(pa, "view_cameras", lambda conn, views: seen.append(1) or real(conn, views))

    def reads() -> int:
        seen.clear()
        assert w["c"].get(f"{API}/cameras", headers=as_user("view")).status_code == 200
        return len(seen)

    before = reads()
    with Database(w["settings"].db_path).connection() as conn:
        ids = [f"cx{i:03d}" for i in range(40)]
        for i, cid in enumerate(ids):
            _row(conn, "cameras", id=cid, recorder_id=w["main"], channel=100 + i, alias=cid, enabled=1, created_at=now_iso(), updated_at=now_iso())
        conn.execute("UPDATE saved_views SET cameras_json = ? WHERE id = 'vown'", (json.dumps([w["cams"]["cam2"], *ids]),))
    assert reads() <= before + 2, f"{before} reads of the assigned views with a few cameras, {len(seen)} with 40 more"


def test_made_up_recorder_names_do_not_fill_the_audit_log(own):
    """One audit row per person and route per minute (page_access.AUDIT_EVERY_S): a limited person's own requests must not flood the log."""
    c, h = own["c"], as_user("shut")

    def rows() -> int:
        with _read(own) as conn:
            return conn.execute("SELECT COUNT(*) FROM audit_log WHERE actor_user_id = 'dev-shut' AND reason = 'recorder_closed'").fetchone()[0]

    before = rows()
    for i in range(30):
        assert c.get(f"{API}/events", params={"recorder_id": f"made-up-{i}"}, headers=h).status_code == 403
    assert rows() - before <= 5, rows() - before
