"""METER-CONTROL-SERVER-2780: the alerts of the meters (docs/changes/METER-CONTROL-SERVER-2780.md) - when each kind begins and ends, what never
begins one, the limits, and the messages that are off until somebody turns them on."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import as_user, bind
from meter_control_world import API, CONTROL, ENERGY, KINDS, World, iso, rows
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise.services import ha_sync, meter_watch


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    return World(w, monkeypatch)


GOOD = {"total_power_factor": "96.0"}
BAD = {"voltage": ({"l3_voltage": "204.6"}, "3", 204.6, 207.0), "pf": ({"total_power_factor": "-85.0"}, None, 0.85, 0.92),
       "spread": ({"l1_current": "10.0", "l2_current": "10.0", "l3_current": "40.0"}, "3", 100.0, 40.0), "never": ({"energy": "0.0", "total_power": "0.0"}, None, 0.0, None)}


def one(world: World, kind: str, **kw):
    hits = [a for a in world.alerts(**kw) if a["kind"] == kind]
    assert len(hits) == 1, world.alerts(**kw)
    return hits[0]


# ---------------------------------------------------------------- beginning and end

@pytest.mark.parametrize("kind", BAD)
def test_an_alert_begins_after_it_has_lasted_and_says_since_when(world, kind):
    show, slot, value, limit = BAD[kind]
    mid = world.put(1, "א", **GOOD)
    world.look()
    world.put(1, **show)
    world.step()
    since = world.at
    world.step()
    assert world.alerts() == [], "five minutes are not enough"
    world.step()
    a = one(world, kind)
    assert (a["meter_id"], a["meter_name"], a["slot"], a["value"], a["limit"], a["started_at"], a["ended_at"]) == (mid, "א", slot, value, limit, iso(since), None)
    assert world.of(1)["alerts"] == [kind] and world.control()["summary"]["alerts"][kind] == 1


def test_a_short_jump_begins_nothing(world):
    world.put(1, "א", **GOOD)
    for _ in range(4):
        world.put(1, l3_voltage="204.6")
        world.step()
        world.put(1, l3_voltage="230.0")
        world.step()
    assert world.alerts(state="all") == []


def test_an_alert_ends_when_the_values_are_good_again_and_only_then(world):
    world.put(1, "א", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    assert one(world, "voltage")
    world.put(1, l3_voltage="230.0")
    world.step()
    world.put(1, l3_voltage="204.6")
    world.step()
    world.put(1, l3_voltage="230.0")
    world.step()
    good = world.at
    world.step()
    assert one(world, "voltage")["ended_at"] is None, "it was bad again in between"
    world.step()
    a = one(world, "voltage", state="ended")
    assert a["end_reason"] == "back_to_normal" and a["ended_at"] == iso(good) and world.alerts() == []


def test_a_late_reading_decides_nothing(world):
    world.put(1, "א", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    world.put(1, l3_voltage="230.0", read=False)
    world.at += dt.timedelta(minutes=20)
    world.step(4)
    assert one(world, "voltage")["ended_at"] is None
    world.put(2, "ב", **GOOD, l3_voltage="unavailable")
    world.step(3)
    assert world.meter[2] not in [a["meter_id"] for a in world.alerts()], "a voltage nobody read is not a low voltage"


def test_a_meter_that_stops_reporting_ends_its_other_alerts(world):
    world.put(1, "א", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    last = world.at
    world.put(1, read=False)
    world.step(13)
    s = one(world, "silent")
    assert (s["started_at"], s["value"], s["limit"]) == (iso(last), None, None)
    assert one(world, "voltage", state="ended")["end_reason"] == "silent"
    world.put(1, read=True)
    world.step()
    assert one(world, "silent", state="ended")["end_reason"] == "back_to_normal"


def test_a_disconnected_infrastructure_makes_no_meter_silent(world):
    world.put(1, "א", **GOOD)
    world.look()
    ha_sync.STATE.connected = False
    world.put(1, read=False)
    world.step(30)
    assert world.alerts(state="all") == []


def test_a_paused_and_a_removed_meter_have_no_alerts(world):
    for n in (1, 2):
        world.put(n, f"M{n}", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    m = world.get(f"{ENERGY}/meters/{world.meter[1]}")
    assert world.c.patch(f"{ENERGY}/meters/{world.meter[1]}", json={"revision": m["revision"], "status": "paused"}).status_code == 200
    m = world.get(f"{ENERGY}/meters/{world.meter[2]}")
    assert world.c.delete(f"{ENERGY}/meters/{world.meter[2]}", params={"revision": m["revision"]}).status_code == 200
    world.step()
    assert world.alerts() == []
    ended = {r["meter_id"]: r["end_reason"] for r in rows(world.w, "SELECT * FROM energy_meter_alerts")}
    assert ended == {world.meter[1]: "paused", world.meter[2]: "removed"}
    assert [a["meter_id"] for a in world.alerts(state="all")] == [world.meter[1]], "a removed meter is in no answer"


# ---------------------------------------------------------------- the difference

def test_the_difference_between_a_meter_and_the_meters_it_feeds(world):
    world.put(1, "ראשי", main=True, total_power="60000.0", **GOOD)
    world.put(2, "א", total_power="30000.0", **GOOD)
    world.put(3, "ב", total_power="20000.0", **GOOD)
    world.look()
    world.step(3)
    assert world.alerts() == [], "without a tree there is nothing to compare"
    world.tree({1: None, 2: 1, 3: 1})
    world.step(3)
    a = one(world, "gap")
    assert (a["meter_id"], a["value"], a["limit"], a["missing"]) == (world.meter[1], 16.7, 5.0, 0)
    world.put(2, total_power="39000.0")
    world.step(3)
    assert one(world, "gap", state="ended")["end_reason"] == "back_to_normal"


def test_the_difference_says_how_many_meters_had_no_value(world):
    world.put(1, "ראשי", main=True, total_power="60000.0", **GOOD)
    world.put(2, "א", total_power="40000.0", **GOOD)
    world.put(3, "ב", total_power="unavailable", **GOOD)
    world.tree({1: None, 2: 1, 3: 1})
    world.look()
    world.step(2)
    assert one(world, "gap")["missing"] == 1


def test_a_small_load_is_not_judged(world):
    world.put(1, "ראשי", main=True, total_power="900.0", total_apparent_power="950.0", total_power_factor="50.0", l1_current="0.5", l2_current="4.0", l3_current="0.1")
    world.put(2, "א", total_power="100.0", total_apparent_power="100.0", total_power_factor="50.0", l1_current="0.1", l2_current="0.4", l3_current="0.1")
    world.tree({1: None, 2: 1})
    world.look()
    world.step(3)
    assert world.alerts() == []


# ---------------------------------------------------------------- the limits

def test_the_limits_are_settings_and_the_page_shows_them(world):
    world.put(1, "א", **GOOD, l3_voltage="218.0")
    world.look()
    world.step(3)
    assert world.alerts() == []
    world.patch(alert_voltage_pct=5, alert_start_minutes=0)
    limits = world.control()["limits"]
    assert (limits["voltage_low"], limits["voltage_high"], limits["start_after_minutes"], limits["pf_min"], limits["silent_after_minutes"]) == (218.5, 241.5, 0, 0.92, 60)
    world.step()
    assert one(world, "voltage")["limit"] == 218.5


@pytest.mark.parametrize("key, value", [("alert_voltage_pct", 0), ("alert_voltage_pct", 31), ("alert_pf_min_pct", 101), ("alert_start_minutes", -1), ("measure_detail_days", 0),
                                        ("measure_detail_days", 400), ("measure_summary_months", 121), ("alert_gap_pct", "5")])
def test_a_limit_outside_its_range_is_refused(world, key, value):
    assert world.c.patch(f"{ENERGY}/settings", json={f"energy.{key}": value}).status_code == 422


def test_the_limits_need_a_manager_and_the_time_of_the_history_an_administrator(world):
    bind(world.c, world.settings, "oper", "operator", "installation", "*")
    bind(world.c, world.settings, "mona", "site_admin", "installation", "*")
    limit, keep = {"energy.alert_voltage_pct": 7}, {"energy.measure_detail_days": 30}
    assert world.c.patch(f"{ENERGY}/settings", json=limit, headers=as_user("oper")).status_code == 403
    assert world.c.patch(f"{ENERGY}/settings", json=limit, headers=as_user("mona")).status_code == 200
    assert world.c.patch(f"{ENERGY}/settings", json=keep, headers=as_user("mona")).status_code == 403
    assert world.c.patch(f"{ENERGY}/settings", json=keep).status_code == 200


# ---------------------------------------------------------------- the list

def test_the_list_goes_page_by_page_the_newest_first(world):
    for n in range(1, 6):
        world.put(n, f"M{n}", **GOOD)
    world.look()
    for n in range(1, 6):
        world.put(n, l3_voltage="200.0")
        world.step()
    world.step(3)
    seen, before = [], None
    while True:
        page = world.get(f"{CONTROL}/alerts", limit=2, **({"before": before} if before else {}))
        assert page["counts"]["voltage"] == 5
        seen += [a["meter_id"] for a in page["items"]]
        before = page["next_before"]
        if before is None:
            break
    assert seen == [world.meter[n] for n in (5, 4, 3, 2, 1)]
    assert [a["meter_id"] for a in world.alerts(meter_id=world.meter[3])] == [world.meter[3]] and world.alerts(kind="pf") == []


def test_ended_alerts_are_kept_for_their_time_and_standing_ones_for_ever(world):
    world.put(1, "א", **GOOD, l3_voltage="204.6")
    world.put(2, "ב", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    world.put(1, l3_voltage="230.0")
    world.step(3)
    world.patch(alert_keep_months=1)
    world.at += dt.timedelta(days=40)
    meter_watch.retention(world.db, world.settings, world.at.timestamp())
    assert [r["meter_id"] for r in rows(world.w, "SELECT * FROM energy_meter_alerts")] == [world.meter[2]]


# ---------------------------------------------------------------- the messages

def policy(world: World, kind: str) -> dict:
    return next(p for p in world.get(f"{API}/notify/policies")["policies"] if p["source"] == f"meters.{kind}")


def turn_on(world: World, kind: str) -> None:
    r = world.c.put(f"{API}/notify/policies/meters.{kind}", json={"enabled": True, "revision": policy(world, kind)["revision"]})
    assert r.status_code == 200, r.text


def test_no_message_is_sent_until_somebody_turns_the_kind_on(world):
    assert [policy(world, k)["enabled"] for k in KINDS] == [False] * 6
    world.put(1, "א", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    assert one(world, "voltage") and rows(world.w, "SELECT 1 FROM notifications WHERE source LIKE 'meters.%'") == []


def test_a_kind_that_is_on_sends_one_message_and_ends_it(world):
    turn_on(world, "voltage")
    world.put(1, "חנות", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(6)
    [n] = rows(world.w, "SELECT * FROM notifications WHERE source = 'meters.voltage'")
    assert n["subject_kind"] == "meter" and n["subject_id"] == world.meter[1] and n["state"] == "open" and "204.6" in n["params_json"]
    assert n["link"].startswith("#/infra/electricity/control")
    world.put(1, l3_voltage="230.0")
    world.step(3)
    assert rows(world.w, "SELECT state FROM notifications WHERE source = 'meters.voltage'")[0]["state"] == "resolved"


def test_many_meters_that_begin_together_are_one_message(world):
    turn_on(world, "voltage")
    for n in range(1, 6):
        world.put(n, f"M{n}", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    assert len(world.alerts()) == 5
    [n] = rows(world.w, "SELECT * FROM notifications WHERE source = 'meters.voltage'")
    assert "M1, M2, M3" in n["params_json"] and "M4" not in n["params_json"] and n["link"].endswith("?view=alerts")
    for one_of in range(1, 5):
        world.put(one_of, l3_voltage="230.0")
    world.step(3)
    assert len(world.alerts()) == 1 and rows(world.w, "SELECT state FROM notifications WHERE source = 'meters.voltage'")[0]["state"] == "open"
    world.put(5, l3_voltage="230.0")
    world.step(3)
    assert world.alerts() == [] and rows(world.w, "SELECT state FROM notifications WHERE source = 'meters.voltage'")[0]["state"] == "resolved"


def test_a_kind_turned_on_later_does_not_send_what_already_stands(world):
    world.put(1, "א", **GOOD, l3_voltage="204.6")
    world.look()
    world.step(2)
    turn_on(world, "voltage")
    world.step(3)
    assert rows(world.w, "SELECT 1 FROM notifications WHERE source = 'meters.voltage'") == []


def test_a_message_reaches_only_who_may_see_the_meters(world):
    from smplwise.services import notify_visibility as nv

    bind(world.c, world.settings, "oper", "operator", "installation", "*")
    bind(world.c, world.settings, "vera", "viewer", "installation", "*")
    note = {"subject_kind": "meter", "subject_id": world.put(1, "א"), "source": "meters.voltage", "origin": {}}
    with world.db.connection(mode="read") as conn:
        ids = {r["username"]: r["id"] for r in conn.execute("SELECT id, username FROM users")}
        seen = {u: nv.Reach(conn, nv.principal_of(conn, ids[u])).can_see(note) for u in ("oper", "vera")}
    assert seen == {"oper": True, "vera": False}
