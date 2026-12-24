"""METERS-RATIO-2790: the transformer ratio of a meter that goes on counting is corrected from a date on. Every reader of its energy follows,
the readings that were stored are not rewritten and a bill that was issued never changes; a bill of a meter with a ratio also says the number that
is written on the meter; a larger ratio raises the power limit with it. Bills of meters without a ratio are the same to the letter (the record of
tests/bill_ratio_story_2790.py on the code before this row)."""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import shutil
from pathlib import Path

import bill_ratio_story_2790 as brs
import pytest
import test_meter_totals_2790 as totals
from bill_ratio_story_2790 import E, _z, account, draft, issue, ok, page, set_ratio, tariffs
from conftest import as_user, bind
from fastapi.testclient import TestClient
from test_energy_store import add_meter, feed, local
from test_meters_easy_connect_2780 import KWH, UTC, connect, device, modbus, pick, state, tick, w  # noqa: F401
from test_meters_ratio_2780 import back, forty, now, z  # noqa: F401

from smplwise import db as dbmod
from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import bill_pdf_html
from smplwise.services.natural_name import name_key
from smplwise.services import energy_billing as eb
from smplwise.services import energy_billing_pdf as pdfseam
from smplwise.services import energy_provider as ep
from smplwise.services import energy_store as st
from smplwise.services.energy_billing_provider import set_provider

GOLDEN = Path(__file__).parent / "fixtures" / "bill_ratio_2790.json"
FACE = ("face_kwh", "ratio")  # what this row adds to the start and to the end of a meter with a ratio


@pytest.fixture()
def app(settings, monkeypatch):
    set_provider(None)
    pdfseam.set_renderer(None)
    monkeypatch.setattr(eb, "now_utc", lambda: brs.NOW)
    monkeypatch.setattr(eb, "AUTO_EVERY_S", 10**9)
    c = TestClient(create_app(settings))
    assert c.get("/api/v1/me").status_code == 200  # joni bootstraps as system_admin
    yield c, Database(settings.db_path), settings
    pdfseam.set_renderer(None)


@pytest.fixture()
def feeder(app):
    """A meter that was connected with 60 where the transformer is 80. Its face shows 1000 on 1.9 and 10 more at each of the next days; September
    is billed (20 on the face, 1,200 kWh) and October is a draft (30 on the face, 1,800 kWh)."""
    c, db, settings = app
    mid = add_meter(db, "feeder")
    set_ratio(db, mid, 60)
    for i, (m, d) in enumerate([(9, 1), (9, 16), (10, 1), (10, 11), (10, 21), (11, 1), (11, 2)]):
        feed(st.store_for(settings), mid, [(local(2026, m, d), (1000 + 10 * i) * 60_000)])
    fixed, tou = tariffs(c)
    aid = account(c, "shop", "[feeder]", fixed)
    sealed = issue(c, draft(c, aid, "2026-09-01", "2026-09-30"))
    assert (sealed["kwh"], sealed["number"] is not None) == ("1200.00", True)
    return {"c": c, "db": db, "settings": settings, "mid": mid, "aid": aid, "tou": tou, "sealed": sealed, "october": draft(c, aid, "2026-10-01", "2026-10-31")}


def fix(f: dict, day: str, ratio: float, expect: int = 200, **kw) -> dict:
    c, mid = f["c"], f["mid"]
    body = {"revision": c.get(f"{E}/meters/{mid}").json()["revision"], "effective_date": day, "ratio": ratio, **kw}
    return ok(c.post(f"{E}/meters/{mid}/ratio", json=body), expect)


def used(f: dict, a: tuple[int, int], b: tuple[int, int]) -> float:
    q = {"meter_ids": f["mid"], "from": _z(local(2026, *a)), "to": _z(local(2026, *b))}
    return ok(f["c"].get(f"{E}/consumption", params=q))["items"][0]["kwh"]


def stored(f: dict) -> list[tuple]:
    with st.store_for(f["settings"]).db.connection(mode="read") as conn:
        return [tuple(r) for t in ("readings", "intervals", "daily") for r in conn.execute(f"SELECT * FROM {t} ORDER BY 1, 2").fetchall()]


# ---------------------------------------------------------------- the bills that exist

def no_face(html: str) -> str:
    """The page without what this row adds to it."""
    return re.sub(r"<div class='face'>.*?</div>", "", html).replace(getattr(bill_pdf_html, "FACE_CSS", ""), "")


def no_seal(html: str) -> str:
    """The page without the seal in its footer: a digest of the snapshot with its random ids, another one in every run."""
    out, n = re.subn(r'(<div class="runhash">[^<]*<span class="n">)[0-9a-f]{12}(</span>)', r"\1\2", html)
    assert n == 1
    return out


