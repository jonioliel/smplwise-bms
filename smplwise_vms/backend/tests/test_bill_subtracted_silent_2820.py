"""BILL-SUBTRACTED-SILENT-2820: a formula takes a meter off ("the main meter less the tenant's"), and that meter does not report until the end of the bill. What it
measures after its last report is not taken off, so the bill may be too high. Nobody guesses how much: no amount changes. The bill says so, an automatic one
waits for a person, and whoever issues it by hand approves it with a reason.

Counted in hours of use, by hand: the main meter uses 1 an hour (10 kWh, or 80 L), and the meter that is taken off 0.4 of the unit of `World.text`, so
240 hours of the main one are 240 less 96, 144. October 1st at 00:00 is hour 0. The first bill has the hours 0 to 240, and the second 240 to 480."""
from __future__ import annotations

import datetime as dt
import json
import uuid

import pytest
from bill_ratio_story_2790 import account as energy_account
from test_bill_removed_and_back_2800 import FIRST, SECOND, TZ, World, energy_app, water_app, world  # noqa: F401 - fixtures
from test_bill_same_days_2800 import _backdate, _notices
from test_elec_climb_hold_2810 import SETTINGS
from test_energy_store import add_meter
from test_energy_tou_billing import definition
from test_meter_catch_up_hold_2820 import choose
from test_meter_catch_up_setting_2820 import printed
from test_water_billing_s3 import account as water_account

from smplwise.services import before_issue, energy_notify, notify_policy_en
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb
from smplwise.services import water_settings as ws

NOW = dt.datetime(2026, 11, 1, 9, tzinfo=dt.timezone.utc)
SHARE = 0.4
KIND, OPENING, WAITS = "subtracted_silent", "subtracted_opening", "meter_silent"
HIGH = "לכן ייתכן שהחשבון גבוה מדי."
NEXT = "בחשבון הבא"
WATER_SETTINGS = "/api/v1/infra/water/settings"


def less(w: World, main: str, other: str, name: str, **kw) -> str:  # noqa: F811
    """An account of `main` less `other`."""
    ast = {"op": "-", "args": [{"m": main}, {"m": other}]}
    if w.q == "m3":
        return water_account(w.c, w.ids, name, ast, **kw)["id"]
    return energy_account(w.c, name, "[feeder] - [tenant]", kw.get("tariff_id", w.tariff))


@pytest.fixture()
def pair(world):  # noqa: F811
    """`world` with a second meter, `off`, that the formula of its account takes off."""
    if world.q == "m3":
        world.off_id, world.off_hour, world.off_base = world.ids["garden"], 20_000, 1_000_000 + 720 * 20_000
        with world.db.connection() as conn:
            conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (world.limit, world.off_id))
    else:
        world.off_id, world.off_hour, world.off_base = add_meter(world.db, "tenant"), 4_000, 500_000_000
    world.aid = less(world, world.mid, world.off_id, "less the tenant")
    return world


@pytest.fixture()
def fresh(pair):
    """`pair`, and the meter that is taken off is new: there is no reading of it at all."""
    if pair.q == "m3":  # the garden of the water world has readings of September
        from test_water_billing_s3 import SENSORS, meter

        from smplwise.services import ha_sync

        with pair.db.connection() as conn:
            ha_sync.upsert_state(conn, {"entity_id": "sensor.water_boiler", "state": "1000", "attributes": {"friendly_name": "water boiler", **SENSORS["sensor.water_main"][2]}})
        pair.off_id = meter(pair.c, "sensor.water_boiler", kind="sub")
        with pair.db.connection() as conn:
            conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (pair.limit, pair.off_id))
        pair.aid = less(pair, pair.mid, pair.off_id, "less a new meter")
    return pair


def feed(w, first: int, last: int, off: tuple[int, int] | None = None, share: float = 1) -> None:
    """A reading an hour of the main meter, and of the other one in the hours `off`."""
    def give(mid: str, base: int, hour: float, a: int, b: int) -> None:
        w.store.apply([st.Sample(mid, w.start + h * 3600, base + round(h * hour), w.limit) for h in range(a, b + 1)], TZ)

    give(w.mid, w.base, w.hour, first, last)
    if off:
        give(w.off_id, w.off_base, w.off_hour * share, *off)


def silent(w, since: int = 100, last: int = 264) -> None:
    feed(w, w.at + 1, last, (w.at + 1, since))


