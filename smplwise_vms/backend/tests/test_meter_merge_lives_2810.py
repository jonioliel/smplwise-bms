"""METERS-RATIO-REST-2810: a backup is merged into an installation whose meters did not go through the replacements the backup knows. A meter that is here
goes on with the counter lives it has: one meter never has two that are open."""
from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import pytest
from bill_ratio_story_2790 import E, _z, ok
from meter_face_2790 import Meter, surfaces
from test_energy_store import local
from test_meter_restore_keep_2790 import restore
from test_meters_ratio_swap_2790 import NOV, OCT, app  # noqa: F401

from smplwise.db import now_iso
from smplwise.services import backup

SWAP = local(2026, 10, 20, 11, 7)
OF_ENERGY = ("energy_meters", "energy_meter_epochs", "energy_meter_manual_readings", "energy_meter_calibrations", "energy_meter_ratio_changes")
OF_WATER = ("water_meters", "water_meter_epochs", "water_meter_manual_readings")


@pytest.fixture()
def world(app):  # noqa: F811
    """The backups carry the readings as well, so what is restored goes on from its own day."""
    ok(app[0].patch(f"{E}/settings", json={"energy.include_history_in_backup": True}))
    return SimpleNamespace(db=app[1], settings=app[2])


def kept(world, name: str) -> Path:
    with world.db.connection() as conn:
        made = backup.backups_dir(world.settings) / backup.create(world.settings, conn)["name"]
    return made.rename(made.with_name(name))


def rows(world, meter_id: str, tables=OF_ENERGY) -> dict[str, list[tuple]]:
    with world.db.connection(mode="read") as conn:
        return {t: sorted((tuple(r) for r in conn.execute(f"SELECT * FROM {t} WHERE {'id' if t.endswith('_meters') else 'meter_id'} = ?", (meter_id,))), key=repr) for t in tables}


def two_open(world) -> list[str]:
    with world.db.connection(mode="read") as conn:
        return [r[0] for t in ("energy", "water") for r in conn.execute(f"SELECT meter_id FROM {t}_meter_epochs WHERE ended_at IS NULL GROUP BY meter_id HAVING COUNT(*) > 1")]


def begun(world, app) -> Meter:  # noqa: F811
    m = Meter(app, "feeder", 1, OCT, 1000)
    m.walk(OCT, 15 * 48, 10)
    ok(m.c.post(f"{E}/meters/{m.id}/manual-readings", json={"read_at": _z(local(2026, 10, 5)), "value": 1041, "unit": "kWh"}))
    return m


def swapped(m: Meter, ratio: float) -> None:
    m.walk(local(2026, 10, 16), 4 * 48 + 22, 10)
    m.replace(SWAP, m.face[1] + 0.01, 0, ratio)
    m.walk(SWAP, 11 * 48, 10 / ratio)
    ok(m.c.post(f"{E}/meters/{m.id}/manual-readings", json={"read_at": _z(local(2026, 10, 25)), "value": 1, "unit": "kWh"}))
    ok(m.c.post(f"{E}/meters/{m.id}/calibrations", json={"effective_date": "2026-10-28", "factor": "1.05", "offset_kwh": 0}))


def test_the_backup_from_after_a_replacement_is_merged_into_the_one_from_before_it(world, app):  # noqa: F811
    m = begun(world, app)
    first = kept(world, "first.zip")
    swapped(m, 40)
    new = Meter(app, "later", 1, SWAP, 5)
    new.walk(SWAP, 48, 10)
    new.replace(local(2026, 10, 25), None, 0, 20)
    later, whole = kept(world, "later.zip"), rows(world, new.id)
    restore(world, first)
    was = rows(world, m.id)
    restore(world, later, "merge")
    assert two_open(world) == [] and rows(world, m.id) == was, "the meter that is here stays as it is"
    assert rows(world, new.id) == whole and len(whole["energy_meter_epochs"]) == 2, "a meter that was not here comes with its counter lives"
    m.steps, m.lives, m.face, m.known = [], m.lives[:1], (local(2026, 11, 1), 1310.0), None
    m.sample(local(2026, 11, 1), 1310)
    assert ok(m.c.get(f"{E}/meters/{m.id}"))["ratio"] == 1
    m.replace(local(2026, 11, 1, 6), 1311, 0, 80)
    assert two_open(world) == [] and [e["reason"] for e in ok(m.c.get(f"{E}/meters/{m.id}"))["epochs"]] == ["first", "replaced"], "and it can be replaced"


def test_two_replacements_that_were_written_down_apart_stay_one(world, app):  # noqa: F811
    m = begun(world, app)
    first, line = kept(world, "first.zip"), (list(m.steps), list(m.lives), m.face)
    swapped(m, 40)
    m.fix("2026-10-22", 60)
    m.replace(local(2026, 10, 31, 12), None, 0, 5)
    later = kept(world, "later.zip")
    restore(world, first)
    m.steps, m.lives, m.face, m.known = *line, None
    swapped(m, 80)
    was, shown = rows(world, m.id), surfaces(m, OCT, NOV)
    restore(world, later, "merge")
    assert two_open(world) == [] and rows(world, m.id) == was and surfaces(m, OCT, NOV) == shown


@pytest.mark.parametrize("typed", [None, 1500.25])
def test_a_water_meter_too(world, typed):
    db = world.db
    with db.connection() as conn:
        conn.execute("""INSERT INTO water_meters(id, source_ref, unit, unit_factor, display_name, status, created_at, updated_at)
                        VALUES ('w1', 'sensor.w1', 'm3', 1000000000, 'water', 'active', ?, ?)""", (now_iso(), now_iso()))
        conn.execute("""INSERT INTO water_meter_epochs(id, meter_id, started_at, reason, source_ref, created_at)
                        VALUES ('life1', 'w1', '2026-10-01T00:00:00Z', 'first', 'sensor.w1', ?)""", (now_iso(),))
    first = kept(world, "first.zip")
    with db.connection() as conn:
        conn.execute("UPDATE water_meter_epochs SET ended_at = '2026-10-20T00:00:00Z' WHERE id = 'life1'")
        conn.execute("""INSERT INTO water_meter_epochs(id, meter_id, started_at, reason, source_ref, created_at)
                        VALUES ('life2', 'w1', '2026-10-20T00:00:00Z', 'replaced', 'sensor.w1', ?)""", (now_iso(),))
        for rid, life, why in (("r1", "life1", "replacement_final"), ("r2", "life1", "reported"), ("r3", "life2", "reported")):
            if typed is not None:
                conn.execute("""INSERT INTO water_meter_manual_readings(id, meter_id, epoch_id, read_at, value_ml, typed_value, typed_unit, effect, effect_reason, created_at)
                                VALUES (?, 'w1', ?, '2026-10-19T00:00:00Z', 1500250000, '1500.25', 'm3', 'record', ?, ?)""", (rid, life, why, now_iso()))
    later = kept(world, "later.zip")
    restore(world, first)
    was = rows(world, "w1", OF_WATER)
    restore(world, later, "merge")
    now = rows(world, "w1", OF_WATER)
    assert two_open(world) == [] and now["water_meter_epochs"] == was["water_meter_epochs"]
    assert [r[0] for r in now["water_meter_manual_readings"]] == ([] if typed is None else ["r2"]), "a reading of the counter life that is here is added, as before"
