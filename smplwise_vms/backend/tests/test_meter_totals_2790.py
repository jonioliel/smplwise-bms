"""METER-TOTALS-2790 (docs/changes/METER-TOTALS-2790.md): one place computes the sum of the electricity meters, and every screen shows it."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest
from conftest import bind
from meter_control_world import CONTROL, ENERGY, World, iso, unit
from test_energy_store import add_meter
from test_meter_control_review_2780 import mark, second_building, site
from test_meter_control_review_2780 import report as monthly
from test_meters_easy_connect_2780 import turn_on, w  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import building_report, building_report_layout, energy_store, meter_totals, page_routes
from smplwise.services.energy_provider import site_zone_name, zone
from smplwise.wire import energy_totals as W

__all__ = ["site"]
DOC = Path(__file__).resolve().parents[3] / "docs" / "changes" / "METER-TOTALS-2790.md"
TOTALS = f"{ENERGY}/totals"


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    return World(w, monkeypatch)


# ---------------------------------------------------------------- the answers

def run(world: World, hours: int, use: dict[int, float], minutes: int = 60) -> None:
    """Hours in which each meter counts these kWh in an hour."""
    world.look()
    for _ in range(hours):
        world.at += dt.timedelta(minutes=minutes)
        for n, kwh in use.items():
            world.put(n, energy=f"{float(world.shown[n]['energy']) + kwh * minutes / 60:.3f}")
        world.look()


def house(world: World) -> dict[str, str]:
    """A main meter in the lobby of the second floor, two flats and the stairs, with their places. The main measures 1 kWh an hour more."""
    turn_on(world.w, "tenants.enabled")
    f2, f3 = world.ids["floor2"], world.ids["floor3"]
    ids = {"f2": f2, "f3": f3, "one": unit(world.w, f2, "1"), "two": unit(world.w, f3, "2")}
    world.put(1, "ראשי", main=True, total_power="20000", place={"floor_id": f2})
    world.put(2, "דירה 1", total_power="12000", place={"unit_id": ids["one"]})
    world.put(3, "דירה 2", total_power="6000", place={"unit_id": ids["two"]})
    world.put(4, "מדרגות", total_power="1000", place={"floor_id": f3})
    return ids


USE = {1: 20.0, 2: 12.0, 3: 6.0, 4: 1.0}


def number(t: dict | None) -> tuple:
    return tuple(t[k] for k in ("total", "of", "main", "units", "gap", "missing", "units_missing", "behind"))


def report(world: World, month: str = "2026-12") -> dict:
    with world.db.connection(mode="read") as conn:
        tz = zone(site_zone_name(conn))
        _name, lo, hi = building_report.month_bounds(month, tz, world.at.timestamp())
        return building_report.energy(conn, energy_store.store_for(world.settings), tz, lo, hi)


def test_every_screen_shows_the_same_number_at_the_same_moment(world):
    house(world)
    run(world, 30, USE)
    run(world, 1, USE, minutes=7)  # in the middle of a quarter hour
    with world.db.connection() as conn:  # the second flat's display shows a tenth less than the truth
        epoch = conn.execute("SELECT id FROM energy_meter_epochs WHERE meter_id = ?", (world.meter[3],)).fetchone()[0]
        conn.execute("""INSERT INTO energy_meter_calibrations(id, meter_id, epoch_id, effective_date, effective_from, factor, offset_wh, created_at)
                        VALUES ('c1', ?, ?, '2026-12-22', '2026-12-21T22:00:00Z', '1.1', 0, 'x')""", (world.meter[3], epoch))
    listed, page, asked = world.get(f"{ENERGY}/meters"), world.control()["summary"], world.get(TOTALS)
    assert page["totals"] == {k: asked[k] for k in page["totals"]}
    t = page["totals"]
    assert (t["reason"], t["main_ids"], set(t["unit_ids"])) == (None, [world.meter[1]], {world.meter[n] for n in (2, 3, 4)})
    assert number(t["now"]) == (20.0, "main", 20.0, 19.0, 1.0, 0, 0, 0)
    for part in ("today", "month"):
        rows = {m["id"]: m[f"{part}_kwh"] for m in listed["items"]}
        assert t[part]["total"] == rows[world.meter[1]] and t[part]["units"] == pytest.approx(sum(rows[world.meter[n]] for n in (2, 3, 4)), abs=0.0021), "the column adds up to the sum above it"
        assert t[part]["gap"] == pytest.approx(t[part]["total"] - t[part]["units"], abs=0.0011)
    assert (page["power_kw"], page["today_kwh"], page["yesterday_kwh"], page["missing"]) == (20.0, t["today"]["total"], t["yesterday"]["total"], 0)
    r = report(world)
    assert r["totals"]["total"] == pytest.approx(t["month"]["total"], abs=0.0011) and r["totals"]["units"] == pytest.approx(t["month"]["units"], abs=0.0021), "with the calibration in it"
    assert r["total_kwh"] == round(t["month"]["total"], 1) and number(r["totals"])[5:] == (0, 0, 0)
    since = world.get(TOTALS, **{"from": "2026-12-22T22:00:00Z"})  # local midnight
    assert since["range"]["total"] == since["today"]["total"] == t["today"]["total"] and since["range"]["units"] == t["today"]["units"]


def test_a_silent_main_shows_the_units_and_says_what_is_missing(world):
    house(world)
    run(world, 12, USE)
    assert world.get(TOTALS)["main_silent_since"] is None
    last = iso(world.at)
    world.put(1, read=False)
    world.at += dt.timedelta(hours=3)
    for n in (2, 3, 4):
        world.put(n)
    world.look()
    s = world.control()["summary"]
    assert number(s["totals"]["now"]) == (19.0, "units", None, 19.0, None, 1, 0, 0)
    assert (s["source"], s["power_kw"], s["power_reason"], s["missing"], set(s["meter_ids"])) == ("meters", 19.0, None, 1, {world.meter[n] for n in (2, 3, 4)})
    assert s["totals"]["today"]["of"] == "main" and s["totals"]["today"]["behind"] == 1, "it has a number for the day, up to its last report"
    assert s["totals"]["main_silent_since"] == world.get(TOTALS)["main_silent_since"] == last


def test_yesterday_is_of_the_meters_that_made_today(world):
    house(world)
    world.at -= dt.timedelta(days=1, hours=6)
    world.look()
    run(world, 6, USE)
    world.put(1, read=False, energy="unavailable")  # the main is silent from yesterday on
    run(world, 24, {n: v for n, v in USE.items() if n != 1})
    t = world.get(TOTALS)
    assert (t["today"]["of"], t["yesterday"]["of"]) == ("units", "units") and t["today"]["missing"] == 1
    assert t["yesterday"]["main"] is None and t["yesterday"]["total"] == t["yesterday"]["units"]
    assert (t["month"]["of"], t["month"]["missing"]) == ("units", 1) and t["month"]["total"] == t["month"]["units"], "the main measured six of the thirty hours"


def test_a_meter_without_a_load_sensor_is_missing_from_the_load(world):
    world.put(1, "דירה 1", total_power="12000")
    world.put(2, "דירה 2", total_power="8000")
    mid = world.put(3, "דירה 3", total_power="1000")
    with world.db.connection() as conn:
        conn.execute("DELETE FROM energy_meter_sensors WHERE meter_id = ? AND role = 'power'", (mid,))
    now = world.get(TOTALS)["now"]
    assert number(now) == (20.0, "units", None, 20.0, None, 1, 1, 0)


def test_no_meters_and_no_numbers_are_an_answer_and_not_a_zero(world):
    empty = (None, None, None, None, None, 0, 0, 0)
    t = world.get(TOTALS)
    assert (t["reason"], t["main_ids"], t["unit_ids"], t["now"], t["areas"]) == ("no_meters", [], [], None, [])
    assert {number(t[k]) for k in ("today", "yesterday", "month")} == {empty}
    assert world.control()["summary"]["totals"] == {k: t[k] for k in ("reason", "main_ids", "unit_ids", "now", "today", "yesterday", "month", "main_silent_since", "unplaced_dash")}


def test_a_chosen_place(world):
    ids = house(world)
    run(world, 5, USE)

    def of(area: str) -> tuple:
        t = world.get(TOTALS, area=area)
        assert t["area"] == area
        return (*number(t["now"])[:5], t["today"]["total"] and round(t["today"]["total"]), t["today"]["of"])

    assert of(f"unit:{ids['one']}") == (12.0, "units", None, 12.0, None, 60, "units")
    assert of(f"shared:{ids['f3']}") == (1.0, "units", None, 1.0, None, 5, "units")
    floor = {m["place"]["floor_id"]: m["place"]["floor_name"] for m in world.get(f"{ENERGY}/meters")["items"]}
    with world.db.connection(mode="read") as conn:
        key = {f: next((f"floor:{r[0]}" for r in conn.execute("SELECT floor_id FROM ha_floors WHERE name = ?", (name,))), f"floor:place:{f}") for f, name in floor.items()}
    assert of(key[ids["f3"]]) == (7.0, "units", None, 7.0, None, 35, "units")
    assert of(key[ids["f2"]]) == (12.0, "units", None, 12.0, None, 60, "units"), "the main stands on this floor and measures the whole house"
    # METERS-LIST-SLOW-2820: the meters page knows the floors from the meters alone, so a floor of the building that no meter's area is on has its own id there
    for f in (ids["f2"], ids["f3"]):
        assert of(f"floor:place:{f}") == of(key[f]), "the same floor by its own id"
    assert of(f"floor:place:{ids['f3']}|shared") == (1.0, "units", None, 1.0, None, 5, "units")
    assert of(f"shared:{ids['f2']}") == (20.0, "main", 20.0, None, None, 100, "main"), "nothing else stands there"
    # one kind of meters on a floor, as the control page has it in its address
    assert of(f"{key[ids['f2']]}|apartment") == (12.0, "units", None, 12.0, None, 60, "units")
    assert of(f"{key[ids['f2']]}|board") == (20.0, "main", 20.0, None, None, 100, "main"), "boards alone are shown as they are"
    assert of(f"{key[ids['f3']]}|shared") == (1.0, "units", None, 1.0, None, 5, "units")
    for other in ("shop", ""):
        assert world.get(TOTALS, area=f"{key[ids['f3']]}|{other}")["reason"] == "no_meters", "a kind that is not there is not the whole floor"
    nowhere = world.get(TOTALS, area="unit:none")
    assert (nowhere["reason"], nowhere["today"]["total"]) == ("no_meters", None)


def test_the_places_add_up_to_the_units(world):
    ids = house(world)
    run(world, 3, USE)
    t = world.get(TOTALS)
    rows = {a["id"]: a for a in t["areas"]}
    assert set(rows) == {f"unit:{ids['one']}", f"unit:{ids['two']}", f"shared:{ids['f3']}"}
    assert sum(a["today"] for a in rows.values()) == pytest.approx(t["today"]["units"], abs=0.002)
    assert (rows[f"unit:{ids['one']}"]["unit_label"], rows[f"unit:{ids['one']}"]["unit_kind"], rows[f"unit:{ids['one']}"]["floor_id"]) == ("1", "apartment", ids["f2"])
    bind(world.c, world.settings, "lior", "operator", "installation", "*")  # energy.view alone: the units are not named
    theirs = world.get(TOTALS, "lior")
    assert {a["id"] for a in theirs["areas"]} == {f"shared:{ids['f2']}", f"shared:{ids['f3']}"} and theirs["today"] == t["today"]
    named = {m["place"]["floor_id"]: m["place"]["floor_name"] for m in world.get(f"{ENERGY}/meters")["items"]}
    assert {(a["floor_id"], a["floor_name"], a["name"], a["unit_label"]) for a in theirs["areas"]} == {(f, named[f], None, None) for f in (ids["f2"], ids["f3"])}
    assert "unit:" not in json.dumps(theirs)


def test_a_chosen_building(world):
    second_building(world.db)
    here = {"floor_id": world.ids["floor2"]}
    world.put(1, "ראשי", main=True, total_power="20000", place=here)
    world.put(2, "דירה", total_power="19000", place=here)
    world.put(3, "חנות", total_power="5000", place={"floor_id": "b2f"})
    assert number(world.get(TOTALS)["now"]) == (25.0, "main", 20.0, 24.0, 1.0, 0, 0, 0)
    for path in (TOTALS, f"{ENERGY}/control"):
        one, two = world.get(path, building=world.ids["building"]), world.get(path, building="b2")
        one, two = (x["summary"]["totals"] if "summary" in x else x for x in (one, two))
        assert number(one["now"]) == (20.0, "main", 20.0, 19.0, 1.0, 0, 0, 0) and number(two["now"]) == (5.0, "units", None, 5.0, None, 0, 0, 0)
    assert world.get(TOTALS, building="b2")["building_filter"]["building"] == "b2"
    world.get(TOTALS, building="nowhere", expect=404)


@pytest.mark.parametrize("by", ["hour", "day"])
def test_the_points_add_up_to_the_range(world, by):
    house(world)
    run(world, 40, USE)
    t = world.get(TOTALS, **{"from": "2026-12-21T22:00:00Z", "by": by})
    points = t["points"]
    assert (points[0]["t"], len(points)) == ("2026-12-21T22:00:00Z", 55 if by == "hour" else 3)
    for k in ("total", "main", "units"):
        assert sum(p[k] or 0 for p in points) == pytest.approx(t["range"][k], abs=0.05), k
    assert {p["missing"] for p in points if p["total"] is not None} == {0}
    before = [p for p in points if p["t"] < "2026-12-22T12:00:00Z"]
    assert by == "day" or (before and {p["total"] for p in before} == {None}), "an hour before the meters were connected is unknown, not zero"


@pytest.mark.parametrize("path", [TOTALS, CONTROL])
def test_the_sums_are_one_read_of_the_store_however_many_meters(world, monkeypatch, path):
    """METER-READ-SPEED-2790 reads a hundred meters at once; today, yesterday and the month of the sums are in that one read too."""
    db, real, opened = energy_store.store_for(world.settings).db, Database.connection, []

    def counted(self, *a, **k):
        if self is db:
            opened.append(k.get("label"))
        return real(self, *a, **k)

    def reads(count: int) -> list[str]:
        for n in range(len(world.meter) + 1, count + 1):
            world.put(n, main=n == 1, total_power="1000")
        run(world, 2, dict.fromkeys(world.meter, 1.0))
        with monkeypatch.context() as patch:
            patch.setattr(Database, "connection", counted)
            opened.clear()
            answer = world.get(path)
        assert len((answer["summary"]["totals"] if path == CONTROL else answer)["unit_ids"]) == count - 1
        return sorted(map(str, opened))

    few, many = reads(3), reads(9)
    assert few == many and many.count("energy.consumption") == 1, (few, many)


@pytest.mark.parametrize("main", [False, True])
def test_no_meter_is_left_out_of_a_large_site(world, main):
    """The home page added the twelve biggest meters only."""
    use = {n: 5.0 for n in range(1, 16)}
    for n in use:
        world.put(n, f"דירה {n}")
    if main:
        world.put(16, "ראשי", main=True)
        use[16] = 80.0
    run(world, 2, use)
    t = world.get(TOTALS, **{"from": "2026-12-21T22:00:00Z", "by": "hour"})
    whole = 160.0 if main else 150.0
    assert t["today"]["total"] == t["range"]["total"] == pytest.approx(whole, abs=0.02) and t["range"]["units"] == pytest.approx(150.0, abs=0.02)
    assert sum(p["total"] or 0 for p in t["points"]) == pytest.approx(whole, abs=0.02)
    assert len(t["areas"]) == 1 and sum(a["today"] for a in t["areas"]) == pytest.approx(150.0, abs=0.02)


def test_a_time_that_cannot_be_asked_for(world):
    world.put(1, "דירה")
    for params in ({"from": "2026-12-22T12:00:00Z", "to": "2026-12-22T11:00:00Z"}, {"from": "0001-01-01T00:00:00Z"}, {"from": "2026-12-01T00:00:00Z", "by": "hour"}, {"from": "2024-01-01T00:00:00Z", "by": "day"},
                   {"from": "yesterday"}, {"by": "week"}, {"by": "hour"}):
        world.get(TOTALS, expect=422, **params)
    world.get(TOTALS, "stranger", expect=403)


def test_the_page_routes_know_the_new_read():
    entry = page_routes.entry_for("/api/v1/energy/totals")
    assert entry is not None and set(entry.rule.pages) == {"#/home", "#/infra/electricity/meters", "#/infra/electricity/control"}


# ---------------------------------------------------------------- the report

def test_the_report_says_the_main_the_units_and_what_is_missing(world):
    house(world)
    run(world, 5, USE)
    e = report(world)
    assert number(e["totals"])[:5] == (100.0, "main", 100.0, 95.0, 5.0) and e["prev_totals"]["total"] is None
    for lang, words in (("he", ("המונה הראשי", "95")), ("en", ("main meter", "95"))):
        for page in (building_report.section_html("energy", e, lang), building_report_layout.body_of("energy", e, lang)):
            assert all(x in page for x in words) and "None" not in page

    def said(**now) -> str:
        return building_report.energy_notes({**e, "totals": {**e["totals"], **now}}, "en")

    two = {"total": 150.04, "main": 100.04, "units": 145.06, "gap": 4.98}
    assert "100.0 kWh, and meters that are not behind it 50.0 kWh. The units add up to 145.1 kWh. The difference is 4.9 kWh" in said(**two), "what is printed adds up"
    assert "The units add up to 145.1 kWh. The difference from the total above is 4.9 kWh" in said(**{**two, "main": None}, missing=1)
    assert "connected in the middle" in said(of="units", main=None, gap=None, late=True)
    world.put(5, "דירה 3", energy="unavailable")
    with world.db.connection() as conn:  # it is there from the first of the month: the rows are stamped by the real clock
        conn.execute("UPDATE energy_meters SET created_at = '2026-12-01T00:00:00Z'")
    e = report(world)
    assert e["totals"]["units_missing"] == 1 and e["totals"]["missing"] == 0 and e["total_kwh"] == 100.0


def test_a_meter_that_was_taken_out_this_month_is_in_the_month_everywhere(world):
    world.put(1, "דירה 1")
    world.put(2, "דירה 2")
    run(world, 5, {1: 10.0, 2: 4.0})
    row = next(m for m in world.get(f"{ENERGY}/meters")["items"] if m["id"] == world.meter[2])
    assert world.c.delete(f"{ENERGY}/meters/{world.meter[2]}", params={"revision": row["revision"]}).status_code == 200
    t = world.get(TOTALS)
    assert t["month"]["total"] == pytest.approx(70.0, abs=0.01) and t["month"]["missing"] == 0 and t["unit_ids"] == [world.meter[1]]
    assert report(world)["totals"]["total"] == pytest.approx(t["month"]["total"], abs=0.0011)


def set_time(world: World, n: int, **at: dt.datetime) -> None:
    """When a meter was connected or retired: the rows are stamped by the real clock."""
    with world.db.connection() as conn:
        for column, when in at.items():
            conn.execute(f"UPDATE energy_meters SET {column} = ? WHERE id = ?", (iso(when), world.meter[n]))


def retire(world: World, n: int) -> None:
    row = next(m for m in world.get(f"{ENERGY}/meters")["items"] if m["id"] == world.meter[n])
    assert world.c.delete(f"{ENERGY}/meters/{world.meter[n]}", params={"revision": row["revision"]}).status_code == 200
    set_time(world, n, retired_at=world.at)


def test_a_main_meter_that_was_replaced_leaves_no_hole_in_the_chart(world):
    world.put(1, "ראשי", main=True)
    world.put(2, "דירה")
    run(world, 4, {1: 20.0, 2: 19.0})
    retire(world, 1)
    world.put(3, "ראשי חדש", main=True)
    set_time(world, 3, created_at=world.at)
    run(world, 4, {3: 20.0, 2: 19.0})
    t = world.get(TOTALS, **{"from": "2026-12-21T22:00:00Z", "by": "hour"})
    assert (t["today"]["of"], t["today"]["total"], t["today"]["units"]) == ("main", pytest.approx(160.0, abs=0.01), pytest.approx(152.0, abs=0.01))
    assert t["main_ids"] == [world.meter[3]] and t["today"] == {k: v for k, v in t["range"].items() if k not in ("start", "end")}
    known = [p for p in t["points"] if p["t"] >= "2026-12-22T12:00:00Z"]
    assert len(known) == 9 and None not in {p["total"] for p in known} and {p["missing"] for p in known} == {0}
    assert sum(p["total"] for p in known) == pytest.approx(160.0, abs=0.01)
    assert world.control()["summary"]["totals"]["month"] == t["month"]


def test_a_silent_main_of_one_building_leaves_the_other_as_it_is(world):
    second_building(world.db)
    here, there = {"floor_id": world.ids["floor2"]}, {"floor_id": "b2f"}
    world.put(1, "ראשי א", main=True, total_power="20000", place=here)
    world.put(2, "דירה", total_power="19000", place=here)
    world.put(3, "ראשי ב", main=True, total_power="unavailable", place=there)
    world.put(4, "חנות", total_power="5000", place=there)
    whole, one, two = (world.get(TOTALS, **b)["now"] for b in ({}, {"building": world.ids["building"]}, {"building": "b2"}))
    assert number(whole) == (25.0, "main", None, 24.0, 1.0, 1, 0, 0)
    assert whole["total"] == one["total"] + two["total"] and number(two) == (5.0, "units", None, 5.0, None, 1, 0, 0)
    assert {world.get(TOTALS, **b)["main_silent_since"] for b in ({}, {"building": "b2"})} == {None}, "its counter reports, only its load is missing"
    s = world.control()["summary"]
    assert (s["power_kw"], s["source"], s["missing"], set(s["meter_ids"])) == (25.0, "meters", 1, {world.meter[1], world.meter[4]})


class EveryDay:
    """A store in which each meter used the same every day of a time."""

    def __init__(self, *spans: tuple[str, str, str, int]) -> None:
        self.spans = [(m, dt.date.fromisoformat(a), dt.date.fromisoformat(b), wh) for m, a, b, wh in spans]

    def cursor_info(self, meter_ids: list[str]) -> dict:
        ends = {m: dt.datetime.combine(last, dt.time(21), tzinfo=dt.timezone.utc).timestamp() for m, _first, last, _wh in self.spans}
        return {m: SimpleNamespace(seen_ts=ends[m], seen_value_wh=None, held_ts=None, waits_seen=None) for m in meter_ids if m in ends}

    def daily(self, meter_id: str, a: dt.date, b: dt.date) -> dict:
        return {d: (wh, 86400, 86400) for m, first, last, wh in self.spans if m == meter_id for n in range((b - a).days) if first <= (d := a + dt.timedelta(days=n)) <= last}


def test_the_month_before_has_the_main_meter_that_was_replaced_in_it(site):  # noqa: F811
    old, new, flat = add_meter(site, "ראשי"), add_meter(site, "ראשי חדש", "2026-11-20T10:00:00Z"), add_meter(site, "דירה")
    mark(site, old, new)
    with site.connection() as conn:
        conn.execute("UPDATE energy_meters SET status = 'retired', retired_at = '2026-11-20T10:00:00Z' WHERE id = ?", (old,))
    days = EveryDay((old, "2026-11-01", "2026-11-20", 300_000), (new, "2026-11-21", "2026-12-31", 300_000), (flat, "2026-11-01", "2026-12-31", 290_000))
    e = monthly(site, days)
    assert (e["total_kwh"], e["prev_total_kwh"], e["change_pct"]) == (9300.0, 9000.0, 3.3) and {d["kwh"] for d in e["daily"]} == {300.0}
    assert [(m["name"], m["kwh"], m["prev_kwh"]) for m in e["meters"]] == [("דירה", 8990.0, 8700.0), ("ראשי", None, 6000.0), ("ראשי חדש", 9300.0, 3000.0)], "the column adds up"


def test_a_main_meter_that_died_in_the_middle_of_the_month_is_not_the_month(site):  # noqa: F811
    main, flat = add_meter(site, "ראשי"), add_meter(site, "דירה")
    mark(site, main)
    e = monthly(site, EveryDay((main, "2026-11-01", "2026-12-10", 300_000), (flat, "2026-11-01", "2026-12-31", 290_000)))
    assert (e["total_kwh"], e["virtual_kwh"], e["totals"]["of"], e["totals"]["missing"], e["totals"]["late"]) == (None, 8990.0, "units", 1, False)
    assert (e["prev_total_kwh"], e["change_pct"]) == (9000.0, None) and {d["kwh"] for d in e["daily"]} == {290.0}
    assert "no reading for the whole of this period" in building_report.energy_notes(e, "en")


@pytest.mark.parametrize(("now", "start", "end"), [
    ("2026-10-25T21:30:00Z", "2026-10-23T21:00:00Z", "2026-10-24T20:30:00Z"),  # 23:30 on the day of 25 hours
    ("2026-03-27T09:00:00Z", "2026-03-25T22:00:00Z", "2026-03-26T10:00:00Z"),  # 12:00 on the day of 23 hours
    ("2026-12-22T12:45:00Z", "2026-12-20T22:00:00Z", "2026-12-21T12:45:00Z"),
])
def test_yesterday_until_this_hour_is_by_the_clock_on_the_wall(now, start, end):
    p = SimpleNamespace(now=lambda: dt.datetime.fromisoformat(now).timestamp(), tz=ZoneInfo("Asia/Jerusalem"))
    assert tuple(meter_totals.iso(t) for t in meter_totals.until_this_hour(p)) == (start, end)


# ---------------------------------------------------------------- the contract and the bills

def test_every_example_of_the_change_note_fits_its_model():
    models = {"total": W.EnergyTotal, "totals": W.EnergyTotals, "totals-page": W.EnergyTotalsPage}
    found = re.findall(r"```json ([\w-]+)\n(.*?)```", DOC.read_text(encoding="utf-8"), re.S)
    assert {name for name, _ in found} == set(models)
    for name, text in found:
        body = json.loads(text)
        assert models[name].model_validate(body).model_dump(exclude_unset=True) == body


@pytest.mark.parametrize("module", ["energy_store", "energy_provider", "energy_billing", "energy_billing_adapter", "energy_billing_provider", "energy_counter"])
def test_the_code_of_the_bills_does_not_know_the_sums(module):
    text = (Path(meter_totals.__file__).with_name(f"{module}.py")).read_text(encoding="utf-8")
    assert not re.search(r"meter_totals|meter_parts|is_main", text)


def test_the_lines_of_the_control_page_are_of_the_same_meters(world):
    house(world)
    for _ in range(4):
        world.step(minutes=15)
    s = world.control()["summary"]
    assert s["meter_ids"] == [world.meter[1]] and s["peak_kw"] == s["power_kw"] == s["totals"]["now"]["total"] == 20.0
    assert world.get(f"{CONTROL}/lines")["items"]