def tell_customer(w, tell: bool) -> None:
    w.ok(w.c.put(SETTINGS if w.q == "kwh" else WATER_SETTINGS, json={"silent": {"tell": tell}} if w.q == "kwh" else {ws.TELL_SILENT: tell}))


def told(bill: dict, code: str = "meter_not_reporting") -> list[str]:
    return [n["text_he"] for n in bill["notes"] if n["code"] == code]


def post(w, bill: dict, **body):
    return w.c.post(f"{w.api}/bills/{bill['id']}/issue", json={"row_version": w.now(bill)["row_version"], "client_request_id": uuid.uuid4().hex, **body})


def auto(w, monkeypatch) -> tuple[int, int, int, list[dict]]:
    """The automatic run after the end of October."""
    for module in (eb, wb):
        monkeypatch.setattr(module, "now_utc", lambda: NOW)
    table = "energy_accounts" if w.q == "kwh" else "water_accounts"
    with w.db.connection() as conn:
        conn.execute(f"UPDATE {table} SET first_period_start = '2026-10-01', auto_mode = 'issue' WHERE id = ?", (w.aid,))
        _backdate(conn, table, w.aid)
    if w.q == "m3":
        wb.set_now(NOW.timestamp())
    out = eb.auto_generate(w.db, now=NOW) if w.q == "kwh" else wb.auto_generate(w.db, w.c.app.state.settings, now=NOW)
    return out.created, out.issued, out.failed, w.ok(w.c.get(f"{w.api}/bills", params={"account_id": w.aid}))["items"]


# ---------------------------------------------------------------- what the bill says

def test_the_bill_says_that_it_may_be_too_high_and_no_amount_changes(pair):
    silent(pair)
    bill = pair.draft()
    assert bill[pair.q] == pair.text(240 - 100 * SHARE), "what was measured, as before: 240 less the 40 that are known"
    [text] = told(bill)
    name = next(m["name"] for m in bill["snapshot"]["meters"] if m["meter_id"] == pair.off_id)
    assert text == f"המונה {name} מוחסר בחשבון הזה, והוא לא מדווח מאז 05.10.2026 04:00. מה שהוא מדד אחר כך עוד לא הוחסר, ולכן ייתכן שהחשבון גבוה מדי."
    assert NEXT not in text
    english = next(n["text"] for n in eb.note_texts(bill["snapshot"]["notes"], "en") if n["code"] == "meter_not_reporting")
    assert english == f"Meter {name} is subtracted in this bill, and has not reported since 05.10.2026 04:00. What it measured after that is not subtracted yet, so the bill may be too high."


def test_a_meter_that_never_reported(fresh):
    feed(fresh, fresh.at + 1, 264)
    bill = fresh.draft()
    [text] = told(bill)
    assert "עוד לא התקבלה ממנו אף קריאה" in text and HIGH in text and NEXT not in text
    [row] = fresh.said(bill)["readings"]
    assert (row["kind"], row["count"], row["amount"]) == (KIND, 0, None)


def test_a_meter_that_is_added_is_told_as_it_was(pair):
    """The main meter is the silent one: the rest of its use is in the next bill, and nothing waits."""
    feed(pair, pair.at + 1, 200, (pair.at + 1, 264))
    bill = pair.draft()
    assert ([NEXT in x for x in told(bill)], pair.said(bill)["revision"], bill["waits_for"]) == ([True], None, None)


def test_a_meter_that_reports_to_the_end_is_not_told(pair):
    feed(pair, pair.at + 1, 264, (pair.at + 1, 264))
    bill = pair.draft()
    assert (bill[pair.q], told(bill), pair.said(bill)["revision"], bill["waits_for"]) == (pair.text(144), [], None, None)
    assert post(pair, bill).status_code == 200


def test_a_final_bill_does_not_speak_of_a_next_one(pair, monkeypatch):
    silent(pair)
    with pair.db.connection(mode="read") as conn:
        medium = {"kwh": eb, "m3": wb}[pair.q]
        acc = conn.execute(f"SELECT * FROM {'energy' if pair.q == 'kwh' else 'water'}_accounts WHERE id = ?", (pair.aid,)).fetchone()
        provider = eb.get_provider(conn) if pair.q == "kwh" else wb.provider_for(conn, pair.c.app.state.settings)
        comp = medium.compute(conn, provider, acc, eb.per.Period(dt.date(2026, 10, 1), dt.date(2026, 10, 11)), origin="auto", final=True)
        assert before_issue.drafted(medium.KIND, conn, comp.readings) == [WAITS]
    [text] = [n["text_he"] for n in comp.snapshot["notes"] if n["code"] == "meter_not_reporting"]
    assert "מוחסר בחשבון הזה" in text and HIGH in text and NEXT not in text


