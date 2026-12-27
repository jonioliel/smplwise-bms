"""ALARM-PAGES-2830: whoever closes the two alarm pages to a person takes the alarm off every screen of his, and arming and disarming with it, on
the server too. A setting of the installation keeps the older way. Fakes only: nothing leaves the process."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind, seed_tree
from test_alarm import BOSS, _bypass, _fresh_limits, _panels, alarm_app  # noqa: F401 - fixtures
from test_alarm import _act as _alarm
from test_page_access_2770 import _choose

from smplwise import startup_steps
from smplwise.rbac import permissions_anywhere
from smplwise.services import page_access, page_access_alarm, revocation
from smplwise.services.access_grants import principal_of

API = "/api/v1"
BOTH = ["#/security/alarm", "#/system/security/alarm"]
ALARM = {"alarm.view", "alarm.arm", "alarm.disarm", "alarm.bypass"}


@pytest.fixture()
def house(alarm_app):
    """Five site administrators of the installation; a panel and a light on the plan. shut: both alarm pages closed. listed: only the home and
    the shift pages open. half: one of the two closed. role: closed by the choice of another role alone. free: no choice."""
    app, s, c, calls, _answer = alarm_app
    ids = seed_tree(c)
    panels = _panels(c)["panels"]
    here = next(p for p in panels if any(z.get("bypass") for z in p["zones"]))
    for user in ("shut", "listed", "half", "free"):
        bind(c, s, user, "site_admin", "installation", "*")
        assert c.put(f"{API}/alarm/users/dev-{user}/policy", json={"arm_policy": "no_code", "disarm_policy": "no_code"}, headers=BOSS).status_code == 200
    _choose(s, "user", "dev-shut", mode="except", closed=BOTH)
    _choose(s, "user", "dev-listed", mode="only", open=["#/home", "#/shift/now", "#/explore/floors/f0"])
    _choose(s, "user", "dev-half", mode="except", closed=BOTH[:1])
    zone = next(z["entity_id"] for z in here["zones"] if z.get("bypass"))
    return {"app": app, "s": s, "c": c, "calls": calls, "ids": ids, "panel": here["entity_id"], "zone": zone}


def _rule(c, mode: str, headers: dict | None = None):
    return c.put(f"{API}/access/page-access/settings", json={"alarm_pages": mode}, headers=headers or {})


def _holds(w, user: str) -> set[str]:
    me = w["c"].get(f"{API}/me", headers=as_user(user))
    assert me.status_code == 200, me.text
    with w["app"].state.db.connection(mode="read") as conn:
        held = set(permissions_anywhere(conn, principal_of(f"dev-{user}")))
    return held & ALARM


@pytest.mark.parametrize("user", ["shut", "listed"])
def test_the_alarm_is_on_no_screen_and_is_not_operated(house, user):
    w, c = house, house["c"]
    who = as_user(user)
    assert _holds(w, user) == set()
    assert c.get(f"{API}/alarm/panels", headers=who).status_code == 403
    assert c.get(f"{API}/ha/entities/{w['panel']}", headers=who).status_code in (403, 404)
    for path in ("ha/entities", "devices/items"):
        r = c.get(f"{API}/{path}", headers=who)
        assert w["panel"] not in r.text, path
    for action in ("arm_away", "disarm"):
        assert _alarm(c, w["panel"], action, who, confirmed=True).status_code in (403, 404), action
    assert _bypass(c, w["zone"], True, who, confirmed=True).status_code in (403, 404)
    assert w["calls"] == [], "nothing was sent"


@pytest.mark.parametrize("user", ["half", "free"])
def test_one_open_alarm_page_keeps_the_alarm(house, user):
    w = house
    assert _holds(w, user) == ALARM
    assert w["c"].get(f"{API}/alarm/panels", headers=as_user(user)).status_code == 200
    r = _alarm(w["c"], w["panel"], "disarm", as_user(user), confirmed=True)
    assert r.status_code in (200, 202), r.text


def test_a_role_that_does_not_close_them_still_gives_the_alarm(house):
    """A choice of a role narrows that role alone, as for every page."""
    w, c = house, house["c"]
    bind(c, w["s"], "two", "operator", "installation", "*")
    _choose(w["s"], "role", "operator", mode="except", closed=BOTH)
    assert _holds(w, "two") == set()
    bind(c, w["s"], "two", "viewer", "installation", "*")
    assert _holds(w, "two") == {"alarm.view"}


def test_the_setting_keeps_the_older_way(house):
    w, c = house, house["c"]
    gen = revocation.generation("dev-shut")
    assert _rule(c, "pages").json() == {"alarm_pages": "pages"}
    assert revocation.generation("dev-shut") > gen, "open screens follow at once"
    assert _holds(w, "shut") == ALARM and _holds(w, "listed") == ALARM, "the home and shift pages use the alarm as well"
    assert c.get(f"{API}/alarm/panels", headers=as_user("shut")).status_code == 200
    assert _rule(c, "everywhere").status_code == 200
    assert _holds(w, "shut") == set()
    with w["app"].state.db.connection(mode="read") as conn:
        rows = [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'security.alarm_pages' ORDER BY rowid").fetchall()]
    assert rows == [{"mode": "pages", "was": "everywhere"}, {"mode": "everywhere", "was": "pages"}]


def test_the_setting_belongs_to_whoever_sets_the_access_of_others(house):
    w, c = house, house["c"]
    assert _rule(c, "pages", as_user("free")).status_code == 403
    assert _rule(c, "anything").status_code == 422
    doc = c.get(f"{API}/access/page-access/user/dev-shut").json()
    assert doc["alarm_pages"] == "everywhere"
    assert {"#/home", "#/shift/now"} <= set(doc["alarm_elsewhere"]) and not set(BOTH) & set(doc["alarm_elsewhere"])
    from smplwise.services import backup

    assert page_access.ALARM_KEY in backup.SETTINGS_KEEP
    assert w["calls"] == []


def test_the_administrators_are_told_once_how_many_people_it_is_about(house):
    w = house

    def started() -> list[dict]:
        startup_steps.tell_alarm_pages(w["app"], w["s"], [])
        with w["app"].state.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE source = 'access.alarm_pages'").fetchall()]

    with w["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (page_access_alarm.TOLD,))
        assert page_access_alarm.people(conn) == {"dev-shut", "dev-listed"}
    (row,) = started()
    assert ": 2." in row["body"] and row["severity"] == "info" and row["link"] == "#/system/access"
    assert not any(name in json.dumps(row, ensure_ascii=False) for name in ("shut", "listed")), "a number, never who"
    assert len(started()) == 1, "once"


def test_nobody_is_told_when_it_is_about_nobody(alarm_app):
    app, s, _c, _calls, _answer = alarm_app
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (page_access_alarm.TOLD,))
    startup_steps.tell_alarm_pages(app, s, [])
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM notifications WHERE source = 'access.alarm_pages'").fetchone()[0] == 0
        assert conn.execute("SELECT 1 FROM settings WHERE key = ?", (page_access_alarm.TOLD,)).fetchone()
