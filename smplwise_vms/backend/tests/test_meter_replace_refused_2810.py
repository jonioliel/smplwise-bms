"""METER-REPLACE-REFUSED-READING-2810 (docs/changes/METER-REPLACE-REFUSED-READING-2810.md): the final reading of a replaced meter that is not counted is
said before it is saved, with its amount and its reason, and the bill of that time says it too. Electricity and water, on the real stores.

Invented meters only. The electricity meter has a limit of 10 kW and counts 1 kWh an hour: 994 kWh at midnight, 1,000 at 06:00, and then nothing. At noon
it is replaced, and the new one counts 1 kWh an hour from 0. By hand the day has 6 + 12 = 18 kWh. In the six silent hours the counter accepts up to
10 kW x 6 h x 1.5 = 90 kWh (and 0.05), so a final reading of 1,500 leaves 500 kWh that are not counted."""
from __future__ import annotations

import datetime as dt
import json
import time
import uuid
from types import SimpleNamespace

import pytest
from meter_control_world import ENERGY, rows
from test_bill_same_days_2800 import _water_issue
from test_meter_false_reading_2790 import T0, Field, codes
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture
from test_water_billing_s3 import API as WATER
from test_water_billing_s3 import TZ, account, app, local  # noqa: F401 - `app` is the fixture
from test_water_billing_s3 import W as LITRES
from test_water_billing_s3 import setup_billing as water_world

from smplwise.db import Database
from smplwise.services import energy_billing as eb
from smplwise.services import energy_provider, energy_store, ha_sync, meter_ratio, water_billing, water_sampler
from smplwise.services import water_meters as wm
from smplwise.services.energy_store import Sample

HOUR = 3600
SIX, NOON, MIDNIGHT = T0 + 6 * HOUR, T0 + 12 * HOUR, T0 + 24 * HOUR


def iso(ts: int) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class Swap(Field):
    ratio = 1.0

    def __init__(self, w, monkeypatch):  # noqa: F811
        super().__init__(w, monkeypatch)
        from smplwise.routers import energy_meters as em

        world = self

        class Clock(dt.datetime):
            @classmethod
            def now(cls, tz=None):
                return cls.fromtimestamp(world.at.timestamp(), tz)

        monkeypatch.setattr(em, "dt", SimpleNamespace(**{**vars(dt), "datetime": Clock}))
        self.mid = self.meter[1]
        with self.db.connection() as conn:
            conn.execute("UPDATE energy_meters SET created_at = '2026-11-01T00:00:00Z', max_kw = 10 WHERE id = ?", (self.mid,))
            conn.execute("UPDATE energy_meter_epochs SET started_at = '2026-11-01T00:00:00Z' WHERE meter_id = ?", (self.mid,))

    @property
    def store(self):  # noqa: ANN201
        return energy_store.store_for(self.settings)

    def feed(self, *points: tuple[int, float]) -> None:
        """(when, kWh the counter has)."""
        for ts, kwh in points:
            self.store.apply([Sample(self.mid, ts, round(kwh * 1000), 10.0 * self.ratio)], TZ)

    def six_hours(self) -> None:
        self.feed(*((T0 + h * HOUR, 994 + h) for h in range(7)))
        self.at = dt.datetime.fromtimestamp(NOON, dt.timezone.utc)

    def ask(self, final: float, path: str = "replace", expect: int = 200, **more) -> dict:
        """The source still shows the number of the old meter, the one that is typed."""
        self.put(1, energy=str(final))
        body = {"revision": self.get(f"{ENERGY}/meters/{self.mid}")["revision"], "old_final_reading_kwh": final, "new_start_reading_kwh": 0, **more}
        r = self.c.post(f"{ENERGY}/meters/{self.mid}/{path}", json=body)
        assert r.status_code == expect, r.text
        return r.json()

    def preview(self, final: float) -> dict:
        return self.ask(final, "replace/preview")

    def goes_on(self, start: int = NOON, hours: int = 13) -> None:
        """The new meter, from 0."""
        self.feed(*((start + h * HOUR, h) for h in range(1, hours + 1)))
        self.at = dt.datetime.fromtimestamp(start + hours * HOUR, dt.timezone.utc)

    def told(self, bill: dict) -> list[dict]:
        return [n for n in bill["snapshot"]["notes"] if n["code"] == "final_not_counted"]

    def before(self, bill: dict) -> dict:
        return self.get(f"{ENERGY}/bills/{bill['id']}/before-issue")


