"""UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): the administrator's own unit types - apartment, shop, whole floor, hotel room, storeroom,
parking space or any name he adds - and the one name of a unit ("חדר 304") that every screen, message, export and page reads.

Negative first: module off = 404; a reader never writes a type and a manager of one building never changes the installation's types; a
built-in type is never removed, a type in use only with a type to move its units to; a unit with cards never turns vacant, alone or with
others; a change of many units happens whole or not at all; one number twice in one building only under two types. Then: a type behaves
like its base everywhere (payments by kind, audiences, import, the residents' app); a vacant unit keeps its type; the building's and the
floor's default; an unknown type word in a file is a question, not a refusal; the migration changes no existing unit (a 2.76 database);
the backup carries the types. The last tests read the source: no text puts a fixed word before a unit's number. Fakes only."""
from __future__ import annotations

import ast
import json
import re
import shutil
from pathlib import Path

import pytest
from conftest import as_user, bind
from tenants_gate_world import API
from test_tenants_payments_2690 import acts, create, detail, g, my_charges, resident, row_of  # noqa: F401 - the payments world

from smplwise import db as dbmod

ROOT = Path(__file__).resolve().parents[3]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
REAL = dbmod.MIGRATIONS_DIR
MIGRATION = "0264_tenants_unit_types.sql"
LAST_276 = 259  # the last migration of the released 2.76.0
LANGS = ("he", "en", "ar", "ru")


# ---------------------------------------------------------------- helpers

@pytest.fixture()
def w(request, monkeypatch):
    """The payments world under this file's own name: A-5 (Dana), A-9 (Eli), A-6 empty, "מחסן 1" storage, "10" vacant, B-1 (Bina)."""
    world = request.getfixturevalue("g")
    bind(world.c, world.settings, "mara", "tenants_manager", "building", world.ids["building"])
    bind(world.c, world.settings, "kobi", "tenants_committee", "building", world.ids["building"])
    return world


def call(w, method: str, path: str, body=None, user: str | None = None, **kw):
    return getattr(w.c, method)(f"{API}{path}", headers=as_user(user) if user else {}, **({"json": body} if body is not None else {}), **kw)


def ok(r, status: int = 200) -> dict:
    assert r.status_code == status, r.text
    return r.json()


def refused(r, status: int, code: str) -> dict:
    assert r.status_code == status, r.text
    err = r.json()
    assert err["code"] == code, r.text
    return err


def types_of(w, user: str | None = None) -> dict[str, dict]:
    return {t["key"]: t for t in ok(call(w, "get", "/tenants/unit-types", user=user))["types"]}


def new_type(w, name: str, base: str, plural: str = "", **extra) -> str:
    out = ok(call(w, "post", "/tenants/unit-types", {"name": name, "plural": plural or name, "base": base, **extra}), 201)
    return out["key"]


def editor(w, building: str = "building") -> dict:
    return ok(call(w, "get", f"/tenants/buildings/{w.ids[building]}/structure/editor"))


def units_of(view: dict) -> dict[str, dict]:
    return {u["id"]: u for f in view["floors"] for u in f["units"]}


def add_unit(w, floor: str = "floor2", expect: int = 201, **body) -> dict:
    r = call(w, "post", "/tenants/units", {"floor_id": w.ids[floor], **body})
    assert r.status_code == expect, r.text
    return r.json()["unit"] if expect == 201 else r.json()


def patch_unit(w, unit_id: str, **body) -> dict:
    now = units_of(editor(w))[unit_id]
    return ok(call(w, "patch", f"/tenants/units/{unit_id}", {"revision": now["revision"], **body}))["unit"]


def db_unit(w, unit_id: str) -> dict:
    return w.rows("SELECT * FROM tenant_units WHERE id = ?", unit_id)[0]


def defaults(w, body: dict, building: str = "building", user: str | None = None):
    return call(w, "put", f"/tenants/buildings/{w.ids[building]}/unit-type-defaults", body, user)


def many(w, ids: list[str], user: str | None = None, revision: str | None = None, **body):
    return call(w, "post", "/tenants/units/type", {"unit_ids": ids, "revision": revision or editor(w)["revision"], **body}, user)


def preview(w, lines: list[str], head: str = "קומה,דירה,סוג", kind_map: dict | None = None, expect: int = 200, building: str = "building") -> dict:
    params = {"building_id": w.ids[building], **({"kind_map": json.dumps(kind_map, ensure_ascii=False)} if kind_map else {})}
    r = w.c.post(f"{API}/tenants/import/preview", params=params, content="\r\n".join([head, *lines]).encode("utf-8"),
                 headers={"Content-Type": "application/octet-stream"})
    assert r.status_code == expect, r.text
    return r.json()


def apply_import(w, plan: dict) -> dict:
    return ok(w.c.post(f"{API}/tenants/import/apply", json={"plan_id": plan["plan_id"]}))


def names_now(w) -> set[str]:
    """The Hebrew names of the building's live units."""
    return {u["unit_name"]["he"] for u in units_of(editor(w)).values()}


# ================================================================ negative first

@pytest.mark.parametrize("user", [None, "mara", "nobody"])
def test_module_off_answers_the_uniform_404_on_every_route_of_the_types(w, user):
    with w.db.connection() as conn:
        conn.execute("UPDATE settings SET value = 'false' WHERE key = 'tenants.enabled'")
    b = w.ids["building"]
    for method, path, body in (("get", "/tenants/unit-types", None), ("post", "/tenants/unit-types", {"name": "דוכן", "base": "shop"}),
                               ("patch", "/tenants/unit-types/shop", {"revision": 0, "name": "דוכן"}), ("delete", "/tenants/unit-types/shop?revision=0", None),
                               ("put", f"/tenants/buildings/{b}/unit-type-defaults", {"building": "room"}),
                               ("post", "/tenants/units/type", {"unit_ids": [w.ids["a5"]], "type": "room", "revision": "x"}), ("post", "/tenants/unit-types", {"bad": 1})):
        assert call(w, method, path, body, user).status_code == 404, (method, path)


