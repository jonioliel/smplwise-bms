"""NOTICES-PLACE-2830: who writes a notice to a floor, or to an area of it, is decided on that floor for every kind of manager. A notice to everybody, to a
group or to a role is addressed to people and asks no floor. A board of one building is decided at that building."""
from __future__ import annotations

import pytest
from conftest import as_user, bind, seed_tree
from test_notices_106 import API, _iso, _on
from test_place_deny_2830 import _deny


@pytest.fixture()
def w(client, settings):
    """`free` manages the notices of the whole installation; `rina` too, except on floor 2, and `bina` except in the whole building."""
    _on(client)
    ids = seed_tree(client)
    app = client.app
    with app.state.db.connection() as conn:
        building = conn.execute("SELECT building_id FROM floors WHERE id = ?", (ids["floor2"],)).fetchone()[0]
    for user in ("free", "rina", "bina"):
        bind(client, settings, user, "notices_manage", "installation", "*")
    _deny(app, "rina", "notices_manage", ("floor", ids["floor2"]))
    _deny(app, "bina", "notices_manage", ("building", building))
    return {"c": client, "s": settings, "app": app, "ids": ids, "f2": ids["floor2"], "f3": ids["floor3"]}


def _write(w, user: str, audience: dict, **more):
    return w["c"].post(f"{API}/notices", json={"title": "הודעה", "audience": audience, **more}, headers=as_user(user))


def _refused(r) -> None:
    assert (r.status_code, r.json()["code"]) == (403, "audience_out_of_scope"), r.text


def _titles(w, user: str) -> set[str]:
    return {n["title"] for n in w["c"].get(f"{API}/notices?scope=all", headers=as_user(user)).json()["notices"]}


def test_a_notice_to_a_floor_asks_that_floor(w):
    f2, f3 = w["f2"], w["f3"]
    assert _write(w, "free", {"floors": [f2]}).status_code == 200
    _refused(_write(w, "rina", {"floors": [f2]}))
    _refused(_write(w, "rina", {"floors": [f2, f3]}))
    assert _write(w, "rina", {"floors": [f3]}).status_code == 200
    for floor in (f2, f3):
        _refused(_write(w, "bina", {"floors": [floor]}))


def test_an_area_is_judged_by_its_floor(w):
    r = w["c"].post(f"{API}/floors/{w['f2']}/zones", json={"name": "לובי", "kind": "room", "polygon": [{"x": x, "y": y} for x, y in ((0.1, 0.1), (0.5, 0.1), (0.5, 0.5))]})
    assert r.status_code == 201, r.text
    _refused(_write(w, "rina", {"areas": [r.json()["id"]]}))
    assert _write(w, "free", {"areas": [r.json()["id"]]}).status_code == 200


@pytest.mark.parametrize("audience", [{"everyone": True}, {"roles": ["viewer"]}])
def test_a_notice_to_people_asks_no_floor(w, audience):
    for user in ("free", "rina", "bina"):
        assert _write(w, user, audience, severity="critical", publish=True, ends_at=_iso(2)).status_code == 200, user


def test_roles_beside_a_denied_floor_do_not_open_it(w):
    _refused(_write(w, "rina", {"roles": ["viewer"], "floors": [w["f2"]]}))


def test_a_notice_of_the_floor_is_not_changed_published_archived_or_deleted(w):
    c, h = w["c"], as_user("rina")
    n = c.post(f"{API}/notices", json={"title": "קומה 2", "audience": {"floors": [w["f2"]]}}).json()["notice"]
    mine = c.post(f"{API}/notices", json={"title": "קומה 3", "audience": {"floors": [w["f3"]]}}).json()["notice"]
    url = f"{API}/notices/{n['id']}"
    for r in (c.patch(url, json={"title": "אחר"}, headers=h), c.post(f"{url}/publish", headers=h), c.post(f"{url}/archive", headers=h), c.delete(url, headers=h)):
        assert r.status_code in (403, 404), (r.request.url, r.text)
    kept = c.get(url).json()["notice"]
    assert (kept["title"], kept["state"]) == ("קומה 2", "draft")
    _refused(c.patch(f"{API}/notices/{mine['id']}", json={"audience": {"floors": [w["f2"]]}}, headers=h))
    assert c.patch(f"{API}/notices/{mine['id']}", json={"title": "קומה 3 שוב"}, headers=h).status_code == 200


