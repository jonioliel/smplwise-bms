"""METERS-DIAGRAM-ALL-2830 (docs/changes/METERS-DIAGRAM-ALL-2830.md): the numbers of the whole tree come from the one answer of the page.

A board that does not report is held for what the meters under it measure: the page says that sum and how many of them are in it, and the board
above counts it in its difference, so one silent board does not begin a second alert above it. The answer is one read however many meters
there are, and only whoever sees the installation's energy gets it. Fake states only: no infrastructure, device or network."""
from __future__ import annotations

import datetime as dt
import json
import time
from collections import Counter
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind
from meter_control_world import API, CONTROL, ENERGY, TREE, World
from test_meters_easy_connect_2780 import connect, modbus, pick, w  # noqa: F401 - `w` is the fixture
from test_page_access_2770 import _choose

from smplwise import rbac
from smplwise.db import Database
from smplwise.services import meter_alerts as ma
from smplwise.services.meter_tree import Tree
from smplwise.wire import energy_control as W

GOOD = {"total_power_factor": "96.0"}


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    return World(w, monkeypatch)


def kw(n: float) -> str:
    return f"{n * 1000:.1f}"


def under(load: float | None, worked: bool, measured: int, count: int) -> dict[str, Any]:
    return {"load_kw": load, "worked": worked, "measured": measured, "count": count}


def pause(world: World, n: int) -> None:
    path = f"{ENERGY}/meters/{world.meter[n]}"
    assert world.c.patch(path, json={"revision": world.get(path)["revision"], "status": "paused"}).status_code == 200


def tower(world: World) -> None:
    """1 the transformer, 2 a board, 3 a board under it, 4 to 6 meters of 3, 7 a meter of 2, 8 a meter of 1."""
    for n, load in {1: 100, 2: 80, 3: 60, 4: 30, 5: 20, 6: 10, 7: 20, 8: 20}.items():
        world.put(n, f"M{n}", main=n == 1, total_power=kw(load), **GOOD)
    world.tree({1: None, 2: 1, 3: 2, 4: 3, 5: 3, 6: 3, 7: 2, 8: 1})


# ---------------------------------------------------------------- what is under a board

def test_the_page_says_what_is_under_every_meter_that_feeds_others(world):
    tower(world)
    assert world.of(1)["below"] == under(100.0, False, 7, 7), "all the levels are counted"
    assert world.of(3)["below"] == under(60.0, False, 3, 3)
    assert world.of(4)["below"] is None, "it feeds nothing"


def test_a_silent_board_is_held_for_the_meters_under_it(world):
    tower(world)
    world.put(3, total_power="unavailable")
    assert world.of(3)["below"] == under(60.0, True, 3, 3) and world.of(3)["gap"] is None
    assert world.of(2)["gap"] == {"own_kw": 80.0, "sum_kw": 80.0, "gap_kw": 0.0, "gap_pct": 0.0, "missing": 0, "count": 2}
    assert world.of(2)["below"] == under(80.0, False, 4, 5)


def test_two_silent_boards_one_under_the_other(world):
    tower(world)
    world.put(3, total_power="unavailable")
    world.put(2, total_power="unavailable")
    assert world.of(1)["gap"] == {"own_kw": 100.0, "sum_kw": 100.0, "gap_kw": 0.0, "gap_pct": 0.0, "missing": 0, "count": 2}
    assert world.of(2)["below"] == under(80.0, True, 4, 5)


def test_a_silent_board_with_a_silent_meter_under_it_still_lacks_something(world):
    tower(world)
    world.put(3, total_power="unavailable")
    world.put(6, total_power="unavailable")
    assert world.of(3)["below"] == under(50.0, True, 2, 3)
    assert world.of(2)["gap"] == {"own_kw": 80.0, "sum_kw": 70.0, "gap_kw": 10.0, "gap_pct": 12.5, "missing": 1, "count": 2}


