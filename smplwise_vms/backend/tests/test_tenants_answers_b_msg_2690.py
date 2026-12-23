"""TENANTS-ANSWERS-B-2690 Q21 and Q47 (owner answers 16.12).

* Q21 (answer b and the owner's note): a notice board that belongs to no building (a screen at the entrance of a complex) serves the
  messages of the site: on a site with one building it is one of that building's boards; on a site with several buildings a sender
  who may send messages at the installation (the management) can put a message on those boards too (`site_boards`). A building's
  committee cannot reach the complex's boards.
* Q47 (recommendation kept, with a setting): `messages.preview_names` (off by default) lets a sender who may see the residents
  (`tenants.view` on the building) see the names of those who will not get the message in the pre-send screen. Off: counts and
  reasons only, as before. The sent message never stores names either way.
Fakes only."""
from __future__ import annotations

import json

from test_tenants_messages_2690 import MSG, body, g, preview, send, turn_notices_on  # noqa: F401

from smplwise.services.tenants import settings_doc as sd


def put_settings(g, values: dict) -> None:
    doc = g.c.get(f"{MSG.rsplit('/', 2)[0]}/tenants/settings").json()
    r = g.c.put(f"{MSG.rsplit('/', 2)[0]}/tenants/settings", json={"revision": doc["revision"], "values": values})
    assert r.status_code == 200, r.text


def only_one_building(g) -> None:
    with g.db.connection() as conn:
        conn.execute("UPDATE buildings SET deleted_at = '2026-12-16T00:00:00Z' WHERE id = ?", (g.ids["building_b"],))


# ================================================================ Q21: boards that belong to no building

def test_on_a_site_with_one_building_the_general_board_shows_its_messages(g):
    boards = turn_notices_on(g)
    only_one_building(g)
    p = preview(g, board=True)
    assert sorted(b["id"] for b in p["boards"]) == sorted([boards["lobby-a"], boards["site"]])
    m = send(g, board=True)["message"]
    nid = g.rows("SELECT notice_id FROM tenant_messages WHERE id = ?", m["id"])[0]["notice_id"]
    on = {r["board_id"] for r in g.rows("SELECT board_id FROM notice_board_items WHERE notice_id = ?", nid)}
    assert on == {boards["lobby-a"], boards["site"]}


def test_on_a_site_with_several_buildings_the_general_board_takes_a_message_only_when_asked(g):
    boards = turn_notices_on(g)
    assert [b["id"] for b in preview(g, board=True)["boards"]] == [boards["lobby-a"]], "as before without the switch"
    p = preview(g, board=True, site_boards=True)
    assert sorted(b["id"] for b in p["boards"]) == sorted([boards["lobby-a"], boards["site"]])
    assert boards["lobby-b"] not in [b["id"] for b in p["boards"]], "another building's board never"
    m = send(g, board=True, site_boards=True)["message"]
    nid = g.rows("SELECT notice_id FROM tenant_messages WHERE id = ?", m["id"])[0]["notice_id"]
    on = {r["board_id"] for r in g.rows("SELECT board_id FROM notice_board_items WHERE notice_id = ?", nid)}
    assert on == {boards["lobby-a"], boards["site"]}


def test_the_complex_boards_are_offered_to_the_management_only(g):
    boards = turn_notices_on(g)
    compose = g.c.get(f"{MSG}/compose", params={"building_id": g.ids["building"]}).json()
    assert [b["id"] for b in compose["site_boards"]] == [boards["site"]]
    hk = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    mine = g.c.get(f"{MSG}/compose", params={"building_id": g.ids["building"]}, headers=hk).json()
    assert mine["site_boards"] == []
    r = g.c.post(f"{MSG}/preview", json=body(g, board=True, site_boards=True), headers=hk)
    assert r.status_code == 403, r.text


def test_the_site_boards_switch_without_the_board_channel_changes_nothing(g):
    turn_notices_on(g)
    assert preview(g, board=False, site_boards=True)["on_board"] == 0


# ================================================================ Q47: names in the pre-send screen, a setting

def test_preview_names_is_off_by_default_and_names_nobody(g):
    assert sd.SCHEMA["messages.preview_names"].default is False
    p = preview(g)
    assert all(set(x) == {"reason", "n"} for x in p["not_reached"]) and "נועם" not in json.dumps(p, ensure_ascii=False)
    assert p["names"] is False


def test_with_the_setting_on_a_sender_who_sees_residents_sees_the_names(g):
    put_settings(g, {"messages.preview_names": True})
    p = preview(g)
    assert p["names"] is True
    people = [x for group in p["not_reached"] for x in group["people"]]
    assert "נועם לוי" in [x["name"] for x in people] and all(set(x) == {"card_id", "name", "unit", "unit_name"} for x in people)
    assert "phone_masked" not in json.dumps(p) and "\"phone\"" not in json.dumps(p) and "050" not in json.dumps(p)
    m = send(g)["message"]
    stored = g.rows("SELECT not_reached_json FROM tenant_messages WHERE id = ?", m["id"])[0]["not_reached_json"]
    assert "נועם" not in stored, "the sent message keeps counts only"


def test_the_names_setting_needs_the_view_permission(g, monkeypatch):
    from smplwise.services.tenants.access import Viewer
    from smplwise.services.tenants.model import VIEW

    put_settings(g, {"messages.preview_names": True})
    real = Viewer.holds
    monkeypatch.setattr(Viewer, "holds", lambda self, perm, bid: False if perm == VIEW else real(self, perm, bid))
    p = preview(g)
    assert p["names"] is False and "נועם" not in json.dumps(p, ensure_ascii=False)
