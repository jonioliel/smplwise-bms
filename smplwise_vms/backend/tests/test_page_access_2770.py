"""PAGE-ACCESS-2770: the page and recorder choice (docs/changes/PAGE-ACCESS-2770-CONTRACT.md).

1. The rule itself: modes, withdrawn permissions, recorder lines, a damaged row.
2. The decision: a user's row replaces the roles' rows; a role's row narrows that role alone; a deny is never weakened; a system
   administrator is never limited; the batched camera scope and the single decision never disagree.
3. Every camera-bearing resource of test_rbac_camera_scope, asked by a person whose recorder list closes one recorder and by one limited to
   a saved view, behaves exactly as for an explicit deny on that camera.
4. The route gate, /me, the live sockets' signal.
5. The API: who may write, validation, revision, audit, "add permission", clearing."""
from __future__ import annotations

import itertools
import json
from typing import Any

import pytest
from conftest import as_user
from fastapi.testclient import TestClient
from test_rbac_camera_scope import RESOURCES, _binding, _settings, _world

from smplwise.db import Database, bump_permission_revision, new_id, now_iso
from smplwise.rbac import INSTALLATION, Principal, admin_count, authorize, effective_permissions, permissions_anywhere, permissions_fingerprint
from smplwise.services import page_access as pa
from smplwise.services import page_routes
from smplwise.services.access import camera_scope, denied_cameras

FULL = {"live": True, "rec": True, "exp": True}
SHUT = {"live": False, "rec": False, "exp": False}
WALL, VIEWS, EVENTS, PLAYBACK, EXPORTS = "#/live/wall", "#/live/views", "#/investigate/events", "#/investigate/playback", "#/investigate/exports"
RECORDINGS = ["#/investigate/playback", "#/investigate/playback/sync", "#/investigate/floors/f0/history", "#/investigate/exports"]


def _p(user: str) -> Principal:
    return Principal(f"dev-{user}", user, user, "dev")


def _choose(settings: Any, kind: str, sid: str, *, mode: str = "perm", open: list[str] = (), closed: list[str] = (), home: str = "", views: list[str] = (),
            all: dict[str, bool] = FULL, each: dict[str, dict[str, bool]] | None = None) -> None:
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT OR REPLACE INTO page_access(subject_kind, subject_id, mode, open_json, closed_json, home, views_json, rec_mode, rec_all_json, rec_each_json, "
                     "updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,'test')",
                     (kind, sid, mode, json.dumps(list(open)), json.dumps(list(closed)), home, json.dumps(list(views)), "all" if each is None else "list",
                      json.dumps(all), json.dumps(each or {}), now_iso()))
        bump_permission_revision(conn)


def _second_recorder(settings: Any, camera_id: str, rid: str = "nvr-2") -> None:
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT OR IGNORE INTO recorders(id, name, created_at) VALUES (?, 'מקליט שני', ?)", (rid, now_iso()))
        conn.execute("UPDATE cameras SET recorder_id = ? WHERE id = ?", (rid, camera_id))


def _first_recorder(settings: Any, camera_id: str) -> str:
    with Database(settings.db_path).connection(mode="read") as conn:
        return conn.execute("SELECT recorder_id FROM cameras WHERE id = ?", (camera_id,)).fetchone()[0]


@pytest.fixture(scope="module")
def world(tmp_path_factory) -> dict[str, Any]:
    w = _world(_settings(tmp_path_factory.mktemp("pageaccess")))
    _second_recorder(w["settings"], w["cams"]["cam3"])
    w["main"] = _first_recorder(w["settings"], w["cams"]["cam2"])
    return w


def _read(w: dict[str, Any]):
    return Database(w["settings"].db_path).connection(mode="read")


# ---------------------------------------------------------------- 1. the rule

def _parse(mode: str = "perm", open: list[str] = (), closed: list[str] = (), views: list[str] = (), rec: str = "all", all: dict = FULL, each: dict | None = None) -> pa.Choice:
    return pa._parse("user", "u", mode, json.dumps(list(open)), json.dumps(list(closed)), "", json.dumps(list(views)), rec, json.dumps(all), json.dumps(each or {}))


def test_modes_and_a_new_page():
    pages = set(page_routes.catalogue().pages)
    assert _parse().pages == pages
    assert _parse("only", open=[WALL]).pages == {WALL}
    assert _parse("except", closed=RECORDINGS).pages == pages - set(RECORDINGS)
    # a page added in a later version: closed under "only", open under "except" (decision 10)
    assert not _parse("only", open=[WALL]).page_open("#/new/page") and _parse("except", closed=RECORDINGS).page_open("#/new/page")


def test_without_recordings_takes_playback_and_export_everywhere():
    c = _parse("except", closed=RECORDINGS)
    assert {"video.playback", "video.export"} <= c.withdrawn and "video.live" not in c.withdrawn and "events.read" not in c.withdrawn
    assert "video.playback" not in _parse("except", closed=[EXPORTS]).withdrawn and "video.export" in _parse("except", closed=[EXPORTS]).withdrawn