def test_a_board_with_nothing_known_under_it_is_no_zero(world):
    tower(world)
    for n in (3, 4, 5, 6):
        world.put(n, total_power="unavailable")
    assert world.of(3)["below"] == under(None, True, 0, 3)
    assert world.of(2)["gap"]["missing"] == 1 and world.of(2)["gap"]["sum_kw"] == 20.0


def test_a_board_that_reports_is_its_own_number(world):
    tower(world)
    world.put(4, total_power=kw(5))
    assert world.of(3)["below"] == under(60.0, False, 3, 3) and world.of(2)["gap"]["sum_kw"] == 80.0, "the board says 60: the meters under it do not replace it"


def test_a_board_that_gives_power_back_keeps_its_sign(world):
    tower(world)
    world.put(4, total_power=kw(-30))
    world.put(3, total_power="unavailable")
    assert world.of(3)["below"] == under(0.0, True, 3, 3) and world.of(2)["gap"]["sum_kw"] == 20.0


def test_a_zero_is_a_measurement(world):
    tower(world)
    world.put(6, total_power="0.0")
    world.put(3, total_power="unavailable")
    assert world.of(3)["below"] == under(50.0, True, 3, 3)


def test_a_meter_of_two_accounts_is_in_the_sum_once_and_whole(world):
    tower(world)
    world.customer(4, "חנות", "לקוח ראשון")
    world.customer(4, "גלריה", "לקוח שני")
    world.put(3, total_power="unavailable")
    assert len(world.of(4)["accounts"]) == 2
    assert world.of(3)["below"] == under(60.0, True, 3, 3)


def test_a_virtual_meter_is_not_in_the_tree(world):
    tower(world)
    before = world.control()
    r = world.c.post(f"{ENERGY}/virtual-meters", json={"name": "כל החנויות", "add": [world.meter[4], world.meter[5]], "subtract": []})
    assert r.status_code in (200, 201), r.text
    after = world.control()
    assert [(m["meter_id"], m["below"], m["gap"]) for m in after["meters"]] == [(m["meter_id"], m["below"], m["gap"]) for m in before["meters"]]


def test_a_board_whose_silent_board_stands_in_another_building(world):
    """The page of one building: the silent board and the meters under it are in the other one, and their load is still in the sum."""
    tower(world)
    b2 = world.c.post(f"{API}/sites/{world.ids['site']}/buildings", json={"name": "מבנה ב"}).json()["id"]
    f = world.c.post(f"{API}/buildings/{b2}/floors", json={"name": "קרקע", "level": 0}).json()["id"]
    with world.db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('home.multi_building.enabled', 'on') ON CONFLICT(key) DO UPDATE SET value = 'on'")
        home = conn.execute("SELECT id FROM floors WHERE building_id <> ? LIMIT 1", (b2,)).fetchone()[0]
        for n in range(1, 9):
            conn.execute("UPDATE energy_meters SET floor_id = ? WHERE id = ?", (f if n in (3, 4, 5, 6) else home, world.meter[n]))
    world.put(3, total_power="unavailable")
    here = next(b for b in (world.control()["building_filter"]["buildings"]) if b["id"] != b2)["id"]
    page = {m["meter_id"]: m for m in world.control(building=here)["meters"]}
    assert world.meter[3] not in page
    assert page[world.meter[2]]["gap"] == {"own_kw": 80.0, "sum_kw": 80.0, "gap_kw": 0.0, "gap_pct": 0.0, "missing": 0, "count": 2}


def test_a_paused_meter_is_not_counted_as_measured_and_leaves_no_hole(world):
    """Its reading still stands behind the board, so its load is no difference; nobody is told that it is measured."""
    tower(world)
    world.put(3, total_power="unavailable")
    pause(world, 6)
    assert world.of(3)["below"] == under(60.0, True, 2, 3)
    assert world.of(2)["gap"]["gap_kw"] == 0.0 and world.of(2)["gap"]["missing"] == 0
    assert world.of(2)["below"]["measured"] == 3