def test_a_reader_reads_the_types_and_never_writes_one(w):
    listing = ok(call(w, "get", "/tenants/unit-types", user="kobi"))
    assert listing["can_manage"] is False and {t["key"] for t in listing["types"]} >= {"apartment", "room"}
    assert call(w, "get", "/tenants/unit-types", user="nobody").status_code == 403
    for user in ("kobi", "mara"):  # the committee; the manager of one building (the types belong to the installation)
        assert call(w, "post", "/tenants/unit-types", {"name": "דוכן", "base": "shop"}, user).status_code == 403
        assert call(w, "patch", "/tenants/unit-types/shop", {"revision": 0, "name": "דוכן"}, user).status_code == 403
        assert call(w, "delete", "/tenants/unit-types/shop?revision=0", None, user).status_code == 403
    assert defaults(w, {"building": "room"}, user="kobi").status_code == 403
    assert many(w, [w.ids["a6"]], user="kobi", type="room").status_code == 403
    assert w.rows("SELECT * FROM tenant_unit_types") == [] and db_unit(w, w.ids["a6"])["type_key"] is None
    assert defaults(w, {"building": "room"}, building="building_b", user="mara").status_code == 404  # not her building
    ok(defaults(w, {"building": "room"}, user="mara"))  # the structure of her own building is hers


def test_a_types_fields_are_checked(w):
    for body, field in (({"name": "", "base": "shop"}, "name"), ({"name": "א", "base": "shop"}, "name"), ({"name": "ד" * 25, "base": "shop"}, "name"),
                        ({"name": "דוכן", "base": "vacant"}, "base"), ({"name": "דוכן", "base": "room"}, "base"), ({"name": "דוכן"}, "base"),
                        ({"name": "דוכן", "base": "shop", "icon": "<svg>"}, "icon"), ({"name": "דוכן", "base": "shop", "names": {"xx": {"one": "a", "many": "b"}}}, "names"),
                        ({"name": "12", "base": "shop"}, "name")):
        r = call(w, "post", "/tenants/unit-types", body)
        assert r.status_code == 422, (body, r.text)
        assert field in r.text, (body, r.text)
    assert w.rows("SELECT * FROM tenant_unit_types") == []


def test_two_types_never_share_a_name(w):
    new_type(w, "דוכן", "shop", "דוכנים")
    for name in ("דוכן", " דוכן ", "חנות", "קומה", "Shop"):
        refused(call(w, "post", "/tenants/unit-types", {"name": name, "base": "office"}), 409, "tenants_unit_type_taken")
    r = types_of(w)["office"]["revision"]
    refused(call(w, "patch", "/tenants/unit-types/office", {"revision": r, "name": "דוכן"}), 409, "tenants_unit_type_taken")


def test_a_built_in_type_is_never_removed_and_keeps_what_it_behaves_like(w):
    refused(call(w, "delete", "/tenants/unit-types/shop?revision=0"), 409, "tenants_unit_type_builtin")
    refused(call(w, "patch", "/tenants/unit-types/room", {"revision": 0, "base": "office"}), 409, "tenants_unit_type_builtin")
    assert types_of(w)["room"]["base"] == "apartment"


# ================================================================ the types

def test_the_built_in_types_with_the_floor_and_the_room_in_four_languages(w):
    t = types_of(w)
    assert list(t) == ["apartment", "unit", "shop", "office", "floor", "room", "storage", "parking"]
    assert {k: v["base"] for k, v in t.items()} == {"apartment": "apartment", "unit": "apartment", "shop": "shop", "office": "office", "floor": "office",
                                                    "room": "apartment", "storage": "storage", "parking": "parking"}
    assert t["floor"]["one"]["he"] == "קומה" and t["floor"]["many"]["he"] == "קומות" and t["room"]["one"] == {"he": "חדר", "en": "Room", "ar": "غرفة", "ru": "Номер"}
    assert all(v["builtin"] and v["icon"] and set(v["one"]) == set(LANGS) and all(v["one"].values()) and all(v["many"].values()) for v in t.values())
    icons = set(ok(call(w, "get", "/tenants/unit-types"))["icons"])
    assert {v["icon"] for v in t.values()} <= icons and len({v["icon"] for v in t.values()}) == len(t), "a built-in icon can be drawn, and no two look alike"
    assert t["apartment"]["units"] == 4 and t["storage"]["units"] == 1, "live units of every building; the vacant one has no type"


def test_an_added_type_shows_its_hebrew_name_where_a_translation_is_missing(w):
    key = new_type(w, "דוכן", "shop", "דוכנים", names={"en": {"one": "Stall", "many": "Stalls"}}, icon="cup")
    t = types_of(w)[key]
    assert key.startswith("t_") and t["base"] == "shop" and not t["builtin"] and t["icon"] == "cup"
    assert t["one"] == {"he": "דוכן", "en": "Stall", "ar": "דוכן", "ru": "דוכן"} and t["many"]["he"] == "דוכנים" and t["many"]["ru"] == "דוכנים"
    assert t["own"] == {"he": {"one": "דוכן", "many": "דוכנים"}, "en": {"one": "Stall", "many": "Stalls"}}
    u = add_unit(w, label="12א", type=key)
    assert u["kind"] == "shop" and u["type"] == key and u["unit_name"] == {"he": "דוכן 12א", "en": "Stall 12א", "ar": "דוכן 12א", "ru": "דוכן 12א"}


