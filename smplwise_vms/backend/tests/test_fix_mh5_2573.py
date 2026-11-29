"""FIX-MH5-2573 - the fifth deep review of maps and the home interface (DEEP-REVIEW-2573-MAPS-HOME), server side.

- MH5-01: a lighting circuit's switch is a placement of that entity on the floor (ha_scope.placements); it now passes the pin's
  placement rule (FIX-SA4-2572) at save, at publish, at a plan-version publish and at a restore - a floor editor of building A
  cannot hand his floor's device-control holders a switch of building B. Audited 403 naming the circuits.
- MH5-02: the floor "link to the home system" route refuses an empty overwrite of hand-made links without explicit intent.
"""
from __future__ import annotations

import json

from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.services import ha_scope
from smplwise.services.access_grants import principal_of

# the SA4 fixture: building A (floor 2, floor 3), building B (floor B1), every floor published; light.b_hall and
# alarm_control_panel.b anchored on B1, light.a_lobby on floor 2, light.loose anchored nowhere
from test_fix_sa4_2572 import _last_denied, placement_world  # noqa: F401  (pytest fixture)
from test_whoin034_295 import world  # noqa: F401  (pytest fixture)

API = "/api/v1"


def _vid(c: TestClient, floor_id: str) -> str:
    return next(v["id"] for v in c.get(f"{API}/floors/{floor_id}/plan-versions").json()["versions"] if v["status"] == "published")


def _circuit(cid: str, switch: str) -> dict:
    return {"id": cid, "name": f"מעגל {cid}", "switch_entity_id": switch, "member_ids": [], "color_token": "circuit-1", "power_w": 0}


def _save(c: TestClient, vid: str, circuits: list[dict], user: str | None = None):
    h = as_user(user) if user else {}
    g = c.get(f"{API}/plan-versions/{vid}/geometry?draft=true", headers=h).json()
    # a label keeps the structure publishable (a document with circuits only counts as empty - pg.is_empty)
    label = {"id": "lb1", "text": "מבואה", "position": [0.5, 0.5], "level_id": g["doc"]["levels"][0]["id"], "size": 14}
    return c.put(f"{API}/plan-versions/{vid}/geometry", json={"doc": dict(g["doc"], circuits=circuits, labels=[label]), "base_revision": g["geometry"]["revision"]},
                 headers=h)


def _publish(c: TestClient, vid: str, user: str | None = None):
    return c.post(f"{API}/plan-versions/{vid}/geometry/publish", headers=as_user(user) if user else {})


def _inject_draft(app, vid: str, circuits: list[dict]) -> None:
    """A draft that already holds the circuit (saved before this fix, or written by another path): the publish must judge it."""
    with app.state.db.connection() as conn:
        row = conn.execute("SELECT doc_json FROM plan_geometry WHERE plan_version_id = ? AND status = 'draft'", (vid,)).fetchone()
        doc = json.loads(row["doc_json"])
        doc["circuits"] = circuits
        conn.execute("UPDATE plan_geometry SET doc_json = ? WHERE plan_version_id = ? AND status = 'draft'", (json.dumps(doc), vid))


def _control(app, user: str, entity_id: str) -> bool:
    with app.state.db.connection(mode="read") as conn:
        p = principal_of(f"dev-{user}")
        return ha_scope.control_allowed(conn, p, entity_id)


def test_mh5_01_a_building_a_editor_cannot_switch_a_building_b_device_through_a_circuit(placement_world):  # noqa: F811
    c, ids, app = placement_world["c"], placement_world["ids"], placement_world["app"]
    bind(c, placement_world["settings"], "sam", "site_admin", "building", ids["building"])
    vid = _vid(c, ids["floor2"])
    assert _control(app, "sam", "light.b_hall") is False
    # the save refuses the foreign switch (audited, naming the circuit)
    r = _save(c, vid, [_circuit("k1", "light.b_hall")], "sam")
    assert r.status_code == 403, r.text
    d = r.json()["details"]
    assert d["reason"] == "circuit_switch_placement_required" and d["circuits"][0]["circuit_id"] == "k1"
    row = _last_denied(app, "geometry.save")
    assert (row["decision"], row["reason"]) == ("denied", "circuit_switch_placement_required")
    # a draft that already names it (saved before the fix): the publish refuses it, nothing is published
    _save(c, vid, [], "sam")
    _inject_draft(app, vid, [_circuit("k1", "light.b_hall")])
    p = _publish(c, vid, "sam")
    assert p.status_code == 403, p.text
    assert _last_denied(app, "geometry.publish")["reason"] == "circuit_switch_placement_required"
    # the switch of building B stays out of building A's reach
    assert _control(app, "sam", "light.b_hall") is False
    bind(c, placement_world["settings"], "omer", "operator", "floor", ids["floor2"])
    assert _control(app, "omer", "light.b_hall") is False


