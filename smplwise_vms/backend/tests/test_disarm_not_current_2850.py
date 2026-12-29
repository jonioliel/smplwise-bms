"""DISARM-NOT-CURRENT-2850: what the server does with a disarming while its picture of the panel is not current (the event link to the platform is down, the command's own
way still answers), and when the picture is wrong. The bridge is a fake that records what it would send; no panel is contacted."""
from __future__ import annotations

import pytest
from test_alarm import _act, _fresh_limits, _no_code, _panel, _panels, _set_code, alarm_app  # noqa: F401 - fixtures and helpers

from smplwise.services import ha_actions, ha_client, ha_sync
from smplwise.errors import ApiError

HOUSE = "alarm_control_panel.risco_house"


@pytest.fixture()
def world(alarm_app):  # noqa: F811
    app, _s, c, calls, _answer = alarm_app
    _set_code(c)
    _no_code(c)

    def lose(state: str, available: int = 1) -> None:
        with app.state.db.connection() as conn:
            conn.execute("UPDATE ha_entities SET state = ?, available = ? WHERE entity_id = ?", (state, available, HOUSE))
        ha_sync.STATE.connected = False

    yield app, c, calls, lose
    ha_sync.STATE.connected = True


@pytest.mark.parametrize("state", ["triggered", "armed_away", "disarmed"])
def test_the_disarming_is_sent_whatever_the_last_read_says(world, state):
    app, c, calls, lose = world
    lose(state)
    body = _panels(c)
    assert body["sync"]["connected"] is False and _panel(body, HOUSE)["state"] == state
    r = _act(c, HOUSE, "disarm", confirmed=True)
    assert r.status_code == 202, r.text
    assert [(p["domain"], p["service"]) for p in calls] == [("alarm_control_panel", "alarm_disarm")]
    # the last read is not the panel's answer: it never confirms the command, also when it already says "disarmed"
    with app.state.db.connection() as conn:
        assert ha_actions.action_row(conn, r.json()["id"])["status"] == "pending"
    assert c.get(f"/api/v1/ha/actions/{r.json()['id']}").json()["status"] == "pending"


def test_a_panel_that_is_not_available_is_refused_and_nothing_is_sent(world):
    _app, c, calls, lose = world
    lose("unavailable", 0)
    r = _act(c, HOUSE, "disarm", confirmed=True)
    assert (r.status_code, r.json()["code"], calls) == (409, "panel_unavailable", [])


def test_the_platform_is_really_away(world, monkeypatch):
    _app, c, _calls, lose = world
    lose("triggered")

    def away(*_a, **_k):
        raise ApiError(503, "ha_unavailable", "x", retryable=True, details={"error": "ConnectError"})

    monkeypatch.setattr(ha_client, "call_bridge_execute", away)
    r = _act(c, HOUSE, "disarm", confirmed=True)
    assert (r.status_code, r.json()["code"]) == (503, "ha_unavailable"), "a plain refusal: nothing was sent, and it is said at once"