@pytest.mark.parametrize("tell", [True, False, None], ids=["on the bill", "for the office", "as it comes"])
def test_whether_the_customer_reads_it_is_a_choice(pair, tell):
    """The office has it on the page of the bill in any case. For the office only, the file that the customer receives does not say in other words that the
    meter did not report, nor when it last did. No amount changes."""
    if tell is not None:
        tell_customer(pair, tell)
    silent(pair)
    bill = pair.draft()
    name = next(m["name"] for m in bill["snapshot"]["meters"] if m["meter_id"] == pair.off_id)
    done = pair.ok(post(pair, bill, seen=pair.said(bill)["revision"], reason="the tenant is away"))
    for b in (bill, done):
        [note] = [n for n in b["notes"] if n["code"] == "meter_not_reporting"]
        assert HIGH in note["text_he"] and note.get("staff_only") == (None if tell else True)
        he, en = printed(b["snapshot"]), printed(b["snapshot"], "en")
        assert ("ייתכן שהחשבון גבוה מדי" in he, "may be too high" in en) == (bool(tell), bool(tell))
        assert name in he and name in en, "the meter itself is on the bill"
        if not tell:
            for word in ("לא דיווח", "לא מדווח", "הדיווח האחרון", "05.10.2026"):
                assert word not in he, word
            for word in ("report", "05.10.2026"):
                assert word not in en, word
    assert done[pair.q] == pair.text(200)


def test_the_choice_holds_when_the_bill_has_more_notes_than_it_keeps(energy_app):  # noqa: F811
    """A main meter less 45 tenants, and the box that reads all of them went down on the 5th. A bill keeps 40 notes, and which meters are not told to the customer is read from
    them: the file said of the last five that they did not report, and since when, and the page of the office had nothing about them."""
    from test_bill_removed_and_back_2800 import Energy

    w = Energy(energy_app)
    names = [f"tenant{i:02d}" for i in range(45)]
    ids = [add_meter(w.db, name) for name in names]
    w.aid = energy_account(w.c, "less all of them", "[feeder]" + "".join(" - (" + " + ".join(f"[{name}]" for name in names[i:i + 9]) + ")" for i in range(0, 45, 9)), w.tariff)
    feed(w, w.at + 1, 264)
    for mid in ids:
        w.store.apply([st.Sample(mid, w.start + h * 3600, 500_000_000 + (h + 25) * 10, w.limit) for h in range(-24, 101)], TZ)
    bill = w.draft()
    silent_ones = [n for n in bill["notes"] if n["code"] == "meter_not_reporting"]
    assert ({n["meter_id"] for n in silent_ones}, all(n.get("staff_only") for n in silent_ones)) == (set(ids), True), "the office reads it of every one"
    for lang, words in (("he", ("לא דיווח", "לא מדווח", "הדיווח האחרון", "05.10.2026")), ("en", ("report", "05.10.2026"))):
        paper = printed(bill["snapshot"], lang)
        assert [word for word in words if word in paper] == [] and names[-1] in paper


def test_the_notes_for_the_office_take_no_place_of_the_others():
    office = [{"code": code, "meter_id": f"m{i}", "staff_only": True} for i in range(45) for code in ("meter_not_reporting", OPENING)]
    others = [{"code": "period_split", "n": i} for i in range(50)]
    assert eb.kept_notes([*office, *others], 40) == [*office, *others[:40]]
    told_to_all = [{"code": "meter_not_reporting", "meter_id": f"m{i}"} for i in range(45)]
    assert eb.kept_notes(told_to_all, 40) == told_to_all[:40], "as it was"


def test_a_silent_meter_that_is_added_is_told_to_the_customer_as_it_was(pair):
    feed(pair, pair.at + 1, 200, (pair.at + 1, 264))
    assert NEXT in printed(pair.draft()["snapshot"])


