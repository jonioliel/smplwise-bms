"""SCOPE-LISTS-2820: a list, a count and an open page follow the same scope as the record itself. Fakes only; every name is invented.

- Cases: the list, its counts and the case page show what the reader's cameras are in. The owner of a case, a reader of the whole
  installation, a case without items and a case with one item in reach stay as they were.
- The alarm's own rows (a panel, a zone's bypass control) need alarm.view in the catalogue, the search, the map and the push socket, as in
  the devices area.
- A page that stays open is asked again what its opening was asked: the home interface policy and the required sensors too."""
from __future__ import annotations

import datetime as dt
import io
import json
import re
import time
import zipfile
from dataclasses import replace
from types import SimpleNamespace

import fake_alarm
import pytest
from conftest import as_user, bind, enable_search, png_bytes, seed_tree
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import alarm as alarm_svc
from smplwise.services import ha_client, ha_sync, page_sources, presence
from smplwise.services.access_grants import principal_of

API = "/api/v1"
FROM, TO = "2026-09-20T10:00:00Z", "2026-09-20T10:05:00Z"


def _deny(app, user: str, role: str, scope_type: str, scope_id: str) -> None:
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', ?, ?, ?, ?, 'deny', 1, 'test', ?)", (f"deny-{user}-{scope_id}", f"dev-{user}", role, scope_type, scope_id, now_iso()))


# ================================================================ cases

@pytest.fixture()
def cases(settings):
    """Three cameras; guard works on the lobby alone, chief on the whole installation, most on everything but the office."""
    app = create_app(settings)
    c = TestClient(app)
    cams = {k: c.post(f"{API}/cameras", json={"channel": n, "alias": k}).json()["id"] for n, k in enumerate(("lobby", "office", "yard"), 1)}
    bind(c, settings, "guard", "operator", "camera", cams["lobby"])
    bind(c, settings, "chief", "operator", "installation", "*")
    bind(c, settings, "most", "operator", "installation", "*")
    _deny(app, "most", "operator", "camera", cams["office"])

    def case(title: str, *cameras: str, note: bool = False, user: str | None = None) -> str:
        h = as_user(user) if user else {}
        r = c.post(f"{API}/cases", json={"title": title}, headers=h)
        assert r.status_code == 201, r.text
        cid = r.json()["id"]
        for cam in cameras:
            assert c.post(f"{API}/cases/{cid}/items", json={"kind": "clip", "camera_id": cams[cam], "from_at": FROM, "to_at": TO}).status_code == 201
        if note:
            assert c.post(f"{API}/cases/{cid}/items", json={"kind": "note", "note": "לבדוק"}).status_code == 201
        return cid

    def titles(user: str, **params) -> list[str]:
        r = c.get(f"{API}/cases", params=params, headers=as_user(user))
        assert r.status_code == 200, r.text
        return [x["title"] for x in r.json()["cases"]]

    return {"c": c, "app": app, "cams": cams, "case": case, "titles": titles}


def _sql(w, sql: str, *args) -> list:
    with w["app"].state.db.connection() as conn:
        return conn.execute(sql, args).fetchall()


def test_the_list_of_cases_follows_the_cameras_of_the_reader(cases):
    w = cases
    w["case"]("לובי", "lobby")
    w["case"]("משרד", "office")
    w["case"]("משרד עם הערה", "office", note=True)
    w["case"]("שניהם", "lobby", "office")
    w["case"]("ריק")
    w["case"]("הערה בלבד", note=True)
    everything = {"לובי", "משרד", "משרד עם הערה", "שניהם", "ריק", "הערה בלבד"}
    assert set(w["titles"]("guard")) == {"לובי", "שניהם", "ריק", "הערה בלבד"}
    assert set(w["titles"]("most")) == {"לובי", "שניהם", "ריק", "הערה בלבד"}, "the whole installation but one camera"
    assert set(w["titles"]("chief")) == everything
    assert w["titles"]("guard", q="משרד") == [], "a search is the same list"


def test_the_counts_are_of_the_items_the_reader_sees(cases):
    w, c = cases, cases["c"]
    cid = w["case"]("שניהם", "lobby", "office", note=True)
    for user, n, hidden in (("guard", 2, 1), ("most", 2, 1), ("chief", 3, 0)):
        row = c.get(f"{API}/cases", headers=as_user(user)).json()["cases"][0]
        page = c.get(f"{API}/cases/{cid}?check=false", headers=as_user(user)).json()
        assert row["counts"] == page["counts"], user
        assert page["counts"]["items"] == len(page["items"]) == n and page["hidden_items"] == hidden, user
        assert page["counts"]["clips"] == n - 1 and page["counts"]["notes"] == 1


def test_the_newest_cases_in_reach_fill_the_page(cases):
    w = cases
    w["case"]("ראשון", "lobby")
    for n in range(3):
        w["case"](f"משרד {n}", "office")
    assert w["titles"]("guard", limit=1) == ["ראשון"]
    assert len(w["titles"]("chief", limit=2)) == 2


def test_the_owner_keeps_the_case_after_a_change_of_cameras(cases):
    w, c = cases, cases["c"]
    cid = w["case"]("של השומר", "office", user="guard")
    assert w["titles"]("guard") == ["של השומר"]
    page = c.get(f"{API}/cases/{cid}?check=false", headers=as_user("guard"))
    assert page.status_code == 200 and page.json()["items"] == [] and page.json()["hidden_items"] == 1 and page.json()["counts"]["items"] == 0


