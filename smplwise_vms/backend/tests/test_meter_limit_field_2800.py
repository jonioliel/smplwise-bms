"""METER-LIMIT-FIELD-2800: the limit of a meter is set from its page. It decides what is counted, so the audit trail says what it was and what it is now."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind
from meter_control_world import ENERGY, World, rows
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture
from test_water_billing_s3 import API, app, meter  # noqa: F401 - app is a fixture


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    made = World(w, monkeypatch)
    made.put(1, "א")
    return made


def limit(world: World, kw, expect: int = 200, user: str | None = None) -> dict:
    path = f"{ENERGY}/meters/{world.meter[1]}"
    r = world.c.patch(path, json={"revision": world.get(path)["revision"], "max_kw": kw}, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def test_the_limit_is_kept_and_the_audit_says_both_numbers(world):
    before = world.get(f"{ENERGY}/meters/{world.meter[1]}")["max_kw"]
    assert limit(world, 690)["max_kw"] == 690
    [row] = rows(world.w, "SELECT * FROM audit_log WHERE action = 'energy.meter.update'")
    assert json.loads(row["details_json"]) == {"fields": ["max_kw"], "limit_from": before, "limit_to": 690}


@pytest.mark.parametrize("kw", [0, -1, 10_001, "abc"])
def test_a_limit_out_of_the_range_is_refused(world, kw):
    before = world.get(f"{ENERGY}/meters/{world.meter[1]}")["max_kw"]
    limit(world, kw, expect=422)
    assert world.get(f"{ENERGY}/meters/{world.meter[1]}")["max_kw"] == before


def test_the_limit_needs_the_permission_to_manage(world):
    bind(world.c, world.settings, "dana", "viewer", "installation", "*")
    limit(world, 690, expect=403, user="dana")


def test_the_flow_limit_of_a_water_meter(app):  # noqa: F811
    c, settings = app
    mid = meter(c, "sensor.water_apt", kind="sub")
    one = c.get(f"{API}/meters/{mid}").json()
    r = c.patch(f"{API}/meters/{mid}", json={"revision": one["revision"], "max_flow_lph": 6_000})
    assert (r.status_code, r.json()["max_flow_lph"]) == (200, 6_000), r.text
    from smplwise.db import Database

    with Database(settings.db_path).connection(mode="read") as conn:
        [row] = conn.execute("SELECT details_json FROM audit_log WHERE action = 'infra.water.meter.update'").fetchall()
    assert json.loads(row["details_json"]) == {"fields": ["max_flow_lph"], "limit_from": one["max_flow_lph"], "limit_to": 6_000}
