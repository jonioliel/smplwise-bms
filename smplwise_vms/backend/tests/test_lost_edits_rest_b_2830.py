"""LOST-EDITS-REST-B-2830: two administrators with the same settings page open: the phone app (its general page, the places, the thresholds of who is in the
building), the message templates, the news sources, the thresholds of the insights and the names on the logo page. Whoever saves second changes only what he
changed himself; what both changed is refused and named, also when it is pressed again. Every name is invented; nothing is sent anywhere."""
from __future__ import annotations

import json
from copy import deepcopy
from types import SimpleNamespace
from typing import Any

import pytest
from conftest import as_user, bind

from smplwise.db import Database, set_setting
from smplwise.errors import ApiError
from smplwise.services import insights_common as ic
from smplwise.services import shared_rows

API = "/api/v1"
GROUPS = {"/presence/settings": ("required_sensors", "people"), "/insights/settings": ("doors", "waste", "generator", "report")}


@pytest.fixture()
def w(client, settings):
    """joni and dana are system administrators, vic may only look."""
    client.get(f"{API}/me")
    for user, role in (("dana", "system_admin"), ("vic", "viewer")):
        bind(client, settings, user, role, "installation", "*")
    return SimpleNamespace(c=client, db=Database(settings.db_path))


def read(w, path: str) -> dict[str, Any]:
    """The fields of the form as the page has them."""
    r = w.c.get(API + path)
    assert r.status_code == 200, r.text
    got = r.json()
    if path == "/brand":
        return {"company_name": got["company"]["name"], "project_name": got["project"]["name"], "dark_mode": got["dark_mode"]}
    if path in GROUPS:
        return shared_rows.dotted(got["settings"], GROUPS[path])
    if path.endswith("news-sources"):
        return {"sources": [{k: s[k] for k in ("id", "name", "url", "enabled")} for s in got["sources"] if not s["custom"]]}
    return got


def save(w, path: str, changes: dict[str, Any], was: dict[str, Any], user: str = "joni") -> tuple[int, Any]:
    r = w.c.patch(API + path, json={"changes": changes, "was": {k: was[k] for k in changes}}, headers=as_user(user))
    return r.status_code, r.json()


# (the form, one field and its value, another field, the first field again)
FIELDS = {
    "phone": ("/presence/settings", {"retention_days": 60}, {"notice_text": "The phone tells when you come in."}, {"retention_days": 14}),
    "policy": ("/presence/settings", {"required_sensors.max_stale_hours": 24}, {"required_sensors.apply_to_web": True}, {"required_sensors.max_stale_hours": 12}),
    "people": ("/presence/settings", {"people.stale_minutes": 45}, {"people.show_names": False}, {"people.stale_minutes": 90}),
    "insights": ("/insights/settings", {"doors.min_open_s": 9}, {"waste.night_from": "23:15"}, {"doors.min_open_s": 12}),
    "logo page": ("/brand", {"company_name": "Granite Towers"}, {"project_name": "North Quarter"}, {"company_name": "Granite"}),
}


@pytest.mark.parametrize("form", FIELDS)
def test_two_administrators_who_changed_different_fields_both_keep_them(w, form):
    path, one, other, _again = FIELDS[form]
    opened = read(w, path)
    assert save(w, path, one, opened)[0] == 200
    status, said = save(w, path, other, opened, "dana")
    assert status == 200, said
    now = read(w, path)
    assert {k: now[k] for k in {**one, **other}} == {**one, **other}
    assert {k: v for k, v in now.items() if k not in {**one, **other, "notice_version": 1}} == {k: v for k, v in opened.items() if k not in {**one, **other, "notice_version": 1}}, "and nothing else"


