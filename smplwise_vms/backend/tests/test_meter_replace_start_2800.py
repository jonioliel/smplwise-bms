"""METER-REPLACE-START-2800: a meter is replaced only with the start reading a person read off the new one. Until now the reading could be
left out, and the first number the source sent was taken for it - also when that number was still the old meter's. The typed reading is
compared with what the source shows now, for every meter; while the old meter's number is still shown there is nothing to compare with."""
from __future__ import annotations

import datetime as dt

import pytest
from fastapi.testclient import TestClient
from test_meters_easy_connect_2780 import ENERGY, KWH, connect, device, pick, state, tick, used_kwh, w  # noqa: F401
from test_meters_ratio_2780 import back, forty, now, send, z  # noqa: F401
from test_util3_replace_2571 import WAPI, _wbody, water  # noqa: F401

from smplwise.db import Database
from smplwise.services import energy_calibration as ecal
from smplwise.services import energy_store as st


@pytest.fixture()
def plain(w):  # noqa: F811
    """A meter without a transformer that went from 1000 to 1000.4 kWh in five minutes, an hour ago."""
    t0 = now() - dt.timedelta(minutes=60)
    device(w, "dp", "P", {"p_energy": ("Energy", "1000", KWH)})
    mid = connect(w, [pick("sensor.p_energy", "plain")])["items"][0]["meter_id"]
    back(w, mid, t0 - dt.timedelta(minutes=5))
    for i in range(5):
        state(w, "sensor.p_energy", str(1000 + 0.1 * i))
        tick(w, t0 + dt.timedelta(minutes=i))
    return mid, t0


def detail(w, mid: str) -> dict:  # noqa: F811
    r = w["c"].get(f"{ENERGY}/meters/{mid}")
    assert r.status_code == 200, r.text
    return r.json()


# ---------------------------------------------------------------- electricity

@pytest.mark.parametrize("path", ["replace", "replace/preview"])
def test_a_replacement_without_a_start_reading_is_refused(w, plain, path):  # noqa: F811
    mid, t0 = plain
    r = send(w, mid, path, {"revision": 1, "at": z(t0 + dt.timedelta(minutes=10)), "old_final_reading_kwh": 1000.4}, 422)
    assert (r["code"], r["details"]["fields"]) == ("start_reading_required", ["new_start_reading_kwh"])
    m = detail(w, mid)
    assert (m["revision"], len(m["epochs"])) == (1, 1), "nothing changed"


def test_a_start_reading_far_from_what_the_new_meter_shows_needs_a_yes(w, plain):  # noqa: F811
    mid, t0 = plain
    state(w, "sensor.p_energy", "125")
    body = {"revision": 1, "at": z(t0 + dt.timedelta(minutes=10)), "old_final_reading_kwh": 1000.4, "new_start_reading_kwh": 0}
    pv = send(w, mid, "replace/preview", body)
    assert (pv["needs_confirm"], [x["code"] for x in pv["warnings"]]) == (True, ["start_jump"])
    assert pv["start"] == {"ratio": 1.0, "reading_kwh": 0.0, "shown_kwh": 125.0, "added_kwh": 125.0, "old_meter_shown": False}
    assert send(w, mid, "replace/preview", {**body, "new_start_reading_kwh": 1250})["start"]["added_kwh"] == -1125.0
    assert send(w, mid, "replace", body, 409)["code"] == "replacement_needs_confirm"
    right = {**body, "new_start_reading_kwh": 125}
    assert send(w, mid, "replace/preview", right)["needs_confirm"] is False
    send(w, mid, "replace", right)
    for i in range(11, 20):
        state(w, "sensor.p_energy", str(125 + 0.1 * (i - 10)))
        tick(w, t0 + dt.timedelta(minutes=i))
    assert used_kwh(w, mid, t0, now()) == pytest.approx(1.3, abs=0.001), "0.4 on the old meter, 0.9 on the new one"


@pytest.mark.parametrize("final", [1000.4, 1003, None])
def test_while_the_old_number_is_shown_there_is_nothing_to_compare_with(w, plain, final):  # noqa: F811
    """1003: the old meter went on after its last report, and its own last number is still what the source shows."""
    mid, t0 = plain
    body = {"revision": 1, "at": z(t0 + dt.timedelta(minutes=30)), "old_final_reading_kwh": final, "new_start_reading_kwh": 0, "confirm": True}
    start = send(w, mid, "replace/preview", body)["start"]
    assert start == {"ratio": 1.0, "reading_kwh": 0.0, "shown_kwh": None, "added_kwh": None, "old_meter_shown": True}
    send(w, mid, "replace", body)


