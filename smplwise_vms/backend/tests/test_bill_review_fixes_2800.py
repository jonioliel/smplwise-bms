"""BILL-REVIEW-FIXES-2800 (docs/changes/BILL-REVIEW-FIXES-2800.md): six corrections of the bills of 2.80.

A correction goes on after its account was deleted. A false jump that was taken off an issued bill is not counted either where the days are
counted from the readings: the months of a resident, the periods of the account and the empty days of a turnover. Days that need no bill do
not wait for one on the page of the resident. The paper says what the consumption of a meter is, also when something was taken off it, and
the note about it is never cut, and no other cause is given for the same difference. Electricity and water; every name and number is invented."""
from __future__ import annotations

import dataclasses
import datetime as dt
import json
import re
import uuid
from decimal import Decimal
from types import SimpleNamespace

import pytest
import test_water_billing_s3 as tap
from energy_billing_world import utc
from resident_bills_world import DANA, NOV, OCT, PHONE_A, build, close
from test_bill_draft_cleanup_2800 import SEPT, bills, first_bill  # noqa: F401 - `bills` is a fixture
from test_bill_jump_hold_2800 import _water
from test_bill_jump_remove_2800 import FALSE, MIDNIGHT, T0, T1, _account, _change, _codes, _meter, _odd, _off, _over_midnight
from test_bill_same_days_2800 import WAPI, _draft, _issue, _water_issue
from test_customer_turnover_2780 import w as turned  # noqa: F401 - the fixture
from test_energy_billing_api import API, OCT1, SEP1, W, w  # noqa: F401 - `w` is the fixture
from test_water_billing_s3 import app, local  # noqa: F401 - `app` is the fixture

from smplwise.db import Database
from smplwise.services import bill_pdf_engine
from smplwise.services import energy_billing as eb
from smplwise.services import energy_formula as fx
from smplwise.services import energy_periods as per
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb
from smplwise.services import water_meters as wm
from smplwise.services.bill_pdf_html import build_html
from smplwise.services.bill_pdf_model import BillSnapshot

USUAL = "הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה."
LESS = "הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה, ופחות מה שהורד ממנה בגלל קפיצה שגויה."


def rid() -> str:
    return uuid.uuid4().hex


def _days(first: str, last: str) -> per.Period:
    return per.Period(dt.date.fromisoformat(first), dt.date.fromisoformat(last) + dt.timedelta(days=1))


def _counted(w: W, aid: str, *days: tuple[str, str], **kw) -> list[str]:
    """kWh of these days, as the months of a resident and the empty days of a turnover are counted."""
    with w.db.connection(mode="read") as conn:
        acc = eb.get_account(conn, aid)
        comp = fx.compile_formula(json.loads(acc["formula_json"]), known=eb.meter_names(w.r).keys())
        return [eb.period_kwh(conn, w.r, acc, _days(*d), comp, **kw)["kwh"] for d in days]


# ---------------------------------------------------------------- 1. the account was deleted

def test_a_correction_is_computed_and_issued_after_its_account_was_deleted(bills):  # noqa: F811
    b = bills("off")
    first = first_bill(b, "off")
    acc = b.c.get(f"{b.base}/accounts/{b.aid}").json()
    assert b.c.delete(f"{b.base}/accounts/{b.aid}", params={"base_revision": acc["revision"]}).status_code in (200, 204)
    d = b.correction(first)
    again = b.post(f"/bills/{d['id']}/recalculate", {"row_version": d["row_version"]})
    out = b.issue(again)
    assert (out["state"], out["revision"], out["total"]) == ("issued", 2, first["total"])
    assert b.c.get(f"{b.base}/bills/{first['id']}").json()["state"] == "void"
    new = b.c.post(f"{b.base}/accounts/{b.aid}/bills", json={"period": SEPT, "client_request_id": rid()})
    assert new.status_code == 404, "a deleted account gets no new bill"


