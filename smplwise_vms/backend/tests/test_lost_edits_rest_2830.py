"""LOST-EDITS-REST-2830: two managers with the same form open. Whoever saves second changes only what he changed himself; what both changed is refused
and named, and pressing again without having seen the other's value is refused again. Every name is invented; nothing is sent anywhere."""
from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest
from conftest import as_user, bind

from smplwise.db import Database, set_setting
from smplwise.services import insights_common as ic

API = "/api/v1"
CLOUD = {"name": "Copy", "kind": "s3", "enabled": False, "config": {"endpoint": "https://s3.example.net", "bucket": "arx-bk", "region": "auto", "prefix": "arx", "path_style": True}, "secrets": {},
         "retention": {"keep_last": 2, "keep_daily": 0, "keep_weekly": 0, "keep_monthly": 0}}


@pytest.fixture()
def w(client, settings):
    """joni and dana are system administrators; olga and ben are operators with an address."""
    client.get(f"{API}/me")
    for user, role in (("dana", "system_admin"), ("olga", "operator"), ("ben", "operator"), ("vic", "viewer")):
        bind(client, settings, user, role, "installation", "*")
    db = Database(settings.db_path)
    with db.connection() as conn:
        for key in (ic.SW_REPORT, "reports.shift.enabled", "notices.enabled"):
            set_setting(conn, key, "true")
        for u in ("olga", "ben"):
            conn.execute("UPDATE users SET email = ? WHERE username = ?", (f"{u}@example.com", u))
    return SimpleNamespace(c=client, db=db)


class Place:
    """One form: where it is saved, how its saved values are read, and three edits: two of different fields and one more of the first."""

    def __init__(self, w: Any, path: str, read: Any, one: dict[str, Any], other: dict[str, Any], again: dict[str, Any]) -> None:
        self.w, self.path, self.read, self.one, self.other, self.again = w, path, read, one, other, again

    def save(self, changes: dict[str, Any], was: dict[str, Any], user: str = "joni") -> tuple[int, Any]:
        r = self.w.c.patch(API + self.path, json={"changes": changes, "was": {k: was[k] for k in changes}}, headers=as_user(user))
        return r.status_code, r.json()


def get(w, path: str) -> dict[str, Any]:
    r = w.c.get(API + path)
    assert r.status_code == 200, r.text
    return r.json()


def notice(w, title: str) -> str:
    r = w.c.post(f"{API}/notices", json={"title": title, "body": "x"})
    assert r.status_code in (200, 201), r.text
    return (r.json().get("notice") or r.json())["id"]


def place(w, name: str) -> Place:
    if name == "external":
        return Place(w, "/access-grants/settings", lambda: get(w, "/access-grants/settings"), {"digest_day": 2}, {"digest_hour": 9}, {"digest_day": 4})
    if name == "monthly":
        return Place(w, "/reports/building/delivery", lambda: get(w, "/reports/building/delivery")["config"], {"dom": 5}, {"at": "09:30"}, {"dom": 7})
    if name == "shift":
        return Place(w, "/shift-handovers/delivery", lambda: get(w, "/shift-handovers/delivery")["config"], {"at": "06:45"}, {"unattended": True}, {"at": "08:15"})
    if name == "home":
        def read() -> dict[str, Any]:
            return next(u for u in get(w, "/home/policies")["users"] if u["username"] == "olga")
        return Place(w, f"/home/policies/{read()['user_id']}", read, {"default_interface": "home"}, {"guests": True}, {"default_interface": "full"})
    raise AssertionError(name)


PLACES = ("external", "monthly", "shift", "home")


@pytest.mark.parametrize("name", PLACES)
def test_two_managers_who_changed_different_things_both_keep_them(w, name):
    p = place(w, name)
    opened = p.read()
    assert p.save(p.one, opened)[0] == 200
    status, said = p.save(p.other, opened, "dana")
    assert status == 200, said
    now = p.read()
    assert {k: now[k] for k in {**p.one, **p.other}} == {**p.one, **p.other}


@pytest.mark.parametrize("name", ["external", "monthly", "shift"])
def test_what_both_changed_is_refused_named_and_refused_again(w, name):
    p = place(w, name)
    opened = p.read()
    assert p.save(p.one, opened)[0] == 200
    mine = {**p.again, **p.other}
    for _press in range(2):
        status, said = p.save(mine, opened, "dana")
        assert (status, said["code"]) == (409, "changed_meanwhile"), said
        assert said["details"]["fields"] == list(p.again)
        now = p.read()
        assert {k: now[k] for k in p.one} == p.one and {k: now[k] for k in p.other} == {k: opened[k] for k in p.other}, "nothing of a refused save is kept"
    assert p.save(mine, p.read(), "dana")[0] == 200, "after the other's value was read, the choice is saved"
    now = p.read()
    assert {k: now[k] for k in mine} == mine


def test_the_same_choice_by_both_is_not_a_conflict(w):
    p = place(w, "external")
    opened = p.read()
    assert p.save(p.one, opened)[0] == 200 and p.save(p.one, opened, "dana")[0] == 200