def test_the_choice_is_of_its_own_and_is_logged(pair):
    energy = pair.q == "kwh"

    def chosen() -> tuple:
        got = pair.ok(pair.c.get(SETTINGS if energy else WATER_SETTINGS))
        return (got["silent"]["tell"], got["catch_up"]) if energy else (got["values"][ws.TELL_SILENT], [got["values"][k] for k in (ws.HOLD_CATCH_UP, ws.TELL_CATCH_UP)])

    was = chosen()
    assert was == (False, {"hold": False, "tell": True} if energy else [False, True]), "as it comes: the staff only, and a completion as before"
    tell_customer(pair, True)
    assert chosen() == (True, was[1])
    with pair.db.connection(mode="read") as conn:
        said = conn.execute("SELECT details_json FROM audit_log WHERE action = ? ORDER BY id DESC LIMIT 1", ("energy.billing_settings.update" if energy else "infra.water.settings.update",)).fetchone()[0]
    assert json.loads(said) == ({"sections": ["silent"], "values": {"silent": {"tell": True}}} if energy else {"keys": [ws.TELL_SILENT], "tell_silent": True})
    choose(pair, tell=False)
    assert chosen()[0] is True, "and the other way round"
    for wrong in ({"silent": {"tell": "no"}}, {"silent": {}}) if energy else ({ws.TELL_SILENT: "no"},):
        assert pair.c.put(SETTINGS if energy else WATER_SETTINGS, json=wrong).status_code == 422


# ---------------------------------------------------------------- by hand

def test_whoever_issues_it_by_hand_sees_it_and_writes_why(pair):
    silent(pair)
    bill = pair.draft()
    assert bill["waits_for"] == WAITS
    said = pair.said(bill)
    [row] = said["readings"]
    assert row == {"meter": {"id": pair.off_id, "name": row["meter"]["name"]}, "kind": KIND, "at": "2026-10-05T01:00:00Z", "day": "2026-10-05", "last_day": "2026-10-05", "amount": None,
                   "count": 1, "pace": None, "take_off": None, "partly": False, "subtracted": True}
    assert said["reason_required"] is True and said["revision"]
    r = post(pair, bill)
    assert (r.status_code, r.json()["code"]) == (409, "issue_needs_confirmation")
    r = post(pair, bill, seen=said["revision"])
    assert (r.status_code, r.json()["code"]) == (422, "issue_reason_required") and "לא דיווח" in r.json()["user_message"]
    done = pair.ok(post(pair, bill, seen=said["revision"], reason="the tenant is away"))
    assert (done["state"], done[pair.q]) == ("issued", pair.text(200))


def test_a_draft_does_not_wait_any_more_once_the_meter_reports_again(pair):
    silent(pair)
    bill = pair.draft()
    feed(pair, 265, 266, (264, 266))
    settle(pair)
    assert (pair.now(bill)["waits_for"], pair.said(bill)["revision"]) == (None, None)
    r = post(pair, bill)
    assert (r.status_code, r.json()["code"]) == (409, "draft_stale"), "whoever looked at the higher sum is shown the new one first"
    bill = pair.now(bill)
    assert (bill[pair.q], told(bill)) == (pair.text(144), [])
    done = pair.ok(post(pair, bill))
    assert (done["state"], done[pair.q], told(done)) == ("issued", pair.text(144), []), "and it has what the meter says now"


def test_a_draft_that_waits_for_two_things_says_what_is_left(pair):
    """The number of the main meter fell in the middle of the bill as well. When the drafts are read again the other meter reports, and only the fall is left to ask about."""
    feed(pair, pair.at + 1, 120, (pair.at + 1, 100))
    pair.base -= pair.base // 2
    feed(pair, 121, 264)
    bill = pair.draft()
    assert (bill["waits_for"], sorted(r["kind"] for r in pair.said(bill)["readings"])) == (WAITS, ["level_down", KIND])
    feed(pair, 265, 266, (264, 266))
    settle(pair)
    assert (pair.now(bill)["waits_for"], [r["kind"] for r in pair.said(bill)["readings"]]) == ("meter_reading", ["level_down"])


def test_a_meter_that_came_back_and_stopped_again_before_the_end_goes_on_waiting(pair):
    silent(pair)
    bill = pair.draft()
    feed(pair, 265, 265, (150, 160))
    bill = pair.again(bill)
    assert (bill[pair.q], bill["waits_for"], pair.said(bill)["readings"][0]["at"]) == (pair.text(240 - 160 * SHARE), WAITS, "2026-10-07T13:00:00Z")


# ---------------------------------------------------------------- the automatic run

def test_an_automatic_bill_waits_for_a_person(pair, monkeypatch):
    silent(pair, last=755)
    created, issued, failed, [bill] = auto(pair, monkeypatch)
    assert (created, issued, failed, bill["state"], bill["waits_for"]) == (1, 0, 0, "draft", WAITS)
    [notice] = _notices(pair.db, "energy.bill_draft" if pair.q == "kwh" else "water.bill_draft")
    assert energy_notify.WAITS_HE[WAITS].strip() in notice["body"]