@pytest.fixture()
def swap(w, monkeypatch):  # noqa: F811
    return Swap(w, monkeypatch)


# ---------------------------------------------------------------- before it is saved

def test_it_is_said_before_it_is_saved_with_the_amount_and_the_reason(swap):
    swap.six_hours()
    pv = swap.preview(1500)
    assert pv["needs_confirm"] is True and [x["code"] for x in pv["warnings"]] == ["final_not_counted"]
    f = pv["final"]
    assert (f["effect"], f["reason"], f["last_reading_kwh"], f["added_kwh"]) == ("record", "implausible", 1000.0, 0.0)
    assert (f["not_counted_kwh"], f["possible_kwh"], f["from"]) == (500.0, 90.05, iso(SIX))


def test_nothing_is_saved_without_a_yes(swap):
    swap.six_hours()
    before = swap.get(f"{ENERGY}/meters/{swap.mid}")
    r = swap.ask(1500, expect=409)
    assert r["code"] == "replacement_needs_confirm" and "לא תיספר" in r["user_message"] and r["details"]["preview"]["final"]["not_counted_kwh"] == 500.0
    after = swap.get(f"{ENERGY}/meters/{swap.mid}")
    assert (after["revision"], after["epochs"]) == (before["revision"], before["epochs"])
    assert rows(swap.w, "SELECT id FROM energy_meter_manual_readings WHERE meter_id = ?", swap.mid) == []


def test_a_yes_is_only_for_what_was_shown(swap):
    """The dialog showed that the reading is far from the usual, and was confirmed; meanwhile it became one that is not counted."""
    swap.six_hours()
    r = swap.ask(1500, expect=409, confirm=True, seen=["outlier"])
    assert r["code"] == "replacement_needs_confirm" and [x["code"] for x in r["details"]["preview"]["warnings"]] == ["final_not_counted"]
    assert rows(swap.w, "SELECT id FROM energy_meter_manual_readings WHERE meter_id = ?", swap.mid) == []
    swap.ask(1500, confirm=True, seen=["outlier", "final_not_counted"])
    assert len(rows(swap.w, "SELECT id FROM energy_meter_manual_readings WHERE meter_id = ?", swap.mid)) == 1


def test_a_final_reading_that_can_be_counted_is_counted_as_before(swap):
    swap.six_hours()
    pv = swap.preview(1090)
    assert (pv["needs_confirm"], pv["final"]["effect"], pv["final"]["added_kwh"], pv["final"]["not_counted_kwh"]) == (False, "allocation", 90.0, None)
    account_id = swap.account()
    swap.ask(1090)
    swap.goes_on()
    bill = swap.bill(account_id, 1)
    assert float(bill["kwh"]) == 6 + 90 + 12 and "final_not_counted" not in codes(bill)


def test_with_the_right_limit_it_is_counted(swap):
    """What the dialog advises: the limit first, and then the replacement."""
    swap.six_hours()
    m = swap.get(f"{ENERGY}/meters/{swap.mid}")
    assert swap.c.patch(f"{ENERGY}/meters/{swap.mid}", json={"revision": m["revision"], "max_kw": 100}).status_code == 200
    pv = swap.preview(1500)
    assert (pv["final"]["effect"], pv["final"]["added_kwh"]) == ("allocation", 500.0)


# ---------------------------------------------------------------- the bill