@pytest.mark.parametrize("name", PLACES)
def test_who_may_not_save_may_not_save_this_way_either(w, name):
    p = place(w, name)
    before = p.read()
    assert p.save(p.one, before, "vic")[0] == 403
    assert {k: p.read()[k] for k in p.one} == {k: before[k] for k in p.one}


@pytest.mark.parametrize("name", PLACES)
def test_a_field_that_the_form_does_not_have_is_refused(w, name):
    p = place(w, name)
    assert p.save({"nothing_like_it": 1}, {"nothing_like_it": 0})[0] == 422


# ---------------------------------------------------------------- lists

def test_the_people_of_the_shift_summary_that_two_managers_chose_are_all_chosen(w):
    p = place(w, "shift")
    with w.db.connection(mode="read") as conn:
        ids = {r["username"]: r["id"] for r in conn.execute("SELECT id, username FROM users").fetchall()}
    opened = p.read()
    assert p.save({"email_users": [ids["olga"]]}, opened)[0] == 200
    status, said = p.save({"email_users": [ids["ben"]]}, opened, "dana")
    assert status == 200, said
    assert sorted(p.read()["email_users"]) == sorted([ids["olga"], ids["ben"]])


def test_the_rooms_and_the_categories_of_a_person(w):
    p = place(w, "home")
    modules = get(w, "/home/policies")["modules"]
    a, b, *rest = modules
    assert p.save({"modules": modules}, p.read())[0] == 200
    opened = p.read()
    assert p.save({"modules": [m for m in modules if m != a]}, opened)[0] == 200
    status, said = p.save({"modules": [m for m in modules if m != b]}, opened, "dana")
    assert status == 200, said
    assert sorted(p.read()["modules"]) == sorted(rest)
    opened = p.read()
    assert p.save({"modules": [*rest, a]}, opened)[0] == 200
    status, said = p.save({"modules": [*rest, b]}, opened, "dana")
    assert status == 200, said
    assert p.read()["modules"] is None, "all of them again: also those of a later version"


def test_notices_that_two_managers_added_to_a_board_and_took_off_it(w):
    first, second, third = (notice(w, t) for t in ("Lift", "Water", "Garden"))
    r = w.c.post(f"{API}/notices/boards", json={"name": "Lobby", "slug": "lobby"})
    assert r.status_code in (200, 201), r.text
    bid = r.json()["board"]["id"]
    path = f"/notices/boards/{bid}/items"
    assert w.c.put(API + path, json={"notice_ids": [first]}).status_code == 200
    p = Place(w, path, lambda: {"notice_ids": [n["id"] for n in get(w, f"/notices/boards/{bid}")["notices"]]}, {}, {}, {})
    opened = p.read()
    assert p.save({"notice_ids": [first, second]}, opened)[0] == 200
    status, said = p.save({"notice_ids": [first, third]}, opened, "dana")
    assert status == 200, said
    assert sorted(p.read()["notice_ids"]) == sorted([first, second, third])
    assert p.save({"notice_ids": [third]}, opened | {"notice_ids": [first, third]}, "dana")[0] == 200, "taking one off leaves the other's"
    assert sorted(p.read()["notice_ids"]) == sorted([second, third])


# ---------------------------------------------------------------- a target of the backup: its row has a revision

def test_a_backup_target_that_was_saved_meanwhile_is_not_written_over(w):
    r = w.c.post(f"{API}/backups/offbox/targets", json=CLOUD)
    assert r.status_code == 201, r.text
    opened = r.json()
    path = f"{API}/backups/offbox/targets/{opened['id']}"
    first = w.c.put(path, json={**CLOUD, "name": "Copy in the other building", "revision": opened["revision"]})
    assert first.status_code == 200, first.text
    mine = {**CLOUD, "config": {**CLOUD["config"], "prefix": "other"}, "revision": opened["revision"]}
    for _press in range(2):
        r = w.c.put(path, json=mine, headers=as_user("dana"))
        assert (r.status_code, r.json()["code"]) == (409, "settings_stale"), r.text
        [now] = get(w, "/backups/offbox")["targets"]
        assert now["name"] == "Copy in the other building" and now["config"]["prefix"] == "arx" and now["revision"] == first.json()["revision"]
    r = w.c.put(path, json={**mine, "name": now["name"], "revision": now["revision"]}, headers=as_user("dana"))
    assert r.status_code == 200 and r.json()["config"]["prefix"] == "other" and r.json()["name"] == "Copy in the other building"
    assert w.c.put(path, json=CLOUD).status_code == 200, "a screen of before sends no revision and saves as it did"


def test_a_target_that_was_switched_meanwhile_counts_as_saved(w):
    opened = w.c.post(f"{API}/backups/offbox/targets", json=CLOUD).json()
    path = f"{API}/backups/offbox/targets/{opened['id']}"
    assert w.c.patch(path, json={"enabled": False}).status_code == 200
    assert w.c.put(path, json={**CLOUD, "revision": opened["revision"]}).status_code == 409
