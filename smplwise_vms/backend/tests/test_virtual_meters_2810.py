"""VIRTUAL-METER-2810 (docs/changes/VIRTUAL-METER-2810.md): virtual meters - a sum of electricity meters with a name and a place."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import pytest
from conftest import as_user, bind
from meter_control_world import CONTROL, ENERGY, TREE, World, iso, rows, unit
from test_meter_control_review_2780 import second_building
from test_meter_restore_keep_2790 import NEW_TABLES, archive, restore
from test_meter_totals_2790 import USE, house, report, run, world
from test_meters_easy_connect_2780 import w

from smplwise.routers import energy_virtual as router
from smplwise.services import energy_formula as fx
from smplwise.services import virtual_meter_sums as sums
from smplwise.services import virtual_meters as vm
from smplwise.services.energy_provider import EnergyProvider
from smplwise.wire import energy_virtual as W

__all__ = ["w", "world"]
VIRTUAL = f"{ENERGY}/virtual-meters"
CONNECTED = "2026-12-01T06:00:00Z"
DOC = Path(__file__).resolve().parents[3] / "docs" / "changes" / "VIRTUAL-METER-2810.md"


# ---------------------------------------------------------------- the contract

def test_every_example_of_the_change_note_fits_its_model():
    models = {"list": W.VirtualMeterList, "one": W.VirtualMeter, "check": W.VirtualCheck, "offers": W.VirtualOffers, "lines": W.VirtualLines, "history": W.VirtualHistory}
    bodies = {"create-body": router.VirtualCreate, "patch-body": router.VirtualPatch, "leave-out-body": router.VirtualPatch, "check-body": router.VirtualCheckIn}
    found = re.findall(r"```json ([\w-]+)\n(.*?)```", DOC.read_text(encoding="utf-8"), re.S)
    assert {name for name, _ in found} == {*models, *bodies}
    for name, text in found:
        body = json.loads(text)
        assert (models | bodies)[name].model_validate(body).model_dump(exclude_unset=True) == body


# ---------------------------------------------------------------- the world of these tests

def built(world: World) -> dict[str, str]:
    """The house of the totals tests: a main meter (1) that feeds two units (2, 3) and the stairs (4). The rows are stamped by the real clock, so they are
    put back to the first of the month."""
    ids = house(world)
    with world.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET kind = 'shop'")
        conn.execute("UPDATE energy_meters SET created_at = ?", (CONNECTED,))
        conn.execute("UPDATE energy_meter_epochs SET started_at = ?", (CONNECTED,))
    return ids


def ids_of(world: World, *n: int) -> list[str]:
    return [world.meter[i] for i in n]


def send(world: World, body: dict, expect: int = 201, user: str | None = None) -> dict:
    r = world.c.post(VIRTUAL, json=body, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def make(world: World, name: str = "כל החנויות", add=(2, 3), subtract=(), **more) -> dict:
    return send(world, {"name": name, "add": ids_of(world, *add), "subtract": ids_of(world, *subtract), **more})


def patch(world: World, v: dict, **body) -> dict:
    r = world.c.patch(f"{VIRTUAL}/{v['id']}", json={"revision": v["revision"], **body})
    assert r.status_code == 200, r.text
    return r.json()


def one(world: World, v: dict, user: str | None = None, expect: int = 200) -> dict:
    return world.get(f"{VIRTUAL}/{v['id']}", user, expect)


def offers(world: World, user: str | None = None) -> dict[tuple[str, str], dict]:
    return {(o["kind"], o["name"] or o["label"]["he"]): o for o in world.get(f"{VIRTUAL}/offers", user)["items"]}


def short(s: dict) -> tuple:
    return s["value"], s["counted"], s["of"], s["actual"], [(m["reason"], m["since"], m["part"]) for m in s["missing"]]


def quiet(world: World, hours: int, *still: int) -> None:
    """Time passes and only these meters are read."""
    for n in world.shown:
        if n not in still:
            world.put(n, read=False)
    world.at += dt.timedelta(hours=hours)
    for n in still:
        world.put(n)
    world.look()


def allow(world: World, user: str, role: str, scope: str, target: str) -> None:
    bind(world.c, world.settings, user, role, scope, target)


# ---------------------------------------------------------------- a virtual meter changes nothing else

def test_no_other_answer_of_the_electricity_knows_a_virtual_meter(world):
    built(world)
    run(world, 30, USE)
    asks = [(f"{ENERGY}/meters", {}), (CONTROL, {}), (f"{CONTROL}/lines", {}), (f"{ENERGY}/totals", {}), (TREE, {}), (f"{CONTROL}/alerts", {"state": "all"}), (f"{ENERGY}/accounts", {})]
    before, month = [world.get(path, **q) for path, q in asks], report(world)
    v = make(world, "הכול", (1, 2, 3, 4))
    make(world, "ראשי פחות היחידות", (1,), (2, 3, 4))
    assert [world.get(path, **q) for path, q in asks] == before and report(world) == month
    world.look()
    assert len(world.get(f"{ENERGY}/meters")["items"]) == 4
    assert world.c.get(f"{ENERGY}/meters/{v['id']}").status_code == 404
    assert world.c.get(f"{CONTROL}/history", params={"meter_ids": v["id"]}).status_code == 404


def test_the_code_of_the_sums_and_of_the_bills_does_not_know_virtual_meters():
    services = Path(vm.__file__).parent
    readers = {p.name for p in services.rglob("*.py") if re.search(r"virtual_meter", p.read_text(encoding="utf-8"))}
    assert readers == {"virtual_meters.py", "virtual_meter_sums.py", "energy_backup.py", "energy_meters.py"}
    names = (services / "energy_meters.py").read_text(encoding="utf-8")
    assert re.findall(r"^.*virtual_meter.*$", names, re.M) == re.findall(r'^.*"SELECT name FROM energy_virtual_meters".*$', names, re.M), "a meter does not take the name of one, and that is all"


# ---------------------------------------------------------------- the numbers

def test_the_numbers_are_those_of_its_meters(world):
    built(world)
    run(world, 30, USE)
    v = make(world, place={"building_id": world.ids["building"], "floor_id": None})
    listed = {m["id"]: m for m in world.get(f"{ENERGY}/meters")["items"]}
    a, b = (listed[i] for i in ids_of(world, 2, 3))
    assert short(v["now"]) == (18.0, 2, 2, None, []) and v["now"]["read_at"] == iso(world.at)
    for part in ("today", "month"):
        assert short(v[part]) == (pytest.approx(a[f"{part}_kwh"] + b[f"{part}_kwh"], abs=0.0021), 2, 2, None, [])
    totals, gap = world.get(f"{ENERGY}/totals"), make(world, "הפער", (1,), (2, 3, 4))
    for part in ("now", "today", "yesterday", "month"):
        assert gap[part]["value"] == pytest.approx(totals[part]["gap"], abs=0.0011), part
    items = world.get(VIRTUAL)["items"]
    assert [i["name"] for i in items] == ["הפער", "כל החנויות"] and items == [{k: x[k] for k in items[0]} for x in (gap, v)], "the list and the card are the same"
    assert (v["place"]["building_id"], v["place"]["floor_id"], v["plain"], v["formula_changed_at"]) == (world.ids["building"], None, True, None)
    assert v["created_by_name"] and [(t["meter_id"], t["now_kw"], t["today_kwh"]) for t in v["terms"]] == [(a["id"], 12.0, a["today_kwh"]), (b["id"], 6.0, b["today_kwh"])]
    assert [i["id"] for i in world.get(VIRTUAL, meter_id=world.meter[4])["items"]] == [gap["id"]]


def test_a_number_below_zero_is_shown_as_it_is(world):
    built(world)
    assert short(make(world, "פחות", (4,), (2,))["now"]) == (-11.0, 2, 2, None, [])


def test_a_silent_meter_is_named_with_since_when_and_the_way_the_number_is_wrong(world):
    built(world)
    world.at -= dt.timedelta(days=1)
    run(world, 24, USE)
    last = iso(world.at)
    whole, less, both = make(world, "הכול", (2, 3, 4)), make(world, "ההפרש", (1,), (2, 3)), make(world, "שניהם", (1, 3), (2,))
    quiet(world, 3, 1, 2, 4)
    got = one(world, whole)
    assert short(got["now"]) == (13.0, 2, 3, "higher", [("not_reporting", last, False)])
    assert got["now"]["missing"][0] == {"meter_id": world.meter[3], "name": "דירה 2", "side": "add", "reason": "not_reporting", "since": last, "part": False}
    assert short(got["today"])[1:] == (2, 3, "higher", [("not_reporting", last, True)]), "what it measured until then is in the number"
    assert short(got["yesterday"])[1:] == (3, 3, None, []), "it was silent only today"
    assert short(one(world, less)["now"])[:4] == (8.0, 2, 3, "lower")
    quiet(world, 3, 1, 4)
    assert short(one(world, both)["now"])[:4] == (20.0, 1, 3, "unknown")
    assert [t["now_reason"] for t in one(world, both)["terms"]] == [None, "not_reporting", "not_reporting"]


def test_a_reading_that_is_late_is_no_fault_yet(world):
    built(world)
    run(world, 2, USE)
    v, last = make(world), iso(world.at)
    world.put(3, read=False)
    world.at += dt.timedelta(minutes=25)
    world.put(2)
    world.look()
    got = one(world, v)
    assert short(got["now"]) == (12.0, 1, 2, "higher", [("late", last, False)]) and got["today"]["missing"] == []


def test_without_any_added_meter_there_is_no_number(world):
    built(world)
    run(world, 2, USE)
    v = make(world, "ראשי פחות", (1,), (2, 3))
    quiet(world, 3, 2, 3)
    got = one(world, v)["now"]
    assert short(got)[:4] == (None, 2, 3, None) and len(got["missing"]) == 1


def test_a_paused_meter_and_one_that_was_removed_stay_in_the_sum_as_missing(world):
    built(world)
    run(world, 12, USE)
    last, v = iso(world.at), make(world, "הכול", (2, 3, 4))
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET status = 'paused' WHERE id = ?", (world.meter[2],))
        conn.execute("UPDATE energy_meters SET status = 'retired', retired_at = ? WHERE id = ?", (last, world.meter[3]))
    got = one(world, v)
    assert short(got["now"]) == (1.0, 1, 3, "higher", [("paused", last, False), ("removed", last, False)])
    assert short(got["today"])[1:] == (1, 3, "higher", [("paused", last, True), ("removed", last, True)])
    assert [t["state"] for t in got["terms"]] == ["paused", "removed", "reporting"] and got["formula"]["refused"] == "meter_removed"
    with world.db.connection() as conn:  # a restore can leave a sum with a meter that is not there at all
        conn.execute("UPDATE energy_virtual_meters SET formula_json = REPLACE(formula_json, ?, 'nobody')", (world.meter[3],))
    got = one(world, v)
    assert [(m["name"], m["reason"], m["since"]) for m in got["now"]["missing"]][1] == (None, "removed", None) and got["terms"][1]["name"] is None
    assert "nobody" not in got["formula"]["sentence_he"]
    assert patch(world, got, name="שם חדש")["name"] == "שם חדש"
    kept = patch(world, one(world, v), add=[*got["add"], world.meter[1]])
    assert "nobody" in kept["add"] and kept["now"]["of"] == 4, "a removed meter that is in it may stay"


def test_removing_a_meter_that_is_in_a_sum_is_not_refused_and_the_sum_says_it(world):
    built(world)
    run(world, 2, USE)
    v = make(world)
    row = next(m for m in world.get(f"{ENERGY}/meters")["items"] if m["id"] == world.meter[3])
    assert world.c.delete(f"{ENERGY}/meters/{world.meter[3]}", params={"revision": row["revision"]}).status_code == 200
    got = one(world, v)
    assert short(got["now"])[:4] == (12.0, 1, 2, "higher") and got["now"]["missing"][0]["reason"] == "removed" and got["now"]["missing"][0]["since"]
    assert got["revision"] == v["revision"], "the definition is not changed by itself"


def test_a_meter_without_a_load_and_one_that_was_never_read(world):
    built(world)
    v = make(world)
    assert [m["reason"] for m in v["today"]["missing"]] == ["never_read", "never_read"] and v["today"]["value"] is None, "nobody was looked at yet"
    run(world, 2, USE)
    with world.db.connection() as conn:
        conn.execute("DELETE FROM energy_meter_sensors WHERE meter_id = ? AND role = 'power'", (world.meter[3],))
    got = one(world, v)
    assert short(got["now"]) == (12.0, 1, 2, "higher", [("not_measured", None, False)]) and got["today"]["counted"] == 2


def test_a_meter_that_was_connected_later_is_named_and_a_new_installation_is_not(world):
    built(world)
    run(world, 30, USE)
    v, late = make(world), "2026-12-22T14:00:00Z"
    assert one(world, v)["month"]["missing"] == []
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET created_at = ? WHERE id = ?", (late, world.meter[3]))
    assert short(one(world, v)["month"])[1:] == (1, 2, "higher", [("connected_later", late, True)])
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET created_at = ? WHERE id = ?", (late, world.meter[2]))
    assert one(world, v)["month"]["missing"] == [], "they were all connected on the same day"


def test_a_replaced_meter_goes_on_in_the_sum(world):
    built(world)
    run(world, 3, USE)
    v = make(world)
    row = next(m for m in world.get(f"{ENERGY}/meters")["items"] if m["id"] == world.meter[2])
    r = world.c.post(f"{ENERGY}/meters/{world.meter[2]}/replace", json={"revision": row["revision"], "at": iso(world.at + dt.timedelta(minutes=1)),
                                                                               "new_start_reading_kwh": float(world.shown[2]["energy"])})
    assert r.status_code == 200, r.text
    got = one(world, v)
    assert (got["today"], got["add"], got["revision"]) == (v["today"], v["add"], v["revision"])


# ---------------------------------------------------------------- counted twice

def counted_twice(world: World, add, sub=()) -> list[tuple]:
    r = world.c.post(f"{VIRTUAL}/check", json={"add": ids_of(world, *add), "subtract": ids_of(world, *sub)})
    assert r.status_code == 200, r.text
    back = {i: n for n, i in world.meter.items()}
    return [(back[o["meter_id"]], back[o["above_id"]], o["side"], o["sure"]) for o in r.json()["overlaps"]]


def test_a_board_and_a_meter_under_it_on_the_same_side_are_named(world):
    built(world)

    def twice(add, sub=()) -> list[tuple]:
        return counted_twice(world, add, sub)

    assert twice((1, 2)) == [(2, 1, "add", False)], "nobody placed it, but it stands behind the main"
    assert twice((1,), (2, 3)) == [] == twice((2, 3, 4))
    world.tree({1: None, 2: 1, 3: 2, 4: 1})
    assert twice((1, 2)) == [(2, 1, "add", True)]
    assert twice((1, 3)) == [(3, 1, "add", True)], "also when the one between them is not in the sum"
    assert twice((1, 3), (2,)) == [], "taken out with the one above it and put back"
    assert twice((1,), (2, 3)) == [(3, 2, "subtract", True)]
    assert make(world, "כפול", (1, 2))["overlaps"][0]["above_name"] == "ראשי", "it is a warning: it can be saved"


def test_a_board_nobody_joined_to_the_main_meter_stands_behind_it_with_all_it_feeds(world):
    ids = built(world)
    world.put(5, "לוח קומתי", total_power="18000", place={"floor_id": ids["f2"]})
    world.tree({2: 5, 3: 5})
    assert counted_twice(world, (1, 2)) == [(2, 1, "add", False)], "through the board, that is not in the sum"
    assert counted_twice(world, (1, 5)) == [(5, 1, "add", False)], "the board itself"
    assert counted_twice(world, (1, 5, 2)) == [(5, 1, "add", False), (2, 5, "add", True)]
    assert counted_twice(world, (1, 2), (5,)) == [] == counted_twice(world, (1,), (5,)) == counted_twice(world, (5, 4))
    world.tree({1: None, 5: None})
    assert counted_twice(world, (1, 5)) == [] == counted_twice(world, (1, 2)), "somebody said that nothing feeds the board"


def test_a_meter_behind_one_of_two_main_meters_is_named_when_both_are_in_the_sum(world):
    ids = built(world)
    world.put(6, "ראשי ב", main=True, total_power="9000", place={"floor_id": ids["f2"]})
    assert counted_twice(world, (1, 6, 2)) == [(2, 1, "add", False)], "one of them feeds it"
    assert counted_twice(world, (1, 2)) == [], "nobody knows which"


# ---------------------------------------------------------------- the offers, and a meter that came later

def test_the_offers_never_count_a_meter_twice(world):
    ids = built(world)
    got = offers(world)
    assert set(got) == {("unit_type", "חנויות"), ("floor", "קומה 3"), ("main_minus_units", "ראשי")}, "the second floor has one meter that feeds no other"
    shops, floor, main = got["unit_type", "חנויות"], got["floor", "קומה 3"], got["main_minus_units", "ראשי"]
    assert (shops["add"], shops["subtract"], shops["shared"], shops["label"]["en"], shops["place"]["floor_id"], shops["made_as"]) == (ids_of(world, 2, 3), [], [], "Shops", None, None)
    assert (floor["ref"], floor["add"], floor["shared"]) == (ids["f3"], ids_of(world, 3), [{"meter_id": world.meter[4], "name": "מדרגות"}]), "the stairs are an addition, by name"
    assert (main["ref"], main["add"], set(main["subtract"])) == (world.meter[1], ids_of(world, 1), set(ids_of(world, 2, 3, 4)))
    for o in got.values():
        r = world.c.post(f"{VIRTUAL}/check", json={"add": [*o["add"], *(s["meter_id"] for s in o["shared"])], "subtract": o["subtract"]})
        assert r.status_code == 200 and r.json()["overlaps"] == []
    v = make(world, source={"kind": shops["kind"], "ref": shops["ref"]})
    assert offers(world)["unit_type", "חנויות"]["made_as"] == v["id"]


def test_the_system_asks_about_a_meter_that_came_later_and_takes_no_for_an_answer(world):
    ids = built(world)
    source = {k[0]: {"kind": o["kind"], "ref": o["ref"]} for k, o in offers(world).items()}
    v = make(world, source=source["unit_type"])
    chosen = make(world, "בלי המדרגות", (1,), (2, 3), source=source["main_minus_units"])
    floor = make(world, "קומה", (3, 4), source=source["floor"])
    assert v["new_meters"] == chosen["new_meters"] == floor["new_meters"] == [], "what was left out when it was made is not new"
    for n in (5, 6):
        world.put(n, f"חנות {n}", total_power="2000", place={"unit_id": unit(world.w, ids["f3"], str(n))})
    world.put(7, "מעלית", total_power="500", place={"floor_id": ids["f3"]})
    with world.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET kind = 'shop'")
    got = one(world, v)
    assert got["new_meters"] == [{"meter_id": world.meter[n], "name": f"חנות {n}", "side": "add"} for n in (5, 6)]
    assert got["add"] == v["add"] and got["now"]["of"] == 2, "nothing is added by itself"
    assert {(m["meter_id"], m["side"]) for m in one(world, chosen)["new_meters"]} == {(i, "subtract") for i in ids_of(world, 5, 6, 7)}
    assert [m["meter_id"] for m in one(world, floor)["new_meters"]] == ids_of(world, 5, 6, 7), "it holds a shared meter, so a new one is asked about"
    joined = patch(world, got, add=[*got["add"], world.meter[5]])
    assert [m["meter_id"] for m in joined["new_meters"]] == [world.meter[6]] and joined["formula_changed_at"] and joined["formula_changed_by_name"] and joined["now"]["value"] == 20.0
    left = patch(world, joined, leave_out=[world.meter[6], "no-such-meter"])
    with world.db.connection() as conn:
        assert "no-such-meter" not in conn.execute("SELECT known_json FROM energy_virtual_meters WHERE id = ?", (left["id"],)).fetchone()[0]
    assert left["new_meters"] == [] and left["formula_changed_at"] == joined["formula_changed_at"]
    assert patch(world, left, add=ids_of(world, 2, 3))["new_meters"] == [], "a meter somebody took out is not asked about"
    allow(world, "dana", "operator", "installation", "*")
    assert one(world, chosen, "dana")["new_meters"] == [], "only who can change it is asked"


def test_a_meter_that_is_measured_inside_the_sum_already_is_not_offered(world):
    ids = built(world)
    world.tree({1: None, 2: 1, 3: 1, 4: 1})
    source = {k[0]: {"kind": o["kind"], "ref": o["ref"]} for k, o in offers(world).items()}
    rest = make(world, "בלי היחידות", (1,), (2, 3, 4), source=source["main_minus_units"])
    shops = make(world, source=source["unit_type"])
    world.put(5, "מזגן", total_power="2000", place={"unit_id": ids["one"]})
    world.tree({5: 2})
    assert one(world, rest)["new_meters"] == [], "the shop that feeds it is taken out already"
    assert one(world, shops)["new_meters"] == [], "and is in the sum already"
    world.put(6, "לוח חנויות", total_power="18000", place={"floor_id": ids["f2"]})
    world.tree({6: 1, 2: 6, 3: 6})
    shops = patch(world, one(world, shops), add=ids_of(world, 6, 4))
    for n in (7, 8):
        world.put(n, f"חנות {n}", total_power="2000", place={"unit_id": unit(world.w, ids["f3"], str(n))})
    with world.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET kind = 'shop'")
    world.tree({7: 6, 8: 1})
    assert [m["meter_id"] for m in one(world, shops)["new_meters"]] == [world.meter[8]], "the board measures the other one"
    assert [m["meter_id"] for m in one(world, rest)["new_meters"]] == ids_of(world, 7, 8), "one that nothing in the sum measures is asked about, as before"


def test_who_may_not_see_the_units_is_not_told_which_meter_is_of_a_unit(world, monkeypatch):
    built(world)
    nobody_sees_units(monkeypatch)
    got = offers(world)
    assert set(got) == {("floor", "קומה 3"), ("main_minus_units", "ראשי")}
    assert got["floor", "קומה 3"]["add"] == [] and {s["meter_id"] for s in got["floor", "קומה 3"]["shared"]} == set(ids_of(world, 3, 4))


def nobody_sees_units(monkeypatch) -> None:
    """Everyone is a person who may not see the units of any building."""
    real = vm.Reader.__init__

    def init(self, conn, principal) -> None:
        real(self, conn, principal)
        self._sees = dict.fromkeys(self._sees, False)

    monkeypatch.setattr(vm.Reader, "__init__", init)


# ---------------------------------------------------------------- what is refused

def test_what_cannot_be_saved(world):
    built(world)
    v = make(world)
    a, b = ids_of(world, 2, 3)
    path, here = f"{VIRTUAL}/{v['id']}", world.ids["building"]

    def refused(status: int, code: str, method: str = "post", to: str = VIRTUAL, **body) -> dict:
        r = getattr(world.c, method)(to, json=body)
        assert (r.status_code, r.json()["code"]) == (status, code), r.text
        return r.json()["details"]

    refused(422, "virtual_nothing_added", name="א", add=[], subtract=[a])
    refused(422, "virtual_nothing_added", name="א")
    refused(422, "virtual_nothing_added", name="א", formula={"ast": {"neg": {"m": a}}})
    refused(422, "virtual_one_meter", name="א", add=[a, a])
    assert refused(422, "virtual_both_sides", name="א", add=[a, b], subtract=[b])["meter_ids"] == [b]
    assert refused(422, "virtual_both_sides", name="א", formula={"text": f"[{a}] + [{b}] - [{b}]"})["meter_ids"] == [b]
    assert refused(422, "virtual_meter_missing", name="א", add=[a, "nobody"])["meter_ids"] == ["nobody"]
    assert refused(422, "virtual_meter_missing", name="א", add=[a, v["id"]])["meter_ids"] == [v["id"]], "not a sum of sums"
    refused(422, "formula_invalid", name="א", formula={"text": f"[{a}] * [{b}]"})
    refused(422, "formula_invalid", name="א", formula={"text": f"[{a}] + 5"})
    refused(422, "validation", name="א", add=[a, b], formula={"text": f"[{a}]"})
    refused(422, "place_missing", name="א", add=[a, b], place={"building_id": "nowhere"})
    refused(422, "place_missing", name="א", add=[a, b], place={"building_id": here, "floor_id": "nowhere"})
    refused(422, "virtual_offer_gone", name="א", add=[a, b], source={"kind": "floor", "ref": "nowhere"})
    refused(409, "virtual_name_taken", name="  כל   החנויות ", add=[a, b])
    refused(409, "virtual_name_taken", name="דירה 1", add=[a, b])
    refused(422, "validation", name="   ", add=[a, b])
    refused(422, "validation", name="א", add=[a, b], extra=1)
    refused(422, "virtual_one_meter", to=f"{VIRTUAL}/check", add=[a])
    refused(404, "not_found", to=f"{VIRTUAL}/check", id="vm-nobody", add=[a, b])
    moved = patch(world, v, name="שם אחר", place={"building_id": here, "floor_id": world.ids["floor2"]})
    assert (moved["revision"], moved["place"]["floor_id"], moved["formula_changed_at"], moved["add"]) == (2, world.ids["floor2"], None, v["add"])
    assert refused(409, "revision_conflict", "patch", path, revision=1, name="ב")["current_revision"] == 2
    assert world.c.delete(path, params={"revision": 1}).status_code == 409
    assert patch(world, moved, place=None)["place"] is None
    assert patch(world, {**moved, "revision": 3})["revision"] == 3, "nothing changed"
    assert world.c.delete(path, params={"revision": 3}).status_code == 204 and world.get(VIRTUAL)["items"] == []
    refused(404, "not_found", "patch", path, revision=3, name="ב")
    assert [r["action"].rsplit(".", 1)[1] for r in rows(world.w, "SELECT action FROM audit_log WHERE action LIKE 'energy.virtual_meter.%' ORDER BY id")] == ["create", "update", "update", "delete"]


def test_a_meter_does_not_take_the_name_of_a_virtual_one(world):
    built(world)
    make(world)
    row = next(m for m in world.get(f"{ENERGY}/meters")["items"] if m["id"] == world.meter[4])
    r = world.c.patch(f"{ENERGY}/meters/{row['id']}", json={"revision": row["revision"], "display_name": " כל  החנויות "})
    assert (r.status_code, r.json()["code"]) == (409, "meter_name_taken"), r.text
    r = world.c.patch(f"{ENERGY}/meters/{row['id']}", json={"revision": row["revision"], "display_name": "כל המדרגות"})
    assert r.status_code == 200, r.text


def test_an_english_reader_gets_the_refusals_in_english(world):
    built(world)
    v, (a, b) = make(world), ids_of(world, 2, 3)
    bodies = [{"add": []}, {"add": [a]}, {"add": [a, b], "subtract": [b]}, {"add": [a, "x"]}, {"add": [a, b], "place": {"building_id": "x"}}, {"add": [a, b], "source": {"kind": "floor", "ref": "x"}},
              {"add": [a, b], "name": v["name"]}, {"add": [a, b], "name": " "}, {"add": [a], "formula": {"text": "x"}}]
    for body in bodies:
        r = world.c.post(VIRTUAL, json={"name": "א", **body})
        assert re.fullmatch(r"[\x20-\x7e]+", r.json()["details"]["message_en"]), r.text


def test_there_is_an_end_to_how_many(world, monkeypatch):
    built(world)
    monkeypatch.setattr(vm, "MOST", 1)
    make(world)
    assert send(world, {"name": "עוד", "add": ids_of(world, 2, 3)}, 409)["code"] == "virtual_too_many"


# ---------------------------------------------------------------- the accounts

def test_an_account_takes_a_copy_of_the_formula(world):
    built(world)
    v = make(world, "ראשי פחות", (1,), (2, 3))
    assert v["formula"]["refused"] is None and v["formula"]["sentence_he"] == "ראשי פחות דירה 1 פחות דירה 2"
    r = world.c.post(f"{ENERGY}/formula/check", json={"formula": {"ast": v["formula"]["ast"]}})
    assert r.json()["ok"] and r.json()["coefficients"] == {world.meter[1]: "1", world.meter[2]: "-1", world.meter[3]: "-1"}
    world.customer(4, "one", "someone")
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET formula_json = ?", (fx.dumps(v["formula"]["ast"]),))
    before = [tuple(r) for r in rows(world.w, "SELECT * FROM energy_accounts")]
    changed = patch(world, v, add=ids_of(world, 1), subtract=ids_of(world, 2))
    assert changed["formula"]["ast"] != v["formula"]["ast"]
    assert world.c.delete(f"{VIRTUAL}/{v['id']}", params={"revision": changed["revision"]}).status_code == 204
    assert [tuple(r) for r in rows(world.w, "SELECT * FROM energy_accounts")] == before


def test_an_account_is_shown_as_a_virtual_meter(world):
    built(world)
    a, stairs = ids_of(world, 2, 4)
    v = send(world, {"name": "חלק מהמדרגות", "formula": {"ast": {"op": "+", "args": [{"m": a}, {"op": "*", "args": [{"n": "0.3"}, {"m": stairs}]}]}}})
    assert (v["plain"], v["now"]["value"], [t["factor"] for t in v["terms"]], v["terms"][1]["now_kw"]) == (False, 12.3, ["1", "0.3"], 1.0)
    assert send(world, {"name": "שליש", "formula": {"text": "30% * [מדרגות]"}})["now"]["value"] == 0.3, "one meter, when it is a part of it"
    assert patch(world, v, name="שם")["terms"][1]["factor"] == "0.3"


def test_a_long_sum_is_whole_and_an_account_can_hold_what_fits_in_it():
    for add, less in ((1, 1), (24, 0), (25, 3), (64, 0), (500, 0), (1, 499)):
        plus, minus = [f"a{i}" for i in range(add)], [f"b{i}" for i in range(less)]
        c = fx.compile_formula(fx.signed_sum(plus, minus), limits=fx.SUM)
        assert c.coefficients == {**dict.fromkeys(plus, 1), **dict.fromkeys(minus, -1)}
        if add + less <= fx.MAX_METERS:
            names = {m: m for m in c.meter_ids}
            assert fx.compile_formula(c.ast).coefficients == c.coefficients
            assert fx.linear(fx.parse_text(fx.to_text(c.ast, names), names)).coef == c.coefficients
    with pytest.raises(fx.FormulaError, match="too_many_meters"):
        fx.compile_formula(fx.signed_sum([f"a{i}" for i in range(65)]))


# ---------------------------------------------------------------- who may see

def test_a_sum_never_tells_of_a_meter_its_reader_may_not_see(world):
    ids = built(world)
    seen, hidden = make(world, "קומה שנייה", (1, 2)), make(world, "שתי קומות", (2, 3))
    placed = make(world, "במקום סגור", (1, 2), place={"building_id": world.ids["building"], "floor_id": ids["f3"]})
    allow(world, "dana", "operator", "installation", "*")
    got = world.get(VIRTUAL, "dana")
    assert len(got["items"]) == 3 and got["can_manage"] is False
    allow(world, "dana", "operator", "floor", ids["f3"])
    with world.db.connection() as conn:
        conn.execute("UPDATE bindings SET effect = 'deny' WHERE scope_type = 'floor'")
    assert [v["id"] for v in world.get(VIRTUAL, "dana")["items"]] == [seen["id"]]
    for v in (hidden, placed):
        one(world, v, "dana", 404)
        world.get(f"{VIRTUAL}/{v['id']}/history", "dana", 404)
    assert world.get(VIRTUAL, "dana", meter_id=world.meter[3])["items"] == []
    world.get(f"{VIRTUAL}/offers", "dana", 403)
    assert send(world, {"name": "חדש", "add": ids_of(world, 1, 2)}, 403, "dana")["code"] == "forbidden"
    assert world.c.delete(f"{VIRTUAL}/{seen['id']}", params={"revision": 1}, headers=as_user("dana")).status_code == 403


def test_who_changes_them_cannot_use_a_meter_of_a_closed_floor(world):
    ids = built(world)
    hidden = make(world, "שתי קומות", (2, 3))
    allow(world, "omer", "system_admin", "installation", "*")
    allow(world, "omer", "operator", "floor", ids["f3"])
    with world.db.connection() as conn:
        conn.execute("UPDATE bindings SET effect = 'deny' WHERE scope_type = 'floor'")
    assert set(offers(world, "omer")) == set(), "each of them holds a meter of that floor"
    r = send(world, {"name": "חדש", "add": ids_of(world, 1, 3)}, 422, "omer")
    assert (r["code"], r["details"]["meter_ids"]) == ("virtual_meter_missing", [world.meter[3]])
    assert world.c.patch(f"{VIRTUAL}/{hidden['id']}", json={"revision": 1, "name": "ב"}, headers=as_user("omer")).status_code == 404


def test_a_person_of_one_floor_has_no_electricity_page(world):
    ids = built(world)
    v = make(world)
    allow(world, "noa", "operator", "floor", ids["f3"])
    world.get(VIRTUAL, "noa", 403)
    one(world, v, "noa", 403)


# ---------------------------------------------------------------- the lines and the history

def test_the_lines_are_the_sum_of_the_lines_of_the_meters(world):
    built(world)
    assert world.get(f"{VIRTUAL}/lines")["reason"] == "none"
    v = make(world, "הכול", (2, 3, 4))
    assert world.get(f"{VIRTUAL}/lines")["reason"] == "no_history"
    world.step(6)
    world.put(3, read=False)
    world.step(12)
    meters, got = world.get(f"{CONTROL}/lines"), world.get(f"{VIRTUAL}/lines")
    assert (got["start"], got["step_seconds"], got["unit"], got["reason"]) == (meters["start"], meters["step_seconds"], "kW", None)
    [line] = got["items"]
    by = {i["meter_id"]: i["values"] for i in meters["items"]}
    assert line["virtual_meter_id"] == v["id"] and line["of"] == 3 and len(line["values"]) == 96
    for b, value in enumerate(line["values"][:-1]):
        known = [x for n in (2, 3, 4) if (x := by[world.meter[n]][b]) is not None]
        assert value == (pytest.approx(sum(known), abs=0.002) if known else None) and line["missing"][b] == 3 - len(known)
    assert {19.0, 13.0} <= set(line["values"])


def test_a_quarter_hour_that_has_just_begun_is_not_a_fault():
    assert [sums._settled(x) for x in ([], [{"a"}], [{"a", "b"}, {"a"}], [{"a", "b"}, {"a", "b"}], [{"a"}, set()], [{"a"}, {"a", "b"}])] == [0, 1, 1, 2, 1, 2]
    assert [sums._settled([{"a", "b"}, {"a"}], silent) for silent in ({"b"}, {"a"})] == [2, 1], "nobody waits for a meter that stopped"


def test_the_history_tells_who_was_missing_and_when(world):
    built(world)
    v = make(world, "הכול", (2, 3, 4))
    path = f"{VIRTUAL}/{v['id']}/history"
    empty = world.get(path)
    assert (empty["reason"], empty["t"], empty["v"], empty["gaps"], empty["meters"], empty["mean"]) == ("no_history", [], [], [], [], None)
    world.step(24)
    world.put(3, read=False)
    world.step(24)
    world.put(3, read=True)
    world.step(12)
    h = world.get(path)
    assert (h["key"], h["unit"], h["step_seconds"], h["of"], h["reason"], h["total"]) == ("power", "kW", 900, 3, None, None)
    assert h["meters"] == [{"meter_id": world.meter[3], "name": "דירה 2", "side": "add", "whole": False}]
    [gap] = h["gaps"]
    assert gap["who"] == [0] and 5400 <= gap["end"] - gap["start"] <= 7200
    assert all(x == (13.0 if gap["start"] <= t < gap["end"] else 19.0) for t, x in zip(h["t"], h["v"], strict=True))
    assert (h["max"]["v"], h["min"]["v"]) == (19.0, 13.0) and 13.0 < h["mean"] < 19.0 and h["kept_from"] is not None
    meter = world.get(f"{CONTROL}/history", meter_ids=world.meter[2])["items"][0]
    assert set(h["t"]) <= set(meter["t"]), "a meter and a virtual meter can stand in one comparison"
    near = world.get(path, range="hour")
    assert (near["step_seconds"], len(near["t"]), near["v"][-1], near["gaps"]) == (300, 12, 19.0, [])
    asked = world.get(path, **{"from": iso(world.at - dt.timedelta(hours=1, minutes=50)), "to": iso(world.at - dt.timedelta(hours=1, minutes=20))})
    assert set(asked["v"]) == {13.0} and asked["meters"][0]["whole"] is True and asked["gaps"] == []


def test_the_energy_of_each_hour_and_day(world):
    built(world)
    run(world, 30, USE)
    v = make(world, "הפרש", (1,), (2, 3))
    path = f"{VIRTUAL}/{v['id']}/history"
    hours = world.get(path, key="energy")
    assert (hours["step_seconds"], hours["unit"], hours["mean"], hours["kept_from"]) == (3600, "kWh", None, None)
    assert len(hours["v"]) >= 20 and hours["v"][2:-2] == [pytest.approx(2.0, abs=0.01)] * len(hours["v"][2:-2])
    days = world.get(path, key="energy", by="day", **{"from": "2026-12-10T00:00:00Z", "to": iso(world.at)})
    assert (days["step_seconds"], len(days["t"]), days["gaps"]) == (86400, 2, []) and days["total"] == pytest.approx(60.0, abs=0.1)
    assert days["v"][-1] == pytest.approx(one(world, v)["today"]["value"], abs=0.002) and days["start"] == int(dt.datetime(2026, 12, 9, 22, tzinfo=dt.UTC).timestamp())
    long_ago = {"from": "2025-01-01T00:00:00Z", "to": iso(world.at)}
    for q, code in (({"range": "hour"}, "validation"), ({"by": "hour", "from": "2026-11-01T00:00:00Z", "to": iso(world.at)}, "range_too_large"), ({"by": "day", **long_ago}, "range_too_large"),
                    ({"from": "x", "to": "y"}, "validation")):
        r = world.c.get(path, params={"key": "energy", **q})
        assert (r.status_code, r.json()["code"]) == (422, code)


def test_a_silent_day_is_a_gap_in_the_energy(world):
    built(world)
    run(world, 30, USE)
    v = make(world)
    quiet(world, 5, 2)
    days = world.get(f"{VIRTUAL}/{v['id']}/history", key="energy", by="day", **{"from": "2026-12-20T00:00:00Z", "to": iso(world.at)})
    assert [m["meter_id"] for m in days["meters"]] == [world.meter[3]] and len(days["t"]) == 3
    assert days["gaps"] == [{"start": days["t"][-2], "end": days["end"], "who": [0]}], "from the day in which it stopped, and today is shown without it"


def test_a_chart_that_begins_where_a_meter_stopped_says_it(world):
    """What a meter measured until it stopped is in the number, and the hour and the day in which it stopped are not whole, wherever the chart begins."""
    built(world)
    run(world, 30, USE)
    run(world, 2, USE, minutes=15)
    v, stopped = make(world), int(world.at.timestamp()) // 3600 * 3600
    path = f"{VIRTUAL}/{v['id']}/history"
    for _ in range(3):
        quiet(world, 1, 2)
    now, hour = iso(world.at), dt.timedelta(hours=1)
    at = dt.datetime.fromtimestamp(stopped, dt.UTC)
    hours = world.get(path, key="energy")
    assert dict(zip(hours["t"], hours["v"], strict=True))[stopped] == pytest.approx(4.5, abs=0.01)
    assert [(g["start"], g["who"]) for g in hours["gaps"]] == [(stopped, [0])] and hours["meters"][0]["meter_id"] == world.meter[3]
    for since, till in ((iso(at), now), (iso(at - 3 * hour), iso(at + hour))):
        part = world.get(path, key="energy", by="hour", **{"from": since, "to": till})
        assert [g["start"] for g in part["gaps"]] == [stopped], (since, till)
    whole = world.get(path, key="energy", by="hour", **{"from": iso(at - 3 * hour), "to": iso(at)})
    assert whole["gaps"] == [], "until then nobody was missing"
    second = world.get(path, key="energy", by="day", **{"from": "2026-12-22T22:00:00Z", "to": now})
    assert len(second["t"]) == 2, "today is shown although the meter that stopped yesterday was not read in it"
    assert second["gaps"][0]["start"] == second["t"][0], "the first day of the chart is not the first day of the meters"
    first = world.get(path, key="energy", by="day", **{"from": "2026-12-21T22:00:00Z", "to": now})
    assert len(first["t"]) == 3 and [g["start"] for g in first["gaps"]] == [first["t"][1]], "the day everything was connected is not held against anybody"
    quiet(world, 1, 2)  # a reading of today before the end of the chart
    load = world.get(path, **{"from": "2026-10-25T00:00:00Z", "to": iso(world.at)})
    assert (load["step_seconds"], load["t"][-1], load["v"][-1]) == (86400, second["t"][-1], 12.0), "the load by the day as well"


def test_an_hour_that_ended_just_now_is_not_held_against_a_slow_meter(world):
    built(world)
    run(world, 3, USE, minutes=15)
    run(world, 1, USE, minutes=10)  # 13:40
    v = make(world)
    path, hour = f"{VIRTUAL}/{v['id']}/history", int(world.at.timestamp()) // 3600 * 3600
    world.put(3, read=False)
    world.at += dt.timedelta(minutes=25)
    world.put(2)
    world.look()
    got = world.get(path, key="energy")
    assert (got["t"][-1], got["gaps"]) == (hour, []), "its next reading is not late yet"
    until_then = world.get(path, key="energy", by="hour", **{"from": iso(world.at - dt.timedelta(hours=2)), "to": iso(world.at - dt.timedelta(minutes=5))})
    assert (until_then["t"][-1], until_then["gaps"]) == (hour, []), "also when the chart ends with that hour"
    quiet(world, 2, 2)
    assert [(g["start"], g["who"]) for g in world.get(path, key="energy")["gaps"]] == [(hour, [0])], "it did not come: that hour is not whole"


def test_a_meter_that_was_connected_today_is_named_in_the_column_of_today(world):
    ids = built(world)
    run(world, 3, USE)
    first = make(world, "מהיום הראשון")
    days = {"key": "energy", "by": "day", "from": "2026-12-21T22:00:00Z"}
    assert world.get(f"{VIRTUAL}/{first['id']}/history", **days, to=iso(world.at))["gaps"] == [], "they were all connected today"
    run(world, 27, USE)
    world.put(5, "חדש", total_power="2000", place={"floor_id": ids["f3"]})
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET created_at = ? WHERE id = ?", (iso(world.at), world.meter[5]))
        conn.execute("UPDATE energy_meter_epochs SET started_at = ? WHERE meter_id = ?", (iso(world.at), world.meter[5]))
    run(world, 2, {**USE, 5: 2.0})
    v = make(world, "עם החדש", (2, 5))
    assert [m["reason"] for m in v["today"]["missing"]] == ["connected_later"]
    got = world.get(f"{VIRTUAL}/{v['id']}/history", **{**days, "from": "2026-12-22T22:00:00Z"}, to=iso(world.at))
    assert len(got["t"]) == 1 and [(g["start"], g["who"]) for g in got["gaps"]] == [(got["t"][0], [0])] and got["meters"][0]["meter_id"] == world.meter[5], "as the card says"
    assert world.get(f"{VIRTUAL}/{first['id']}/history", **days, to=iso(world.at))["gaps"] == []


def test_yesterday_is_not_held_against_a_slow_meter_just_after_midnight(world):
    built(world)
    run(world, 32, USE)
    run(world, 1, USE, minutes=55)  # twenty minutes before the local midnight
    v = make(world)
    path, days = f"{VIRTUAL}/{v['id']}/history", {"key": "energy", "by": "day", "from": "2026-12-21T22:00:00Z"}
    world.put(3, read=False)
    world.at += dt.timedelta(minutes=25)
    world.put(2)
    world.look()
    midnight = "2026-12-23T22:00:00Z"
    assert iso(world.at) == "2026-12-23T22:05:00Z"
    for till in (iso(world.at), midnight):
        got = world.get(path, **days, to=till)
        assert (len(got["t"]), got["gaps"]) == (2, []), "its next reading is not late yet"
    quiet(world, 2, 2)
    got = world.get(path, **days, to=iso(world.at))
    assert (len(got["t"]), [(g["start"], g["who"]) for g in got["gaps"]]) == (3, [(got["t"][1], [0])]), "it did not come: yesterday is not whole, and today is without it"


def test_a_hole_inside_an_hour_is_marked_when_the_hours_around_it_are_known(world):
    """A meter that was replaced, and nobody wrote what the old one showed in the end."""
    built(world)
    run(world, 5, USE, minutes=15)  # 14:00
    v, hour = make(world), int(world.at.timestamp())
    world.put(3, read=False)
    world.at += dt.timedelta(minutes=40)
    world.put(2)
    world.look()
    row = next(m for m in world.get(f"{ENERGY}/meters")["items"] if m["id"] == world.meter[3])
    r = world.c.post(f"{ENERGY}/meters/{world.meter[3]}/replace", json={"revision": row["revision"], "at": iso(world.at), "new_start_reading_kwh": float(world.shown[3]["energy"])})
    assert r.status_code == 200, r.text
    world.put(3, read=True)
    run(world, 2, USE, minutes=15)
    run(world, 2, USE)
    got = world.get(f"{VIRTUAL}/{v['id']}/history", key="energy")
    assert [(g["start"], g["end"], g["who"]) for g in got["gaps"]] == [(hour, hour + 3600, [0])] and got["meters"][0]["meter_id"] == world.meter[3]


# ---------------------------------------------------------------- several buildings, and many of them

def test_the_building_filter_narrows_and_one_without_a_place_is_everywhere(world):
    second_building(world.db)
    here, there = world.ids["building"], "b2"
    world.put(1, "א", place={"floor_id": world.ids["floor2"]})
    world.put(2, "ב", place={"floor_id": "b2f"})
    a, b, none = (make(world, name, (1, 2), place=place) for name, place in (("כאן", {"building_id": here}), ("שם", {"building_id": there, "floor_id": "b2f"}), ("בלי", None)))
    everyone = world.get(VIRTUAL)
    assert len(everyone["items"]) == 3 and {c["id"] for c in everyone["building_filter"]["buildings"]} == {here, there}
    got = world.get(VIRTUAL, building=here)
    assert {v["id"] for v in got["items"]} == {a["id"], none["id"]} and got["building_filter"]["building"] == here
    assert {v["id"] for v in world.get(VIRTUAL, building=there)["items"]} == {b["id"], none["id"]}


def test_a_page_of_many_sums_reads_the_counters_once(world, monkeypatch):
    built(world)
    run(world, 2, USE)
    for i in range(20):
        make(world, f"סכום {i}", (1, 2, 3, 4) if i % 2 else (2, 3))
    asked: list[int] = []
    real = EnergyProvider.consumption_live_many

    def counted(self, asks):
        asks = list(asks)
        asked.append(len(asks))
        return real(self, asks)

    monkeypatch.setattr(EnergyProvider, "consumption_live_many", counted)
    assert len(world.get(VIRTUAL)["items"]) == 20 and asked == [12], "four meters, three times, however many sums there are"


# ---------------------------------------------------------------- backup and restore

def test_the_table_travels_in_the_backup_and_an_old_archive_leaves_it(world):
    built(world)
    v = make(world)
    now, before = archive(world, old=False), archive(world, no_tables=(*NEW_TABLES, "energy_virtual_meters"))
    assert patch(world, v, name="אחרי הגיבוי")["revision"] == 2
    make(world, "עוד אחד", (1, 2))
    restore(world, now)
    assert [(i["name"], i["revision"], i["add"]) for i in world.get(VIRTUAL)["items"]] == [("כל החנויות", 1, v["add"])]
    restore(world, before)
    assert [i["id"] for i in world.get(VIRTUAL)["items"]] == [v["id"]], "an archive from before this version says nothing about them"
