"""HISTORY-SIZE-2790 (docs/changes/HISTORY-SIZE-2790.md): the state history keeps the measurements of a connected electricity meter
thinned - the last value of every hour, of every five minutes when the sensor stands on a map - and everything else exactly as before.

What nobody may lose is pinned here: every change of every other entity, the moments a meter went away and came back, the last value and
its time, what the map, the time scrub, the ticket and the building report read, and that no bill reads this table. Then what was stored
before: deleted in small parts, to exactly what the new rule would have kept, and the space given back at night. Fake states only."""
from __future__ import annotations

import datetime as dt
import random
import sqlite3
import threading
from contextlib import closing

import pytest
from conftest import png_bytes
from test_energy_integration import _draft, rid, world  # noqa: F401 - a bill from the real readings store
from test_meters_easy_connect_2780 import API, connect, device, measured, one, pick, three_phase, w  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import building_report, energy_sampler, ha_history, ha_sync, meter_watch, timescrub
from smplwise.services.tickets import store as tickets_store

UTC = dt.timezone.utc
BASE = dt.datetime.now(UTC).replace(minute=0, second=0, microsecond=0) - dt.timedelta(hours=30)
POWER, COUNTER = "sensor.shop_power", "sensor.shop_energy"
HOUR = 3600


def iso(seconds: float) -> str:
    return (BASE + dt.timedelta(seconds=seconds)).strftime("%Y-%m-%dT%H:%M:%SZ")


def say(db: Database, eid: str, values: list[tuple[int, str | None]]) -> None:
    """What the state feed hands over, each at its time (the receipt time too: see the fixture)."""
    with db.connection(durable=False) as conn:
        for at, state in values:
            CLOCK[0] = at
            ha_history.record(conn, {"entity_id": eid, "state": state, "last_changed": iso(at)})


def old(db: Database, eid: str, values: list[tuple[int, str | None]]) -> None:
    """The same as the versions before this one stored it: a row for every change."""
    with db.connection(durable=False) as conn:
        conn.executemany("INSERT INTO ha_state_history(entity_id, state, changed_at, recorded_at) VALUES (?, ?, ?, ?)", [(eid, s, iso(at), iso(at)) for at, s in values])


def kept(db: Database, eid: str) -> list[tuple[int, str | None]]:
    with db.connection(mode="read") as conn:
        return [(round((dt.datetime.fromisoformat(r["changed_at"].replace("Z", "+00:00")) - BASE).total_seconds()), r["state"])
                for r in conn.execute("SELECT state, changed_at FROM ha_state_history WHERE entity_id = ? ORDER BY changed_at, id", (eid,))]


def readings(hours: float, every: int = 10, start: int = 0) -> list[tuple[int, str | None]]:
    return [(at, f"{2 + (at // every) % 977 / 1000:.3f}") for at in range(start, start + int(hours * HOUR), every)]


CLOCK = [0.0]


@pytest.fixture()
def shop(w, monkeypatch):  # noqa: F811
    """A shop's meter connected on the page, with its seven measurements; the history starts empty."""
    device(w, "d-shop", "Shop", three_phase("shop"))
    made = connect(w, [pick(COUNTER, "Shop", sensors=measured(one(w, "Shop")))])["items"][0]
    assert made["status"] == "created", made
    with w["db"].connection() as conn:
        conn.execute("DELETE FROM ha_state_history")
    CLOCK[0] = 0
    monkeypatch.setattr(ha_history, "now_iso", lambda: iso(CLOCK[0]))
    return {**w, "meter": made["meter_id"]}