@pytest.mark.parametrize("form", FIELDS)
def test_a_field_that_both_changed_is_refused_named_and_refused_again(w, form):
    path, one, other, again = FIELDS[form]
    opened = read(w, path)
    assert save(w, path, one, opened)[0] == 200
    saved = read(w, path)
    for _press in range(2):
        status, said = save(w, path, {**again, **other}, opened, "dana")
        assert (status, said["code"], said["details"]["fields"]) == (409, "changed_meanwhile", list(again)), said
        assert read(w, path) == saved, "nothing of a refused save is kept"
    assert save(w, path, {**again, **other}, saved, "dana")[0] == 200, "he saw the other's value and chose"
    now = read(w, path)
    assert {k: now[k] for k in {**again, **other}} == {**again, **other}


@pytest.mark.parametrize("form", FIELDS)
def test_who_may_not_save_may_not_save_this_way_either_and_no_field_is_made_up(w, form):
    path, one, _other, _again = FIELDS[form]
    opened = read(w, path)
    assert save(w, path, one, opened, "vic")[0] == 403 and read(w, path) == opened
    assert save(w, path, {"nothing.like_it": 1}, {"nothing.like_it": 0})[0] == 422 and read(w, path) == opened


def test_a_value_that_is_not_allowed_is_refused_as_before(w):
    for form, bad in (("phone", {"retention_days": 0}), ("people", {"people.stale_minutes": -1}), ("insights", {"doors.min_open_s": -4}), ("logo page", {"company_name": 7})):
        path = FIELDS[form][0]
        opened = read(w, path)
        assert save(w, path, bad, opened)[0] == 422, form
        assert read(w, path) == opened


# ---------------------------------------------------------------- lists of ids

def test_the_sensors_that_two_administrators_allowed_are_all_allowed(w):
    path = "/presence/settings"
    assert save(w, path, {"sensors_allowed": ["location"]}, read(w, path))[0] == 200
    opened = read(w, path)
    known = [s["key"] for s in w.c.get(f"{API}{path}").json()["sensors"] if s["key"] != "location"][:2]
    assert save(w, path, {"sensors_allowed": ["location", known[0]]}, opened)[0] == 200
    status, said = save(w, path, {"sensors_allowed": ["location", known[1]]}, opened, "dana")
    assert status == 200, said
    assert sorted(read(w, path)["sensors_allowed"]) == sorted(["location", *known])


def test_the_sections_of_the_report_that_two_managers_left_out_are_both_out(w):
    path, key = "/insights/settings", "report.sections"
    opened = read(w, path)
    a, b, *rest = opened[key]
    assert save(w, path, {key: [b, *rest]}, opened)[0] == 200
    status, said = save(w, path, {key: [a, *rest]}, opened, "dana")
    assert status == 200, said
    assert read(w, path)[key] == rest


# ---------------------------------------------------------------- lists of rows

def site(sid: str, name: str, radius: int = 150) -> dict[str, Any]:
    return {"id": sid, "name": name, "lat": 32.1, "lon": 34.8, "radius_m": radius}


def template(tid: str, name: str) -> dict[str, Any]:
    return {"id": tid, "kind": "routine", "name": {"he": name}, "text": {"he": f"{name}."}}


def source(sid: str | None, name: str) -> dict[str, Any]:
    return {**({"id": sid} if sid else {}), "name": name, "url": f"https://{name.lower()}.example.com/rss", "enabled": True}


