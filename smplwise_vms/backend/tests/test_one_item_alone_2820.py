"""JOBS-FAIL-SILENT-2820: one generator, elevator or meter with an error costs the others nothing, neither an alert nor a reading. A meter is read into one
database (the readings) and what it proved is written in the other (its limit): a reading that fails is in neither, and its use is in the next one, once.
Invented names and states only; no infrastructure, no device."""
from __future__ import annotations

import pytest
from generator_world import make_generator
from generator_world import set_state as gen_state
from meter_control_world import World
from test_generator import app as gen_app  # noqa: F401 - a fixture
from test_generator import T0 as GEN_T0
from test_generator import detect, evaluate
from test_generator import rows as gen_rows
from test_infra_elevators import app, create  # noqa: F401 - a fixture
from test_infra_elevators import set_state as el_state
from test_infra_elevators_280 import OWNER, enable, notes, owner, tick  # noqa: F401 - a fixture
from test_infra_elevators_280 import T0 as EL_T0
from test_meters_easy_connect_2780 import w  # noqa: F401 - a fixture
from test_water_alerts_s2 import app as water_app  # noqa: F401 - a fixture
from test_water_alerts_s2 import create as water_meter
from test_water_alerts_s2 import local
from test_water_alerts_s2 import set_state as water_state

from smplwise.db import Database
from smplwise.services import elevators_runtime, energy_meters, energy_sampler, generator_alerts, meter_alerts, meter_limits, water_sampler
from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm
from smplwise.services.background_jobs import JOBS


def broken_after(monkeypatch, owner, name: str, of):  # noqa: F811
    """The real function does its work, and then it fails for the item `of` recognises by the arguments."""
    real = getattr(owner, name)

    def one(*a, **k):
        done = real(*a, **k)
        if of(*a):
            raise RuntimeError("a fault of this one only")
        return done

    monkeypatch.setattr(owner, name, one)


# ---------------------------------------------------------------- a generator

def test_a_generator_that_fails_stops_the_alerts_of_no_other(gen_app, monkeypatch):  # noqa: F811
    _c, db, _s = gen_app
    for k in ("a", "b", "c"):
        make_generator(db, "full", device_id=f"dev_{k}", name=f"גנרטור {k}", suffix=k, model="DSE7320")
    detect(db)
    ids = [r["id"] for r in gen_rows(db, "SELECT id FROM generator_devices WHERE status <> 'removed'")]
    assert len(ids) == 3
    for k in ("a", "b", "c"):
        gen_state(db, f"sensor.gen{k}_fuel", "18")
    evaluate(db, GEN_T0)
    with monkeypatch.context() as broken:
        broken_after(broken, generator_alerts, "_raise", lambda _conn, dev, *_a: dev["id"] == ids[1])
        out = evaluate(db, GEN_T0 + 61)
    alerts = "SELECT device_id FROM generator_alerts WHERE alert_key = 'low_fuel' AND cleared_at IS NULL"
    assert {r["device_id"] for r in gen_rows(db, alerts)} == {ids[0], ids[2]} and (out["raised"], out["failed"]) == (2, 1)
    assert JOBS.get("generator alerts", ids[1]).failures == 1
    assert evaluate(db, GEN_T0 + 76)["raised"] == 1 and len(gen_rows(db, alerts)) == 3, "it is told in the next look, once"


def test_a_late_message_that_was_taken_back_is_sent_in_the_next_look(gen_app, monkeypatch):  # noqa: F811
    """An alert that was muted is told when the mute ends, once in the life of the process. A look that failed has told nothing."""
    _c, db, _s = gen_app
    make_generator(db, "full", model="DSE7320")
    detect(db)
    gen_state(db, "sensor.gen_fuel", "18")
    evaluate(db, GEN_T0)
    assert evaluate(db, GEN_T0 + 61)["raised"] == 1
    with db.connection() as conn:
        conn.execute("UPDATE generator_alerts SET notification_id = NULL")
    with monkeypatch.context() as broken:
        broken_after(broken, generator_alerts, "_tell_late", lambda *_a: True)
        assert evaluate(db, GEN_T0 + 76)["failed"] == 1
    told = "SELECT notification_id FROM generator_alerts WHERE alert_key = 'low_fuel'"
    assert [r[0] for r in gen_rows(db, told)] == [None]
    evaluate(db, GEN_T0 + 91)
    assert [r[0] is not None for r in gen_rows(db, told)] == [True]


