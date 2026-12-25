"""LOST-EDITS-2820: two people save the same thing. Each test is two forms opened on one state; the second save keeps what the first one changed."""
from __future__ import annotations

from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient
from generator_world import make_generator

from smplwise.db import Database
from smplwise.main import create_app
from test_generator import API as GENERATOR, detect, gid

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


BANNER = "/api/v1/intercom/calls/settings"


def _stored(c) -> dict:
    s = c.get(BANNER).json()["settings"]
    return {**s, "roles": sorted(s["roles"]), "stations": sorted(s["stations"])}


def _change(c, was: dict, **changes):
    return c.patch(BANNER, json={"changes": changes, "was": {k: was[k] for k in changes}})


def test_the_call_banner_keeps_the_role_that_was_added_meanwhile(settings):
    c = TestClient(create_app(settings))
    seed_tree(c)
    assert c.put(BANNER, json={"mode": "roles", "roles": ["system_admin"], "stations": ["s1", "s2"], "sound": True}).status_code == 200
    opened = _stored(c)  # both forms are open on this
    assert _change(c, opened, roles=["system_admin", "operator"]).status_code == 200
    assert _change(c, opened, sound=False).status_code == 200
    assert _stored(c) == {"mode": "roles", "roles": ["operator", "system_admin"], "stations": ["s1", "s2"], "sound": False}
    # one adds a role and a station, the other took one of each off
    now = _stored(c)
    assert _change(c, now, roles=["operator"], stations=["s1"]).status_code == 200
    assert _change(c, now, roles=[*now["roles"], "viewer"], stations=["s1", "s2", "s3"]).status_code == 200
    assert (_stored(c)["roles"], _stored(c)["stations"]) == (["operator", "viewer"], ["s1", "s3"])


def test_the_call_banner_asks_when_both_changed_one_field(settings):
    c = TestClient(create_app(settings))
    seed_tree(c)
    c.put(BANNER, json={"mode": "roles", "roles": ["operator"], "stations": ["s1"], "sound": True})
    opened = _stored(c)
    assert _change(c, opened, mode="everyone", stations=[]).status_code == 200  # all stations
    for mine in ({"mode": "off"}, {"stations": ["s1", "s2"]}):
        for _press in range(2):  # a second press of the same form is refused too
            r = _change(c, opened, **mine)
            assert (r.status_code, r.json()["code"], r.json()["details"]["fields"]) == (409, "changed_meanwhile", list(mine))
    assert _stored(c)["mode"] == "everyone" and _stored(c)["stations"] == []
    assert _change(c, _stored(c), mode="off").status_code == 200  # after the choice


def test_the_call_banner_of_an_older_page_still_saves(settings):
    c = TestClient(create_app(settings))
    seed_tree(c)
    whole = {"mode": "roles", "roles": ["operator"], "stations": ["s1"], "sound": False}
    assert c.put(BANNER, json=whole).json()["settings"] == whole
    assert c.put(BANNER, json={"sound": True}).json()["settings"] == {**whole, "sound": True}  # what is not sent stays
    assert c.patch(BANNER, json={"changes": {"sound": False}, "was": {}}).status_code == 422
    assert c.patch(BANNER, json={"changes": {"other": 1}, "was": {"other": 0}}).status_code == 422
    c.get("/api/v1/me", headers=as_user("guard"))
    assert c.patch(BANNER, json={"changes": {"sound": False}, "was": {"sound": True}}, headers=as_user("guard")).status_code == 403


# ---------------------------------------------------------------- a notice

NOTICES = "/api/v1/notices"


def _notice(client, settings, **over) -> tuple[dict, dict]:
    assert client.patch(f"{NOTICES}/settings", json={"enabled": True}).status_code == 200
    tree = seed_tree(client)
    bind(client, settings, "dana", "viewer", "floor", tree["floor2"])
    bind(client, settings, "omer", "viewer", "floor", tree["floor3"])
    r = client.post(NOTICES, json={"title": "הפסקת מים", "body": "מחר", "audience": {"everyone": True}, "publish": True, "push": False, **over})
    assert r.status_code == 200, r.text
    return tree, r.json()["notice"]


def _seen(client, nid: str) -> dict:
    return client.get(f"{NOTICES}/{nid}").json()["notice"]