def test_beacons_and_networks_that_an_early_version_stored_without_an_id_can_be_saved(w):
    """Two of them are the same. Each has an id when the page is read, the same one again, and it is stored with the first save."""
    beacon = {"uuid": "11111111-2222-3333-4444-555555555555", "major": 1, "minor": 2, "site_id": "one", "name": "Hall"}
    network = {"site_id": "one", "name": "Office", "ssid_hash_salt": "0123456789abcdef", "ssid_hashes": ["a" * 64]}
    with w.db.connection() as conn:
        set_setting(conn, "presence.sites", json.dumps([site("one", "One")]))
        set_setting(conn, "presence.beacons", json.dumps([beacon, {**beacon, "minor": 3}, {**beacon, "minor": 4, "id": "mine"}]))
        set_setting(conn, "presence.wifi_sites", json.dumps([network, network]))
    path = "/presence/settings"
    opened = read(w, path)
    assert opened == read(w, path), "the same ids every time"
    assert len({b["id"] for b in opened["beacons"]}) == 3 and len({n["id"] for n in opened["wifi_sites"]}) == 2 and opened["beacons"][2]["id"] == "mine"
    first, *rest = opened["beacons"]
    status, said = save(w, path, {"beacons": [{**first, "name": "Lobby"}, *rest], "wifi_sites": opened["wifi_sites"][:1]}, opened)
    assert status == 200, said
    now = read(w, path)
    assert ([(b["id"], b["name"]) for b in now["beacons"]], [n["id"] for n in now["wifi_sites"]]) == ([(first["id"], "Lobby"), *((b["id"], "Hall") for b in rest)], [opened["wifi_sites"][0]["id"]])


def test_beacons_and_networks_that_an_early_version_stored_with_few_fields_can_be_saved(w):
    """As the page sends them, `was` too: every field that it knows, null when there is none."""
    with w.db.connection() as conn:
        set_setting(conn, "presence.sites", json.dumps([site("one", "One")]))
        set_setting(conn, "presence.beacons", json.dumps([{"uuid": "11111111-2222-3333-4444-555555555555", "site_id": "one"}]))
        set_setting(conn, "presence.wifi_sites", json.dumps([{"site_id": "one", "ssid_hash_salt": "0123456789abcdef", "ssid_hashes": ["a" * 64]}]))
    path = "/presence/settings"
    opened = read(w, path)
    [beacon], [network] = opened["beacons"], opened["wifi_sites"]
    assert (beacon["name"], network["name"]) == ("", ""), "the page trims the name"
    was = {"beacons": [{k: beacon.get(k) for k in ("id", "name", "uuid", "major", "minor", "site_id", "floor_id", "zone_id")}],
           "wifi_sites": [{k: network.get(k) for k in ("id", "name", "site_id", "floor_id", "ssid_hash_salt", "ssid_hashes")}]}
    status, said = save(w, path, {"beacons": [{**was["beacons"][0], "name": "Lobby"}], "wifi_sites": [{**was["wifi_sites"][0], "name": "Office"}]}, was)
    assert status == 200, said
    now = read(w, path)
    assert ([(b["id"], b["name"]) for b in now["beacons"]], [(n["id"], n["name"]) for n in now["wifi_sites"]]) == ([(beacon["id"], "Lobby")], [(network["id"], "Office")])


ROWS = {"places": ("/presence/settings", "sites", site), "templates": ("/announcements/templates", "templates", template), "news": ("/notices/news-sources", "sources", source)}


def begin(w, form: str) -> tuple[str, str, Any, dict[str, Any]]:
    path, key, row = ROWS[form]
    status, said = save(w, path, {key: [row("one", "One"), row("two", "Two"), row("three", "Three")]}, read(w, path))
    assert status == 200, said
    opened = read(w, path)
    return path, key, row, opened


def names(form: dict[str, Any], key: str) -> list[str]:
    return [r["name"]["he"] if isinstance(r["name"], dict) else r["name"] for r in form[key]]


def renamed(rows: list[dict[str, Any]], rid: str, row: Any, name: str) -> list[dict[str, Any]]:
    return [row(rid, name) if r["id"] == rid else r for r in rows]


@pytest.mark.parametrize("form", ROWS)
def test_one_changed_a_row_one_added_and_one_took_another_off(w, form):
    path, key, row, opened = begin(w, form)
    assert save(w, path, {key: renamed(opened[key], "one", row, "First")}, opened)[0] == 200
    assert save(w, path, {key: [*opened[key], row(None if form == "news" else "four", "Four")]}, opened, "dana")[0] == 200
    status, said = save(w, path, {key: [r for r in opened[key] if r["id"] != "two"]}, opened)
    assert status == 200, said
    assert names(read(w, path), key) == ["First", "Three", "Four"]