def test_the_number_of_the_new_meter_is_offered_and_never_the_old_ones(w, plain):  # noqa: F811
    mid, _t0 = plain
    assert detail(w, mid)["new_meter_kwh"] is None, "the old meter"
    state(w, "sensor.p_energy", "1040")  # an hour without readings, at 40 kW: the same meter can have done it
    assert detail(w, mid)["new_meter_kwh"] is None
    for shown in ("12.5", "0", "5000"):
        state(w, "sensor.p_energy", shown)
        assert detail(w, mid)["new_meter_kwh"] == float(shown)
    for broken in ("unavailable", "1e30"):
        state(w, "sensor.p_energy", broken)
        assert detail(w, mid)["new_meter_kwh"] is None


def test_right_after_a_replacement_the_number_of_the_old_meter_is_not_offered(w, plain):  # noqa: F811
    """The source goes on showing 1000.4, which the new meter, begun at 125, cannot have reached: it is still the old one's."""
    mid, t0 = plain
    send(w, mid, "replace", {"revision": 1, "at": z(t0 + dt.timedelta(minutes=10)), "new_start_reading_kwh": 125})
    assert detail(w, mid)["new_meter_kwh"] is None, "in the answer of the replacement and on the card"
    tick(w, t0 + dt.timedelta(minutes=11))
    assert detail(w, mid)["new_meter_kwh"] is None, "and while the old number still arrives"
    for i in (12, 13, 14):
        state(w, "sensor.p_energy", str(125 + 0.1 * (i - 11)))
        tick(w, t0 + dt.timedelta(minutes=i))
    assert detail(w, mid)["new_meter_kwh"] is None
    state(w, "sensor.p_energy", "7")
    assert detail(w, mid)["new_meter_kwh"] == 7.0, "another replacement, once this meter has reported"


@pytest.mark.parametrize("ratio", [80, 20])
def test_the_number_of_the_old_meter_is_known_after_its_ratio_was_corrected(w, forty, ratio):  # noqa: F811
    """METERS-RATIO-2790: a correction leaves the counter on the scale it began with (40 here), and the last reading is kept on that scale."""
    mid, t0 = forty
    back(w, mid, t0 - dt.timedelta(minutes=5))
    day = w["c"].get(f"{ENERGY}/meters/{mid}/ratio").json()["first_date"]
    r = w["c"].post(f"{ENERGY}/meters/{mid}/ratio", json={"revision": detail(w, mid)["revision"], "effective_date": day, "ratio": ratio})
    assert r.status_code == 200, r.text
    assert detail(w, mid)["new_meter_kwh"] is None, "1000 on the face is still this meter's own number"
    body = {"revision": detail(w, mid)["revision"], "old_final_reading_kwh": 1000, "new_start_reading_kwh": 5, "ratio": ratio}
    start = send(w, mid, "replace/preview", body)["start"]
    assert start == {"ratio": ratio, "reading_kwh": 5.0 * ratio, "shown_kwh": None, "added_kwh": None, "old_meter_shown": True}
    state(w, "sensor.r_energy", "7")
    assert detail(w, mid)["new_meter_kwh"] == 7.0
    start = send(w, mid, "replace/preview", body)["start"]
    assert start == {"ratio": ratio, "reading_kwh": 5.0 * ratio, "shown_kwh": 7.0 * ratio, "added_kwh": 2.0 * ratio, "old_meter_shown": False}


def test_nothing_is_offered_before_the_first_reading(w):  # noqa: F811
    device(w, "dn", "N", {"n_energy": ("Energy", "77", KWH)})
    mid = connect(w, [pick("sensor.n_energy", "new")])["items"][0]["meter_id"]
    assert detail(w, mid)["new_meter_kwh"] is None


# ---------------------------------------------------------------- water

def _show(c: TestClient, settings, litres: float) -> None:
    from smplwise.services import ha_sync

    with Database(settings.db_path).connection(durable=False) as conn:
        ha_sync.upsert_state(conn, {"entity_id": "sensor.water_main", "state": str(litres),
                                    "attributes": {"friendly_name": "מים ראשי", "unit_of_measurement": "L", "device_class": "water", "state_class": "total_increasing"}})


