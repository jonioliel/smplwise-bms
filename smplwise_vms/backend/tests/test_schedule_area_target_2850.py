"""SCHEDULE-AREA-TARGET-2850 (owner request 28.12): a schedule on a whole floor, sub-area or room. RED until the server part is written.

What is kept is the place and the kinds of device, never a list. The list is made at the moment the schedule acts:

- a device that was added to the place is in, a device that moved to another room is out;
- a device taken out by hand stays out by its registry id, also after a rename;
- locks, doors, sirens, the alarm, scripts, scenes and protected switches are never in, also when they are new;
- a deleted place does nothing and never becomes the whole floor; an empty place is not a deleted one;
- more than 20 devices: each gets one command, and one run is sent once;
- the rights are those of the person who saved the place, read when it acts.

The contract these tests set, `services/schedule_targets.py`:

  save_target(conn, principal, schedule_id, spec) -> target_id
      spec = {"places": [{"kind": "floor" | "sub_area" | "area", "id"}], "kinds": ["lighting", "switches"], "excluded": [registry_id], "slots": ["off"]}
  open_target(conn, target_id, slot) -> {"state": "ready" | "empty" | "gone" | "refused", "members": [entity_id], "send": [entity_id],
      "left_out": [{"entity_id", "reason"}], "places": [{"kind", "id", "state": "ready" | "empty" | "gone"}]}
      `members`: who the schedule acts for now. `send`: the ones that are not in the asked state yet.
  run_target(db, settings, target_id, slot, started_at) -> bulk_id | None      None: this run was sent already, or there is nobody to send to

What waits for an answer of the owner is not here: air conditioners being turned on, a run that is late, what happens to the rest of the
place when the saver lost a part of it, televisions and players.

Fakes only: nothing leaves the process."""
from __future__ import annotations

import importlib
import sys
from types import ModuleType
from typing import Any

import pytest
from conftest import as_user, bind, seed_tree
from test_devices import _bulk, _finish, _publish_plan, _reg, bulk_app, dev_app  # noqa: F401 - fixtures

from smplwise.db import now_iso
from smplwise.errors import ApiError
from smplwise.rbac import Principal
from smplwise.services import device_bulk, ha_client, ha_sync

FLOORS = [{"floor_id": "f2", "name": "קומה 2", "level": 2, "icon": None}, {"floor_id": "f3", "name": "קומה 3", "level": 3, "icon": None}]
ROOMS = {"r1": "f2", "r2": "f2", "r3": "f2", "far": "f3"}
START = "2026-12-29T18:00:00Z"


class House:
    """Two floors as the home platform reports them. `sync` sends the whole report again, as a real refresh does."""

    def __init__(self, app, s, c, fake, monkeypatch) -> None:
        self.app, self.s, self.c, self.fake = app, s, c, fake
        self.at: dict[str, str] = {}  # entity id -> room
        self.reg: dict[str, str] = {}  # entity id -> registry id
        self.state: dict[str, tuple[str, dict[str, Any]]] = {}
        monkeypatch.setattr(ha_client, "get_states", lambda _s: [
            {"entity_id": e, "state": st, "attributes": {"friendly_name": e, **attrs}, "last_changed": "2026-12-28T10:00:00+00:00", "last_updated": "2026-12-28T10:00:00+00:00"}
            for e, (st, attrs) in self.state.items()])

    def add(self, room: str, *ids: str, state: str = "on", **attrs: Any) -> None:
        for e in ids:
            self.at[e], self.state[e] = room, (state, attrs)
            self.reg.setdefault(e, f"reg-{e}")
        self.sync()

    def rename(self, old: str, new: str) -> None:
        self.at[new], self.state[new], self.reg[new] = self.at.pop(old), self.state.pop(old), self.reg.pop(old)
        with self.app.state.db.connection() as conn:
            conn.execute("DELETE FROM ha_entities WHERE entity_id = ?", (old,))
        self.sync()

    def sync(self) -> None:
        areas = [{"area_id": r, "name": f"חדר {r}", "floor_id": f, "icon": None} for r, f in ROOMS.items()]
        ha_sync.snapshot(self.app.state.db, self.s)
        with self.app.state.db.connection() as conn:
            ha_sync.apply_registry(conn, ha_client.registry_maps([{**_reg(e, r), "id": self.reg[e]} for e, r in self.at.items()], [], areas, FLOORS))
            ha_sync.apply_structure(conn, areas, FLOORS)

    def save(self, *places: tuple[str, str], kinds: tuple[str, ...] = ("lighting",), excluded: tuple[str, ...] = (), user: str = "joni", schedule: str = "s-1") -> str:
        spec = {"places": [{"kind": k, "id": i} for k, i in places], "kinds": list(kinds), "excluded": [self.reg[e] for e in excluded], "slots": ["off"]}
        with self.app.state.db.connection() as conn:
            return service().save_target(conn, person(user), schedule, spec)

    def open(self, target: str) -> dict[str, Any]:
        with self.app.state.db.connection() as conn:
            return service().open_target(conn, target, 0)

    def run(self, target: str, at: str = START) -> str | None:
        bulk = service().run_target(self.app.state.db, self.s, target, 0, at)
        if bulk:
            _finish(self.c, bulk)
        return bulk

    def sent(self) -> list[str]:
        return sorted(p["data"]["entity_id"] for p in self.fake.calls)


