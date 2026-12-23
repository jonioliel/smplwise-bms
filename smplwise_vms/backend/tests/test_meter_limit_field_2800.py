"""METER-LIMIT-FIELD-2800: the limit of a meter is set from its page. It decides what is counted, so the audit trail says what it was and what it is now."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind
from meter_control_world import ENERGY, World, rows
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture
from test_water_billing_s3 import API, account, app, bill, meter, setup_billing  # noqa: F401 - app is a fixture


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


@pytest.mark.parametrize("role", ["viewer", "operator"])
def test_the_limit_needs_the_permission_to_manage(world, role):
    bind(world.c, world.settings, "dana", role, "installation", "*")
    limit(world, 690, expect=403, user="dana")


def test_a_limit_from_before_another_change_is_not_written_over_it(world):
    path = f"{ENERGY}/meters/{world.meter[1]}"
    old = world.get(path)["revision"]
    limit(world, 690)
    r = world.c.patch(path, json={"revision": old, "max_kw": 100})
    assert (r.status_code, r.json()["code"]) == (409, "revision_conflict") and world.get(path)["max_kw"] == 690


@pytest.mark.parametrize("lph", [0, -1, 1_000_001, "abc"])
def test_a_flow_limit_out_of_the_range_is_refused(app, lph):  # noqa: F811
    c, _settings = app
    path = f"{API}/meters/{meter(c, 'sensor.water_apt', kind='sub')}"
    one = c.get(path).json()
    assert c.patch(path, json={"revision": one["revision"], "max_flow_lph": lph}).status_code == 422
    assert c.get(path).json()["max_flow_lph"] == one["max_flow_lph"]


@pytest.mark.parametrize("role", ["viewer", "operator"])
def test_the_flow_limit_needs_the_permission_to_manage(app, role):  # noqa: F811
    c, settings = app
    path = f"{API}/meters/{meter(c, 'sensor.water_apt', kind='sub')}"
    one = c.get(path).json()
    bind(c, settings, "dana", role, "installation", "*")
    assert c.patch(path, json={"revision": one["revision"], "max_flow_lph": 6_000}, headers=as_user("dana")).status_code == 403
    assert c.get(path).json()["max_flow_lph"] == one["max_flow_lph"]


def test_a_bill_that_was_issued_stays_as_it_is(app):  # noqa: F811
    c, settings = app
    ids = setup_billing(c, settings)
    b = bill(c, account(c, ids, "דירה 12", {"m": ids["apt"]})["id"])
    r = c.post(f"{API}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": "issue-00001"})
    assert r.status_code == 200, r.text
    was = c.get(f"{API}/bills/{b['id']}").json()
    for lph in (1, 1_000_000):
        one = c.get(f"{API}/meters/{ids['apt']}").json()
        assert c.patch(f"{API}/meters/{ids['apt']}", json={"revision": one["revision"], "max_flow_lph": lph}).status_code == 200
        now = c.get(f"{API}/bills/{b['id']}").json()
        assert (now["state"], now["snapshot"], now["snapshot_sha256"]) == ("issued", was["snapshot"], was["snapshot_sha256"])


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
