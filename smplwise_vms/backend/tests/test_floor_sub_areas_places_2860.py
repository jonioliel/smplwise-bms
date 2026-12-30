"""FLOOR-SUBAREAS-2850, continued in 2.86: the division goes by the floors of the map a place stands on, as the names of the places do
(building_scope.place_scopes). The list holds what the person manages the content of, and every write asks for each place it touches."""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user, bind, seed_tree
from test_floor_sub_areas_2850 import FLOORS, URL, app, c, make, put, rooms, sync  # noqa: F401 - fixtures and helpers

from smplwise.db import now_iso

HIM = as_user("manager")


@pytest.fixture()
def w(app, c, settings) -> dict[str, Any]:  # noqa: F811
    """The floor f2 is ours to divide for `manager`, f3 is not. Rooms 18 and 19 are of f2 and are drawn on the map of the other floor."""
    ids = seed_tree(c)
    sync(app, rooms((20, "f3")))
    bind(c, settings, "manager", "system_admin", "installation", "*")
    r = c.post("/api/v1/access/roles", json={"name": "תוכן", "permissions": ["site.content.configure"], "sensitive": []})
    assert r.status_code in (200, 201), r.text
    with app.state.db.connection() as conn:
        for f, mine in (("f2", "floor2"), ("f3", "floor3")):
            conn.execute("INSERT INTO home_floor_links(ha_floor_id, floor_id, updated_at) VALUES (?, ?, ?)", (f, ids[mine], now_iso()))
        for n in (18, 19):
            draw(conn, ids["floor3"], f"r{n}")
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('d1', 'user', 'dev-manager', ?, 'floor', ?, 'deny', 1, 'test', '2026-01-01T00:00:00Z')", (r.json()["id"], ids["floor3"]))
    subs = {"north": make(c, "צפון", 12, 13), "mixed": make(c, "מעורב", 17, 18), "south": make(c, "דרום", 19), "other": make(c, "רחוק", 20, floor="f3"), "empty": make(c, "ריק")}
    return {"app": app, "c": c, **ids, "subs": subs}


def draw(conn, floor: str, area: str) -> None:
    conn.execute("INSERT INTO spatial_zones(id, floor_id, name, kind, polygon_json, ha_area_id, revision, created_at, updated_at) VALUES (?, ?, 'חדר', 'room', '[]', ?, 1, ?, ?)",
                 (f"z-{area}", floor, area, now_iso(), now_iso()))


def held(w) -> list[tuple[Any, ...]]:
    with w["app"].state.db.connection(mode="read") as conn:
        return [tuple(r) for sql in ("SELECT id, ha_floor_id, name, position FROM floor_sub_areas ORDER BY id", "SELECT area_id, sub_area_id, detached_seen_at FROM area_sub_areas ORDER BY area_id")
                for r in conn.execute(sql)]


def told(w, headers: dict[str, str] | None = None) -> dict[str, Any]:
    r = w["c"].get(URL, headers=headers or {})
    assert r.status_code == 200, r.text
    return r.json()


def refused(w, method: str, path: str, body: dict[str, Any] | None = None) -> None:
    before = held(w)
    r = w["c"].request(method, f"{URL}{path}", json=body, headers=HIM)
    assert (r.status_code, held(w) == before) == (403, True), (method, path, body, r.text)


def test_the_list_holds_the_places_a_person_manages(w):
    s, all_ = w["subs"], told(w)
    assert [f["floor_id"] for f in all_["floors"]] == ["f2", "f3"] and len(all_["floors"][0]["sub_areas"]) == 4, "whoever manages it all has it as before"
    his = told(w, HIM)
    assert [f["floor_id"] for f in his["floors"]] == ["f2"]
    floor = his["floors"][0]
    assert {r["area_id"] for r in floor["rooms"]} == {"r12", "r13", "r17"}
    assert {x["sub_area_id"]: x["area_ids"] for x in floor["sub_areas"]} == {s["north"]: ["r12", "r13"], s["mixed"]: ["r17"], s["empty"]: []}
    text = w["c"].get(URL, headers=HIM).text
    assert not [x for x in ("קומה 3", "דרום", "רחוק", "חדר 18", "חדר 19", "חדר 20", s["south"], s["other"]) if x in text]


