"""TURNOVER-HOUR-AND-CARD-2800: a place that passes to the next customer inside a day (docs/changes/TURNOVER-HOUR-AND-CARD-2800.md; the rules:
services/turnover_hour.py; the split of a day on the real readings store: test_bill_hours_2800.py).

Without an hour nothing is different. With one, who leaves has the day up to it and who enters has the rest, the two never hold the place
together, and neither pays for the other. The world is of test_customer_turnover_2780 (17 September 2026, noon; 1 kWh an hour since
1 August); every name and number is invented."""
from __future__ import annotations

import datetime as dt
import json
import re
import uuid
from zoneinfo import ZoneInfo

import pytest
from energy_billing_world import utc
from tenants_gate_world import API
from test_customer_turnover_2780 import NEW, URL, WATER, codes, w, water  # noqa: F401 - the world is a fixture

from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm

NOON = {"starts_on": "2026-09-12", "starts_time": "14:00"}  # 11:00 UTC


def by_id(w, customer: dict) -> dict:  # noqa: F811
    return w.ask("GET", f"{URL}/{customer['id']}")


def record(w, turnover: dict) -> dict:  # noqa: F811
    return json.loads(w.g.rows("SELECT value FROM settings WHERE key = ?", f"customers.turnover.{turnover['id']}")[0]["value"])


def body_of(w, **change) -> dict:  # noqa: F811
    return {**w.body(**{k: v for k, v in change.items() if k not in ("reason", "accept")}), "plan": w.preview(**{k: v for k, v in change.items() if k not in ("reason", "accept")})["plan"],
            "accept_missing": bool(change.get("accept")), "client_request_id": uuid.uuid4().hex, **({"reason": change["reason"]} if "reason" in change else {})}


# ================================================================ without an hour

def test_without_an_hour_nothing_is_different(w):  # noqa: F811
    p, midnight = w.preview(), w.preview(starts_time="00:00")
    assert p == midnight and not {"ends_time", "starts_time", "twice"} & set(p)
    assert not {"to_time", "from_time"} & set(p["accounts"][0]["final"]["period"]) and "typed" not in p["accounts"][0]["meters"][0]
    done = w.save()
    assert not {"ends_at", "starts_at", "ended_before_at", "typed", "reason"} & set(record(w, done)) and not {"ends_time", "starts_time", "reason"} & set(done)
    assert [set(h) & {"starts_time", "ends_time"} for h in by_id(w, w.old)["holdings"] + w.next_card()["holdings"]] == [set(), set()]
    assert w.g.rows("SELECT key FROM settings WHERE key LIKE 'customers.account_hours%'") == []


@pytest.mark.parametrize("change", [{"starts_time": "14:7"}, {"starts_time": "24:00"}, {"starts_time": 14}, {"ends_time": "14:00"}, {"next": None, "starts_on": None, "ends_on": "2026-09-12", "starts_time": "14:00"},
                                    {"ends_on": "2026-09-15"}, {"ends_on": "2026-09-15", "ends_time": "14:00"}, {"ends_on": "2026-09-15", "starts_time": "14:00"},
                                    {"ends_on": "2026-09-15", "ends_time": "14:01", "starts_time": "14:00"}, {"ends_on": "2026-09-16", "ends_time": "10:00", "starts_time": "14:00"},
                                    {"typed": [{"medium": "energy", "meter_id": "m5", "value": "-1"}]}, {"typed": [{"medium": "energy", "meter_id": "m5", "value": "1"}] * 2},
                                    {"typed": [{"medium": "energy", "meter_id": "nobody", "value": "1"}]}])
def test_a_bad_hour_or_reading_is_refused(w, change):  # noqa: F811
    before = w.dump()
    assert w.ask("POST", w.url("/preview"), w.body(**change), expect=422)["code"] == "validation" and w.dump() == before


# ================================================================ a day that is split