@pytest.mark.parametrize("tell", [True, False], ids=["on the bill", "for the office"])
def test_no_setting_sends_it_by_itself(pair, monkeypatch, tell):
    """The account issues by itself, and everything that can be chosen is chosen to go out."""
    choose(pair, hold=False, tell=tell)
    tell_customer(pair, tell)
    if pair.q == "kwh":
        pair.ok(pair.c.put(SETTINGS, json={"auto": {"hold_climb": False}}))
    else:
        pair.ok(pair.c.put(WATER_SETTINGS, json={ws.HOLD_CLIMB: False}))
    silent(pair, last=755)
    created, issued, failed, [bill] = auto(pair, monkeypatch)
    assert (created, issued, failed, bill["state"], bill["waits_for"]) == (1, 0, 0, "draft", WAITS)
    again = eb.auto_generate(pair.db, now=NOW + dt.timedelta(days=1)) if pair.q == "kwh" else wb.auto_generate(pair.db, pair.c.app.state.settings, now=NOW + dt.timedelta(days=1))
    assert (again.issued, pair.now(bill)["state"]) == (0, "draft"), "and it is not issued a day later either"


def test_an_automatic_bill_whose_meters_all_report_goes_out(pair, monkeypatch):
    feed(pair, pair.at + 1, 755, (pair.at + 1, 755))
    created, issued, failed, [bill] = auto(pair, monkeypatch)
    assert (created, issued, failed, bill["state"], bill["waits_for"]) == (1, 1, 0, "issued", None)


def test_every_reason_has_its_words_in_both_languages():
    for said, source in ((energy_notify.WAITS_HE, "energy.bill_draft"), (energy_notify.WATER_WAITS_HE, "water.bill_draft")):
        assert said[WAITS] in notify_policy_en.PARAM_VALUES_EN[source]["why"]


# ---------------------------------------------------------------- its first reading is after the beginning of the bill

def settle(w) -> None:
    if w.q == "kwh":
        before_issue.settle(eb.KIND, w.db, eb.get_provider, eb.log)
    else:
        before_issue.settle(wb.KIND, w.db, lambda conn: wb.provider_for(conn, w.c.app.state.settings), wb.log)


def opening_told(w, bill: dict, at: str, day: str) -> None:
    """The one line and the one note, and nothing that says the opposite."""
    assert (bill["waits_for"], [(r["kind"], r["amount"], r["at"], r["subtracted"]) for r in w.said(bill)["readings"]]) == (WAITS, [(OPENING, None, at, True)])
    [text] = told(bill, OPENING)
    name = next(m["name"] for m in bill["snapshot"]["meters"] if m["meter_id"] == w.off_id)
    assert text == f"הצריכה של המונה {name} יורדת מהחשבון הזה, אבל הקריאה הראשונה שלו היא מ-{day}. מה שהוא מדד לפני כן לא ידוע ולא ירד, ולכן ייתכן שהחשבון גבוה מדי."
    assert [c for c in ("opening_unknown", "opening_first_reading", "meter_not_reporting") if told(bill, c)] == [], "they say that nothing before it was billed"


def test_a_first_reading_in_the_middle_of_the_bill(fresh):
    """By hand: 240 of the main meter less 0.4 of the 140 hours after hour 100: 184, and 144 is right. The reading does not say what it measured before."""
    feed(fresh, fresh.at + 1, 264, (100, 264))
    bill = fresh.draft()
    assert bill[fresh.q] == fresh.text(240 - 140 * SHARE)
    opening_told(fresh, bill, "2026-10-05T01:00:00Z", "05.10.2026 04:00")
    said = fresh.said(bill)
    r = post(fresh, bill, seen=said["revision"])
    assert (r.status_code, r.json()["code"]) == (422, "issue_reason_required") and "לא דיווח" in r.json()["user_message"]
    done = fresh.ok(post(fresh, bill, seen=said["revision"], reason="installed that day"))
    assert (done["state"], done[fresh.q]) == ("issued", fresh.text(184))
    feed(fresh, 265, 504, (265, 504))
    second = fresh.draft(SECOND)
    assert (second[fresh.q], second["waits_for"], told(second, OPENING)) == (fresh.text(144), None, []), "asked once: the next bill has a reading before it"