def test_the_bill_has_the_day_the_amount_and_the_reason_and_does_not_wait(swap):
    account_id = swap.account()
    swap.six_hours()
    swap.ask(1500, confirm=True)
    swap.goes_on()
    bill = swap.bill(account_id, 1)
    assert float(bill["kwh"]) == 18.0, "6 on the old meter and 12 on the new one"
    [n] = swap.told(bill)
    assert (n["meter_id"], n["at"]) == (swap.mid, iso(NOON - 1))
    assert n["text_he"] == "בהחלפת המונה M ב-01.12.2026 לא נספרו ולא חויבו 500.00 קוט״ש: הקריאה הסופית הייתה מעל מה שהמונה יכול למדוד."
    [en] = [x["text"] for x in eb.note_texts([n], "en")]
    assert en == "When meter M was replaced on 01.12.2026, 500.00 kWh were not counted and not billed: the final reading was above what the meter can measure."
    assert "reading_difference" not in codes(bill)
    said = swap.before(bill)
    assert (said["revision"], said["reason_required"], said["readings"], bill["waits_for"]) == (None, False, [], None)
    assert [(s["kind"], s["day"], s["amount"]) for s in said["small"]] == [("final_above_limit", "2026-12-01", "500.00")]
    issued = swap.issue(bill)
    assert swap.told(issued) == [n]
    assert swap.told(swap.bill(account_id, 2)) == [], "said once"


def test_a_reading_of_an_unclear_counter_is_said_too(swap):
    """At 07:00 the counter jumped to 1,400, more than it can measure, and nothing came after it: the last accepted reading is 1,000."""
    account_id = swap.account()
    swap.six_hours()
    swap.feed((SIX + HOUR, 1400))
    pv = swap.preview(1400.5)
    assert (pv["needs_confirm"], pv["final"]["reason"], pv["final"]["not_counted_kwh"], pv["final"]["possible_kwh"]) == (True, "counter_events", 400.5, None)
    swap.ask(1400.5, expect=409)
    swap.ask(1400.5, confirm=True)
    swap.goes_on()
    bill = swap.bill(account_id, 1)
    [n] = swap.told(bill)
    assert float(bill["kwh"]) == 18.0
    assert n["text_he"] == "בהחלפת המונה M ב-01.12.2026 לא נספרו ולא חויבו 400.50 קוט״ש: הקריאה האחרונה לפני ההחלפה לא הייתה ברורה."
    said = swap.before(bill)
    assert (said["revision"], [s["kind"] for s in said["small"]]) == (None, ["final_unclear"])


def test_a_reading_lower_than_the_last_one_needs_a_yes_and_is_no_note(swap):
    account_id = swap.account()
    swap.six_hours()
    pv = swap.preview(900)
    assert (pv["needs_confirm"], [x["code"] for x in pv["warnings"]], pv["final"]["reason"]) == (True, ["final_not_counted"], "below_counter")
    assert pv["final"]["not_counted_kwh"] is None
    swap.ask(900, expect=409)
    swap.ask(900, confirm=True)
    swap.goes_on()
    bill = swap.bill(account_id, 1)
    assert float(bill["kwh"]) == 18.0 and swap.told(bill) == [] and swap.before(bill)["small"] == []


def test_a_meter_that_never_reported_needs_a_yes_and_has_no_amount(swap):
    swap.at = dt.datetime.fromtimestamp(NOON, dt.timezone.utc)
    pv = swap.preview(1500)
    assert (pv["needs_confirm"], pv["final"]["reason"], pv["final"]["not_counted_kwh"]) == (True, "no_counter_data", None)
    swap.ask(1500, expect=409)
    account_id = swap.account()
    swap.ask(1500, confirm=True)
    swap.goes_on()
    assert swap.told(swap.bill(account_id, 1)) == []


def test_the_last_number_itself_needs_nothing(swap):
    """The counter jumped and is not clear, and the person typed the last number that was counted: nothing is left out."""
    swap.six_hours()
    swap.feed((SIX + HOUR, 1400))
    pv = swap.preview(1000)
    assert (pv["needs_confirm"], pv["warnings"], pv["final"]["effect"]) == (False, [], "record")
    account_id = swap.account()
    swap.ask(1000)
    swap.goes_on()
    assert swap.told(swap.bill(account_id, 1)) == []


