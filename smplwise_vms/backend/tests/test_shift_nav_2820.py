"""SHIFT-NAV-2820: the shift page moved from `#/live/shift` to `#/shift/now`. A page choice saved before the move keeps its meaning:
what was open stays open, what was closed stays closed, and the page is not "new". The phone menu has one new option."""
from __future__ import annotations

import json
import shutil

from shift_world_2820 import World

from smplwise import db as dbmod
from smplwise.db import Database, now_iso
from smplwise.services import mobile_options, page_access, page_routes, user_prefs

OLD, NEW = "#/live/shift", "#/shift/now"


def _save(settings, mode: str, opened: list[str], closed: list[str], home: str, decided: list[str]) -> None:
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO page_access(subject_kind, subject_id, mode, open_json, closed_json, home, decided_pages_json, updated_at, updated_by) "
                     "VALUES ('role', 'viewer', ?, ?, ?, ?, ?, ?, 'dev-admin')",
                     (mode, json.dumps(opened), json.dumps(closed), home, json.dumps(decided), now_iso()))


def _choice(settings):
    with Database(settings.db_path).connection() as conn:
        return page_access._choice(page_access.row(conn, "role", "viewer"))


def test_the_catalogue_knows_both_addresses_as_one_page():
    cat = page_routes.catalogue()
    assert cat.canonical(OLD) == NEW and cat.canonical(NEW) == NEW and OLD not in cat.pages
    assert cat.pages[NEW].area == "shift" and cat.pages[NEW].needs == ()
    assert page_routes.rule_for("/api/v1/shift-handovers/current").pages == (NEW,)


def test_a_choice_that_closed_the_old_page_keeps_it_closed(client, settings):
    _save(settings, "except", [], [OLD], "", [])
    assert not _choice(settings).page_open(NEW) and NEW not in _choice(settings).pages


def test_a_choice_that_closed_the_old_page_closes_the_two_pages_that_came_with_the_move(client, settings):
    """Closed was the whole shift: the board and the team are parts of it that this choice never decided about."""
    parts = {NEW, "#/shift/board", "#/shift/team"}
    _save(settings, "except", [], [OLD], "", [OLD if h == NEW else h for h in page_routes.catalogue().pages if h not in parts - {NEW}])
    old = _choice(settings)
    assert not parts & old.pages and "#/shift/board" in client.get("/api/v1/access/page-access/role/viewer").json()["new_pages"]
    with Database(settings.db_path).connection() as conn:  # decided about since: only what was closed is closed, and nothing cached says otherwise
        conn.execute("UPDATE page_access SET decided_pages_json = ?", (json.dumps(sorted(page_routes.catalogue().pages)),))
    new = _choice(settings)
    assert parts - new.pages == {NEW} and new.digest != old.digest


def test_a_choice_that_closed_another_page_leaves_the_area_open(client, settings):
    _save(settings, "except", [], ["#/system/notifications"], "", [])
    assert {NEW, "#/shift/board", "#/shift/team"} <= _choice(settings).pages


def test_a_choice_that_opened_the_old_page_keeps_it_open_with_its_home(client, settings):
    _save(settings, "only", [OLD], [], OLD, [])
    c = _choice(settings)
    assert c.pages == frozenset({NEW}) and c.home == NEW


def test_a_page_that_moved_is_not_a_new_page(client, settings):
    _save(settings, "only", [OLD], [], "", [OLD if h == NEW else h for h in page_routes.catalogue().pages])
    d = client.get("/api/v1/access/page-access/role/viewer").json()
    assert d["new_pages"] == [] and d["access"]["open"] == [NEW]


PARTS = {NEW, "#/shift/board", "#/shift/team"}
OTHER = "#/system/notifications"
# who | role | the choice saved in 2.81 (mode, open, closed) or None | the shift pages after the upgrade
PEOPLE = (("free", "operator", None, PARTS),
          ("perm", "operator", ("perm", [], []), PARTS),
          ("only-shift", "operator", ("only", [OLD, OTHER], []), {NEW}),
          ("only-other", "operator", ("only", [OTHER], []), set()),
          ("except-shift", "operator", ("except", [], [OLD]), set()),
          ("except-other", "operator", ("except", [], [OTHER]), PARTS))