def test_a_case_out_of_reach_answers_as_a_case_that_does_not_exist(cases):
    w, c = cases, cases["c"]
    cid = w["case"]("משרד", "office")
    item = _sql(w, "SELECT id FROM case_items WHERE case_id = ?", cid)[0]["id"]
    rev = c.get(f"{API}/cases/{cid}?check=false").json()["revision"]
    calls = [("GET", "", None), ("PATCH", "", {"revision": rev, "title": "x"}), ("DELETE", "", None), ("POST", "/items", {"kind": "note", "note": "x"}),
             ("DELETE", f"/items/{item}", None), ("POST", f"/items/{item}/preserve", None), ("GET", f"/items/{item}/file", None),
             ("POST", "/integrity", None), ("POST", "/bundle", None), ("GET", "/bundles", None), ("GET", "/bundles/case-00000000-20260920T100000Z.zip", None),
             ("GET", "/links", None)]
    for method, tail, body in calls:
        got, none = (c.request(method, f"{API}/cases/{x}{tail}", json=body, headers=as_user("guard")) for x in (cid, "no-such-case"))
        assert got.status_code == none.status_code == 404, (method, tail, got.text)
        one, other = ({k: v for k, v in r.json().items() if k != "correlation_id"} for r in (got, none))  # the id of the request alone differs
        assert one == other, (method, tail)
    assert c.get(f"{API}/cases/{cid}?check=false").json()["revision"] == rev, "nothing was written"
    assert len(_sql(w, "SELECT id FROM case_items WHERE case_id = ?", cid)) == 1
    assert _sql(w, "SELECT 1 FROM audit_log WHERE resource_type = 'case' AND resource_id = ? AND decision = 'denied' AND reason = 'case_out_of_scope'", cid)


def test_an_imported_case_stays_with_a_reader_of_the_installation(cases):
    """An imported item belongs to no camera here: the case stays with whoever holds the installation, also with one camera taken away."""
    w, c = cases, cases["c"]
    cid = w["case"]("מיובא")
    _sql(w, "INSERT INTO case_items(id, case_id, kind, from_at, to_at, note, added_by, created_at, origin_json) VALUES ('imp', ?, 'clip', ?, ?, '', 'x', ?, '{}')",
         cid, FROM, TO, now_iso())
    assert w["titles"]("chief") == ["מיובא"] and w["titles"]("most") == ["מיובא"] and w["titles"]("guard") == []
    assert c.get(f"{API}/cases/{cid}?check=false", headers=as_user("most")).json()["hidden_items"] == 1
    assert c.get(f"{API}/cases/{cid}?check=false", headers=as_user("guard")).status_code == 404


def test_a_case_of_a_camera_that_was_removed_stays_with_a_reader_of_the_installation(cases):
    w = cases
    cid = w["case"]("מצלמה ישנה", "yard")
    _sql(w, "UPDATE case_items SET camera_id = 'gone' WHERE case_id = ?", cid)
    assert w["titles"]("chief") == ["מצלמה ישנה"] and w["titles"]("most") == ["מצלמה ישנה"] and w["titles"]("guard") == []


# ================================================================ the alarm's own rows

PANEL = "alarm_control_panel.risco_house"


@pytest.fixture()
def alarm(settings, monkeypatch):
    """The alarm of tests/fake_alarm.py and one lamp. The panel, one bypass switch and the lamp are placed on floor 2. Readers of the whole
    installation: dev (device states, no alarm.view) and vera (a viewer, with it); guest is a dev of floor 2; placer places devices. watch sees the
    alarm's state only, hand also operates devices. drawer edits plans; log and both read events and manage rules, both sees the alarm as well."""
    s = replace(settings, ha_url="http://ha.local:8123", ha_token="t")
    reg, devs, states = fake_alarm.everything()
    lamp = {"entity_id": "light.lobby", "state": "off", "attributes": {"friendly_name": "Lobby light"}, "last_changed": "2026-09-15T10:00:00+00:00",
            "last_updated": "2026-09-15T10:00:00+00:00"}
    monkeypatch.setattr(ha_client, "get_states", lambda _s: [*states, lamp])
    app = create_app(s)
    ha_sync.STATE.connected = True
    ha_sync.snapshot(app.state.db, s)
    with app.state.db.connection() as conn:
        ha_sync.apply_registry(conn, ha_client.registry_maps(reg, devs, fake_alarm.AREAS, fake_alarm.FLOORS))
        ha_sync.apply_structure(conn, fake_alarm.AREAS, fake_alarm.FLOORS)
        managed = alarm_svc.managed_controls(conn)
    bypass = min(e for e in managed if e.startswith("switch."))
    c = TestClient(app)
    ids = seed_tree(c)
    floor = ids["floor2"]
    asset = c.post(f"{API}/floors/{floor}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}).json()
    v = c.post(f"{API}/floors/{floor}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert c.post(f"{API}/plan-versions/{v['id']}/publish").status_code == 200
    for eid in (PANEL, bypass, "light.lobby"):
        r = c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "ha_entity", "resource_id": eid, "x": 0.2, "y": 0.2})
        assert r.status_code == 201, r.text

    def role(name: str, *more: str, sensitive: tuple[str, ...] = ()) -> str:
        r = c.post(f"{API}/access/roles", json={"name": name, "permissions": ["map.read", "entity.state.read", "devices.read", *more], "sensitive": list(sensitive)})
        assert r.status_code in (200, 201), r.text
        return r.json()["id"]

    plain = role("התקנים")
    bind(c, s, "dev", plain, "installation", "*")
    bind(c, s, "guest", plain, "floor", floor)
    bind(c, s, "placer", role("מיקום התקנים", "placement.edit"), "installation", "*")
    bind(c, s, "vera", "viewer", "installation", "*")
    bind(c, s, "watch", role("צפייה באזעקה", "alarm.view"), "installation", "*")
    bind(c, s, "hand", role("הפעלת התקנים", "alarm.view", sensitive=("ha.entity.control",)), "installation", "*")
    bind(c, s, "drawer", role("עריכת תוכניות", "map.edit", "placement.edit"), "installation", "*")
    bind(c, s, "log", role("יומן אירועים", "events.read", "events.ack", "rules.manage"), "installation", "*")
    bind(c, s, "both", role("יומן ואזעקה", "events.read", "events.ack", "rules.manage", "alarm.view"), "installation", "*")
    return {"c": c, "app": app, "version": v["id"], "asset": asset["id"], "floor": floor, "bypass": bypass, "own": {e for e in managed if e.split(".")[0] in ("alarm_control_panel", "switch", "select")}}