def test_a_replacement_from_before_the_upgrade_is_in_a_new_draft_and_not_in_an_issued_bill(swap):
    """An older version kept such a reading in silence, with the same numbers beside it."""
    account_id = swap.account()
    swap.six_hours()
    swap.feed((SIX + HOUR, 1400))
    swap.ask(1400.5, confirm=True)
    [r] = rows(swap.w, "SELECT effect, effect_reason, counter_wh, system_raw_wh FROM energy_meter_manual_readings WHERE meter_id = ?", swap.mid)
    assert dict(r) == {"effect": "record", "effect_reason": "replacement_kept", "counter_wh": 1_400_500, "system_raw_wh": 1_000_000}, "what 2.79 writes"
    swap.goes_on()
    old = swap.issue(swap.bill(account_id, 1))
    with swap.db.connection() as conn:  # the paper as it was issued then: without the note
        s = json.loads(conn.execute("SELECT snapshot_json FROM energy_bills WHERE id = ?", (old["id"],)).fetchone()[0])
        s["notes"] = [n for n in s["notes"] if n["code"] != "final_not_counted"]
        conn.execute("UPDATE energy_bills SET snapshot_json = ? WHERE id = ?", (json.dumps(s, ensure_ascii=False), old["id"]))
    other = swap.c.get(f"{ENERGY}/accounts/{account_id}").json()
    r = swap.c.post(f"{ENERGY}/accounts", json={"name": "B", "customer_id": other["customer"]["id"], "formula": {"text": "[M]"}, "tariff_id": other["tariff"]["id"], "period_months": 1,
                                                "period_anchor_day": 1, "first_period_start": "2026-12-01", "auto_mode": "off"})
    assert r.status_code == 201, r.text
    [n] = swap.told(swap.bill(r.json()["id"], 1))
    assert "400.50" in n["text_he"]
    assert swap.told(swap.get(f"{ENERGY}/bills/{old['id']}")) == []


def test_a_reading_that_was_taken_back_is_not_said_any_more(swap):
    account_id = swap.account()
    swap.six_hours()
    swap.ask(1500, confirm=True)
    swap.goes_on()
    issued = swap.issue(swap.bill(account_id, 1))
    [r] = swap.get(f"{ENERGY}/meters/{swap.mid}/manual-readings")["items"]
    assert (r["effect"], r["effect_reason"], r["can_undo"]) == ("record", "replacement_above_limit", True) and "לא נספר" in r["message"]
    assert swap.c.post(f"{ENERGY}/meters/{swap.mid}/manual-readings/{r['id']}/undo", json={}).status_code == 200
    with swap.db.connection(mode="read") as conn:
        p = energy_provider.EnergyProvider(conn, swap.store)
        at = lambda ts: dt.datetime.fromtimestamp(ts, dt.timezone.utc)  # noqa: E731
        assert p.finals_not_counted(swap.mid, at(T0), at(MIDNIGHT)) == []
    assert len(swap.told(swap.get(f"{ENERGY}/bills/{issued['id']}"))) == 1, "an issued bill does not change"


def test_the_reading_at_the_end_of_a_period_is_the_one_that_was_counted(swap):
    """The meter is silent from 18:00 of the first day, and is replaced at 10:00 of the second one: nothing between the two readings was counted, so the first
    bill ends with the last reading, and the note is in the second."""
    account_id = swap.account()
    swap.feed(*((T0 + h * HOUR, 994 + h) for h in range(19)))
    ten = MIDNIGHT + 10 * HOUR
    swap.at = dt.datetime.fromtimestamp(ten, dt.timezone.utc)
    swap.ask(1600, confirm=True)
    swap.goes_on(ten, 15)
    first = swap.bill(account_id, 1)
    [m] = first["snapshot"]["meters"]
    assert (float(first["kwh"]), m["start"]["reading_kwh"], m["end"]["reading_kwh"]) == (18.0, "994.000", "1012.000")
    assert "reading_difference" not in codes(first) and swap.told(first) == []
    second = swap.bill(account_id, 2)
    assert float(second["kwh"]) == 14.0 and [n["text_he"].split("חויבו ")[1].split(" ")[0] for n in swap.told(second)] == ["588.00"]