def test_a_notice_keeps_the_audience_that_was_narrowed_while_its_text_was_corrected(client, settings):
    tree, opened = _notice(client, settings)
    url = f"{NOTICES}/{opened['id']}"
    narrow = client.patch(url, json={"audience": {"floors": [tree["floor2"]]}, "revision": opened["revision"]})
    assert narrow.status_code == 200 and narrow.json()["notice"]["revision"] != opened["revision"]
    for _press in range(2):
        r = client.patch(url, json={"title": "הפסקת מים ביום ב'", "revision": opened["revision"]})
        assert (r.status_code, r.json()["code"]) == (409, "changed_meanwhile")
        assert client.post(f"{url}/resend", json={"revision": opened["revision"]}).json()["code"] == "changed_meanwhile"
    now = _seen(client, opened["id"])
    assert (now["title"], now["audience"]["floors"], now["push_generation"]) == ("הפסקת מים", [tree["floor2"]], 0)
    saved = client.patch(url, json={"title": "הפסקת מים ביום ב'", "revision": now["revision"]}).json()["notice"]  # the form after it looked again
    assert saved["audience"]["floors"] == [tree["floor2"]]
    sent = client.post(f"{url}/resend", json={"revision": saved["revision"]})
    assert sent.status_code == 200 and sent.json()["push"]["recipients"] < 3
    # a page that knows no revision, and what the system writes beside the notice, are not in the way
    assert _seen(client, opened["id"])["revision"] == saved["revision"]
    assert client.patch(url, json={"body": "מחר בבוקר"}).status_code == 200


def test_a_draft_that_moved_is_not_published_as_it_was_seen(client, settings):
    tree, opened = _notice(client, settings, publish=False)
    url = f"{NOTICES}/{opened['id']}"
    assert client.patch(url, json={"audience": {"floors": [tree["floor2"]]}}).status_code == 200
    assert client.post(f"{url}/publish", json={"push": True, "revision": opened["revision"]}).json()["code"] == "changed_meanwhile"
    assert _seen(client, opened["id"])["status"] == "draft"
    now = _seen(client, opened["id"])
    assert client.post(f"{url}/publish", json={"push": False, "revision": now["revision"]}).status_code == 200
    # it is published now: a form that still shows a draft has to look again
    assert client.patch(url, json={"title": "אחר", "revision": now["revision"]}).status_code == 409


# ---------------------------------------------------------------- the default routing of a generator severity

def test_the_routing_of_a_severity_that_nobody_had_set(settings):
    db = Database(settings.db_path)
    c = TestClient(create_app(settings))
    c.get("/api/v1/me")
    make_generator(db, "full", model="DSE7320")
    detect(db)
    url = f"{GENERATOR}/devices/{gid(db)}/severity-routing/alert"
    assert c.put(url, json={"recipients": {"roles": ["operator"], "users": []}, "row_version": 0}).json()["row_version"] == 1
    for _press in range(2):
        r = c.put(url, json={"recipients": {"roles": ["site_admin"], "users": []}, "row_version": 0})
        assert (r.status_code, r.json()["code"]) == (409, "revision_conflict")
    assert c.put(url, json={"recipients": {"roles": ["operator", "site_admin"], "users": []}, "row_version": 1}).json()["row_version"] == 2
    assert c.put(url, json={"channels": ["push"]}).status_code == 200  # an older page


# ---------------------------------------------------------------- the outgoing mail

MAIL = "/api/v1/notify/email"


def test_the_mail_form_keeps_the_address_that_was_added_meanwhile(client):
    first = {"host": "mail.example.com", "port": 587, "security": "starttls", "user": "", "from": "arx@example.com", "recipients": ["a@example.com"], "link_base": "https://arx.example.com"}
    assert client.put(MAIL, json=first).status_code == 200
    opened = client.get("/api/v1/notify/settings").json()["email"]
    assert opened["link_base"] == "https://arx.example.com" and opened["revision"] == client.get(MAIL).json()["revision"]
    assert client.put(MAIL, json={**first, "recipients": ["a@example.com", "b@example.com"], "revision": opened["revision"]}).status_code == 200
    for _press in range(2):
        r = client.put(MAIL, json={**first, "port": 465, "security": "tls", "revision": opened["revision"]})
        assert (r.status_code, r.json()["code"]) == (409, "changed_meanwhile")
    now = client.get(MAIL).json()
    assert (now["recipients"], now["port"]) == (["a@example.com", "b@example.com"], 587)
    assert client.put(MAIL, json={**first, "recipients": now["recipients"], "port": 465, "revision": now["revision"]}).json()["recipients"] == now["recipients"]
    assert client.put(MAIL, json=first).status_code == 200  # an older page
    assert client.put(MAIL, json={**first, "revision": 7}).status_code == 422