def test_a_write_asks_for_every_place_it_touches(w):
    s = w["subs"]
    refused(w, "POST", "", {"floor_id": "f3", "name": "חדש"})
    refused(w, "POST", "", {"floor_id": "f3", "name": "רחוק"})
    for sid in (s["other"], s["south"], s["mixed"]):
        refused(w, "PATCH", f"/{sid}", {"name": "אחר"})
        refused(w, "PATCH", f"/{sid}", {"position": 0})
        refused(w, "DELETE", f"/{sid}")
    refused(w, "PATCH", f"/{s['north']}", {"floor_id": "f3"})
    for sid, areas in ((None, ["r20"]), (None, ["r12", "r19"]), (s["north"], ["r19"]), (s["north"], ["r17", "r20"]), (s["other"], ["r12"]), (s["other"], ["r20"])):
        refused(w, "PUT", "/rooms", {"sub_area_id": sid, "area_ids": areas})
    refused(w, "POST", "/detached/seen", {"area_ids": ["r12", "r20"]})


def test_what_a_person_manages_is_divided_as_before(w):
    c, s = w["c"], w["subs"]
    r = c.post(URL, json={"floor_id": "f2", "name": "מזרח"}, headers=HIM)
    assert r.status_code == 201, r.text
    for sid in (r.json()["sub_area_id"], s["mixed"], None):
        assert c.put(f"{URL}/rooms", json={"sub_area_id": sid, "area_ids": ["r12", "r17"]}, headers=HIM).json() == {"moved": 2}
    assert c.patch(f"{URL}/{s['north']}", json={"name": "אגף צפון", "position": 0}, headers=HIM).status_code == 200
    assert c.delete(f"{URL}/{s['north']}", headers=HIM).status_code == 200
    assert c.post(f"{URL}/detached/seen", json={"area_ids": ["r12", "nowhere"]}, headers=HIM).json() == {"seen": 0}
    assert c.delete(f"{URL}/none", headers=HIM).status_code == 404


def test_a_room_that_left_is_told_to_who_manages_both_ends(w):
    s = w["subs"]
    sync(w["app"], rooms((13, "f3"), (20, "f2")))
    assert {d["area_id"] for d in told(w)["detached"]} == {"r13", "r20"}
    assert told(w, HIM)["detached"] == [], "one went to a floor that is not his, one came from there"
    refused(w, "POST", "/detached/seen", {"area_ids": ["r13"]})
    refused(w, "POST", "/detached/seen", {"area_ids": ["r20"]})
    refused(w, "PUT", "/rooms", {"sub_area_id": s["north"], "area_ids": ["r20"]})
    refused(w, "PUT", "/rooms", {"sub_area_id": None, "area_ids": ["r20"]})


def test_a_room_that_is_gone_is_told_by_where_it_was(w):
    with w["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities")
        draw(conn, w["floor3"], "r12")
        conn.execute("INSERT INTO home_area_links(area_id, floor_id, updated_at) VALUES ('r13', ?, ?)", (w["floor3"], now_iso()))
    sync(w["app"], [r for r in rooms() if r["area_id"] not in ("r12", "r13", "r17", "r20")])
    assert {d["area_id"] for d in told(w)["detached"]} == {"r12", "r13", "r17", "r20"}
    assert [d["area_id"] for d in told(w, HIM)["detached"]] == ["r17"]


def test_a_floor_that_is_gone_is_told_by_what_it_was_linked_to(w):
    c, s = w["c"], w["subs"]
    sync(w["app"], [{**r, "floor_id": "f4"} for r in rooms()], [{"floor_id": "f4", "name": "קומה 4", "level": 4}])
    assert {f["floor_id"] for f in told(w)["lost_floors"]} == {"f2", "f3"}
    his = told(w, HIM)["lost_floors"]
    assert [(f["floor_id"], {x["sub_area_id"] for x in f["sub_areas"]}) for f in his] == [("f2", {s["north"], s["mixed"], s["empty"]})]
    refused(w, "PATCH", f"/{s['other']}", {"floor_id": "f4"})
    refused(w, "PATCH", f"/{s['mixed']}", {"floor_id": "f4"})
    refused(w, "DELETE", f"/{s['south']}")
    assert c.patch(f"{URL}/{s['north']}", json={"floor_id": "f4"}, headers=HIM).status_code == 200