def test_the_day_is_split_and_nobody_pays_for_the_other(w):  # noqa: F811
    """12 September at 14:00. Dana: 11 days and 14 hours, 278 kWh x 0.5 = 139.00, VAT 25.02. Noam until the 16th: 10 hours and 4 days, 106 kWh."""
    p = w.preview(**NOON)
    assert p["ready"] is True and (p["ends_on"], p["ends_time"], p["starts_on"], p["starts_time"], p["empty"]) == ("2026-09-12", "14:00", "2026-09-12", "14:00", None)
    [a] = p["accounts"]
    assert a["final"] == {"period": {"from": "2026-09-01", "to": "2026-09-12", "days": 12, "to_time": "14:00"}, "quantity": "278.00", "unit": "kWh", "total": "164.02", "bill_id": None}
    [m] = a["meters"]
    assert m["closing"] == m["opening"] == {"at": "2026-09-12T11:00:00Z", "value": "2022.000", "kind": "reading"} and m["manual"] is None and a["empty"] is None
    assert a["opens"]["first_period_start"] == "2026-09-12"
    done = w.save(**NOON)
    assert (done["ends_on"], done["ends_time"], done["starts_on"], done["starts_time"]) == ("2026-09-12", "14:00", "2026-09-12", "14:00")
    assert done["finals"][0]["period"] == a["final"]["period"]
    new = w.next_card()
    old_stay, new_stay = by_id(w, w.old)["holdings"][0], new["holdings"][0]
    assert (old_stay["ends_on"], old_stay["ends_time"], new_stay["starts_on"], new_stay["starts_time"]) == ("2026-09-12", "14:00", "2026-09-12", "14:00")
    assert (old_stay["running"], new_stay["running"], old_stay["together"], new_stay["together"]) == (False, True, False, False)
    [last] = [b for b in w.bills(w.old) if b["state"] == "draft"]
    last = w.issue(last)
    first = w.issue(w.draft(w.accounts(new)[0]["id"], {"from": "2026-09-12", "to": "2026-09-16"}))
    assert (last["kwh"], first["kwh"]) == ("278.00", "106.00"), "384 hours from the 1st to the 16th"
    assert (last["snapshot"]["period"]["to_time"], first["snapshot"]["period"]["from_time"]) == ("14:00", "14:00")
    assert last["snapshot"]["meters"][0]["end"] == first["snapshot"]["meters"][0]["start"]


def test_the_water_is_split_as_well(w, water):  # noqa: F811
    """20 litres an hour: 278 hours are 5.560 m3, and the 106 after them 2.120."""
    w.save(**NOON)
    new = w.next_card()
    [last] = w.bills(w.old, WATER)
    first = w.draft(w.accounts(new, WATER)[0]["id"], {"from": "2026-09-12", "to": "2026-09-16"}, base=WATER)
    assert (last["m3"], first["m3"]) == ("5.560", "2.120")


def test_hours_that_are_on_nobodys_bill(w):  # noqa: F811
    """Out on the 11th at 14:00 and in on the 13th at 09:00: 43 hours between them."""
    days = {"ends_on": "2026-09-11", "ends_time": "14:00", "starts_on": "2026-09-13", "starts_time": "09:00"}
    p = w.preview(**days)
    empty = {"from": "2026-09-11", "to": "2026-09-13", "days": 3, "from_time": "14:00", "to_time": "09:00"}
    [a] = p["accounts"]
    assert p["empty"] == empty and a["empty"] == {"period": empty, "quantity": "43.00", "unit": "kWh"} and a["final"]["quantity"] == "254.00"
    assert (a["meters"][0]["closing"]["at"], a["meters"][0]["opening"]["at"]) == ("2026-09-11T11:00:00Z", "2026-09-13T06:00:00Z")
    w.save(**days)
    first = w.draft(w.accounts(w.next_card())[0]["id"], {"from": "2026-09-13", "to": "2026-09-16"})
    assert first["kwh"] == "87.00", "15 hours and 3 days"


def test_leaving_at_midnight_is_the_day_before(w):  # noqa: F811
    p = w.preview(ends_on="2026-09-12", ends_time="00:00", starts_on="2026-09-12")
    assert p == w.preview(ends_on="2026-09-11", starts_on="2026-09-12") and p["ends_on"] == "2026-09-11"