@pytest.mark.parametrize("form", ROWS)
@pytest.mark.parametrize("gone", [False, True], ids=["both changed it", "it was taken off meanwhile"])
def test_a_row_that_both_changed_is_refused_named_and_refused_again(w, form, gone):
    path, key, row, opened = begin(w, form)
    first = [r for r in opened[key] if r["id"] != "one"] if gone else renamed(opened[key], "one", row, "First")
    assert save(w, path, {key: first}, opened)[0] == 200
    mine = {key: [*renamed(opened[key], "one", row, "Mine")]}
    saved = read(w, path)
    for _press in range(2):
        status, said = save(w, path, mine, opened, "dana")
        assert (status, said["code"], said["details"]["fields"]) == (409, "changed_meanwhile", [f"{key}:one"]), said
        assert read(w, path) == saved
    assert save(w, path, mine, saved, "dana")[0] == 200
    assert sorted(names(read(w, path), key)) == ["Mine", "Three", "Two"]


def test_the_order_of_the_news(w):
    """Whoever moved nothing keeps the other's order; two who each moved something are asked."""
    path, key, row, opened = begin(w, "news")
    one, two, three = opened[key]
    assert save(w, path, {key: [three, one, two]}, opened)[0] == 200
    assert save(w, path, {key: renamed(opened[key], "two", row, "Second")}, opened, "dana")[0] == 200
    assert names(read(w, path), key) == ["Three", "One", "Second"]
    status, said = save(w, path, {key: [two, one, three]}, opened, "dana")
    assert (status, said["details"]["fields"]) == (409, ["sources/order"]), said


def test_two_new_news_sources_with_one_address_are_refused_as_before(w):
    path, key, row, opened = begin(w, "news")
    assert save(w, path, {key: [*opened[key], row(None, "Four")]}, opened)[0] == 200
    assert save(w, path, {key: [*opened[key], row(None, "Four")]}, opened, "dana")[0] == 422


def test_a_place_that_was_taken_off_while_a_beacon_was_put_in_it(w):
    """The two fit no more: the server says so, and nothing is saved."""
    path, _key, _row, opened = begin(w, "places")
    assert save(w, path, {"sites": opened["sites"][1:]}, opened)[0] == 200
    beacon = {"id": "bcn_a", "name": "Lobby", "uuid": "00000000-0000-4000-8000-000000000001", "major": 1, "minor": 1, "site_id": "one", "floor_id": None, "zone_id": None}
    status, said = save(w, path, {"beacons": [beacon]}, opened, "dana")
    assert status == 422, said
    assert read(w, path)["beacons"] == []


def test_the_door_pairs_of_two_managers():
    """By the sensor of the door. The rules alone: a pair needs devices that exist."""
    pair = lambda s, lock=None: {"sensor_entity_id": s, "lock_entity_id": lock, "rex_entity_ids": [], "invert": False}  # noqa: E731
    merge = lambda stored, was, new: shared_rows.merge({"doors.pairs": stored}, {"doors.pairs": was}, {"doors.pairs": new}, rows=("doors.pairs",), key="sensor_entity_id")["doors.pairs"]  # noqa: E731
    was = [pair("a"), pair("b")]
    assert merge([pair("a", "x"), pair("b"), pair("c")], was, [pair("a"), pair("b", "y")]) == [pair("a", "x"), pair("b", "y"), pair("c")]
    with pytest.raises(ApiError) as e:
        merge([pair("a", "x"), pair("b")], was, [pair("a", "z"), pair("b")])
    assert e.value.status == 409 and e.value.details == {"fields": ["doors.pairs:a"]}