@pytest.mark.parametrize("how", ["moved", "gone"])
def test_a_sub_area_stands_for_the_rooms_it_keeps_too(w, how):
    s = w["subs"]
    if how == "moved":
        sync(w["app"], rooms((20, "f3"), (18, "f3"), (19, "f3")))
    else:
        with w["app"].state.db.connection() as conn:
            conn.execute("DELETE FROM ha_entities WHERE area_id IN ('r18', 'r19')")
        sync(w["app"], [r for r in rooms((20, "f3")) if r["area_id"] not in ("r18", "r19")])
    his = told(w, HIM)
    assert {x["sub_area_id"]: x["area_ids"] for x in his["floors"][0]["sub_areas"]} == {s["north"]: ["r12", "r13"], s["mixed"]: ["r17"], s["empty"]: []}
    assert his["detached"] == []
    for sid in (s["south"], s["mixed"]):
        refused(w, "PATCH", f"/{sid}", {"name": "אחר"})
        refused(w, "DELETE", f"/{sid}")


def test_the_order_is_moved_among_the_sub_areas_that_are_told(w):
    c, s = w["c"], w["subs"]
    for i, k in enumerate(("south", "mixed", "north", "empty")):
        assert c.patch(f"{URL}/{s[k]}", json={"position": i}).status_code == 200

    def order(headers: dict[str, str] | None = None) -> list[str]:
        back = {v: k for k, v in s.items()}
        return [back[x["sub_area_id"]] for x in told(w, headers)["floors"][0]["sub_areas"]]

    def to(k: str, position: int) -> list[str]:
        r = c.patch(f"{URL}/{s[k]}", json={"position": position}, headers=HIM)
        assert r.status_code == 200, r.text
        return order(HIM)

    assert order(HIM) == ["mixed", "north", "empty"]
    assert to("north", 2) == ["mixed", "empty", "north"]
    assert to("north", 0) == ["north", "mixed", "empty"]
    assert to("north", 1) == ["mixed", "north", "empty"]
    assert to("north", 99) == ["mixed", "empty", "north"]
    assert order()[0] == "south", "the one that is not told keeps its place"
    assert c.patch(f"{URL}/{s['north']}", json={"position": 1}).status_code == 200 and order() == ["south", "north", "mixed", "empty"], "all of them, for whoever has them all"


def test_a_name_that_is_not_free_is_answered_by_what_the_person_is_told(w):
    s = w["subs"]
    assert w["c"].post(URL, json={"floor_id": "f2", "name": "מעורב"}, headers=HIM).status_code == 409
    refused(w, "POST", "", {"floor_id": "f2", "name": "דרום"})
    refused(w, "PATCH", f"/{s['north']}", {"name": "דרום"})


OTHER_ROOMS = "בתת האזור הזה יש גם חדרים שאין לך הרשאה לנהל. מי שמנהל את כל הקומות יכול לשנות אותו."
STILL_THERE = "אחד החדרים שסימנת עדיין רשום בקומה שאין לך הרשאה לנהל. שום חדר לא הועבר."


def said(w, method: str, path: str, body: dict[str, Any] | None = None) -> str:
    before = held(w)
    r = w["c"].request(method, f"{URL}{path}", json=body, headers=HIM)
    assert (r.status_code, r.json()["code"], held(w) == before) == (403, "forbidden", True), r.text
    if r.json()["user_message"] in (OTHER_ROOMS, STILL_THERE):
        assert r.json()["details"] == {} and not [x for x in ("קומה 3", "חדר 18", "חדר 19", "חדר 20", w["floor3"], "r18", "r20") if x in r.text]
    return r.json()["user_message"]


def test_a_refusal_says_why_where_the_person_sees_the_sub_area_or_the_room(w):
    s = w["subs"]
    for method, body in (("PATCH", {"name": "אחר"}), ("PATCH", {"position": 0}), ("DELETE", None)):
        assert said(w, method, f"/{s['mixed']}", body) == OTHER_ROOMS
        for sid in (s["south"], s["other"]):
            assert said(w, method, f"/{sid}", body) not in (OTHER_ROOMS, STILL_THERE), "nothing is said of one that he is not told of"
    for areas in (["r19"], ["r12", "r20"]):
        assert said(w, "PUT", "/rooms", {"sub_area_id": s["north"], "area_ids": areas}) not in (OTHER_ROOMS, STILL_THERE)
    sync(w["app"], rooms((20, "f2")))
    for sid in (s["north"], None):
        assert said(w, "PUT", "/rooms", {"sub_area_id": sid, "area_ids": ["r12", "r20"]}) == STILL_THERE
    assert said(w, "PUT", "/rooms", {"sub_area_id": s["other"], "area_ids": ["r12"]}) not in (OTHER_ROOMS, STILL_THERE)
    en = {"Accept-Language": "en", **HIM}
    r = w["c"].put(f"{URL}/rooms", json={"sub_area_id": s["north"], "area_ids": ["r20"]}, headers=en)
    assert r.status_code == 403
