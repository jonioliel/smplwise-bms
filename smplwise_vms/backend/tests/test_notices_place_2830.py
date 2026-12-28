"""NOTICES-PLACE-2830: who writes a notice to a floor, or to an area of it, is decided on that floor for every kind of manager. A notice to everybody, to a
group or to a role is addressed to people and asks no floor. A board of one building is decided at that building."""
from __future__ import annotations

import pytest
from conftest import as_user, bind, seed_tree
from test_notices_106 import API, _iso, _on
from test_page_routes_2770 import app_routes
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


# ---------------------------------------------------------------- the slides, and every route of a board

PICTURE = {"file": ("a.png", b"not a picture", "image/png")}
BODIES = {("PUT", "/notices/boards/{board_id}/items"): {"notice_ids": []}, ("PATCH", "/notices/boards/{board_id}/items"): {"changes": {"notice_ids": []}, "was": {"notice_ids": []}},
          ("PATCH", "/notices/promo-slides/{slide_id}"): {"title": "אחר"}}


@pytest.fixture()
def slides(w, boards):
    """One slide of the building's board, one of the whole site's, one of both."""
    ids = {name: w["c"].post(f"{API}/notices/promo-slides", json={"title": name, "board_ids": [boards[b] for b in on]}).json()["id"]
           for name, on in (("inside", ["inside"]), ("site", ["site"]), ("both", ["inside", "site"]))}
    return {**ids, "on": lambda name: {s["id"]: s for s in w["c"].get(f"{API}/notices/promo-slides/all").json()["slides"]}[ids[name]]["boards"]}


def test_every_route_of_a_board_or_a_slide_asks_the_building(w, boards, slides):
    """A route that is added later is met here too: it answers 403, or it is given the body it needs in BODIES. The routes of the TV know no person: they ask
    for the token of the board (`services/notices/display.py`), and answer 404 to a request that does not carry it."""
    with w["app"].state.db.connection() as conn:
        conn.execute("UPDATE notice_slides SET image_b64 = 'YQ==', image_mime = 'image/png' WHERE id = ?", (slides["inside"],))
    open_, asked = [], set()
    for method, path in app_routes(w["app"]):
        path = path.removeprefix(API)
        if not path.startswith("/notices/") or not {"{board_id}", "{slide_id}"} & set(path.split("/")):
            continue
        url = API + path.replace("{board_id}", boards["inside"]).replace("{slide_id}", slides["inside"]).replace("{slug}", "inside")
        assert "{" not in url, f"{path}: say here what the route needs"
        body = {"json": BODIES[method, path]} if (method, path) in BODIES else {"files": PICTURE} if method == "PUT" and path.endswith("/image") else {}
        r = w["c"].request(method, url, headers=as_user("bina"), **body)
        asked.add((method, path))
        if r.status_code != (404 if path.startswith("/notices/display/") else 403):
            open_.append(f"{method} {path}: {r.status_code} {r.text[:80]}")
    assert open_ == [] and len(asked) >= 24 and set(BODIES) <= asked, (open_, len(asked))
    assert slides["on"]("inside") == [boards["inside"]]


def test_a_slide_is_put_on_and_taken_off_by_who_may_run_the_board(w, boards, slides):
    c, h, url = w["c"], as_user("bina"), f"{API}/notices/promo-slides"
    inside, site = boards["inside"], boards["site"]
    patch = lambda name, user="bina", **body: c.patch(f"{url}/{slides[name]}", json=body, headers=as_user(user)).status_code  # noqa: E731
    assert c.post(url, json={"title": "חדשה", "board_ids": [site, inside]}, headers=h).status_code == 403
    assert (patch("site", board_ids=[site, inside]), patch("both", board_ids=[site]), patch("both", title="אחר")) == (403, 403, 403)
    assert set(slides["on"]("both")) == {inside, site} and slides["on"]("site") == [site]
    assert patch("both", title="both", text="", seconds=None, board_ids=[inside]) == 200, "her own board, and what the slide says stays"
    assert slides["on"]("both") == [inside]
    assert (patch("site", title="שלה", board_ids=[site]), patch("inside", "free", title="אחר", board_ids=[inside, site])) == (200, 200)
    assert c.post(url, json={"title": "חדשה", "board_ids": [site]}, headers=h).status_code == 200


def test_the_list_of_the_slides_leaves_out_those_of_the_building_alone(w, boards, slides):
    c, url = w["c"], f"{API}/notices/promo-slides"
    loose = c.post(url, json={"title": "בלי לוח", "board_ids": []}).json()["id"]
    seen = lambda r: {s["id"] for s in r.json()["slides"]}  # noqa: E731
    assert seen(c.get(f"{url}/all", headers=as_user("free"))) == {slides["inside"], slides["site"], slides["both"], loose}
    assert seen(c.get(f"{url}/all", headers=as_user("bina"))) == {slides["site"], slides["both"], loose}
    assert seen(c.delete(f"{url}/{loose}", headers=as_user("bina"))) == {slides["site"], slides["both"]}, "the answer of a change says the same"


