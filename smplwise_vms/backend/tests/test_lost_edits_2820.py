"""LOST-EDITS-2820: two people save the same thing. Each test is two forms opened on one state; the second save keeps what the first one changed."""
from __future__ import annotations

from conftest import as_user, seed_tree
from fastapi.testclient import TestClient

from smplwise.main import create_app

DELEGATION = "/api/v1/access/delegation"


def _role(c, name: str, **over) -> dict:
    r = c.post("/api/v1/access/roles", json={"name": name, "permissions": ["map.read"], "sensitive": [], **over})
    assert r.status_code == 201, r.text
    return r.json()


def test_a_role_is_added_or_taken_off_and_the_rest_of_the_list_stays(settings):
    c = TestClient(create_app(settings))
    seed_tree(c)
    night, day = _role(c, "לילה")["id"], _role(c, "יום", delegable=True)["id"]
    assert c.put(DELEGATION, json={"delegable_roles": ["viewer", "operator", day]}).status_code == 200
    # one form takes a built-in and a custom role off; the other, opened before that, adds one
    assert sorted(c.patch(DELEGATION, json={"remove": ["operator", day]}).json()["delegable_roles"]) == ["viewer"]
    assert set(c.patch(DELEGATION, json={"add": [night]}).json()["delegable_roles"]) == {"viewer", night}
    assert set(c.get(DELEGATION).json()["delegable_roles"]) == {"viewer", night}
    flags = {r["id"]: r["delegable"] for r in c.get("/api/v1/access/roles").json()["roles"] if r["id"] in (night, day)}
    assert flags == {night: True, day: False}
    # a second press of the same key changes nothing
    before = c.get(DELEGATION).json()
    assert c.patch(DELEGATION, json={"add": [night], "remove": ["operator"]}).json()["revision"] == before["revision"]


def test_the_rules_of_the_list_are_the_same_for_one_role(settings):
    c = TestClient(create_app(settings))
    seed_tree(c)
    big = _role(c, "ייצוא", sensitive=["video.export"])["id"]
    before = c.get(DELEGATION).json()["delegable_roles"]
    assert c.patch(DELEGATION, json={"add": ["system_admin"]}).json()["code"] == "system_role_not_delegable"
    assert c.patch(DELEGATION, json={"add": [big]}).json()["code"] == "sensitive_role_not_delegable"
    assert c.patch(DELEGATION, json={"add": ["custom-gone"]}).status_code == 404
    assert c.patch(DELEGATION, json={"delegable_roles": []}).status_code == 422
    c.get("/api/v1/me", headers=as_user("guard"))
    assert c.patch(DELEGATION, json={"add": ["viewer"]}, headers=as_user("guard")).status_code == 403
    assert c.get(DELEGATION).json()["delegable_roles"] == before
    # the whole list, as an older page sends it, still works
    assert c.put(DELEGATION, json={"delegable_roles": ["viewer"]}).json()["delegable_roles"] == ["viewer"]