def test_a_false_jump_is_taken_off_a_correction_of_a_deleted_account(w):  # noqa: F811
    _meter(w)
    a = _account(w)
    d = _draft(w, a["id"])
    seen = w.c.get(f"{API}/bills/{d['id']}/before-issue").json()
    first = _issue(w, d, seen["revision"], reason="נבדק").json()
    assert (first["state"], first["kwh"]) == ("issued", "1050.00")
    acc = w.c.get(f"{API}/accounts/{a['id']}").json()
    assert w.c.delete(f"{API}/accounts/{a['id']}", params={"base_revision": acc["revision"]}).status_code in (200, 204)
    fix = w.c.post(f"{API}/bills/{first['id']}/correct", json={"client_request_id": rid()}).json()
    assert _change(w, fix, "400.00", preview=True).json()["amount"] == "650.00"
    done = _issue(w, _off(w, fix)).json()
    assert (done["state"], done["kwh"], done["revision"]) == ("issued", "650.00", 2)


# ---------------------------------------------------------------- 2. what was taken off is not counted elsewhere either

def test_the_months_of_a_bill_of_two_months_come_to_the_bill(w):  # noqa: F811
    _meter(w, jump=(T0, T1, 400_900), end=utc(2026, 10, 31, 22), total=1_050_000)
    w.clock.at = utc(2026, 11, 2, 9)
    a = _account(w)
    months = ("2026-09-01", "2026-09-30"), ("2026-10-01", "2026-10-31")
    d = _off(w, _draft(w, a["id"], {"from": "2026-09-01", "to": "2026-10-31"}))
    before = _counted(w, a["id"], *months)
    assert sum(map(float, before)) == pytest.approx(1050, abs=0.02), "a draft is no decision yet"
    issued = _issue(w, d).json()
    after = _counted(w, a["id"], *months)
    assert issued["kwh"] == "650.00" and sum(map(float, after)) == pytest.approx(650, abs=0.02)
    assert (float(before[0]) - float(after[0]), before[1]) == (pytest.approx(400), after[1]), "only the month that had the jump"
    w.c.post(f"{API}/bills/{issued['id']}/void", json={"reason": "טעות"})
    assert _counted(w, a["id"], *months) == before, "a cancelled bill takes nothing off"


def test_the_part_of_a_jump_after_the_last_bill_is_not_counted(w):  # noqa: F811
    sept, _octo = _over_midnight(w)
    first_days = ("2026-10-01", "2026-10-14")
    [before] = _counted(w, sept["account_id"], first_days)
    assert _issue(w, _off(w, sept, "400.00")).status_code == 200
    assert float(before) - float(_counted(w, sept["account_id"], first_days)[0]) == pytest.approx(200)
    # counted by the hour, as between two customers: from an hour after midnight nothing of it is left
    later = (OCT1 + dt.timedelta(hours=1), OCT1 + dt.timedelta(days=14))
    [rest] = _counted(w, sept["account_id"], first_days, window=later)
    assert float(rest) == pytest.approx(w.r.consumption("m1", *later).wh / 1000, abs=0.01)


def test_what_two_bills_took_off_is_taken_off_once(w):  # noqa: F811
    sept, octo = _over_midnight(w)
    [before] = _counted(w, sept["account_id"], ("2026-09-16", "2026-10-14"))
    assert _issue(w, _off(w, sept, "400.00")).status_code == 200
    octo = w.c.post(f"{API}/bills/{octo['id']}/recalculate", json={"row_version": octo["row_version"]}).json()
    assert _issue(w, octo).status_code == 200
    assert float(before) - float(_counted(w, sept["account_id"], ("2026-09-16", "2026-10-14"))[0]) == pytest.approx(400)


