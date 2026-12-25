"""SCOPE-LISTS-2820: a list, a count and an open page follow the same scope as the record itself. Fakes only; every name is invented.

- Cases: the list, its counts and the case page show what the reader's cameras are in. The owner of a case, a reader of the whole
  installation, a case without items and a case with one item in reach stay as they were."""
from __future__ import annotations

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.db import now_iso
from smplwise.main import create_app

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
