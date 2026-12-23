"""METER-SUM-SETTINGS-2800: how a sum of meters is shown: the two settings of the meters, and the monthly report whose main meter has no number."""
from __future__ import annotations

import pytest
from meter_control_world import ENERGY
from test_energy_store import add_meter
from test_meter_control_review_2780 import mark, site  # noqa: F401 - the fixture
from test_meter_control_review_2780 import report as monthly
from test_meter_totals_2790 import TOTALS, USE, EveryDay, house, run, world  # noqa: F401 - the fixture
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture behind it

from smplwise.db import set_setting
from smplwise.services import building_report, building_report_layout

SETTINGS = f"{ENERGY}/settings"
KEYS = ("energy.unplaced_mains", "energy.place_sums")


def choose(world, **values: str) -> dict:
    r = world.c.patch(SETTINGS, json={f"energy.{k}": v for k, v in values.items()})
    assert r.status_code == 200, r.text
    return r.json()


def test_the_two_settings_start_as_the_screens_were(world):  # noqa: F811
    said = world.get(SETTINGS)
    assert [said["values"][k] for k in KEYS] == ["units", "place"] and all(said["editable"][k] for k in KEYS)
    assert [choose(world, unplaced_mains="dash", place_sums="building")["values"][k] for k in KEYS] == ["dash", "building"]
    for bad in ({"energy.unplaced_mains": "zero"}, {"energy.place_sums": None}, {"energy.place_sums": 1}):
        assert world.c.patch(SETTINGS, json=bad).status_code == 422
    assert [world.get(SETTINGS)["values"][k] for k in KEYS] == ["dash", "building"]


def test_the_answer_says_that_the_units_of_unplaced_mains_are_a_virtual_meter(world):  # noqa: F811
    house(world)
    run(world, 3, USE)
    before = world.get(TOTALS)
    assert before["unplaced_dash"] is False
    choose(world, unplaced_mains="dash")
    after = world.get(TOTALS)
    assert after == {**before, "unplaced_dash": True}, "the setting changes how a sum is shown and never the sum"
    assert world.control()["summary"]["totals"]["unplaced_dash"] is True


def test_the_meters_page_can_stay_of_the_whole_building(world):  # noqa: F811
    ids = house(world)
    run(world, 3, USE)
    floor = f"floor:place:{ids['f3']}"
    whole, place = world.get(TOTALS), world.get(TOTALS, area=floor)
    assert place["today"]["total"] < whole["today"]["total"] and (place["area"], place["whole_building"]) == (floor, False)
    assert world.get(TOTALS, area=floor, as_set="true") == place, "the setting is off"
    choose(world, place_sums="building")
    said = world.get(TOTALS, area=floor, as_set="true")
    assert said == {**whole, "whole_building": True} and said["area"] is None
    assert world.get(TOTALS, area=floor) == place, "whoever asks for a place gets it: the control page, the home page"
    assert world.get(TOTALS, as_set="true") == whole, "nothing was chosen"


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_report_of_a_silent_main_is_a_dash_and_a_virtual_meter(site, lang):  # noqa: F811
    main, flat = add_meter(site, "ראשי"), add_meter(site, "דירה")
    mark(site, main)
    e = monthly(site, EveryDay((main, "2026-11-01", "2026-12-10", 300_000), (flat, "2026-11-01", "2026-12-31", 290_000)))
    assert (e["total_kwh"], e["virtual_kwh"], e["prev_total_kwh"], e["change_pct"]) == (None, 8990.0, 9000.0, None)
    name = {"he": "מונה וירטואלי", "en": "Virtual meter"}[lang]
    for page in (building_report.section_html("energy", e, lang), building_report_layout.body_of("energy", e, lang)):
        assert name in page and "8,990" in page and "None" not in page
    line = next(x for x in building_report.summary({"energy": e}, lang) if name in str(x))
    assert "8,990" in str(line)
    value, _label, small = building_report_layout._figure("energy", e, lang)
    assert value == "—" and name in small and "8,990" in small


def test_the_month_before_without_its_main_is_a_virtual_meter_too(site):  # noqa: F811
    main, flat = add_meter(site, "ראשי"), add_meter(site, "דירה")
    mark(site, main)
    e = monthly(site, EveryDay((main, "2026-12-01", "2026-12-31", 300_000), (flat, "2026-11-01", "2026-12-31", 290_000)))
    assert (e["total_kwh"], e["prev_total_kwh"], e["prev_virtual_kwh"], e["change_pct"], "virtual_kwh" in e) == (9300.0, None, 8700.0, None, False)
    assert "previous month has no measured number. Virtual meter: the units add up to 8,700" in building_report.energy_notes(e, "en")


def test_the_report_of_unplaced_mains_follows_the_setting(site):  # noqa: F811
    a, b, flat = add_meter(site, "ראשי א"), add_meter(site, "ראשי ב"), add_meter(site, "דירה")
    mark(site, a, b)
    days = EveryDay(*((m, "2026-11-01", "2026-12-31", wh) for m, wh in ((a, 300_000), (b, 200_000), (flat, 290_000))))
    e = monthly(site, days)
    assert (e["total_kwh"], e["total_reason"], "virtual_kwh" in e) == (8990.0, "several_mains", False)
    assert "Virtual" not in building_report.energy_notes(e, "en")
    with site.connection() as conn:
        set_setting(conn, "energy.unplaced_mains", "dash")
    e = monthly(site, days)
    assert (e["total_kwh"], e["virtual_kwh"], e["prev_total_kwh"], e["change_pct"]) == (None, 8990.0, None, None)
    notes = building_report.energy_notes(e, "en")
    assert "not known which feeds which" in notes and "Virtual meter" in notes and "no reading for the whole" not in notes