def test_live_only_keeps_what_the_wall_itself_asks_and_nothing_else():
    c = _parse("only", open=[WALL])
    # the camera list is judged by map.read (routers/cameras.py): the wall keeps it, the map's own routes are closed by the route gate
    assert not {"video.live", "map.read"} & c.withdrawn
    assert {"video.playback", "video.export", "events.read", "access.read", "system.configure", "rbac.assign", "nvr.configure"} <= c.withdrawn


def test_recorder_lines():
    c = _parse(rec="list", each={"nvr-1": {"live": True, "rec": True, "exp": False}, "nvr-2": SHUT, "other": {"live": True}})
    assert c.camera_open("nvr-1", "video.live", False) and c.camera_open("nvr-1", "video.playback", False) and not c.camera_open("nvr-1", "video.export", False)
    assert c.camera_open("nvr-1", "events.read", False) and not c.camera_open("nvr-2", "events.read", False)
    assert c.camera_open(pa.STANDALONE, "video.live", False) and not c.camera_open(None, "video.playback", False)
    assert not c.camera_open("nvr-3", "video.live", False), "a recorder nobody decided about is closed (decision 7)"
    assert "video.export" in c.withdrawn and "video.playback" not in c.withdrawn
    assert _parse().camera_open("nvr-9", "video.export", False), "all recorders: a new one is included"
    assert pa._rights({"live": True, "exp": True}) == {"live"}, "an export without its recordings is no right"


@pytest.mark.parametrize("bad", ({"open_json": "{"}, {"open_json": '{"a":1}'}, {"rec_each": "[]"}, {"mode": "whatever"}, {"rec_all": "x"}))
def test_a_damaged_row_opens_nothing(bad):
    row = {"mode": "perm", "open_json": "[]", "closed_json": "[]", "home": "", "views_json": "[]", "rec_mode": "all", "rec_all": json.dumps(FULL), "rec_each": "{}", **bad}
    c = pa._parse("user", "u", *row.values())
    assert not c.pages and not c.camera_open("nvr-1", "video.live", True) and "video.live" in c.withdrawn


# ---------------------------------------------------------------- 2. the decision

def test_a_role_choice_narrows_that_role_alone_and_the_users_own_replaces_it(world):
    w, c, cams = world, world["c"], world["cams"]
    c.get("/api/v1/me", headers=as_user("both"))
    _binding(w["settings"], "both", "viewer", "installation", "*")
    _choose(w["settings"], "role", "viewer", mode="only", open=[WALL])
    try:
        with _read(w) as conn:
            assert authorize(conn, _p("both"), "video.live", INSTALLATION).allowed
            d = authorize(conn, _p("both"), "calendar.view", INSTALLATION)
            assert not d.allowed and d.reason == "page_closed" and d.role_id == "viewer"
            assert pa.open_pages(conn, _p("both")) == {WALL}
        _binding(w["settings"], "both", "door_opener", "installation", "*")
        with _read(w) as conn:
            assert authorize(conn, _p("both"), "access.doors.open", INSTALLATION).allowed, "a role without a choice is not narrowed by another role's"
            assert not authorize(conn, _p("both"), "calendar.view", INSTALLATION).allowed
        _choose(w["settings"], "user", "dev-both")  # his own: everything by permission
        with _read(w) as conn:
            assert authorize(conn, _p("both"), "calendar.view", INSTALLATION).allowed and pa.me_block(conn, _p("both"))["open"] is None
        _choose(w["settings"], "user", "dev-both", mode="only", open=["#/explore/floors/f0"])
        with _read(w) as conn:
            assert authorize(conn, _p("both"), "map.read", INSTALLATION).allowed and not authorize(conn, _p("both"), "calendar.view", INSTALLATION).allowed
            assert not authorize(conn, _p("both"), "access.doors.open", INSTALLATION).allowed, "his own choice covers every role"
    finally:
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("DELETE FROM page_access")
    assert c.get(f"/api/v1/media/live/{cams['cam2']}", headers=as_user("both")).status_code == 200


def test_the_choice_never_grants_and_never_weakens_a_deny(world):
    w = world
    w["c"].get("/api/v1/me", headers=as_user("deny"))
    _binding(w["settings"], "deny", "viewer", "installation", "*")
    _binding(w["settings"], "deny", "viewer", "camera", w["cams"]["cam2"], effect="deny")
    _choose(w["settings"], "user", "dev-deny", mode="only", open=[WALL, EVENTS])
    with _read(w) as conn:
        assert not authorize(conn, _p("deny"), "events.read", INSTALLATION).allowed, "the viewer has no events.read: choosing the page gives nothing"
        assert authorize(conn, _p("deny"), "video.live", ("camera", w["cams"]["cam2"])).reason == "explicit_deny"
        assert authorize(conn, _p("deny"), "map.read", ("camera", w["cams"]["cam2"])).reason == "explicit_deny", "a withdrawn permission's deny still bites"
    # a choice that sits on the role of a DENY binding changes nothing about the deny
    _choose(w["settings"], "role", "viewer", mode="only", open=[EVENTS])
    _choose(w["settings"], "user", "dev-deny")
    with _read(w) as conn:
        assert authorize(conn, _p("deny"), "video.live", ("camera", w["cams"]["cam2"])).reason == "explicit_deny"
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("DELETE FROM page_access")