def service() -> Any:
    return importlib.import_module("smplwise.services.schedule_targets")


def person(user: str) -> Principal:
    return Principal(user_id=f"dev-{user}", username=user, display_name=user, source="dev")


def lights(n: int, prefix: str = "a") -> list[str]:
    return [f"light.{prefix}{i:02d}" for i in range(1, n + 1)]


def why(opened: dict[str, Any]) -> dict[str, str]:
    return {x["entity_id"]: x["reason"] for x in opened["left_out"]}


@pytest.fixture()
def house(bulk_app, monkeypatch):  # noqa: F811
    app, s, c, fake = bulk_app
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities")
    h = House(app, s, c, fake, monkeypatch)
    h.add("r1", "light.one", "light.two")
    h.add("r2", "light.three")
    h.add("far", "light.far")
    return h


@pytest.fixture()
def sub_areas(monkeypatch):
    """The rooms of a sub-area, by the contract of FLOOR-SUBAREAS-2850: a list, [] when it has no rooms, None when it was deleted."""
    rooms: dict[str, list[str]] = {}
    try:
        mod = importlib.import_module("smplwise.services.floor_sub_areas")
    except ModuleNotFoundError:
        import smplwise.services as services

        mod = ModuleType("smplwise.services.floor_sub_areas")
        monkeypatch.setitem(sys.modules, mod.__name__, mod)
        monkeypatch.setattr(services, "floor_sub_areas", mod, raising=False)
    monkeypatch.setattr(mod, "areas_of_sub_area", lambda _conn, sid: rooms.get(sid), raising=False)
    return rooms


# ---------------------------------------------------------------- the world of these tests, on the group action of today (green)

def test_the_group_action_of_today_reaches_25_lights_of_a_floor(house):
    house.add("r3", *lights(22))
    r = house.c.post("/api/v1/devices/actions", json=_bulk(scope="floor", id="f2"))
    assert r.status_code == 202, r.text
    _finish(house.c, r.json()["id"])
    assert house.sent() == sorted(["light.one", "light.two", "light.three", *lights(22)])


def test_the_group_action_of_today_leaves_out_what_is_protected(house):
    protected_house(house)
    with house.app.state.db.connection() as conn:
        plan = device_bulk.resolve(conn, person("joni"), "area", "r1", "switches_off")
    assert [t["entity_id"] for t in plan["targets"]] == ["switch.plain"]
    assert {x["entity_id"]: x["reason"] for x in plan["excluded"]} == {"switch.pump": "switch_protected"}


# ---------------------------------------------------------------- the place becomes a list when the schedule acts

def test_a_floor_opens_to_the_devices_of_its_rooms(house):
    house.add("r1", "switch.fan")
    got = house.open(house.save(("floor", "f2")))
    assert (got["state"], sorted(got["members"])) == ("ready", ["light.one", "light.three", "light.two"])


def test_a_room_opens_to_its_own_devices_only(house):
    assert sorted(house.open(house.save(("area", "r1")))["members"]) == ["light.one", "light.two"]


def test_a_device_in_two_places_of_one_schedule_is_there_once(house):
    got = house.open(house.save(("floor", "f2"), ("area", "r1")))
    assert sorted(got["members"]) == ["light.one", "light.three", "light.two"]


def test_a_device_in_the_asked_state_is_a_member_and_gets_no_command(house):
    house.add("r1", "light.dark", state="off")
    got = house.open(house.save(("area", "r1")))
    assert sorted(got["members"]) == ["light.dark", "light.one", "light.two"]
    assert sorted(got["send"]) == ["light.one", "light.two"]


