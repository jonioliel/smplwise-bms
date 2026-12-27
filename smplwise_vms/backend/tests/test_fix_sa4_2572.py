"""FIX-SA4-2572: the fourth deep review of the security / admin area (docs/review/DEEP-REVIEW-2572-SECURITY-ADMIN.md), owner decisions =
the recommendations. Fakes only: no Home Assistant, NVR, go2rtc, WisKey or partner is contacted; every name and id is invented.

- SA4-01: an HA entity is placed on a floor only by an editor who holds placement.edit where it is now (an entity of another building:
  there; an entity placed nowhere: installation-wide) - audited 403 otherwise.
- SA4-02: cases.manage on one camera does not edit, close or delete a case holding items the caller cannot see; an item is removed
  only by a manager of its own camera.
- SA4-05: a partner token never reads departments its creator may not; a token whose creator is disabled or lost the permission is
  suspended (refused) and works again once the creator covers it; the create window is taken before the write.
- SA4-06: the cast relay's refusal counter is a sliding window.
- SA3-06 (server part): a door pulse without a check run is one per station per window."""
from __future__ import annotations

import datetime as dt
import time
from types import SimpleNamespace

import pytest
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database, now_iso
from smplwise.main import create_app
from smplwise.services import cast_relay as cr
from smplwise.services import wiskey_live_validation as lv
from smplwise.services.access_grants import principal_of
from smplwise.services.partner import core
from smplwise.services.tickets.ratelimit import ScopedRateLimiter

# the fixtures and helpers of the modules that own these surfaces (imported, not repeated)
from test_partner_api_113 import _client, _h, world  # noqa: F401  (pytest fixture)
from test_wiskey_live_validation_2390 import _pulse, env  # noqa: F401  (pytest fixture)

API = "/api/v1"


# ================================================================ SA4-01 - an entity anchor widens reach: the source is checked