def test_a_system_administrator_is_never_limited(world):
    w = world
    _choose(w["settings"], "user", "dev-joni", mode="only", open=[WALL], each={})
    _choose(w["settings"], "role", "system_admin", mode="only", open=[WALL], each={})
    try:
        with _read(w) as conn:
            assert pa.limits(conn, _p("joni")) is None and authorize(conn, _p("joni"), "system.configure", INSTALLATION).allowed
            assert camera_scope(conn, _p("joni"), "video.live").everything and admin_count(conn) == 1
        assert w["c"].get("/api/v1/me").json()["page_access"] is None
    finally:
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("DELETE FROM page_access")


def _views(settings: Any, cams: list[str]) -> str:
    vid = new_id()
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO saved_views(id, name, cameras_json, cols, rows, shared, kiosk, owner_user_id, owner_username, created_at, updated_at) VALUES (?,'לובי',?,2,2,0,0,'dev-joni','joni',?,?)",
                     (vid, json.dumps(cams), now_iso(), now_iso()))
    return vid


def test_the_batched_scope_and_the_single_decision_never_disagree(world):
    """Every combination of place, deny, recorder list, view limit and page mode, for the four kinds of camera permission."""
    w, cams = world, world["cams"]
    c = w["c"]
    vid = _views(w["settings"], [cams["cam2"], cams["cam3"]])
    places = {"all": ("installation", "*"), "site": ("site", w["site"]), "floor": ("floor", w["floor3"])}
    lists = {"none": None, "main": {w["main"]: FULL}, "live2": {w["main"]: SHUT, "nvr-2": {"live": True}}, "empty": {}}
    n = 0
    for (pk, place), deny, (lk, each), view, mode, on in itertools.product(places.items(), (False, True), lists.items(), (False, True), ("perm", "norec", "wall"), ("user", "role")):
        user = f"x{n}"
        n += 1
        c.get("/api/v1/me", headers=as_user(user)) if n == 1 else None
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("INSERT OR IGNORE INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at) VALUES (?,?,?,'dev',1,?,?)", (f"dev-{user}", user, user, now_iso(), now_iso()))
        _binding(w["settings"], user, "operator", *place)
        if deny:
            _binding(w["settings"], user, "viewer", "camera", cams["cam_split"], effect="deny")
        kw = {"perm": {}, "norec": {"mode": "except", "closed": RECORDINGS}, "wall": {"mode": "only", "open": [WALL]}}[mode]
        _choose(w["settings"], on, f"dev-{user}" if on == "user" else "operator", views=[vid] if view else [], each=each, **kw)
        with _read(w) as conn:
            for perm in ("video.live", "video.playback", "video.export", "events.read"):
                scope = camera_scope(conn, _p(user), perm)
                for cid in cams.values():
                    d = authorize(conn, _p(user), perm, ("camera", cid))
                    assert scope.allows(cid) is d.allowed, (user, pk, deny, lk, view, mode, on, perm, cid, d.reason)
                    assert (perm in effective_permissions(conn, _p(user), ("camera", cid))) is d.allowed
                    raw = camera_scope(conn, _p(user), perm, limited=False)
                    assert not (scope.allows(cid) and not raw.allows(cid)), "the choice only narrows"
                    if raw.allows(cid) and not scope.allows(cid):
                        assert cid in denied_cameras(conn, _p(user), perm), "a closed camera is reported like a denied one"
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("DELETE FROM page_access")


def test_admin_count_and_the_fingerprint_follow_the_choice(tmp_path):
    w = _world(_settings(tmp_path))
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('roles_only', 'תפקידים', '[\"rbac.roles.manage\"]', ?, ?)", (now_iso(), now_iso()))
    w["c"].get("/api/v1/me", headers=as_user("second"))
    _binding(w["settings"], "second", "roles_only", "installation", "*")
    with _read(w) as conn:
        assert admin_count(conn) == 2
        before = permissions_fingerprint(conn, _p("second"))
    _choose(w["settings"], "user", "dev-second", mode="only", open=[WALL])
    with _read(w) as conn:
        assert admin_count(conn) == 1 and permissions_fingerprint(conn, _p("second")) != before


# ---------------------------------------------------------------- 3. every camera-bearing resource

@pytest.fixture(scope="module")
def limited(world) -> dict[str, dict[str, str]]:
    """recorder: an operator of the whole installation whose list leaves out cam3's recorder. everything_but_view: the same reach by a view."""
    w, c, cams = world, world["c"], world["cams"]
    c.post("/api/v1/views", json={"name": "כל המצלמות", "cameras": list(cams.values()), "cols": 3, "rows": 2, "shared": True})
    for user in ("reclist", "viewonly"):
        c.get("/api/v1/me", headers=as_user(user))
        _binding(w["settings"], user, "operator", "installation", "*")
    _choose(w["settings"], "user", "dev-reclist", each={w["main"]: FULL, "other": FULL})
    _choose(w["settings"], "user", "dev-viewonly", views=[_views(w["settings"], [v for k, v in cams.items() if k != "cam3"])])
    return {"reclist": as_user("reclist"), "viewonly": as_user("viewonly")}