def test_a_built_in_type_takes_another_name_everywhere_and_gets_its_own_back(w):
    u = add_unit(w, label="7", type="shop")
    ok(call(w, "patch", "/tenants/unit-types/shop", {"revision": 0, "name": "דוכן", "plural": "דוכנים"}))
    t = types_of(w)["shop"]
    assert t["one"] == dict.fromkeys(LANGS, "דוכן"), "the product's English word would name another thing"
    assert units_of(editor(w))[u["id"]]["unit_name"]["he"] == "דוכן 7"
    refused(call(w, "patch", "/tenants/unit-types/shop", {"revision": 0, "name": "קיוסק"}), 409, "tenants_unit_type_moved")
    ok(call(w, "patch", "/tenants/unit-types/shop", {"revision": t["revision"], "name": "", "plural": ""}))
    assert types_of(w)["shop"]["one"]["en"] == "Shop" and units_of(editor(w))[u["id"]]["unit_name"]["he"] == "חנות 7"


def test_changing_what_a_type_behaves_like_moves_its_units_and_leaves_vacant_ones_vacant(w):
    key = new_type(w, "סטודיו", "apartment")
    a, b = add_unit(w, label="20", type=key), add_unit(w, label="21", type=key, vacant=True)
    r = types_of(w)[key]["revision"]
    ok(call(w, "patch", f"/tenants/unit-types/{key}", {"revision": r, "base": "office"}))
    assert db_unit(w, a["id"])["kind"] == "office" and db_unit(w, a["id"])["revision"] > a["revision"]
    assert db_unit(w, b["id"])["kind"] == "vacant" and db_unit(w, b["id"])["type_key"] == key
    assert units_of(editor(w))[a["id"]]["type"] == key


def test_a_type_in_use_is_removed_only_with_a_type_to_move_its_units_to(w):
    key, other = new_type(w, "דוכן", "shop"), new_type(w, "סטודיו", "office")
    live, vacant, gone = add_unit(w, label="1", type=key), add_unit(w, label="2", type=key, vacant=True), add_unit(w, label="3", type=key)
    ok(call(w, "delete", f"/tenants/units/{gone['id']}?revision={gone['revision']}"))
    ok(defaults(w, {"building": key, "floors": {w.ids["floor2"]: key}}))
    err = refused(call(w, "delete", f"/tenants/unit-types/{key}?revision=1"), 409, "tenants_unit_type_in_use")
    assert err["details"]["units"] == 2
    for bad in (key, "nothing", "vacant"):
        assert call(w, "delete", f"/tenants/unit-types/{key}?revision=1&replace_with={bad}").status_code == 422, bad
    ok(call(w, "delete", f"/tenants/unit-types/{key}?revision=1&replace_with={other}"))
    assert key not in types_of(w)
    now = units_of(editor(w))
    assert now[live["id"]]["type"] == other and now[live["id"]]["kind"] == "office" and now[vacant["id"]]["type"] == other and now[vacant["id"]]["state"] == "vacant"
    view = editor(w)
    assert view["default_type"] == other and {f["default_type"] for f in view["floors"] if f["id"] == w.ids["floor2"]} == {other}
    from smplwise.services.tenants import unit_types

    with w.db.connection(mode="read") as conn:
        assert unit_types.unit_name(conn, gone["id"]) == "דוכן 3", "a removed unit keeps its name in old records"
    new_type(w, "דוכן", "shop")  # the name is free again


def test_the_types_are_audited_and_capped(w, monkeypatch):
    from smplwise.services.tenants import unit_types

    key = new_type(w, "דוכן", "shop")
    actions = [r["action"] for r in w.rows("SELECT action FROM audit_log WHERE action LIKE 'tenants.unit_type%' ORDER BY rowid")]
    assert actions == ["tenants.unit_type.created"]
    monkeypatch.setattr(unit_types, "TYPES_MAX", 1)
    refused(call(w, "post", "/tenants/unit-types", {"name": "קיוסק", "base": "shop"}), 409, "tenants_unit_types_full")
    ok(call(w, "delete", f"/tenants/unit-types/{key}?revision=1"))
    ok(call(w, "post", "/tenants/unit-types", {"name": "קיוסק", "base": "shop"}), 201)


# ================================================================ a unit's type, state and name

def test_a_unit_takes_a_type_and_behaves_like_its_base(w):
    u = add_unit(w, label="304", type="room")
    assert (u["kind"], u["type"], u["unit_name"]["he"], u["unit_name"]["en"]) == ("apartment", "room", "חדר 304", "Room 304")
    f = add_unit(w, "floor3", label="5", type="floor")
    assert (f["kind"], f["type"], f["unit_name"]["he"]) == ("office", "floor", "קומה 5")
    back = patch_unit(w, u["id"], type="apartment")
    assert (back["kind"], back["type"], back["unit_name"]["he"]) == ("apartment", "apartment", "דירה 304") and db_unit(w, u["id"])["type_key"] is None
    for bad in ("nothing", "vacant", ""):
        assert call(w, "patch", f"/tenants/units/{u['id']}", {"revision": back["revision"], "type": bad}).status_code == 422, bad


def test_a_vacant_unit_keeps_its_type(w):
    u = add_unit(w, label="12", type="shop")
    v = patch_unit(w, u["id"], vacant=True)
    assert (v["kind"], v["state"], v["type"], v["unit_name"]["he"]) == ("vacant", "vacant", "shop", "חנות 12")
    assert patch_unit(w, u["id"], type="office")["state"] == "vacant", "another type does not fill it"
    back = patch_unit(w, u["id"], vacant=False)
    assert (back["kind"], back["type"], back["state"]) == ("office", "office", "empty")


def test_a_unit_that_was_vacant_before_types_existed_reads_with_the_neutral_word_until_someone_says_what_it_is(w):
    old = units_of(editor(w))[w.ids["v1"]]
    assert (old["kind"], old["type"], old["unit_name"]["he"], old["unit_name"]["en"]) == ("vacant", None, "יחידה 10", "Unit 10")
    assert patch_unit(w, w.ids["v1"], type="shop")["unit_name"]["he"] == "חנות 10"
    ok(call(w, "patch", f"/tenants/units/{w.ids['v1']}", {"revision": db_unit(w, w.ids["v1"])["revision"], "kind": "vacant"}))
    assert db_unit(w, w.ids["v1"])["type_key"] == "shop", "the older way to write it keeps the type as well"