def _from_281(settings, tmp_path, monkeypatch, old_page_on: bool) -> World:
    """A database of the version before the area, with a person in every mode, and the application of this version started on it."""
    real, older = dbmod.MIGRATIONS_DIR, tmp_path / "at-281"
    older.mkdir()
    area = next(int(f.name.split("_", 1)[0]) for f in real.glob("*_shift_roster.sql"))  # the number may move when the version is put together
    for f in real.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < area:
            shutil.copy(f, older / f.name)
    decided = json.dumps([OLD if h == NEW else h for h in page_routes.catalogue().pages if h not in PARTS - {NEW}])
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = Database(settings.db_path)
    assert database.migrate()[-1] < area
    with database.connection() as conn:
        at = now_iso()
        choices = [("user", f"dev-{who}", c) for who, _role, c, _pages in PEOPLE if c] + [("role", "editor", ("except", [], [OLD]))]
        for who, role in [(p[0], p[1]) for p in PEOPLE] + [("by-role", "editor")]:
            conn.execute("INSERT INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at) VALUES (?, ?, ?, 'dev', 1, ?, ?)", (f"dev-{who}", who, who, at, at))
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                         "VALUES (?, 'user', ?, ?, 'installation', '*', 'allow', 1, 'test', ?)", (f"b-{who}", f"dev-{who}", role, at))
        for kind, sid, (mode, opened, closed) in choices:
            conn.execute("INSERT INTO page_access(subject_kind, subject_id, mode, open_json, closed_json, decided_pages_json, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'test')",
                         (kind, sid, mode, json.dumps(opened), json.dumps(closed), decided, at))
        if old_page_on:
            conn.execute("INSERT INTO settings(key, value) VALUES ('reports.shift.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    w = World(settings, monkeypatch)
    assert w.rows("SELECT name FROM sqlite_master WHERE name = 'shift_teams'")
    return w


def _shift_pages(w: World, who: str) -> set[str]:
    limit = w.ok("GET", "/me", who)["page_access"]
    return set(PARTS) if limit is None or limit["open"] is None else PARTS & set(limit["open"])


def test_the_upgrade_opens_no_page_that_was_closed(settings, tmp_path, monkeypatch):
    w = _from_281(settings, tmp_path, monkeypatch, False)
    w.team()
    assert {who: _shift_pages(w, who) for who, *_ in PEOPLE} == {who: set(pages) for who, _r, _c, pages in PEOPLE}
    assert _shift_pages(w, "by-role") == set()  # the choice of a role narrows like the choice of a person
    for who in ("only-other", "except-shift", "by-role"):
        for path in ("/shift/now", "/shift/board", "/shift/teams"):
            w.refused("GET", path, who, 403, "page_closed")
    for who in ("free", "perm", "only-shift", "except-other"):
        w.ok("GET", "/shift/now", who)


def test_saving_another_change_of_an_old_choice_leaves_the_area_closed(settings, tmp_path, monkeypatch):
    """The administrator's screen reads the choice, closes one more page and sends it all back: what the upgrade closed is now closed by the choice itself."""
    w = _from_281(settings, tmp_path, monkeypatch, False)
    url = "/access/page-access/role/editor"
    d = w.ok("GET", url)
    assert PARTS <= set(d["access"]["closed"])
    saved = w.ok("PUT", url, json={"access": {**d["access"], "closed": [*d["access"]["closed"], OTHER]}, "recorders": d["recorders"], "revision": d["revision"]})
    assert {*PARTS, OTHER} <= set(saved["access"]["closed"]) and saved["new_pages"] == []
    assert _shift_pages(w, "by-role") == set()
    w.refused("GET", "/shift/board", "by-role", 403, "page_closed")


def test_the_upgrade_alone_shows_the_area_to_nobody_but_the_one_who_may_create_a_team(settings, tmp_path, monkeypatch):
    w = _from_281(settings, tmp_path, monkeypatch, False)
    first = w.ok("GET", "/shift/access")
    assert first["show"] is True and first["can_create_team"] is True and first["teams"] == 0
    assert {who: w.ok("GET", "/shift/access", who)["show"] for who, *_ in PEOPLE} == {who: False for who, *_ in PEOPLE}
    w.team()
    assert w.ok("GET", "/shift/access", "free")["tabs"] == ["now", "board", "team"]


def test_a_site_that_used_the_old_page_keeps_it_through_the_upgrade(settings, tmp_path, monkeypatch):
    w = _from_281(settings, tmp_path, monkeypatch, True)
    before = w.ok("GET", "/shift/access", "free")
    assert before["show"] is True and before["tabs"] == ["now"] and before["teams"] == 0
    w.ok("GET", "/shift-handovers/current", "free")
    w.team()
    assert w.ok("GET", "/shift/access", "free")["tabs"] == ["now", "board", "team"]


def test_an_order_from_before_the_area_gets_it_beside_security():
    assert user_prefs.normalize_nav_order(["wiskey", "security", "devices"])[:4] == ["wiskey", "security", "shift", "devices"]
    assert user_prefs.normalize_nav_order(["shift", "wiskey"])[:2] == ["shift", "wiskey"]
    assert user_prefs.normalize_nav_order([]) == list(user_prefs.NAV_TAB_IDS)


def test_the_menu_order_knows_the_area_and_the_phone_menu_its_option():
    assert user_prefs.NAV_TAB_IDS[:3] == ("devices", "security", "shift")
    assert mobile_options.normalize({"hide_structure": False})["menu_one_row"] is False
    assert mobile_options.normalize({"menu_one_row": True})["menu_one_row"] is True
