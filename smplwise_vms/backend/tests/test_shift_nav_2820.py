"""SHIFT-NAV-2820: the shift page moved from `#/live/shift` to `#/shift/now`. A page choice saved before the move keeps its meaning:
what was open stays open, what was closed stays closed, and the page is not "new". The phone menu has one new option."""
from __future__ import annotations

import json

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
    assert cat.pages[NEW].area == "shift" and cat.pages[NEW].needs == ("reports.shift",)
    assert page_routes.rule_for("/api/v1/shift-handovers/current").pages == (NEW,)


def test_a_choice_that_closed_the_old_page_keeps_it_closed(client, settings):
    _save(settings, "except", [], [OLD], "", [])
    assert not _choice(settings).page_open(NEW) and NEW not in _choice(settings).pages


def test_a_choice_that_opened_the_old_page_keeps_it_open_with_its_home(client, settings):
    _save(settings, "only", [OLD], [], OLD, [])
    c = _choice(settings)
    assert c.pages == frozenset({NEW}) and c.home == NEW


def test_a_page_that_moved_is_not_a_new_page(client, settings):
    _save(settings, "only", [OLD], [], "", [OLD if h == NEW else h for h in page_routes.catalogue().pages])
    d = client.get("/api/v1/access/page-access/role/viewer").json()
    assert d["new_pages"] == [] and d["access"]["open"] == [NEW]


def test_an_order_from_before_the_area_gets_it_beside_security():
    assert user_prefs.normalize_nav_order(["wiskey", "security", "devices"])[:4] == ["wiskey", "security", "shift", "devices"]
    assert user_prefs.normalize_nav_order(["shift", "wiskey"])[:2] == ["shift", "wiskey"]
    assert user_prefs.normalize_nav_order([]) == list(user_prefs.NAV_TAB_IDS)


def test_the_menu_order_knows_the_area_and_the_phone_menu_its_option():
    assert user_prefs.NAV_TAB_IDS[:3] == ("devices", "security", "shift")
    assert mobile_options.normalize({"hide_structure": False})["menu_one_row"] is False
    assert mobile_options.normalize({"menu_one_row": True})["menu_one_row"] is True
