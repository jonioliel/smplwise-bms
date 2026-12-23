"""METER-RESTORE-KEEP-2790: a backup from before the meter page is restored, and the meters keep their tree, places, measurements, alerts and ratios.

`PRAGMA foreign_keys` is on: deleting the meters to write the archive's takes every row that hangs off them along, also those of the tables a restore
promises to keep (backup.KEEP_WHEN_ABSENT). The archives here are written by the product and stripped to what 2.77 wrote."""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

import pytest

from meter_control_world import World
from test_meters_easy_connect_2780 import M3, connect, device, pick, turn_on, w  # noqa: F401 - the fixture
from smplwise.services import backup

NEW_TABLES = ("energy_meter_sensors", "energy_meter_feeds", "energy_meter_alerts", "energy_meter_ratio_changes")
NEW_COLUMNS = {"energy_meters": ("ratio", "is_main", "floor_id", "unit_id"), "water_meters": ("floor_id", "unit_id"), "energy_meter_epochs": ("ratio", "counted", "before_quarter_wh", "before_day_wh", "before_estimated"),
               "energy_meter_calibrations": ("ratio",)}


@pytest.fixture
def world(w, monkeypatch) -> World:  # noqa: F811
    return World(w, monkeypatch)


def archive(world: World, *, old: bool = True, without: tuple[str, ...] = (), no_tables: tuple[str, ...] = NEW_TABLES) -> Path:
    """A backup of what there is now. `old`: as 2.77 wrote it. `without`: meters that were not there yet."""
    with world.db.connection() as conn:
        name = backup.create(world.settings, conn)["name"]
    made = backup.backups_dir(world.settings) / name
    if not old:
        return made
    path = made.with_name("old.zip")
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for n in src.namelist():
            text, table = src.read(n), n.removeprefix("data/").removesuffix(".json")
            if table in no_tables:
                continue
            if n.startswith("data/energy_meter") or table == "water_meters":
                table_rows = [{k: v for k, v in r.items() if k not in NEW_COLUMNS.get(table, ())} for r in json.loads(text)]
                text = json.dumps([r for r in table_rows if r.get("meter_id", r["id"]) not in without]).encode()
            if n == "manifest.json":
                text = json.dumps({**json.loads(text), "schema_version": 260}).encode()
            dst.writestr(n, text)
    return path


def restore(world: World, path: Path, mode: str = "replace") -> dict:
    with world.db.connection() as conn:
        out = backup.restore(world.settings, conn, path, mode=mode)
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    return out


def table(world: World, name: str, cols: str = "*") -> list[tuple]:
    with world.db.connection(mode="read") as conn:
        return sorted((tuple(r) for r in conn.execute(f"SELECT {cols} FROM {name}")), key=repr)


def house(world: World) -> None:
    """A main meter with a ratio, a board and two flats behind it, each with a floor; the voltage of one flat is too low."""
    f2, f3 = {"floor_id": world.ids["floor2"]}, {"floor_id": world.ids["floor3"]}
    world.put(1, "ראשי", main=True, place=f2, total_power="20000")
    world.put(2, "לוח", place=f2, total_power="12000")
    world.put(3, "דירה 1", place=f2, total_power="7000")
    world.put(4, "דירה 2", place=f3, total_power="5000")
    world.tree({1: None, 2: 1, 3: 2, 4: 2})
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET ratio = 80 WHERE id = ?", (world.meter[1],))
        conn.execute("INSERT INTO energy_meter_alerts(id, meter_id, kind, started_at) VALUES ('a1', ?, 'voltage', '2026-12-20T00:00:00Z')", (world.meter[3],))
    world.step(2)


def test_a_backup_from_before_the_meter_page_keeps_what_it_does_not_know(world):
    house(world)
    with world.db.connection() as conn:  # METERS-RATIO-2790: the 80 of the main meter is a correction of 40
        conn.execute("UPDATE energy_meter_epochs SET ratio = 40 WHERE meter_id = ?", (world.meter[1],))
        conn.execute("""INSERT INTO energy_meter_ratio_changes(id, meter_id, epoch_id, effective_date, effective_from, ratio, ratio_before, created_at)
                        SELECT 'c1', meter_id, id, '2026-12-20', '2026-12-19T22:00:00Z', 80, 40, '2026-12-20T09:00:00Z' FROM energy_meter_epochs WHERE meter_id = ?""", (world.meter[1],))
    before = {t: table(world, t) for t in ("energy_meters", "energy_meter_epochs", *NEW_TABLES)}
    assert all(before.values())
    page = world.control()
    out = restore(world, archive(world))
    assert {t: table(world, t) for t in before} == before
    assert set(NEW_TABLES) <= set(out["kept_current"]) and out["dependents_dropped"] == {}, "what the answer says is what happened"
    after = world.control()
    assert (after["tree"], after["summary"], [m["parent_id"] for m in after["meters"]]) == (page["tree"], page["summary"], [m["parent_id"] for m in page["meters"]])