def test_a_turnover_of_today_after_its_hour(w):  # noqa: F811
    """Until now it had to wait for the end of the day. The unit is the next customer's from that hour on."""
    later = w.preview(starts_on="2026-09-17", starts_time="12:01")
    assert codes(later["blockers"]) == ["day_not_over"] and "17.09.2026 12:01" in later["blockers"][0]["text"]
    w.save(starts_on="2026-09-17", starts_time="10:00")
    here = w.ask("GET", f"{URL}/units/{w.ids['a5']}")
    assert here["customer"]["name"] == NEW and here["others"] == 0 and here["before"]["id"] == w.old["id"]
    assert [b["kwh"] for b in w.bills(w.old) if b["state"] == "draft"] == ["394.00"], "16 days and 10 hours"


def test_an_account_with_hours_says_what_it_used_until_then(w):  # noqa: F811
    """What is shown without a bill is of his hours too: the period that runs of who entered begins at 14:00."""
    w.save(**NOON)
    status = w.ask("GET", f"{API}/energy/accounts/{w.accounts(w.next_card())[0]['id']}/status")
    assert status["kwh_so_far"] == "118.00", "10 hours, 4 days and the 12 hours of today"
    assert w.ask("GET", f"{API}/energy/accounts/{w.acc['id']}/status")["period"] is None


# ================================================================ the clock is moved

def test_an_hour_that_came_twice_is_asked_about(w):  # noqa: F811
    """25 October 2026: 01:30 came twice, an hour apart."""
    w.meter("m5", "מונה 5", until=utc(2026, 10, 28, 9))
    w.clock.at = utc(2026, 10, 28, 9)
    twice = {"starts_on": "2026-10-25", "starts_time": "01:30"}
    first, second = w.preview(**twice), w.preview(**twice, starts_later=True)
    assert first["twice"] == second["twice"] == ["starts_time"] and first["plan"] != second["plan"]
    at = [p["accounts"][0]["meters"][0]["closing"]["at"] for p in (first, second)]
    assert at == ["2026-10-24T22:30:00Z", "2026-10-24T23:30:00Z"]
    assert "twice" not in w.preview(starts_on="2026-10-25", starts_time="02:30")


def test_an_hour_that_never_was_is_refused(w):  # noqa: F811
    w.clock.at = utc(2027, 3, 28, 9)
    r = w.ask("POST", w.url("/preview"), w.body(starts_on="2027-03-26", starts_time="02:30"), expect=422)
    assert r["details"]["fields"] == ["starts_time"] and "26.03.2027" in r["user_message"]


# ================================================================ what stands in the way

