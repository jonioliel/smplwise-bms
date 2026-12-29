"""SCHEDULE-AREA-TARGET-2850: saving a schedule on a place, and everything that is done with it afterwards. The component keeps the times and one
action with the target's id in every slot; the place, the kinds and who saved them are Arx's. World: tests/schedules_fixture.py."""
from __future__ import annotations

from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import act, as_user, cond, draft_of, grant, place, post_json, put_draft, rid, seed_tree, slot

from smplwise.services import device_bulk, ha_bridge, schedule_model, schedule_ops, schedule_target_send, schedules

API = "/api/v1"
RUN = "smplwise_bridge.run_target"


@pytest.fixture()
def world(sched_app):
    """The bridge is one that knows schedules on a place."""
    _app, _s, c, fake, tr = sched_app
    bridge(c, fake, tr, "0.11.0")
    sent()  # another test's
    yield sched_app
    sent()


def sent() -> None:
    """Wait for the group actions on their way: they hold their devices."""
    schedule_target_send.wait()
    for t in list(device_bulk.RUNNER._threads.values()):
        t.join(30)


def bridge(c, fake, tr, version: str) -> None:
    assert c.post(f"{API}/ha/bridge/ping", json=ha_bridge.sign(tr.secret, {"version": version})).status_code == 200
    fake.bridge_version = version


def aim(*places: tuple[str, str], kinds: tuple[str, ...] = ("climate",), slots: tuple[str, ...] = ("off",), excluded: tuple[str, ...] = ()) -> dict[str, Any]:
    return {"places": [{"kind": k, "id": i} for k, i in places], "kinds": list(kinds), "slots": list(slots), "excluded": list(excluded)}


BEDROOMS = ("floor", "sch_upper")


def on_place(name: str = "Bedrooms off", target: dict[str, Any] | None = None, times: tuple[str, ...] = ("22:00:00",), **kw: Any) -> dict[str, Any]:
    return {**draft_of(name, [slot(t, None) for t in times], **kw), "target": target or aim(BEDROOMS)}


def make(c, draft: dict[str, Any] | None = None, user: str | None = None, **extra: Any):
    return post_json(c, "/schedules", {"draft": draft or on_place(), "client_request_id": rid(), **extra}, as_user(user) if user else None)


def made(c, draft: dict[str, Any] | None = None, user: str | None = None, **extra: Any) -> dict[str, Any]:
    r = make(c, draft, user, **extra)
    assert r.status_code == 201, r.text
    return r.json()["schedule"]