def _listed(w, user: str) -> dict:
    r = w["c"].get(f"{API}/ha/entities", params={"limit": 2000}, headers=as_user(user))
    assert r.status_code == 200, r.text
    return r.json()


def test_the_catalogue_lists_the_alarm_rows_to_holders_of_the_alarm(alarm):
    w = alarm
    for user in ("dev", "guest"):
        got = _listed(w, user)
        ids = {e["entity_id"] for e in got["entities"]}
        assert "light.lobby" in ids and not ids & w["own"], user
        assert "alarm_control_panel" not in got["domains"] and got["domains"]["light"] == 1, user
        assert sum(got["domains"].values()) == len(ids), "the chips count what is listed"
    got = _listed(w, "vera")
    assert w["own"] <= {e["entity_id"] for e in got["entities"]} and got["domains"]["alarm_control_panel"] >= 1
    assert any(e["entity_id"].startswith("binary_sensor.") for e in _listed(w, "dev")["entities"]), "a zone's sensor is a device like any other"


def test_one_alarm_row_needs_the_alarm_permission(alarm):
    w, c = alarm, alarm["c"]
    for eid in (PANEL, w["bypass"]):
        for user, status in (("dev", 403), ("guest", 403), ("vera", 200)):
            assert c.get(f"{API}/ha/entities/{eid}", headers=as_user(user)).status_code == status, (eid, user)
    assert c.get(f"{API}/ha/entities/light.lobby", headers=as_user("dev")).status_code == 200


def test_the_search_finds_the_alarm_rows_for_holders_of_the_alarm(alarm):
    w, c = alarm, alarm["c"]
    enable_search(c)

    def found(user: str, q: str) -> set[str]:
        r = c.get(f"{API}/search", params={"q": q}, headers=as_user(user))
        assert r.status_code == 200, r.text
        return set(re.findall(r'"id": ?"([a-z_]+\.[a-z0-9_]+)"', r.text))

    assert PANEL in found("vera", PANEL) and PANEL not in found("dev", PANEL) and PANEL not in found("guest", PANEL)
    assert w["bypass"] in found("vera", w["bypass"]) and w["bypass"] not in found("dev", w["bypass"])
    assert "light.lobby" in found("dev", "light.lobby")


def test_the_map_shows_the_alarm_rows_to_holders_of_the_alarm(alarm):
    w, c = alarm, alarm["c"]

    def answer(user: str, query: str = "") -> dict:
        r = c.get(f"{API}/floors/{w['floor']}/map{query}", headers=as_user(user))
        assert r.status_code == 200, r.text
        return r.json()

    def placed(user: str, query: str = "") -> dict:
        return {a["resource_id"]: a["entity"] for a in answer(user, query)["anchors"] if a["resource_type"] == "ha_entity"}

    # without a permission of the alarm: no mark, no line about it, not a word of it in the whole answer - for whoever places devices too
    for user, query in (("dev", ""), ("guest", ""), ("placer", ""), ("placer", "?draft=true")):
        assert set(placed(user, query)) == {"light.lobby"}, (user, query)
        whole = json.dumps(answer(user, query), ensure_ascii=False)
        assert PANEL not in whole and w["bypass"] not in whole and "alarm_not_shown" not in whole, (user, query)
    # with alarm.view: the state, and nothing to do with it
    for user in ("vera", "watch", "hand"):
        got = placed(user)
        assert set(got) == {PANEL, w["bypass"], "light.lobby"}, user
        for eid in (PANEL, w["bypass"]):
            assert got[eid]["state"] and got[eid]["actions"] == [] and got[eid]["alarm_managed"] is True, (user, eid)
    assert placed("hand")["light.lobby"]["actions"], "a lamp of the same floor is operated as before"


def test_an_alarm_row_is_not_operated_from_the_map(alarm):
    w, c = alarm, alarm["c"]
    until = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=30)).strftime("%Y-%m-%dT%H:%M:%SZ")
    for user in ("dev", "watch", "hand"):
        for eid, action in ((PANEL, "alarm_control_panel.alarm_arm_away"), (PANEL, "alarm_control_panel.alarm_disarm"), (w["bypass"], "switch.turn_on")):
            body = {"allowed_action_id": action, "client_request_id": f"{user}-{eid}-{action}"[:80], "expires_at": until}
            r = c.post(f"{API}/ha/entities/{eid}/actions", json=body, headers=as_user(user))
            assert r.status_code == (409 if user == "hand" else 403), (user, eid, action, r.text)
            assert user != "hand" or r.json()["code"] == "use_alarm_screen"