def test_filling_a_unit_of_an_unknown_type_uses_the_floors_default(w):
    ok(defaults(w, {"building": "room", "floors": {w.ids["floor3"]: "shop"}}))
    filled = patch_unit(w, w.ids["v1"], vacant=False)
    assert (filled["kind"], filled["type"]) == ("shop", "shop")


def test_a_unit_with_cards_never_turns_vacant(w):
    rev = units_of(editor(w))[w.ids["a5"]]["revision"]
    refused(call(w, "patch", f"/tenants/units/{w.ids['a5']}", {"revision": rev, "vacant": True}), 409, "tenants_unit_not_empty")
    refused(many(w, [w.ids["a6"], w.ids["a5"]], vacant=True), 409, "tenants_unit_not_empty")
    assert db_unit(w, w.ids["a6"])["kind"] == "apartment", "all or nothing"


@pytest.mark.parametrize("label,type_key,name", [
    ("304", "room", "חדר 304"), ("חדר 304", "room", "חדר 304"), ("חדר 304", "apartment", "חדר 304"), ("קומה 5", "office", "קומה 5"), ("12א", "shop", "חנות 12א"),
    ("הפרחים", "shop", "חנות הפרחים"), ("חנות הפרחים", "shop", "חנות הפרחים"), ("חדרון 3", "room", "חדר חדרון 3"), ("חנות12", "shop", "חנות12"),
    ("Room 304", "room", "Room 304"), ("Penthouse 2", "apartment", "דירה Penthouse 2"), ("יחידה 4", "storage", "יחידה 4"), ("", "room", "חדר")])
def test_a_label_that_already_names_a_type_is_shown_as_it_is(w, label, type_key, name):
    from smplwise.services.tenants import unit_types

    with w.db.connection(mode="read") as conn:
        assert unit_types.names(conn).compose(type_key, label)["he"] == name


def test_one_number_twice_in_a_building_only_under_two_types(w):
    parking = add_unit(w, label="5", type="parking")  # apartment 5 exists
    assert parking["unit_name"]["he"] == "חניה 5"
    refused(call(w, "post", "/tenants/units", {"floor_id": w.ids["floor2"], "label": "5", "type": "parking"}), 409, "tenants_label_taken")
    refused(call(w, "post", "/tenants/units", {"floor_id": w.ids["floor2"], "label": "5"}), 409, "tenants_label_taken")
    refused(call(w, "patch", f"/tenants/units/{parking['id']}", {"revision": parking["revision"], "type": "apartment"}), 409, "tenants_label_taken")
    # what the vacant 10 is, nobody knows: its number stays taken for every type
    refused(call(w, "post", "/tenants/units", {"floor_id": w.ids["floor2"], "label": "10", "type": "shop"}), 409, "tenants_label_taken")
    assert {"דירה 5", "חניה 5"} <= names_now(w)


# ================================================================ defaults, many at once, the quick start and the floor copy

def test_a_new_unit_takes_the_floors_type_then_the_buildings_then_apartment(w):
    assert add_unit(w, label="30")["type"] == "apartment"
    ok(defaults(w, {"building": "room"}))
    assert add_unit(w, label="31")["type"] == "room"
    view = ok(defaults(w, {"floors": {w.ids["floor2"]: "shop"}}))
    assert view["default_type"] == "room", "what the change does not name stays"
    assert add_unit(w, label="32")["type"] == "shop" and add_unit(w, "floor3", label="33")["type"] == "room"
    ok(defaults(w, {"building": None, "floors": {w.ids["floor2"]: None}}))
    assert add_unit(w, label="34")["type"] == "apartment"
    assert defaults(w, {"building": "vacant"}).status_code == 422 and defaults(w, {"floors": {w.ids["floor_b1"]: "room"}}).status_code == 422
    assert add_unit(w, label="35", kind="office")["type"] == "office", "a choice is never replaced by the default"


def test_the_quick_start_uses_types_and_the_defaults(w):
    b = w.ids["building_b"]
    ok(defaults(w, {"building": "room"}, building="building_b"))
    body = {"add_floors": [{"level": 2, "name": "קומה 2"}, {"level": 3, "name": "קומה 3"}, {"level": -1, "name": "מרתף"}], "per_floor": 2, "numbering": "floor",
            "exceptions": [{"level": 3, "count": 1, "type": "floor"}, {"level": -1, "count": 3, "type": "parking"}]}
    dry = ok(call(w, "post", f"/tenants/buildings/{b}/structure/wizard", {**body, "apply": False}))
    planned = {f["level"]: [u["unit_name"]["he"] for u in f["units"]] for f in dry["floors"]}
    assert planned == {-1: ["חניה -11", "חניה -12", "חניה -13"], 1: ["דירה 11", "חדר 12"], 2: ["חדר 21", "חדר 22"], 3: ["קומה 31"]}, "an existing unit keeps its type"
    ok(call(w, "post", f"/tenants/buildings/{b}/structure/wizard", {**body, "apply": True, "revision": dry["revision"], "plan": dry["plan"]}))
    after = {f["level"]: [u["unit_name"]["he"] for u in f["units"]] for f in editor(w, "building_b")["floors"]}
    assert after == planned
    assert call(w, "post", f"/tenants/buildings/{b}/structure/wizard", {"per_floor": 1, "default_type": "nothing", "apply": False}).status_code == 422