@pytest.mark.parametrize("how", ["paused", "not_reporting"])
def test_a_board_has_one_number_also_when_its_meter_is_paused_or_its_counter_is_not_counted(world, how):
    """The board says 65 and the meters under it 60: the number it shows is the one the board above it counted."""
    tower(world)
    world.put(3, total_power=kw(65), **({"energy": "unavailable"} if how == "not_reporting" else {}))
    if how == "paused":
        pause(world, 3)
    else:
        world.step(20)
        for n in range(1, 9):
            world.put(n)
    board = world.of(3)
    assert board["below"] == under(65.0, False, 3, 3)
    assert world.of(2)["gap"]["sum_kw"] == board["below"]["load_kw"] + 20.0


# ---------------------------------------------------------------- one alert, not two

def test_a_silent_board_begins_no_alert_of_the_board_above_it(world):
    tower(world)
    world.look()
    world.step(3)
    assert world.alerts() == []
    world.put(3, total_power="unavailable")
    world.step(4)
    assert [a["kind"] for a in world.alerts()] == []


def test_a_real_difference_above_a_silent_board_still_begins(world):
    tower(world)
    world.put(3, total_power="unavailable")
    world.put(2, total_power=kw(95))
    world.put(1, total_power=kw(115))
    world.look()
    world.step(3)
    a = [a for a in world.alerts() if a["kind"] == "gap"]
    assert [(x["meter_id"], x["value"], x["missing"]) for x in a] == [(world.meter[2], 15.8, 0)]


def gaps(world: World) -> list[tuple[str, float, int]]:
    return [(a["meter_id"], a["value"], a["missing"]) for a in world.alerts() if a["kind"] == "gap"]


def test_pausing_a_meter_that_is_still_read_begins_no_difference(world):
    """The alerts count its load as the page does. It is paused all the same: nothing of it is kept, and nothing of it is judged."""
    tower(world)
    pause(world, 6)
    world.put(6, total_power_factor="20.0")
    world.look()
    world.step(3)
    assert world.of(3)["gap"]["gap_kw"] == 0.0
    assert world.alerts() == []
    world.at += dt.timedelta(minutes=5)
    for n in range(1, 9):
        world.put(n)
    look = world.look()
    assert (look["meters"], look["stored"]) == (7, 7)


def test_a_paused_meter_hides_no_real_difference(world):
    tower(world)
    pause(world, 6)
    for n, load in {3: 75, 2: 95, 1: 115}.items():
        world.put(n, total_power=kw(load))
    world.look()
    world.step(3)
    assert gaps(world) == [(world.meter[3], 20.0, 0)] and world.of(3)["gap"]["gap_pct"] == 20.0


def test_a_paused_meter_that_is_not_read_is_missing_in_both(world):
    tower(world)
    pause(world, 6)
    world.put(6, total_power="unavailable")
    world.look()
    world.step(3)
    assert gaps(world) == [(world.meter[3], 16.7, 1)]
    assert (world.of(3)["gap"]["gap_pct"], world.of(3)["gap"]["missing"]) == (16.7, 1)


# ---------------------------------------------------------------- the rule itself

def test_a_deep_tree_is_worked_out_once_for_every_meter():
    """A chain of 500 silent meters, the most a tree holds, with one that answers at its end."""
    ids = [f"m{i}" for i in range(500)]
    tree = Tree(1, dict(zip(ids, [None, *ids])), {a: [b] for a, b in zip(ids, ids[1:])})
    asked: list[str] = []

    def power(mid: str) -> float | None:
        asked.append(mid)
        return 7.0 if mid == ids[-1] else None

    loads = ma.Loads(tree, power)
    assert loads.of(ids[0]) == ma.Load(7.0, True)
    assert loads.under(ids[0]) == under(7.0, True, 1, 499)
    [loads.of(i) for i in ids]
    assert len(asked) <= 2 * len(ids), "every meter is read once or twice, not once for every meter above it"


# ---------------------------------------------------------------- who may read it