def test_the_floor_lists_and_its_history_keep_the_same_rule(alarm):
    w, c = alarm, alarm["c"]
    assert c.patch(f"{API}/settings", json={"history.timescrub": "true"}).status_code == 200
    now = dt.datetime.now(dt.timezone.utc)
    at, before = (now.strftime("%Y-%m-%dT%H:%M:%SZ"), (now - dt.timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ"))
    for path, params in (("anchors", {}), ("map", {"at": at}), ("history/snapshot", {"at": at}), ("history/range", {"from": before, "to": at})):
        for user, shown in (("dev", False), ("placer", False), ("watch", True)):
            r = c.get(f"{API}/floors/{w['floor']}/{path}", params=params, headers=as_user(user))
            assert r.status_code == 200, (path, user, r.text)
            assert "light.lobby" in r.text and (PANEL in r.text) is shown and (w["bypass"] in r.text) is shown, (path, user)


def test_the_exported_marks_keep_the_same_rule(alarm):
    from smplwise.services import plan_package

    w = alarm
    with w["app"].state.db.connection(mode="read") as conn:
        for user, shown in (("dev", False), ("placer", False), ("watch", True)):
            ids = {a["resource_id"] for a in plan_package.anchor_records(conn, w["floor"], principal_of(f"dev-{user}"))}
            assert ids == ({PANEL, w["bypass"], "light.lobby"} if shown else {"light.lobby"}), user


def test_the_preview_of_a_plan_version_keeps_the_same_rule(alarm):
    w, c = alarm, alarm["c"]
    v = c.post(f"{API}/floors/{w['floor']}/plan-versions", json={"asset_id": w["asset"]}).json()
    items, counts = {}, {}
    for user in (None, "drawer"):
        r = c.get(f"{API}/plan-versions/{v['id']}/diff", headers=as_user(user) if user else {})
        assert r.status_code == 200, r.text
        items[user] = {i["resource_id"] for i in r.json()["anchors"]["items"]}
        counts[user] = {k: n for k, n in r.json()["anchors"].items() if k != "items"}
    assert items[None] == {PANEL, w["bypass"], "light.lobby"} and items["drawer"] == {"light.lobby"}
    assert counts[None] == counts["drawer"], "publishing moves every mark"


def _bound(w) -> dict:
    """The structure of the floor with a body bound to the panel and one bound to the lamp, published."""
    from test_plan_geometry_binding import OBJ

    c, vid = w["c"], w["version"]
    g = c.get(f"{API}/plan-versions/{vid}/geometry?draft=true").json()
    size = {"w_m": 0.4, "d_m": 0.4, "h_m": 0.1}
    objects = [OBJ(oid, item="light.ceiling", z_m=2.5, size=size, anchor_ref={"resource_type": "ha_entity", "resource_id": eid})
               for oid, eid in (("o-panel", PANEL), ("o-lamp", "light.lobby"))]
    r = c.put(f"{API}/plan-versions/{vid}/geometry", json={"doc": dict(g["doc"], objects=objects), "base_revision": g["geometry"]["revision"]})
    assert r.status_code == 200, r.text
    assert c.post(f"{API}/plan-versions/{vid}/geometry/publish").status_code == 200
    return OBJ


def test_the_structure_of_the_floor_does_not_name_an_alarm_that_is_not_shown(alarm):
    w, c, vid = alarm, alarm["c"], alarm["version"]
    _bound(w)
    hashes = {}
    for user, shown in (("dev", False), ("drawer", False), ("watch", True)):
        for query in ("", "?draft=true") if user == "drawer" else ("",):
            r = c.get(f"{API}/plan-versions/{vid}/geometry{query}", headers=as_user(user))
            assert r.status_code == 200, r.text
            assert (PANEL in r.text) is shown and "light.lobby" in r.text, (user, query)
            body = {o["id"]: o for o in r.json()["doc"]["objects"]}
            assert body["o-panel"]["position"] == [0.2, 0.2], "the body is a part of the floor and is drawn where it stands"
            hashes[user] = r.json()["geometry"]["doc_hash"]
        bundle = c.get(f"{API}/floors/{w['floor']}/map", headers=as_user(user))
        assert (PANEL in bundle.text) is shown and bundle.json()["geometry"]["doc_hash"] == hashes[user], user
    assert hashes["dev"] == hashes["drawer"] != hashes["watch"]


def test_an_exported_plan_does_not_name_an_alarm_that_is_not_shown(alarm):
    w, c, vid = alarm, alarm["c"], alarm["version"]
    _bound(w)
    for user, shown in (("drawer", False), (None, True)):
        r = c.post(f"{API}/plan-versions/{vid}/package", json={"draft": False, "dxf": True}, headers=as_user(user) if user else {})
        assert r.status_code == 200, r.text
        with zipfile.ZipFile(io.BytesIO(r.content)) as z:
            files = {n: z.read(n).decode("utf-8", "replace") for n in z.namelist() if n.endswith((".json", ".html", ".dxf"))}
        assert len(files) > 4 and any("light.lobby" in t for t in files.values())
        assert any(PANEL in t for t in files.values()) is shown, (user, [n for n, t in files.items() if PANEL in t])


def test_a_link_that_is_not_shown_survives_a_save_and_is_not_made(alarm):
    from smplwise.services import geometry_store

    w, c, vid = alarm, alarm["c"], alarm["version"]
    make = _bound(w)
    h = as_user("drawer")

    def save(change) -> object:
        g = c.get(f"{API}/plan-versions/{vid}/geometry?draft=true", headers=h).json()
        return c.put(f"{API}/plan-versions/{vid}/geometry", json={"doc": change(g["doc"]), "base_revision": g["geometry"]["revision"]}, headers=h)

    assert save(lambda d: d).status_code == 200
    with w["app"].state.db.connection(mode="read") as conn:
        kept = {o["id"]: o["anchor_ref"] for o in geometry_store.load_doc(geometry_store.draft_row(conn, vid))["objects"]}
    assert kept["o-panel"] == {"resource_type": "ha_entity", "resource_id": PANEL}
    r = save(lambda d: dict(d, objects=[*d["objects"], make("o-new", anchor_ref={"resource_type": "ha_entity", "resource_id": PANEL})]))
    assert r.status_code == 422 and r.json()["code"] == "anchor_hidden", r.text
    ghost = {"resource_type": "camera", "resource_id": "no-such-camera"}
    assert save(lambda d: dict(d, objects=[*d["objects"], make("o-ghost", anchor_ref=ghost)])).status_code == 200, "a warning, as for whoever sees every camera"


def test_the_prepared_pictures_of_a_floor_do_not_depend_on_the_alarm(alarm):
    from smplwise.services import plan_anchor_scope, plan_bakes
    from smplwise.services.skins import store as skins

    w = alarm
    _bound(w)
    with w["app"].state.db.connection(mode="read") as conn:
        visible = plan_anchor_scope.visibility(conn, principal_of("dev-dev"), w["floor"])
        assert visible is not None and not visible("ha_entity", PANEL) and visible("ha_entity", "light.lobby") and visible("camera", "any")
        assert plan_bakes.pixel_gate(conn, w["floor"], visible) == plan_bakes.PixelGate(False, False)
        assert plan_bakes.hidden_mask_cameras(conn, ["gone"], visible) == frozenset()
        assert plan_bakes.mask_view(None, conn, {"sha256": "ab", "bytes": 3}, visible).filtered is False
        assert skins.control_withheld({"recipe": None}, visible) is False
        assert plan_anchor_scope.visibility(conn, principal_of("dev-watch"), w["floor"]) is None


def test_a_mark_that_is_not_shown_is_not_placed_moved_or_removed(alarm):
    w, c, h = alarm, alarm["c"], as_user("placer")
    marks = {a["resource_id"]: a for a in c.get(f"{API}/floors/{w['floor']}/anchors").json()["anchors"]}
    for eid in (PANEL, w["bypass"]):
        body = {"resource_type": "ha_entity", "x": 0.4, "y": 0.4}
        there = c.post(f"{API}/floors/{w['floor']}/anchors", json={**body, "resource_id": eid}, headers=h)
        nowhere = c.post(f"{API}/floors/{w['floor']}/anchors", json={**body, "resource_id": "switch.no_such_device"}, headers=h)
        assert there.status_code == nowhere.status_code == 422 and there.json()["code"] == nowhere.json()["code"] and marks[eid]["id"] not in there.text
        path = f"{API}/map-anchors/{marks[eid]['id']}"
        assert c.patch(path, json={"revision": marks[eid]["revision"], "x": 0.9}, headers=h).status_code == 404
        assert c.delete(path, headers=h).status_code == 404
    assert c.delete(f"{API}/map-anchors/{marks['light.lobby']['id']}", headers=h).status_code == 204
    assert {a["resource_id"]: a["position"]["x"] for a in c.get(f"{API}/floors/{w['floor']}/anchors").json()["anchors"]} == {PANEL: 0.2, w["bypass"]: 0.2}


@pytest.fixture()
def events(alarm):
    """A camera beside the panel and one that is not placed; now: a movement at each camera, the panel armed, the panel once more under the
    camera's own row, and a door of the building."""
    w, c = alarm, alarm["c"]
    near, far = (c.post(f"{API}/cameras", json={"channel": n, "alias": a}).json()["id"] for n, a in ((1, "כניסה"), (2, "חצר")))
    assert c.post(f"{API}/floors/{w['floor']}/anchors", json={"resource_type": "camera", "resource_id": near, "x": 0.21, "y": 0.21}).status_code == 201
    now = dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=60)
    door = "binary_sensor.side_door"
    rows = (("e-near", "alertstream", "motion", near, {}), ("e-far", "alertstream", "motion", far, {}), ("e-panel", "ha", "other", None, {"entity_id": PANEL}),
            ("e-panel-cam", "ha", "other", near, {"entity_id": PANEL}), ("e-door", "ha", "door", None, {"entity_id": door}))
    with w["app"].state.db.connection() as conn:
        for n, (eid, source, kind, cam, d) in enumerate(rows):
            at = (now + dt.timedelta(seconds=n)).strftime("%Y-%m-%dT%H:%M:%SZ")
            details = {**d, "name": "לוח ראשי" if d.get("entity_id") == PANEL else "דלת צד", "from": "disarmed", "to": "armed_away"} if d else {}
            conn.execute("INSERT INTO events(id, source, raw_type, type, camera_id, channel, occurred_at, received_at, state, count, severity, confidence, details_json, "
                         "dedup_key, created_at) VALUES (?,?,'x',?,?,1,?,?,'none',1,'info','measured',?,?,?)",
                         (eid, source, kind, cam, at, at, json.dumps(details, ensure_ascii=False), f"t:{eid}", at))
    return {**w, "near": near, "far": far, "ids": {r[0] for r in rows}, "day": now.strftime("%Y-%m-%d")}


OWN_EVENTS = {"e-panel", "e-panel-cam"}


def test_the_surroundings_of_an_event_keep_the_same_rule(events):
    w, c = events, events["c"]
    for event in ("e-near", "e-far"):  # beside the panel; a camera that is not placed, so by time alone
        for user, shown in (("log", False), ("both", True)):
            r = c.get(f"{API}/events/{event}/correlation", headers=as_user(user))
            assert r.status_code == 200, r.text
            named = {e["entity_id"] for e in r.json()["entities"]} | {x.get("entity_id") for x in r.json()["links"]}
            assert (PANEL in named) is shown and (PANEL in r.text) is shown, (event, user)
        assert event == "e-far" or w["bypass"] not in c.get(f"{API}/events/{event}/correlation", headers=as_user("log")).text


def test_the_events_of_the_alarm_are_shown_to_holders_of_the_alarm(events):
    w, c = events, events["c"]
    for user, shown in (("log", w["ids"] - OWN_EVENTS), ("both", w["ids"])):
        h = as_user(user)

        def got(path: str, **params) -> dict:
            r = c.get(f"{API}/{path}", params=params, headers=h)
            assert r.status_code == 200, (user, path, r.text)
            assert user == "both" or PANEL not in r.text, (user, path)
            return r.json()

        assert {e["id"] for e in got("events")["events"]} == shown
        assert {e["id"] for e in got("events", floor_id=w["floor"])["events"]} == shown - {"e-far", "e-door"}
        assert {i for x in got("events/windows")["windows"] for i in x["event_ids"]} == shown
        assert got("events/summary")["today"]["total"] <= len(shown)
        assert {e["id"] for e in got(f"cameras/{w['near']}/events", date=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"))["events"]} <= shown
        facets = got("events/facets")
        assert {t["type"]: t["count"] for t in facets["types"]} == {"motion": 2, "door": 1, **({"other": 2} if user == "both" else {})}
        assert {s["source"]: s["count"] for s in facets["sources"]} == {"alertstream": 2, "ha": 3 if user == "both" else 1}
        sensors = [f["sensors"] for s in facets["places"] for b in s["buildings"] for f in b["floors"] if f["id"] == w["floor"]]
        assert sensors == [3 if user == "both" else 1]
        for eid in OWN_EVENTS:
            for tail in ("", "/correlation", "/route"):
                assert c.get(f"{API}/events/{eid}{tail}", headers=h).status_code == (200 if user == "both" else 404), (user, eid, tail)
        assert c.get(f"{API}/events/e-door", headers=h).status_code == 200


def test_the_events_of_the_alarm_are_handled_by_holders_of_the_alarm(events):
    w, c = events, events["c"]
    ids = sorted(w["ids"])
    for path, done in (("events/ack-many", "acked"), ("events/windows/groups", "event_ids")):
        r = c.post(f"{API}/{path}", json={"event_ids": ids}, headers=as_user("log"))
        assert r.status_code in (200, 201) and set(r.json()["skipped"]) == OWN_EVENTS and set(r.json()[done]) == w["ids"] - OWN_EVENTS, r.text
    assert c.post(f"{API}/events/e-panel/ack", headers=as_user("log")).status_code == 404
    assert c.post(f"{API}/events/e-panel/ack", headers=as_user("both")).status_code == 200


def test_a_panel_that_left_the_catalogue_keeps_the_same_rule(events):
    w, c = events, events["c"]
    for column, value in (("removed_at", "2026-09-16T00:00:00Z"), ("disabled", 1)):
        with w["app"].state.db.connection() as conn:
            conn.execute("UPDATE ha_entities SET removed_at = NULL, disabled = 0 WHERE entity_id = ?", (PANEL,))
            conn.execute(f"UPDATE ha_entities SET {column} = ? WHERE entity_id = ?", (value, PANEL))
        for user, shown in (("log", False), ("both", True)):
            for path in ("events", f"floors/{w['floor']}/anchors", f"floors/{w['floor']}/map"):
                r = c.get(f"{API}/{path}", headers=as_user(user))
                assert r.status_code == 200 and (PANEL in r.text) is shown, (column, user, path)


def test_an_event_that_is_not_shown_takes_no_place_on_the_page(events):
    w, c = events, events["c"]
    with w["app"].state.db.connection() as conn:
        for n in range(6):  # newer than everything else, more than a page
            at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            conn.execute("INSERT INTO events(id, source, raw_type, type, occurred_at, received_at, state, count, severity, confidence, details_json, dedup_key, created_at) "
                         "VALUES (?,'ha','x','other',?,?,'none',1,'info','measured',?,?,?)", (f"p{n}", at, at, json.dumps({"entity_id": PANEL}), f"t:p{n}", at))
    r = c.get(f"{API}/events", params={"source": "ha", "limit": 1}, headers=as_user("log"))
    assert r.status_code == 200 and [e["id"] for e in r.json()["events"]] == ["e-door"], r.text


def test_an_incident_is_opened_from_an_event_its_opener_is_shown(events):
    c = events["c"]
    assert c.put(f"{API}/incidents/settings", json={"settings": {"incident.enabled": True}}).status_code == 200
    for user, event, status in (("log", "e-panel", 404), ("log", "e-door", 201), ("both", "e-panel", 201)):
        r = c.post(f"{API}/incidents", json={"event_id": event}, headers=as_user(user))
        assert r.status_code == status, (user, event, r.text)


def test_an_event_that_is_not_shown_is_not_put_in_a_case(events):
    w, c = events, events["c"]
    bind(c, c.app.state.settings, "clerk", c.post(f"{API}/access/roles", json={"name": "תיקים", "permissions": ["map.read", "events.read", "cases.manage"], "sensitive": []}).json()["id"],
         "installation", "*")
    h = as_user("clerk")
    case = c.post(f"{API}/cases", json={"title": "בדיקה"}, headers=h)
    assert case.status_code == 201, case.text
    path = f"{API}/cases/{case.json()['id']}/items"
    assert c.post(path, json={"kind": "event", "event_id": "e-panel"}, headers=h).status_code == 404
    assert c.post(path, json={"kind": "event", "event_id": "e-door"}, headers=h).status_code == 201


def test_a_new_event_of_the_alarm_is_pushed_to_holders_of_the_alarm(events):
    from smplwise.routers.events import _visible
    from smplwise.services import events_ingest, events_store, ha_scope

    with events["app"].state.db.connection(mode="read") as conn:
        for user, shown in (("log", False), ("both", True)):
            sc = ha_scope.event_scope(conn, principal_of(f"dev-{user}"), "events.read")
            for eid in OWN_EVENTS:
                assert _visible(events_ingest.row_to_event(events_store.event_row(conn, eid)), sc.everything, sc) is shown, (user, eid)
            assert _visible(events_ingest.row_to_event(events_store.event_row(conn, "e-door")), sc.everything, sc) is True


def test_the_alerts_of_a_rule_about_the_alarm_keep_the_same_rule(events):
    from smplwise.services.notify_visibility import Reach

    w, c = events, events["c"]
    r = c.post(f"{API}/rules", json={"name": "כל האירועים", "trigger": {"types": ["other", "door"]}, "scope": {}, "window": {}, "cooldown_s": 0, "actions": []})
    assert r.status_code == 201, r.text
    rule = r.json()["id"]
    with w["app"].state.db.connection() as conn:
        for eid, entity in (("e-panel", PANEL), ("e-door", "binary_sensor.side_door")):
            conn.execute("INSERT INTO rule_alerts(id, rule_id, event_id, camera_id, entity_id, fired_at, occurred_at, reasons_json, message) "
                         "VALUES (?,?,?,NULL,?,?,?,'[]','x')", (f"a-{eid}", rule, eid, entity, "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"))
    for user, shown in (("log", {"a-e-door"}), ("both", {"a-e-panel", "a-e-door"})):
        got = c.get(f"{API}/rules/alerts", headers=as_user(user)).json()
        assert {a["id"] for a in got["alerts"]} == shown and got["unacked"] == len(shown), user
        dry = c.post(f"{API}/rules/dry-run", json={"rule_id": rule, "hours": 1}, headers=as_user(user))
        assert dry.status_code == 200 and ("e-panel" in dry.text) is (user == "both") and "e-door" in dry.text, dry.text
        with w["app"].state.db.connection(mode="read") as conn:
            note = {"subject_kind": "entity", "subject_id": PANEL, "category": "general",
                    "origin": {"events_scope": True, "alert_id": "a-e-panel", "event_id": "e-panel", "entity_id": PANEL}}
            assert Reach(conn, principal_of(f"dev-{user}")).can_see(note) is (user == "both")
    assert c.post(f"{API}/rules/alerts/a-e-panel/ack", headers=as_user("log")).status_code == 404
    assert c.post(f"{API}/rules/alerts/a-e-panel/ack", headers=as_user("both")).status_code == 200


def test_no_built_in_role_loses_an_alert_about_the_alarm(events):
    """Every built-in role that reads events keeps the events of the alarm and a rule's alert about it; every role with alarm.view keeps the
    alarm's own notifications, on the whole installation and on the floor of the panel."""
    from pathlib import Path

    import smplwise
    from smplwise.services.notify_visibility import Reach

    w, c = events, events["c"]
    s = c.app.state.settings
    roles = json.loads((Path(smplwise.__file__).parent / "roles.json").read_text(encoding="utf-8"))
    held = {r["id"]: set(r["permissions"]) for r in roles["roles"]}
    reads = sorted(n for n, p in held.items() if p & {"events.read", "*"})
    alarm_view = sorted(n for n, p in held.items() if p & {"alarm.view", "*"})
    assert reads and set(reads) <= set(alarm_view), "a built-in role that reads events also sees the alarm"
    rule_note = {"subject_kind": "entity", "subject_id": PANEL, "category": "security",
                 "origin": {"events_scope": True, "alert_id": "a", "event_id": "e-panel", "entity_id": PANEL}}
    own_note = {"subject_kind": "alarm_panel", "subject_id": PANEL, "category": "security", "origin": {}}
    for name in alarm_view:
        bind(c, s, f"all-{name}", name, "installation", "*")
        bind(c, s, f"floor-{name}", name, "floor", w["floor"])
    with w["app"].state.db.connection(mode="read") as conn:
        for name in alarm_view:
            everywhere = Reach(conn, principal_of(f"dev-all-{name}"))
            assert everywhere.can_see(own_note) and Reach(conn, principal_of(f"dev-floor-{name}")).can_see(own_note), name
            assert everywhere.can_see(rule_note) is (name in reads), name
    for name in reads:
        got = c.get(f"{API}/events", headers=as_user(f"all-{name}"))
        assert got.status_code == 200 and {e["id"] for e in got.json()["events"]} == w["ids"], name


def test_a_rule_alert_follows_a_closed_alarm_page_and_an_alarm_permission_of_one_place(events):
    """The alert of a local rule about the panel: not for a person to whom every page that uses the alarm is closed, and with the alarm permission of one floor
    alone only while the panel stands on that floor. The alarm's own notification follows the same permission, as before."""
    from smplwise.rbac import INSTALLATION, authorize
    from smplwise.services import page_routes
    from smplwise.services.notify_visibility import Reach
    from test_page_access_2770 import _choose

    w, c = events, events["c"]
    s = c.app.state.settings
    bind(c, s, "shut", "operator", "installation", "*")
    bind(c, s, "open", "operator", "installation", "*")
    _choose(s, "user", "dev-shut", mode="except", closed=["#/security/alarm", "#/system/security/alarm"])
    with w["app"].state.db.connection(mode="read") as conn:
        assert not authorize(conn, principal_of("dev-shut"), "alarm.view", INSTALLATION).allowed, "ALARM-PAGES-2830: no screen shows it, whatever else is open"
    _choose(s, "user", "dev-shut", mode="except", closed=sorted(page_routes.catalogue().owners["alarm.view"]))
    reader = c.post(f"{API}/access/roles", json={"name": "אירועים בלבד", "permissions": ["events.read"], "sensitive": []}).json()["id"]
    here = c.post(f"{API}/access/roles", json={"name": "אזעקה בקומה", "permissions": ["map.read", "alarm.view"], "sensitive": []}).json()["id"]
    bind(c, s, "near", reader, "installation", "*")
    bind(c, s, "near", here, "floor", w["floor"])
    rule_note = {"subject_kind": "entity", "subject_id": PANEL, "category": "security",
                 "origin": {"events_scope": True, "alert_id": "a", "event_id": "e-panel", "entity_id": PANEL}}
    door_note = {**rule_note, "subject_id": "binary_sensor.side_door", "origin": {**rule_note["origin"], "event_id": "e-door", "entity_id": "binary_sensor.side_door"}}
    own_note = {"subject_kind": "alarm_panel", "subject_id": PANEL, "category": "security", "origin": {}}

    def told(user: str) -> tuple[bool, bool, bool]:
        with w["app"].state.db.connection(mode="read") as conn:
            reach = Reach(conn, principal_of(f"dev-{user}"))
            return reach.can_see(rule_note), reach.can_see(own_note), reach.can_see(door_note)

    with w["app"].state.db.connection(mode="read") as conn:
        p = principal_of("dev-shut")
        assert authorize(conn, p, "events.read", INSTALLATION).allowed and not authorize(conn, p, "alarm.view", INSTALLATION).allowed
    assert told("open") == (True, True, True)
    assert told("shut") == (False, False, True)
    assert told("near") == (True, True, True)
    with w["app"].state.db.connection() as conn:
        conn.execute("UPDATE map_anchors SET effective_to = '2026-09-16T00:00:00Z' WHERE resource_id = ?", (PANEL,))
    assert told("near") == (False, False, True), "the panel stands nowhere now"
    assert told("open") == (True, True, True), "whoever holds the alarm everywhere is told wherever it stands"


def test_a_map_element_of_the_alarm_is_not_attached_by_whoever_is_not_shown_it(alarm):
    from smplwise.routers import tickets_map

    w = alarm
    with w["app"].state.db.connection(mode="read") as conn:
        for user, shown in (("dev", False), ("watch", True)):
            p = principal_of(f"dev-{user}")
            assert tickets_map._sees_element(conn, p, w["floor"], "ha_entity", PANEL, None) is shown
            assert tickets_map._hidden_item(conn, p, "ha_entity", PANEL) is not shown, "the name on the request is the general word then"
            assert tickets_map._sees_element(conn, p, w["floor"], "ha_entity", "light.lobby", None) is True


def test_a_mark_that_is_not_shown_stays_where_it_was(alarm):
    w, c = alarm, alarm["c"]
    lamp = next(a for a in c.get(f"{API}/floors/{w['floor']}/anchors").json()["anchors"] if a["resource_id"] == "light.lobby")
    r = c.patch(f"{API}/map-anchors/{lamp['id']}", json={"revision": lamp["revision"], "x": 0.6}, headers=as_user("placer"))
    assert r.status_code == 200 and r.json()["position"]["x"] == 0.6, r.text
    after = {a["resource_id"]: a["position"]["x"] for a in c.get(f"{API}/floors/{w['floor']}/anchors").json()["anchors"]}
    assert after == {PANEL: 0.2, w["bypass"]: 0.2, "light.lobby": 0.6}


def test_the_push_socket_sends_the_alarm_rows_to_holders_of_the_alarm(alarm):
    w, c = alarm, alarm["c"]

    def pushed(user: str, query: str = "") -> list[str]:
        out: list[str] = []
        with c.websocket_connect(f"{API}/ha/ws{query}", headers=as_user(user)) as ws:
            for eid, state in ((PANEL, "armed_away"), (PANEL, "disarmed"), ("light.lobby", "on"), ("light.lobby", "off")):
                assert c.post(f"{API}/ha/dev/states", json={"states": [{"entity_id": eid, "state": state}]}).status_code == 200
            while out.count("light.lobby") < 2:
                msg = json.loads(ws.receive_text())
                if msg["type"] == "entity_state_changed":
                    out.append(msg["payload"]["entity"]["entity_id"])
        return out

    for query in ("", "?for=map"):  # the floor map's own subscription (MAP-LIVE-STATE-2820) keeps the same rule
        assert set(pushed("dev", query)) == {"light.lobby"} and set(pushed("vera", query)) == {PANEL, "light.lobby"}, query


# ================================================================ a page that stays open

APP_UA = presence.APP_UA_MARK + "2.82 (iOS app)"


@pytest.fixture()
def sockets(settings):
    app = create_app(settings)
    c = TestClient(app)
    assert c.get(f"{API}/me").status_code == 200  # joni: the system administrator
    bind(c, settings, "dana", "operator", "installation", "*")
    assert c.get(f"{API}/me", headers=as_user("dana")).status_code == 200

    def gate(path: str, user: str = "dana", ua: str = "Mozilla/5.0") -> page_sources.SocketGate:
        ws = SimpleNamespace(scope={"path": f"{API}{path}", "root_path": "", "path_params": {}}, headers={"user-agent": ua})
        return page_sources.SocketGate(app.state.db, principal_of(f"dev-{user}"), ws)

    return {"c": c, "app": app, "gate": gate}


def _refusals(w) -> int:
    with w["app"].state.db.connection(mode="read") as conn:
        return conn.execute("SELECT COUNT(*) FROM audit_log WHERE action IN ('home_interface.gate.refused', 'presence.gate.refused')").fetchone()[0]


def _ends(ws, within: float) -> int:
    t0 = time.monotonic()
    while time.monotonic() - t0 < within:
        try:
            ws.receive_text()
        except WebSocketDisconnect as e:
            return e.code
    raise AssertionError(f"still open after {within} s")


def test_an_open_page_follows_the_home_interface_policy(sockets):
    """The home interface has the socket of the events for its house log, so that category is switched off as well."""
    w, c = sockets, sockets["c"]
    with c.websocket_connect(f"{API}/events/ws", headers=as_user("dana")) as ws:
        assert w["gate"]("/events/ws").open_now() is True
        assert c.put(f"{API}/home/policies/dev-dana", json={"home_only": True, "modules": ["lights"]}).status_code == 200
        t0 = time.monotonic()
        assert _ends(ws, 12) == 4403 and time.monotonic() - t0 < 10
    before = _refusals(w)
    assert w["gate"]("/events/ws").open_now() is False and w["gate"]("/me/ws").open_now() is True, "the home interface keeps its own"
    assert w["gate"]("/wall/ws").open_now() is False, "a page that the home interface does not have"
    assert w["gate"]("/events/ws", "joni").open_now() is True
    assert _refusals(w) == before, "asking again writes nothing"
    assert c.put(f"{API}/home/policies/dev-dana", json={"home_only": False}).status_code == 200
    assert w["gate"]("/events/ws").open_now() is True


def test_an_open_page_follows_the_required_sensors(sockets, monkeypatch):
    monkeypatch.setattr(page_sources, "RECHECK_S", 1.0)
    w, c = sockets, sockets["c"]
    with c.websocket_connect(f"{API}/events/ws", headers={**as_user("dana"), "User-Agent": APP_UA}) as ws:
        r = c.put(f"{API}/presence/settings", json={"enabled": True, "notice_text": "הודעה לעובדים: המערכת אוספת מיקום לצורך נוכחות.",
                                                    "required_sensors": {"enabled": True, "sensors": ["location"]}})
        assert r.status_code == 200, r.text
        assert _ends(ws, 12) == 4403
    before = _refusals(w)
    assert w["gate"]("/events/ws", ua=APP_UA).open_now() is False and w["gate"]("/events/ws").open_now() is True, "the browser is not covered by the policy"
    assert w["gate"]("/events/ws", "joni", APP_UA).open_now() is True and _refusals(w) == before