def on_map(w, *entities: str) -> str:  # noqa: F811
    floor = w["ids"]["floor2"]
    asset = w["c"].post(f"{API}/floors/{floor}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    v = w["c"].post(f"{API}/floors/{floor}/plan-versions", json={"asset_id": asset["id"]}).json()
    w["c"].post(f"{API}/plan-versions/{v['id']}/publish")
    for i, eid in enumerate(entities):
        r = w["c"].post(f"{API}/floors/{floor}/anchors", json={"resource_type": "ha_entity", "resource_id": eid, "x": 0.2 + i / 10, "y": 0.3, "layer_id": "sensors"})
        assert r.status_code == 201, r.text
    return floor


# ---------------------------------------------------------------- what is stored from now on

@pytest.mark.parametrize("eid", [POWER, "sensor.shop_voltage_l2", COUNTER])
def test_a_measurement_of_a_connected_meter_is_kept_once_an_hour(shop, eid):
    values = readings(3)
    say(shop["db"], eid, values)
    assert len(values) == 1080
    assert kept(shop["db"], eid) == [values[0], *(v for v in values if v[0] in (HOUR - 10, 2 * HOUR - 10, 3 * HOUR - 10))]


def test_the_newest_value_and_its_time_are_always_there(shop):
    for v in readings(0.2):
        say(shop["db"], POWER, [v])
        assert kept(shop["db"], POWER)[-1] == v


def test_a_measurement_on_a_map_is_kept_every_five_minutes(shop):
    on_map(shop, POWER)
    values = readings(3)
    say(shop["db"], POWER, values)
    assert kept(shop["db"], POWER) == [values[0], *(v for v in values if v[0] % 300 == 290)]


def test_a_meter_that_went_away_keeps_every_moment_of_it(shop):
    before, after = readings(0.3), readings(0.5, start=1900)
    say(shop["db"], POWER, [*before, (1200, "unavailable"), (1500, "unknown"), *after])
    assert kept(shop["db"], POWER) == [before[0], before[-1], (1200, "unavailable"), (1500, "unknown"), after[0],
                                       *(v for v in after if v[0] in (HOUR - 10, after[-1][0]))]
    with shop["db"].connection(mode="read") as conn:
        for at, state in ((1190, before[-1][1]), (1300, "unavailable"), (1890, "unknown"), (1900, after[0][1])):
            got = ha_history.state_at(conn, [POWER], iso(at))[POWER]
            assert (got["state"], got["known"]) == (state, True), at


def test_a_late_older_change_never_takes_the_place_of_a_newer_one(shop):
    say(shop["db"], POWER, [(0, "1.0"), (10, "1.1"), (60, "1.6"), (30, "1.3")])
    assert kept(shop["db"], POWER)[-1] == (60, "1.6")


def test_a_word_that_is_no_number_is_kept_each_time(shop):
    values = [(i * 10, s) for i, s in enumerate(["1", "2", "nan", "3", "4", "inf", None, "", "off", "5", "6", "7"])]
    say(shop["db"], POWER, values)
    assert kept(shop["db"], POWER) == [v for v in values if v[1] != "6"]


ORDINARY = {
    "binary_sensor.door": ["on", "off"], "binary_sensor.hall_motion": ["on", "off"], "lock.front": ["locked", "unlocked"], "switch.pump": ["on", "off"],
    "light.lobby": ["on", "off"], "camera.gate": ["idle", "recording"], "climate.hall": ["cool", "off"], "person.dana": ["home", "not_home"],
    "sensor.hall_temperature": ["21.5", "21.6"], "sensor.plug_power": ["12.1", "12.4"], "sensor.water_main": ["100.1", "100.2"], "number.level": ["1", "2"]}


def test_every_change_of_everything_else_is_kept_as_before(shop):
    with shop["db"].connection() as conn:
        for eid in ORDINARY:
            ha_sync.upsert_state(conn, {"entity_id": eid, "state": "unknown", "last_changed": iso(-10), "attributes": {}})
        conn.execute("DELETE FROM ha_state_history")
    on_map(shop, "sensor.hall_temperature", "binary_sensor.door")
    for eid, states in ORDINARY.items():
        values = [(i * 10, states[i % 2]) for i in range(60)]
        say(shop["db"], eid, values)
        assert kept(shop["db"], eid) == values, eid


def test_the_reading_sensor_and_a_removed_meter_are_ordinary_sensors(shop):
    with shop["db"].connection() as conn:
        conn.execute("INSERT INTO energy_meter_sensors(meter_id, role, slot, source_ref) VALUES (?, 'diagnostics', '', 'sensor.shop_reader')", (shop["meter"],))
    values = readings(0.1)
    say(shop["db"], "sensor.shop_reader", values)
    assert kept(shop["db"], "sensor.shop_reader") == values
    revision = shop["c"].get(f"{API}/energy/meters/{shop['meter']}").json()["revision"]
    assert shop["c"].delete(f"{API}/energy/meters/{shop['meter']}", params={"revision": revision}).status_code == 200
    say(shop["db"], POWER, values)
    assert kept(shop["db"], POWER) == values, "a removed meter has no history of its own any more, so its sensor keeps this one whole"


def test_the_whole_feed_goes_through_the_same_rule(shop):
    """ha_sync.upsert_state: the mirror always shows the last value, the history is thinned."""
    with shop["db"].connection(durable=False) as conn:
        for at, state in readings(0.5):
            CLOCK[0] = at
            shown = ha_sync.upsert_state(conn, {"entity_id": POWER, "state": state, "last_changed": iso(at), "last_updated": iso(at), "attributes": {}})
            assert shown["state"] == state
    assert len(kept(shop["db"], POWER)) == 2


# ---------------------------------------------------------------- who reads it

def test_the_map_at_an_instant_shows_a_value_at_most_five_minutes_old_with_its_time(shop):
    floor = on_map(shop, POWER)
    values = readings(3)
    say(shop["db"], POWER, values)
    of = dict(values)
    for at in (305, 1000, 5555, 9000):
        bundle = shop["c"].get(f"{API}/floors/{floor}/map", params={"at": iso(at)}).json()
        got = next(a["entity"]["state_at"] for a in bundle["anchors"] if a["resource_id"] == POWER)
        then = round((dt.datetime.fromisoformat(got["changed_at"].replace("Z", "+00:00")) - BASE).total_seconds())
        assert got["known"] is True and 0 <= at - then <= 300 and got["state"] == of[then], (at, got)


def test_the_time_scrub_draws_the_line_of_a_meter_over_the_whole_time(shop):
    floor = on_map(shop, POWER)
    say(shop["db"], POWER, readings(24))
    assert shop["c"].patch(f"{API}/settings", json={"history.timescrub": "true"}).status_code == 200
    r = shop["c"].get(f"{API}/floors/{floor}/history/range", params={"from": iso(0), "to": iso(24 * HOUR)})
    assert r.status_code == 200, r.text
    line = r.json()["layers"]["devices"]["entities"][POWER]["points"]
    assert r.json()["bucket_s"] is None and len(line) == 24 * 12 < timescrub.MAX_POINTS


def test_a_ticket_on_a_meter_sensor_now_reaches_back_the_whole_day(shop):
    say(shop["db"], POWER, readings(24))
    with shop["db"].connection(mode="read") as conn:
        lines = tickets_store.state_history(conn, POWER, iso(0), 201)
    assert len(lines) == 25 and lines[0]["changed_at"] == iso(24 * HOUR - 10) and lines[-1]["changed_at"] == iso(0)


def test_what_the_building_report_calls_covered_does_not_move(shop):
    say(shop["db"], POWER, readings(24))
    lo, hi = int(BASE.timestamp()) - 1, int(BASE.timestamp()) + 24 * HOUR
    with shop["db"].connection(mode="read") as conn:
        cov = ha_history.coverage(conn)
        assert (cov["from"], cov["to"]) == (iso(0), iso(24 * HOUR - 10))
        assert building_report.history_cover(conn, lo + 1, hi) == {"history_from": None, "has_history": True}


@pytest.fixture()
def reads(monkeypatch):
    """Every statement that reads the state history while a test runs, refused by the database itself."""
    seen: list[str] = []
    real = Database._open

    def watched(self, durable: bool = True):
        conn = real(self, durable)

        def judge(action, table, column, *_):
            if action == sqlite3.SQLITE_READ and table == "ha_state_history":
                seen.append(column)
                return sqlite3.SQLITE_DENY
            return sqlite3.SQLITE_OK

        conn.set_authorizer(judge)
        return conn

    monkeypatch.setattr(Database, "_open", watched)
    return seen


def test_no_bill_reads_the_state_history(world, reads):  # noqa: F811
    """The consumption is computed from the readings of energy.db: the whole way of a bill, with the state history closed."""
    c, settings, db, _store, mid, acc = world
    c.app.state.db.invalidate_pool()
    ha_sync.STATE.connected = True
    ref = f"sensor.{mid}_energy"
    with db.connection(mode="read") as conn:
        assert conn.execute("SELECT source_ref FROM energy_meters WHERE id = ?", (mid,)).fetchone()[0] == ref
    assert energy_sampler.beat(db, settings)["samples"] == 1
    meter_watch.run(db, settings)
    b = _draft(c, acc["id"])
    assert b["kwh"] == "776.20"
    issued = c.post(f"{API}/energy/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": rid()})
    assert issued.status_code == 200, issued.text
    for path in (f"accounts/{acc['id']}/history", f"bills/{b['id']}", "meters", f"meters/{mid}", "measurements", "control", "control/lines"):
        assert c.get(f"{API}/energy/{path}").status_code == 200, path
    assert reads == []
    with db.connection(mode="read") as conn, pytest.raises(sqlite3.DatabaseError):  # the guard of this test does refuse it
        ha_history.coverage(conn)
    assert reads


