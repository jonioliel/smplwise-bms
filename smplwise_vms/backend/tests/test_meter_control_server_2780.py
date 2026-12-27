"""METER-CONTROL-SERVER-2780 (docs/changes/METER-CONTROL-SERVER-2780.md): which meter feeds which, and the read of the meter control page.

The history is in test_meter_history_server_2780.py, the alerts in test_meter_alerts_server_2780.py."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import pytest
from conftest import as_user, bind
from meter_control_world import API, CONTROL, ENERGY, TREE, World, iso, rows, unit
from test_meters_easy_connect_2780 import KWH, connect, device, pick, turn_on, w  # noqa: F401 - the fixture

from smplwise.services import ha_sync, page_routes
from smplwise.wire import energy_control as W

DOC = Path(__file__).resolve().parents[3] / "docs" / "changes" / "METER-CONTROL-SERVER-2780.md"


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    return World(w, monkeypatch)


def building(world: World) -> None:
    """A main meter, the shops' board, the flats' board, two shops, a flat and a lift that nobody measures the power of."""
    turn_on(world.w, "tenants.enabled")
    f2, f3 = world.ids["floor2"], world.ids["floor3"]
    shop, flat = unit(world.w, f2, "3"), unit(world.w, f3, "7")
    with world.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET kind = 'shop' WHERE id = ?", (shop,))
    world.put(1, "ראשי בניין", main=True, total_power="60000.0")
    world.put(2, "לוח חנויות", main=True, total_power="30000.0")
    world.put(3, "לוח דירות", main=True, total_power="20000.0")
    world.put(4, "חנות 3", place={"unit_id": shop}, total_power="29000.0")
    world.put(5, "דירה 7", place={"unit_id": flat}, total_power="20000.0")


# ---------------------------------------------------------------- the contract

def test_every_example_of_the_change_note_fits_its_model():
    models = {"meter-tree": W.MeterTree, "control": W.MeterControl, "lines": W.PowerLines, "history": W.MeterHistory, "alerts": W.MeterAlertList}
    found = re.findall(r"```json ([\w-]+)\n(.*?)```", DOC.read_text(encoding="utf-8"), re.S)
    assert {name for name, _ in found} == {*models, "meter-tree-body"}
    for name, text in found:
        if name in models:
            body = json.loads(text)
            assert models[name].model_validate(body).model_dump(exclude_unset=True) == body


# ---------------------------------------------------------------- the tree

def test_the_tree_is_empty_and_valid_without_meters(world):
    assert world.get(TREE) == {"revision": 0, "configured": False, "editable": True, "reason": "no_meters", "items": []}


def test_who_feeds_whom_is_saved_as_a_whole_and_audited(world):
    building(world)
    before = {m["meter_id"]: m for m in world.get(TREE)["items"]}
    assert not any(m["placed"] for m in before.values())
    out = world.tree({1: None, 2: 1, 3: 1, 4: 2, 5: 3})
    m = {i["meter_id"]: i for i in out["items"]}
    assert (out["configured"], m[world.meter[4]]["parent_id"], m[world.meter[1]]["parent_id"], m[world.meter[1]]["placed"]) == (True, world.meter[2], None, True)
    assert out == world.get(TREE) and out["revision"] == 1
    [a] = rows(world.w, "SELECT * FROM audit_log WHERE action = 'energy.meter_tree.update'")
    assert a["decision"] == "allowed" and json.loads(a["details_json"])["changed"] == 5
    world.tree({5: 2})
    assert world.of(4)["parent_id"] == world.meter[2] and world.of(5)["parent_id"] == world.meter[2], "a meter that is not named keeps what it has"


def test_a_tree_somebody_else_saved_is_not_written_over(world):
    building(world)
    world.tree({1: None, 2: 1})
    r = world.c.put(TREE, json={"revision": 0, "items": [{"meter_id": world.meter[2], "parent_id": None}]})
    assert (r.status_code, r.json()["code"], r.json()["details"]["current_revision"]) == (409, "revision_conflict", 1)
    assert world.of(2)["parent_id"] == world.meter[1]


@pytest.mark.parametrize("feeds, code", [({2: 2}, "tree_self"), ({1: 2, 2: 1}, "tree_cycle"), ({1: 5, 2: 1, 4: 2, 5: 4}, "tree_cycle")])
def test_a_meter_never_feeds_itself(world, feeds, code):
    building(world)
    err = world.tree(feeds, expect=422)
    assert err["code"] == code and set(err["details"]["meter_ids"]) == {world.meter[n] for n in feeds}
    assert world.get(TREE)["revision"] == 0, "nothing of a refused tree is saved"


def test_a_circle_that_only_the_stored_part_closes_is_refused_too(world):
    building(world)
    world.tree({2: 1, 4: 2})
    assert world.tree({1: 4}, expect=422)["code"] == "tree_cycle"


def test_a_meter_that_is_not_there_is_refused(world):
    building(world)
    for item in ({"meter_id": "nope", "parent_id": None}, {"meter_id": world.meter[2], "parent_id": "nope"}):
        r = world.c.put(TREE, json={"revision": 0, "items": [item]})
        assert (r.status_code, r.json()["code"], r.json()["details"]["meter_ids"]) == (422, "tree_meter_missing", ["nope"])
    twice = [{"meter_id": world.meter[2], "parent_id": None}, {"meter_id": world.meter[2], "parent_id": world.meter[1]}]
    assert world.c.put(TREE, json={"revision": 0, "items": twice}).status_code == 422


def test_the_meters_under_a_removed_one_go_to_the_meter_above_it(world):
    building(world)
    world.tree({1: None, 2: 1, 3: 1, 4: 2, 5: 3})
    m = world.get(f"{ENERGY}/meters/{world.meter[2]}")
    assert world.c.delete(f"{ENERGY}/meters/{world.meter[2]}", params={"revision": m["revision"]}).status_code == 200
    items = {i["meter_id"]: i for i in world.get(TREE)["items"]}
    assert world.meter[2] not in items and items[world.meter[4]]["parent_id"] == world.meter[1]
    assert world.of(1)["feeds"] == 2


def test_the_proposal_is_never_saved_and_never_counted(world):
    building(world)
    s = {i["meter_id"]: (i["suggested_parent_id"], i["suggestion"]) for i in world.get(TREE)["items"]}
    assert [s[world.meter[n]] for n in (1, 2, 3, 4, 5)] == [(None, None), (world.meter[1], "main_name"), (world.meter[1], "main_name"), (world.meter[2], "unit_kind"), (world.meter[3], "unit_kind")]
    c = world.control()
    assert c["tree"] == {"configured": False, "revision": 0, "not_placed": 5} and all(m["parent_id"] is None for m in c["meters"])


def test_only_a_manager_saves_the_tree_and_only_a_viewer_reads_it(world):
    building(world)
    bind(world.c, world.settings, "vera", "operator", "installation", "*")
    body = {"revision": 0, "items": [{"meter_id": world.meter[2], "parent_id": None}]}
    assert world.get(TREE, "vera")["editable"] is False and world.get(TREE)["editable"] is True
    assert world.c.put(TREE, json=body, headers=as_user("vera")).status_code == 403
    for path in (TREE, CONTROL, f"{CONTROL}/lines", f"{CONTROL}/alerts", f"{CONTROL}/history?meter_ids=x"):
        assert world.c.get(path, headers=as_user("stranger")).status_code == 403, path


# ---------------------------------------------------------------- the page

def test_an_installation_without_meters_gets_a_valid_empty_answer(world):
    c = world.control()
    assert (c["reason"], c["meters"], c["alerts"], c["summary"]["source"], c["summary"]["power_kw"]) == ("no_meters", [], [], None, None)
    assert world.get(f"{CONTROL}/lines")["reason"] == "no_meters" and world.get(f"{CONTROL}/alerts")["items"] == []


def test_a_counter_alone_is_shown_without_a_power(world):
    device(world.w, "d9", "Plain", {"plain_energy": ("Energy", "5", KWH)})
    connect(world.w, [pick("sensor.plain_energy", "ב")])
    c = world.control()
    assert (c["reason"], c["summary"]["source"], c["summary"]["power_kw"], c["summary"]["power_reason"]) == ("no_measurements", None, None, "no_power")
    assert len(c["meters"]) == 1 and c["meters"][0]["gap"] is None


def test_a_disconnected_infrastructure_is_said_and_is_no_error(world):
    building(world)
    ha_sync.STATE.connected = False
    c = world.control()
    assert (c["connected"], c["reason"], len(c["meters"])) == (False, "disconnected", 5)


def test_the_building_is_read_from_the_main_meter(world):
    building(world)
    world.tree({1: None, 2: 1, 3: 1, 4: 2, 5: 3})
    s = world.control()["summary"]
    assert (s["source"], s["meter_ids"], s["power_kw"], s["power_reason"], s["power_read_at"], s["missing"]) == ("main", [world.meter[1]], 60.0, None, iso(world.at), 0)
    assert s["meters"] == {"total": 5, "reporting": 0, "not_reporting": 5, "paused": 0}
    world.step()
    assert world.control()["summary"]["meters"] == {"total": 5, "reporting": 5, "not_reporting": 0, "paused": 0}


def test_several_main_meters_without_a_tree_are_not_added_and_the_units_are_shown(world):
    building(world)
    s = world.control()["summary"]  # METER-TOTALS-2790: the units and why, where 2.78 showed nothing
    assert (s["source"], set(s["meter_ids"]), s["power_kw"], s["power_reason"], s["totals"]["reason"]) == ("meters", {world.meter[4], world.meter[5]}, 49.0, None, "several_mains")


def test_when_no_meter_is_read_there_is_no_total_and_never_a_zero(world):
    building(world)
    world.tree({1: None, 2: 1, 3: 1, 4: 2, 5: 3})
    world.put(1, read=False)
    world.at += dt.timedelta(minutes=30)
    s = world.control()["summary"]
    assert (s["source"], s["power_kw"], s["power_reason"], s["missing"]) == ("main", None, "not_reporting", 3)


def test_a_fresh_zero_is_a_zero(world):
    world.put(1, "ראשי", main=True, total_power="0.0")
    assert world.control()["summary"]["power_kw"] == 0.0


def test_the_part_of_each_meter_comes_from_the_tree(world):
    building(world)
    assert [world.of(n)["role"] for n in (1, 4)] == ["main", "unit"]
    world.tree({1: None, 2: 1, 3: 1, 4: 2, 5: 3})
    assert [(world.of(n)["role"], world.of(n)["feeds"]) for n in (1, 2, 3, 4, 5)] == [("main", 2), ("board", 1), ("board", 1), ("unit", 0), ("unit", 0)]


def test_the_load_of_a_meter_against_the_meters_it_feeds(world):
    building(world)
    world.tree({1: None, 2: 1, 3: 1, 4: 2, 5: 3})
    assert world.of(1)["gap"] == {"own_kw": 60.0, "sum_kw": 50.0, "gap_kw": 10.0, "gap_pct": 16.7, "missing": 0, "count": 2}
    assert world.of(4)["gap"] is None
    world.put(5, total_power="unavailable")
    world.put(3, total_power="unavailable")
    assert world.of(1)["gap"] == {"own_kw": 60.0, "sum_kw": 30.0, "gap_kw": 30.0, "gap_pct": 50.0, "missing": 1, "count": 2}
    world.put(5, total_power="20000.0")  # METERS-DIAGRAM-ALL-2830 (the owner, 24.12): a silent board stands for the meters under it
    assert world.of(1)["gap"] == {"own_kw": 60.0, "sum_kw": 50.0, "gap_kw": 10.0, "gap_pct": 16.7, "missing": 0, "count": 2}
    for n in (2, 4, 5):
        world.put(n, total_power="unavailable")
    assert world.of(1)["gap"] is None, "no meter under it has a value: there is nothing to compare"


def test_the_address_and_the_model_of_a_meter(world):
    world.put(14, "דירה")
    m = world.of(14)
    assert (m["address"], m["model"]) == (14, "BFM")
    assert "SERIAL-SECRET-1" not in json.dumps(world.control(), ensure_ascii=False) and "ACME-SECRET-MAKER" not in json.dumps(world.control(), ensure_ascii=False)


def test_the_name_of_a_customer_and_the_limit_of_it(world):
    building(world)
    world.customer(4, "חנות 3", "מאפייה לדוגמה")
    m = world.of(4)
    assert (m["customer"], m["accounts"]) == ({"id": world.customer_id("מאפייה לדוגמה"), "name": "מאפייה לדוגמה"}, [{"id": "a-חנות 3", "name": "חנות 3"}])
    bind(world.c, world.settings, "lior", "operator", "installation", "*")  # energy.view alone
    assert "מאפייה לדוגמה" in json.dumps(world.control("lior"), ensure_ascii=False)
    assert world.c.patch(f"{ENERGY}/settings", json={"energy.viewer_names": "number"}).status_code == 200  # OPERATOR-CUSTOMER-NAMES-2820
    assert "מאפייה לדוגמה" not in json.dumps(world.control("lior"), ensure_ascii=False) and world.control("lior")["customers_visible"] is False
    world.customer(4, "עוד חשבון", "לקוח שני")
    assert world.of(4)["customer"] is None and len(world.of(4)["accounts"]) == 2, "two customers on one meter: none of them is its customer"


def test_today_against_yesterday_until_this_hour(world):
    mid = world.put(1, "ראשי", main=True, energy="1000.0")
    world.at -= dt.timedelta(days=1, hours=2)
    world.look()
    for i in range(1, 27):  # 10 kWh in every hour, from two hours before yesterday's time of day
        world.at += dt.timedelta(hours=1)
        world.put(1, energy=f"{1000 + 10 * i}.0")
        world.look()
    m, s = world.of(1), world.control()["summary"]
    listed = next(x for x in world.get(f"{ENERGY}/meters")["items"] if x["id"] == mid)
    assert s["today_kwh"] == pytest.approx(listed["today_kwh"], abs=0.01)
    assert m["yesterday_kwh"] == s["yesterday_kwh"] == pytest.approx(20, abs=0.5), "yesterday from two hours before this time of day, until this time of day"


def test_a_site_with_two_buildings_narrows_the_page(world):
    building(world)
    b2 = world.c.post(f"{API}/sites/{world.ids['site']}/buildings", json={"name": "מבנה ב"}).json()["id"]
    f = world.c.post(f"{API}/buildings/{b2}/floors", json={"name": "קרקע", "level": 0}).json()["id"]
    world.put(6, "חדר מדרגות", place={"floor_id": f})
    assert "building_filter" not in world.control(building=b2), "one building, or the switch is off: nothing changes"
    with world.db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('home.multi_building.enabled', 'on') ON CONFLICT(key) DO UPDATE SET value = 'on'")
    c = world.control(building=b2)
    assert c["building_filter"]["building"] == b2
    ids = {m["meter_id"] for m in c["meters"]}
    assert world.meter[6] in ids and world.meter[4] not in ids and len(world.control()["meters"]) == 6
    lines = {i["meter_id"] for i in world.get(f"{CONTROL}/lines", building=b2)["items"]}
    assert lines <= ids
    assert world.c.get(CONTROL, params={"building": "nope"}).status_code == 404


# ---------------------------------------------------------------- the pages

@pytest.mark.parametrize("path", ["/energy/control", "/energy/control/lines", "/energy/control/history", "/energy/control/alerts", "/energy/meter-tree", "/energy/measurements",
                                  "/energy/meters", "/energy/settings", "/energy/connect/places"])
def test_the_routes_serve_the_control_page(path):
    rule = page_routes.rule_for(f"{API}{path}", method="GET")
    assert "#/infra/electricity/control" in rule.pages


def test_the_bills_of_a_meter_do_not_know_the_tree(world):
    """The same question before the tree and after it, byte for byte."""
    building(world)
    world.step(3)
    q = {"meter_ids": ",".join(world.meter.values()), "from": iso(world.at - dt.timedelta(minutes=15)), "to": iso(world.at)}
    before = (world.get(f"{ENERGY}/consumption", **q), rows(world.w, "SELECT * FROM energy_meters ORDER BY id"))
    world.tree({1: None, 2: 1, 3: 1, 4: 2, 5: 3})
    assert (world.get(f"{ENERGY}/consumption", **q), rows(world.w, "SELECT * FROM energy_meters ORDER BY id")) == before
