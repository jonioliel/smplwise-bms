"""BILL-JUMP-HOLD-2800: a bill with a jump that is beyond what its meter ordinarily does stays a draft until whoever manages the bills approves it
with a reason, however the bill was made and in whichever way it would be issued. The other bills go on. A jump that is ordinary for the meter, or
that hardly changes the bill, is said and stops nothing. Electricity and water.

The rule for one meter is in test_meter_pace_2800.py. Here: the bill, on fakes (the world of test_energy_billing_api) and on the real store."""
from __future__ import annotations

import json

import pytest

from energy_billing_world import utc
from smplwise.db import Database
from smplwise.errors import ApiError
from smplwise.services import before_issue
from smplwise.services import bill_ledger as bl
from smplwise.services import energy_billing as eb
from smplwise.services import energy_counter as ec
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb
from smplwise.services import water_meters as wm
from test_bill_same_days_2800 import MAIN, WAPI, _backdate, _days, _draft, _issue, _notices, _water_issue
from test_energy_billing_api import API, W, add_account, golden_readings, rid, setup_billing, w  # noqa: F401 - `w` is the fixture
from test_water_billing_s3 import NOW, TZ, account, app, local  # noqa: F401 - `app` is the fixture
from test_water_billing_s3 import setup_billing as water_world

T0, T1 = utc(2026, 9, 10, 8), utc(2026, 9, 10, 9)
WHY = "נבדק מול המונה: עומס אמיתי"


def _jump(wh: int, beyond: int | None, over: int | None = None, meter: str = "m1", at=T1) -> tuple:
    return (meter, T0, at, "jump", wh, beyond, over)


def _one(w: W, *odd: tuple, formula: str = MAIN) -> dict:
    """An account whose bill of September is 776.20 kWh."""
    golden_readings(w)
    w.r.odd = list(odd)
    return setup_billing(w, formula, auto_mode="off")["account"]


def _more(w: W, a: dict, formula: str) -> dict:
    """Another account of the same customer."""
    return add_account(w, w.c.get(f"{API}/accounts/{a['id']}").json()["customer"]["id"], w.c.get(f"{API}/tariffs").json()["items"][0]["id"], formula)


def _auto(w: W, *accounts: str) -> eb.AutoOutcome:
    with w.db.connection() as conn:
        for aid in accounts:
            _backdate(conn, "energy_accounts", aid)
    return eb.auto_generate(w.db, now=utc(2026, 10, 2, 9))


def _bill(w: W, aid: str) -> dict:
    [row] = w.c.get(f"{API}/bills", params={"account_id": aid}).json()["items"]
    return row


def _events(w: W, bill: dict) -> list[dict]:
    return w.c.get(f"{API}/bills/{bill['id']}/events").json()["items"]


# ---------------------------------------------------------------- the approval

def test_an_unusual_jump_needs_an_approval_and_a_reason(w):
    a = _one(w, _jump(400_000, 390_000))
    d = _draft(w, a["id"])
    seen = _days(w, d)
    assert seen["reason_required"] and [(r["kind"], r["amount"]) for r in seen["readings"]] == [("jump", "390.00")] and seen["small"] == []
    assert _issue(w, d).json()["code"] == "issue_needs_confirmation"
    for reason in (None, "", "   "):
        r = _issue(w, d, seen["revision"], reason=reason)
        assert (r.status_code, r.json()["code"], r.json()["details"]) == (422, "issue_reason_required", {"fields": ["reason"]})
    assert _bill(w, a["id"])["state"] == "draft"
    assert _issue(w, d, "0" * 16, reason=WHY).json()["code"] == "issue_needs_confirmation"  # a reason for something else that was seen
    assert _issue(w, d, seen["revision"], reason=f"  {WHY} ").json()["state"] == "issued"


