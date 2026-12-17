"""TENANTS-ANSWERS-B-2690 Q31 (owner 16.12: the recommendation kept, as settings): the thresholds of the alarm statistics' "needs a
look" detector are settings of the live incident module - at least `incident.stats.look_min` false alarms or faults (default 3) and
at least `incident.stats.look_share` percent of the rated alarms (default 50). The statistics answer carries the thresholds in use,
so the screen shows the numbers of the setting. Fakes only."""
from __future__ import annotations

from test_alarm_stats_2670 import GATE, ago, w  # noqa: F401

from smplwise.services import incidents as svc


def put(w, values: dict, expect: int = 200) -> dict:
    r = w.c.put("/api/v1/incidents/settings", json={"settings": values})
    assert r.status_code == expect, r.text
    return r.json()


def three_of_five(w) -> None:
    for i in range(3):
        w.put(ago(days=i + 1), cls="false_alarm", detector=GATE, seen_s=60, close_s=600)
    for i in range(2):
        w.put(ago(days=i + 5), cls="real", detector=GATE, seen_s=60, close_s=600)


def test_the_thresholds_are_settings_with_the_owners_defaults(w):
    assert svc.SETTINGS["incident.stats.look_min"][1] == 3 and svc.SETTINGS["incident.stats.look_share"][1] == 50
    w.on()
    w.since(ago(days=60))
    three_of_five(w)
    s = w.stats()
    assert s["rule"] == {"min": 3, "share": 50}
    assert s["detectors"][0]["look"] is True, "3 of 5 rated: at least 3 and at least half"


def test_the_screen_follows_the_settings(w):
    w.on()
    w.since(ago(days=60))
    three_of_five(w)
    put(w, {"incident.stats.look_min": 4})
    s = w.stats()
    assert s["rule"] == {"min": 4, "share": 50} and s["detectors"][0]["look"] is False
    assert s["advice"]["state"] == "fine", "5 rated alarms reach the new minimum: there is enough to say it is fine"
    put(w, {"incident.stats.look_min": 3, "incident.stats.look_share": 70})
    s = w.stats()
    assert s["rule"] == {"min": 3, "share": 70} and s["detectors"][0]["look"] is False, "3 of 5 is 60 percent"


def test_the_settings_hold_their_bounds(w):
    for bad in ({"incident.stats.look_min": 0}, {"incident.stats.look_share": 101}, {"incident.stats.look_share": "half"}):
        put(w, bad, expect=422)
    bounds = w.c.get("/api/v1/incidents/settings").json()["bounds"]
    assert bounds["incident.stats.look_min"] == {"kind": "int", "min": 1, "max": 50, "default": 3}
    assert bounds["incident.stats.look_share"] == {"kind": "int", "min": 1, "max": 100, "default": 50}