def test_the_managers_list_holds_what_he_may_change(w):
    for title, audience in (("קומה 2", {"floors": [w["f2"]]}), ("קומה 3", {"floors": [w["f3"]]}), ("לכולם", {"everyone": True})):
        assert w["c"].post(f"{API}/notices", json={"title": title, "audience": audience}).status_code == 200
    assert _titles(w, "free") == {"קומה 2", "קומה 3", "לכולם"}
    assert _titles(w, "rina") == {"קומה 3", "לכולם"} and _titles(w, "bina") == {"לכולם"}
    ask = lambda user, floor: w["c"].post(f"{API}/notices/audience/preview", json={"audience": {"floors": [floor]}}, headers=as_user(user)).json()["in_scope"]  # noqa: E731
    assert (ask("rina", w["f2"]), ask("rina", w["f3"]), ask("free", w["f2"])) == (False, True, True), "the dialog says so before the save"


def test_a_person_still_reads_a_notice_that_is_addressed_to_him(w):
    """Reading follows the audience of the notice, as before."""
    n = w["c"].post(f"{API}/notices", json={"title": "קומה 2", "audience": {"floors": [w["f2"]]}, "publish": True}).json()["notice"]
    before = w["c"].get(f"{API}/notices", headers=as_user("free")).json()["notices"]
    after = w["c"].get(f"{API}/notices", headers=as_user("rina")).json()["notices"]
    assert [x["id"] for x in before] == [x["id"] for x in after] == [n["id"]]


@pytest.fixture()
def boards(w):
    """A board of the building and a board of the whole site; `bina` and `free` run the boards of the installation, `bina` not those of the building."""
    c = w["c"]
    with w["app"].state.db.connection() as conn:
        building = conn.execute("SELECT building_id FROM floors WHERE id = ?", (w["f2"],)).fetchone()[0]
    for user in ("free", "bina"):
        bind(c, w["s"], user, "notices_boards", "installation", "*")
    _deny(w["app"], "bina", "notices_boards", ("building", building))
    ids = {slug: c.post(f"{API}/notices/boards", json={"name": slug, "slug": slug}).json()["board"]["id"] for slug in ("inside", "site")}
    assert c.patch(f"{API}/notices/boards/{ids['inside']}", json={"building_id": building}).status_code == 200
    return {**ids, "building": building}


def test_a_board_of_a_building_is_run_by_who_may_there(w, boards):
    c, h, inside, site = w["c"], as_user("bina"), f"{API}/notices/boards/{boards['inside']}", f"{API}/notices/boards/{boards['site']}"
    names = lambda user: {b["name"] for b in c.get(f"{API}/notices/boards", headers=as_user(user)).json()["boards"]}  # noqa: E731
    assert (names("free"), names("bina")) == ({"inside", "site"}, {"site"})
    asks = [("get", "", None), ("patch", "", {"name": "אחר"}), ("post", "/rotate-token", None), ("get", "/link", None), ("get", "/preview", None), ("get", "/slides", None),
            ("put", "/slides", {"slide_ids": []}), ("put", "/items", {"notice_ids": []}), ("delete", "", None)]
    for method, path, body in asks:
        r = c.request(method, f"{inside}{path}", headers=h, **({"json": body} if body is not None else {}))
        assert r.status_code == 403, (method, path, r.status_code, r.text)
    kept = c.get(inside).json()["board"]
    assert (kept["name"], kept["building_id"]) == ("inside", boards["building"])
    assert c.patch(site, json={"name": "כל האתר"}, headers=h).status_code == 200
    assert c.patch(site, json={"building_id": boards["building"]}, headers=h).status_code == 403, "a board is not moved into the building either"
    assert c.get(inside, headers=as_user("free")).status_code == 200