def test_the_reason_is_in_the_history_of_the_bill_and_not_in_the_audit_log(w):
    a = _one(w, _jump(400_000, 390_000))
    d = _draft(w, a["id"])
    assert _issue(w, d, _days(w, d)["revision"], reason=WHY).status_code == 200
    said = _events(w, d)[-1]
    assert said["action"] == "issue_confirmed" and said["actor"]["display_name"] and said["details"]["reason"] == WHY
    with w.db.connection(mode="read") as conn:
        rows = [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'energy.bill.issue_confirmed'").fetchall()]
    assert len(rows) == 1 and rows[0]["reason_written"] is True and rows[0]["readings"][0]["amount"] == "390.00" and WHY not in json.dumps(rows, ensure_ascii=False)


def test_days_that_were_billed_already_need_no_reason(w):
    a = _one(w)
    b = _more(w, a, MAIN)
    assert _issue(w, _draft(w, a["id"])).status_code == 200
    d = _draft(w, b["id"])
    seen = _days(w, d)
    assert seen["billed"] and not seen["reason_required"]
    assert _issue(w, d, seen["revision"]).status_code == 200


# ---------------------------------------------------------------- which jump waits

@pytest.mark.parametrize("wh,beyond,waits", [
    (400_000, 0, False),        # a large load that is ordinary for this meter
    (7_600, 7_600, False),      # beyond its pace, and under 1 % of the rest of the bill
    (7_800, 7_800, True),       # above it
    (400_000, None, True),      # nothing to compare with
])
def test_a_jump_waits_only_when_it_is_unusual_and_changes_the_bill(w, wh, beyond, waits):
    a = _one(w, _jump(wh, beyond))
    d = _draft(w, a["id"])
    seen = _days(w, d)
    assert bool(seen["readings"]) is waits and bool(seen["small"]) is not waits and bool(seen["revision"]) is waits
    assert _issue(w, d).status_code == (409 if waits else 200)


def test_small_jumps_are_judged_together_and_told_in_one_line_when_they_stop_nothing(w):
    days = lambda *ds: [_jump(2_000, 2_000, at=utc(2026, 9, d, 9)) for d in ds]  # noqa: E731
    a = _one(w, *days(11, 12, 13))
    d = _draft(w, a["id"])
    seen = _days(w, d)
    assert seen["readings"] == [] and [(r["count"], r["amount"], r["day"], r["last_day"]) for r in seen["small"]] == [(3, "6.00", "2026-09-11", "2026-09-13")]
    w.r.odd = days(11, 12, 13, 14)
    seen = _days(w, d)
    assert seen["small"] == [] and [(r["day"], r["amount"]) for r in seen["readings"]] == [(f"2026-09-{x}", "2.00") for x in (11, 12, 13, 14)]


def test_the_jumps_of_one_day_are_one_line(w):
    a = _one(w, *[_jump(20_000, 20_000, at=utc(2026, 9, 10, h)) for h in range(9, 15)])
    [row] = _days(w, _draft(w, a["id"]))["readings"]
    assert (row["count"], row["amount"], row["at"]) == (6, "120.00", "2026-09-10T09:00:00Z")


def test_the_part_of_the_meter_in_the_bill_is_what_counts(w):
    """A tenth of the meter: the same jump, against the same tenth. And a meter that is taken off, against what is left of the bill."""
    a = _one(w, _jump(7_600, 7_600), formula=f"{MAIN} * 0.1")
    assert _days(w, _draft(w, a["id"]))["readings"] == []
    b = _more(w, a, f"{MAIN} - [מזגן לובי]")
    w.r.odd = [_jump(7_000, 7_000, meter="m2")]
    assert [r["meter"]["id"] for r in _days(w, _draft(w, b["id"]))["readings"]] == ["m2"]


# ---------------------------------------------------------------- a limit that is too low

def test_a_meter_far_above_its_limit_every_day_is_asked_about_once(w):
    a = _one(w, *[_jump(100_000, 0, 600_000)] * 3)
    d = _draft(w, a["id"])
    seen = _days(w, d)
    assert [(r["kind"], r["count"], r["amount"], r["pace"]) for r in seen["readings"]] == [("low_limit", 3, "300.00", 600_000)] and seen["reason_required"]
    assert _bill(w, a["id"])["waits_for"] == "meter_limit"
    assert _issue(w, d, seen["revision"], reason="המגבלה נמוכה, הצריכה נכונה").status_code == 200
    w.r.odd = [_jump(100_000, 0, 600_000)]
    again = _days(w, _draft(w, _more(w, a, MAIN)["id"]))  # another account on the same meter
    assert again["readings"] == [] and [r["kind"] for r in again["small"]] == ["low_limit"] and not again["reason_required"]


@pytest.mark.parametrize("pace,asked", [(1_800_000, False), (1_900_000, True)])
def test_a_meter_that_was_asked_about_is_asked_again_only_far_above_what_was_approved(w, pace, asked):
    a = _one(w, _jump(100_000, 0, 600_000))
    d = _draft(w, a["id"])
    assert _issue(w, d, _days(w, d)["revision"], reason=WHY).status_code == 200
    w.r.odd = [_jump(100_000, 0, pace)]
    assert bool(_days(w, _draft(w, _more(w, a, MAIN)["id"]))["readings"]) is asked


# ---------------------------------------------------------------- however the bill is made

def test_the_automatic_generation_leaves_that_bill_and_issues_the_others(w):
    a = _one(w, _jump(400_000, 390_000))
    b = _more(w, a, "[מזגן לובי]")
    out = _auto(w, a["id"], b["id"])
    assert (out.created, out.issued, out.failed) == (2, 1, 0)
    held, gone = _bill(w, a["id"]), _bill(w, b["id"])
    assert (held["state"], held["waits_for"], gone["state"]) == ("draft", "meter_reading", "issued")
    assert "קריאה חריגה" in _notices(w.db, "energy.bill_draft")[0]["body"]
    again = eb.auto_generate(w.db, now=utc(2026, 10, 3, 9))
    assert (again.created, again.issued) == (0, 0) and _bill(w, a["id"])["state"] == "draft"  # and it is never issued later by itself
    assert _issue(w, held, _days(w, held)["revision"], reason=WHY).json()["state"] == "issued"


def test_an_ordinary_jump_does_not_stop_the_automatic_generation(w):
    a = _one(w, _jump(400_000, 0))
    assert _auto(w, a["id"]).issued == 1


def test_a_low_limit_stops_the_automatic_generation_with_its_own_words(w):
    a = _one(w, _jump(400_000, 0, 600_000))
    assert _auto(w, a["id"]).issued == 0 and _bill(w, a["id"])["waits_for"] == "meter_limit"
    assert "המגבלה של אחד המונים כנראה נמוכה מדי" in _notices(w.db, "energy.bill_draft")[0]["body"]


def test_a_draft_that_a_person_made_says_what_it_waits_for_and_a_new_computation_updates_it(w):
    a = _one(w, _jump(400_000, 390_000))
    d = _draft(w, a["id"])
    assert d["waits_for"] == "meter_reading" and _bill(w, a["id"])["waits_for"] == "meter_reading"
    w.r.odd = []
    d = w.c.post(f"{API}/bills/{d['id']}/recalculate", json={"row_version": d["row_version"]}).json()
    assert d["waits_for"] is None
    assert [e["action"] for e in _events(w, d)] == ["draft", "reading_waits", "recalculate", "reading_waits"]
    assert _issue(w, d).status_code == 200


def test_a_correction_waits_like_every_bill(w):
    a = _one(w)
    first = _issue(w, _draft(w, a["id"])).json()
    w.r.odd = [_jump(400_000, 390_000)]
    fix = w.c.post(f"{API}/bills/{first['id']}/correct", json={"client_request_id": rid()}).json()
    assert fix["waits_for"] == "meter_reading" and _issue(w, fix).json()["code"] == "issue_needs_confirmation"
    assert w.c.get(f"{API}/bills/{first['id']}").json()["state"] == "issued"  # the bill it corrects stands until then
    assert _issue(w, fix, _days(w, fix)["revision"], reason=WHY).json()["state"] == "issued"
    assert w.c.get(f"{API}/bills/{first['id']}").json()["state"] == "void"


@pytest.mark.parametrize("seen,reason,code", [(None, None, "issue_needs_confirmation"), ("x", WHY, "issue_needs_confirmation"), ("exact", None, "issue_reason_required")])
def test_no_way_of_issuing_a_bill_passes_by_the_check(w, seen, reason, code):
    """The issue itself refuses, whoever calls it, and it cannot be called without what was found."""
    a = _one(w, _jump(400_000, 390_000))
    d = _draft(w, a["id"])
    how = {"actor": None, "issue_date": eb._date("2026-10-02"), "request_id": None, "client_request_id": None}
    with w.db.connection() as conn:
        row, acc = eb.get_bill(conn, d["id"]), eb.get_account(conn, a["id"])
        comp = eb.compute(conn, w.r, acc, eb.per.Period(eb._date("2026-09-01"), eb._date("2026-10-01")))
        found = before_issue.look(eb.KIND, conn, row, comp.snapshot, comp.readings)
        with pytest.raises(ApiError) as refused:
            eb.seal(conn, row, comp, **how, found=found, seen=found.revision if seen == "exact" else seen, reason=reason)
        assert refused.value.code == code and eb.get_bill(conn, d["id"])["state"] == "draft"
        with pytest.raises(TypeError):
            bl.seal(eb.KIND, conn, row, comp, **how, clock=eb.now_utc)


# ---------------------------------------------------------------- the real store

def _water(app, limit: float, extra: dict[int, int]) -> tuple:
    """The apartment's meter counts 50 L an hour, a reading an hour; `extra` adds to its value from that time on."""
    c, settings = app
    ids = water_world(c, settings)
    a = account(c, ids, "דירה 12", {"m": ids["apt"]})
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (limit, ids["apt"]))
    store = wm.store_for(settings)
    for ts in range(local(10, 1) + 3600, local(10, 12) + 1, 3600):
        more = sum(v for t, v in extra.items() if t <= ts)
        store.apply([st.Sample(ids["apt"], ts, 1_000_000 + (ts - local(9, 1)) // 3600 * 50_000 + more, limit)], TZ)
    r = c.post(f"{WAPI}/accounts/{a['id']}/bills", json={"period": {"from": "2026-10-01", "to": "2026-10-10"}, "client_request_id": rid()})
    assert r.status_code == 201, r.text
    return c, r.json()


def test_water_waits_for_a_false_jump_also_when_the_limit_is_too_low(app):
    # By hand: in that hour the meter showed 2 m3 more than it measured, and it measured 0.05 m3, so the step is 2.050 m3. A limit of 20 L an hour allows
    # 20 x 1.5 + 20 = 50 L in an hour, and fifty times that is 2.5 m3: a step of 3.050 m3, which this test had until 2.79, is not counted any more.
    c, d = _water(app, 20.0, {local(10, 5, 8): 2_000_000})
    seen = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()
    assert d["waits_for"] == "meter_reading" and [(r["kind"], r["day"], r["amount"]) for r in seen["readings"]] == [("jump", "2026-10-05", "2.050")]
    assert _water_issue(c, d, seen["revision"]).json()["code"] == "issue_reason_required"
    assert _water_issue(c, d, seen["revision"], WHY).status_code == 200


def test_a_jump_above_fifty_times_the_limit_is_not_counted_and_waits_all_the_same(app):
    """METER-LEVEL-MEMORY-2800. By hand: 240 h x 50 L = 12.000 m3 were used. The step of that hour is 3 + 0.050 = 3.050 m3, more than the 2.5 m3 above, so
    it is not counted, with the 0.050 that is in it: 11.950. Until 2.79 it was 15.000."""
    c, d = _water(app, 20.0, {local(10, 5, 8): 3_000_000})
    seen = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()
    assert (d["m3"], d["waits_for"]) == ("11.950", "meter_reading")
    assert [(r["kind"], r["day"], r["amount"], r["take_off"]) for r in seen["readings"]] == [("uncounted", "2026-10-05", "3.050", None)]
    assert _water_issue(c, d, seen["revision"]).json()["code"] == "issue_reason_required"
    assert _water_issue(c, d, seen["revision"], WHY).status_code == 200


def test_water_that_is_always_above_its_limit_is_issued(app):
    c, d = _water(app, 20.0, {})
    seen = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()
    assert d["waits_for"] is None and seen["readings"] == [] and seen["revision"] is None
    assert _water_issue(c, d).status_code == 200


def test_the_automatic_water_bill_waits_and_says_why(app):
    c, settings = app
    ids = water_world(c, settings)
    a = account(c, ids, "דירה 12", {"m": ids["apt"]})
    db, at = Database(settings.db_path), local(9, 10)
    with wm.store_for(settings).db.connection() as conn:  # a jump of 20 m3 in September
        mid = conn.execute("SELECT meter_id FROM meter_map WHERE ext_id = ?", (ids["apt"],)).fetchone()[0]
        conn.execute("UPDATE readings SET value_wh = value_wh + 20000000 WHERE meter_id = ? AND ts >= ?", (mid, at))
        conn.execute("UPDATE readings SET flags = flags | ? WHERE meter_id = ? AND ts = ?", (ec.F_JUMP_ACCEPTED, mid, at + 3600))
        conn.execute("UPDATE readings SET flags = flags | ? WHERE meter_id = ? AND ts = ?", (ec.F_GLITCH, mid, at))
    with db.connection() as conn:
        _backdate(conn, "water_accounts", a["id"])
    out = wb.auto_generate(db, settings, now=NOW)
    [row] = c.get(f"{WAPI}/bills", params={"account_id": a["id"]}).json()["items"]
    assert (out.created, out.issued, row["state"], row["waits_for"]) == (1, 0, "draft", "meter_reading")
    assert "קריאה חריגה" in _notices(db, "water.bill_draft")[0]["body"]


@pytest.mark.parametrize("load,extra,waits", [
    (120_000, 0, []),                  # 120 kW all day, a limit of 10: every reading is a jump, and none of them is unusual
    (120_000, 5_000_000, ["jump"]),    # the same meter with one false reading
    # By hand: the limit of 10 kW allows 10 x 1.5 + 0.05 = 15.05 kWh in an hour, and fifty times that is 752.5 kWh. The step is 5,005 kWh and the meter never
    # measured above its limit, so it is not counted since METER-LEVEL-MEMORY-2800, and waits all the same. In the case above the meter proved 120 kW:
    # (120 x 1.5 + 0.05) x 50 = 9,002.5 kWh, and the step of 5,120 kWh is counted.
    (5_000, 5_000_000, ["uncounted"]),
    (5_000, 0, []),
])
def test_the_real_store_of_electricity_tells_a_false_jump_from_a_low_limit(app, load, extra, waits):
    from smplwise.services.energy_provider import odd_events

    _c, settings = app
    store, at, value = st.store_for(settings), local(10, 6, 12), 1_000_000
    for ts in range(local(10, 1), local(10, 12) + 1, 3600):
        store.apply([st.Sample("e1", ts, value + (extra if ts >= at else 0), 10.0)], TZ)
        value += load
    found = [s for s in odd_events(store, "e1", local(10, 1), local(10, 11), 10.0 / 3.6) if s.beyond_wh or s.over_limit]
    assert [s.kind for s in found] == waits
    if waits:
        assert extra <= found[0].beyond_wh <= extra + 2 * load