# ---------------------------------------------------------------- what was stored before

def whole(db: Database) -> list[tuple]:
    with db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute("SELECT id, entity_id, state, changed_at, recorded_at FROM ha_state_history ORDER BY id")]


def thin(db: Database) -> int:
    removed = 0
    for _ in range(10_000):
        out = ha_history.thin_meters(db, budget_s=0)
        removed += out["removed"]
        if not out["pending"]:
            return removed
    raise AssertionError("never done")


def test_the_old_rows_of_a_meter_shrink_to_what_would_have_been_kept(shop):
    values = [*readings(5), (5 * HOUR + 5, "unavailable"), *readings(2, start=5 * HOUR + 600)]
    say(shop["db"], "sensor.shop_voltage_l1", values)
    old(shop["db"], POWER, values)
    removed = thin(shop["db"])
    assert kept(shop["db"], POWER) == kept(shop["db"], "sensor.shop_voltage_l1")
    assert removed == len(values) - len(kept(shop["db"], POWER)) and len(kept(shop["db"], POWER)) == 11


def test_nothing_else_is_deleted_not_even_the_counter(shop):
    for eid, states in ORDINARY.items():
        old(shop["db"], eid, [(i * 10, states[i % 2]) for i in range(100)])
    old(shop["db"], COUNTER, readings(1))
    before = whole(shop["db"])
    old(shop["db"], POWER, readings(1))
    assert thin(shop["db"]) == 358
    assert [r for r in whole(shop["db"]) if r[1] != POWER] == before