def test_a_slide_keeps_its_place_on_a_board_that_does_not_change(w, boards, slides):
    c, url = w["c"], f"{API}/notices/boards/{boards['inside']}/slides"
    order = lambda: [s["id"] for s in c.get(url).json()["slides"]]  # noqa: E731
    assert order() == [slides["inside"], slides["both"]]
    assert c.patch(f"{API}/notices/promo-slides/{slides['inside']}", json={"board_ids": [boards["inside"], boards["site"]]}).status_code == 200
    assert order() == [slides["inside"], slides["both"]]


# ---------------------------------------------------------------- the boards of a notice

def test_a_notice_is_put_on_and_taken_off_a_board_by_who_may_there(w, boards):
    c, h, inside, site = w["c"], as_user("bina"), boards["inside"], boards["site"]
    make = lambda user, on: _write(w, user, {"everyone": True}, boards=on)  # noqa: E731
    assert make("bina", [site, inside]).status_code == 403 and make("bina", [site]).status_code == 200
    n = make("free", [inside]).json()["notice"]["id"]
    save = lambda **body: c.patch(f"{API}/notices/{n}", json=body, headers=h).status_code  # noqa: E731
    on = lambda: set(c.get(f"{API}/notices/{n}").json()["notice"]["boards"])  # noqa: E731
    assert (save(boards=[]), save(boards=[site])) == (403, 403) and on() == {inside}
    assert save(title="הודעה", boards=[inside]) == 200, "a save that changes nothing"
    assert save(boards=[inside, site]) == 200 and on() == {inside, site}, "her own board, beside it"


def test_a_notice_keeps_its_place_on_a_board_that_does_not_change(w, boards):
    c, inside = w["c"], boards["inside"]
    first, second = (_write(w, "free", {"everyone": True}, boards=[inside]).json()["notice"]["id"] for _ in range(2))
    order = lambda: [n["id"] for n in c.get(f"{API}/notices/boards/{inside}").json()["notices"]]  # noqa: E731
    before = order()
    assert set(before) == {first, second}
    for n in before:
        assert c.patch(f"{API}/notices/{n}", json={"boards": [inside, boards["site"]]}).status_code == 200
        assert order() == before


def test_a_notice_of_a_board_alone_is_managed_where_the_board_is(w, boards):
    """Addressed to nobody, as a message to the residents is: it lives on its boards."""
    c, h = w["c"], as_user("bina")
    ids = {name: _write(w, "free", {}, title=name, boards=[boards[b] for b in on]).json()["notice"]["id"] for name, on in
           (("inside", ["inside"]), ("both", ["inside", "site"]), ("site", ["site"]), ("loose", []))}
    assert _titles(w, "free") == set(ids) and _titles(w, "bina") == {"site", "loose"}
    for name in ("inside", "both"):
        url = f"{API}/notices/{ids[name]}"
        for r in (c.get(url, headers=h), c.patch(url, json={"title": "אחר"}, headers=h), c.patch(url, json={"audience": {"everyone": True}}, headers=h),
                  c.post(f"{url}/publish", headers=h), c.post(f"{url}/archive", headers=h), c.get(f"{url}/reads", headers=h), c.delete(url, headers=h)):
            assert r.status_code == 404, (r.request.method, r.request.url, r.text)
        kept = c.get(url).json()["notice"]
        assert (kept["title"], kept["state"]) == (name, "draft")
    assert c.patch(f"{API}/notices/{ids['site']}", json={"title": "שלה"}, headers=h).status_code == 200
    assert c.delete(f"{API}/notices/{ids['both']}", headers=as_user("free")).status_code == 200