ROLES = [r["id"] for r in json.loads((Path(rbac.__file__).parent / "roles.json").read_text(encoding="utf-8"))["roles"]]


def test_whoever_sees_the_energy_of_the_installation_sees_the_whole_tree(world):
    """Every role there is, alone: 403, or the same tree with the same numbers. The owner, 2026-12-25: an operator sees all of it."""
    tower(world)
    world.put(3, total_power="unavailable")
    full = world.control()
    assert full["whole_tree"] is True
    got: dict[str, set[str]] = {"no": set(), "page": set(), "tree": set()}
    for role in ROLES:
        user = f"u-{role}"
        bind(world.c, world.settings, user, role, "installation", "*")
        r = world.c.get(CONTROL, headers=as_user(user))
        if r.status_code == 403:
            got["no"].add(role)
            continue
        assert r.status_code == 200, (role, r.text)
        said = r.json()
        got["tree" if said["whole_tree"] else "page"].add(role)
        assert [m["below"] for m in said["meters"]] == [m["below"] for m in full["meters"]], role
    assert (got["page"], got["tree"]) == (set(), {"operator", "site_admin", "system_admin"})
    assert {"viewer", "tenants_manager", "tenants_committee", "customers_manager", "security_manager"} <= got["no"]


def test_an_operator_gets_the_same_page_without_the_names_of_customers(world):
    tower(world)
    world.put(3, total_power="unavailable")
    world.customer(4, "חנות 3", "מאפייה לדוגמה")
    bind(world.c, world.settings, "op", "operator", "installation", "*")
    mine, full = world.control("op"), world.control()
    assert "מאפייה לדוגמה" in json.dumps(full, ensure_ascii=False) and "מאפייה לדוגמה" not in json.dumps(mine, ensure_ascii=False)
    assert mine["meters"] == [{**m, "customer": None} for m in full["meters"]] and mine["customers_visible"] is False
    for part in ("tree", "limits", "summary", "alerts", "reason", "connected"):
        assert mine[part] == full[part], part


CONTROL_PAGE, METERS_PAGE, HOME = "#/infra/electricity/control", "#/infra/electricity/meters", "#/home"


@pytest.mark.parametrize("how", ["user", "role"])
def test_the_limit_is_the_page_of_meter_control(world, how):
    """The pages of a person or of a role (PAGE-ACCESS-2770): the other pages that read this answer keep it, without the whole tree."""
    tower(world)
    bind(world.c, world.settings, "op", "operator", "installation", "*")
    sid = "dev-op" if how == "user" else "operator"

    def tree() -> bool:
        said = world.control("op")
        assert all(m["below"] is None for m in said["meters"]) is not said["whole_tree"]
        return said["whole_tree"]

    for choice, sees in (({"mode": "only", "open": [HOME, METERS_PAGE]}, False), ({"mode": "only", "open": [HOME, CONTROL_PAGE]}, True), ({"mode": "except", "closed": [CONTROL_PAGE]}, False),
                         ({"mode": "except", "closed": [METERS_PAGE]}, True), ({"mode": "perm"}, True)):
        _choose(world.settings, how, sid, **choice)
        assert tree() is sees, choice
    _choose(world.settings, how, sid, mode="only", open=[HOME])
    r = world.c.get(CONTROL, headers=as_user("op"))
    assert (r.status_code, r.json()["code"]) == (403, "page_closed")


def test_a_second_role_without_the_energy_opens_nothing(world):
    tower(world)
    bind(world.c, world.settings, "op", "operator", "installation", "*")
    bind(world.c, world.settings, "op", "tenants_committee", "building", world.ids["building"])
    _choose(world.settings, "role", "operator", mode="only", open=[HOME, METERS_PAGE])
    said = world.control("op")
    assert said["whole_tree"] is False and all(m["below"] is None for m in said["meters"])