@pytest.mark.parametrize("placed, chunk", [(False, 3), (True, 3), (False, 50), (True, 5000)])
def test_any_sequence_ends_the_same_way_whichever_way_it_was_stored(shop, monkeypatch, placed, chunk):
    monkeypatch.setattr(ha_history, "THIN_ROWS", chunk)
    pairs = [("sensor.shop_voltage_l1", "sensor.shop_current_l1"), ("sensor.shop_voltage_l2", "sensor.shop_current_l2"), ("sensor.shop_voltage_l3", "sensor.shop_current_l3")]
    if placed:
        on_map(shop, *(e for p in pairs for e in p))
    rnd = random.Random(chunk)
    for a, b in pairs:
        at, values = 0, []
        for _ in range(400):
            at += rnd.choice([1, 10, 60, 299, 300, 1800, 5000])
            values.append((at, rnd.choice(["unavailable", "unknown", None]) if rnd.random() < 0.1 else f"{rnd.uniform(1, 9):.2f}"))
        say(shop["db"], a, values)
        old(shop["db"], b, rnd.sample(values, len(values)) if chunk == 50 else values)  # and in whichever order it arrived
    was = {a: kept(shop["db"], a) for a, _ in pairs}
    thin(shop["db"])
    for a, b in pairs:
        assert kept(shop["db"], b) == was[a] == kept(shop["db"], a), "and what is thin already stays as it is"