def test_a_new_device_of_the_kind_joins(house):
    t = house.save(("floor", "f2"))
    house.add("r2", "light.new", "switch.new")
    got = house.open(t)["members"]
    assert "light.new" in got
    assert "switch.new" not in got, "another kind does not join"


def test_a_device_that_moved_to_another_room_leaves(house):
    room, floor = house.save(("area", "r1")), house.save(("floor", "f2"), schedule="s-2")
    house.add("r2", "light.one")
    assert house.open(room)["members"] == ["light.two"]
    assert "light.one" in house.open(floor)["members"], "still on the floor"
    house.add("far", "light.one")
    assert "light.one" not in house.open(floor)["members"]


def test_a_device_taken_out_by_hand_stays_out(house):
    t = house.save(("floor", "f2"), excluded=("light.one",))
    assert sorted(house.open(t)["members"]) == ["light.three", "light.two"]
    house.add("r2", "light.one")
    assert "light.one" not in house.open(t)["members"], "another room of the same place"
    house.rename("light.one", "light.renamed")
    assert sorted(house.open(t)["members"]) == ["light.three", "light.two"], "the same device under a new name"


# ---------------------------------------------------------------- what never joins

def protected_house(house: House) -> None:
    house.add("r1", "switch.plain", "switch.pump")
    house.add("r1", "lock.door", state="locked")
    house.add("r1", "siren.hall", "script.night", state="off")
    house.add("r1", "scene.evening", state="unknown")
    house.add("r1", "alarm_control_panel.house", state="disarmed")
    house.add("r1", "cover.gate", state="open", device_class="gate")
    with house.app.state.db.connection() as conn:
        conn.execute("INSERT INTO device_bulk_protected(entity_id, registry_id, source, marked_at, reviewed) VALUES ('switch.pump', 'reg-switch.pump', 'manual', ?, 1)", (now_iso(),))


def test_locks_doors_alarm_and_protected_are_never_members(house):
    t = house.save(("area", "r1"), kinds=("lighting", "switches"))
    protected_house(house)  # all of them are new to the schedule
    got = house.open(t)
    assert sorted(got["members"]) == ["light.one", "light.two", "switch.plain"]
    assert why(got).get("switch.pump") == "switch_protected"
    house.run(t)
    assert house.sent() == ["light.one", "light.two", "switch.plain"]


def test_a_switch_that_becomes_protected_leaves(house):
    house.add("r1", "switch.pump")
    t = house.save(("area", "r1"), kinds=("switches",))
    assert house.open(t)["members"] == ["switch.pump"]
    protected_house(house)
    assert house.open(t)["members"] == ["switch.plain"]


@pytest.mark.parametrize("kind", ["locks", "doors", "alarm", "sirens", "scripts", "scenes", "everything"])
def test_a_kind_that_no_group_action_drives_is_refused(house, kind):
    targets = service()
    with house.app.state.db.connection() as conn, pytest.raises(ApiError) as e:
        targets.save_target(conn, person("joni"), "s-1", {"places": [{"kind": "area", "id": "r1"}], "kinds": ["lighting", kind], "excluded": [], "slots": ["off"]})
    assert e.value.status == 422


# ---------------------------------------------------------------- empty and deleted are not the same

def test_a_sub_area_opens_to_its_rooms(house, sub_areas):
    sub_areas["sa"] = ["r1"]
    t = house.save(("sub_area", "sa"))
    assert sorted(house.open(t)["members"]) == ["light.one", "light.two"]
    sub_areas["sa"] = ["r2"]
    assert house.open(t)["members"] == ["light.three"], "the rooms of now, not of the day it was saved"


def test_a_deleted_sub_area_does_nothing_and_the_other_places_go_on(house, sub_areas):
    sub_areas["sa"] = ["r1"]
    both, only = house.save(("sub_area", "sa"), ("area", "r2")), house.save(("sub_area", "sa"), schedule="s-2")
    del sub_areas["sa"]
    got = house.open(both)
    assert (got["state"], got["members"]) == ("ready", ["light.three"])
    assert {p["id"]: p["state"] for p in got["places"]} == {"sa": "gone", "r2": "ready"}
    got = house.open(only)
    assert (got["state"], got["members"], got["send"]) == ("gone", [], [])
    assert house.run(only) is None
    assert house.fake.calls == [], "never the whole floor"