@pytest.mark.parametrize("state, code", [("issued", "billed_after"), ("paid", "paid_after")])
def test_a_bill_of_the_whole_day_stands_in_the_way(w, state, code):  # noqa: F811
    bill = w.issue(w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-12"}))
    if state == "paid":
        w.ask("POST", f"{API}/energy/bills/{bill['id']}/paid", {"row_version": bill["row_version"], "at": "2026-09-13", "before_issue": True, "reference": ""})
    p = w.preview(**NOON)
    assert codes(p["blockers"]) == [code] and "12.09.2026" in p["blockers"][0]["text"]
    assert w.preview(starts_on="2026-09-13")["blockers"] == [], "by midnight it is his day"


def test_a_draft_of_the_whole_day_is_made_again_for_his_part(w):  # noqa: F811
    draft = w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-12"})
    p = w.preview(**NOON)
    assert p["blockers"] == [] and [d["bill_id"] for d in p["accounts"][0]["replaces"]] == [draft["id"]] and p["accounts"][0]["final"]["quantity"] == "278.00"
    before = w.state()
    done = w.save(**NOON, leaving=[])
    assert [b["kwh"] for b in w.bills(w.old) if b["state"] == "draft"] == ["278.00"]
    w.undo(done)
    assert w.state() == before and [b["kwh"] for b in w.bills(w.old) if b["state"] == "draft"] == ["288.00"]


def test_a_day_whose_quarter_hours_were_deleted_is_not_split(w, monkeypatch):  # noqa: F811
    real = w.r.consumption

    def daily_only(mid, a, b):
        if any(x.astimezone(dt.timezone(dt.timedelta(hours=3))).time() != dt.time(0) for x in (a, b)):
            raise ValueError("edge_not_day_aligned")
        return real(mid, a, b)

    monkeypatch.setattr(w.r, "consumption", daily_only)
    p = w.preview(**NOON)
    assert codes(p["blockers"]) == ["hour_not_kept"] and "12.09.2026" in p["blockers"][0]["text"]
    assert w.preview(starts_on="2026-09-13")["blockers"] == []


def test_whoever_left_at_an_hour_is_followed_only_after_it(w):  # noqa: F811
    first = w.save(next=None, starts_on=None, ends_on="2026-09-12", ends_time="14:00", accept=True)
    assert first["ends_time"] == "14:00" and first["starts_on"] is None
    early = {"starts_on": "2026-09-12", "starts_time": "13:59"}
    assert w.ask("POST", w.url("/preview"), w.body(**early), expect=422)["code"] == "validation"
    p = w.preview(starts_on="2026-09-12", starts_time="16:00")
    assert (p["ends_time"], p["starts_time"], p["empty"]) == ("14:00", "16:00", {"from": "2026-09-12", "to": "2026-09-12", "days": 1, "from_time": "14:00", "to_time": "16:00"})
    assert p["accounts"][0]["final"]["bill_id"] == first["finals"][0]["bill_id"] and p["accounts"][0]["empty"]["quantity"] == "2.00"
    second = w.save(starts_on="2026-09-12", starts_time="16:00")
    assert w.next_card()["holdings"][0]["starts_time"] == "16:00"
    w.undo(second)
    assert by_id(w, w.old)["holdings"][0]["ends_time"] == "14:00"
    w.undo(first)
    assert (by_id(w, w.old)["holdings"][0]["ends_on"], "ends_time" in by_id(w, w.old)["holdings"][0]) == (None, False)


def test_a_third_customer_does_not_fit_into_the_day(w):  # noqa: F811
    """The hour lets in only whoever comes after it. A stay of whole days still meets the other two."""
    w.save(**NOON)
    third = {"name": "לקוח שלישי", "holdings": [{"unit_id": w.ids["a5"], "starts_on": "2026-09-12", "ends_on": "2026-09-12"}]}
    assert w.ask("POST", URL, third, expect=409)["code"] == "customer_unit_held"


def test_the_undo_gives_the_day_back(w, water):  # noqa: F811
    before = w.state()
    w.undo(w.save(**NOON, leaving=[]))
    assert w.state() == before


# ================================================================ what a person read on the meter

def typed(value: str, **more) -> dict:
    return {"typed": [{"medium": "energy", "meter_id": "m5", "value": value, **more}]}


def test_a_typed_reading_is_shown_beside_the_measured_one_and_the_bill_follows_the_measurement(w):  # noqa: F811
    """2022 was measured. That day used 24 kWh, so 1% of it is less than 5 kWh, and 5 is what is allowed; exactly 5 still is."""
    exact = w.preview(**NOON, **typed("2022"))
    assert exact["accounts"][0]["meters"][0]["typed"] == {"closing": {"value": "2022.000", "difference": "0.000", "limit": "5.000", "large": False}}
    assert exact["notes"] == [] and exact["missing"] == []
    edge = w.preview(**NOON, **typed("2027"))
    assert edge["ready"] is True and codes(edge["notes"]) == ["reading_compared"] and "2,027" in edge["notes"][0]["text"] and " 5 " in edge["notes"][0]["text"] and ".000" not in edge["notes"][0]["text"]
    assert edge["accounts"][0]["final"] == exact["accounts"][0]["final"]
    done = w.ask("POST", w.url(), body_of(w, **NOON, **typed("2017")), expect=201)
    assert record(w, done)["typed"] == [{"m": "energy", "id": "m5", "side": "closing", "value": "2017.000", "measured": "2022.000", "large": False}] and "reason" not in done


def test_a_reading_that_is_far_needs_a_reason_and_the_server_asks_for_it(w):  # noqa: F811
    far = {**NOON, **typed("2027.001")}
    p = w.preview(**far)
    assert p["ready"] is False and codes(p["missing"]) == ["reading_differs"] and p["accounts"][0]["meters"][0]["typed"]["closing"]["large"] is True
    before = w.dump()
    assert w.ask("POST", w.url(), body_of(w, **far), expect=409)["code"] == "turnover_missing"
    for reason in ({}, {"reason": ""}, {"reason": "   "}):
        r = w.ask("POST", w.url(), {**body_of(w, **far, accept=True), **reason}, expect=409)
        assert r["code"] == "turnover_reason" and codes(r["details"]["missing"]) == ["reading_differs"]
    assert w.dump() == before
    done = w.ask("POST", w.url(), body_of(w, **far, accept=True, reason=" המונה הוחלף "), expect=201)
    assert done["reason"] == record(w, done)["reason"] == "המונה הוחלף"
    new = w.next_card()
    assert "reason" not in w.ask("GET", w.url(customer=new))["items"][0], "it is said on the card of who left"
    assert "המונה הוחלף" not in json.dumps(w.g.rows("SELECT details_json FROM audit_log WHERE action = 'customers.turnover'"), ensure_ascii=False)


def test_a_big_day_allows_one_percent_of_it(w):  # noqa: F811
    """1 MWh an hour: 24,000 kWh that day, so 240 are allowed."""
    w.r.m["m5"].readings.clear()
    w.r.linear("m5", utc(2026, 7, 31, 21), utc(2026, 9, 17, 9), 0, 1_000_000)
    measured = w.preview(**NOON)["accounts"][0]["meters"][0]["closing"]["value"]
    near, far = (str(float(measured) + x) for x in (240, 240.5))
    assert [w.preview(**NOON, **typed(x))["accounts"][0]["meters"][0]["typed"]["closing"]["large"] for x in (near, far)] == [False, True]


def test_the_water_allows_half_a_cubic_metre(w, water):  # noqa: F811
    measured = next(a for a in w.preview(**NOON)["accounts"] if a["medium"] == "water")["meters"][0]["closing"]["value"]
    for more, large in ((0.5, False), (0.501, True)):
        said = {"typed": [{"medium": "water", "meter_id": w.water_meter, "value": f"{float(measured) + more:.3f}"}]}
        a = next(a for a in w.preview(**NOON, **said)["accounts"] if a["medium"] == "water")
        assert a["meters"][0]["typed"]["closing"]["large"] is large


def test_a_water_meter_that_was_replaced_at_the_same_minute(w, water, settings):  # noqa: F811
    """Noon of 17 September is the last reading. At 12:05 both the meter and the customer change: whoever leaves ends with the last number of the old
    meter, whoever enters begins with the first of the new one, and the true number of the old meter needs no reason."""
    w.clock.at = utc(2026, 9, 17, 13)
    at = {"starts_on": "2026-09-17", "starts_time": "12:05"}
    with w.db.connection() as conn:  # the meter was entered by the real clock
        conn.execute("UPDATE water_meter_epochs SET started_at = '2026-07-31T21:00:00Z' WHERE meter_id = ?", (w.water_meter,))
    meter = w.ask("GET", f"{WATER}/meters/{w.water_meter}")
    last = 1_000 + (31 + 16) * 24 * 20 + 12 * 20  # litres; 20 an hour from the midnight of 1 August
    w.ask("POST", f"{WATER}/meters/{w.water_meter}/replace", {"revision": meter["revision"], "at": "2026-09-17T09:05:00Z", "confirm": True,
                                                                "old_final_reading_l": last + 1, "new_start_reading_l": 7_000})
    wm.store_for(settings).apply([st.Sample(w.water_meter, int(utc(2026, 9, 17, 10).timestamp()), 7_020_000, 20000.0)], ZoneInfo("Asia/Jerusalem"))
    said = {"typed": [{"medium": "water", "meter_id": w.water_meter, "side": "closing", "value": f"{(last + 1) / 1000:.3f}"}]}
    [a] = [a for a in w.preview(**at, **said)["accounts"] if a["medium"] == "water"]
    assert (a["meters"][0]["closing"]["value"], a["meters"][0]["opening"]["value"]) == (f"{(last + 1) / 1000:.3f}", "7.000")
    assert a["meters"][0]["typed"]["closing"] == {"value": f"{(last + 1) / 1000:.3f}", "difference": "0.000", "limit": "0.500", "large": False}


@pytest.mark.parametrize("began", [7_000, 9_000_000])
def test_a_water_meter_that_is_replaced_soon_after_the_customer_leaves(w, water, settings, began):  # noqa: F811
    """Noon of 17 September is the last reading. The customer leaves at 12:30, and at 12:50 the meter is replaced without its final reading: both sides
    have the last number that was read on the old meter, and no number between the two meters. Whoever types it needs no reason."""
    w.clock.at = utc(2026, 9, 17, 13)
    with w.db.connection() as conn:  # the meter was entered by the real clock
        conn.execute("UPDATE water_meter_epochs SET started_at = '2026-07-31T21:00:00Z' WHERE meter_id = ?", (w.water_meter,))
    meter = w.ask("GET", f"{WATER}/meters/{w.water_meter}")
    last = f"{(1_000 + (31 + 16) * 24 * 20 + 12 * 20) / 1000:.3f}"  # cubic metres; 20 litres an hour from the midnight of 1 August
    w.ask("POST", f"{WATER}/meters/{w.water_meter}/replace", {"revision": meter["revision"], "at": "2026-09-17T09:50:00Z", "confirm": True, "new_start_reading_l": began})
    wm.store_for(settings).apply([st.Sample(w.water_meter, int(utc(2026, 9, 17, 10).timestamp()), (began + 20) * 1000, 20000.0)], ZoneInfo("Asia/Jerusalem"))
    said = {"typed": [{"medium": "water", "meter_id": w.water_meter, "side": "closing", "value": last}]}
    [a] = [a for a in w.preview(starts_on="2026-09-17", starts_time="12:30", **said)["accounts"] if a["medium"] == "water"]
    [m] = a["meters"]
    assert [(m[side]["value"], m[side]["kind"]) for side in ("closing", "opening")] == [(last, "interpolated")] * 2
    assert m["typed"]["closing"] == {"value": last, "difference": "0.000", "limit": "0.500", "large": False}


def test_the_two_sides_of_empty_hours_are_typed_apart(w):  # noqa: F811
    days = {"ends_on": "2026-09-11", "ends_time": "14:00", "starts_on": "2026-09-13", "starts_time": "09:00"}
    both = {"typed": [{"medium": "energy", "meter_id": "m5", "side": s, "value": v} for s, v in (("closing", "1998"), ("opening", "2060"))]}
    p = w.preview(**days, **both)
    got = p["accounts"][0]["meters"][0]["typed"]
    assert (got["closing"]["difference"], got["opening"]["difference"], got["opening"]["large"]) == ("0.000", "19.000", True)


def test_a_meter_that_was_quiet_at_that_hour_is_split_by_what_was_typed(w):  # noqa: F811
    """It reports once an hour, and he left at 14:30: a reading of the meter then decides how that hour is split, through the manual reading
    that is there already."""
    half = {"starts_on": "2026-09-12", "starts_time": "14:30"}
    [m] = w.preview(**half)["accounts"][0]["meters"]
    assert m["closing"] == {"at": "2026-09-12T11:30:00Z", "value": "2022.500", "kind": "interpolated"}
    assert m["manual"] == {"path": "/energy/meters/m5/manual-readings", "read_at": "2026-09-12T11:30:00Z", "unit": "kWh"}
    w.r.read("m5", utc(2026, 9, 12, 11, 30), 1_000_000 + (42 * 24 + 14) * 1000 + 900)
    p = w.preview(**half)
    assert p["accounts"][0]["final"]["quantity"] == "278.90" and p["accounts"][0]["meters"][0]["manual"] is None


def test_every_sentence_of_the_hour_has_an_english_text_and_assumes_no_gender_and_no_flat(w):  # noqa: F811
    from smplwise.i18n import CATALOGUE

    said = {k: v for k, v in CATALOGUE.items() if k.startswith("turnover_hour.")}
    assert len(said) > 10
    for key, t in said.items():
        assert re.search(r"[A-Za-z0-9]{2}", t["en"]) and not re.search(r"[\u0590-\u05ff]", t["en"]) and not re.search(r"\b(he|she|his|her|him)\b", t["en"], re.I), key
        assert "דירה" not in t["he"], key
    w.ask("PUT", f"{API}/me/prefs", {"ui.lang": "en"})
    p = w.preview(**NOON, **typed("2030"))
    assert "kWh" in p["missing"][0]["text"] and "קוט" not in p["missing"][0]["text"], "the unit is said in the reader's language too"