@pytest.mark.parametrize("path", ["replace", "replace/preview"])
def test_a_water_replacement_without_a_start_reading_is_refused(water, path):  # noqa: F811
    c, _store, mid, last = water
    body = {k: v for k, v in _wbody(c, mid, last / 1000).items() if k != "new_start_reading_l"}
    r = c.post(f"{WAPI}/meters/{mid}/{path}", json=body)
    assert r.status_code == 422 and (r.json()["code"], r.json()["details"]["fields"]) == ("start_reading_required", ["new_start_reading_l"]), r.text
    assert len(c.get(f"{WAPI}/meters/{mid}").json()["epochs"]) == 1


def test_a_water_start_reading_is_judged_by_what_the_source_shows(water, settings):  # noqa: F811
    c, _store, mid, last = water
    final = last / 1000
    ask = lambda start, **kw: c.post(f"{WAPI}/meters/{mid}/replace/preview", json=_wbody(c, mid, final, new_start_reading_l=start, **kw)).json()  # noqa: E731
    _show(c, settings, final)  # the old meter
    assert c.get(f"{WAPI}/meters/{mid}").json()["new_meter_l"] is None
    pv = ask(0)
    assert (pv["needs_confirm"], pv["start"]) == (False, {"reading_l": 0.0, "shown_l": None, "added_l": None, "old_meter_shown": True})
    _show(c, settings, 2500)  # the new one
    assert c.get(f"{WAPI}/meters/{mid}").json()["new_meter_l"] == 2500.0
    pv = ask(0)
    assert (pv["needs_confirm"], [x["code"] for x in pv["warnings"]]) == (True, ["start_jump"])
    assert pv["start"] == {"reading_l": 0.0, "shown_l": 2500.0, "added_l": 2500.0, "old_meter_shown": False}
    assert ask(25_000)["start"]["added_l"] == -22500.0
    assert ask(2450)["needs_confirm"] is False
    r = c.post(f"{WAPI}/meters/{mid}/replace", json=_wbody(c, mid, final))
    assert r.status_code == 409 and r.json()["code"] == "replacement_needs_confirm", r.text
    assert r.json()["details"]["preview"]["start"]["added_l"] == 2500.0
    r = c.post(f"{WAPI}/meters/{mid}/replace", json=_wbody(c, mid, final, confirm=True))
    assert r.status_code == 200 and len(r.json()["epochs"]) == 2, r.text
    _show(c, settings, final)  # the old meter is shown again: the new one, begun at 0, has not reported
    assert c.get(f"{WAPI}/meters/{mid}").json()["new_meter_l"] is None


# ---------------------------------------------------------------- the rule itself

def _info(ts: int, wh: int) -> st.CursorInfo:
    return st.CursorInfo(ts, wh, ts, wh, False, "e")


@pytest.mark.parametrize("shown,after,old,new", [
    (1_000_000, 60, True, False),        # the same number
    (999_500, 60, True, False),          # within a kWh of it
    (1_020_000, 900, True, False),       # 20 kWh further after 15 minutes at 100 kW
    (1_020_000, 60, False, True),        # the same in one minute: not this meter
    (1_050_000, 3600, False, False),     # 50 kWh further after an hour: it may be this meter, or another
    (1_200_000, 3600, False, True),      # further than the meter can go in an hour
    (0, 60, False, True), (900_000, 3600, False, True),
])
def test_whose_number_is_it(shown, after, old, new):
    info = _info(1_000_000_000, 1_000_000)
    at = 1_000_000_000 + after
    assert ecal.shows_old_meter(shown, info, final=None, max_rate=100, now=at) is old
    assert ecal.shows_new_meter(shown, info, max_rate=100, now=at) is new
    assert ecal.shows_old_meter(shown, info, final=shown + 1000, max_rate=100, now=at) is True, "its final reading"


def test_a_meter_that_never_reported_tells_nothing():
    for info in (None, st.CursorInfo(None, None, None, None, False, None)):
        assert not ecal.shows_old_meter(5, info, final=None, max_rate=100, now=1) and not ecal.shows_new_meter(5, info, max_rate=100, now=1)
    assert not ecal.shows_new_meter(None, _info(1, 1), max_rate=100, now=2)