def test_a_floor_copy_carries_the_types(w):
    key = new_type(w, "דוכן", "shop")
    for label in ("201", "202"):
        add_unit(w, label=label, type=key)
    body = {"from_floor_id": w.ids["floor2"], "to_floor_ids": [w.ids["floor3"]]}
    dry = ok(call(w, "post", "/tenants/units/copy-floor", {**body, "apply": False}))
    ok(call(w, "post", "/tenants/units/copy-floor", {**body, "apply": True, "revision": dry["revision"], "plan": dry["plan"]}))
    third = next(f for f in editor(w)["floors"] if f["id"] == w.ids["floor3"])
    second = next(f for f in editor(w)["floors"] if f["id"] == w.ids["floor2"])
    assert [u["type"] for u in third["units"]][:4] == [u["type"] for u in second["units"]] and key in {u["type"] for u in third["units"]}


def test_many_units_change_their_type_together_or_not_at_all(w):
    ids = [w.ids["a5"], w.ids["a6"], w.ids["a9"]]
    out = ok(many(w, ids, type="room"))
    assert out["changed"] == 3 and {units_of(out["structure"])[i]["unit_name"]["he"] for i in ids} == {"חדר 5", "חדר 6", "חדר 9"}
    assert [r["detail_json"] for r in acts(w, "unit.updated")][-1].count("room") == 1
    assert ok(many(w, ids, type="room"))["changed"] == 0
    refused(many(w, ids, revision="stale", type="shop"), 409, "tenants_structure_moved")
    add_unit(w, label="9", type="shop")
    refused(many(w, ids, type="shop"), 409, "tenants_label_taken")
    assert {db_unit(w, i)["type_key"] for i in ids} == {"room"}
    assert many(w, [w.ids["a5"], w.ids["b1"]], type="shop").status_code == 404, "one building at a time, and only the caller's"
    for body in ({}, {"type": "vacant"}, {"type": "nothing"}):
        assert many(w, ids, **body).status_code == 422, body
    assert many(w, [], type="shop").status_code == 422


def test_a_change_of_many_units_reads_the_buildings_numbers_once_and_letters_fold_as_for_one_unit(w):
    """The change runs inside one write: its time may not grow with units x units (2,000 units held the write lock for 6 seconds)."""
    from smplwise.services.tenants import unit_types
    from smplwise.services.tenants.activity import SYSTEM

    ids = [add_unit(w, label=str(300 + i))["id"] for i in range(12)]

    def reads(some: list[str], key: str) -> int:
        seen: list[str] = []
        with w.db.connection() as conn:
            conn.set_trace_callback(seen.append)
            try:
                assert unit_types._retype(conn, unit_types.live_types(conn), some, key, None, SYSTEM, "many") == len(some)
            finally:
                conn.set_trace_callback(None)
        return sum("f.building_id = " in q for q in seen)

    assert reads(ids[:2], "room") == reads(ids, "shop") == 1
    small, large = add_unit(w, label="12b", type="room")["id"], add_unit(w, label="12B", type="shop")["id"]
    refused(many(w, [small], type="shop"), 409, "tenants_label_taken")
    refused(many(w, [small, large], type="storage"), 409, "tenants_label_taken")
    assert (db_unit(w, small)["type_key"], db_unit(w, large)["kind"]) == ("room", "shop")


# ================================================================ the import

def test_an_unknown_type_word_is_a_question_with_a_suggestion_and_never_a_refusal(w):
    p = preview(w, ["2,40,דוכן", "2,41,דוכן", "2,42,חדר", "2,43,סוויטה", "2,44,"])
    assert {(k["word"], k["rows"], k["type"]) for k in p["unknown_kinds"]} == {("דוכן", 2, None), ("סוויטה", 1, None)}
    assert {r["unit"]: r["errors"] for r in p["rows"]} == {"40": ["kind_unknown"], "41": ["kind_unknown"], "42": [], "43": ["kind_unknown"], "44": []}
    assert preview(w, ["2,45,מחסן גדול"])["unknown_kinds"][0]["suggestion"] == "storage"
    stall = new_type(w, "דוכן", "shop")  # created from the import's own question
    p = preview(w, ["2,40,דוכן", "2,41,דוכן", "2,42,חדר", "2,43,סוויטה", "2,44,"], kind_map={"סוויטה": "room"})
    assert p["unknown_kinds"] == [{"word": "סוויטה", "rows": 1, "type": "room", "suggestion": None}] and p["totals"]["errors"] == 0
    assert {u["label"]: (u["kind"], u["type"], u["unit_name"]["he"]) for u in p["units_new"]} == {
        "40": ("shop", stall, "דוכן 40"), "41": ("shop", stall, "דוכן 41"), "42": ("apartment", "room", "חדר 42"), "43": ("apartment", "room", "חדר 43"),
        "44": ("apartment", "apartment", "דירה 44")}
    apply_import(w, p)
    assert {"דוכן 40", "דוכן 41", "חדר 42", "חדר 43", "דירה 44"} <= names_now(w)
    for bad in ({"סוויטה": "nothing"}, {"סוויטה": 3}, ["x"]):
        assert w.c.post(f"{API}/tenants/import/preview", params={"building_id": w.ids["building"], "kind_map": json.dumps(bad)}, content="קומה,דירה\r\n2,1".encode(),
                        headers={"Content-Type": "application/octet-stream"}).status_code == 422, bad


def test_a_row_without_a_type_takes_the_floors_default_and_the_unit_cell_may_name_it(w):
    ok(defaults(w, {"building": "room", "floors": {w.ids["floor3"]: "office"}}))
    p = preview(w, ["2,50", "3,51", "2,חנות 52א", "2,מחסן 53", "7,54"], head="קומה,יחידה")
    apply_import(w, p)
    assert {"חדר 50", "משרד 51", "חנות 52א", "מחסן 53", "חדר 54"} <= names_now(w)
    labels = {r["label"] for r in w.rows("SELECT label FROM tenant_units WHERE deleted_at IS NULL")}
    assert "52א" in labels, "the type word is the type, not a part of the number"