@pytest.mark.parametrize("persona", ("reclist", "viewonly"))
@pytest.mark.parametrize("name,check", RESOURCES, ids=[n for n, _ in RESOURCES])
def test_every_camera_resource_is_closed_by_the_choice(world, limited, persona, name, check):
    if persona == "viewonly" and name == "saved views":
        pytest.skip("a person limited to saved views is offered those alone: test_assigned_views_are_the_only_shared_ones_listed")
    check(_UnknownCameraIsClosed(world["c"]), dict(limited[persona]), world, world["cams"], True)


class _UnknownCameraIsClosed:
    """An installation-wide reader is told 404 for a camera that does not exist; a limited one 403, the answer of a closed camera (no line
    names it, and he is not told which of the two it is). Everything else is the client itself."""

    def __init__(self, client: TestClient):
        self._client = client

    def __getattr__(self, name: str) -> Any:
        return getattr(self._client, name)

    def get(self, url: str, **kw: Any) -> Any:
        r = self._client.get(url, **kw)
        if "/no-such-camera/" in url:
            assert r.status_code == 403
            r.status_code = 404
        return r


# ---------------------------------------------------------------- 4. the route gate and /me

def _person(w: dict[str, Any], user: str, role: str = "operator", **choice: Any) -> dict[str, str]:
    w["c"].get("/api/v1/me", headers=as_user(user))
    _binding(w["settings"], user, role, "installation", "*")
    _choose(w["settings"], "user", f"dev-{user}", **choice)
    return as_user(user)


def test_the_route_gate_separates_pages_that_share_a_permission(world):
    w, c = world, world["c"]
    h = _person(w, "gate", mode="only", open=[EVENTS], home=EVENTS)
    assert c.get("/api/v1/events", headers=h).status_code == 200
    r = c.get("/api/v1/views", headers=h)
    assert r.status_code == 403 and r.json()["code"] == "page_closed" and VIEWS in r.json()["details"]["pages"]
    assert c.get("/api/v1/me", headers=h).status_code == 200 and c.get("/api/v1/me/prefs", headers=h).status_code == 200
    with _read(w) as conn:
        rows = conn.execute("SELECT reason, resource_id FROM audit_log WHERE action = 'page_access.refused' AND actor_user_id = 'dev-gate'").fetchall()
    assert [r["reason"] for r in rows].count("page_closed") >= 1


def test_a_route_without_a_rule_is_refused_to_a_limited_person(world, monkeypatch):
    w, c = world, world["c"]
    h = _person(w, "unmapped", mode="only", open=[WALL])
    monkeypatch.setattr(page_routes, "rule_for", lambda *a, **k: None)
    assert c.get("/api/v1/cameras", headers=h).status_code == 403 and c.get("/api/v1/cameras").status_code == 200


def test_me_names_the_open_pages(world):
    w, c, cams = world, world["c"], world["cams"]
    system = next(h for h, p in page_routes.catalogue().pages.items() if p.needs == ("system.configure",))
    h = _person(w, "mepages", mode="only", open=[WALL, EVENTS, system], home=EVENTS, each={w["main"]: {"live": True}})
    me = c.get("/api/v1/me", headers=h).json()
    assert me["page_access"] == {"open": sorted([WALL, EVENTS]), "home": EVENTS, "recordings": False, "views": None, "sources_limited": True}, "a chosen page without its permission is not open"
    assert "video.live" in me["permissions_any"] and not {"video.playback", "video.export", "calendar.view"} & set(me["permissions_any"])
    assert c.get(f"/api/v1/media/live/{cams['cam2']}", headers=h).status_code == 200 and c.get(f"/api/v1/media/live/{cams['cam3']}", headers=h).status_code == 403
    h2 = _person(w, "noview", views=["gone"])
    assert c.get("/api/v1/cameras", headers=h2).json()["cameras"] == [], "every assigned view was deleted: no camera, never every camera"


def test_assigned_views_are_the_only_shared_ones_listed(world):
    w, c, cams = world, world["c"], world["cams"]
    shared = c.post("/api/v1/views", json={"name": "משותפת", "cameras": [cams["cam_far"]], "shared": True}).json()["id"]
    private = _views(w["settings"], [cams["cam2"]])
    h = _person(w, "viewer1", "viewer", mode="only", open=[VIEWS], home=VIEWS, views=[private])
    got = c.get("/api/v1/views", headers=h).json()["views"]
    assert [v["id"] for v in got] == [private] and got[0]["cameras"] == [cams["cam2"]]
    assert {x["id"] for x in c.get("/api/v1/cameras", headers=h).json()["cameras"]} == {cams["cam2"]}
    assert shared in {v["id"] for v in c.get("/api/v1/views").json()["views"]}


# ---------------------------------------------------------------- 5. the API

URL = "/api/v1/access/page-access"


def _put(c: TestClient, sid: str, access: dict[str, Any], recorders: dict[str, Any] | None = None, revision: int = 0, kind: str = "user", headers: dict[str, str] | None = None):
    body = {"access": {"mode": "perm", "open": [], "closed": [], "home": "", "views": [], **access}, "recorders": recorders or {"mode": "all", "all": FULL, "each": {}}, "revision": revision}
    return c.put(f"{URL}/{kind}/{sid}", json=body, headers=headers or {})