def test_the_place_of_a_water_meter_is_kept(world):
    turn_on(world.w, "water.enabled")
    device(world.w, "dw", "w", {"w_water": ("Water", "5", M3)})
    assert connect(world.w, [{**pick("sensor.w_water", "מים", floor_id=world.ids["floor3"]), "medium": "water"}])["items"][0]["status"] == "created"
    before = table(world, "water_meters")
    restore(world, archive(world))
    assert table(world, "water_meters") == before and table(world, "water_meters", "floor_id") == [(world.ids["floor3"],)]


def test_a_meter_the_backup_does_not_have_leaves_no_hole_in_the_tree(world):
    house(world)
    out = restore(world, archive(world, without=(world.meter[2],)))
    m = world.meter
    assert dict(table(world, "energy_meter_feeds", "meter_id, parent_id")) == {m[1]: None, m[3]: m[1], m[4]: m[1]}, "what the board fed hangs off the meter above it"
    assert m[2] not in {r[0] for r in table(world, "energy_meter_sensors", "meter_id")}
    assert out["dependents_dropped"]["energy_meter_feeds"] == 1 and out["dependents_dropped"]["energy_meter_sensors"] > 0
    assert world.control()["summary"]["power_kw"] == 1600.0  # 20 kW through a ratio of 80


def test_a_meter_that_was_replaced_since_does_not_lend_its_ratio_and_sensors_to_the_old_one(world):
    house(world)
    path = archive(world)
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET source_ref = 'sensor.the_new_one', ratio = 40 WHERE id = ?", (world.meter[3],))
        conn.execute("UPDATE energy_meter_sensors SET source_ref = 'sensor.the_new_one_' || role || slot WHERE meter_id = ?", (world.meter[3],))
    restore(world, path)
    now = {r[0]: r[1:] for r in table(world, "energy_meters", "id, ratio, is_main, floor_id")}
    assert now[world.meter[3]] == (1.0, 0, world.ids["floor2"]), "the ratio is of the physical meter, the place is of the meter"
    assert now[world.meter[1]] == (80.0, 1, world.ids["floor2"])
    assert not [r for r in table(world, "energy_meter_sensors", "source_ref") if "the_new_one" in r[0]]
    assert (world.meter[3], world.meter[2]) in table(world, "energy_meter_feeds", "meter_id, parent_id")


def test_a_counter_life_that_ended_before_there_were_ratios_had_none(world):
    house(world)
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meter_epochs SET ended_at = '2026-12-10T00:00:00Z' WHERE meter_id = ?", (world.meter[1],))
    restore(world, archive(world))
    assert dict(table(world, "energy_meter_epochs", "meter_id, ratio")) == {world.meter[1]: 1.0, **{world.meter[n]: None for n in (2, 3, 4)}}


def test_a_backup_that_has_the_tree_replaces_it(world):
    house(world)
    path, before = archive(world, old=False), {t: table(world, t) for t in ("energy_meters", *NEW_TABLES)}
    world.tree({3: None, 4: None})
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET is_main = 0, floor_id = NULL, ratio = 1")
        conn.execute("DELETE FROM energy_meter_alerts")
    out = restore(world, path)
    assert {t: table(world, t) for t in before} == before and not set(NEW_TABLES) & set(out["kept_current"])


def test_a_backup_from_before_the_manual_readings_keeps_them(world):
    """The same rule for every table that hangs off a replaced one, whatever its module."""
    house(world)
    epoch = dict(table(world, "energy_meter_epochs", "meter_id, id"))[world.meter[3]]
    with world.db.connection() as conn:
        cols = [r[1] for r in conn.execute("PRAGMA table_info(energy_meter_manual_readings)") if r[3] or r[5]]
        given = {"id": "r1", "meter_id": world.meter[3], "epoch_id": epoch, "read_at": "2026-12-20T00:00:00Z", "created_at": "2026-12-20T00:00:00Z", "typed_unit": "kWh", "effect": "record"}
        conn.execute(f"INSERT INTO energy_meter_manual_readings({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})", [given.get(c, 1) for c in cols])
    before = table(world, "energy_meter_manual_readings")
    restore(world, archive(world, no_tables=(*NEW_TABLES, "energy_meter_manual_readings", "energy_meter_calibrations")))
    assert table(world, "energy_meter_manual_readings") == before != []


def test_a_merge_changes_nothing_that_is_there(world):
    house(world)
    path = archive(world)
    before = {t: table(world, t) for t in ("energy_meters", *NEW_TABLES)}
    restore(world, path, mode="merge")
    assert {t: table(world, t) for t in before} == before