@pytest.mark.parametrize("tell", [True, False], ids=["on the bill", "for the office"])
def test_whether_the_customer_reads_of_a_late_first_reading_is_the_same_choice(fresh, tell):
    """The owner, 2026-12-26: this note is approved, and the settings can change it. The office has it in any case, and the bill waits in any case."""
    tell_customer(fresh, tell)
    feed(fresh, fresh.at + 1, 264, (100, 264))
    bill = fresh.draft()
    opening_told(fresh, bill, "2026-10-05T01:00:00Z", "05.10.2026 04:00")
    done = fresh.ok(post(fresh, bill, seen=fresh.said(bill)["revision"], reason="installed that day"))
    for b in (bill, done):
        [note] = [n for n in b["notes"] if n["code"] == OPENING]
        assert note.get("staff_only") == (None if tell else True)
        he, en = printed(b["snapshot"]), printed(b["snapshot"], "en")
        assert ("ייתכן שהחשבון גבוה מדי" in he, "may be too high" in en) == (tell, tell)
        assert ("לפני כן לא ידוע" in he, "before that is not known" in en) == (tell, tell)
    assert done[fresh.q] == fresh.text(184), "no amount changes"


def test_a_draft_goes_on_waiting_when_the_first_reading_comes_after_the_bill(fresh):
    """It never reported, and does now. Nothing is known of the days of the bill, so it is as high as it was."""
    feed(fresh, fresh.at + 1, 264)
    bill = fresh.draft()
    assert fresh.said(bill)["readings"][0]["kind"] == KIND
    feed(fresh, 265, 266, (265, 266))
    settle(fresh)
    assert fresh.now(bill)["waits_for"] == WAITS
    bill = fresh.again(bill)
    assert bill[fresh.q] == fresh.text(240)
    opening_told(fresh, bill, "2026-10-11T22:00:00Z", "12.10.2026 01:00")


def test_the_bill_after_one_that_had_nothing_of_the_meter(fresh):
    """By hand: the first has 240, the second 240 less 0.4 of the 215 hours after hour 265. The 96 and the 10 that were not taken off do not come back by themselves."""
    feed(fresh, fresh.at + 1, 264)
    assert fresh.issue(fresh.draft())[fresh.q] == fresh.text(240)
    feed(fresh, 265, 504, (265, 504))
    second = fresh.draft(SECOND)
    assert second[fresh.q] == fresh.text(154)
    opening_told(fresh, second, "2026-10-11T22:00:00Z", "12.10.2026 01:00")


def test_an_automatic_bill_with_a_late_first_reading_waits(fresh, monkeypatch):
    feed(fresh, fresh.at + 1, 755, (265, 755))
    created, issued, failed, [bill] = auto(fresh, monkeypatch)
    assert (created, issued, failed, bill["state"], bill["waits_for"]) == (1, 0, 0, "draft", WAITS)
    assert [n["code"] for n in eb.bill_catch_up.for_customer(fresh.now(bill)["snapshot"]["notes"]) if n["code"] == OPENING] == [], "for the office, as the note about a silent meter"


@pytest.mark.parametrize("off,waits", [(100, None), (150, WAITS)], ids=["together", "the other one later"])
def test_two_meters_that_were_added_during_the_bill(energy_app, off, waits):  # noqa: F811
    """Nothing was counted before both of them began, so nothing is missing. When the main one began before the other, its hours until then are too much."""
    from test_bill_removed_and_back_2800 import Energy

    w = Energy(energy_app)
    w.mid, w.off_id, w.off_hour, w.off_base = add_meter(w.db, "new main"), add_meter(w.db, "tenant"), 4_000, 500_000_000
    w.aid = energy_account(w.c, "two new ones", "[new main] - [tenant]", w.tariff)
    feed(w, 100, 264, (off, 264))
    bill = w.draft()
    assert (bill["kwh"], bill["waits_for"]) == (w.text(140 - (240 - off) * SHARE), waits)


def test_two_meters_whose_numbers_stood_still_since_before_the_bill(energy_app):  # noqa: F811
    """METER-CATCH-UP-HOLD-2820 asks for each of them whether this is the first bill of the account, after the first one was looked at here as well."""
    from test_bill_removed_and_back_2800 import Energy

    w = Energy(energy_app)
    w.off_id, w.off_hour, w.off_base = add_meter(w.db, "tenant"), 4_000, 500_000_000
    w.aid = less(w, w.mid, w.off_id, "less the tenant")
    for mid, base, hour in ((w.mid, w.base, w.hour), (w.off_id, w.off_base, w.off_hour)):
        shown = [(h, -10 if -10 <= h < 61 else h) for h in (q / 4 for q in range(-96, 1057))]
        w.store.apply([st.Sample(mid, w.start + round(h * 3600), base + round(n * hour), w.limit) for h, n in shown], TZ)
    said = w.said(w.draft())
    assert {r["meter"]["id"] for part in ("readings", "small") for r in said[part] if r.get("stood")} == {w.mid, w.off_id}


