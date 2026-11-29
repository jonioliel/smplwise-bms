"""FIX-FE4-2572 (deep review 2.57, FRONTEND-CORE fourth pass, FE4-08): a viewer of the water meters without water.manage (who may not
read GET /alerts) learns the STORED night window of the leak rule from GET /status (additive `night_from` / `night_to`), so the meter
card, the chart shading and the night-flow figure use the window the server's rule runs on - not the built-in 01:00-05:00. A caller who
may not see the meters gets no window."""
from __future__ import annotations

from conftest import as_user, bind
from test_water_alerts_s2 import API, app, create  # noqa: F401 (the water app fixture)


def test_fe4_08_a_viewer_without_manage_gets_the_stored_night_window_from_the_status(app):  # noqa: F811
    c, settings = app
    create(c, "sensor.water_a")
    r = c.put(f"{API}/alerts", json={"rules": {"night_from": "22:00", "night_to": "02:00"}})
    assert r.status_code == 200, r.text
    bind(c, settings, "omer", "operator", "installation", "*")
    assert c.get(f"{API}/alerts", headers=as_user("omer")).status_code == 403, "the rules themselves stay water.manage"
    s = c.get(f"{API}/status", headers=as_user("omer")).json()
    assert s["can_view"] is True and s["can_manage"] is False
    assert (s["night_from"], s["night_to"]) == ("22:00", "02:00")


def test_fe4_08_no_window_for_a_caller_who_may_not_see_the_meters(app):  # noqa: F811
    c, settings = app
    s = c.get(f"{API}/status", headers=as_user("nobody")).json()
    assert s["can_view"] is False
    assert s["night_from"] is None and s["night_to"] is None