@pytest.fixture()
def fresh(tmp_path) -> dict[str, Any]:
    w = _world(_settings(tmp_path))
    _second_recorder(w["settings"], w["cams"]["cam3"])
    w["main"] = _first_recorder(w["settings"], w["cams"]["cam2"])
    for user, role in (("dana", "viewer"), ("site", "site_admin")):
        w["c"].get("/api/v1/me", headers=as_user(user))
        _binding(w["settings"], user, role, "site" if user == "dana" else "installation", w["site"] if user == "dana" else "*")
    return w


def test_read_save_conflict_and_clear(fresh):
    w, c = fresh, fresh["c"]
    d = c.get(f"{URL}/user/dev-dana").json()
    assert d["own"] is False and d["access"]["mode"] == "perm" and d["revision"] == 0 and d["can_edit"] and d["new_pages"] == []
    assert {s["id"]: (s["cameras"], s["in_place"]) for s in d["sources"]} == {w["main"]: (4, 2), "nvr-2": (1, 1), "other": (0, 0)}
    assert "video.live" in d["permissions_any"] and d["permissions_installation"] == [] and d["subject"]["roles"][0]["id"] == "viewer"
    r = _put(c, "dev-dana", {"mode": "only", "open": [WALL, EVENTS], "home": WALL}, {"mode": "list", "all": FULL, "each": {w["main"]: {"live": True, "rec": False, "exp": False}}})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["own"] and d["access"]["open"] == sorted([WALL, EVENTS]) and d["recorders"]["each"][w["main"]] == {"live": True, "rec": False, "exp": False} and d["revision"] > 0
    assert _put(c, "dev-dana", {"mode": "perm"}).json()["code"] == "stale_revision"
    assert {(s["kind"], s["id"], s["mode"], s["open"], s["recordings"]) for s in c.get(URL).json()["subjects"]} == {("user", "dev-dana", "only", 2, False)}
    with Database(w["settings"].db_path).connection() as conn:  # a recorder and a page that came after the choice
        conn.execute("INSERT INTO recorders(id, name, created_at) VALUES ('nvr-3', 'חדש', ?)", (now_iso(),))
        conn.execute("UPDATE page_access SET decided_pages_json = ?", (json.dumps([h for h in page_routes.catalogue().pages if h != "#/live/shift"]),))
    d = c.get(f"{URL}/user/dev-dana").json()
    assert d["new_recorders"] == ["nvr-3"] and d["new_pages"] == ["#/live/shift"]
    with _read(w) as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'page_access.save' AND decision = 'allowed'").fetchone()
        assert json.loads(row[0])["before"] is None and json.loads(row[0])["after"]["open"] == sorted([WALL, EVENTS])
    assert c.delete(f"{URL}/user/dev-dana").json()["own"] is False and c.get(URL).json()["subjects"] == []


@pytest.mark.parametrize("access,recorders,field", (
    ({"mode": "only", "open": []}, None, "access.open"),
    ({"mode": "only", "open": ["#/no/such"]}, None, "access.open"),
    ({"mode": "only", "open": [WALL], "home": EVENTS}, None, "access.home"),
    ({"mode": "except", "closed": [WALL], "home": WALL}, None, "access.home"),
    ({"mode": "only", "open": [VIEWS], "views": ["no-such"]}, None, "access.views"),
    ({"mode": "perm"}, {"mode": "list", "all": FULL, "each": {"nvr-77": FULL}}, "recorders.each"),
))
def test_a_wrong_choice_names_its_field(fresh, access, recorders, field):
    r = _put(fresh["c"], "dev-dana", access, recorders)
    assert r.status_code == 422 and field in r.json()["details"]["fields"], r.text


def test_who_may_write(fresh):
    w, c = fresh, fresh["c"]
    ok = {"mode": "only", "open": [WALL]}
    assert _put(c, "dev-dana", ok, headers=as_user("dana")).status_code == 403
    assert _put(c, "dev-dana", ok, headers=as_user("site")).status_code == 403, "a delegated administrator has no full authority"
    assert c.get(f"{URL}/user/dev-dana", headers=as_user("dana")).status_code == 403
    assert _put(c, "dev-joni", ok).json()["code"] == "page_access_own"
    c.get("/api/v1/me", headers=as_user("adm2"))
    _binding(w["settings"], "adm2", "system_admin", "installation", "*")
    assert _put(c, "dev-adm2", ok).json()["code"] == "page_access_admin" and _put(c, "system_admin", ok, kind="role").json()["code"] == "page_access_admin"
    assert _put(c, "nobody", ok).status_code == 404 and _put(c, "no-role", ok, kind="role").status_code == 404
    # full authority through a custom role, limited himself: he cannot open what was closed to him, nor set anything for others
    with Database(w["settings"].db_path).connection() as conn:
        perms = ["rbac.assign", "rbac.roles.manage", "identity.directory.read"]
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('boss', 'אחראי', ?, ?, ?)", (json.dumps(perms), now_iso(), now_iso()))
        bump_permission_revision(conn)  # the custom roles are cached per revision
    c.get("/api/v1/me", headers=as_user("boss"))
    _binding(w["settings"], "boss", "boss", "installation", "*")
    assert _put(c, "dev-dana", ok, headers=as_user("boss")).status_code == 200
    _choose(w["settings"], "user", "dev-boss", mode="except", closed=RECORDINGS)
    assert _put(c, "dev-dana", {"mode": "perm"}, revision=1, headers=as_user("boss")).json()["code"] == "page_access_limited_actor"
    assert c.delete(f"{URL}/user/dev-boss", headers=as_user("boss")).status_code == 403