def test_one_number_under_two_types_in_one_file_makes_two_units_and_a_second_import_changes_nothing(w):
    lines = ["2,60,דירה", "2,60,חניה", "2,60,מחסן"]
    p = preview(w, lines)
    assert p["totals"]["units_new"] == 3 and p["totals"]["errors"] == 0, p["rows"]
    apply_import(w, p)
    assert {"דירה 60", "חניה 60", "מחסן 60"} <= names_now(w)
    again = preview(w, lines)
    assert again["totals"]["units_new"] == 0 and again["totals"]["unchanged"] == 3 and not any(r["warnings"] for r in again["rows"])
    lone = preview(w, ["2,60,"])
    assert lone["rows"][0]["errors"] == ["unit_ambiguous"], "which of the three? the row must say"
    with_people = preview(w, ["2,60,דירה,רון שגב,חניה 60"], head="קומה,דירה,סוג,שם,יחידות נוספות")
    assert with_people["totals"]["errors"] == 0, with_people["rows"]
    apply_import(w, with_people)
    card = w.rows("SELECT c.id, u.label, u.kind FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id WHERE c.name = 'רון שגב'")
    extra = w.rows("SELECT u.kind FROM tenant_card_units l JOIN tenant_units u ON u.id = l.unit_id WHERE l.card_id = ?", card[0]["id"])
    assert card[0]["kind"] == "apartment" and [e["kind"] for e in extra] == ["parking"]


def test_a_row_that_names_another_type_for_an_existing_unit_still_leaves_it_as_it_is(w):
    p = preview(w, ["2,6,משרד"])
    assert p["rows"][0]["warnings"] == ["kind_ignored"] and p["totals"]["units_new"] == 0


# ================================================================ every answer that shows a unit

def test_payments_by_kind_charge_a_room_as_an_apartment_and_a_leased_floor_as_an_office(w):
    room, floor = add_unit(w, label="304", type="room"), add_unit(w, "floor3", label="5", type="floor")
    c = create(w, split="kind", amount_minor=None, kind_amounts={"apartment": 20000, "office": 70000})["charge"]
    d = detail(w, c["id"])
    r, f = row_of(d, room["id"]), row_of(d, floor["id"])
    assert (r["amount_minor"], r["unit_kind"], r["unit_type"], r["unit_name"]["he"]) == (20000, "apartment", "room", "חדר 304")
    assert (f["amount_minor"], f["unit_name"]["he"]) == (70000, "קומה 5")
    export = w.c.get(f"{API}/tenants/charges/{c['id']}/export", params={"lang": "he"})
    assert export.status_code == 200 and "חדר 304" in export.content.decode("utf-8-sig"), export.text[:300]


def test_every_operator_answer_that_names_a_unit_carries_its_name(w):
    key = new_type(w, "סוויטה", "apartment")
    patch_unit(w, w.ids["a5"], type=key)
    b, card = w.ids["building"], w.cards["דנה לוי"]["id"]
    name = "סוויטה 5"

    def named(value) -> list[str]:
        """Every `unit_name` of an answer; a unit's label or `unit_label` without its name beside it fails."""
        out: list[str] = []
        if isinstance(value, dict):
            if "unit_label" in value and value["unit_label"]:
                assert value.get("unit_name"), value
            if value.get("unit_name"):
                assert set(value["unit_name"]) == set(LANGS), value
                out.append(value["unit_name"]["he"])
            for v in value.values():
                out += named(v)
        elif isinstance(value, list):
            for v in value:
                out += named(v)
        return out

    for path in (f"/tenants/buildings/{b}/structure", f"/tenants/buildings/{b}/structure/editor", f"/tenants/units/{w.ids['a5']}/cards",
                 f"/tenants/cards/{card}/file", f"/tenants/units/{w.ids['a5']}/file"):
        assert name in named(ok(call(w, "get", path))), path
    assert name in named(ok(call(w, "post", f"/tenants/buildings/{b}/cards/search", {}))), "the residents list"


def test_the_residents_app_names_the_unit_by_its_own_type(w):
    patch_unit(w, w.ids["a5"], type="room")
    p = resident(w)
    me = w.get(p, "/api/me").json()
    assert me["cards"][0]["unit_name"]["he"] == "חדר 5" and me["cards"][0]["units"][0]["name"] == {"he": "חדר 5", "en": "Room 5", "ar": "غرفة 5", "ru": "Номер 5"}
    create(w)
    assert my_charges(w, p)["charges"][0]["unit_name"]["ru"] == "Номер 5"


def test_the_names_function_reads_a_list_once(w):
    from smplwise.services.tenants import unit_types

    with w.db.connection(mode="read") as conn:
        seen: list[str] = []
        conn.set_trace_callback(seen.append)
        out = unit_types.unit_names(conn, [w.ids["a5"], w.ids["a9"], w.ids["b1"], None, "gone", w.ids["a5"]])
        conn.set_trace_callback(None)
        assert {k: v["he"] for k, v in out.items()} == {w.ids["a5"]: "דירה 5", w.ids["a9"]: "דירה 9", w.ids["b1"]: "דירה 1"}
        assert len(seen) == 2, seen
        assert unit_types.unit_name(conn, "gone") == "" and unit_types.unit_name(conn, w.ids["a5"], "en") == "Apartment 5"


# ================================================================ the migration, the backup, the maps of the product