def test_the_cleaning_lets_others_write_and_goes_on_after_a_restart(shop, monkeypatch):
    monkeypatch.setattr(ha_history, "THIN_ROWS", 100)
    old(shop["db"], POWER, readings(1))
    real, writes = Database.connection, []

    def spy(self, *a, **kw):
        if kw.get("label") == "history.thin":
            writes.append(self.gate.state()["held"])
        return real(self, *a, **kw)

    monkeypatch.setattr(Database, "connection", spy)
    first = ha_history.thin_meters(shop["db"], budget_s=0)
    assert first["pending"] is True and 0 < first["removed"] <= 100 and writes == [False], "a part a time, the lock free before each"
    ha_history._reset_for_tests()  # a restart in the middle
    assert first["removed"] + thin(shop["db"]) == 358
    ha_history._reset_for_tests()
    assert thin(shop["db"]) == 0, "nothing is left to do"


def test_a_new_value_in_the_middle_of_the_cleaning_is_not_lost(shop, monkeypatch):
    """The newest row is the one the feed replaces: a part that ended exactly there must not take the old look of it for a row of its own."""
    values = readings(0.5)
    monkeypatch.setattr(ha_history, "THIN_ROWS", len(values))
    old(shop["db"], POWER, values)
    assert ha_history.thin_meters(shop["db"], budget_s=0)["removed"]
    say(shop["db"], POWER, [(1800, "9.1")])
    say(shop["db"], POWER, [(1810, "9.2")])
    thin(shop["db"])
    assert kept(shop["db"], POWER) == [values[0], (1810, "9.2")]


def test_a_meter_connected_later_is_cleaned_too(shop):
    assert thin(shop["db"]) == 0
    old(shop["db"], "sensor.kiosk_power", readings(1))
    device(shop, "d-kiosk", "Kiosk", {k: v for k, v in three_phase("kiosk").items() if k in ("kiosk_energy", "kiosk_power")})
    assert thin(shop["db"]) == 0
    connect(shop, [pick("sensor.kiosk_energy", "Kiosk", sensors=measured(one(shop, "Kiosk")))])
    assert thin(shop["db"]) >= 357


# ---------------------------------------------------------------- the space

@pytest.fixture()
def night(monkeypatch):
    monkeypatch.setattr(ha_history, "SPACE_MIN_BYTES", 100_000)
    monkeypatch.setattr(ha_history, "SPACE_MAX_S", 120)  # a test machine under load is not what is measured here
    monkeypatch.setattr(ha_history, "_hour", lambda db: 3)


def fill(db: Database) -> None:
    """Ten days of a meter that changes every ten seconds, and some ordinary history."""
    old(db, POWER, readings(24 * 10))
    old(db, "binary_sensor.door", [(i * 60, "on" if i % 2 else "off") for i in range(500)])


def file_size(db: Database) -> int:
    db.checkpoint()
    return db.path.stat().st_size