def test_a_late_first_reading_and_silence_before_the_end(fresh):
    """Both ends are missing: two lines and two notes, and each says what is not known on its side."""
    feed(fresh, fresh.at + 1, 264, (100, 150))
    bill = fresh.draft()
    assert (bill[fresh.q], bill["waits_for"]) == (fresh.text(240 - 50 * SHARE), WAITS)
    assert sorted(r["kind"] for r in fresh.said(bill)["readings"]) == sorted([KIND, OPENING])
    assert (len(told(bill, OPENING)), len(told(bill))) == (1, 1) and "לא מדווח מאז" in told(bill)[0]


def test_readings_that_were_deleted_are_no_late_beginning(pair):
    """The raw readings of the first days are not kept for ever; the use of those days is, and it is taken off."""
    feed(pair, pair.at + 1, 264, (pair.at + 1, 264))
    pair.store.prune(raw_before=pair.start + 50 * 3600, intervals_before=0, daily_before=dt.date(2020, 1, 1))
    bill = pair.draft()
    [off] = [m for m in bill["snapshot"]["meters"] if m["meter_id"] == pair.off_id]
    assert (off["start"]["kind"], bill[pair.q], bill["waits_for"], told(bill, OPENING)) == ("pruned", pair.text(144), None, [])


def type_opening(w) -> tuple[str, str]:
    """What the meter showed when the bill began, from the paper of whoever installed it. It was added to the system a month before."""
    prefix = "energy" if w.q == "kwh" else "water"
    with w.db.connection() as conn:
        conn.execute(f"UPDATE {prefix}_meters SET created_at = '2026-09-01T00:00:00Z' WHERE id = ?", (w.off_id,))
        conn.execute(f"UPDATE {prefix}_meter_epochs SET started_at = '2026-09-01T00:00:00Z' WHERE meter_id = ?", (w.off_id,))
    value, unit = (w.off_base / 1000, "kWh") if w.q == "kwh" else (w.off_base / 1_000_000, "m3")
    r = w.c.post(f"{w.api}/meters/{w.off_id}/manual-readings", json={"read_at": "2026-09-30T21:00:00Z", "value": str(value), "unit": unit, "note": "the paper"})
    assert r.status_code in (200, 201), r.text
    said = r.json()
    return (said["reading"]["effect"], said["reading"]["effect_reason"]) if w.q == "kwh" else (said["effect"], said["reason"])


def test_an_opening_reading_that_is_typed_before_the_bill_is_issued(fresh):
    """The way out: 265 hours of 0.4 are known then, spread over the time until the first reading. By hand 144 and 144."""
    feed(fresh, fresh.at + 1, 504, (265, 504))
    bill = fresh.draft()
    assert (bill[fresh.q], bill["waits_for"]) == (fresh.text(240), WAITS)
    assert type_opening(fresh) == ("allocation", "head_gap")
    bill = fresh.again(bill)
    assert (bill[fresh.q], bill["waits_for"], told(bill, OPENING)) == (fresh.text(144), None, [])
    fresh.issue(bill)
    assert fresh.draft(SECOND)[fresh.q] == fresh.text(144)


def test_a_correction_alone_does_not_bring_back_what_was_issued_too_high(fresh):
    """An opening reading inside the days of an issued bill is kept as a record and changes no use (billed_until), so the corrected bill is as high as the first."""
    feed(fresh, fresh.at + 1, 264)
    first = fresh.issue(fresh.draft())
    feed(fresh, 265, 504, (265, 504))
    assert type_opening(fresh) == ("record", "billed")
    fixed = fresh.correct(first)
    assert (fixed[fresh.q], fixed["waits_for"]) == (fresh.text(240), WAITS)


