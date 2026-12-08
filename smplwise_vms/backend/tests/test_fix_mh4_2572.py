"""FIX-MH4-2572 (fourth deep review of 2.57, maps / home: docs/review/DEEP-REVIEW-2572-MAPS-HOME.md on review/DEEP4-2572-MAPS-HOME).
Each test fails on the train head before the change (57e454601) and passes after it.

- MH4-02: "restore structure" replaced the DRAFT with the archived structure; unpublished draft work was kept in no history row. Now a
  draft that differs from the published structure is refused (409 `draft_pending`, nothing written) unless the caller says it may be
  discarded (`discard_draft`, after the person confirmed the warning); the audit row says whether a draft was discarded.
- MH4-07: POST /announcements takes a `client_request_id`; the same id again (a second press after a lost answer) answers with the first
  announcement and speaks nothing; a refused request frees its id.
- MH4-09: POST /floors/{id}/zones/accept takes a `client_request_id`; the same id again returns the first answer - the rooms once.
- MH4-05: GET /home/overview carries the installation's zone (`time_zone`) for the home interface's clock, guest window and night mode."""
from __future__ import annotations

import json

import pytest
from conftest import seed_tree
from fastapi.testclient import TestClient
from test_announcements import API as ANN, enable, world  # noqa: F401 - the fixture
from test_home_interface import _client as home_client, app  # noqa: F401 - the fixture
from test_plan_geometry_api import WALL, _save, _setup

from smplwise.main import create_app

API = "/api/v1"
RECT = [{"x": 0.1, "y": 0.1}, {"x": 0.4, "y": 0.1}, {"x": 0.4, "y": 0.4}, {"x": 0.1, "y": 0.4}]


# ------------------------------------------------------------------------------------------------ MH4-02

def _two_published(c, vid):
    _save(c, vid, [WALL], 0)
    assert c.post(f"{API}/plan-versions/{vid}/geometry/publish").status_code == 200
    _save(c, vid, [dict(WALL, thickness_m=0.3)], 1)
    assert c.post(f"{API}/plan-versions/{vid}/geometry/publish").status_code == 200
    versions = c.get(f"{API}/plan-versions/{vid}/geometry/versions").json()["versions"]
    return next(v["id"] for v in versions if v["status"] == "archived")


def _draft_walls(c, vid):
    return c.get(f"{API}/plan-versions/{vid}/geometry?draft=true").json()["doc"]["walls"]


def test_restore_refuses_while_the_draft_holds_unpublished_work_and_keeps_it(settings):
    app_, c, _ids, vid, _ = _setup(settings)
    archived = _two_published(c, vid)
    extra = dict(WALL, id="w2", polyline=[[0.1, 0.6], [0.6, 0.6]])
    assert _save(c, vid, [dict(WALL, thickness_m=0.3), extra], 2).status_code == 200  # an hour of drawing, autosaved, not published
    r = c.post(f"{API}/plan-versions/{vid}/geometry/rollback", json={"geometry_id": archived})
    assert r.status_code == 409 and r.json()["code"] == "draft_pending", r.text
    assert [w["id"] for w in _draft_walls(c, vid)] == ["w1", "w2"], "nothing was written: the draft is as it was"
    pub = c.get(f"{API}/plan-versions/{vid}/geometry").json()["doc"]["walls"]
    assert pub[0]["thickness_m"] == 0.3, "the published structure did not change either"
    # the person confirmed the warning: restored, the draft replaced, and the audit says a draft was discarded
    ok = c.post(f"{API}/plan-versions/{vid}/geometry/rollback", json={"geometry_id": archived, "discard_draft": True})
    assert ok.status_code == 200, ok.text
    assert [w["id"] for w in _draft_walls(c, vid)] == ["w1"] and _draft_walls(c, vid)[0]["thickness_m"] == 0.2
    with app_.state.db.connection() as conn:
        rows = conn.execute("SELECT details_json FROM audit_log WHERE action = 'geometry.rollback' ORDER BY rowid").fetchall()
    assert [json.loads(r[0])["draft_discarded"] for r in rows] == [True]