def test_the_space_goes_back_to_the_disk_at_night(shop, night, monkeypatch):
    fill(shop["db"])
    before = file_size(shop["db"])
    monkeypatch.setattr(ha_history, "_hour", lambda db: 12)
    while ha_history.meters_janitor(shop["db"])["pending"]:
        pass
    assert file_size(shop["db"]) == before, "by day the rows go and the file stays"
    left = whole(shop["db"])
    with shop["db"].connection(mode="read") as conn:
        audit = [tuple(r) for r in conn.execute("SELECT rowid, id FROM audit_log ORDER BY rowid")]
    monkeypatch.setattr(ha_history, "_hour", lambda db: 3)
    assert ha_history.meters_janitor(shop["db"])["space"]["done"] is True
    assert file_size(shop["db"]) < before / 2
    assert whole(shop["db"]) == left
    with closing(sqlite3.connect(shop["db"].path)) as conn:
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok" and conn.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
        assert conn.execute("SELECT rowid, id FROM audit_log ORDER BY rowid").fetchall() == audit, "the order other tables are read in"
    assert ha_history.meters_janitor(shop["db"]).get("space") is None, "once a week at most"
    say(shop["db"], POWER, [(25 * 24 * HOUR, "1.0")])


def test_a_busy_database_is_left_alone_and_asked_again(shop, night):
    fill(shop["db"])
    thin(shop["db"])
    before = file_size(shop["db"])
    with shop["db"].connection():
        assert ha_history.meters_janitor(shop["db"])["space"]["reason"] == "busy"
    assert file_size(shop["db"]) == before
    assert ha_history.meters_janitor(shop["db"])["space"]["done"] is True


@pytest.mark.parametrize("why", ["slow", "disk", "dense"])
def test_the_file_stays_as_it_is_when_it_cannot_be_done_quickly(shop, night, monkeypatch, why):
    fill(shop["db"])
    if why != "dense":
        thin(shop["db"])
    if why == "slow":
        monkeypatch.setattr(ha_history, "SPACE_MAX_S", 0)
    if why == "disk":
        monkeypatch.setattr("shutil.disk_usage", lambda p: type("U", (), {"free": 1000, "total": 1, "used": 1})())
    before, left = file_size(shop["db"]), whole(shop["db"])
    out = ha_history.give_back(shop["db"])
    assert (out["done"], out["reason"]) == (False, why)
    assert file_size(shop["db"]) == before and whole(shop["db"]) == left
    done = threading.Event()

    def write() -> None:
        say(shop["db"], "binary_sensor.door", [(29 * HOUR, "on")])
        done.set()

    threading.Thread(target=write).start()
    assert done.wait(5), "the next writer has its turn"


def test_the_housekeeping_pass_runs_it():
    from smplwise.services import janitors

    names = [s.name for s in janitors.STEPS]
    step = janitors.STEPS[names.index("ha history meters")]
    assert names.index("ha history meters") == names.index("ha history prune") + 1 and step.resolve() is ha_history.meters_janitor and step.failure


def test_the_example_of_the_change_note_is_the_rule():
    assert (ha_history.METER_STEP_MIN, ha_history.METER_MAP_STEP_MIN) == (60, 5)
    assert ha_history.replaced("1", "2", iso(10), "3", iso(20), 60) is True
    assert ha_history.replaced("1", "2", iso(10), "3", iso(HOUR), 60) is False, "the last one of its hour"
    assert [ha_history.replaced(*s, 60) for s in ((None, "2", iso(10), "3", iso(20)), ("1", "unknown", iso(10), "3", iso(20)), ("1", "2", iso(10), "nan", iso(20)))] == [False] * 3


def test_the_estimate_for_a_page_follows_the_rule(shop):
    with shop["db"].connection(mode="read") as conn:
        n = conn.execute("SELECT COUNT(*) FROM energy_meter_sensors WHERE role <> 'diagnostics'").fetchone()[0] + 1  # and the counter
        assert ha_history.meters_estimate(conn) == {"days": 30, "sensors": n, "rows": n * 720, "bytes": n * 720 * 205}
    on_map(shop, POWER)
    with shop["db"].connection(mode="read") as conn:
        assert ha_history.meters_estimate(conn)["rows"] == (n - 1) * 720 + 8640
