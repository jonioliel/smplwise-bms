"""PERMISSION-CHECKS-2820: a refusal that answers as for an item that is not there, and the refusal of a purge, each leave one row in the
action log. Fakes only: nothing leaves the process."""
from __future__ import annotations

import json

import pytest
from automations_fixture import autos_app  # noqa: F401 - fixture
from conftest import as_user
from test_alarm import _fresh_limits, alarm_app  # noqa: F401 - fixtures
from test_fix_automation2_2570 import executed  # noqa: F401 - fixture
from test_place_deny_2830 import items  # noqa: F401 - fixture
from test_scope_lists_2820 import PANEL, alarm  # noqa: F401 - `alarm` is a fixture

from smplwise.db import now_iso, set_setting

API = "/api/v1"


def _denied(app, user: str, *actions: str) -> list[tuple]:
    with app.state.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute(f"SELECT action, resource_id, reason FROM audit_log WHERE decision = 'denied' AND actor_user_id = ? AND action IN ({','.join('?' * len(actions))}) "
                                               "ORDER BY rowid", (f"dev-{user}", *actions))]


def test_a_mark_that_is_not_shown_leaves_its_refusals_in_the_action_log(alarm):
    w, c, h = alarm, alarm["c"], as_user("placer")
    mark = next(a for a in c.get(f"{API}/floors/{w['floor']}/anchors").json()["anchors"] if a["resource_id"] == PANEL)
    actions = ("anchor.create", "anchor.update", "anchor.delete")
    place = {"resource_type": "ha_entity", "x": 0.4, "y": 0.4}
    assert c.post(f"{API}/floors/{w['floor']}/anchors", json={**place, "resource_id": "switch.no_such_device"}, headers=h).status_code == 422
    assert _denied(w["app"], "placer", *actions) == [], "a name that is nowhere is a mistake, not a refusal"
    assert c.post(f"{API}/floors/{w['floor']}/anchors", json={**place, "resource_id": PANEL}, headers=h).status_code == 422
    assert c.patch(f"{API}/map-anchors/{mark['id']}", json={"revision": mark["revision"], "x": 0.9}, headers=h).status_code == 404
    assert c.delete(f"{API}/map-anchors/{mark['id']}", headers=h).status_code == 404
    assert _denied(w["app"], "placer", *actions) == [(a, w["floor"], "entity_not_shown") for a in actions]


@pytest.mark.parametrize(("table", "path", "more"), [
    ("automation_trash", "automations", {"kind": "automation", "item_id": "1790000000409", "config_json": "{}"}),
    ("schedule_trash", "schedules", {"schedule_id": "s409", "item_json": "{}"})])
def test_a_refused_purge_leaves_one_row_and_the_item(items, table, path, more):
    w = items
    row = {"id": "t-409", "name": "x", "entities_json": json.dumps([{"entity_id": "light.office"}]), "deleted_at": now_iso(), "expires_at": "2099-01-01T00:00:00Z", **more}
    with w["app"].state.db.connection() as conn:
        set_setting(conn, "schedules.enabled", "true")
        conn.execute(f"INSERT INTO {table}({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", list(row.values()))
    r = w["c"].post(f"{API}/{path}/trash/t-409/purge", json={"confirm": True}, headers=as_user("but2"))
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), r.text
    assert len(_denied(w["app"], "but2", f"{path[:-1]}.purge")) == 1
    assert w["c"].post(f"{API}/{path}/trash/t-409/purge", json={"confirm": True}, headers=as_user("whole")).status_code in (200, 204)