def test_the_periods_of_the_account_and_the_chart_of_the_next_bill_follow(w):  # noqa: F811
    """September was billed in two halves, so its line in the history of the account is counted from the readings."""
    _meter(w, end=utc(2026, 10, 31, 22), total=1_050_000)
    w.clock.at = utc(2026, 11, 2, 9)
    a = _account(w)
    halves = [_draft(w, a["id"], {"from": f"2026-09-{x}", "to": f"2026-09-{y}"}) for x, y in (("01", "15"), ("16", "30"))]
    issued = [_issue(w, d).json() for d in (_off(w, halves[0]), halves[1])]
    billed = sum(float(b["kwh"]) for b in issued)
    with w.db.connection(mode="read") as conn:
        reads: list[str] = []
        conn.set_trace_callback(reads.append)
        rows = eb.account_history(conn, w.r, eb.get_account(conn, a["id"]), 24, True, now=w.clock.at)["periods"]
        conn.set_trace_callback(None)
    [september] = [r for r in rows if r["from"] == "2026-09-01"]
    assert (september["source"], float(september["kwh"])) == ("readings", pytest.approx(billed, abs=0.02))
    assert len([q for q in reads if "FROM energy_bills" in q]) == 3, "the bills of a list are read once"
    october = _draft(w, a["id"], {"from": "2026-10-01", "to": "2026-10-31"})
    assert float(october["snapshot"]["history"]["previous"][-1]["kwh"]) == pytest.approx(billed, abs=0.02)