def test_mh5_01_a_switch_placed_on_his_own_floor_or_where_he_holds_placement_is_allowed(placement_world):  # noqa: F811
    c, ids, _app = placement_world["c"], placement_world["ids"], placement_world["app"]
    bind(c, placement_world["settings"], "sam", "site_admin", "building", ids["building"])
    vid = _vid(c, ids["floor2"])
    # light.a_lobby is pinned on floor 2: the circuit adds nothing
    r = _save(c, vid, [_circuit("k1", "light.a_lobby")], "sam")
    assert r.status_code == 200, r.text
    assert _publish(c, vid, "sam").status_code == 200
    # floor 3 is his too: the switch is on floor 2 (where he holds placement.edit), so floor 3 may switch it as well
    vid3 = _vid(c, ids["floor3"])
    assert _save(c, vid3, [_circuit("k3", "light.a_lobby")], "sam").status_code == 200
    assert _publish(c, vid3, "sam").status_code == 200
    # a later save of the same published circuit is not judged again, and a rename keeps it
    assert _save(c, vid, [dict(_circuit("k1", "light.a_lobby"), name="שם חדש")], "sam").status_code == 200


def test_mh5_01_a_switch_placed_nowhere_needs_the_installation_wide_permission(placement_world):  # noqa: F811
    c, ids, _app = placement_world["c"], placement_world["ids"], placement_world["app"]
    bind(c, placement_world["settings"], "ed", "editor", "floor", ids["floor2"])
    vid = _vid(c, ids["floor2"])
    for sw in ("light.loose", "switch.not_in_the_catalogue"):
        r = _save(c, vid, [_circuit("k1", sw)], "ed")
        assert r.status_code == 403, (sw, r.text)
    assert {x["reason"] for x in [_save(c, vid, [_circuit("k1", "switch.not_in_the_catalogue")], "ed").json()["details"]["circuits"][0]]} == {"unknown_entity"}
    # the installation's administrator may (as for an unanchored pin)
    assert _save(c, vid, [_circuit("k1", "light.loose")]).status_code == 200
    assert _publish(c, vid).status_code == 200


def test_mh5_01_a_circuit_switch_published_elsewhere_counts_where_it_is(placement_world):  # noqa: F811
    """A switch that only a circuit places (no pin): its floors are where it is now - building B's editor may reuse it in B,
    building A's may not pull it to A."""
    c, ids, app = placement_world["c"], placement_world["ids"], placement_world["app"]
    vid_b = _vid(c, ids["floor_b"])
    assert _save(c, vid_b, [_circuit("kb", "light.loose")]).status_code == 200  # the administrator, installation-wide
    assert _publish(c, vid_b).status_code == 200
    bind(c, placement_world["settings"], "sam", "site_admin", "building", ids["building"])
    r = _save(c, _vid(c, ids["floor2"]), [_circuit("k1", "light.loose")], "sam")
    assert r.status_code == 403 and r.json()["details"]["circuits"][0]["reason"] == "entity_placement_required", r.text
    assert _control(app, "sam", "light.loose") is False