# ---------------------------------------------------------------- an elevator

def test_an_elevator_that_fails_stops_the_alerts_of_no_other(owner, monkeypatch):  # noqa: F811
    c, db, _s, first = owner
    enable(c)
    second = create(c, name="מעלית ב", sensors={"fault": "binary_sensor.el1_fault"}).json()["id"]
    third = create(c, name="מעלית ג", sensors={"fault": "binary_sensor.el2_fault"}).json()["id"]
    for eid in (OWNER["fault"], "binary_sensor.el1_fault", "binary_sensor.el2_fault"):
        el_state(db, eid, "on")
    tick(db, EL_T0)
    with monkeypatch.context() as broken:
        broken_after(broken, elevators_runtime, "_signal", lambda e, *_a: e["id"] == second)
        out = tick(db, EL_T0 + 30)
    assert {n["subject_id"] for n in notes(db)} == {first, third} and (out["raised"], out["failed"]) == (2, 1)
    tick(db, EL_T0 + 45)
    assert sorted(n["subject_id"] for n in notes(db)) == sorted((first, second, third)), "it is told in the next look, once"


# ---------------------------------------------------------------- the alerts of the electricity meters

@pytest.mark.parametrize("where", ["judge", "changes"])
def test_a_meter_that_fails_stops_the_alerts_of_no_other(w, monkeypatch, where):  # noqa: F811
    world = World(w, monkeypatch)
    ids = [world.put(n, f"מונה {n}", total_power_factor="96.0") for n in (1, 2, 3)]
    world.look()
    for n in (1, 2, 3):
        world.put(n, total_power_factor="-85.0")
    with monkeypatch.context() as broken:
        if where == "judge":
            broken_after(broken, meter_alerts, "judge", lambda _shown, m, *_a: m == ids[1])
        else:
            broken_after(broken, meter_alerts, "_lasted", lambda key, *_a: key[1] == ids[1])
        world.step(3)
        assert {a["meter_id"] for a in world.alerts() if a["kind"] == "pf"} == {ids[0], ids[2]}
        assert JOBS.get("meter alerts", ids[1]).failures == 3 and JOBS.get("meter alerts", ids[0]).failures == 0
    world.step(3)
    assert sorted(a["meter_id"] for a in world.alerts() if a["kind"] == "pf") == sorted(ids)


# ---------------------------------------------------------------- the readings, in two databases

def water(world, monkeypatch):
    c, settings = world
    refs = ["sensor.water_a", "sensor.water_b", "sensor.water_c"]
    ids = [water_meter(c, r) for r in refs]
    at0 = local(20, 9)
    return ids, wm.store_for(settings), at0, lambda k, litres: water_state(settings, refs[k], str(litres)), \
        lambda at: water_sampler.tick(Database(settings.db_path), settings, at, require_connection=False), "water sampler", 1000


def electricity(world, monkeypatch):
    ids = [world.put(n, f"מונה {n}", energy="1000.0") for n in (1, 2, 3)]
    at0 = int(world.at.timestamp())

    def show(k, kwh):
        world.put(k + 1, energy=f"{kwh}.0")

    def look(at):
        import datetime as dt

        world.at = dt.datetime.fromtimestamp(at, dt.timezone.utc)
        for n in (1, 2, 3):
            world._write(n)
        return energy_sampler.tick(world.db, world.settings, at)

    return ids, st.store_for(world.settings), at0, show, look, "energy sampler", 1000


@pytest.fixture(params=[water, electricity])
def readings(request, monkeypatch):
    if request.param is water:
        return water(request.getfixturevalue("water_app"), monkeypatch)
    return electricity(World(request.getfixturevalue("w"), monkeypatch), monkeypatch)