def test_the_hours_that_were_not_counted_are_no_gap_whose_energy_was_spread(swap):
    """A tariff by hours tells of energy that was divided by time; here there is none."""
    swap.six_hours()
    swap.ask(1500, confirm=True)
    swap.goes_on()
    at = lambda ts: dt.datetime.fromtimestamp(ts, dt.timezone.utc)  # noqa: E731
    with swap.db.connection(mode="read") as conn:
        gaps = energy_provider.EnergyProvider(conn, swap.store).reporting_gaps(swap.mid, at(T0), at(MIDNIGHT), dt.timedelta(hours=2))
    assert gaps == []


def test_the_amount_is_energy_also_behind_a_transformer(swap):
    """200/5: the face of the meter goes from 25 to 37.5, and that is 1,000 and 1,500 kWh."""
    swap.ratio = 40.0
    with swap.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET ratio = 40, max_kw = 10 WHERE id = ?", (swap.mid,))
    account_id = swap.account()
    swap.six_hours()
    pv = swap.preview(37.5)
    assert (pv["final"]["last_reading_kwh"], pv["final"]["not_counted_kwh"]) == (1000.0, 500.0)
    swap.ask(37.5, confirm=True)
    swap.goes_on()
    [n] = swap.told(swap.bill(account_id, 1))
    assert "500.00" in n["text_he"]
    with swap.db.connection(mode="read") as conn:
        assert meter_ratio.line(conn, swap.mid).at(NOON - 1).ratio == 40


# ---------------------------------------------------------------- water

