"""METERS-EASY-CONNECT-2780, after the independent review: a number a person reads off the face of a meter is raw, and the server multiplies
it by the transformer ratio as it does with every reading it takes itself; without a ratio nothing changes; a meter goes on counting when its
reading sensor is disabled or when it moves to another device."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

import pytest
from ratio_story_2780 import story
from test_meters_easy_connect_2780 import (CONNECT, ENERGY, KW, KWH, UTC, connect, device, found, measurements, modbus, pick, rows, state, tick,  # noqa: F401
                                           used_kwh, w)

from smplwise.services import ha_sync

GOLDEN = Path(__file__).parent / "fixtures" / "meter_ratio_one_2780.json"


def z(at: dt.datetime) -> str:
    return at.isoformat().replace("+00:00", "Z")


def back(w, mid: str, at: dt.datetime) -> None:  # noqa: F811
    with w["db"].connection() as conn:
        conn.execute("UPDATE energy_meters SET created_at = ? WHERE id = ?", (z(at), mid))
        conn.execute("UPDATE energy_meter_epochs SET started_at = ? WHERE meter_id = ?", (z(at), mid))


def now() -> dt.datetime:
    return dt.datetime.now(UTC).replace(second=0, microsecond=0)


@pytest.fixture()
def forty(w):  # noqa: F811
    """A meter behind a 200/5 transformer that showed 1000 for its first five minutes, an hour ago."""
    t0 = now() - dt.timedelta(minutes=60)
    device(w, "dr", "R", {"r_energy": ("Energy", "1000", KWH)})
    mid = connect(w, [pick("sensor.r_energy", "ratio40", ratio=40)])["items"][0]["meter_id"]
    back(w, mid, t0 - dt.timedelta(minutes=5))
    for i in range(5):
        tick(w, t0 + dt.timedelta(minutes=i))
    return mid, t0


def send(w, mid: str, path: str, body: dict, expect: int = 200) -> dict:  # noqa: F811
    r = w["c"].post(f"{ENERGY}/meters/{mid}/{path}", json=body)
    assert r.status_code == expect, r.text
    return r.json()


# ---------------------------------------------------------------- what a person types

def test_the_readings_of_a_replacement_are_what_the_two_meters_show(w, forty):  # noqa: F811
    mid, t0 = forty
    t1 = t0 + dt.timedelta(minutes=10)
    state(w, "sensor.r_energy", "125")  # the new meter is in, and shows 125
    body = {"revision": 1, "at": z(t1), "old_final_reading_kwh": 1000.2, "new_start_reading_kwh": 125}
    pv = send(w, mid, "replace/preview", body)
    assert (pv["final"]["added_kwh"], pv["final"]["last_reading_kwh"], pv["needs_confirm"]) == (8.0, 40000.0, False)
    assert pv["start"] == {"ratio": 40.0, "reading_kwh": 5000.0, "shown_kwh": 5000.0, "added_kwh": 0.0, "old_meter_shown": False}
    m = send(w, mid, "replace", body)
    assert [(e["start_reading_kwh"], e["end_reading_kwh"]) for e in m["epochs"]] == [(None, 40008.0), (5000.0, None)]
    for i in range(11, 60):
        tick(w, t0 + dt.timedelta(minutes=i))
    assert used_kwh(w, mid, t0, now()) == 8.0, "0.2 kWh on the face of the old meter, nothing on the new one"
    [log] = w["c"].get(f"{ENERGY}/meters/{mid}/manual-readings").json()["items"]
    assert (log["typed_value"], log["value_kwh"]) == ("1000.2", 40008.0)


def test_a_start_reading_far_from_what_the_meter_shows_needs_a_yes(w, forty):  # noqa: F811
    mid, t0 = forty
    state(w, "sensor.r_energy", "125")
    body = {"revision": 1, "at": z(t0 + dt.timedelta(minutes=10)), "old_final_reading_kwh": 1000, "new_start_reading_kwh": 0}
    pv = send(w, mid, "replace/preview", body)
    assert pv["needs_confirm"] and [x["code"] for x in pv["warnings"]] == ["start_jump"]
    assert (pv["start"]["reading_kwh"], pv["start"]["shown_kwh"], pv["start"]["added_kwh"]) == (0.0, 5000.0, 5000.0)
    # the same number with the ratio already in it, the mistake that was billed before
    after = send(w, mid, "replace/preview", {**body, "new_start_reading_kwh": 5000})
    assert after["needs_confirm"] and after["start"]["added_kwh"] == -195000.0
    refused = send(w, mid, "replace", body, 409)
    assert refused["code"] == "replacement_needs_confirm"
    send(w, mid, "replace", {**body, "confirm": True})


def test_an_opening_reading_and_a_reading_by_hand_are_multiplied(w, forty):  # noqa: F811
    mid, t0 = forty
    opening = send(w, mid, "manual-readings", {"read_at": z(t0 - dt.timedelta(days=30)), "value": 990, "unit": "kWh", "dry_run": True})["reading"]
    assert (opening["value_kwh"], opening["effect"], opening["effect_reason"]) == (39600.0, "allocation", "head_gap")
    r = send(w, mid, "manual-readings", {"read_at": z(t0 + dt.timedelta(minutes=4)), "value": "1000000", "unit": "Wh"})["reading"]
    assert (r["typed_value"], r["value_kwh"], r["system_kwh"], r["deviation_kwh"]) == ("1000000", 40000.0, 40000.0, 0.0)


def test_a_calibration_anchored_to_a_reading_by_hand_carries_the_ratio(w, forty):  # noqa: F811
    from zoneinfo import ZoneInfo

    mid, t0 = forty
    rid = send(w, mid, "manual-readings", {"read_at": z(t0 + dt.timedelta(minutes=4)), "value": 1000.5, "unit": "kWh"})["reading"]["id"]
    day = (t0 - dt.timedelta(minutes=5)).astimezone(ZoneInfo("Asia/Jerusalem")).date().isoformat()
    c = send(w, mid, "calibrations", {"effective_date": day, "factor": "1", "anchor_reading_id": rid})["calibration"]
    assert c["offset_kwh"] == 20.0, "half a kWh on the face is 20 kWh"


def test_a_reading_of_the_old_meter_keeps_the_old_ratio(w, forty):  # noqa: F811
    mid, t0 = forty
    state(w, "sensor.r_energy", "10")
    send(w, mid, "replace", {"revision": 1, "at": z(t0 + dt.timedelta(minutes=10)), "new_start_reading_kwh": 10, "ratio": 20})
    assert w["c"].get(f"{ENERGY}/meters/{mid}").json()["ratio"] == 20
    assert [r["start_reading_wh"] for r in rows(w, "SELECT start_reading_wh FROM energy_meter_epochs WHERE ended_at IS NULL")] == [200_000]
    read = lambda minute, value: send(w, mid, "manual-readings", {"read_at": z(t0 + dt.timedelta(minutes=minute)), "value": value, "unit": "kWh", "dry_run": True})["reading"]["value_kwh"]  # noqa: E731
    assert (read(4, 1000), read(20, 11)) == (40000.0, 220.0)


def as_before_2_80(told: list) -> list:
    """The answers without the two things that METER-REPLACE-START-2800 added, the two of METER-REPLACE-REFUSED-READING-2810 and the three that a typed reading
    has since METER-OPENING-READING-2830 and OPENING-READING-CORRECTED-2830. All are looked at here: nothing else may differ."""
    starts, offered, left_out, typed = [], [], [], []
    for step in told:
        if step[0] == "POST" and step[1] == "manual-readings":
            typed.append((step[3].pop("explain"), step[3].pop("other_bill"), step[3]["reading"].pop("use") if step[3]["dry_run"] else "saved"))
        if step[1] == "preview" and step[2] == 200:
            starts.append(step[3].pop("start"))
            if step[3]["final"]:  # the first preview has no final reading, and the record keeps that
                left_out.append((step[3]["final"].pop("not_counted_kwh"), step[3]["final"].pop("possible_kwh")))
        for m in [step[3], *step[3].get("items", [])] if len(step) == 4 else []:
            if "new_meter_kwh" in m:
                offered.append(m.pop("new_meter_kwh"))
    assert starts == [{"reading_kwh": 125.25, "shown_kwh": None, "added_kwh": None, "old_meter_shown": True}] * 2
    assert offered and set(offered) == {None}
    assert left_out == [(None, None)]
    # the first two are kept for comparison and count nothing; the opening reading adds 1,000 - 990.1 to the first report
    opening = {"from": "<time>", "to": "<time>", "kwh": 9.9, "typical_daily_kwh": None, "expected_kwh": None, "unusual": False, "divided": False}
    assert typed == [(True, None, None), (True, None, "saved"), (True, None, opening)]
    return told


def test_without_a_ratio_every_answer_is_the_one_of_2_77_but_one(w):  # noqa: F811
    """One number of the record is not repeated, and the record keeps it (METERS-RATIO-2790): the consumption around the replacement. The old meter has a
    calibration of 1.02 and was replaced five minutes into a quarter hour. 2.77 divided that quarter hour by time, so a part of what the old meter counted
    was read without its calibration. By hand, from the numbers on the two meters: 1,002.317 to 1,010.555 on the old one is 8.238 kWh, 125.25 to 126.25 on
    the new one is 1.000, together 9.238.

    METER-REPLACE-START-2800 added two things, and nothing else may differ: a preview says what the source shows, here still a number of the old meter,
    and a meter says the number of a new one, here none.

    METER-REPLACE-REFUSED-READING-2810 added two to the final reading of a preview: what is not counted, and the most that can be. Here the final reading
    is counted, so both are empty.

    A typed reading says since 2.83 what it counts, whether a reason is said when it counts nothing, and which other bill is in its way."""
    record = json.loads(GOLDEN.read_text(encoding="utf-8"))
    [used] = next(answer for _method, path, _status, answer in (x for x in record if len(x) == 4) if path == "consumption")["items"]
    assert (used["wh"], used["kwh"]) == (9194, 9.194)
    used.update(wh=9238, kwh=9.238)
    assert as_before_2_80(story(w["c"], w["db"], w["settings"])) == record


# ---------------------------------------------------------------- the meter goes on counting

@pytest.mark.parametrize("how", ["disabled", "removed"])
def test_a_reading_sensor_that_is_disabled_or_gone_does_not_stop_the_counter(w, how):  # noqa: F811
    t0 = now() - dt.timedelta(minutes=100)
    ref = modbus(w, 1, "apt", energy="1000.0", detail_read=t0.isoformat(), power_read=t0.isoformat())
    mid = connect(w, [pick(ref, "apt 1")])["items"][0]["meter_id"]
    back(w, mid, t0 - dt.timedelta(minutes=5))
    [diag] = [r["source_ref"] for r in rows(w, "SELECT source_ref FROM energy_meter_sensors WHERE role = 'diagnostics'")]
    tick(w, t0)
    with w["db"].connection() as conn:
        if how == "disabled":  # the registry still knows it; a sensor without a registry entry is simply gone
            conn.execute("UPDATE ha_entities SET registry_id = 'reg1' WHERE entity_id = ?", (diag,))
        m = dict(conn.execute("SELECT * FROM ha_entities WHERE entity_id = ?", (diag,)).fetchone())
        ha_sync.state_removed(conn, diag)
        if how == "disabled":
            ha_sync.apply_registry(conn, {diag: {**m, "disabled": 1}})
        assert [tuple(r) for r in conn.execute("SELECT disabled, removed_at IS NULL FROM ha_entities WHERE entity_id = ?", (diag,))] == [
            (1, 1) if how == "disabled" else (0, 0)]
    for i in range(1, 100):
        with w["db"].connection(durable=False) as conn:
            conn.execute("UPDATE ha_entities SET state = ? WHERE entity_id = ?", (str(1000 + 0.5 * i), ref))
        tick(w, t0 + dt.timedelta(minutes=i))
    m = w["c"].get(f"{ENERGY}/meters/{mid}").json()
    assert (m["state"], m["value_kwh"], m["last_report_at"]) == ("reporting", 1049.5, z(t0 + dt.timedelta(minutes=99)))
    assert used_kwh(w, mid, t0, t0 + dt.timedelta(minutes=99)) == 49.5
    shown = measurements(w, mid)[0]
    assert shown["link"]["state"] == "none" and [v["value"] for v in shown["values"] if v["key"] == "energy_import"] == [1049.5]


def test_a_meter_moved_to_another_device_takes_its_measurements_and_goes_on_counting(w):  # noqa: F811
    t0 = now() - dt.timedelta(minutes=100)
    old = modbus(w, 1, "old", energy="1000.0", detail_read=t0.isoformat(), power_read=t0.isoformat())
    mid = connect(w, [pick(old, "apt 1")])["items"][0]["meter_id"]
    back(w, mid, t0 - dt.timedelta(minutes=5))
    for i in range(6):
        tick(w, t0 + dt.timedelta(minutes=i))
    t1 = t0 + dt.timedelta(minutes=8)
    new = modbus(w, 2, "new", energy="0.0", detail_read=t1.isoformat(), power_read=t1.isoformat())
    before = len(rows(w, "SELECT 1 FROM energy_meter_sensors"))
    send(w, mid, "replace", {"revision": 1, "at": z(t1), "new_source_ref": new, "new_start_reading_kwh": 0})
    refs = [r["source_ref"] for r in rows(w, "SELECT source_ref FROM energy_meter_sensors")]
    assert len(refs) == before and all(r.startswith("sensor.q2_") for r in refs)
    for i in range(9, 100):
        at = t0 + dt.timedelta(minutes=i)
        modbus(w, 2, "new", energy=str(round(0.5 * (i - 8), 2)), detail_read=at.isoformat(), power_read=at.isoformat())
        tick(w, at)
    m = w["c"].get(f"{ENERGY}/meters/{mid}").json()
    assert (m["state"], m["value_kwh"]) == ("reporting", 45.5)
    assert used_kwh(w, mid, t1, t0 + dt.timedelta(minutes=99)) == 45.5


def test_a_device_whose_readings_carry_the_ratio_is_not_multiplied_again(w, forty):  # noqa: F811
    mid, t0 = forty
    new = modbus(w, 2, "new", energy="5000.0")
    body = {"revision": 1, "at": z(t0 + dt.timedelta(minutes=10)), "new_source_ref": new, "new_start_reading_kwh": 5000}
    assert send(w, mid, "replace", {**body, "ratio": 40}, 422)["code"] == "ratio_included"
    m = send(w, mid, "replace", body)
    assert (m["ratio"], m["epochs"][-1]["start_reading_kwh"]) == (1.0, 5000.0)


def test_a_meter_that_never_had_measurements_does_not_get_them_by_moving(w):  # noqa: F811
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)})
    r = w["c"].post(f"{ENERGY}/meters", json={"source_ref": "sensor.a_energy", "display_name": "A"}).json()
    back(w, r["id"], now() - dt.timedelta(minutes=60))
    device(w, "d2", "B", {"b_energy": ("Energy", "0", KWH), "b_power": ("Power", "1", KW)})
    send(w, r["id"], "replace", {"revision": 1, "new_source_ref": "sensor.b_energy", "new_start_reading_kwh": 0})
    assert rows(w, "SELECT 1 FROM energy_meter_sensors") == []


# ---------------------------------------------------------------- one main meter is proposed for a building

def mains(w) -> list[str]:  # noqa: F811
    return sorted(i["name"] for i in found(w)["items"] if i["main"])


def test_one_main_meter_is_proposed_and_none_beside_a_main_that_exists(w):  # noqa: F811
    device(w, "d1", "הזנה מזרח", {"m1_energy": ("Energy", "5", KWH)})
    device(w, "d2", "הזנה מערב", {"m2_energy": ("Energy", "5", KWH)})
    device(w, "d3", "מונה ראשי", {"m3_energy": ("Energy", "5", KWH)})
    assert mains(w) == ["מונה ראשי"], "the one that says it is the main, not the feeders behind it"
    connect(w, [pick("sensor.m3_energy", "ראשי", main=True)])
    assert [i["name"] for i in found(w)["items"] if i["main"] and not i["already_meter_id"]] == []
    # a feeder keeps having no place of its own: it is proposed as nothing, not as a floor's meter
    assert all(i["place"] is None for i in found(w)["items"])


def test_a_lone_feeder_is_proposed_as_the_main(w):  # noqa: F811
    device(w, "d1", "הזנה", {"m1_energy": ("Energy", "5", KWH)})
    assert mains(w) == ["הזנה"]


def test_each_building_has_a_main_meter_of_its_own(w):  # noqa: F811
    from smplwise.services import meter_connect, meter_places as mp

    assert [mp.only_a_feeder(n) for n in ("הזנה 3", "feeder B", "הזנה ראשית", "Main feeder", "ראשי שנאי 1", "קומה 2")] == [True, True, False, False, False, False]
    floors = {f: mp.Floor(f, f, 1, b, b) for f, b in (("a1", "A"), ("a2", "A"), ("b1", "B"))}
    from types import SimpleNamespace as N

    def proposed(names: dict[str, str | None], mains: list[tuple[str | None, str | None]]) -> set[str]:
        meters_found = [N(name=n, medium="electricity", refs={n}, counter=N(ref=n), area_id=area) for n, area in names.items()]
        conn = N(execute=lambda sql: [{"floor_id": f, "unit_id": u} for f, u in (mains if "energy_meters" in sql else [])])
        req = N(places=N(places=N(floors=floors, units={"u1": mp.Unit("u1", "1", "office", "a2")})), conn=conn, live={"electricity": {}})
        return meter_connect._proposed_mains(req, meters_found, {"a1": "a1", "b1": "b1"})

    two = {"הזנה א": "a1", "ראשי ב": "b1"}
    assert proposed(two, []) == {"הזנה א", "ראשי ב"}
    assert proposed(two, [("b1", None)]) == {"הזנה א"} and proposed(two, [(None, "u1")]) == {"ראשי ב"}
    assert proposed(two, [(None, None)]) == set() and proposed({**two, "ראשי": None}, []) == {"ראשי ב", "הזנה א"}