def test_a_sub_area_without_rooms_is_empty_and_not_deleted(house, sub_areas):
    sub_areas["sa"] = ["r1"]
    t = house.save(("sub_area", "sa"))
    sub_areas["sa"] = []
    got = house.open(t)
    assert (got["state"], got["members"], got["places"][0]["state"]) == ("empty", [], "empty")
    assert house.run(t) is None
    assert house.fake.calls == []


# ---------------------------------------------------------------- more than 20 devices, one run

def test_more_than_20_devices_get_one_command_each_and_a_run_is_sent_once(house):
    house.add("r3", *lights(25))
    t = house.save(("area", "r3"))
    assert len(house.open(t)["send"]) == 25
    assert house.run(t)
    assert house.sent() == lights(25)
    assert house.fake.max_in_flight <= device_bulk.BULK_MAX_IN_FLIGHT
    house.add("r3", *lights(25))  # on again, so only the memory of the run holds a second sending back
    assert house.run(t) is None, "the same start was reported twice"
    assert len(house.fake.calls) == 25
    assert house.run(t, "2026-12-30T18:00:00Z"), "the next day is another run"
    assert len(house.fake.calls) == 50


# ---------------------------------------------------------------- the rights of the person who saved

@pytest.fixture()
def saver(house):
    """dana may act everywhere. light.one stands on the map of one floor, light.two on another."""
    ids = seed_tree(house.c)
    for floor, e in ((ids["floor2"], "light.one"), (ids["floor3"], "light.two")):
        _publish_plan(house.c, floor)
        assert house.c.post(f"/api/v1/floors/{floor}/anchors", json={"resource_type": "ha_entity", "resource_id": e, "x": 0.2, "y": 0.2}).status_code == 201
    house.c.get("/api/v1/me", headers=as_user("dana"))
    bind(house.c, house.s, "dana", "site_admin", "installation", "*")
    return ids


def close_floor(house: House, floor: str) -> None:
    with house.app.state.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('close-1', 'user', 'dev-dana', 'site_admin', 'floor', ?, 'deny', 1, 'test', ?)", (floor, now_iso()))


def test_the_group_action_of_today_follows_the_rights_of_the_person(house, saver):
    """Green: the closed floor and the account that is off are real in these tests."""
    def reach() -> list[str]:
        with house.app.state.db.connection() as conn:
            return sorted(t["entity_id"] for t in device_bulk.resolve(conn, person("dana"), "area", "r1", "lights_off")["targets"])

    assert reach() == ["light.one", "light.two"]
    close_floor(house, saver["floor2"])
    assert reach() == ["light.two"]
    with house.app.state.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-dana'")
    with pytest.raises(ApiError) as e:
        reach()
    assert e.value.status == 403


def test_the_rights_are_read_when_the_schedule_acts(house, saver):
    t = house.save(("area", "r1"), user="dana")
    assert sorted(house.open(t)["members"]) == ["light.one", "light.two"]
    close_floor(house, saver["floor2"])
    got = house.open(t)
    assert "light.one" not in got["members"] + got["send"]
    house.run(t)
    assert "light.one" not in house.sent()


def test_the_rights_are_of_the_person_who_saved_the_place(house, saver):
    """Somebody else renames the schedule later: the place still acts with the rights it was saved with."""
    t = house.save(("area", "r1"), user="dana")
    close_floor(house, saver["floor2"])
    with house.app.state.db.connection() as conn:
        conn.execute("INSERT INTO schedule_meta(schedule_id, created_via, created_by, created_by_username, updated_by, updated_by_username, first_seen_at, last_seen_at) "
                     "VALUES ('s-1', 'arx', 'dev-dana', 'dana', 'dev-joni', 'joni', ?, ?)", (now_iso(), now_iso()))
    assert "light.one" not in house.open(t)["members"]


def test_a_saver_whose_account_is_off_acts_for_nobody(house, saver):
    t = house.save(("area", "r1"), user="dana")
    with house.app.state.db.connection() as conn:
        assert conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-dana'").rowcount == 1
    got = house.open(t)
    assert (got["state"], got["send"]) == ("refused", [])
    assert house.run(t) is None
    assert house.fake.calls == []


def test_a_saver_who_lost_the_whole_place_acts_for_nobody(house, saver):
    t = house.save(("area", "r1"), user="dana")
    with house.app.state.db.connection() as conn:
        assert conn.execute("DELETE FROM bindings WHERE subject_id = 'dev-dana'").rowcount >= 1
    got = house.open(t)
    assert (got["state"], got["send"]) == ("refused", [])
    assert house.run(t) is None
    assert house.fake.calls == []