def test_a_limited_person_hands_out_no_access(fresh):
    """Whoever is limited - by his own row or by his role's - gives nobody access by any road: a role on a second binding carries no choice,
    so he could give himself or another one everything that was closed to him."""
    w, c = fresh, fresh["c"]
    with Database(w["settings"].db_path).connection() as conn:
        perms = ["rbac.assign", "rbac.roles.manage", "identity.directory.read"]
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('boss', 'אחראי', ?, ?, ?)", (json.dumps(perms), now_iso(), now_iso()))
        bump_permission_revision(conn)
    c.get("/api/v1/me", headers=as_user("boss"))
    _binding(w["settings"], "boss", "boss", "installation", "*")
    gid = c.post("/api/v1/access/groups", json={"name": "צוות"}).json()["id"]

    def rev() -> int:
        return next(g["revision"] for g in c.get("/api/v1/access/groups").json()["groups"] if g["id"] == gid)

    def roads(user: str) -> dict[str, int]:
        h = as_user(user)
        bind = {"role_id": "viewer", "scope_type": "site", "scope_id": w["site"], "effect": "allow"}
        return {"bind": c.post("/api/v1/access/bindings", json={"subject_kind": "user", "subject_id": "dev-dana", **bind}, headers=h).status_code,
                "bulk": c.post("/api/v1/access/bindings/bulk", json={"items": [{"subject_kind": "user", "subject_id": "dev-dana", **bind}]}, headers=h).status_code,
                "group binding": c.post(f"/api/v1/access/groups/{gid}/bindings", json={**bind, "revision": rev()}, headers=h).status_code,
                "group members": c.put(f"/api/v1/access/groups/{gid}/members", json={"user_ids": ["dev-dana"], "revision": rev()}, headers=h).status_code,
                "role": c.post("/api/v1/access/roles", json={"name": f"חדש {user}", "permissions": ["video.live"]}, headers=h).status_code}

    before = roads("boss")
    assert set(before.values()) <= {200, 201, 409}, before  # 409: the bulk road meets the binding the first road made
    for kind, sid, who in (("user", "dev-boss", "boss"), ("role", "boss", "boss"), ("role", "site_admin", "site")):
        _choose(w["settings"], kind, sid, mode="except", closed=RECORDINGS)
        assert set(roads(who).values()) == {403}, (kind, sid, roads(who))
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("DELETE FROM page_access")
            bump_permission_revision(conn)


def test_a_choice_that_closes_nothing_leaves_the_right_to_assign():
    assert not {"rbac.assign", "rbac.roles.manage"} & _parse("perm").withdrawn, "a home page alone limits nobody"
    for limited in (_parse("except", closed=[EXPORTS]), _parse(views=["v"]), _parse(rec="list", each={"nvr-1": FULL}), _parse(all={"live": True, "rec": True})):
        assert {"rbac.assign", "rbac.roles.manage"} <= limited.withdrawn


def test_a_role_on_one_floor_opens_no_recorder(world):
    """What names a recorder itself (its storage, its health) is a matter of the whole installation: a role without a choice that is bound to
    one floor does not open a recorder that the installation-wide role closes."""
    w = world
    w["c"].get("/api/v1/me", headers=as_user("floorplus"))
    _binding(w["settings"], "floorplus", "operator", "installation", "*")
    _binding(w["settings"], "floorplus", "viewer", "floor", w["floor2"])
    _choose(w["settings"], "role", "operator", each={w["main"]: FULL})
    try:
        with _read(w) as conn:
            assert pa.source_right(conn, _p("floorplus"), w["main"], "video.live") and not pa.source_right(conn, _p("floorplus"), "nvr-2", "video.live")
            assert "nvr-2" in pa.closed_recorders(conn, _p("floorplus"), "video.live")
    finally:
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("DELETE FROM page_access")


def test_an_installation_without_a_choice_pays_no_statement(world):
    """The question "is anybody limited at all" travels with the bindings, so a loop over 200 people asks nothing more (test_notify_fanout)."""
    w, seen = world, []
    w["c"].get("/api/v1/me", headers=as_user("free"))
    _binding(w["settings"], "free", "viewer", "installation", "*")
    with _read(w) as conn:
        conn.execute("SELECT 1 FROM page_access").fetchall()
        conn.set_trace_callback(seen.append)
        assert authorize(conn, _p("free"), "video.live", INSTALLATION).allowed
        conn.set_trace_callback(None)
    asked = [q for q in seen if "FROM page_access LIMIT 1" in q]
    assert seen and asked == [], asked