def test_what_a_notice_says_is_changed_by_who_may_at_every_board_that_shows_it(w, boards):
    """The rule of the slides: the text, the times, the audience, publishing, archiving and deleting are of every board that shows the notice."""
    c, h, inside, site = w["c"], as_user("bina"), boards["inside"], boards["site"]
    ids = {name: _write(w, "free", {"everyone": True}, title=name, boards=[boards[b] for b in on]).json()["notice"]["id"] for name, on in
           (("inside", ["inside"]), ("both", ["inside", "site"]), ("site", ["site"]))}
    for name in ("inside", "both"):
        url = f"{API}/notices/{ids[name]}"
        before = c.get(url).json()["notice"]
        same = {k: before[k] for k in ("title", "body", "severity", "pinned", "starts_at", "ends_at", "audience", "boards")}
        for body in ({"title": "אחר"}, {"title": "אחר", "audience": {}}, {"audience": {}}, {"audience": {"roles": ["viewer"]}}, {"body": "אחר"}, {"severity": "alert"},
                     {"pinned": True}, {"dwell_s": 20}, {"when_text": "מחר"}, {"until_archived": True}, {"starts_at": _iso(24)}, {"title": "אחר", "boards": [site]}):
            r = c.patch(url, json=body, headers=h)
            assert (r.status_code, r.json()["code"]) == (403, "forbidden"), (name, body, r.text)
        for r in (c.post(f"{url}/publish", headers=h), c.post(f"{url}/archive", headers=h), c.delete(url, headers=h)):
            assert (r.status_code, r.json()["code"]) == (403, "forbidden"), (name, r.request.method, r.request.url, r.text)
        assert c.patch(url, json=same, headers=h).status_code == 200, "a save that changes nothing"
        kept = c.get(url).json()["notice"]
        assert {k: kept[k] for k in same} == same and kept["state"] == "draft"
    url = f"{API}/notices/{ids['site']}"
    for r in (c.patch(url, json={"title": "שלה"}, headers=h), c.post(f"{url}/publish", headers=h), c.post(f"{url}/archive", headers=h)):
        assert r.status_code == 200, r.text
    assert c.patch(f"{API}/notices/{ids['both']}", json={"title": "אחר"}, headers=as_user("free")).status_code == 200


def test_a_notice_is_added_to_a_board_from_the_board_by_who_manages_it(w, boards):
    """`rina` may run every board. A notice she does not manage is answered as one that is not there; one that is on the board already stays."""
    c, h, url = w["c"], as_user("rina"), f"{API}/notices/boards/{boards['site']}/items"
    closed, hers = (_write(w, "free", {"floors": [w[f]]}).json()["notice"]["id"] for f in ("f2", "f3"))
    said = lambda r: (r.status_code, {k: v for k, v in r.json().items() if k != "correlation_id"})  # noqa: E731
    put = lambda *ids, by=h: c.put(url, json={"notice_ids": list(ids)}, headers=by)  # noqa: E731
    assert said(put(closed)) == said(put("no-such-notice")) and put(closed).status_code == 422
    assert said(put(hers, closed)) == said(put(hers, "no-such-notice"))
    assert put(hers).json()["notice_ids"] == [hers]
    assert put(closed, hers, by=as_user("free")).status_code == 200
    assert put(hers, closed).json()["notice_ids"] == [hers, closed], "the order of what is on the board"
    alone = _write(w, "free", {}, boards=[boards["inside"]]).json()["notice"]["id"]
    assert said(put(alone, by=as_user("bina"))) == said(put("no-such-notice", by=as_user("bina"))), "it is managed where its board is"


def test_the_boards_that_are_offered_to_a_manager_are_those_he_may_use(w, boards):
    c = w["c"]
    bind(c, w["s"], "dana", "notices_manage", "installation", "*")
    _deny(w["app"], "dana", "notices_manage", ("building", boards["building"]))
    offered = lambda user: c.get(f"{API}/notices/boards", headers=as_user(user)).json()  # noqa: E731
    assert (offered("dana")["full"], [b["name"] for b in offered("dana")["boards"]]) == (False, ["site"])
    assert {b["name"] for b in offered("rina")["boards"]} == {"inside", "site"}, "one floor alone is refused to her"


def test_a_manager_of_a_floor_uses_the_boards_of_its_building(w, boards):
    """And those of the whole site, as before; a board of a building he has no part in is not his."""
    c = w["c"]
    other = c.post(f"{API}/sites/{w['ids']['site']}/buildings", json={"name": "מבנה ב"}).json()["id"]
    assert c.post(f"{API}/buildings/{other}/floors", json={"name": "קומה 1", "level": 1}).status_code < 300
    there = c.post(f"{API}/notices/boards", json={"name": "there", "slug": "there"}).json()["board"]["id"]
    assert c.patch(f"{API}/notices/boards/{there}", json={"building_id": other}).status_code == 200
    bind(c, w["s"], "flora", "notices_manage", "floor", w["f3"])
    bind(c, w["s"], "tamar", "notices_manage", "building", boards["building"])
    for user in ("flora", "tamar"):
        make = lambda *on: _write(w, user, {"floors": [w["f3"]]}, boards=list(on))  # noqa: B023,E731
        assert make(boards["inside"], boards["site"]).status_code == 200 and make(there).status_code == 403, user
        n = make(boards["site"]).json()["notice"]["id"]
        assert c.put(f"{API}/notices/boards/{there}/items", json={"notice_ids": [n]}, headers=as_user(user)).status_code == 403
        assert {b["name"] for b in c.get(f"{API}/notices/boards", headers=as_user(user)).json()["boards"]} == {"inside", "site"}
    assert _write(w, "free", {"everyone": True}, boards=[there]).status_code == 200