def test_mh5_01_a_restore_of_the_archive_is_judged_like_a_publish(placement_world):  # noqa: F811
    c, ids, app = placement_world["c"], placement_world["ids"], placement_world["app"]
    vid = _vid(c, ids["floor2"])
    # the administrator once published a circuit of building B's light on floor 2, then removed it
    assert _save(c, vid, [_circuit("k1", "light.b_hall")]).status_code == 200
    assert _publish(c, vid).status_code == 200
    assert _save(c, vid, []).status_code == 200
    assert _publish(c, vid).status_code == 200
    with app.state.db.connection(mode="read") as conn:
        gid = conn.execute("SELECT id FROM plan_geometry WHERE plan_version_id = ? AND status = 'archived' AND doc_json LIKE '%light.b_hall%'", (vid,)).fetchone()[0]
    bind(c, placement_world["settings"], "sam", "site_admin", "building", ids["building"])
    r = c.post(f"{API}/plan-versions/{vid}/geometry/rollback", json={"geometry_id": gid, "discard_draft": True}, headers=as_user("sam"))
    assert r.status_code == 403, r.text
    assert _last_denied(app, "geometry.rollback")["reason"] == "circuit_switch_placement_required"
    assert _control(app, "sam", "light.b_hall") is False



def test_mh5_01_restoring_an_archived_plan_version_judges_its_circuits(placement_world):  # noqa: F811
    """Review 6 (R6SM-02): POST /plan-versions/{id}/rollback publishes the old version's structure again - its circuits too."""
    from conftest import png_bytes

    c, ids, app = placement_world["c"], placement_world["ids"], placement_world["app"]
    v1 = _vid(c, ids["floor2"])
    # the administrator once published a circuit of building B's light on floor 2 (version 1), then published a new plan version
    assert _save(c, v1, [_circuit("k1", "light.b_hall")]).status_code == 200
    assert _publish(c, v1).status_code == 200
    asset = c.post(f"{API}/floors/{ids['floor2']}/plan-assets", files={"file": ("p2.png", png_bytes(), "image/png")}).json()
    v2 = c.post(f"{API}/floors/{ids['floor2']}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert c.post(f"{API}/plan-versions/{v2['id']}/publish").status_code == 200
    old = next(v for v in c.get(f"{API}/floors/{ids['floor2']}/plan-versions").json()["versions"] if v["id"] == v1)
    assert old["status"] == "archived"
    bind(c, placement_world["settings"], "sam", "site_admin", "building", ids["building"])
    r = c.post(f"{API}/plan-versions/{v1}/rollback", json={"revision": old["revision"]}, headers=as_user("sam"))
    assert r.status_code == 403, r.text
    assert r.json()["details"]["reason"] == "circuit_switch_placement_required"
    assert _last_denied(app, "plan.version.rollback")["reason"] == "circuit_switch_placement_required"
    assert _control(app, "sam", "light.b_hall") is False
    # nothing changed: the new version stays the published one
    assert next(v for v in c.get(f"{API}/floors/{ids['floor2']}/plan-versions").json()["versions"] if v["id"] == v2["id"])["status"] == "published"
    # the installation's administrator may restore it (he holds placement where the switch is)
    assert c.post(f"{API}/plan-versions/{v1}/rollback", json={"revision": old["revision"]}).status_code == 201

# ================================================================ MH5-02 - the floor home-link route keeps hand-made rows it was not told to delete

def _links_world(settings):
    from conftest import seed_tree
    from smplwise.main import create_app

    app = create_app(settings)
    c = TestClient(app)
    return app, c, seed_tree(c), "2026-11-29T08:00:00+00:00"


def test_mh5_02_an_empty_platform_floor_list_never_wipes_the_links_without_saying_so(settings):
    from smplwise.services import catalog_store as store

    app, c, ids, now = _links_world(settings)
    with app.state.db.connection() as conn:
        store.put_floor_link(conn, "ha_floor_1", ids["floor2"], now, "test")
    # a client that never read the rows sends the empty list with an area change: refused, the row stays
    r = c.put(f"{API}/floors/{ids['floor2']}/home-link", json={"ha_floor_ids": [], "areas": {}})
    assert r.status_code == 409 and r.json()["code"] == "home_link_clear_unconfirmed", r.text
    with app.state.db.connection(mode="read") as conn:
        assert store.floor_links(conn).get("ha_floor_1") == ids["floor2"]
    # leaving the list out (None) is "unchanged"
    assert c.put(f"{API}/floors/{ids['floor2']}/home-link", json={"areas": {}}).status_code == 200
    # said out loud: the person removed them
    assert c.put(f"{API}/floors/{ids['floor2']}/home-link", json={"ha_floor_ids": [], "clear_ha_floors": True}).status_code == 200
    with app.state.db.connection(mode="read") as conn:
        assert "ha_floor_1" not in store.floor_links(conn)


# ================================================================ MH5-10 - "who is home": no report is unknown, a recorded exit is away

def test_mh5_10_a_phone_that_stopped_reporting_is_unknown_and_a_recorded_exit_is_away(world):  # noqa: F811
    from test_home_v3_p2 import _home_world

    app, c, _ids, devs = _home_world(world)
    with app.state.db.connection() as conn:  # ruth's phone recorded leaving the site; vera's never reported a place
        conn.execute("UPDATE mobile_devices SET presence_json = ? WHERE id = ?", (json.dumps({"inside": False, "at": "2026-11-29T07:00:00+00:00"}), devs["ruth"][0]))
    out = c.get(f"{API}/home/presence", headers=as_user("dana")).json()
    by = {p["name"]: p for p in out["people"]}
    assert by["dana"]["home"] is True
    assert by["ruth"]["home"] is False and by["ruth"]["at"] == "2026-11-29T07:00:00+00:00"
    assert by["vera"]["home"] is None and by["vera"]["seen_at"]
    assert out["home_count"] == 1 and out["unknown_count"] == 1


# ================================================================ MH5-11 - a new calendar entry with a request id is added once

from test_home_followup_b_2431 import END, START, _reset, _wall, cw  # noqa: E402,F401  (pytest fixtures)


def _count(c, cal_id: str) -> int:
    occ = c.get(f"{API}/calendar/occurrences?from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z&calendars={cal_id}", headers=as_user("vera"))
    assert occ.status_code == 200, occ.text
    return len(occ.json()["occurrences"])


def test_mh5_11_the_same_request_id_twice_adds_one_family_event_and_one_booking(cw):  # noqa: F811
    c, ids = cw
    h = as_user("vera")
    body = {"calendar_id": ids["fam"], "kind": "event", "title": "יום הולדת", "start": START, "end": END, "client_request_id": "req-ev-1"}
    a = c.post(f"{API}/calendar/events", json=body, headers=h)
    b = c.post(f"{API}/calendar/events", json=body, headers=h)
    assert a.status_code == 201 and b.status_code == 201, (a.text, b.text)
    assert a.json()["event"]["id"] == b.json()["event"]["id"]
    assert _count(c, ids["fam"]) == 1
    # a booking: the second press answers the first booking, never "taken" by the person's own first one
    bk = {"calendar_id": ids["room"], "kind": "booking", "title": "אימון", "start": START, "end": END, "client_request_id": "req-bk-1"}
    a = c.post(f"{API}/calendar/events", json=bk, headers=h)
    b = c.post(f"{API}/calendar/events", json=bk, headers=h)
    assert a.status_code == 201 and b.status_code == 201, (a.text, b.text)
    assert a.json()["event"]["id"] == b.json()["event"]["id"]
    # another person's same id is another request; no id at all behaves as before (two presses, two events)
    plain = {k: v for k, v in body.items() if k != "client_request_id"}
    assert c.post(f"{API}/calendar/events", json=plain, headers=h).status_code == 201
    assert _count(c, ids["fam"]) == 2
    assert c.post(f"{API}/calendar/events", json=dict(body, client_request_id=""), headers=h).status_code == 422


def test_mh5_11_the_wall_panel_route_takes_the_request_id_too(cw):  # noqa: F811
    c, ids = cw
    a = _wall(c, client_request_id="req-wall-1")
    b = _wall(c, client_request_id="req-wall-1")
    assert a.status_code == 201 and b.status_code == 201, (a.text, b.text)
    assert a.json()["event"]["id"] == b.json()["event"]["id"]
    assert _count(c, ids["fam"]) == 1
