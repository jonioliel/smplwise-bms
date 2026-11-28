"""PLAYBACK-DST-2580 (follow-up of FIX-VIDEO2-2570 VD2-10): deleting a shared view needs the right to manage shared views, as
editing it does - an owner who lost `rbac.assign` no longer removes it for everybody, and the refusal is audited."""
from __future__ import annotations

from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app


def _published_floor_with(c: TestClient, floor_id: str, camera_id: str) -> None:
    asset = c.post(f"/api/v1/floors/{floor_id}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    v = c.post(f"/api/v1/floors/{floor_id}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert c.post(f"/api/v1/plan-versions/{v['id']}/publish").status_code == 200
    assert c.post(f"/api/v1/floors/{floor_id}/anchors", json={"resource_type": "camera", "resource_id": camera_id, "x": 0.2, "y": 0.2}).status_code == 201


def test_deleting_a_shared_view_needs_the_right_to_manage_shared_views(settings):
    c = TestClient(create_app(settings))
    ids = seed_tree(c)
    cam = c.post("/api/v1/cameras", json={"channel": 1, "alias": "מצלמה 1"}).json()["id"]
    _published_floor_with(c, ids["floor2"], cam)
    bind(c, settings, "lead", "viewer", "floor", ids["floor2"])  # watches the camera; may not manage shared views
    bind(c, settings, "site", "site_admin", "site", ids["site"])  # may manage shared views
    mine = c.post("/api/v1/views", json={"name": "שלי", "cameras": [cam]}, headers=as_user("lead")).json()
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE saved_views SET shared = 1 WHERE id = ?", (mine["id"],))  # shared while he still had the right

    r = c.delete(f"/api/v1/views/{mine['id']}", headers=as_user("lead"))
    assert r.status_code == 403, r.text
    listed = {v["id"] for v in c.get("/api/v1/views", headers=as_user("site")).json()["views"]}
    assert mine["id"] in listed, "the shared view is still there for everybody"
    with Database(settings.db_path).connection() as conn:
        row = conn.execute("SELECT action, decision FROM audit_log WHERE actor_username = 'lead' AND decision = 'denied' ORDER BY rowid DESC LIMIT 1").fetchone()
        gone = conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'views.delete' AND resource_id = ?", (mine["id"],)).fetchone()[0]
    assert row is not None and row["action"] == "rbac.assign", "the refusal is audited"
    assert gone == 0

    # a site administrator who is not the owner is still refused as before (not his view)
    assert c.delete(f"/api/v1/views/{mine['id']}", headers=as_user("site")).status_code == 403
    # his own personal (not shared) view he still deletes
    personal = c.post("/api/v1/views", json={"name": "פרטי", "cameras": [cam]}, headers=as_user("lead")).json()
    assert c.delete(f"/api/v1/views/{personal['id']}", headers=as_user("lead")).status_code == 200
    # a shared view of a site administrator: he deletes it; the system administrator deletes the leftover one
    site_view = c.post("/api/v1/views", json={"name": "אתר", "cameras": [cam], "shared": True}, headers=as_user("site")).json()
    assert c.delete(f"/api/v1/views/{site_view['id']}", headers=as_user("site")).status_code == 200
    assert c.delete(f"/api/v1/views/{mine['id']}").status_code == 200