def test_restore_with_a_draft_equal_to_the_published_structure_needs_no_confirmation(settings):
    app_, c, _ids, vid, _ = _setup(settings)
    archived = _two_published(c, vid)
    r = c.post(f"{API}/plan-versions/{vid}/geometry/rollback", json={"geometry_id": archived})
    assert r.status_code == 200, r.text
    with app_.state.db.connection() as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'geometry.rollback'").fetchone()
    assert json.loads(row[0])["draft_discarded"] is False


# ------------------------------------------------------------------------------------------------ MH4-09

def test_import_rooms_twice_with_the_same_request_id_creates_them_once(settings):
    c = TestClient(create_app(settings))
    ids = seed_tree(c)
    floor = ids["floor2"]
    body = {"candidates": [{"polygon": RECT, "name": "סלון"}, {"polygon": RECT, "name": "מטבח"}], "replace_auto": False, "client_request_id": "imp-1"}
    first = c.post(f"{API}/floors/{floor}/zones/accept", json=body)
    assert first.status_code == 201, first.text
    again = c.post(f"{API}/floors/{floor}/zones/accept", json=body)  # the answer was lost; the person pressed again
    assert again.status_code == 201 and again.json()["created"] == first.json()["created"]
    names = [z["name"] for z in c.get(f"{API}/floors/{floor}/zones").json()["zones"]]
    assert sorted(names) == ["מטבח", "סלון"], names
    other = c.post(f"{API}/floors/{floor}/zones/accept", json={**body, "client_request_id": "imp-2"})
    assert other.status_code == 201 and len(c.get(f"{API}/floors/{floor}/zones").json()["zones"]) == 4, "a new id is a new import"


def test_import_rooms_repeat_after_the_rooms_were_removed_creates_them_again(settings):
    c = TestClient(create_app(settings))
    ids = seed_tree(c)
    floor = ids["floor2"]
    body = {"candidates": [{"polygon": RECT}], "client_request_id": "imp-3"}
    first = c.post(f"{API}/floors/{floor}/zones/accept", json=body).json()["created"]
    assert c.delete(f"{API}/zones/{first[0]}").status_code in (200, 204)
    again = c.post(f"{API}/floors/{floor}/zones/accept", json=body)
    assert again.status_code == 201 and again.json()["created"] != first


def test_recent_requests_refuses_a_second_press_while_the_first_runs():
    from smplwise.services import recent_requests  # inside: the module is new (the other tests of this file still run on the base)

    memo = recent_requests.RecentRequests()
    assert memo.begin(("k", 1)) is None
    with pytest.raises(Exception) as e:
        memo.begin(("k", 1))
    assert getattr(e.value, "code", "") == "request_in_progress"
    memo.failed(("k", 1))
    assert memo.begin(("k", 1)) is None, "a request that failed frees its id"
    memo.done(("k", 1), {"id": "a"})
    assert memo.begin(("k", 1)) == {"id": "a"}


# ------------------------------------------------------------------------------------------------ MH4-07

def test_announcement_same_request_id_is_spoken_once(world):  # noqa: F811
    _app, c, fake, keys, _s = world
    enable(c, keys)
    body = {"scope": "area", "ref": "living", "text": "ארוחת ערב מוכנה", "client_request_id": "ann-1"}
    first = c.post(ANN, json=body)
    assert first.status_code == 200 and first.json()["status"] == "sent", first.text
    again = c.post(ANN, json=body)  # a lost answer, the second press sends the same id
    assert again.status_code == 200 and again.json()["id"] == first.json()["id"]
    assert len(fake.calls) == 1, "announced once"


def test_announcement_refused_frees_its_request_id(world):  # noqa: F811
    _app, c, fake, keys, _s = world
    body = {"scope": "area", "ref": "living", "text": "x", "client_request_id": "ann-2"}
    assert 400 <= c.post(ANN, json=body).status_code < 500  # announcements are not set up yet: refused, nothing spoken
    enable(c, keys)
    assert c.post(ANN, json=body).status_code == 200 and len(fake.calls) == 1


# ------------------------------------------------------------------------------------------------ MH4-05

def test_overview_carries_the_installation_zone(app):  # noqa: F811
    c = home_client(app)
    assert c.get(f"{API}/home/overview").json()["time_zone"] == "Asia/Jerusalem"
    with app[0].state.db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('time.zone', 'Europe/Berlin') ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    assert c.get(f"{API}/home/overview").json()["time_zone"] == "Europe/Berlin"