def used(store, mid: str, at0: int) -> int:
    return sum(r[1] for r in store.intervals(mid, at0 - 900, at0 + 7200))


@pytest.mark.parametrize("where", ["the reading is counted", "its state is read"])
def test_a_reading_that_fails_is_nowhere_and_its_use_is_counted_once(readings, monkeypatch, where):
    ids, store, at0, show, look, job, unit = readings
    proved: list[set[str]] = []
    real = meter_limits.record
    monkeypatch.setattr(meter_limits, "record", lambda db, medium, paces: (proved.append(set(paces)), real(db, medium, paces))[1])
    step = 600
    for k in range(3):
        show(k, 1000)
    look(at0)
    for turn in range(1, 6):
        for k in range(3):
            show(k, 1000 + turn)
        with monkeypatch.context() as broken:
            if turn in (2, 3):
                if where == "the reading is counted":  # everything of it was written before it fails
                    broken_after(broken, st.EnergyStore, "_apply_one", lambda _s, _conn, sample, _tz: sample.ext_id == ids[1])
                else:
                    for owner_, name in ((energy_meters, "numeric_wh"), (wm, "to_ml")):
                        seen = iter(range(100))
                        broken_after(broken, owner_, name, lambda *_a, seen=seen: next(seen) == 1)
            out = look(at0 + turn * step)
        if turn in (2, 3):
            assert JOBS.get(job, ids[1]).failures == turn - 1 and out["stored"] == 2
            assert used(store, ids[1], at0) == unit and [used(store, m, at0) for m in (ids[0], ids[2])] == [turn * unit] * 2
            assert store.cursor_info([ids[1]])[ids[1]].seen_ts == at0 + step, "neither the reading nor the look"
            assert ids[1] not in proved[-1]
    assert JOBS.get(job, ids[1]).failures == 0
    assert [used(store, m, at0) for m in ids] == [5 * unit] * 3, "nothing is lost and nothing is counted twice"
    with store.db.connection(mode="read") as conn:
        counts = [conn.execute("SELECT COUNT(*) FROM readings r JOIN meter_map m ON m.meter_id = r.meter_id WHERE m.ext_id = ?", (m,)).fetchone()[0] for m in ids]
    assert counts == [6, 4, 6]


def test_a_new_meter_that_fails_at_its_first_reading_shares_no_number_with_the_next_new_one(readings, monkeypatch):
    """The number of a meter in the readings is made with its first one. Taken back, it goes to the meter after it: two meters would be one counter."""
    ids, store, at0, show, look, _job, unit = readings
    with monkeypatch.context() as broken:
        broken_after(broken, st.EnergyStore, "_apply_one", lambda _s, _conn, sample, _tz: sample.ext_id == ids[1])
        look(at0)
    for turn, more in enumerate(((1, 2, 3), (2, 4, 6)), start=1):
        for k in range(3):
            show(k, 1000 + more[k])
        look(at0 + turn * 600)
    with store.db.connection(mode="read") as conn:
        assert len({r[0] for r in conn.execute("SELECT meter_id FROM meter_map").fetchall()}) == 3
    assert [used(store, m, at0) for m in ids] == [2 * unit, 2 * unit, 6 * unit], "the second one counts from its first reading that was kept"


def test_a_caller_that_does_not_ask_for_the_broken_ones_keeps_nothing_of_the_poll(readings, monkeypatch):
    """An import or a manual reading: all or nothing, as before."""
    ids, store, at0, *_ = readings
    from zoneinfo import ZoneInfo

    broken_after(monkeypatch, st.EnergyStore, "_apply_one", lambda _s, _conn, sample, _tz: sample.ext_id == ids[1])
    with pytest.raises(RuntimeError):
        store.apply([st.Sample(m, at0, 1_000_000, 100.0) for m in ids], ZoneInfo("Asia/Jerusalem"))
    assert store.cursor_info(ids) == {}