@pytest.fixture()
def released(settings, monkeypatch, tmp_path):
    """A database of the released 2.76 with units of every kind, cards, an extra unit, an area, a removed unit and an open demand."""
    folder = tmp_path / "v276"
    folder.mkdir()
    for f in REAL.glob("*.sql"):
        if int(f.name[:4]) <= LAST_276:
            shutil.copy(f, folder / f.name)
    db = dbmod.Database(settings.db_path)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", folder)
    db.migrate()
    at = "2026-12-01T08:00:00Z"
    with db.connection() as conn:
        def put(table: str, **v) -> None:
            cols = {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}
            v = {**{k: at for k in ("created_at", "updated_at") if k in cols}, **v}
            conn.execute(f"INSERT INTO {table}({', '.join(v)}) VALUES ({', '.join('?' * len(v))})", tuple(v.values()))

        put("sites", id="s", name="אתר")
        put("buildings", id="b", site_id="s", name="מגדל")
        put("floors", id="f1", building_id="b", name="קומה 1", level=1)
        for n, kind in enumerate(("apartment", "shop", "office", "storage", "parking", "vacant", "apartment")):
            put("tenant_units", id=f"u{n}", floor_id="f1", label=str(n + 1), kind=kind, sort_order=n * 10, area_centi=8550 if n == 1 else None,
                deleted_at=at if n == 6 else None, revision=n + 1)
        put("tenant_cards", id="c1", unit_id="u0", name="דנה לוי")
        put("tenant_card_units", id="l1", card_id="c1", unit_id="u4")
    return db


def test_the_migration_changes_no_unit_of_a_released_database(released, monkeypatch, settings):
    from smplwise.services.tenants import unit_types

    with released.connection(mode="read") as conn:
        before = [tuple(r) for r in conn.execute("SELECT * FROM tenant_units ORDER BY id")]
        cards = [tuple(r) for r in conn.execute("SELECT id, unit_id, name FROM tenant_cards")], [tuple(r) for r in conn.execute("SELECT id, card_id, unit_id FROM tenant_card_units")]
        assert len(before) == 7
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL)
    assert int(MIGRATION[:4]) in released.migrate()
    with released.connection(mode="read") as conn:
        rows = [tuple(r) for r in conn.execute("SELECT * FROM tenant_units ORDER BY id")]
        assert [r[:len(before[0])] for r in rows] == before, "every column of every unit as it was"
        assert {r["type_key"] for r in conn.execute("SELECT type_key FROM tenant_units")} == {None}
        assert ([tuple(r) for r in conn.execute("SELECT id, unit_id, name FROM tenant_cards")], [tuple(r) for r in conn.execute("SELECT id, card_id, unit_id FROM tenant_card_units")]) == cards
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        assert {k: v["he"] for k, v in unit_types.unit_names(conn, [f"u{n}" for n in range(7)]).items()} == {
            "u0": "דירה 1", "u1": "חנות 2", "u2": "משרד 3", "u3": "מחסן 4", "u4": "חניה 5", "u5": "יחידה 6", "u6": "דירה 7"}
    assert released.migrate() == [], "a second start finds nothing to do"


@pytest.mark.parametrize("history", ["released", "264_was_another_file", "264_without_its_column"])
def test_the_migration_keeps_the_word_of_a_commercial_building(released, monkeypatch, history):
    """A commercial building read "unit 12" for an apartment before types existed: its units go on reading so, the other building's do not.
    So it is too in a database that already counted 0264 for something else: the start makes what is missing, and fills it."""
    from smplwise.services.tenants import unit_types

    with released.connection() as conn:
        for sql in ("INSERT INTO buildings(id, site_id, name, created_at, updated_at) VALUES ('o', 's', 'מגדל משרדים', '2026-12-01', '2026-12-01')",
                    "INSERT INTO floors(id, building_id, name, level, created_at, updated_at) VALUES ('f2', 'o', 'קומה 1', 1, '2026-12-01', '2026-12-01')",
                    "INSERT INTO tenant_units(id, floor_id, label, kind, created_at, updated_at) VALUES ('o1', 'f2', '1', 'apartment', '2026-12-01', '2026-12-01')",
                    "INSERT INTO tenant_units(id, floor_id, label, kind, created_at, updated_at) VALUES ('o2', 'f2', '2', 'shop', '2026-12-01', '2026-12-01')"):
            conn.execute(sql)
        doc = {"revision": 3, "values": {"site.kind": "residential"}, "buildings": {"o": {"site.kind": "commercial"}}}
        conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.settings', ?)", (json.dumps(doc),))
        if history != "released":
            conn.execute("INSERT INTO schema_migrations(version, applied_at) VALUES (264, '2026-12-22T00:00:00Z')")
        if history == "264_without_its_column":
            for made in re.findall(r"^CREATE TABLE .*?;", (REAL / MIGRATION).read_text(encoding="utf-8"), flags=re.M | re.S):
                conn.execute(made)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL)
    assert (264 in released.migrate()) == (history == "released")
    assert ("tenant_units.type_key" in released.ensure_migration_objects()) == (history != "released")
    assert released.migrate() == [] and released.ensure_migration_objects() == [], "a second start finds nothing to do"
    with released.connection(mode="read") as conn:
        named = {k: v["he"] for k, v in unit_types.unit_names(conn, ["u0", "u6", "o1", "o2"]).items()}
        assert named == {"u0": "דירה 1", "u6": "דירה 7", "o1": "יחידה 1", "o2": "חנות 2"}
        assert {r["kind"] for r in conn.execute("SELECT kind FROM tenant_units WHERE id = 'o1'")} == {"apartment"}, "what it behaves like is as it was"


def test_a_commercial_building_starts_from_offices_and_reads_a_file_without_types_as_units(w):
    from smplwise.services.tenants import settings_doc

    with w.db.connection() as conn:
        doc = settings_doc.read(conn)
        doc["buildings"].setdefault(w.ids["building_b"], {})["site.kind"] = "commercial"
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (settings_doc.SETTING_KEY, json.dumps(doc)))
    u = add_unit(w, label="41", floor="floor_b1")
    assert (u["type"], u["unit_name"]["he"]) == ("office", "משרד 41")
    p = preview(w, ["1,42"], head="קומה,יחידה", building="building_b")
    assert [(x["type"], x["unit_name"]["he"]) for x in p["units_new"]] == [("unit", "יחידה 42")]


