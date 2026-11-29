"""FIX-FE4-2572 (deep review 2.57, FRONTEND-CORE fourth pass, FE4-01): a scene / script / automation run that the server KNOWS never
left the add-on - 503 `bridge_not_paired`, `bridge_too_old` or `ha_unavailable` - says so: `details.outcome = "not_sent"` (additive),
so the client shows the server's sentence in red instead of the amber "not known whether it ran". A run whose request may have left
stays the 504 `config_timeout` with `outcome: unknown` (VD2-03), and the shared error objects are never changed."""
from __future__ import annotations

from automations_fixture import *  # noqa: F401,F403
from automations_fixture import autos_app  # noqa: F401
from automations_fixture import API, create_item, draft_of, item_by_name, rid
from smplwise.db import set_setting
from smplwise.errors import ApiError
from smplwise.services import automation_ops


def _apply(c, item_id):
    return c.post(f"{API}/automations/scene/{item_id}/apply", json={"client_request_id": rid()})


def _script(c, item_id):
    return c.post(f"{API}/automations/script/{item_id}/run", json={"client_request_id": rid(), "fields": {"temp": 22}})


def _auto(c, item_id):
    return c.post(f"{API}/automations/automation/{item_id}/run", json={"client_request_id": rid(), "confirm": True, "skip_condition": True})


def _runs(c):
    scene = item_by_name(c, "ערב בסלון", "scene")
    script = item_by_name(c, "קירור עם פרמטרים")
    created = create_item(c, "automation", draft_of("הרצה ללא שליחה"))
    assert created.status_code == 201, created.text
    auto = created.json()["item"]
    return [lambda: _apply(c, scene["id"]), lambda: _script(c, script["id"]), lambda: _auto(c, auto["id"])]


def _not_sent(r, code):
    assert r.status_code == 503, r.text
    j = r.json()
    assert j["code"] == code and j["details"].get("outcome") == "not_sent", r.text
    assert j["user_message"], "the server's sentence is in the answer"


def test_fe4_01_bridge_too_old_and_not_paired_runs_are_not_sent(autos_app):  # noqa: F811
    app, s, c, fake, tr = autos_app
    runs = _runs(c)
    with app.state.db.connection() as conn:
        set_setting(conn, "bridge.integration_version", "0.5.0")
    for run in runs:
        _not_sent(run(), "bridge_too_old")
    with app.state.db.connection() as conn:
        set_setting(conn, "bridge.integration_version", "0.6.0")
        set_setting(conn, "bridge.paired_at", "")
    for run in runs:
        _not_sent(run(), "bridge_not_paired")
    assert not any(x.get("op") in ("apply_scene", "run_script", "trigger") for x in tr.bridge_calls), "nothing was sent"


def test_fe4_01_home_assistant_unreachable_run_is_not_sent(autos_app):  # noqa: F811
    app, s, c, fake, tr = autos_app
    runs = _runs(c)
    tr.up = False
    for run in runs:
        _not_sent(run(), "ha_unavailable")


def test_fe4_01_a_connect_error_on_the_send_is_not_sent_but_a_dropped_link_stays_unknown(autos_app):  # noqa: F811
    app, s, c, fake, tr = autos_app
    scene = item_by_name(c, "ערב בסלון", "scene")
    script = item_by_name(c, "קירור עם פרמטרים")
    real = tr.bridge

    def fail(error):
        def go(payload):
            tr.bridge = real
            raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": error})
        return go

    tr.bridge = fail("ConnectError")
    r = _apply(c, scene["id"])
    _not_sent(r, "ha_unavailable")
    assert r.json()["details"]["error"] == "ConnectError"
    tr.bridge = fail("ReadError")
    r = _script(c, script["id"])
    assert r.status_code == 504 and r.json()["details"]["outcome"] == "unknown", r.text  # VD2-03 unchanged


def test_fe4_01_the_shared_errors_are_not_changed_and_saves_before_the_send_are_not_sent_too(autos_app):  # noqa: F811
    app, s, c, fake, tr = autos_app
    with app.state.db.connection() as conn:
        set_setting(conn, "bridge.integration_version", "0.5.0")
    r = create_item(c, "automation", draft_of("x"))
    _not_sent(r, "bridge_too_old")
    for err in automation_ops.BRIDGE_UNAVAILABLE.values():
        assert "outcome" not in (err.details or {}), err.code
    # a code outside the three is passed through untouched
    other = automation_ops.BRIDGE_UNAVAILABLE["config_api_unavailable"]
    assert automation_ops.marked_not_sent(other) is other