def _publish(c: TestClient, floor_id: str) -> None:
    asset = c.post(f"{API}/floors/{floor_id}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}).json()
    v = c.post(f"{API}/floors/{floor_id}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert c.post(f"{API}/plan-versions/{v['id']}/publish").status_code == 200


def _place(c: TestClient, floor_id: str, entity_id: str, user: str | None = None):
    return c.post(f"{API}/floors/{floor_id}/anchors", json={"resource_type": "ha_entity", "resource_id": entity_id, "x": 0.5, "y": 0.5},
                  headers=as_user(user) if user else {})


@pytest.fixture()
def placement_world(settings):
    app = create_app(settings)
    c = TestClient(app)
    ids = seed_tree(c)  # building A: floor 2, floor 3
    site_b = c.post(f"{API}/sites", json={"name": "אתר ב"}).json()["id"]
    bld_b = c.post(f"{API}/sites/{site_b}/buildings", json={"name": "מבנה ב"}).json()["id"]
    ids["floor_b"] = c.post(f"{API}/buildings/{bld_b}/floors", json={"name": "קומה ב1", "level": 1}).json()["id"]
    for f in (ids["floor2"], ids["floor3"], ids["floor_b"]):
        _publish(c, f)
    now = now_iso()
    with app.state.db.connection() as conn:
        for eid, domain in (("light.b_hall", "light"), ("alarm_control_panel.b", "alarm_control_panel"), ("light.loose", "light"), ("light.a_lobby", "light")):
            conn.execute("INSERT INTO ha_entities(entity_id, name, domain, first_seen_at, updated_at) VALUES (?,?,?,?,?)", (eid, eid, domain, now, now))
    # the installation's administrator placed building B's devices on B's floor and one light on floor 2
    for eid in ("light.b_hall", "alarm_control_panel.b"):
        assert _place(c, ids["floor_b"], eid).status_code == 201
    assert _place(c, ids["floor2"], "light.a_lobby").status_code == 201
    return {"c": c, "app": app, "ids": ids, "settings": settings}


def _last_denied(app, action: str):
    with app.state.db.connection(mode="read") as conn:
        return conn.execute("SELECT decision, reason, details_json FROM audit_log WHERE action = ? ORDER BY id DESC LIMIT 1", (action,)).fetchone()


def test_sa4_01_a_building_a_editor_cannot_pull_building_b_devices_onto_his_floor(placement_world):
    c, ids, app = placement_world["c"], placement_world["ids"], placement_world["app"]
    bind(c, placement_world["settings"], "sam", "site_admin", "building", ids["building"])
    r = _place(c, ids["floor2"], "light.b_hall", "sam")
    assert r.status_code == 403, r.text
    assert r.json()["details"]["reason"] == "entity_placement_required" and r.json()["details"]["scope"] == "current_floors"
    assert tuple(_last_denied(app, "anchor.create"))[:2] == ("denied", "entity_placement_required")
    # SCOPE-LISTS-2820: another building's alarm is not shown to him, so the answer is the one of a device that is not in the catalogue
    r, none = _place(c, ids["floor2"], "alarm_control_panel.b", "sam"), _place(c, ids["floor2"], "alarm_control_panel.no_such", "sam")
    assert r.status_code == none.status_code == 422 and r.json()["user_message"] == none.json()["user_message"], r.text
    row = _last_denied(app, "anchor.create")
    assert (row["decision"], row["reason"]) == ("denied", "entity_not_shown") and "alarm_control_panel.b" in row["details_json"]
    # nothing was anchored on floor 2: the alarm of building B stays out of sam's reach
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM map_anchors WHERE floor_id = ? AND resource_id IN ('light.b_hall', 'alarm_control_panel.b')", (ids["floor2"],)).fetchone()[0] == 0


def test_sa4_01_an_entity_placed_nowhere_needs_the_installation_wide_permission(placement_world):
    c, ids, app = placement_world["c"], placement_world["ids"], placement_world["app"]
    bind(c, placement_world["settings"], "ed", "editor", "floor", ids["floor2"])
    r = _place(c, ids["floor2"], "light.loose", "ed")
    assert r.status_code == 403 and r.json()["details"]["scope"] == "installation", r.text
    assert _last_denied(app, "anchor.create")["reason"] == "entity_placement_required"
    # the installation's administrator may (as for an unanchored camera)
    assert _place(c, ids["floor2"], "light.loose").status_code == 201


def test_sa4_01_an_editor_who_holds_where_it_is_places_it_on_his_other_floor(placement_world):
    c, ids = placement_world["c"], placement_world["ids"]
    bind(c, placement_world["settings"], "ada", "editor", "building", ids["building"])
    # light.a_lobby is on floor 2 (building A): ada holds placement.edit there, so floor 3 may show it too
    r = _place(c, ids["floor3"], "light.a_lobby", "ada")
    assert r.status_code == 201, r.text
    # an explicit deny on a floor it is on takes the right away
    with Database(placement_world["settings"].db_path).connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('b-deny', 'user', 'dev-ada', 'editor', 'floor', ?, 'deny', 1, 'test', ?)", (ids["floor2"], now_iso()))
        conn.execute("UPDATE map_anchors SET effective_to = ? WHERE resource_id = 'light.a_lobby' AND floor_id = ?", (now_iso(), ids["floor3"]))
    assert _place(c, ids["floor3"], "light.a_lobby", "ada").status_code == 403


# ================================================================ SA4-02 - a scoped case manager and the items he cannot see

@pytest.fixture()
def case_world(settings):
    app = create_app(settings)
    c = TestClient(app)
    cams = {k: c.post(f"{API}/cameras", json={"channel": n, "alias": k}).json()["id"] for n, k in enumerate(("lobby", "mgmt"), 1)}
    bind(c, settings, "guard", "operator", "camera", cams["lobby"])

    def case(*cameras: str) -> tuple[str, dict[str, str]]:
        cid = c.post(f"{API}/cases", json={"title": "חקירה"}).json()["id"]
        items = {}
        for cam in cameras:
            r = c.post(f"{API}/cases/{cid}/items", json={"kind": "clip", "camera_id": cams[cam], "from_at": "2026-09-20T10:00:00Z", "to_at": "2026-09-20T10:05:00Z"})
            assert r.status_code == 201, r.text
            items[cam] = r.json()["id"]
        return cid, items

    return {"c": c, "app": app, "cams": cams, "case": case}


def test_sa4_02_a_lobby_case_manager_cannot_delete_or_edit_a_case_with_hidden_items(case_world):
    c, app = case_world["c"], case_world["app"]
    cid, _items = case_world["case"]("lobby", "mgmt")
    h = as_user("guard")
    view = c.get(f"{API}/cases/{cid}?check=false", headers=h).json()
    assert view["hidden_items"] == 1 and view["can_manage"] is True
    r = c.delete(f"{API}/cases/{cid}", headers=h)
    assert r.status_code == 403, r.text
    assert r.json()["details"] == {"permission": "cases.manage", "reason": "case_items_out_of_scope", "hidden_items": 1}
    row = _last_denied(app, "case.delete")
    assert (row["decision"], row["reason"]) == ("denied", "case_items_out_of_scope")
    for body in ({"title": "שונה"}, {"status": "closed"}):
        p = c.patch(f"{API}/cases/{cid}", json={"revision": view["revision"], **body}, headers=h)
        assert p.status_code == 403 and p.json()["details"]["reason"] == "case_items_out_of_scope", p.text
    after = c.get(f"{API}/cases/{cid}?check=false").json()
    assert len(after["items"]) == 2 and after["title"] == "חקירה" and after["status"] == "open", "nothing changed"
    # the installation's administrator still deletes it
    assert c.delete(f"{API}/cases/{cid}").status_code == 204


def test_sa4_02_a_case_of_his_own_cameras_is_his_to_close_and_delete(case_world):
    c = case_world["c"]
    cid, _items = case_world["case"]("lobby")
    h = as_user("guard")
    rev = c.get(f"{API}/cases/{cid}?check=false", headers=h).json()["revision"]
    assert c.patch(f"{API}/cases/{cid}", json={"revision": rev, "status": "closed"}, headers=h).status_code == 200
    assert c.delete(f"{API}/cases/{cid}", headers=h).status_code == 204


def test_sa4_02_an_item_is_removed_only_by_a_manager_of_its_own_camera(case_world):
    c = case_world["c"]
    cid, items = case_world["case"]("lobby", "mgmt")
    h = as_user("guard")
    assert c.delete(f"{API}/cases/{cid}/items/{items['mgmt']}", headers=h).status_code == 403
    assert len(c.get(f"{API}/cases/{cid}?check=false").json()["items"]) == 2
    assert c.delete(f"{API}/cases/{cid}/items/{items['lobby']}", headers=h).status_code == 204


# ================================================================ SA4-05 - partner tokens: the department, the creator, the window

def _role_principal(world, user: str, role: str):
    bind(world["c"], world["settings"], user, role, "installation", "*")
    return principal_of(f"dev-{user}")


def test_sa4_05_a_ticket_read_token_never_reads_departments_its_creator_may_not(world):
    cid = _client(world)
    tom = _role_principal(world, "tom", "tickets_view")  # tickets.view everywhere, no tickets.all_departments, member of nothing
    with world["db"].connection() as conn:
        with pytest.raises(core.PartnerError) as exc:
            core.create_token(conn, tom, cid, {"scopes": ["tickets.read"], "departments": []})
        assert (exc.value.status, exc.value.code) == (403, "creator_lacks_departments")
        with pytest.raises(core.PartnerError) as exc:
            core.create_token(conn, tom, cid, {"scopes": ["tickets.read"], "departments": [world["dept"]]})
        assert exc.value.code == "creator_lacks_departments"
        assert conn.execute("SELECT COUNT(*) FROM partner_tokens").fetchone()[0] == 0
        row = conn.execute("SELECT decision, reason FROM audit_log WHERE action = 'partner.token.created' ORDER BY id DESC LIMIT 1").fetchone()
        assert (row["decision"], row["reason"]) == ("denied", "creator_lacks_departments")
        # a member of the department may hand it out
        conn.execute("INSERT INTO ticket_department_members(department_id, subject_kind, subject_id, member_role, added_by, added_at) VALUES (?, 'user', 'dev-tom', 'member', 'test', ?)",
                     (world["dept"], now_iso()))
        t = core.create_token(conn, tom, cid, {"scopes": ["tickets.read"], "departments": [world["dept"]]})
    assert t["departments"] == [world["dept"]] and t["suspended"] is False


def test_sa4_05_a_token_of_a_disabled_creator_is_suspended_until_he_is_back(world, settings):
    cid = _client(world)
    bind(world["c"], settings, "adam", "system_admin", "installation", "*")
    r = world["c"].post(f"{API}/partners/clients/{cid}/tokens", json={"scopes": ["elevators.read"]}, headers=as_user("adam"))
    assert r.status_code == 200, r.text
    token = r.json()["token"]
    assert world["p"].get("/p/v1/whoami", headers=_h(token)).status_code == 200
    with world["db"].connection() as conn:
        conn.execute("INSERT OR REPLACE INTO ha_users(id, name, username, is_active, is_admin, synced_at) VALUES ('dev-adam', 'adam', 'adam', 0, 0, ?)", (now_iso(),))
    assert world["p"].get("/p/v1/whoami", headers=_h(token)).status_code == 401, "disabled on the Home Assistant side counts too"
    with world["db"].connection() as conn:
        assert core.janitor(conn)["owner_gone"] == 1 and core.janitor(conn)["owner_gone"] == 0
        assert core.token_view(conn, core.token_row(conn, r.json()["id"]))["suspended"] is True
        row = conn.execute("SELECT reason FROM audit_log WHERE action = 'partner.token.denied' ORDER BY id DESC LIMIT 1").fetchone()
        assert row["reason"] == "creator_suspended"
        conn.execute("UPDATE ha_users SET is_active = 1 WHERE id = 'dev-adam'")
        core.janitor(conn)
        assert conn.execute("SELECT owner_gone_at FROM partner_tokens WHERE id = ?", (r.json()["id"],)).fetchone()[0] is None
    assert world["p"].get("/p/v1/whoami", headers=_h(token)).status_code == 200, "suspended, not revoked"


def test_sa4_05_a_creator_who_lost_the_permission_suspends_his_token(world):
    cid = _client(world)
    vera = _role_principal(world, "vera", "viewer")  # devices.read everywhere
    with world["db"].connection() as conn:
        t = core.create_token(conn, vera, cid, {"scopes": ["elevators.read"]})
        ctx, reason = core.authenticate(conn, t["token"], None)
        assert ctx is not None and reason == ""
        conn.execute("DELETE FROM bindings WHERE subject_id = 'dev-vera'")
        ctx, reason = core.authenticate(conn, t["token"], None)
        assert ctx is None and reason == "creator_suspended"
        assert core.janitor(conn)["owner_gone"] == 1


def test_sa4_05_the_create_window_is_taken_before_the_write_and_given_back_when_nothing_was_created(world, monkeypatch):
    from smplwise.services.partner import api_app

    cid = _client(world)
    t = world["c"].post(f"{API}/partners/clients/{cid}/tokens", json={"scopes": ["tickets.create"], "departments": [world["dept"]]}).json()
    papp = world["papp"]
    seen: list[int] = []
    real = api_app.PartnerApp._create

    def spy(self, ctx, key, raw):
        seen.append(self.limiter.count(f"c:{ctx.id}", 3600.0))
        return real(self, ctx, key, raw)

    monkeypatch.setattr(api_app.PartnerApp, "_create", spy)
    body = {"department_id": world["dept"], "title": "Leaking pipe"}
    r = world["p"].post("/p/v1/tickets", json=body, headers=_h(t["token"], **{"Idempotency-Key": "k-000000001"}))
    assert r.status_code == 201, r.text
    assert seen == [1], "the slot is held while the ticket is written (check-then-record let parallel requests all pass)"
    bad = world["p"].post("/p/v1/tickets", json={"department_id": world["dept"]}, headers=_h(t["token"], **{"Idempotency-Key": "k-000000002"}))
    assert bad.status_code == 422
    assert papp.limiter.count(f"c:{t['id']}", 3600.0) == 1, "a refused body gives its slot back"


def test_sa4_05_give_back_takes_one_attempt_back():
    lim = ScopedRateLimiter("t_sa4", horizon_s=3600.0, clock=lambda: 100.0)
    limits = ((3600.0, 1),)
    assert lim.hit("k", limits) and not lim.hit("k", limits)
    lim.give_back("k")
    assert lim.hit("k", limits)
    lim.give_back("nothing-here")  # no instant: nothing happens


# ================================================================ SA4-06 - the cast relay's refusal counter slides

TOKEN = "b" * 32


def test_sa4_06_refusals_far_apart_never_end_a_permanent_cast(monkeypatch):
    clock = {"t": 1000.0}
    monkeypatch.setattr(cr, "time", SimpleNamespace(monotonic=lambda: clock["t"], time=time.time))
    index = cr.Index()
    index.put(TOKEN, "s" * 32, "smplwise_nvr-1_ch1_sub", None)
    entry = index.lookup(TOKEN, time.time())
    entry.playlists = cr._Bucket(0.0, 0.0)  # every playlist fetch is refused
    abuse: list[str] = []
    monkeypatch.setattr(cr, "ON_ABUSE", [abuse.append])
    for _ in range(cr.ABUSE_LIMIT - 1):
        assert cr.handle("GET", f"/cast/{TOKEN}/index.m3u8", lambda p, q: (200, b""), index=index).status == 429
    clock["t"] += cr.ABUSE_WINDOW_S + 1
    for _ in range(cr.ABUSE_LIMIT - 1):
        cr.handle("GET", f"/cast/{TOKEN}/index.m3u8", lambda p, q: (200, b""), index=index)
    assert abuse == [], "118 refusals in two bursts far apart are not a flood"
    cr.handle("GET", f"/cast/{TOKEN}/index.m3u8", lambda p, q: (200, b""), index=index)
    assert abuse == ["s" * 32], "60 within the window still end the session"
    for _ in range(10):
        cr.handle("GET", f"/cast/{TOKEN}/index.m3u8", lambda p, q: (200, b""), index=index)
    assert abuse == ["s" * 32], "reported once"


# ================================================================ SA3-06 (server) - one door pulse per station without a check run

def test_sa3_06_a_pulse_without_a_check_run_is_one_per_station_per_window(env, monkeypatch):
    first = _pulse(env)
    assert first.status_code == 200, first.text
    again = _pulse(env)
    assert again.status_code == 409 and again.json()["code"] == "pulse_recent", again.text
    assert env.port.pulses == [("st-a", 1)], "the same button does not open the door again"
    assert env.audit("wiskey.validation.pulse")[-1]["reason"] == "pulse_recent"
    later = dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=lv.STANDALONE_PULSE_WINDOW_S + 1)
    monkeypatch.setattr(lv, "_now", lambda: later)
    assert _pulse(env).status_code == 200, "after the window a new attempt is allowed"
    assert len(env.port.pulses) == 2


def test_sa3_06_the_window_is_asked_again_under_the_run_lock(env):
    assert _pulse(env).status_code == 200
    with pytest.raises(lv.ValidationError) as exc:
        lv.run_pulse(env.db, env.admin, station={"id": "st-a", "name": "לובי ראשי"}, door=1, witness_name="דנה כהן", parent_run_id=None)
    assert exc.value.code == "pulse_recent"
    assert env.port.pulses == [("st-a", 1)]