def test_the_migration_is_additive_and_a_kind_an_older_version_changed_wins(w):
    sql = re.sub(r"--[^\n]*", "", (REAL / MIGRATION).read_text(encoding="utf-8"))
    statements = [s.strip() for s in re.split(r";\s*\n", sql) if s.strip()]
    assert [re.match(r"CREATE TABLE IF NOT EXISTS|ALTER TABLE \w+ ADD COLUMN", s) is not None for s in statements] == [True] * 3 + [False]
    assert re.match(r"UPDATE tenant_units SET type_key = 'unit' WHERE", statements[3]), "the one write is of the new column"
    u = add_unit(w, label="304", type="room")
    with w.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET kind = 'storage' WHERE id = ?", (u["id"],))  # what 2.76 does after a rollback
    now = units_of(editor(w))[u["id"]]
    assert (now["kind"], now["type"], now["unit_name"]["he"]) == ("storage", "storage", "מחסן 304")


def test_every_table_and_column_has_its_place_in_the_backup_the_retention_and_the_privacy_lists(w):
    from smplwise.services.tenants import backup_lists, gate_privacy_data, retention

    for table in ("tenant_unit_types", "tenant_unit_type_defaults"):
        assert table in backup_lists.PROJECT and table in backup_lists.KEEP_WHEN_ABSENT and retention.RULES[table].kind == "kept"
    assert "type_key" in gate_privacy_data.EXPORT_COLUMNS["tenant_units"] + gate_privacy_data.EXCLUDED_COLUMNS["tenant_units"]


def test_the_page_map_names_every_route_of_the_types(w):
    from smplwise.services import page_routes

    for method, path, page in (("GET", "/tenants/unit-types", "#/tenants/structure"), ("GET", "/tenants/unit-types", "#/system/tenants"),
                               ("POST", "/tenants/unit-types", "#/system/tenants"), ("PATCH", "/tenants/unit-types/shop", "#/system/tenants"),
                               ("DELETE", "/tenants/unit-types/shop", "#/system/tenants"), ("POST", "/tenants/units/type", "#/tenants/structure"),
                               ("PUT", "/tenants/buildings/b/unit-type-defaults", "#/tenants/structure")):
        rule = page_routes.rule_for(f"{page_routes.API_PREFIX}{path}", method=method)
        assert rule is not None and not rule.common and page in rule.pages, (method, path, rule)


# ================================================================ no fixed word before a unit's number (reads the source)

FIXED_WORD = re.compile(r"(?:דירה|הדירה|יחידה|היחידה|חנות|משרד|\bApt\.?|\bApartment|\bapartment|\bUnit|\bunit|\bFlat)\s*(?:מספר\s*)?(?:\{(?:unit|label|u|unit_label)\}|\$\{)")
# a text that names a unit by `{unit}`: the caller hands it the unit's full name, so the text itself has no word before it
SCANNED = (("services/tenants", "*.py"), ("routers", "tenants*.py"))


def test_no_server_text_puts_a_fixed_word_before_a_units_number():
    bad = []
    for folder, pattern in SCANNED:
        for f in sorted((PKG / folder).glob(pattern)):
            for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
                if FIXED_WORD.search(line):
                    bad.append(f"{f.name}:{n}: {line.strip()[:120]}")
    for f in (PKG / "services" / "health_report_text.py",):
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if "tenants" in line and FIXED_WORD.search(line):
                bad.append(f"{f.name}:{n}: {line.strip()[:120]}")
    assert not bad, "write the unit's own name (services/tenants/unit_types.unit_names), not a fixed word:\n" + "\n".join(bad)


# the words of the types themselves, and the headers and words a customer's own file may use
WORD_FILES = {"gate_unit_names.py", "import_template.py", "importer.py", "vocabulary.py"}
TYPE_WORD = re.compile(r"(?<![א-ת])[ובלהמשכ]{0,3}(?:דירה|דירת|דירות|חנות|חנויות)(?![א-ת])|(?<!['\"\w.])(?:[Aa]partments?|[Ss]hops?|[Ff]lats?)(?!['\"\w])")


def _texts(source: str):
    """The strings of a module that are neither documentation nor an identifier (`"apartment"` is a kind, not a word people read)."""
    tree = ast.parse(source)
    docs = {id(n.value) for n in ast.walk(tree) if isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant)}
    return [(n.lineno, n.value) for n in ast.walk(tree)
            if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in docs and not re.fullmatch(r"[a-z_]+", n.value)]


def test_no_server_text_calls_every_unit_an_apartment_or_a_shop():
    """A sentence about "a unit" of an unknown type says יחידה / unit; a known one is written with its own name."""
    bad = [f"{f.name}:{n}: {t.strip()[:120]!r}" for folder, pattern in (*SCANNED, ("wire", "tenants*.py")) for f in sorted((PKG / folder).glob(pattern))
           if f.name not in WORD_FILES for n, t in _texts(f.read_text(encoding="utf-8")) if TYPE_WORD.search(t)]
    assert not bad, "a type's word in a text of the server:\n" + "\n".join(bad)


def test_the_type_word_scan_finds_a_word_and_leaves_identifiers():
    for text in ("'הדירה לא נמצאה'", "'כל הדירות בבניין'", "'The apartment is gone'", "f'{n} shops'"):
        assert any(TYPE_WORD.search(t) for _, t in _texts(f"x = {text}")), text
    for text in ("'apartment'", "'היחידה לא נמצאה'", '"SELECT id FROM t WHERE kind=\'apartment\'"', "'המשרד'"):
        assert not any(TYPE_WORD.search(t) for _, t in _texts(f"x = {text}")), text


def test_the_scan_finds_a_fixed_word():
    for text in ('"דירה {unit}"', 'f"יחידה ${label}"', '"Unit {unit}"', '"{building} · Apt {unit}"', '"ביחידה {unit}"'):
        assert FIXED_WORD.search(text), text
    for text in ('"{unit}"', '"בכרטיס של {unit}"', '"unit_id"', '"יחידות: {n}"'):
        assert not FIXED_WORD.search(text), text
