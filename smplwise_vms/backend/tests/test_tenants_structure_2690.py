"""TENANTS-STRUCT-2690 (docs/changes/TENANTS-STRUCT-2690.md; design docs/changes/CR-TENANTS-2690.md sections 4 D-6 / Q25, 7, 8.1, 13
"Structure"): the structure editor of Tenant Relations - the quick wizard (floors x units with per-floor exceptions, dry run and apply),
per-floor editing (add with a letter, rename, kind, remove with a move of the cards, merge), copying a floor's layout, adding a missing
floor to the existing tree, and who may do it.

Negative first: module off = the uniform 404 on every route; the committee reads but never edits (owner decision Q25: the management
company and the system administrator), the chairperson only when the setting allows it; another building's ids answer 404; a stale
revision or a changed plan writes nothing; a unit with cards is never removed without a move and a failed move leaves every card where
it was. Then the flows: a wizard run on a 10-floor building produces exactly the units of its dry run; floors come from the tree and
missing floors are added to it; per-floor counts differ; a hand-added unit gets a letter and does not renumber its neighbours; rename
keeps cards and pairings; merge moves the cards in one transaction; concurrent applies of one plan - exactly one wins. Fakes only."""
from __future__ import annotations

import json
import threading

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app

API = "/api/v1"


# ---------------------------------------------------------------- fixtures and helpers

@pytest.fixture()
def w(settings):
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    ids = seed_tree(c)  # building A with floors at levels 2 and 3
    other = c.post(f"{API}/sites/{ids['site']}/buildings", json={"name": "מבנה ב"}).json()
    f1 = c.post(f"{API}/buildings/{other['id']}/floors", json={"name": "קומה 1", "level": 1}).json()
    ids.update(building_b=other["id"], floor_b1=f1["id"])
    world = {"c": c, "db": Database(settings.db_path), "settings": settings, "ids": ids}
    bind(c, settings, "mara", "tenants_manager", "building", ids["building"])
    bind(c, settings, "kobi", "tenants_committee", "building", ids["building"])
    bind(c, settings, "tali", "tenants_treasurer", "building", ids["building"])
    bind(c, settings, "bmgr", "tenants_manager", "building", other["id"])
    return world


def turn_on(w, on: bool = True) -> None:
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.enabled', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     ("true" if on else "false",))


def h(user: str | None) -> dict[str, str]:
    return as_user(user) if user else {}


def call(w, method: str, path: str, body=None, user: str | None = None):
    return getattr(w["c"], method)(f"{API}{path}", headers=h(user), **({"json": body} if body is not None else {}))


def ok(r, status: int = 200) -> dict:
    assert r.status_code == status, r.text
    return r.json()


def editor(w, user: str | None = None, building: str | None = None) -> dict:
    return ok(call(w, "get", f"/tenants/buildings/{building or w['ids']['building']}/structure/editor", user=user))


def wizard(w, body: dict, user: str | None = None, expect: int = 200, building: str | None = None) -> dict:
    r = call(w, "post", f"/tenants/buildings/{building or w['ids']['building']}/structure/wizard", body, user)
    assert r.status_code == expect, r.text
    return r.json()


def apply_wizard(w, body: dict, user: str | None = None) -> tuple[dict, dict]:
    dry = wizard(w, {**body, "apply": False}, user)
    done = wizard(w, {**body, "apply": True, "revision": dry["revision"], "plan": dry["plan"]}, user)
    return dry, done


def labels(view: dict) -> dict[int, list[str]]:
    return {f["level"]: [u["label"] for u in f["units"]] for f in view["floors"]}


def unit_by_label(view: dict, label: str) -> dict:
    for f in view["floors"]:
        for u in f["units"]:
            if u["label"] == label:
                return u
    raise AssertionError(label)


def add_unit(w, floor_id: str, label: str | None = None, user: str | None = None, expect: int = 201, **extra) -> dict:
    r = call(w, "post", "/tenants/units", {"floor_id": floor_id, **({"label": label} if label is not None else {}), **extra}, user)
    assert r.status_code == expect, r.text
    return r.json()


def card(w, unit_id: str, name: str = "דנה כהן", phone: str | None = "050-1234567") -> dict:
    body = {"unit_id": unit_id, "name": name, "role": "tenant", **({"phone": phone} if phone else {})}
    return ok(call(w, "post", "/tenants/cards", body), 201)["card"]


def rows(w, sql: str, *args) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute(sql, args).fetchall()]