def test_only_whoever_sees_the_energy_of_the_installation_reads_the_tree(world):
    tower(world)
    for user, role in {"res": "tenants_committee", "tman": "tenants_manager", "cust": "customers_manager", "guard": "security_manager", "seer": "viewer"}.items():
        bind(world.c, world.settings, user, role, "installation", "*")
        for path in (CONTROL, TREE, f"{ENERGY}/measurements", f"{CONTROL}/lines"):
            assert world.c.get(path, headers=as_user(user)).status_code == 403, (user, path)
    bind(world.c, world.settings, "one", "operator", "building", world.ids["building"])
    assert world.c.get(CONTROL, headers=as_user("one")).status_code == 403, "a role of one building is not a role of the installation"


# ---------------------------------------------------------------- one read, however many meters

@contextmanager
def questions(monkeypatch) -> Any:
    """Every statement the server asks its database."""
    asked: Counter[str] = Counter()
    real = Database.connection

    @contextmanager
    def listened(self: Database, *a: Any, **k: Any) -> Any:
        with real(self, *a, **k) as conn:
            conn.set_trace_callback(lambda s: asked.update([" ".join(s.split())[:80]]))
            try:
                yield conn
            finally:
                conn.set_trace_callback(None)

    with monkeypatch.context() as m:
        m.setattr(Database, "connection", listened)
        yield asked


def fill(world: World, first: int, boards: int, each: int) -> int:
    """Boards from number `first` on, with `each` meters under every one of them, all under the transformer, meter 1. How many meters there are now."""
    feeds: dict[int, int | None] = {}
    n = first
    for _ in range(boards):
        board = n
        feeds[board] = 1
        feeds.update(dict.fromkeys(range(n + 1, n + 1 + each), board))
        n += 1 + each
    seen = world.at.isoformat()
    with world.db.connection(durable=False) as conn:
        refs = {k: modbus(world.w, k, f"Meter {k}", power_read=seen, detail_read=seen, conn=conn, total_power="unavailable" if k == first else kw(5)) for k in feeds}
    keys = list(refs)
    for i in range(0, len(keys), 25):
        for k, made in zip(keys[i:i + 25], connect(world.w, [pick(refs[k], f"Meter {k}", accept_no_reading=True) for k in keys[i:i + 25]])["items"]):
            assert made["status"] == "created", made
            world.meter[k] = made["meter_id"]
    world.tree({1: None, **feeds})
    return len(world.meter)


def test_three_hundred_meters_are_one_answer_and_the_meters_are_read_together(world, monkeypatch):
    """The energy of a meter still asks about its own counter lives and calibration; the row of the meter, with its place and its device, is not one of them."""
    world.put(1, "Transformer", main=True, total_power=kw(1500), **GOOD)

    def read() -> tuple[int, Counter[str]]:
        with questions(monkeypatch) as said:
            page = world.control()
        return len(page["meters"]), said

    fill(world, 2, 2, 4)
    read()
    few, before = read()
    assert fill(world, 100, 12, 24) >= 300
    read()
    many, after = read()
    times = []
    for _ in range(7):
        t = time.perf_counter()
        page = world.control()
        times.append((time.perf_counter() - t) * 1000)
    times.sort()
    print(f"DIAGRAM {few} meters {before.total()} questions; {many} meters {after.total()} questions; median {times[3]:.0f} ms, least {times[0]:.0f} ms, {len(json.dumps(page)) / 1024:.0f} KiB")
    rows = "SELECT m.id, m.source_kind"
    assert many >= 300 and sum(n for q, n in after.items() if q.startswith(rows)) <= sum(n for q, n in before.items() if q.startswith(rows)), (after - before).most_common(5)
    silent = next(m for m in page["meters"] if m["meter_id"] == world.meter[100])
    assert silent["below"] == under(120.0, True, 24, 24)


def test_the_answer_keeps_its_contract(world):
    tower(world)
    W.MeterControl.model_validate(world.control())
    assert W.MeterBelow.model_fields.keys() == {"load_kw", "worked", "measured", "count"}