def test_water_that_was_taken_off_is_not_counted_in_a_part_of_the_bill(app):  # noqa: F811
    """50 L an hour, and 1 m3 on the 5th that was never there.

    By hand: 6 days x 24 h x 50 L = 7.200 m3 and 4 days are 4.800; with the false one 8.200. Not 3 m3: a step above fifty times the limit is not counted
    since METER-LEVEL-MEMORY-2800, and that is 50 x (20 x 1.5 + 20) L = 2.5 m3."""
    c, d = _water(app, 20.0, {local(10, 5, 8): 1_000_000})
    settings = app[1]

    def counted(first: str, last: str) -> str:
        with Database(settings.db_path).connection(mode="read") as conn:
            provider, acc = wb.provider_for(conn, settings), wb.get_account(conn, d["account_id"])
            return wb.period_m3(conn, provider, acc, _days(first, last), fx.compile_formula(json.loads(acc["formula_json"]), known=eb.meter_names(provider).keys()))["m3"]

    assert (counted("2026-10-01", "2026-10-06"), counted("2026-10-07", "2026-10-10")) == ("8.200", "4.800")
    [line] = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()["readings"]
    body = {"row_version": d["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": "1.000", "reason": FALSE}
    assert _water_issue(c, c.post(f"{WAPI}/bills/{d['id']}/jumps", json=body).json()).status_code == 200
    assert (counted("2026-10-01", "2026-10-06"), counted("2026-10-07", "2026-10-10")) == ("7.200", "4.800")


def test_water_so_far_is_without_the_part_that_the_bill_before_took_off(app):  # noqa: F811
    """3 m3 that were never there, half an hour before and half after the midnight between two bills. The open period says so before it has a bill."""
    c, settings = app
    ids = tap.setup_billing(c, settings)  # 50 L an hour in September
    aid = tap.account(c, ids, "דירה 12", {"m": ids["apt"]}, period_anchor_day=6)["id"]
    db, store, midnight = Database(settings.db_path), wm.store_for(settings), local(10, 6)
    with db.connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = 20 WHERE id = ?", (ids["apt"],))
    for ts in range(local(10, 1) + 3600, local(10, 12) + 1, 3600):
        if ts != midnight:
            store.apply([st.Sample(ids["apt"], ts, 1_000_000 + (ts - local(9, 1)) // 3600 * 50_000 + (3_000_000 if ts > midnight else 0), 20.0)], tap.TZ)
    r = c.post(f"{WAPI}/accounts/{aid}/bills", json={"period": {"from": "2026-09-06", "to": "2026-10-05"}, "client_request_id": rid()})
    assert r.status_code == 201, r.text
    d = r.json()
    now = lambda: c.get(f"{WAPI}/accounts/{aid}/status").json()  # noqa: E731
    before = now()
    assert before["period"]["from"] == "2026-10-06"
    [line] = [x for x in c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()["readings"] if x["kind"] == "jump"]
    body = {"row_version": d["row_version"], "meter_id": ids["apt"], "at": line["at"], "amount": "3.000", "reason": FALSE}
    off = c.post(f"{WAPI}/bills/{d['id']}/jumps", json=body)
    assert off.status_code == 200 and now()["m3_so_far"] == before["m3_so_far"], "a draft is no decision yet"
    assert _water_issue(c, off.json()).status_code == 200
    after = now()
    assert float(before["m3_so_far"]) - float(after["m3_so_far"]) == pytest.approx(1.5, abs=0.002)
    assert float(before["meters"][0]["consumption_m3"]) - float(after["meters"][0]["consumption_m3"]) == pytest.approx(1.5, abs=0.002)
    assert all(float(after[k]) < float(before[k]) for k in ("m3_forecast", "amount_so_far"))


def _jumps(readings, meter: str, a: dt.datetime, b: dt.datetime, wh: int) -> None:
    """The counter shows `wh` more from `b` on, and nothing was read since `a`."""
    m = readings.m[meter]
    m.readings = [(at, v + (wh if at >= b else 0), reset) for at, v, reset in m.readings if not a < at < b]
    readings.odd = [_odd(wh, (a, b, wh), meter=meter)]


def test_the_empty_days_of_a_turnover_are_without_it(turned):  # noqa: F811
    """He left on 31 August, and the next one comes on 15 September. The jump was over the last midnight of August."""
    midnight = utc(2026, 8, 31, 21)
    _jumps(turned.r, "m5", midnight - dt.timedelta(hours=1), midnight + dt.timedelta(hours=1), 400_000)
    empty = lambda: turned.preview(ends_on="2026-08-31")["accounts"][0]["empty"]  # noqa: E731
    assert empty()["quantity"] == "536.00"
    fix = turned.ask("POST", f"{API}/bills/{turned.august['id']}/correct", {"client_request_id": rid()}, expect=201)
    turned.issue(_off(turned, fix, "400.00", meter="m5"))
    assert (empty()["quantity"], empty()["period"]["days"]) == ("336.00", 14)


@pytest.fixture()
def home(settings, monkeypatch):
    yield build(settings, monkeypatch)
    close()


def test_a_month_of_a_resident_is_without_it_also_when_the_bill_is_of_other_days(home):
    a, b = utc(2026, 10, 10, 3), utc(2026, 10, 10, 9)
    _jumps(home.readings, "m1", a, b, 400_000)
    home.sign_in(DANA, PHONE_A)

    def october() -> dict:
        return next(m for m in home.get(DANA, "/usage")["items"][0]["months"] if m["month"] == "2026-10")

    assert october()["quantity"] == "1145.00"
    d = home.bill(DANA, ("2026-10-01", "2026-10-15"), issue=False)
    line = home.api("GET", f"/energy/bills/{d['id']}/before-issue")["readings"][0]
    d = home.api("POST", f"/energy/bills/{d['id']}/jumps", {"row_version": d["row_version"], "meter_id": "m1", "at": line["at"], "amount": "400.00", "reason": FALSE})
    assert october()["quantity"] == "1145.00"
    home.issue(d)
    got = october()
    assert (got["quantity"], got["complete"]) == ("745.00", True)
    assert FALSE not in json.dumps(home.get(DANA, "/usage"), ensure_ascii=False)


# ---------------------------------------------------------------- 3. no bill needed

def test_days_that_need_no_bill_do_not_wait_for_one(home):
    aid = home.accounts[DANA]["id"]
    home.sign_in(DANA, PHONE_A)
    waits = lambda: [(u["period"]["start"], u["period"]["end"]) for u in home.get(DANA)["unbilled"]]  # noqa: E731
    b = home.bill(DANA, OCT)
    home.api("POST", f"/energy/bills/{b['id']}/void", {"reason": "טעות"})
    assert waits() == [(OCT[0], NOV[1])]
    home.api("POST", f"/energy/accounts/{aid}/days-without-bill", {"from": OCT[0], "to": OCT[1], "reason": "הדירה הייתה ריקה"})
    assert waits() == [NOV]
    assert "הדירה הייתה ריקה" not in json.dumps(home.get(DANA), ensure_ascii=False), "why is not for the resident"
    home.api("DELETE", f"/energy/accounts/{aid}/days-without-bill?from={OCT[0]}&to={OCT[1]}")
    assert waits() == [(OCT[0], NOV[1])]


# ---------------------------------------------------------------- 4. the sentence of the paper

def _plain(html: str) -> str:
    return re.sub(r"<[^>]+>", "", html)


def _papers(snapshot: dict, monkeypatch) -> list[str]:
    """The page, and the plain layout that stands in for it."""
    said: list[str] = []
    s = BillSnapshot.from_billing_snapshot(snapshot)
    fpdf = pytest.importorskip("fpdf")
    cell = fpdf.FPDF.multi_cell
    monkeypatch.setattr(fpdf.FPDF, "multi_cell", lambda self, w, h=None, text="", *a, **k: (said.append(text), cell(self, w, h, text, *a, **k))[1])
    bill_pdf_engine.render_fpdf2(s, None)
    monkeypatch.undo()
    return [_plain(build_html(s, False)), " ".join(said)]


def test_the_paper_says_what_the_consumption_is_when_something_was_taken_off(w, monkeypatch):  # noqa: F811
    _meter(w)
    d = _draft(w, _account(w)["id"])
    for text in _papers(d["snapshot"], monkeypatch):
        assert USUAL in text and LESS not in text
    for text in _papers(_off(w, d)["snapshot"], monkeypatch):
        assert LESS in text and USUAL not in text


def test_the_paper_of_water_says_it_too(app, monkeypatch):  # noqa: F811
    c, d = _water(app, 20.0, {local(10, 5, 8): 1_000_000})
    [line] = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()["readings"]
    body = {"row_version": d["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": "1.000", "reason": FALSE}
    off = c.post(f"{WAPI}/bills/{d['id']}/jumps", json=body).json()
    for text in _papers(d["snapshot"], monkeypatch):
        assert USUAL in text and LESS not in text
    for text in _papers(off["snapshot"], monkeypatch):
        assert LESS in text and USUAL not in text


# ---------------------------------------------------------------- 5. the note is never cut

def test_the_note_of_what_was_taken_off_is_there_after_forty_others(w):  # noqa: F811
    _meter(w)
    m = w.r.m["m1"]
    last = m.readings.pop()
    for i in range(1, 51):  # the counter began again fifty times
        w.r.read("m1", T1 + dt.timedelta(hours=i), 100, reset=True)
    w.r.read("m1", last[0], 1_000)
    d = _draft(w, _account(w)["id"])
    assert _codes(d).count("meter_reset") == 40 == len(_codes(d))
    off = _off(w, d)
    assert _codes(off).count("jump_removed") == 1 and len(_codes(off)) == 40
    assert "400.00" in _plain(build_html(BillSnapshot.from_billing_snapshot(off["snapshot"]), False))


@pytest.mark.parametrize("jumps", [1, 3])
def test_the_other_notes_make_place_and_keep_their_order(jumps):
    def notes(code: str, n: int) -> list[dict]:
        return [{"code": code, "text_he": f"{code} {i}"} for i in range(n)]

    first, last = notes("meter_reset", 45), notes("period_split", 5)
    kept = eb.kept_notes([*first, *notes("jump_removed", jumps), *last], 40)
    assert kept == [*first[:40 - jumps], *notes("jump_removed", jumps)]
    few = [*first[:3], *notes("jump_removed", jumps), *last]
    assert eb.kept_notes(few, 40) == few
    many = eb.kept_notes([*first, *notes("jump_removed", 60)], 40)
    assert many == notes("jump_removed", 60), "each of them is said"


def test_water_keeps_the_note_too_and_the_paper_takes_more_than_forty_of_them(app, monkeypatch):  # noqa: F811
    c, d = _water(app, 20.0, {local(10, 5, 8): 1_000_000})
    monkeypatch.setattr(wb, "MAX_NOTES", 0)
    [line] = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()["readings"]
    body = {"row_version": d["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": "1.000", "reason": FALSE}
    off = c.post(f"{WAPI}/bills/{d['id']}/jumps", json=body).json()
    assert _codes(off) == ["jump_removed"]
    many = {**off["snapshot"], "notes": off["snapshot"]["notes"] * 60}
    assert len(BillSnapshot.from_billing_snapshot(many).notes) == 60


# ---------------------------------------------------------------- 6. each cause says only its own part

def _why(b: dict) -> list[tuple[str, str]]:
    """What the bill says of a consumption that is not what the readings say, in both languages."""
    notes = [n for n in b["snapshot"]["notes"] if n["code"] in ("jump_removed", "reading_difference")]
    return list(zip((n["text"] for n in eb.note_texts(notes, "he")), (n["text"] for n in eb.note_texts(notes, "en")), strict=True))


def _calibrated(w: W, monkeypatch, factor: str) -> None:
    counted = w.r.consumption

    def consumption(mid: str, a: dt.datetime, b: dt.datetime):
        c = counted(mid, a, b)
        return dataclasses.replace(c, wh=int(c.wh * Decimal(factor))) if mid == "m1" and c.wh is not None else c

    monkeypatch.setattr(w.r, "consumption", consumption)
    monkeypatch.setattr(w.r, "calibrations", lambda mid, _a, _b: [SimpleNamespace(effective_date="2026-09-01", factor=Decimal(factor), offset_wh=0)] if mid == "m1" else [], raising=False)


def test_a_difference_that_was_taken_off_has_no_other_cause(w):  # noqa: F811
    _meter(w)
    d = _off(w, _draft(w, _account(w)["id"]))
    for b in (d, _issue(w, d).json()):
        [(he, en)] = _why(b)
        assert b["kwh"] == "650.00" and he.startswith("הורדו 400.00 קוט״ש") and en.startswith("400.00 kWh were taken off")


@pytest.mark.parametrize("factor,kwh,rest", [("1.02", "671.00", "21.00"), ("0.98", "629.00", "21.00")])
def test_a_calibration_beside_a_jump_that_was_taken_off_says_its_own_part(w, monkeypatch, factor, kwh, rest):  # noqa: F811
    _calibrated(w, monkeypatch, factor)
    _meter(w)
    d = _draft(w, _account(w)["id"])
    [(he, en)] = _why(d)
    whole = str(1050 * Decimal(factor))
    assert f"({whole} קוט״ש) שונה מהפרש הקריאות (1050.00 קוט״ש) בגלל כיול או קריאה ידנית" in he and f"({whole} kWh) differs" in en, "nothing was taken off yet"
    d = _off(w, d)
    said = dict(zip(("other", "off"), _why(d), strict=True))
    assert d["kwh"] == kwh and said["off"][0].startswith("הורדו 400.00 קוט״ש") and said["off"][1].startswith("400.00 kWh were taken off")
    he, en = said["other"]
    assert f"שונה ב-{rest} קוט״ש מהפרש הקריאות" in he and "כיול או קריאה ידנית" in he and "1050" not in he
    assert f"differs by {rest} kWh from the difference of its readings" in en and "calibration or a manual reading" in en and "1050" not in en


def test_a_jump_larger_than_what_was_measured_has_no_other_cause():
    """A bill is never below zero, and that is no calibration."""
    off = [(SimpleNamespace(), Decimal(500_000))]
    window = SimpleNamespace(start=SimpleNamespace(reading_wh=0, at=SEP1), end=SimpleNamespace(reading_wh=499_000, at=OCT1), resets=[], uncounted=[], removed=off)
    assert eb._opening_notes("m1", "ראשי", window, "reading", Decimal(0), "Asia/Jerusalem") == []