def audit_rows(w, action: str) -> list[dict]:
    return [{**r, "details": json.loads(r["details_json"] or "{}")}
            for r in rows(w, "SELECT actor_user_id, decision, resource_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)]


def ten_floors(w) -> dict:
    """The quick start on building A (the tree has levels 2 and 3): levels 1-10, 4 apartments per floor, 2 on the top floor."""
    return {"add_floors": [{"level": n, "name": f"קומה {n}"} for n in (1, 4, 5, 6, 7, 8, 9, 10)], "per_floor": 4, "default_kind": "apartment",
            "exceptions": [{"level": 10, "count": 2}], "numbering": "run", "start": 1}


def routes(w) -> list[tuple[str, str, dict | None]]:
    b = w["ids"]["building"]
    return [("get", f"/tenants/buildings/{b}/structure/editor", None),
            ("post", f"/tenants/buildings/{b}/structure/wizard", {"apply": False, "per_floor": 2}),
            ("post", f"/tenants/buildings/{b}/floors", {"name": "קומה 7", "level": 7}),
            ("post", "/tenants/units", {"floor_id": w["ids"]["floor2"]}),
            ("patch", "/tenants/units/u1", {"revision": 1, "label": "x"}),
            ("delete", "/tenants/units/u1?revision=1", None),
            ("post", "/tenants/units/u1/merge", {"revision": 1, "into": "u2", "into_revision": 1}),
            ("post", "/tenants/units/copy-floor", {"from_floor_id": w["ids"]["floor2"], "to_floor_ids": [w["ids"]["floor3"]], "apply": False}),
            ("delete", f"/tenants/floors/{w['ids']['floor2']}", None)]


# ---------------------------------------------------------------- negative first: module off, permissions, scope

@pytest.mark.parametrize("user", [None, "mara", "nobody"])
def test_module_off_is_a_uniform_404_on_every_structure_route_and_nothing_is_written(w, user):
    for method, path, body in routes(w):
        r = call(w, method, path, body, user)
        assert r.status_code == 404, (method, path, r.text)
        assert r.json()["code"] == "not_found", (method, path, r.text)
    assert rows(w, "SELECT id FROM tenant_units") == []
    assert len(rows(w, "SELECT id FROM floors WHERE building_id = ?", w["ids"]["building"])) == 2


def test_the_committee_reads_the_structure_but_never_edits_it_and_each_refusal_is_audited(w):
    turn_on(w)
    for user in ("kobi", "tali"):
        view = editor(w, user)
        assert view["can_edit"] is False and view["floors"], user
    for user in ("kobi", "tali"):
        for method, path, body in routes(w)[1:4]:
            r = call(w, method, path, body, user)
            assert r.status_code == 403, (user, path, r.text)
    denied = [r for r in audit_rows(w, "tenants.structure") if r["decision"] == "denied"]
    assert len(denied) >= 6
    assert rows(w, "SELECT id FROM tenant_units") == []
    assert editor(w, "mara")["can_edit"] is True and editor(w)["can_edit"] is True  # the management company and the system admin


def test_the_chairperson_never_edits_and_neither_does_an_ordinary_member(w):
    """Owner answer Q23 of 16.12 (TENANTS-ANSWERS-B-2690): the setting that made the chairperson an editor is gone."""
    turn_on(w)
    doc = ok(call(w, "get", "/tenants/settings"))
    r = call(w, "put", "/tenants/settings", {"revision": doc["revision"], "values": {"structure.editors": "management_and_chair"}})
    assert r.status_code == 422, r.text
    for user in ("tali", "kobi"):
        assert editor(w, user)["can_edit"] is False
        assert call(w, "post", "/tenants/units", {"floor_id": w["ids"]["floor2"], "label": "6"}, user).status_code == 403


def test_another_buildings_ids_answer_404_and_users_without_a_tenants_role_see_nothing(w):
    turn_on(w)
    bind(w["c"], w["settings"], "olga", "operator", "installation", "*")
    u = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    for user in ("bmgr", "olga"):
        for method, path, body in (("get", f"/tenants/buildings/{w['ids']['building']}/structure/editor", None),
                                   ("post", f"/tenants/buildings/{w['ids']['building']}/structure/wizard", {"apply": False, "per_floor": 2}),
                                   ("post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "קומה 7", "level": 7}),
                                   ("post", "/tenants/units", {"floor_id": w["ids"]["floor2"]}),
                                   ("patch", f"/tenants/units/{u['id']}", {"revision": u["revision"], "label": "x"}),
                                   ("delete", f"/tenants/units/{u['id']}?revision={u['revision']}", None)):
            r = call(w, method, path, body, user)
            assert r.status_code == 404, (user, method, path, r.text)
    assert editor(w, "bmgr", w["ids"]["building_b"])["can_edit"] is True
    r = call(w, "post", "/tenants/units", {"floor_id": w["ids"]["floor_b1"], "label": "1"}, "bmgr")
    assert r.status_code == 201, r.text
    # a card cannot be moved into another building by a removal
    r = call(w, "delete", f"/tenants/units/{r.json()['unit']['id']}?revision=1&move_to={u['id']}", None, "bmgr")
    assert r.status_code == 404, r.text


# ---------------------------------------------------------------- the wizard

def test_a_dry_run_writes_nothing(w):
    turn_on(w)
    before = rows(w, "SELECT COUNT(*) AS n FROM tenant_activity")[0]["n"]
    dry = wizard(w, {**ten_floors(w), "apply": False})
    assert dry["applied"] is False and "structure" not in dry
    assert dry["totals"]["created"] == 9 * 4 + 2 and dry["totals"]["floors_added"] == 8
    assert rows(w, "SELECT id FROM tenant_units") == []
    assert len(rows(w, "SELECT id FROM floors WHERE building_id = ? AND deleted_at IS NULL", w["ids"]["building"])) == 2
    assert rows(w, "SELECT COUNT(*) AS n FROM tenant_activity")[0]["n"] == before


def test_a_wizard_run_on_a_ten_floor_building_produces_exactly_the_units_of_its_dry_run(w):
    turn_on(w)
    dry, done = apply_wizard(w, ten_floors(w), user="mara")
    assert done["applied"] is True
    view = done["structure"]
    planned = {f["level"]: [(u["label"], u["kind"]) for u in f["units"] if u["action"] != "remove"] for f in dry["floors"]}
    actual = {f["level"]: [(u["label"], u["kind"]) for u in f["units"]] for f in view["floors"]}
    assert planned == actual
    assert sorted(actual) == list(range(1, 11))
    assert labels(view)[1] == ["1", "2", "3", "4"] and labels(view)[10] == ["37", "38"]
    assert view == editor(w), "the answer is the stored structure"
    # floors come from the tree: the two existing floors kept their ids, the eight missing ones were added to the tree itself
    by_level = {f["level"]: f["id"] for f in view["floors"]}
    assert by_level[2] == w["ids"]["floor2"] and by_level[3] == w["ids"]["floor3"]
    for level, fid in by_level.items():  # each one is a floor of the site's tree (read through the tree's own route)
        tree = ok(call(w, "get", f"/floors/{fid}"))
        assert tree["floor"]["level"] == level and tree["building"]["id"] == w["ids"]["building"]
    assert len([a for a in audit_rows(w, "floor.create") if a["details"].get("via") == "tenants.structure"]) == 8


def test_per_floor_counts_differ_and_exceptions_set_the_kind(w):
    turn_on(w)
    body = {"add_floors": [{"level": 0, "name": "קרקע"}, {"level": 1, "name": "קומה 1"}], "per_floor": 3, "default_kind": "apartment",
            "exceptions": [{"level": 0, "count": 2, "kind": "shop"}, {"floor_id": w["ids"]["floor3"], "count": 1}], "numbering": "floor"}
    _dry, done = apply_wizard(w, body)
    view = done["structure"]
    assert labels(view) == {0: ["01", "02"], 1: ["11", "12", "13"], 2: ["21", "22", "23"], 3: ["31"]}
    assert {u["kind"] for u in view["floors"][0]["units"]} == {"shop"}
    assert {u["kind"] for f in view["floors"][1:] for u in f["units"]} == {"apartment"}


def test_floor_numbering_pads_when_a_floor_holds_ten_or_more(w):
    turn_on(w)
    _dry, done = apply_wizard(w, {"per_floor": 10, "numbering": "floor", "exceptions": [{"floor_id": w["ids"]["floor3"], "count": 2}]})
    assert labels(done["structure"]) == {2: [f"2{k:02d}" for k in range(1, 11)], 3: ["301", "302"]}


def test_a_second_run_keeps_units_with_cards_renumbers_them_and_their_cards_stay(w, monkeypatch):
    from smplwise.services.tenants import registry

    turn_on(w)
    _dry, first = apply_wizard(w, {"per_floor": 3, "numbering": "run"})
    assert labels(first["structure"]) == {2: ["1", "2", "3"], 3: ["4", "5", "6"]}
    u3 = unit_by_label(first["structure"], "3")
    c = card(w, u3["id"])
    seen: list[str] = []
    monkeypatch.setattr(registry, "_CARD_HOOKS", [lambda conn, event, before, after: seen.append(event)])
    dry = wizard(w, {"apply": False, "per_floor": 1, "numbering": "run", "start": 101})
    floor2 = next(f for f in dry["floors"] if f["level"] == 2)
    assert [(u["from_label"], u["action"]) for u in floor2["units"]] == [("1", "change"), ("2", "remove"), ("3", "blocked")]
    assert dry["totals"]["removed"] == 3 and dry["totals"]["blocked"] == 1
    done = wizard(w, {"apply": True, "per_floor": 1, "numbering": "run", "start": 101, "revision": dry["revision"], "plan": dry["plan"]})
    assert labels(done["structure"]) == {2: ["101", "102"], 3: ["103"]}
    kept = unit_by_label(done["structure"], "102")
    assert kept["id"] == u3["id"] and kept["cards"] == 1
    after = ok(call(w, "get", f"/tenants/cards/{c['id']}"))["card"]
    assert after["unit_id"] == u3["id"] and after["revision"] == c["revision"]
    assert seen == [], "a renumber is a rename: no card event, the pairings stay"


def test_vacant_is_never_set_on_a_unit_that_holds_cards(w):
    turn_on(w)
    _dry, first = apply_wizard(w, {"per_floor": 2, "numbering": "run"})
    c = card(w, unit_by_label(first["structure"], "1")["id"])
    _dry, done = apply_wizard(w, {"per_floor": 2, "numbering": "keep", "exceptions": [{"floor_id": w["ids"]["floor2"], "count": 2, "kind": "vacant"}]})
    floor2 = next(f for f in done["structure"]["floors"] if f["level"] == 2)
    assert [(u["label"], u["kind"]) for u in floor2["units"]] == [("1", "apartment"), ("2", "vacant")]
    assert ok(call(w, "get", f"/tenants/cards/{c['id']}"))["card"]["unit_id"] == floor2["units"][0]["id"]


def test_a_stale_revision_or_a_changed_plan_writes_nothing(w):
    turn_on(w)
    dry = wizard(w, {"apply": False, "per_floor": 2, "numbering": "run"})
    add_unit(w, w["ids"]["floor3"], "99")  # somebody else changed the building in between
    r = call(w, "post", f"/tenants/buildings/{w['ids']['building']}/structure/wizard",
             {"apply": True, "per_floor": 2, "numbering": "run", "revision": dry["revision"], "plan": dry["plan"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_structure_moved", r.text
    assert [u["label"] for u in rows(w, "SELECT label FROM tenant_units WHERE deleted_at IS NULL")] == ["99"]
    dry = wizard(w, {"apply": False, "per_floor": 2, "numbering": "run"})
    r = call(w, "post", f"/tenants/buildings/{w['ids']['building']}/structure/wizard",
             {"apply": True, "per_floor": 3, "numbering": "run", "revision": dry["revision"], "plan": dry["plan"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_plan_changed", r.text
    assert len(rows(w, "SELECT id FROM tenant_units WHERE deleted_at IS NULL")) == 1
    r = call(w, "post", f"/tenants/buildings/{w['ids']['building']}/structure/wizard", {"apply": True, "per_floor": 2})
    assert r.status_code == 422, "apply needs the dry run's revision and plan"


def test_concurrent_applies_of_one_plan_exactly_one_wins_and_the_result_is_the_dry_run(w):
    from smplwise.services.tenants import structure
    from smplwise.services.tenants.activity import SYSTEM
    from smplwise.services.tenants.store import TenantsError

    turn_on(w)
    _dry, first = apply_wizard(w, {"per_floor": 4, "numbering": "run"})
    spec = structure.WizardSpec.parse({"per_floor": 3, "numbering": "floor"})
    with w["db"].connection(mode="read") as conn:
        dry = structure.wizard_plan(conn, w["ids"]["building"], spec)
    results: list[str] = []
    barrier = threading.Barrier(2)

    def run() -> None:
        barrier.wait()
        try:
            with w["db"].connection() as conn:
                structure.wizard_apply(conn, w["ids"]["building"], spec, revision=dry["revision"], plan=dry["plan"], actor=SYSTEM)
            results.append("ok")
        except TenantsError as e:
            results.append(e.code)

    threads = [threading.Thread(target=run) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(30)
    assert sorted(results) == ["ok", "tenants_structure_moved"]
    planned = {f["level"]: [u["label"] for u in f["units"] if u["action"] != "remove"] for f in dry["floors"]}
    assert labels(editor(w)) == planned == {2: ["21", "22", "23"], 3: ["31", "32", "33"]}
    assert len(rows(w, "SELECT id FROM tenant_units WHERE deleted_at IS NULL")) == 6


def test_wizard_input_bounds(w):
    turn_on(w)
    b = w["ids"]["building"]
    for body in ({"apply": False, "per_floor": 61}, {"apply": False, "per_floor": -1},
                 {"apply": False, "per_floor": 2, "add_floors": [{"level": 500, "name": "x"}]},
                 {"apply": False, "per_floor": 2, "add_floors": [{"level": 2, "name": "כפולה"}]},
                 {"apply": False, "per_floor": 2, "add_floors": [{"level": 5, "name": "a"}, {"level": 5, "name": "b"}]},
                 {"apply": False, "per_floor": 2, "add_floors": [{"level": 5, "name": ""}]},
                 {"apply": False, "per_floor": 2, "numbering": "random"},
                 {"apply": False, "per_floor": 2, "exceptions": [{"floor_id": w["ids"]["floor_b1"], "count": 1}]},
                 {"apply": False, "per_floor": 2, "exceptions": [{"level": 44, "count": 1}]},
                 {"apply": False, "per_floor": 2, "add_floors": [{"level": n, "name": f"f{n}"} for n in range(10, 111)]}):
        r = call(w, "post", f"/tenants/buildings/{b}/structure/wizard", body)
        assert r.status_code == 422, (body, r.text)
    assert rows(w, "SELECT id FROM tenant_units") == []


def test_the_wizard_is_audited_and_its_activity_rows_are_content_free(w):
    from smplwise.services.tenants.activity import content_free

    turn_on(w)
    apply_wizard(w, {"per_floor": 2, "numbering": "run"}, user="mara")
    run = [a for a in audit_rows(w, "tenants.structure.wizard") if a["decision"] == "allowed"]
    assert len(run) == 1 and run[0]["details"]["created"] == 4 and run[0]["resource_id"] == w["ids"]["building"]
    acts = rows(w, "SELECT * FROM tenant_activity WHERE action = 'unit.created'")
    assert len(acts) == 4 and all(a["building_id"] == w["ids"]["building"] and a["actor_kind"] == "user" for a in acts)
    for a in acts:
        detail = json.loads(a["detail_json"])
        content_free(detail)
        assert detail["via"] == "wizard"


# ---------------------------------------------------------------- per-floor editing

def test_a_hand_added_unit_gets_a_letter_and_does_not_renumber_its_neighbours(w):
    turn_on(w)
    _dry, done = apply_wizard(w, {"per_floor": 3, "numbering": "floor"})
    before = {u["id"]: (u["label"], u["revision"]) for f in done["structure"]["floors"] for u in f["units"]}
    a = add_unit(w, w["ids"]["floor2"])
    assert a["unit"]["label"] == "23א"
    b = add_unit(w, w["ids"]["floor2"])
    assert b["unit"]["label"] == "23ב"
    view = b["structure"]
    assert labels(view)[2] == ["21", "22", "23", "23א", "23ב"]
    after = {u["id"]: (u["label"], u["revision"]) for f in view["floors"] for u in f["units"] if u["id"] in before}
    assert after == before, "no neighbour was renamed or touched"
    # a letter already used anywhere in the building is skipped
    add_unit(w, w["ids"]["floor3"], "33ג")
    add_unit(w, w["ids"]["floor2"], "33א")
    c = add_unit(w, w["ids"]["floor3"])
    assert c["unit"]["label"] == "33ב"
    # an empty floor starts after the highest number of the building
    f = ok(call(w, "post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "קומה 4", "level": 4}), 201)
    assert add_unit(w, f["floor"]["id"])["unit"]["label"] == "34"


def test_rename_keeps_cards_and_pairings_and_a_taken_label_is_refused(w, monkeypatch):
    from smplwise.services.tenants import registry

    turn_on(w)
    u = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    other = add_unit(w, w["ids"]["floor3"], "9")["unit"]
    ok(call(w, "patch", f"/tenants/units/{other['id']}", {"revision": other["revision"], "kind": "office"}))  # UNIT-TYPES-2780: one number, one type
    c = card(w, u["id"])
    seen: list[str] = []
    monkeypatch.setattr(registry, "_CARD_HOOKS", [lambda conn, event, before, after: seen.append(event)])
    r = ok(call(w, "patch", f"/tenants/units/{u['id']}", {"revision": u["revision"], "label": "5א", "kind": "office"}))
    assert r["unit"]["label"] == "5א" and r["unit"]["kind"] == "office" and r["unit"]["cards"] == 1
    after = ok(call(w, "get", f"/tenants/cards/{c['id']}"))["card"]
    assert after["unit_id"] == u["id"] and after["revision"] == c["revision"] and seen == []
    r = call(w, "patch", f"/tenants/units/{u['id']}", {"revision": r["unit"]["revision"], "label": "9"})
    assert r.status_code == 409 and r.json()["code"] == "tenants_label_taken"
    r = call(w, "patch", f"/tenants/units/{u['id']}", {"revision": u["revision"], "label": "6"})
    assert r.status_code == 409 and r.json()["code"] == "tenants_unit_moved", "a stale revision"


def test_a_unit_with_cards_is_never_removed_without_a_move(w):
    turn_on(w)
    a = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    c1, c2 = card(w, a["id"]), card(w, a["id"], name="רון לוי", phone="052-7654321")
    r = call(w, "delete", f"/tenants/units/{a['id']}?revision={a['revision']}")
    assert r.status_code == 409 and r.json()["code"] == "tenants_unit_has_cards" and r.json()["details"]["cards"] == 2, r.text
    assert rows(w, "SELECT deleted_at FROM tenant_units WHERE id = ?", a["id"])[0]["deleted_at"] is None
    b = add_unit(w, w["ids"]["floor2"], "6")["unit"]
    done = ok(call(w, "delete", f"/tenants/units/{a['id']}?revision={a['revision']}&move_to={b['id']}", user="mara"))
    assert done["moved"] == 2 and done["ok"] is True
    assert {x["unit_id"] for x in rows(w, "SELECT unit_id FROM tenant_cards WHERE id IN (?, ?)", c1["id"], c2["id"])} == {b["id"]}
    assert rows(w, "SELECT deleted_at FROM tenant_units WHERE id = ?", a["id"])[0]["deleted_at"] is not None
    assert len(rows(w, "SELECT id FROM tenant_activity WHERE action = 'card.moved'")) == 2
    assert len(rows(w, "SELECT id FROM tenant_activity WHERE action = 'unit.removed' AND unit_id = ?", a["id"])) == 1
    assert unit_by_label(done["structure"], "6")["cards"] == 2


def test_a_failed_move_leaves_every_card_where_it_was(w):
    turn_on(w)
    a = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    b = add_unit(w, w["ids"]["floor2"], "6")["unit"]
    card(w, a["id"], name="רון לוי", phone="052-7654321")
    card(w, a["id"])  # the second card's number already sits in the target
    card(w, b["id"], name="דנה אחרת")
    r = call(w, "delete", f"/tenants/units/{a['id']}?revision={a['revision']}&move_to={b['id']}")
    assert r.status_code == 409 and r.json()["code"] == "tenants_move_phone_taken", r.text
    assert [x["unit_id"] for x in rows(w, "SELECT unit_id FROM tenant_cards ORDER BY created_at")] == [a["id"], a["id"], b["id"]]
    assert rows(w, "SELECT deleted_at FROM tenant_units WHERE id = ?", a["id"])[0]["deleted_at"] is None
    assert rows(w, "SELECT id FROM tenant_activity WHERE action IN ('card.moved', 'unit.removed')") == []


def test_merge_moves_the_cards_in_one_transaction(w):
    turn_on(w)
    a = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    b = add_unit(w, w["ids"]["floor2"], "6")["unit"]
    c1 = card(w, a["id"])
    c2 = card(w, a["id"], name="רון לוי", phone="052-7654321")
    done = ok(call(w, "post", f"/tenants/units/{a['id']}/merge", {"revision": a["revision"], "into": b["id"], "into_revision": b["revision"], "label": "5-6"}))
    assert done["moved"] == 2 and done["unit"]["id"] == b["id"] and done["unit"]["label"] == "5-6" and done["unit"]["cards"] == 2
    gone = rows(w, "SELECT deleted_at, merged_into FROM tenant_units WHERE id = ?", a["id"])[0]
    assert gone["deleted_at"] is not None and gone["merged_into"] == b["id"]
    assert {x["unit_id"] for x in rows(w, "SELECT unit_id FROM tenant_cards WHERE id IN (?, ?)", c1["id"], c2["id"])} == {b["id"]}
    assert len(rows(w, "SELECT id FROM tenant_activity WHERE action = 'unit.merged' AND unit_id = ?", a["id"])) == 1
    assert labels(done["structure"])[2] == ["5-6"]


def merge_off(w) -> None:
    """TENANTS-ANSWERS-B-2690 Q25: a merge folds a duplicate card (same number) by default now; these tests keep the refusal they
    prove - the setting `structure.merge_duplicates` off, which is the behaviour before the owner's answer."""
    doc = ok(call(w, "get", "/tenants/settings"))
    ok(call(w, "put", "/tenants/settings", {"revision": doc["revision"], "values": {"structure.merge_duplicates": False}}))


def test_a_merge_that_fails_on_its_second_card_moves_nothing(w):
    turn_on(w)
    merge_off(w)
    a = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    b = add_unit(w, w["ids"]["floor2"], "6")["unit"]
    card(w, a["id"], name="רון לוי", phone="052-7654321")
    card(w, a["id"])
    card(w, b["id"], name="דנה אחרת")
    r = call(w, "post", f"/tenants/units/{a['id']}/merge", {"revision": a["revision"], "into": b["id"], "into_revision": b["revision"], "label": "5-6"})
    assert r.status_code == 409 and r.json()["code"] == "tenants_move_phone_taken", r.text
    assert [x["unit_id"] for x in rows(w, "SELECT unit_id FROM tenant_cards ORDER BY created_at")] == [a["id"], a["id"], b["id"]]
    assert [x["label"] for x in rows(w, "SELECT label FROM tenant_units WHERE deleted_at IS NULL ORDER BY label")] == ["5", "6"]
    for bad in ({"revision": a["revision"], "into": a["id"], "into_revision": a["revision"]},
                {"revision": a["revision"], "into": b["id"], "into_revision": b["revision"] + 5}):
        r = call(w, "post", f"/tenants/units/{a['id']}/merge", bad)
        assert r.status_code in (409, 422), (bad, r.text)


def test_copy_floor_translates_floor_numbers_and_keeps_units_with_cards(w):
    turn_on(w)
    _dry, done = apply_wizard(w, {"per_floor": 3, "numbering": "floor", "exceptions": [{"floor_id": w["ids"]["floor3"], "count": 4}]})
    f = ok(call(w, "post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "קומה 4", "level": 4}), 201)
    card(w, unit_by_label(done["structure"], "34")["id"])
    body = {"from_floor_id": w["ids"]["floor2"], "to_floor_ids": [w["ids"]["floor3"], f["floor"]["id"]], "apply": False}
    dry = ok(call(w, "post", "/tenants/units/copy-floor", body))
    assert dry["totals"]["created"] == 3 and dry["totals"]["removed"] == 0 and dry["totals"]["blocked"] == 1
    applied = ok(call(w, "post", "/tenants/units/copy-floor", {**body, "apply": True, "revision": dry["revision"], "plan": dry["plan"]}))
    assert labels(applied["structure"]) == {2: ["21", "22", "23"], 3: ["31", "32", "33", "34"], 4: ["41", "42", "43"]}


def test_a_missing_floor_is_added_to_the_tree_and_a_taken_level_is_refused(w):
    turn_on(w)
    r = ok(call(w, "post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "קומה 5", "level": 5}, "mara"), 201)
    assert r["floor"]["level"] == 5 and labels(r["structure"])[5] == []
    assert rows(w, "SELECT building_id FROM floors WHERE id = ?", r["floor"]["id"])[0]["building_id"] == w["ids"]["building"]
    created = audit_rows(w, "floor.create")[-1]
    assert created["resource_id"] == r["floor"]["id"] and created["details"]["via"] == "tenants.structure"
    r = call(w, "post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "שוב", "level": 5})
    assert r.status_code == 409 and r.json()["code"] == "tenants_floor_level_taken"
    assert call(w, "post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "קומה 6", "level": 6}, "kobi").status_code == 403


def test_the_editor_view_counts_and_orders_units_naturally(w):
    turn_on(w)
    for label in ("10", "9", "11"):
        add_unit(w, w["ids"]["floor2"], label)
    view = editor(w)
    assert labels(view)[2] == ["10", "9", "11"], "the order of creation (sort order), never a text sort"
    assert view["units"] == 3 and view["cards"] == 0 and view["site_kind"] == "residential"
    assert view["limits"]["per_floor"] == 60


# ---------------------------------------------------------------- review fixes (REVIEW 2026-12-15): tests first

def test_moving_cards_needs_the_manage_right_even_for_a_structure_editor(w, monkeypatch):
    """F-17.1: a structure editor without tenants.manage (since owner answer Q23 no built-in role is one: a narrower role, simulated
    here) - moving cards is the audited 403; an empty unit is still the editor's to remove."""
    from smplwise.services.tenants.access import Viewer
    from smplwise.services.tenants.model import MANAGE

    turn_on(w)
    a = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    b = add_unit(w, w["ids"]["floor2"], "6")["unit"]
    e = add_unit(w, w["ids"]["floor2"], "7")["unit"]
    c = card(w, a["id"])
    real = Viewer.holds
    monkeypatch.setattr(Viewer, "holds", lambda self, perm, bid: False if perm == MANAGE and str(self.principal.user_id).endswith("mara")
                        else real(self, perm, bid))
    import smplwise.routers.tenants_structure as rts
    real_require = rts.require

    def require(conn, principal, permission, target):
        if permission == MANAGE and str(principal.user_id).endswith("mara"):
            from smplwise.errors import ApiError

            raise ApiError(403, "forbidden", "x")
        return real_require(conn, principal, permission, target)

    monkeypatch.setattr(rts, "require", require)
    r = call(w, "delete", f"/tenants/units/{a['id']}?revision={a['revision']}&move_to={b['id']}", None, "mara")
    assert r.status_code == 403, r.text
    r = call(w, "post", f"/tenants/units/{a['id']}/merge", {"revision": a["revision"], "into": b["id"], "into_revision": b["revision"]}, "mara")
    assert r.status_code == 403, r.text
    assert rows(w, "SELECT unit_id FROM tenant_cards WHERE id = ?", c["id"])[0]["unit_id"] == a["id"]
    ok(call(w, "delete", f"/tenants/units/{e['id']}?revision={e['revision']}", None, "mara"))


def test_the_units_per_floor_cap_holds_for_a_hand_added_unit_and_a_move_to_another_floor(w, monkeypatch):
    """F-07: the wizard's per-floor bound is the bound everywhere."""
    from smplwise.services.tenants import structure

    turn_on(w)
    monkeypatch.setattr(structure, "PER_FLOOR_MAX", 2)
    add_unit(w, w["ids"]["floor2"], "1")
    add_unit(w, w["ids"]["floor2"], "2")
    r = add_unit(w, w["ids"]["floor2"], "3", expect=409)
    assert r["code"] == "tenants_floor_full" and r["details"]["limit"] == 2
    u = add_unit(w, w["ids"]["floor3"], "31")["unit"]
    r = call(w, "patch", f"/tenants/units/{u['id']}", {"revision": u["revision"], "floor_id": w["ids"]["floor2"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_floor_full", r.text
    assert len(rows(w, "SELECT id FROM tenant_units WHERE floor_id = ? AND deleted_at IS NULL", w["ids"]["floor2"])) == 2


def test_a_unit_with_cards_never_turns_vacant_on_any_path(w):
    """F-08: the kind change, a move and a merge into a vacant unit; the view answers occupied while cards exist."""
    turn_on(w)
    a = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    v = add_unit(w, w["ids"]["floor2"], "6", kind="vacant")["unit"]
    card(w, a["id"])
    r = call(w, "patch", f"/tenants/units/{a['id']}", {"revision": a["revision"], "kind": "vacant"})
    assert r.status_code == 409 and r.json()["code"] == "tenants_unit_not_empty", r.text
    r = call(w, "delete", f"/tenants/units/{a['id']}?revision={a['revision']}&move_to={v['id']}")
    assert r.status_code == 409 and r.json()["code"] == "tenants_unit_vacant", r.text
    r = call(w, "post", f"/tenants/units/{a['id']}/merge", {"revision": a["revision"], "into": v["id"], "into_revision": v["revision"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_unit_vacant", r.text
    assert unit_by_label(editor(w), "5")["kind"] == "apartment" and unit_by_label(editor(w), "5")["state"] == "occupied"
    assert unit_by_label(editor(w), "6")["cards"] == 0


def test_a_merge_refused_for_a_shared_number_says_which_card_and_unit(w):
    """F-13: two apartments of one owner - the refusal names the card and the unit, and nothing moves; the limit has its own code.
    (With `structure.merge_duplicates` off: on - the default since owner answer Q25 - the duplicate card is folded instead,
    tests/test_tenants_answers_b_struct_2690.py.)"""
    turn_on(w)
    merge_off(w)
    a = add_unit(w, w["ids"]["floor2"], "11")["unit"]
    b = add_unit(w, w["ids"]["floor2"], "12")["unit"]
    card(w, a["id"], name="דנה כהן")
    card(w, b["id"], name="דנה כהן")
    r = call(w, "post", f"/tenants/units/{a['id']}/merge", {"revision": a["revision"], "into": b["id"], "into_revision": b["revision"]})
    body = r.json()
    assert r.status_code == 409 and body["code"] == "tenants_move_phone_taken", r.text
    assert body["details"]["name"] == "דנה כהן" and body["details"]["unit"] == "12" and body["details"]["card"]
    assert "דנה כהן" in body["user_message"] and "12" in body["user_message"]
    assert "501234567" not in "".join(c for c in r.text if c.isdigit())  # never the number, in any form (three digits alone may be in a random id)
    doc = ok(call(w, "get", "/tenants/settings"))
    ok(call(w, "put", "/tenants/settings", {"revision": doc["revision"], "values": {"pairing.phones_per_unit": 1}}))
    c = add_unit(w, w["ids"]["floor2"], "13")["unit"]
    card(w, c["id"], name="רון לוי", phone="052-7654321")
    r = call(w, "post", f"/tenants/units/{c['id']}/merge", {"revision": c["revision"], "into": b["id"], "into_revision": b["revision"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_move_phone_limit" and r.json()["details"]["limit"] == 1, r.text
    assert len(rows(w, "SELECT id FROM tenant_units WHERE deleted_at IS NULL")) == 3


def test_an_empty_floor_the_module_added_can_be_removed_and_no_other_floor(w):
    """F-03 (interim, owner may change): a floor this module added to the tree, still empty and used by nothing, is removed from the
    same screen; a floor of the tree, a floor with a unit and a floor something else uses are refused."""
    turn_on(w)
    b = w["ids"]["building"]
    mine = ok(call(w, "post", f"/tenants/buildings/{b}/floors", {"name": "קומה 7", "level": 7}, "mara"), 201)["floor"]
    used = ok(call(w, "post", f"/tenants/buildings/{b}/floors", {"name": "קומה 8", "level": 8}), 201)["floor"]
    full = ok(call(w, "post", f"/tenants/buildings/{b}/floors", {"name": "קומה 9", "level": 9}), 201)["floor"]
    add_unit(w, full["id"], "91")
    floors = {f["level"]: f for f in editor(w)["floors"]}
    assert floors[7]["removable"] is True and floors[2]["removable"] is False and floors[9]["removable"] is False
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('map.default_floor', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (used["id"],))
    assert call(w, "delete", f"/tenants/floors/{mine['id']}", None, "kobi").status_code == 403
    assert call(w, "delete", f"/tenants/floors/{mine['id']}", None, "bmgr").status_code == 404
    for fid, code in ((w["ids"]["floor2"], "tenants_floor_not_ours"), (full["id"], "tenants_floor_not_empty"), (used["id"], "tenants_floor_in_use")):
        r = call(w, "delete", f"/tenants/floors/{fid}")
        assert r.status_code == 409 and r.json()["code"] == code, (fid, r.text)
    done = ok(call(w, "delete", f"/tenants/floors/{mine['id']}", None, "mara"))
    assert done["ok"] is True and 7 not in labels(done["structure"])
    assert rows(w, "SELECT deleted_at FROM floors WHERE id = ?", mine["id"])[0]["deleted_at"] is not None
    gone = audit_rows(w, "floor.delete")[-1]
    assert gone["resource_id"] == mine["id"] and gone["details"]["via"] == "tenants.structure"
    assert call(w, "delete", f"/tenants/floors/{mine['id']}").status_code == 404


def test_one_floor_cap_for_the_wizard_the_floor_route_and_the_import():
    from smplwise.services.tenants import structure

    assert structure.FLOORS_MAX == 200


def test_sort_order_is_bounded(w):
    turn_on(w)
    u = add_unit(w, w["ids"]["floor2"], "5")["unit"]
    r = call(w, "patch", f"/tenants/units/{u['id']}", {"revision": u["revision"], "sort_order": 2 ** 70})
    assert r.status_code == 422, r.text


def test_the_gated_changes_ask_for_the_step_up_proof(w, monkeypatch):
    """F-17.4 and F-04: with the proof missing, a mass rename, an added floor, a removed floor and a removed unit are refused before
    anything changes (the gate itself is step_up's; here its wiring)."""
    from smplwise.errors import ApiError
    from smplwise.services import step_up

    turn_on(w)
    _dry, first = apply_wizard(w, {"per_floor": 2, "numbering": "run"})
    mine = ok(call(w, "post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "קומה 7", "level": 7}), 201)["floor"]
    before = labels(editor(w))
    asked: list[str] = []

    def guard(conn, request, principal, permission):
        asked.append(f"{request.method} {request.url.path.split('/api/v1')[-1]}")
        raise ApiError(403, "step_up_required", "x")

    monkeypatch.setattr(step_up, "guard", guard)
    dry = wizard(w, {"per_floor": 2, "numbering": "floor", "apply": False})
    assert dry["totals"]["renamed"] > 0
    r = call(w, "post", f"/tenants/buildings/{w['ids']['building']}/structure/wizard",
             {"per_floor": 2, "numbering": "floor", "apply": True, "revision": dry["revision"], "plan": dry["plan"]})
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert call(w, "post", f"/tenants/buildings/{w['ids']['building']}/floors", {"name": "קומה 8", "level": 8}).status_code == 403
    assert call(w, "delete", f"/tenants/floors/{mine['id']}").status_code == 403
    u = unit_by_label(first["structure"], "1")
    assert call(w, "delete", f"/tenants/units/{u['id']}?revision={u['revision']}").status_code == 403
    assert len(asked) == 4 and labels(editor(w)) == before