def test_add_permission_opens_the_chosen_pages_and_only_them(fresh):
    w, c = fresh, fresh["c"]
    url = f"{URL}/user/dev-dana/permissions"
    assert c.post(url, json={"pages": [EVENTS]}).json()["code"] == "page_not_open", "nothing is added before the choice is saved"
    assert _put(c, "dev-dana", {"mode": "only", "open": [WALL, EVENTS]}).status_code == 200
    assert c.get("/api/v1/events", headers=as_user("dana")).status_code == 403
    r = c.post(url, json={"pages": [EVENTS]})
    assert r.status_code == 200 and r.json()["added"] == ["events.read"], r.text
    h = as_user("dana")
    assert c.get("/api/v1/me", headers=h).json()["page_access"]["open"] == sorted([WALL, EVENTS])
    got = {e["id"] for e in c.get("/api/v1/events", headers=h).json()["events"]}
    assert got == {"e2", "e3"}, "on the person's own place, not the whole installation"
    assert c.post(url, json={"pages": [EVENTS]}).json()["code"] == "nothing_missing"
    binds = [b for b in c.get("/api/v1/access/bindings").json()["bindings"] if b["subject_id"] == "dev-dana"]
    assert {(b["scope_type"], b["scope_id"]) for b in binds} == {("site", w["site"])} and len(binds) == 2
    # a second page joins the same role
    d = c.get(f"{URL}/user/dev-dana").json()
    assert _put(c, "dev-dana", {"mode": "only", "open": [WALL, EVENTS, PLAYBACK]}, revision=d["revision"]).status_code == 200
    assert c.post(url, json={"pages": [PLAYBACK]}).json()["added"] == ["video.playback"]
    assert len([b for b in c.get("/api/v1/access/bindings").json()["bindings"] if b["subject_id"] == "dev-dana"]) == 2


def test_clearing_takes_back_what_the_button_gave(fresh):
    """As before the choice: the added role goes with it, unless somebody else holds it by now - then only this person's hold on it ends."""
    w, c = fresh, fresh["c"]
    def press(user: str) -> str:
        assert _put(c, f"dev-{user}", {"mode": "only", "open": [WALL, EVENTS]}).status_code == 200
        assert c.post(f"{URL}/user/dev-{user}/permissions", json={"pages": [EVENTS]}).status_code == 200
        with _read(w) as conn:
            return conn.execute("SELECT extra_role_id FROM page_access WHERE subject_id = ?", (f"dev-{user}",)).fetchone()[0]

    def holders(role: str) -> set[str]:
        return {b["subject_id"] for b in c.get("/api/v1/access/bindings").json()["bindings"] if b["role_id"] == role}

    def roles() -> set[str]:
        with _read(w) as conn:
            return {r[0] for r in conn.execute("SELECT id FROM custom_roles WHERE deleted_at IS NULL").fetchall()}

    role = press("dana")
    assert holders(role) == {"dev-dana"} and role in roles()
    assert c.delete(f"{URL}/user/dev-dana").status_code == 200
    assert holders(role) == set() and role not in roles()
    assert c.get("/api/v1/events", headers=as_user("dana")).status_code == 403
    role = press("dana")
    c.get("/api/v1/me", headers=as_user("eli"))
    _binding(w["settings"], "eli", role, "installation", "*")
    assert c.delete(f"{URL}/user/dev-dana").status_code == 200
    assert holders(role) == {"dev-eli"} and role in roles()


def test_every_page_can_be_given_its_permission():
    """The button works for every page that is not the system administrator's own: a custom role can hold what the page asks for."""
    from smplwise.services import rbac_admin

    assert sorted(h for h, p in page_routes.catalogue().pages.items() for x in (*p.needs[:1], *p.also_needs) if x not in rbac_admin.PERMISSION_LABELS) == []


def test_add_permission_never_guesses_a_place(fresh):
    """The missing permission has nothing to do with any role he holds, and his roles stand in two places: nothing is written, he is told."""
    w, c = fresh, fresh["c"]
    page = next(h for h, p in page_routes.catalogue().pages.items() if p.needs == ("cases.manage",))
    tickets = next(h for h, p in page_routes.catalogue().pages.items() if p.needs and p.needs[0].startswith("tickets.") and not p.installation_only)
    c.get("/api/v1/me", headers=as_user("two"))
    _binding(w["settings"], "two", "viewer", "floor", w["floor2"])
    _binding(w["settings"], "two", "door_opener", "installation", "*")
    assert _put(c, "dev-two", {"mode": "only", "open": [WALL, page, tickets]}).status_code == 200
    before = len(c.get("/api/v1/access/bindings").json()["bindings"])
    r = c.post(f"{URL}/user/dev-two/permissions", json={"pages": [tickets]})
    assert r.status_code == 409 and r.json()["code"] == "place_unclear", r.text
    assert len(c.get("/api/v1/access/bindings").json()["bindings"]) == before
    assert c.post(f"{URL}/user/dev-two/permissions", json={"pages": [page]}).status_code == 200  # a camera permission follows the cameras he watches
    added = [b for b in c.get("/api/v1/access/bindings").json()["bindings"] if b["subject_id"] == "dev-two" and b["role_id"].startswith("custom-")]
    assert [(b["scope_type"], b["scope_id"]) for b in added] == [("floor", w["floor2"])]