def test_every_bill_is_the_same_to_the_letter_and_a_meter_with_a_ratio_adds_its_face(app):
    """The record was made on the code before this row. A row that changes the page of every bill on purpose writes the pages again with
    SW_RECORD_BILL_PAGES=1 and reviews the difference; the numbers (`snapshot`) are never written again."""
    c, db, settings = app
    got, want = {n: {**v, "html": no_seal(v["html"])} for n, v in brs.story(c, db, settings).items()}, json.loads(GOLDEN.read_text(encoding="utf-8"))
    if os.environ.get("SW_RECORD_BILL_PAGES") == "1":
        want = {n: {**v, "html": no_face(got[n]["html"])} for n, v in want.items()}
        GOLDEN.write_text(json.dumps(want, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
    assert got.keys() == want.keys() and len(want) == 12
    for name in [n for n in want if n.split()[0] in ("plain", "hours")]:
        assert got[name] == want[name], name
    faces = {}
    for name in [n for n in want if n.split()[0] not in ("plain", "hours")]:
        for m in got[name]["snapshot"]["meters"]:
            faces[name, m["name"]] = [tuple(m[side].pop(k, None) for k in FACE) for side in ("start", "end")]
        # METER-NAME-ORDER-2800: a new bill lists its meters in counting order, "eighty" before "plain"; the record has them as the formula names them
        kept = want[name]["snapshot"]
        assert got[name]["snapshot"] == {**kept, "meters": sorted(kept["meters"], key=lambda m: name_key(m["name"]))}, name
        assert no_face(got[name]["html"]) == want[name]["html"], name
        assert got[name]["html"] != want[name]["html"], name
    # 1000 kWh of energy is 12.5 on the face of a meter with a ratio of 80; it counts 987.6 between two readings
    assert faces["eighty 09", "eighty"] == [("24.845", "80"), ("49.535", "80")]
    assert faces["mixed 09", "plain"] == [(None, None), (None, None)], "a meter without a ratio says nothing more, also beside one that has"
    assert [r for _f, r in faces["sixty 10", "sixty"]] == ["60", "40"], "each side is the meter that stood there"


def test_the_page_of_a_bill_prints_the_number_on_the_meter_beside_the_reading(feeder):
    html = page(feeder["sealed"]["snapshot"])
    m = feeder["sealed"]["snapshot"]["meters"][0]
    assert m["start"] | {"at": 0} == {"at": 0, "reading_kwh": "60000.000", "kind": "reading", "face_kwh": "1000.000", "ratio": "60"}
    assert (m["end"]["reading_kwh"], m["end"]["face_kwh"], m["end"]["ratio"]) == ("61200.000", "1020.000", "60")
    for face in ("1,000.00", "1,020.00"):
        assert re.search(rf"<div class='face'>[^<]*על המונה[^<]*(<[^>]+>)*{re.escape(face)}", html), face
    assert "יחס שנאי" in html and "60" in html


# ---------------------------------------------------------------- the correction

def test_the_consumption_follows_the_corrected_ratio_from_its_date_everywhere(feeder):
    f, before = feeder, stored(feeder)
    assert used(f, (10, 1), (11, 1)) == 1800.0
    fix(f, "2026-10-11", 80)
    assert (used(f, (10, 1), (10, 11)), used(f, (10, 11), (11, 1)), used(f, (10, 1), (11, 1))) == (600.0, 1600.0, 2200.0)
    assert used(f, (9, 1), (10, 1)) == 1200.0, "what was before the date stays"
    q = {"from": _z(local(2026, 10, 1)), "to": _z(local(2026, 11, 1))}
    for step in ("1d", "1h"):
        items = ok(f["c"].get(f"{E}/meters/{f['mid']}/series", params={**q, "step": step}))["items"]
        assert round(sum(i["kwh"] or 0 for i in items), 1) == 2200.0, step
    m = ok(f["c"].get(f"{E}/meters/{f['mid']}"))
    assert (m["ratio"], m["value_kwh"]) == (80, 1060 * 80), "the reading is what the face shows times the ratio of now"
    hist = ok(f["c"].get(f"{E}/accounts/{f['aid']}/history"))["periods"]
    assert [(r["from"], r["kwh"]) for r in hist][-2:] == [("2026-09-01", "1200.00"), ("2026-10-01", "2200.00")]
    assert stored(f) == before, "no stored reading is rewritten"
    for by, first, last, kwh in (("day", (10, 1), (11, 1), 2200.0), ("hour", (10, 6), (10, 16), 700.0)):  # the sums of every screen (services/meter_totals)
        page = ok(f["c"].get(f"{E}/totals", params={"from": _z(local(2026, *first)), "to": _z(local(2026, *last)), "by": by}))
        assert page["range"]["total"] == pytest.approx(kwh, abs=0.05) and sum(x["total"] or 0 for x in page["points"]) == pytest.approx(kwh, abs=0.2), by
    hours = draft(f["c"], account(f["c"], "hours", "[feeder]", f["tou"]), "2026-10-01", "2026-10-31")
    assert hours["kwh"] == "2200.00", "also where the energy is split by the hour"


class Plain(totals.World):
    """The same building behind plain energy sensors: the ones of the gateway carry the ratio already, and have nothing to correct."""

    def _write(self, n: int) -> str:
        device(self.w, f"p{n}", self.shown[n]["name"], {f"p{n}_energy": ("Energy", self.shown[n]["energy"], KWH)})
        return f"sensor.p{n}_energy"


def test_every_screen_shows_the_same_number_after_a_correction(w, monkeypatch):  # noqa: F811
    """The list of the meters, the control page, the sums the meters page and the home page read, the card, and the monthly report. A main meter and
    the three behind it were connected without the ratio of their transformers, 40, and are corrected from the second day on."""
    world = Plain(w, monkeypatch)
    totals.house(world)
    face = {1: 0.5, 2: 0.3, 3: 0.16, 4: 0.024}  # kWh an hour on the faces: whole Wh in every quarter hour, so midnight divides an hour exactly
    totals.run(world, 30, face)
    for n in face:
        fix({"c": w["c"], "mid": world.meter[n]}, "2026-12-23", 40)
    totals.run(world, 2, face)  # and they go on counting
    listed, page, asked = world.get(f"{E}/meters"), world.control()["summary"], world.get(f"{E}/totals")
    t = asked | {"main": world.meter[1], "behind": [world.meter[n] for n in (2, 3, 4)]}
    assert page["totals"] == {k: asked[k] for k in page["totals"]} and page["today_kwh"] == 455.0
    # 9.25 hours of the first day as they were counted, 22.75 of the second times 40
    want = {"today": (22.75 * 20, 22.75 * 19.36), "month": (22.75 * 20 + 9.25 * 0.5, 22.75 * 19.36 + 9.25 * 0.484)}
    for part, (whole, units) in want.items():
        rows = {m["id"]: m[f"{part}_kwh"] for m in listed["items"]}
        assert (t[part]["of"], t[part]["total"], t[part]["units"]) == ("main", pytest.approx(whole, abs=0.0011), pytest.approx(units, abs=0.0021)), part
        assert (rows[t["main"]], sum(rows[i] for i in t["behind"])) == (pytest.approx(whole, abs=0.0011), pytest.approx(units, abs=0.0021)), part
    month = totals.report(world)
    assert (month["total_kwh"], month["totals"]["units"]) == (round(want["month"][0], 1), pytest.approx(want["month"][1], abs=0.0021))
    first, last = "2026-12-21T22:00:00Z", "2026-12-23T22:00:00Z"
    for by, slack in (("day", 0.003), ("hour", 0.03)):
        span = world.get(f"{E}/totals", **{"from": first, "to": last, "by": by})
        assert span["range"]["total"] == pytest.approx(want["month"][0], abs=slack) == sum(x["total"] or 0 for x in span["points"]), by
    line = world.get(f"{E}/meters/{world.meter[1]}/series", **{"from": first, "to": last, "step": "1d"})["items"]
    assert sum(i["kwh"] or 0 for i in line) == pytest.approx(want["month"][0], abs=0.02)


def test_the_reports_read_the_corrected_consumption(feeder):
    from smplwise.services import building_report

    f = feeder
    fix(f, "2026-10-11", 80)
    with f["db"].connection(mode="read") as conn:
        part = building_report.energy(conn, st.store_for(f["settings"]), local(2026, 10, 1).tzinfo, int(local(2026, 10, 1).timestamp()),
                                      int(local(2026, 11, 1).timestamp()))
    assert [(m["name"], m["kwh"]) for m in part["meters"]] == [("feeder", 2200.0)]
    assert sum(d["kwh"] for d in part["daily"]) == pytest.approx(2200.0, abs=1.6), "each of the 31 days is rounded to a tenth"


def test_an_issued_bill_stops_the_correction_and_is_named(feeder):
    f = feeder
    before, seal = f["c"].get(f"{E}/meters/{f['mid']}").json(), f["c"].get(f"{E}/bills/{f['sealed']['id']}").json()
    for dry in (True, False):
        r = fix(f, "2026-09-20", 80, 409, dry_run=dry)
        assert (r["code"], r["details"]["first_date"], r["details"]["fields"]) == ("ratio_billed", "2026-10-01", ["effective_date"])
        assert r["details"]["bills"] == [{"id": f["sealed"]["id"], "number": f["sealed"]["number"], "account_name": "shop", "from": "2026-09-01", "to": "2026-09-30"}]
        assert f["sealed"]["number"] in r["user_message"] and "shop" in r["user_message"] and "01.10.2026" in r["user_message"]
    assert f["c"].get(f"{E}/meters/{f['mid']}").json() | {"last_report_at": 0} == before | {"last_report_at": 0}
    fix(f, "2026-10-01", 80)
    assert used(f, (9, 1), (10, 1)) == 1200.0 and used(f, (10, 1), (11, 1)) == 2400.0
    assert f["c"].get(f"{E}/bills/{f['sealed']['id']}").json() == seal, "the bill is the one that was sent"
    # a bill that was cancelled does not hold the date any more
    ok(f["c"].post(f"{E}/bills/{f['sealed']['id']}/void", json={"reason": "wrong ratio"}))
    fix(f, "2026-09-01", 80)
    assert used(f, (9, 1), (11, 1)) == 4000.0


def test_an_open_draft_is_worked_out_again_and_says_what_changed(feeder):
    f = feeder
    assert f["october"]["kwh"] == "1800.00"
    saved = fix(f, "2026-10-11", 80)
    assert saved["drafts"] == {"recomputed": 1, "failed": []}
    b = ok(f["c"].get(f"{E}/bills/{f['october']['id']}"))
    m = b["snapshot"]["meters"][0]
    assert (b["kwh"], m["consumption_kwh"]) == ("2200.00", "2200.00")
    assert [(m[s]["reading_kwh"], m[s]["face_kwh"], m[s]["ratio"]) for s in ("start", "end")] == [("61200.000", "1020.000", "60"), ("84000.000", "1050.000", "80")]
    codes = [n["code"] for n in b["snapshot"]["notes"]]
    assert codes.count("ratio_changed") == 1 and "reading_difference" not in codes, "the change explains the readings, not a riddle"
    [note] = [n["text_he"] for n in b["snapshot"]["notes"] if n["code"] == "ratio_changed"]
    assert all(x in note for x in ("feeder", "11.10.2026", "60", "80", "1030")), "with the number on the meter that day anyone can check the sum"
    assert "יחס שנאי" in note or "יחס השנאי" in note
    page(b["snapshot"])


def test_the_draft_that_ends_where_the_correction_begins_keeps_the_old_reading(app):
    c, db, settings = app
    mid = add_meter(db, "feeder")
    set_ratio(db, mid, 60)
    feed(st.store_for(settings), mid, [(local(2026, 9, 1), 60_000_000), (local(2026, 10, 1), 61_200_000), (local(2026, 11, 1), 63_000_000)])
    aid = account(c, "shop", "[feeder]", tariffs(c)[0])
    before = draft(c, aid, "2026-09-01", "2026-09-30")
    fix({"c": c, "mid": mid}, "2026-10-01", 80)
    after = ok(c.post(f"{E}/bills/{before['id']}/recalculate", json={"row_version": ok(c.get(f"{E}/bills/{before['id']}"))["row_version"]}))
    assert after["snapshot"]["meters"] == before["snapshot"]["meters"] and after["snapshot"]["notes"] == before["snapshot"]["notes"]


def test_the_preview_shows_what_will_change_and_saves_nothing(feeder):
    f = feeder
    before = f["c"].get(f"{E}/meters/{f['mid']}").json()
    pv = fix(f, "2026-10-11", 80, dry_run=True)
    assert pv["dry_run"] is True and "meter" not in pv
    p = pv["preview"]
    assert (p["ratio"], p["ratio_before"], p["effective_date"], p["drafts"]) == (80, 60, "2026-10-11", 1)
    assert (p["before_kwh"], p["after_kwh"], p["added_kwh"]) == (1800.0, 2400.0, 600.0), "30 on the face since 11.10"
    assert [(m["month"], m["before_kwh"], m["after_kwh"]) for m in p["months"]] == [("2026-10", 1200.0, 1600.0), ("2026-11", 600.0, 800.0)]
    assert p["reading"] == {"face_kwh": 1060.0, "before_kwh": 63600.0, "after_kwh": 84800.0}
    assert f["c"].get(f"{E}/meters/{f['mid']}").json()["ratio"] == before["ratio"] == 60 and used(f, (10, 1), (11, 1)) == 1800.0
    saved = fix(f, "2026-10-11", 80)
    assert saved["preview"] == p and saved["meter"]["ratio"] == 80
    down = fix(f, "2026-10-11", 40, dry_run=True)["preview"]
    assert (down["before_kwh"], down["after_kwh"], down["added_kwh"]) == (2400.0, 1200.0, -1200.0), "a correction of a correction is measured from today"


def test_a_later_correction_from_an_earlier_day_takes_its_place(feeder):
    f = feeder
    fix(f, "2026-10-21", 90)
    fix(f, "2026-10-11", 80, note="from the plate")
    assert (used(f, (10, 1), (10, 11)), used(f, (10, 11), (10, 21)), used(f, (10, 21), (11, 1))) == (600.0, 800.0, 800.0)
    log = ok(f["c"].get(f"{E}/meters/{f['mid']}/ratio"))
    assert [(x["effective_date"], x["ratio"], x["ratio_before"], x["note"], x["voided_at"] is None) for x in log["changes"]] == [
        ("2026-10-11", 80, 60, "from the plate", True), ("2026-10-21", 90, 60, None, False)]
    assert (log["ratio"], log["first_date"], [b["number"] for b in log["bills"]]) == (80, "2026-10-01", [f["sealed"]["number"]])
    fix(f, "2026-10-21", 90)  # and one after it goes on from it
    assert (used(f, (10, 11), (10, 21)), used(f, (10, 21), (11, 1))) == (800.0, 900.0)
    # back to what it was: everything is as before the corrections
    fix(f, "2026-10-01", 60)
    assert used(f, (10, 1), (11, 1)) == 1800.0
    again = ok(f["c"].get(f"{E}/bills/{f['october']['id']}"))["snapshot"]
    assert again["meters"] == f["october"]["snapshot"]["meters"] and again["notes"] == f["october"]["snapshot"]["notes"]


@pytest.mark.parametrize(("day", "ratio", "code", "status"), [
    ("2026-10-11", 60, "ratio_same", 409), ("2126-01-01", 80, "validation", 422), ("2019-01-01", 80, "ratio_before_counter", 422),
    ("2026-10-11", 0, "validation", 422), ("2026-10-11", 10001, "validation", 422), ("soon", 80, "validation", 422)])
def test_what_cannot_be_corrected_is_refused_with_a_reason(feeder, day, ratio, code, status):
    f = feeder
    ok(f["c"].post(f"{E}/bills/{f['sealed']['id']}/void", json={"reason": "x"}))
    r = fix(f, day, ratio, status)
    assert r["code"] == code and r["user_message"]
    assert used(f, (10, 1), (11, 1)) == 1800.0 and ok(f["c"].get(f"{E}/meters/{f['mid']}"))["ratio"] == 60


def test_who_may_correct_and_what_is_recorded(feeder):
    f = feeder
    c, mid = f["c"], f["mid"]
    for user, role in (("omer", "operator"), ("dana", "viewer")):
        bind(c, f["settings"], user, role, "installation", "*")
        r = c.post(f"{E}/meters/{mid}/ratio", json={"revision": 1, "effective_date": "2026-10-11", "ratio": 80}, headers=as_user(user))
        assert r.status_code == 403
        assert c.get(f"{E}/meters/{mid}/ratio", headers=as_user(user)).status_code == 403, "the answer names bills and accounts"
    assert ok(c.post(f"{E}/meters/{mid}/ratio", json={"revision": 9, "effective_date": "2026-10-11", "ratio": 80}), 409)["code"] == "revision_conflict"
    fix(f, "2026-09-20", 80, 409)
    fix(f, "2026-10-11", 80)
    with f["db"].connection(mode="read") as conn:
        rows = conn.execute("SELECT decision, reason, resource_id, details_json FROM audit_log WHERE action = 'energy.meter.ratio' ORDER BY rowid").fetchall()
    assert [(r["decision"], r["reason"], r["resource_id"]) for r in rows if r["decision"] == "allowed" or r["reason"] == "ratio_billed"] == [
        ("refused", "ratio_billed", mid), ("allowed", None, mid)]
    d = json.loads(rows[-1]["details_json"])
    assert (d["ratio"], d["ratio_before"], d["effective_date"], d["drafts"]) == (80, 60, "2026-10-11", 1)


def test_a_retired_meter_and_a_device_that_carries_the_ratio_are_refused(w):  # noqa: F811
    ref = modbus(w, 1, "apt", energy="5000.0")
    mid = connect(w, [pick(ref, "apt")])["items"][0]["meter_id"]
    back(w, mid, now() - dt.timedelta(days=3))
    f = {"c": w["c"], "mid": mid}
    day = (now() - dt.timedelta(days=2)).date().isoformat()
    assert fix(f, day, 40, 422)["code"] == "ratio_included"
    rev = ok(w["c"].get(f"{E}/meters/{mid}"))["revision"]
    ok(w["c"].delete(f"{E}/meters/{mid}", params={"revision": rev}))
    assert fix(f, day, 40, 409)["code"] == "meter_retired"


# ---------------------------------------------------------------- the meter goes on

def test_the_meter_goes_on_counting_with_no_jump(w, forty):  # noqa: F811
    mid, t0 = forty  # 200/5, 1000 on the face
    f = {"c": w["c"], "mid": mid}
    back(w, mid, t0 - dt.timedelta(minutes=5))
    day = ok(w["c"].get(f"{E}/meters/{mid}/ratio"))["first_date"]
    fix(f, day, 80)
    assert ok(w["c"].get(f"{E}/meters/{mid}"))["value_kwh"] == 80_000.0
    for i in range(5, 60):
        state(w, "sensor.r_energy", str(1000 + 0.01 * (i - 4)))
        tick(w, t0 + dt.timedelta(minutes=i))
    m = ok(w["c"].get(f"{E}/meters/{mid}"))
    assert (m["value_kwh"], m["ratio"], m["state"]) == (80_044.0, 80, "reporting"), "1000.55 on the face"
    from test_meters_easy_connect_2780 import used_kwh

    assert used_kwh(w, mid, t0, now()) == 44.0, "0.55 on the face, times 80"
    # a reading by hand and a replacement are typed off the face, and are brought to the same scale
    r = ok(w["c"].post(f"{E}/meters/{mid}/manual-readings", json={"read_at": z(t0 + dt.timedelta(minutes=59)), "value": "1000.55", "unit": "kWh"}))["reading"]
    assert (r["value_kwh"], r["system_kwh"], r["deviation_kwh"]) == (80_044.0, 80_044.0, 0.0)
    pv = ok(w["c"].post(f"{E}/meters/{mid}/replace/preview", json={"revision": m["revision"], "old_final_reading_kwh": 1000.56, "new_start_reading_kwh": 5, "ratio": 20}))
    assert (pv["final"]["last_reading_kwh"], pv["final"]["added_kwh"], pv["start"]["reading_kwh"]) == (80_044.0, 0.8, 100.0)
    state(w, "sensor.r_energy", "5")
    m = ok(w["c"].post(f"{E}/meters/{mid}/replace", json={"revision": m["revision"], "old_final_reading_kwh": 1000.56, "new_start_reading_kwh": 5, "ratio": 20, "confirm": True}))
    assert [(e["start_reading_kwh"], e["end_reading_kwh"]) for e in m["epochs"]] == [(None, 80_044.8), (100.0, None)]
    assert round(used_kwh(w, mid, t0, now() + dt.timedelta(minutes=5)), 2) == 44.8
    with w["db"].connection(mode="read") as conn:
        lives = [tuple(x) for x in conn.execute("SELECT ratio, counted FROM energy_meter_epochs ORDER BY started_at")]
    assert lives == [(40.0, None), (20.0, 10.0)], "the first began with 40; the one after it is counted on the same scale, half of what is right"
    old = ok(w["c"].post(f"{E}/meters/{mid}/manual-readings", json={"read_at": z(t0 + dt.timedelta(minutes=2)), "value": 1000, "unit": "kWh", "dry_run": True}))["reading"]
    assert old["value_kwh"] == 80_000.0, "the life that ended keeps its corrected ratio"


def test_a_corrected_meter_that_is_replaced_inside_a_quarter_hour_loses_nothing(feeder):
    """Both meters add their energy to the quarter hour of the replacement, and nothing says how much of it was whose."""
    f = feeder
    c, db, mid = f["c"], f["db"], f["mid"]
    fix(f, "2026-10-11", 80)
    rev = ok(c.get(f"{E}/meters/{mid}"))["revision"]
    m = ok(c.post(f"{E}/meters/{mid}/replace", json={"revision": rev, "at": _z(local(2026, 11, 2, 0, 7)), "old_final_reading_kwh": 1060.5, "new_start_reading_kwh": 5,
                                                     "ratio": 30, "confirm": True}))
    assert (m["value_kwh"], [(e["start_reading_kwh"], e["end_reading_kwh"]) for e in m["epochs"]]) == (84_800.0, [(None, 84_840.0), (150.0, None)]), "what was last read, until the new one reports"
    with db.connection(mode="read") as conn:
        assert tuple(conn.execute("SELECT ratio, counted FROM energy_meter_epochs WHERE ended_at IS NULL").fetchone()) == (30.0, 22.5)
    feed(st.store_for(f["settings"]), mid, [(local(2026, 11, 2, 0, 12), 5_200 * 22.5), (local(2026, 11, 3), 7_000 * 22.5)])
    assert used(f, (11, 2), (11, 3)) == 0.5 * 80 + 2 * 30
    for step in ("1d", "1h"):
        q = {"from": _z(local(2026, 11, 2)), "to": _z(local(2026, 11, 3)), "step": step}
        items = ok(c.get(f"{E}/meters/{mid}/series", params=q))["items"]
        assert sum(i["kwh"] or 0 for i in items) == pytest.approx(100.0, abs=0.02), step
    assert ok(c.get(f"{E}/meters/{mid}"))["value_kwh"] == 7 * 30
    # the ratio of the new one is corrected as well: from its first whole day on, and the old one stays as it was
    fix(f, "2026-11-03", 60)
    assert ok(c.get(f"{E}/meters/{mid}"))["value_kwh"] == 7 * 60 and used(f, (11, 2), (11, 3)) == 100.0 and used(f, (10, 11), (11, 1)) == 1600.0
    feed(st.store_for(f["settings"]), mid, [(local(2026, 11, 4), 8_000 * 22.5)])
    assert used(f, (11, 3), (11, 4)) == 60.0


def test_a_reading_and_a_calibration_from_before_follow_the_ratio(feeder):
    f = feeder
    c, mid = f["c"], f["mid"]
    ok(c.post(f"{E}/meters/{mid}/manual-readings", json={"read_at": _z(local(2026, 10, 21)), "value": 1041, "unit": "kWh"}))
    rid = ok(c.get(f"{E}/meters/{mid}/manual-readings"))["items"][0]["id"]
    ok(c.post(f"{E}/meters/{mid}/calibrations", json={"effective_date": "2026-10-11", "factor": "1", "anchor_reading_id": rid}))  # one more on the face than counted
    log = ok(c.get(f"{E}/meters/{mid}/manual-readings"))
    assert (log["items"][0]["value_kwh"], log["items"][0]["system_kwh"], log["calibration"]["offset_kwh"]) == (62_460.0, 62_460.0, 60.0)
    fix(f, "2026-10-11", 80)
    log = ok(c.get(f"{E}/meters/{mid}/manual-readings"))
    assert (log["items"][0]["value_kwh"], log["items"][0]["system_kwh"], log["items"][0]["typed_value"]) == (83_280.0, 83_280.0, "1041")
    assert (log["calibration"]["factor"], log["calibration"]["offset_kwh"]) == ("1.0", 80.0), "still one on the face"
    assert ok(c.get(f"{E}/meters/{mid}"))["value_kwh"] == 1061 * 80 and used(f, (10, 11), (11, 1)) == 1600.0
    # a calibration that is made after the correction is measured against the corrected counter
    rid = ok(c.post(f"{E}/meters/{mid}/manual-readings", json={"read_at": _z(local(2026, 11, 2)), "value": 1062, "unit": "kWh"}))["reading"]["id"]
    cal = ok(c.post(f"{E}/meters/{mid}/calibrations", json={"effective_date": "2026-11-02", "factor": "1", "anchor_reading_id": rid}))["calibration"]
    assert cal["offset_kwh"] == 160.0 and ok(c.get(f"{E}/meters/{mid}"))["value_kwh"] == 1062 * 80


# ---------------------------------------------------------------- the power limit

def test_a_larger_ratio_raises_the_power_limit(w, forty):  # noqa: F811
    mid, t0 = forty
    limit = lambda: ok(w["c"].get(f"{E}/meters/{mid}"))["max_kw"]  # noqa: E731
    assert limit() == 140.0  # 40 times 3.45 kW
    body = {"revision": 1, "at": z(t0 + dt.timedelta(minutes=10)), "new_start_reading_kwh": 1000, "confirm": True}
    ok(w["c"].post(f"{E}/meters/{mid}/replace", json={**body, "ratio": 200}))
    assert limit() == 690.0
    ok(w["c"].post(f"{E}/meters/{mid}/replace", json={**body, "revision": 2, "at": z(t0 + dt.timedelta(minutes=20)), "ratio": 20}))
    assert limit() == 690.0, "a smaller one leaves the limit a person may have set"


def test_a_corrected_ratio_raises_the_limit_and_keeps_judging_the_real_power(feeder):
    f = feeder
    c, mid = f["c"], f["mid"]
    assert ok(c.get(f"{E}/meters/{mid}"))["max_kw"] == 100
    assert fix(f, "2026-10-11", 80, dry_run=True)["preview"]["max_kw"] == 280
    fix(f, "2026-10-11", 80)
    assert ok(c.get(f"{E}/meters/{mid}"))["max_kw"] == 280
    # 11.2 real kWh in two minutes is 336 kW, under one and a half times 280; the counter saw 60 / 80 of it
    from smplwise.services import energy_meters as em, meter_ratio

    with f["db"].connection(mode="read") as conn:
        line = meter_ratio.line(conn, mid)
        assert line.counted_max_kw(float(em.get(conn, mid)["max_kw"])) == pytest.approx(210.0)


# ---------------------------------------------------------------- upgrades and backups

def test_a_life_that_ended_before_there_were_ratios_had_none(tmp_path):
    real = Path(dbmod.MIGRATIONS_DIR)
    assert [f.name for f in real.glob("*_meters_ratio_changes.sql")] == ["0266_meters_ratio_changes.sql"] and "0266" in dbmod.GUARDED_MIGRATIONS
    old = tmp_path / "old"
    old.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name[:4]) < 266:
            shutil.copy(f, old / f.name)
    db = Database(tmp_path / "x.db")
    keep = dbmod.MIGRATIONS_DIR
    try:
        dbmod.MIGRATIONS_DIR = old
        db.migrate()
        with db.connection() as conn:
            for mid, status in (("m1", "active"), ("m2", "retired")):
                conn.execute("INSERT INTO energy_meters(id, source_kind, source_ref, display_name, unit, unit_factor, status, max_kw, revision, created_at, updated_at, ratio) "
                             "VALUES (?, 'ha_entity', ?, ?, 'kWh', 1000, ?, 100, 1, 't', 't', 80)", (mid, f"sensor.{mid}", mid, status))
            for i, (mid, a, b, r) in enumerate([("m1", "2026-01-01", "2026-02-01", None), ("m1", "2026-02-01", "2026-03-01", 40), ("m1", "2026-03-01", None, None),
                                                ("m2", "2026-01-01", "2026-02-01", None)]):
                conn.execute("INSERT INTO energy_meter_epochs(id, meter_id, started_at, ended_at, reason, source_ref, created_at, ratio) VALUES (?, ?, ?, ?, 'first', 's', 't', ?)",
                             (f"e{i}", mid, a, b, r))
    finally:
        dbmod.MIGRATIONS_DIR = keep
    assert db.migrate()[0] == 266 and db.ensure_migration_objects() == []
    with db.connection(mode="read") as conn:
        lives = [r["ratio"] for r in conn.execute("SELECT ratio FROM energy_meter_epochs ORDER BY id")]
    assert lives == [1, 40, None, None], "a retired meter's last life was counted with the ratio of the meter"


def test_a_restore_brings_the_corrections_or_the_ratio_of_before_them(feeder):
    from smplwise.services import energy_backup as eback

    f = feeder
    assert "energy_meter_ratio_changes" in eback.MAIN_TABLES
    fix(f, "2026-10-11", 80)
    with f["db"].connection() as conn:
        rows = lambda t: [dict(r) for r in conn.execute(f"SELECT * FROM {t}").fetchall()]  # noqa: E731
        kept = rows("energy_meter_ratio_changes")
        assert [r["ratio"] for r in kept] == [80]
        # an archive of 2.78 says the ratio of its day: the corrections that came later are not of it
        data = {t: rows(t) for t in ("energy_meters", "energy_meter_epochs")}
        data["energy_meters"][0]["ratio"] = 60
        data["energy_meter_epochs"][0]["ratio"] = None
        aside = {"energy_meter_ratio_changes": list(kept)}
        eback.keep_what_is_not_said(conn, data, aside)
        assert aside["energy_meter_ratio_changes"] == [] and data["energy_meters"][0]["ratio"] == 60
        # one of 2.77 knows no ratio at all: the meter keeps the one it has, with its corrections and with what its counter was counted by
        data = {t: rows(t) for t in ("energy_meters", "energy_meter_epochs")}
        for r in (data["energy_meters"][0], data["energy_meter_epochs"][0]):
            del r["ratio"]
        aside = {"energy_meter_ratio_changes": list(kept)}
        eback.keep_what_is_not_said(conn, data, aside)
        assert (data["energy_meters"][0]["ratio"], data["energy_meter_epochs"][0]["ratio"], aside["energy_meter_ratio_changes"]) == (80, 60, kept)


def test_the_provider_reads_a_meter_without_a_ratio_with_no_more_queries(app):
    c, db, settings = app
    mid = add_meter(db, "plain")
    feed(st.store_for(settings), mid, [(local(2026, 9, 1), 1_000_000), (local(2026, 9, 2), 1_010_000)])
    with db.connection(mode="read") as conn:
        seen: list[str] = []
        conn.set_trace_callback(seen.append)
        p = ep.EnergyProvider(conn, st.store_for(settings), now=local(2026, 9, 3).timestamp())
        assert p.consumption(mid, local(2026, 9, 1), local(2026, 9, 2)).wh == 10_000
        conn.set_trace_callback(None)
    assert sum("energy_meter_ratio_changes" in q for q in seen) <= 1