def one(c, sid: str, user: str | None = None) -> dict[str, Any]:
    r = c.get(f"{API}/schedules/{sid}", headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r.json()


def info(c, sid: str, user: str | None = None) -> dict[str, Any]:
    r = c.get(f"{API}/schedules/{sid}/target", headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r.json()


def stored(fake, sid: str) -> list[list[dict[str, Any]]]:
    return [s["actions"] for s in fake.items[sid]["timeslots"]]


def target_of(fake, sid: str) -> str:
    ids = {a["service_data"]["target_id"] for acts in stored(fake, sid) for a in acts}
    assert len(ids) == 1
    return ids.pop()


def rows(app, table: str = "schedule_targets") -> int:
    with app.state.db.connection(mode="read") as conn:
        return conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]


def floor_manager(c, user: str, *devices: str) -> str:
    floor = seed_tree(c)["floor2"]
    place(c, floor, *devices)
    grant(c, user, f"Floor schedules {user}", ["schedule.view", "devices.read", "devices.control"], ["schedule.manage"], "floor", floor)
    return floor


# ---------------------------------------------------------------- saving

def test_the_component_keeps_the_time_and_one_action_with_the_id(world):
    _app, _s, c, fake, _tr = world
    s = made(c, on_place(times=("20:00:00", "23:00:00"), target=aim(BEDROOMS, ("area", "sch_living"), kinds=("climate", "lighting"), slots=("on", "off"))))
    acts = stored(fake, s["id"])
    assert [len(a) for a in acts] == [1, 1] and all(a[0]["service"] == RUN and not a[0].get("entity_id") for a in acts)
    assert set(acts[0][0]["service_data"]) == {"target_id"} and acts[0] == acts[1]
    assert "bedroom" not in str(fake.items[s["id"]]["timeslots"])  # no device is written down there
    assert info(c, s["id"])["state"] == "ready"


def test_the_list_shows_the_place_and_no_devices(world):
    _app, _s, c, _fake, _tr = world
    sid = made(c, on_place(target=aim(BEDROOMS, excluded=("reg-climate.study",))))["id"]
    s = next(x for x in c.get(f"{API}/schedules").json()["items"] if x["id"] == sid)
    t = s["target"]
    assert [(p["kind"], p["id"], p["name"], p["state"]) for p in t["places"]] == [("floor", "sch_upper", "First floor", "ready")]
    assert t["places"][0]["area_ids"] == ["sch_bedrooms"] and [k["value"] for k in t["kinds"]] == ["climate"]
    assert (t["slots"], t["excluded"], t["member_count"]) == (["off"], ["reg-climate.study"], 2)
    assert s["slots"][0]["supported"] is True and s["slots"][0]["actions"] == [] and s["entities"] == []
    assert s["can"]["edit"] and s["can"]["run"] and s["warnings"] == [] and s["read_only"] is None
    others = [x for x in c.get(f"{API}/schedules").json()["items"] if x["id"] != sid]
    assert others and all(x["target"] is None for x in others)


@pytest.mark.parametrize(("query", "found"), [({"floor": "sch_upper"}, True), ({"area": "sch_bedrooms"}, True), ({"entity": "climate.bedroom_1"}, True), ({"q": "First floor"}, True),
                                              ({"floor": "sch_ground"}, False), ({"area": "sch_living"}, False), ({"entity": "light.office"}, False)])
def test_it_is_found_by_its_place_and_by_a_device_in_it(world, query, found):
    _app, _s, c, _fake, _tr = world
    sid = made(c)["id"]
    assert (sid in [x["id"] for x in c.get(f"{API}/schedules", params=query).json()["items"]]) is found


def test_an_old_bridge_refuses_before_anything_is_written(world):
    app, _s, c, fake, tr = world
    assert c.get(f"{API}/schedules/status").json()["capabilities"]["area_target"] is True
    bridge(c, fake, tr, "0.10.13")
    assert c.get(f"{API}/schedules/status").json()["capabilities"]["area_target"] is False
    n, calls = len(fake.items), len(fake.bridge_calls)
    r = make(c)
    assert r.status_code == 503 and r.json()["code"] == "bridge_too_old_for_action", r.text
    assert len(fake.items) == n and len(fake.bridge_calls) == calls and rows(app) == 0
    assert made(c, draft_of("Ordinary"))["target"] is None


@pytest.mark.parametrize("draft", [
    on_place(target=aim(BEDROOMS, slots=("off", "off"))),
    on_place(target=aim(BEDROOMS, slots=("on",))),
    on_place(target=aim(("floor", "nowhere"))),
    on_place(target=aim(("sub_area", "nowhere"))),
    on_place(target=aim(BEDROOMS, kinds=("locks",))),
    {**on_place(), "slots": [slot("22:00:00", None, act("light.turn_off", "light.office"))]},
    {**on_place(), "target": None},
    {**on_place(), "slots": [slot("22:00:00", None, {"service": RUN, "entity_id": None, "data": {"target_id": "0" * 24}})], "target": None},
])
def test_what_is_not_a_place_schedule_is_refused(world, draft):
    app, _s, c, fake, _tr = world
    n = len(fake.items)
    assert make(c, draft).status_code == 422
    assert len(fake.items) == n and rows(app) == 0


def test_someone_who_may_not_schedule_the_place_is_refused(world):
    app, _s, c, _fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1")
    r = make(c, on_place(target=aim(("area", "sch_living"))), "dana")
    assert r.status_code == 403, r.text
    assert rows(app) == 0
    s = made(c, None, "dana")
    assert s["target"]["member_count"] == 1
    assert [m["entity_id"] for m in info(c, s["id"], "dana")["members"]] == ["climate.bedroom_1"]


def test_the_check_before_saving_answers_for_a_place_too(world):
    _app, _s, c, _fake, _tr = world
    body = post_json(c, "/schedules/preview", {"draft": on_place()}).json()
    assert body["valid"] is True and body["errors"] == [] and body["upcoming"][0]["summary"] == "First floor"
    bad = post_json(c, "/schedules/preview", {"draft": on_place(target=aim(("floor", "nowhere")))}).json()
    assert bad["valid"] is False and bad["errors"][0]["path"] == "target.places"


# ---------------------------------------------------------------- changing

def edit(c, sid: str, user: str | None = None, **changes: Any):
    now = one(c, sid, user)
    t = now["target"]
    target = aim(*[(p["kind"], p["id"]) for p in t["places"]], kinds=tuple(k["value"] for k in t["kinds"]), slots=tuple(t["slots"]), excluded=tuple(t["excluded"]))
    draft = on_place(now["name"], target, tuple(s["start"]["raw"] for s in now["slots"]))
    return put_draft(c, sid, {**draft, **changes}, now["revision"], as_user(user) if user else None)


def test_a_new_name_or_hour_keeps_whoever_chose_the_place(world):
    app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1")
    sid = made(c, None, "dana")["id"]
    tid = target_of(fake, sid)
    r = edit(c, sid, name="Renamed", slots=[slot("23:30:00", None)], weekdays=["sun"])
    assert r.status_code == 200, r.text
    assert target_of(fake, sid) == tid and fake.items[sid]["timeslots"][0]["start"] == "23:30:00"
    assert info(c, sid)["saved_by"] == "dana" and rows(app) == 1
    r = edit(c, sid, target=aim(BEDROOMS, excluded=("reg-climate.study",)))
    assert r.status_code == 200, r.text
    assert target_of(fake, sid) != tid and info(c, sid)["saved_by"] == "joni"


def test_another_slot_is_another_target(world):
    _app, _s, c, fake, _tr = world
    sid = made(c, on_place(target=aim(("area", "sch_living"), kinds=("lighting",))))["id"]
    tid = target_of(fake, sid)
    r = edit(c, sid, slots=[slot("06:00:00", None), slot("22:00:00", None)], target=aim(("area", "sch_living"), kinds=("lighting",), slots=("on", "off")))
    assert r.status_code == 200, r.text
    assert target_of(fake, sid) != tid and r.json()["schedule"]["target"]["slots"] == ["on", "off"]


def test_a_device_the_editor_cannot_see_stays_out(world):
    _app, _s, c, _fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2")
    sid = made(c, on_place(target=aim(BEDROOMS, excluded=("reg-climate.study",))), "dana")["id"]
    assert one(c, sid, "dana")["target"]["excluded"] == []  # not shown, so the editor cannot send it back
    before = info(c, sid)
    assert edit(c, sid, "dana", name="Renamed").status_code == 200
    assert info(c, sid)["saved_at"] == before["saved_at"]
    assert edit(c, sid, "dana", target=aim(BEDROOMS, excluded=("reg-climate.bedroom_2",))).status_code == 200
    assert {x["registry_id"] for x in info(c, sid)["excluded"]} == {"reg-climate.study", "reg-climate.bedroom_2"}


def test_from_a_place_to_devices_and_back(world):
    _app, _s, c, fake, _tr = world
    sid = made(c)["id"]
    r = put_draft(c, sid, draft_of("Bedrooms off", [slot("22:00:00", None, act("climate.turn_off", "climate.study"))]), one(c, sid)["revision"])
    assert r.status_code == 200, r.text
    assert r.json()["schedule"]["target"] is None and stored(fake, sid)[0][0]["entity_id"] == "climate.study"
    r = put_draft(c, sid, on_place(), one(c, sid)["revision"])
    assert r.status_code == 200, r.text
    assert r.json()["schedule"]["target"]["member_count"] == 3


# ---------------------------------------------------------------- copy, split, trash

def test_a_copy_has_its_own_target_and_belongs_to_whoever_copied(world):
    _app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1")
    sid = made(c, None, "dana")["id"]
    r = post_json(c, f"/schedules/{sid}/copy", {"name": "Copy", "client_request_id": rid()})
    assert r.status_code == 201, r.text
    new = r.json()["schedule"]["id"]
    assert target_of(fake, new) != target_of(fake, sid)
    assert info(c, new)["saved_by"] == "joni" and info(c, sid)["saved_by"] == "dana"


def test_a_split_keeps_whoever_chose_the_place(world):
    _app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1")
    sid = made(c, None, "dana")["id"]
    r = post_json(c, f"/schedules/{sid}/split", {"base_revision": one(c, sid)["revision"], "days": ["sat"], "confirm": True, "client_request_id": rid()})
    assert r.status_code == 200, r.text
    new = r.json()["created"]["id"]
    assert r.json()["created"]["target"]["member_count"] == 1
    assert target_of(fake, new) != target_of(fake, sid)
    assert info(c, new)["saved_by"] == "dana" and info(c, sid)["saved_by"] == "dana"


def test_deleted_and_brought_back(world):
    _app, _s, c, fake, _tr = world
    s = made(c, on_place(target=aim(BEDROOMS, excluded=("reg-climate.study",))))
    r = post_json(c, f"/schedules/{s['id']}/delete", {"base_revision": s["revision"], "confirm": True, "client_request_id": rid()})
    assert r.status_code == 200, r.text
    item = next(t for t in c.get(f"{API}/schedules/trash").json()["items"] if t["schedule_id"] == s["id"])
    assert item["target"]["places"][0]["name"] == "First floor" and item["target"]["member_count"] == 2 and item["can_restore"]
    r = post_json(c, f"/schedules/trash/{item['trash_id']}/restore", {"client_request_id": rid()})
    assert r.status_code == 201, r.text
    back = r.json()["schedule"]
    assert back["target"]["excluded"] == ["reg-climate.study"] and info(c, back["id"])["saved_by"] == "joni"
    assert target_of(fake, back["id"])


def test_on_and_off_alone_and_together(world):
    _app, _s, c, fake, _tr = world
    sid = made(c)["id"]
    assert post_json(c, f"/schedules/{sid}/disable", {"client_request_id": rid()}).json()["changed"] is True
    assert fake.items[sid]["enabled"] is False
    r = post_json(c, "/schedules/bulk", {"op": "enable", "ids": [sid], "confirm": True, "client_request_id": rid()})
    assert r.json()["results"][0]["ok"] is True, r.text
    assert fake.items[sid]["enabled"] is True


# ---------------------------------------------------------------- an answer that did not come

def test_a_lost_answer_is_found_and_a_second_press_makes_no_second_one(world):
    _app, _s, c, fake, _tr = world
    fake.timeout_next.add("add")
    first = make(c)
    assert first.status_code == 504, first.text
    fake.timeout_next.add("add")
    again = make(c)
    assert again.status_code == 202, again.text
    assert [i["name"] for i in fake.items.values()].count("Bedrooms off") == 0
    assert sum(1 for b in fake.bridge_calls if b["op"] == "add") == 1


def test_one_that_arrived_after_all_is_the_answer(world, monkeypatch):
    _app, _s, c, fake, tr = world
    real = tr.bridge

    def lost(payload):
        real(payload)
        monkeypatch.setattr(tr, "bridge", real)
        from smplwise.errors import ApiError
        raise ApiError(504, "scheduler_timeout", "x")

    monkeypatch.setattr(tr, "bridge", lost)
    s = made(c)
    assert [i["name"] for i in fake.items.values()].count("Bedrooms off") == 1
    assert s["target"]["member_count"] == 3 and info(c, s["id"])["saved_by"] == "joni"


def test_a_copy_made_outside_does_not_get_the_place(world):
    """The component's own card can copy a schedule with the id in it: the place belongs to the first one only."""
    _app, _s, c, fake, _tr = world
    sid = made(c)["id"]
    fake.call_service("scheduler", "copy", {"entity_id": fake.items[sid]["entity_id"], "name": "Outside"}, None)
    schedules.MIRROR.pull(None, "test")
    out = next(x for x in c.get(f"{API}/schedules").json()["items"] if x["name"] == "Outside")
    assert out["target"] is None and out["can"]["edit"] is False and out["slots"][0]["supported"] is False


def test_the_model_reads_an_id_only_from_the_one_form():
    slot_ = {"start": "22:00:00", "stop": None, "actions": [{"service": RUN, "entity_id": None, "service_data": {"target_id": "a"}}]}
    read = lambda *slots: schedule_model.target_id(schedule_model.normalize({"timeslots": list(slots)}))  # noqa: E731
    assert read(slot_) == "a" and read(slot_, slot_) == "a"
    assert read({**slot_, "actions": slot_["actions"] * 2}) is None
    assert read(slot_, {**slot_, "actions": [{"service": RUN, "entity_id": None, "service_data": {"target_id": "b"}}]}) is None
    assert read({**slot_, "actions": [{"service": RUN, "entity_id": "light.office", "service_data": {"target_id": "a"}}]}) is None


# ---------------------------------------------------------------- the other readers of a schedule's devices

def test_a_place_that_was_deleted_is_said_and_can_still_be_changed(world):
    app, _s, c, _fake, _tr = world
    sid = made(c)["id"]
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_floors WHERE floor_id = 'sch_upper'")
        conn.execute("UPDATE ha_areas SET floor_id = NULL WHERE floor_id = 'sch_upper'")
        conn.execute("UPDATE ha_entities SET ha_floor_id = NULL, ha_floor_name = NULL WHERE ha_floor_id = 'sch_upper'")
    s = one(c, sid)
    assert s["target"]["places"][0] | {"area_ids": []} == {"kind": "floor", "id": "sch_upper", "name": "First floor", "state": "gone", "floor_id": None, "floor_name": None, "area_ids": []}
    assert edit(c, sid, name="Renamed").status_code == 200
    review = c.get(f"{API}/schedules/review").json()["items"]
    assert "place_gone" in next(x for x in review if x["schedule"]["id"] == sid)["issues"]


def test_it_is_not_offered_to_a_committee_and_not_to_the_device_test(world):
    app, _s, c, _fake, _tr = world
    from smplwise.rbac import Principal
    from smplwise.services import committee_schedules as cs

    sid = made(c)["id"]
    me = Principal(user_id="dev-joni", username="joni", display_name="joni", source="dev")
    with app.state.db.connection() as conn:
        assert sid not in [x["schedule_id"] for x in cs.candidates(conn, me)]
        with pytest.raises(cs.Refused):
            cs.check_exposure(conn, me, schedule_id=sid, slot_index=0, field="start", lo=0, hi=60, step=5)
    r = post_json(c, f"/automations-ext/schedule/{sid}/device-test", {})
    assert r.status_code in (404, 409, 422), r.text


def test_no_door_is_looked_for_in_it(world):
    app, _s, c, _fake, _tr = world
    from smplwise.services import door_conversion, door_path

    sid = made(c)["id"]
    with app.state.db.connection() as conn:
        r = door_path.Resolver(conn)
        assert f"schedule:{sid}" not in [x["key"] for x in door_path._schedules(conn, r, False)]
        assert door_conversion.program_plan(conn, sid)["reason"] == "no_door"


# ---------------------------------------------------------------- run now, and what each reader is told

def test_run_now_is_sent_by_arx_and_shows_in_the_runs(world):
    app, _s, c, fake, _tr = world
    sid = made(c, on_place(target=aim(("area", "sch_living"))))["id"]
    calls = len(fake.bridge_calls)
    r = post_json(c, f"/schedules/{sid}/run", {"slot_index": 0, "client_request_id": rid()})
    assert r.status_code == 202, r.text
    assert len(fake.bridge_calls) == calls  # the component is not asked
    run = info(c, sid)["runs"][0]
    assert (run["result"], run["slot"], run["detail"]["manual"], run["detail"]["sent"]) == ("sent", 0, True, 1)
    with app.state.db.connection(mode="read") as conn:
        b = conn.execute("SELECT * FROM device_bulk_actions ORDER BY requested_at DESC LIMIT 1").fetchone()
        assert b["principal_username"] == "joni"


def test_run_now_waits_for_the_conditions_unless_asked_not_to(world):
    _app, _s, c, _fake, _tr = world
    off = cond("on")  # it is off
    sid = made(c, on_place(target=aim(("area", "sch_living")), conditions=[off]))["id"]
    assert post_json(c, f"/schedules/{sid}/run", {"slot_index": 0, "client_request_id": rid()}).status_code == 202
    assert info(c, sid)["runs"] == []
    schedule_ops._LAST_RUN.clear()  # the same one is not started twice within a few seconds
    assert post_json(c, f"/schedules/{sid}/run", {"slot_index": 0, "skip_conditions": True, "client_request_id": rid()}).status_code == 202
    assert info(c, sid)["runs"][0]["result"] in ("sent", "nothing")


def test_the_numbers_of_a_run_are_of_the_readers_devices(world):
    app, _s, c, _fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2")
    sid = made(c, None, "dana")["id"]
    assert post_json(c, f"/schedules/{sid}/run", {"slot_index": 0, "client_request_id": rid()}, as_user("dana")).status_code == 202
    with app.state.db.connection() as conn:
        conn.execute("UPDATE schedule_target_runs SET detail_json = ?", ('{"manual": false, "members": ["climate.bedroom_1", "climate.study"], "sent": ["climate.bedroom_1", "climate.study"],'
                                                                          ' "left_out": ["climate.study"], "lost": ["climate.study"], "gone": []}',))
    numbers = lambda user=None: {k: v for k, v in info(c, sid, user)["runs"][0]["detail"].items() if k in ("members", "sent", "left_out", "lost")}  # noqa: E731
    assert numbers() == {"members": 2, "sent": 2, "left_out": 1, "lost": 1}
    assert numbers("dana") == {"members": 1, "sent": 1, "left_out": 0, "lost": 0}
    assert "others" not in info(c, sid, "dana")


def test_it_is_of_the_building_its_place_is_in(world):
    app, _s, c, _fake, _tr = world
    from test_mb_next_2500 import _multi

    site = c.post(f"{API}/sites", json={"name": "Campus"}).json()
    ids = {}
    for name, floor in (("A", "sch_ground"), ("B", "sch_upper")):
        b = c.post(f"{API}/sites/{site['id']}/buildings", json={"name": name}).json()
        f = c.post(f"{API}/buildings/{b['id']}/floors", json={"name": name, "level": 0}).json()
        assert c.put(f"{API}/floors/{f['id']}/home-link", json={"ha_floor_ids": [floor]}).status_code == 200
        ids[name] = b["id"]
    full = made(c)["id"]
    with app.state.db.connection() as conn:  # a room with nothing to act for now
        conn.execute("UPDATE ha_entities SET removed_at = '2026-09-30T00:00:00Z' WHERE area_id = 'sch_gym' AND domain = 'climate'")
    empty = made(c, on_place("Gym off", aim(("area", "sch_gym"))))
    assert empty["target"]["member_count"] == 0
    _multi(c)
    served = {s["id"]: (s["buildings"], s["entities"]) for s in c.get(f"{API}/schedules", params={"limit": 500}).json()["items"]}
    assert served[full] == ([ids["B"]], []) and served[empty["id"]] == ([ids["A"]], [])
    only = {b: {s["id"] for s in c.get(f"{API}/schedules", params={"limit": 500, "building": ids[b]}).json()["items"]} & {full, empty["id"]} for b in ids}
    assert only == {"A": {empty["id"]}, "B": {full}}