@pytest.fixture()
def tap(app, monkeypatch):  # noqa: F811
    """The meter of the apartment counts 50 litres an hour in September, and until 10.10.2026 06:00; its limit is 100 litres an hour."""
    c, settings = app
    ids = water_world(c, settings)
    acc = account(c, ids, "דירה 12", {"m": ids["apt"]})
    store, mid = wm.store_for(settings), ids["apt"]
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = 100, created_at = '2026-08-01T00:00:00Z' WHERE id = ?", (mid,))
        conn.execute("UPDATE water_meter_epochs SET started_at = '2026-08-01T00:00:00Z' WHERE meter_id = ?", (mid,))
    last = local(10, 10, 6)
    for ts in range(local(10, 1) + HOUR, last + 1, HOUR):
        store.apply([Sample(mid, ts, 1_000_000 + (ts - local(9, 1)) // HOUR * 50_000, 100.0)], TZ)
    litres = (1_000_000 + (last - local(9, 1)) // HOUR * 50_000) / 1000

    def ask(final: float, path: str = "replace", expect: int = 200, **more) -> dict:
        with Database(settings.db_path).connection() as conn:
            ha_sync.upsert_state(conn, {"entity_id": "sensor.water_apt", "state": str(final), "attributes": {"friendly_name": "מים apt", **LITRES}})
        body = {"revision": c.get(f"{WATER}/meters/{mid}").json()["revision"], "at": iso(last + 6 * HOUR), "old_final_reading_l": final, "new_start_reading_l": 0, **more}
        r = c.post(f"{WATER}/meters/{mid}/{path}", json=body)
        assert r.status_code == expect, r.text
        return r.json()

    def bill() -> dict:
        for h in range(1, 40):
            store.apply([Sample(mid, last + 6 * HOUR + h * HOUR, h * 50_000, 100.0)], TZ)
        r = c.post(f"{WATER}/accounts/{acc['id']}/bills", json={"period": {"from": "2026-10-01", "to": "2026-10-10"}, "client_request_id": uuid.uuid4().hex})
        assert r.status_code == 201, r.text
        return r.json()

    return SimpleNamespace(c=c, settings=settings, mid=mid, litres=litres, ask=ask, bill=bill, store=store, last=last, monkeypatch=monkeypatch)


def told(bill: dict) -> list[dict]:
    return [n for n in bill["snapshot"]["notes"] if n["code"] == "final_not_counted"]


def test_water_above_the_limit_is_said_and_is_on_the_bill(tap):
    """By hand: 222 hours on the old meter and 12 on the new one, 50 litres each, are 11.7 m3. In six hours up to 100 x 6 x 1.5 = 900 litres (and 20)."""
    pv = tap.ask(tap.litres + 5000, "replace/preview")
    assert (pv["needs_confirm"], [x["code"] for x in pv["warnings"]]) == (True, ["final_not_counted"])
    f = pv["final"]
    assert (f["effect"], f["reason"], f["added_l"], f["not_counted_l"], f["possible_l"]) == ("record", "implausible", 0.0, 5000.0, 920.0)
    r = tap.ask(tap.litres + 5000, expect=409)
    assert r["code"] == "replacement_needs_confirm" and "לא תיספר" in r["user_message"] and "not be counted" in r["details"]["message_en"]
    tap.ask(tap.litres + 5000, confirm=True)
    bill = tap.bill()
    assert bill["snapshot"]["totals"]["m3"] == "11.700"
    [n] = told(bill)
    assert n["text_he"] == "בהחלפת המונה מים apt ב-10.10.2026 לא נספרו ולא חויבו 5.000 מ״ק: הקריאה הסופית הייתה מעל מה שהמונה יכול למדוד."
    said = tap.c.get(f"{WATER}/bills/{bill['id']}/before-issue").json()
    assert said["revision"] is None and [(s["kind"], s["day"], s["amount"]) for s in said["small"]] == [("final_above_limit", "2026-10-10", "5.000")]
    issued = _water_issue(tap.c, bill)
    assert issued.status_code == 200 and told(issued.json()) == [n]


def test_a_yes_for_water_is_only_for_what_was_shown(tap):
    r = tap.ask(tap.litres + 5000, expect=409, confirm=True, seen=["outlier"])
    assert "לא תיספר" in r["user_message"] and tap.c.get(f"{WATER}/meters/{tap.mid}/manual-readings").json()["items"] == []
    tap.ask(tap.litres + 5000, confirm=True, seen=["final_not_counted"])


def test_water_below_the_last_reading_needs_a_yes_and_is_no_note(tap):
    pv = tap.ask(tap.litres - 100, "replace/preview")
    assert (pv["needs_confirm"], pv["final"]["reason"], pv["final"]["not_counted_l"]) == (True, "below_counter", None)
    tap.ask(tap.litres - 100, expect=409)
    tap.ask(tap.litres - 100, confirm=True)
    assert told(tap.bill()) == []


def test_water_keeps_what_the_amount_is_known_by(tap):
    """The two readings beside such a replacement stay when the others are deleted, and do not say that the days before them were all kept."""
    tap.ask(tap.litres + 5000, confirm=True)
    draft = tap.bill()
    assert tap.c.put(f"{WATER}/settings", json={"water.raw_retention_days": 7}).status_code == 200
    now = local(10, 23)
    out = water_sampler.retention(Database(tap.settings.db_path), tap.settings, now=now)
    assert out["removed"]["readings"] > 100
    assert tap.store.kept_from(tap.mid, now - 7 * 86400) is None
    r = tap.c.post(f"{WATER}/bills/{draft['id']}/recalculate", json={"row_version": draft["row_version"]})
    assert r.status_code == 200, r.text
    assert ["5.000" in n["text_he"] for n in told(r.json())] == [True]


def test_water_whose_readings_are_gone_is_said_without_an_amount(tap):
    """As after a restore, which brings back the days and not the readings."""
    tap.ask(tap.litres + 5000, confirm=True)
    with tap.store.db.connection() as conn:
        conn.execute("DELETE FROM readings WHERE ts <= ?", (tap.last,))
    with Database(tap.settings.db_path).connection(mode="read") as conn:
        p = water_billing.WaterReadings(conn, tap.store, now=time.time())
        [f] = p.finals_not_counted(tap.mid, dt.datetime.fromtimestamp(local(10, 1), dt.timezone.utc), dt.datetime.fromtimestamp(local(10, 11), dt.timezone.utc))
    assert (f.wh, f.above_limit) == (None, True)
    [n] = told(tap.bill())
    assert n["text_he"] == "בהחלפת המונה מים apt ב-10.10.2026 הקריאה הסופית לא נספרה ולא חויבה: היא הייתה מעל מה שהמונה יכול למדוד."