def test_an_added_permission_ends_with_the_role_it_follows(fresh):
    """A guest with a role until the end of the month: what the button adds beside it ends with it; when the role gets another end, so does the addition."""
    w, c = fresh, fresh["c"]
    c.get("/api/v1/me", headers=as_user("temp"))
    bid = _binding(w["settings"], "temp", "viewer", "site", w["site"])

    def ends(at: str | None) -> None:
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("UPDATE bindings SET expires_at = ? WHERE id = ?", (at, bid))

    def added() -> list[str | None]:
        with _read(w) as conn:
            return [r[0] for r in conn.execute("SELECT expires_at FROM bindings WHERE subject_id = 'dev-temp' AND revoked_at IS NULL AND role_id LIKE 'custom-%'").fetchall()]

    def press(*pages: str) -> None:
        d = c.get(f"{URL}/user/dev-temp").json()
        assert _put(c, "dev-temp", {"mode": "only", "open": [WALL, *pages]}, revision=d["revision"]).status_code == 200
        r = c.post(f"{URL}/user/dev-temp/permissions", json={"pages": [pages[-1]]})
        assert r.status_code == 200, r.text

    ends("2099-01-31T00:00:00Z")
    press(EVENTS)
    assert added() == ["2099-01-31T00:00:00Z"]
    ends("2099-03-31T00:00:00Z")
    press(EVENTS, PLAYBACK)
    assert added() == ["2099-03-31T00:00:00Z"]


def test_a_camera_that_leaves_an_assigned_view_is_closed_at_once(fresh):
    from smplwise.services import revocation

    c, cams = fresh["c"], fresh["cams"]
    v = c.post("/api/v1/views", json={"name": "לובי", "cameras": [cams["cam2"], cams["cam3"]], "shared": True}).json()["id"]
    assert _put(c, "dev-dana", {"views": [v]}).status_code == 200
    live = f"/api/v1/media/live/{cams['cam3']}"
    assert c.get(live, headers=as_user("dana")).status_code == 200
    before = revocation.generation("dev-dana")
    assert c.put(f"/api/v1/views/{v}", json={"name": "לובי", "cameras": [cams["cam2"]], "shared": True}).status_code == 200
    assert c.get(live, headers=as_user("dana")).status_code == 403 and revocation.generation("dev-dana") > before, "an open stream is judged again"
    before = revocation.generation("dev-dana")
    assert c.delete(f"/api/v1/views/{v}").status_code == 200
    assert c.get("/api/v1/cameras", headers=as_user("dana")).json()["cameras"] == [] and revocation.generation("dev-dana") > before


def test_add_permission_refusals(fresh):
    w, c = fresh, fresh["c"]
    _put(c, "viewer", {"mode": "only", "open": [WALL, EVENTS]}, kind="role")
    assert c.post(f"{URL}/role/viewer/permissions", json={"pages": [EVENTS]}).json()["code"] == "builtin_role"
    system = next(h for h, p in page_routes.catalogue().pages.items() if p.needs == ("system.configure",))
    _put(c, "dev-dana", {"mode": "only", "open": [WALL, system]})
    assert c.post(f"{URL}/user/dev-dana/permissions", json={"pages": [system]}).json()["code"] in ("system_page", "whole_installation_needed")
    whole = next((h for h, p in page_routes.catalogue().pages.items() if p.installation_only and p.needs and p.needs[0].startswith("access.")), None)
    if whole:
        d = c.get(f"{URL}/user/dev-dana").json()
        _put(c, "dev-dana", {"mode": "only", "open": [WALL, whole]}, revision=d["revision"])
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("UPDATE bindings SET role_id = 'tickets_view' WHERE subject_id = 'dev-dana'")
        assert c.post(f"{URL}/user/dev-dana/permissions", json={"pages": [whole]}).json()["code"] == "whole_installation_needed", "never silently wider than his place"


def test_a_saved_choice_ends_what_it_took_away(fresh):
    """The change is felt at once: a playback session of a recorder that was closed ends, and the open shell is told."""
    from smplwise.services import revocation

    c = fresh["c"]
    before = revocation.generation("dev-dana")
    fp = c.get("/api/v1/me", headers=as_user("dana")).json()["permissions_fingerprint"]
    assert _put(c, "dev-dana", {"mode": "only", "open": [WALL]}).status_code == 200
    assert revocation.generation("dev-dana") > before
    assert c.get(f"/api/v1/me?known={fp}", headers=as_user("dana")).json()["permissions_changed"] is True
    _put(c, "viewer", {"mode": "only", "open": [EVENTS]}, kind="role")
    assert revocation.generation("dev-dana") > before + 1, "a role's choice reaches everybody who holds the role"


def test_a_deleted_role_takes_its_choice_with_it(fresh):
    c = fresh["c"]
    rid = c.post("/api/v1/access/roles", json={"name": "זמני", "permissions": ["video.live", "map.read"]}).json()["id"]
    assert _put(c, rid, {"mode": "only", "open": [WALL]}, kind="role").status_code == 200
    assert c.delete(f"/api/v1/access/roles/{rid}").status_code == 200 and c.get(URL).json()["subjects"] == []


def test_a_backup_carries_the_choice():
    from smplwise.services import backup

    assert "page_access" in backup.ACCESS_TABLES, "a restore without it would open what was closed"


def test_permissions_anywhere_before_the_choice(world):
    w = world
    _person(w, "raw", "viewer", mode="only", open=[WALL])
    with _read(w) as conn:
        assert "calendar.view" in permissions_anywhere(conn, _p("raw"), limited=False) and "calendar.view" not in permissions_anywhere(conn, _p("raw"))