@pytest.mark.parametrize("path,field", [("/insights/settings", "report.sections"), ("/insights/settings", "waste.domains"), ("/presence/settings", "sensors_allowed")])
@pytest.mark.parametrize("bad", [5, None, "summary", {"a": 1}])
def test_a_list_of_ids_that_is_no_list_is_refused_and_named(w, path, field, bad):
    opened = read(w, path)
    status, said = save(w, path, {field: bad}, opened)
    assert (status, said["details"]["fields"]) == (422, [field]), said
    assert save(w, path, {field: opened[field]}, {**opened, field: bad})[0] == 422
    assert read(w, path)[field] == opened[field]


def test_a_name_without_a_value_is_refused_and_not_passed_over(w):
    opened = read(w, "/brand")
    status, said = save(w, "/brand", {"company_name": None, "project_name": "North Quarter"}, opened)
    assert (status, said["details"]["fields"]) == (422, ["company_name"]), said
    assert said["user_message"] == "הערך אינו תקין: שם היזם / החברה"
    assert read(w, "/brand") == opened


def test_two_managers_who_tag_different_presence_sensors(w):
    path = f"{API}/presence/building/sensors"
    ids = [f"binary_sensor.presence_{n}" for n in ("hall", "lobby", "roof")]
    with w.db.connection() as conn:
        for e in (*ids, "sensor.power"):
            conn.execute("INSERT INTO ha_entities(entity_id, name, domain, device_class, state, available, disabled, first_seen_at, updated_at) VALUES(?,?,?,'occupancy','off',1,0,?,?)",
                         (e, e, e.split(".")[0], "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"))
    change = lambda user="joni", **body: w.c.patch(path, json=body, headers=as_user(user))  # noqa: E731
    tagged = lambda: sorted(s["entity_id"] for s in w.c.get(path).json()["sensors"] if s["tagged"])  # noqa: E731
    assert change(add=[ids[0]]).status_code == change("dana", add=[ids[1]]).status_code == 200
    assert tagged() == ids[:2]
    assert change(remove=[ids[0]]).status_code == change("dana", add=[ids[2], ids[1]], remove=["binary_sensor.never"]).status_code == 200
    assert tagged() == ids[1:]
    assert change(add=["sensor.power"]).status_code == change(add=["binary_sensor.unknown"]).status_code == change(entity_ids=[]).status_code == 422
    assert change("vic", remove=[ids[1]]).status_code == 403
    assert tagged() == ids[1:]


def test_a_save_of_the_sections_is_the_answer_about_a_new_section(w):
    """The page always sends the sections: one that a newer version added waits until somebody saves them, also when he changed nothing in them. A save of
    something else is no answer."""
    path = "/insights/settings"
    assert save(w, path, {"doors.min_open_s": 9}, read(w, path))[0] == 200
    with w.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (ic.KNOWN_KEY,))  # as an installation that was upgraded
        waiting = ic.new_sections(conn)
    assert waiting
    opened = read(w, path)
    for changes, still in (({"doors.min_open_s": 12}, waiting), ({"report.sections": opened["report.sections"]}, [])):
        assert save(w, path, changes, opened)[0] == 200
        with w.db.connection() as conn:
            assert ic.new_sections(conn) == still
    assert read(w, path)["report.sections"] == opened["report.sections"]


@pytest.mark.parametrize("bad", ["rows", [1], [{"id": 3}], [{"id": "a"}, {"id": "a"}], [{"name": "no id"}]])
def test_a_list_that_is_no_list_of_rows_is_refused(bad):
    for was, new in ((bad, []), ([], bad)):
        if bad == [{"name": "no id"}] and new:
            continue  # a new row: its id is given when it is stored
        with pytest.raises(ApiError) as e:
            shared_rows.merge({"sites": []}, {"sites": deepcopy(was)}, {"sites": deepcopy(new)}, rows=("sites",))
        assert e.value.status == 422
