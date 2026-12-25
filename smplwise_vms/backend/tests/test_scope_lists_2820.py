"""SCOPE-LISTS-2820: a list, a count and an open page follow the same scope as the record itself. Fakes only; every name is invented.

- Cases: the list, its counts and the case page show what the reader's cameras are in. The owner of a case, a reader of the whole
  installation, a case without items and a case with one item in reach stay as they were.
- The alarm's own rows (a panel, a zone's bypass control) need alarm.view in the catalogue, the search, the map and the push socket, as in
  the devices area."""
from __future__ import annotations

import json
import re
from dataclasses import replace

import fake_alarm
import pytest
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import alarm as alarm_svc
from smplwise.services import ha_client, ha_sync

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
        assert {k: v for k, v in got.json().items() if k != "request_id"} == {k: v for k, v in none.json().items() if k != "request_id"}, (method, tail)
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
    installation: dev (device states, no alarm.view) and vera (a viewer, with it); guest is a dev of floor 2; placer places devices there."""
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

    def role(name: str, *more: str) -> str:
        r = c.post(f"{API}/access/roles", json={"name": name, "permissions": ["map.read", "entity.state.read", "devices.read", *more]})
        assert r.status_code in (200, 201), r.text
        return r.json()["id"]

    plain = role("התקנים")
    bind(c, s, "dev", plain, "installation", "*")
    bind(c, s, "guest", plain, "floor", floor)
    bind(c, s, "placer", role("מיקום התקנים", "placement.edit"), "installation", "*")
    bind(c, s, "vera", "viewer", "installation", "*")
    return {"c": c, "app": app, "floor": floor, "bypass": bypass, "own": {e for e in managed if e.split(".")[0] in ("alarm_control_panel", "switch", "select")}}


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

    def found(user: str, q: str) -> set[str]:
        r = c.get(f"{API}/search", params={"q": q}, headers=as_user(user))
        assert r.status_code == 200, r.text
        return set(re.findall(r'"id": ?"([a-z_]+\.[a-z0-9_]+)"', r.text))

    assert PANEL in found("vera", PANEL) and PANEL not in found("dev", PANEL) and PANEL not in found("guest", PANEL)
    assert w["bypass"] in found("vera", w["bypass"]) and w["bypass"] not in found("dev", w["bypass"])
    assert "light.lobby" in found("dev", "light.lobby")


def test_the_map_shows_the_alarm_rows_to_holders_of_the_alarm(alarm):
    w, c = alarm, alarm["c"]

    def placed(user: str) -> dict:
        r = c.get(f"{API}/floors/{w['floor']}/map", headers=as_user(user))
        assert r.status_code == 200, r.text
        return {a["resource_id"]: a["entity"] for a in r.json()["anchors"] if a["resource_type"] == "ha_entity"}

    assert set(placed("dev")) == set(placed("guest")) == {"light.lobby"}
    assert set(placed("vera")) == {PANEL, w["bypass"], "light.lobby"} and placed("vera")[PANEL]["state"]
    edit = placed("placer")
    assert set(edit) == {PANEL, w["bypass"], "light.lobby"} and edit[PANEL] is None and edit[w["bypass"]] is None, "whoever places devices keeps the mark, without the state"
    assert edit["light.lobby"]["state"] == "off"


def test_the_push_socket_sends_the_alarm_rows_to_holders_of_the_alarm(alarm):
    w, c = alarm, alarm["c"]

    def pushed(user: str) -> list[str]:
        out: list[str] = []
        with c.websocket_connect(f"{API}/ha/ws", headers=as_user(user)) as ws:
            for eid, state in ((PANEL, "armed_away"), (PANEL, "disarmed"), ("light.lobby", "on"), ("light.lobby", "off")):
                assert c.post(f"{API}/ha/dev/states", json={"states": [{"entity_id": eid, "state": state}]}).status_code == 200
            while out.count("light.lobby") < 2:
                msg = json.loads(ws.receive_text())
                if msg["type"] == "entity_state_changed":
                    out.append(msg["payload"]["entity"]["entity_id"])
        return out

    assert set(pushed("dev")) == {"light.lobby"} and set(pushed("vera")) == {PANEL, "light.lobby"}