def test_a_bill_that_is_cancelled_first_comes_out_right(fresh):
    """Cancel it, type the opening reading, and make it again: 144 and 144. Only before the next bill is issued, and a paid bill is not cancelled."""
    feed(fresh, fresh.at + 1, 264)
    first = fresh.issue(fresh.draft())
    feed(fresh, 265, 504, (265, 504))
    assert fresh.ok(fresh.c.post(f"{fresh.api}/bills/{first['id']}/void", json={"reason": "too high"}))["state"] == "void"
    assert type_opening(fresh) == ("allocation", "head_gap")
    bill = fresh.draft()
    assert (bill[fresh.q], bill["waits_for"]) == (fresh.text(144), None)
    fresh.issue(bill)
    assert fresh.issue(fresh.draft(SECOND))[fresh.q] == fresh.text(144)


# ---------------------------------------------------------------- the bill after it

def test_the_next_bill_takes_off_what_the_first_one_did_not(pair):
    """By hand: the first bill has 240 less 40. The meter comes back, and the second has 240 less the 152 of the hours 100 to 480: 88. Together 288, which is 480 hours of 0.6."""
    silent(pair)
    first = pair.issue(pair.draft())
    feed(pair, 265, 504, (265, 504))
    second = pair.issue(pair.draft(SECOND))
    assert (first[pair.q], second[pair.q]) == (pair.text(200), pair.text(88))
    assert told(second, "meter_subtracted"), "what is told of a meter that is taken off makes the bill smaller"
    assert len(told(second, "carried_in")) == 1


def test_a_correction_of_the_first_bill_before_the_next_one_puts_it_right(pair):
    silent(pair)
    first = pair.issue(pair.draft())
    feed(pair, 265, 504, (265, 504))
    fixed = pair.issue(pair.correct(first))
    assert (fixed[pair.q], told(fixed)) == (pair.text(144), [])
    assert pair.issue(pair.draft(SECOND))[pair.q] == pair.text(144)


def test_a_credit_that_is_larger_than_the_next_bill_is_refused_as_it_was(pair):
    """The meter that is taken off uses 0.8: 384 less the 80 that were known. The second bill would be 240 less 304. Nothing is guessed there either: it says who reported late and since when,
    and the correction of the first bill is the way out."""
    feed(pair, pair.at + 1, 264, (pair.at + 1, 100), share=2)
    first = pair.issue(pair.draft())
    feed(pair, 265, 504, (265, 504), share=2)
    r = pair.c.post(f"{pair.api}/accounts/{pair.aid}/bills", json={"period": SECOND, "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"]) == (422, "formula_negative_gap") and "כדאי לתקן קודם את החשבון הקודם" in r.json()["user_message"]
    pair.issue(pair.correct(first))
    assert pair.draft(SECOND)[pair.q] == pair.text(48)


# ---------------------------------------------------------------- other ways to take a meter off

def test_a_price_by_the_hour(energy_app):  # noqa: F811
    from test_bill_removed_and_back_2800 import Energy

    w = Energy(energy_app)
    w.off_id, w.off_hour, w.off_base = add_meter(w.db, "tenant"), 4_000, 500_000_000
    tou = w.ok(w.c.post(f"{w.api}/tariffs", json={"name": "by the hour", "kind": "tou", "definition": definition(), "price_mode": "ex_vat", "effective_from": "2026-01-01"}), 201)["id"]
    w.aid = less(w, w.mid, w.off_id, "less the tenant", tariff_id=tou)
    silent(w)
    bill = w.draft(FIRST)
    assert (bill["waits_for"], bill["kwh"], len(told(bill))) == (WAITS, w.text(200), 1) and HIGH in told(bill)[0]


def test_the_formula_of_a_virtual_meter(energy_app):  # noqa: F811
    """An account takes a copy of it: the meters of the bill are the real ones, also inside brackets."""
    from test_bill_removed_and_back_2800 import Energy

    from smplwise.services import energy_formula as fx

    w = Energy(energy_app)
    w.off_id, w.off_hour, w.off_base = add_meter(w.db, "tenant"), 4_000, 500_000_000
    third = add_meter(w.db, "stairs")
    ast = w.ok(w.c.post(f"{w.api}/virtual-meters", json={"name": "the rest", "add": [w.mid], "subtract": [w.off_id, third]}), 201)["formula"]["ast"]
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET formula_json = ? WHERE id = ?", (fx.dumps(ast), w.aid))
    silent(w)
    w.store.apply([st.Sample(third, w.start + h * 3600, 700_000_000 + h * 1000, w.limit) for h in range(-24, 265)], TZ)
    bill = w.draft()
    assert bill["kwh"] == w.text(240 - 40 - 24) and bill["waits_for"] == WAITS
    assert [r["meter"]["id"] for r in w.said(bill)["readings"]] == [w.off_id], "the one that reports is not told"
