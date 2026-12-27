"""BILL-JUMP-MIDNIGHT-2810: a jump over the midnight between two bills is on both, and each takes off its own part. When both were issued and one is
corrected, the answer before the issue names the other one that needs a correction, and by how much it will change; so does the bill afterwards, until the
two agree. No issued bill changes by itself. Electricity and water, on the real store.

The meter uses 1.2 kWh an hour, and 300 kWh more were counted between 23:00 of September 30th and 01:00 of October 1st, evenly: 150 in each month."""
from __future__ import annotations

import datetime as dt
import json
import uuid
from decimal import Decimal as D

import pytest
from bill_ratio_story_2790 import E, account, draft, issue, ok, tariffs
from conftest import as_user, bind
from smplwise.db import Database, set_setting
from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm
from test_energy_store import add_meter, feed, local, ts
from test_meters_ratio_2790 import app  # noqa: F401 - the fixture
from test_water_billing_s3 import API as WAPI
from test_water_billing_s3 import TZ
from test_water_billing_s3 import account as water_account
from test_water_billing_s3 import app as water_app  # noqa: F401 - the fixture
from test_water_billing_s3 import setup_billing as water_world

SEPT, OCT = ("2026-09-01", "2026-09-30"), ("2026-10-01", "2026-10-31")
FROM, TO = local(2026, 9, 30, 23), local(2026, 10, 1, 1)
USED = {SEPT: D("864.00"), OCT: D("894.00")}  # 720 and 745 hours of 1.2 kWh
WHY = "the reading was looked at"


def feeds(settings, mid: str, first: dt.datetime = FROM, last: dt.datetime = TO, more: int = 300_000) -> None:
    a, z = ts(local(2026, 8, 31)), ts(local(2026, 11, 2))
    feed(st.store_for(settings), mid, [(t, 1_000_000 + (t - a) // 3 + (more if t >= ts(last) else 0)) for t in range(a, z + 1, 3600) if not ts(first) < t < ts(last)])


@pytest.fixture()
def place(app):  # noqa: F811
    c, db, settings = app
    feeds(settings, add_meter(db, "main"))
    return c, db, account(c, "shop", "[main]", tariffs(c)[0])


def told(c, bill: dict, **kw) -> dict:
    return ok(c.get(f"{E}/bills/{bill['id']}/before-issue", **kw))


def off(c, bill: dict, amount: str | None = "300.00", code: int = 200) -> dict:
    """Takes the one jump off, or puts it back."""
    t = told(c, bill)
    [line] = t["readings"] if amount else [r for r in t["removed"] if not r["bill"]]
    return ok(c.post(f"{E}/bills/{bill['id']}/jumps", json={"row_version": bill["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": amount, "reason": WHY}), code)


def made(c, aid: str, days: tuple[str, str], amount: str | None) -> dict:
    """An issued bill: `amount` of the jump is taken off, or it is counted, with a reason."""
    d = draft(c, aid, *days)
    if amount:
        d = off(c, d, amount) if told(c, d)["readings"] else d
    return issue(c, d, told(c, d))


def correct(c, bill: dict) -> dict:
    return ok(c.post(f"{E}/bills/{bill['id']}/correct", json={"client_request_id": uuid.uuid4().hex}), 201)


def fresh(c, bill: dict) -> dict:
    return ok(c.get(f"{E}/bills/{bill['id']}"))


def month(bill: dict) -> D:
    return USED[(bill["period"]["from"], bill["period"]["to"])]


def test_the_first_is_corrected_and_the_second_is_named_with_what_it_will_be(place):
    """The jump was real after all."""
    c, _db, aid = place
    sept, octo = made(c, aid, SEPT, "300.00"), made(c, aid, OCT, "300.00")
    assert (D(sept["kwh"]), D(octo["kwh"])) == (month(sept), month(octo)), "each without its half"
    assert told(c, sept)["also"] == told(c, octo)["also"] == []
    d = correct(c, sept)
    assert told(c, d)["also"] == [], "nothing was decided otherwise yet"
    d = off(c, d, None)
    before = told(c, d)
    [other] = before["also"]
    assert other["bill"] == {"id": octo["id"], "number": octo["number"], "period": octo["period"]} and other["needs"] == "other" and other["correction_id"] is None
    assert [(j["meter"]["name"], j["day"], j["here"], j["there"]) for j in other["jumps"]] == [("main", "2026-10-01", "0.00", "300.00")]
    assert (other["change"], other["total"]) == ("150.00", octo["total"]) and D(other["new_total"]) > D(octo["total"])
    # it is told, and it stops nothing: the question about the reading is the only one
    assert before["reason_required"] and [r["kind"] for r in before["readings"]] == ["jump"]
    sept = issue(c, d, before)
    assert D(sept["kwh"]) == month(sept) + 150
    # the second bill is as it was, and both say what is left to do
    assert fresh(c, octo)["snapshot_sha256"] == octo["snapshot_sha256"] and fresh(c, octo)["state"] == "issued"
    [after] = told(c, sept)["also"]
    assert after == other
    [mine] = told(c, octo)["also"]
    assert mine["needs"] == "this" and mine["bill"]["id"] == sept["id"] and [(j["here"], j["there"]) for j in mine["jumps"]] == [("300.00", "0.00")]
    assert (mine["change"], mine["total"], mine["new_total"]) == (other["change"], other["total"], other["new_total"])
    # its correction is exactly what was said, and then there is nothing more to say
    d = correct(c, octo)
    assert (D(d["kwh"]) - D(octo["kwh"]), d["total"]) == (150, other["new_total"])
    assert told(c, sept)["also"][0]["correction_id"] == told(c, octo)["also"][0]["correction_id"] == d["id"]
    assert told(c, d)["also"] == []
    octo = issue(c, d, told(c, d))
    assert told(c, sept)["also"] == told(c, octo)["also"] == []
    assert D(sept["kwh"]) + D(octo["kwh"]) == sum(USED.values()) + 300, "all that was used was billed"


def test_the_first_is_corrected_without_the_jump_and_the_second_still_has_it(place):
    c, _db, aid = place
    sept, octo = made(c, aid, SEPT, None), made(c, aid, OCT, None)
    assert D(octo["kwh"]) == month(octo) + 150 and told(c, octo)["also"] == []
    d = off(c, correct(c, sept))
    [other] = told(c, d)["also"]
    assert (other["bill"]["id"], other["change"]) == (octo["id"], "-150.00") and [(j["here"], j["there"]) for j in other["jumps"]] == [("300.00", "0.00")]
    issue(c, d, told(c, d))
    d = correct(c, octo)
    assert D(d["kwh"]) == month(octo) and d["total"] == other["new_total"], "it takes over what the bill before decided"
    assert told(c, d)["also"] == []


def test_the_second_is_corrected_and_the_first_is_named(place):
    c, _db, aid = place
    sept, octo = made(c, aid, SEPT, None), made(c, aid, OCT, None)
    d = off(c, correct(c, octo))
    [other] = told(c, d)["also"]
    assert (other["bill"]["id"], other["needs"], other["change"]) == (sept["id"], "other", "-150.00")
    octo = issue(c, d, told(c, d))
    [mine] = told(c, sept)["also"]
    assert (mine["needs"], mine["bill"]["id"], mine["change"]) == ("this", octo["id"], "-150.00")
    d = correct(c, sept)
    [line] = told(c, d)["readings"]
    assert line["take_off"] == "300.00", "what was taken off there is offered here"
    d = off(c, d, line["take_off"])
    assert d["total"] == other["new_total"] and told(c, d)["also"] == []
    sept = issue(c, d, told(c, d))
    assert told(c, sept)["also"] == told(c, octo)["also"] == []


def test_what_the_first_took_off_is_put_back_only_there_and_the_second_opens_it(place):
    c, _db, aid = place
    sept, octo = made(c, aid, SEPT, "300.00"), made(c, aid, OCT, "300.00")
    d = correct(c, octo)
    [gone] = told(c, d)["removed"]
    assert (gone["bill"], gone["decided"]) == (sept["number"], {"id": sept["id"], "number": sept["number"], "period": sept["period"], "correction_id": None})
    first = correct(c, sept)
    assert told(c, d)["removed"][0]["decided"]["correction_id"] == first["id"]
    [own] = told(c, first)["removed"]
    assert own["bill"] is None and own["decided"] is None, "here it is put back in the bill itself"


def test_what_both_took_off_by_hand_is_put_back_in_the_second_only_after_the_first(place):
    """Both drafts were made before one of them was issued, so the second has a decision of its own."""
    c, _db, aid = place
    sept, octo = draft(c, aid, *SEPT), draft(c, aid, *OCT)
    octo, sept = off(c, octo), off(c, sept)
    sept = issue(c, sept, told(c, sept))
    octo = issue(c, octo, told(c, octo))
    d = off(c, correct(c, octo), None)
    [gone] = told(c, d)["removed"]
    assert D(d["kwh"]) == month(octo) and gone["bill"] == sept["number"] and gone["decided"]["id"] == sept["id"], "the first one still takes it off, so here it stays off"
    d = issue(c, d, told(c, d))
    assert D(d["kwh"]) == month(octo) and told(c, d)["also"] == []


def test_a_decision_of_its_own_is_changed_by_a_person(place):
    c, _db, aid = place
    sept, octo = draft(c, aid, *SEPT), draft(c, aid, *OCT)
    octo, sept = off(c, octo), off(c, sept)
    sept, octo = issue(c, sept, told(c, sept)), issue(c, octo, told(c, octo))
    d = off(c, correct(c, sept), None)
    [other] = told(c, d)["also"]
    sept = issue(c, d, told(c, d))
    d = correct(c, octo)
    assert D(d["kwh"]) == month(octo), "nobody put it back for him"
    [first] = told(c, d)["also"]
    assert (first["bill"]["id"], first["needs"], first["change"]) == (sept["id"], "other", "-150.00")
    d = off(c, d, None)
    assert d["total"] == other["new_total"] and told(c, d)["also"] == []


@pytest.mark.parametrize("amount,change", [("200.00", "50.00"), ("298.00", None)])
def test_another_amount_is_told_and_a_hair_is_not(place, amount, change):
    c, _db, aid = place
    sept, octo = made(c, aid, SEPT, "300.00"), made(c, aid, OCT, "300.00")
    d = off(c, off(c, correct(c, sept), None), amount)
    also = told(c, d)["also"]
    assert [(x["bill"]["id"], x["change"], x["jumps"][0]["here"], x["jumps"][0]["there"]) for x in also] == ([(octo["id"], change, amount, "300.00")] if change else [])


def test_a_jump_inside_one_bill_is_of_that_bill_alone(app):  # noqa: F811
    c, db, settings = app
    feeds(settings, add_meter(db, "main"), local(2026, 9, 29, 23), local(2026, 9, 30, 1))
    aid = account(c, "shop", "[main]", tariffs(c)[0])
    sept, octo = made(c, aid, SEPT, "300.00"), made(c, aid, OCT, None)
    d = off(c, correct(c, sept), None)
    assert told(c, d)["also"] == []
    sept = issue(c, d, told(c, d))
    assert told(c, sept)["also"] == told(c, octo)["also"] == []


def test_a_draft_is_not_named_and_follows_by_itself(place):
    c, _db, aid = place
    sept, octo = made(c, aid, SEPT, "300.00"), draft(c, aid, *OCT)
    d = off(c, correct(c, sept), None)
    assert told(c, d)["also"] == []
    issue(c, d, told(c, d))
    octo = ok(c.post(f"{E}/bills/{octo['id']}/recalculate", json={"row_version": octo["row_version"]}))
    assert D(octo["kwh"]) == month(octo) + 150


def test_the_share_of_the_formula_is_what_the_other_bill_changes_by(app):  # noqa: F811
    c, db, settings = app
    feeds(settings, add_meter(db, "main"))
    aid = account(c, "shop", "[main] * 0.5", tariffs(c)[0])
    sept, octo = made(c, aid, SEPT, "300.00"), made(c, aid, OCT, "300.00")
    d = off(c, correct(c, sept), None)
    [other] = told(c, d)["also"]
    assert (other["bill"]["id"], other["change"], other["jumps"][0]["there"]) == (octo["id"], "75.00", "300.00")


def test_who_may_not_correct_is_told_that_there_is_another_bill_and_nothing_of_it(place, settings):
    c, db, aid = place
    sept, octo = made(c, aid, SEPT, "300.00"), made(c, aid, OCT, "300.00")
    d = off(c, correct(c, sept), None)
    sept = issue(c, d, told(c, d))
    with db.connection() as conn:
        set_setting(conn, "customers.enabled", "true")
    maya = {"headers": as_user("maya")}
    c.get("/api/v1/me", **maya)
    bind(c, settings, "maya", "customers_manager", "installation", "*")
    r = told(c, sept, **maya)
    [other] = r["also"]
    assert (other["bill"], other["change"], other["total"], other["new_total"], other["correction_id"]) == (None,) * 5
    assert [(j["meter"]["name"], j["here"], j["there"]) for j in other["jumps"]] == [("main", "0.00", None)]
    assert octo["id"] not in json.dumps(r) and octo["number"] not in json.dumps(r)
    [gone] = told(c, octo, **maya)["also"]
    assert gone["bill"] is None and gone["needs"] == "this" and gone["change"] is None


def test_an_issued_bill_says_nothing_but_that(place):
    c, _db, aid = place
    sept = made(c, aid, SEPT, None)
    t = told(c, sept)
    assert t == {"billed": [], "readings": [], "small": [], "unchecked_until": None, "removed": [], "unbilled_hours": [], "revision": None, "reason_required": False, "also": [], "pay_missing": False}


def test_a_new_scale_of_the_meter_is_not_another_decision(place):
    """Both took off the same jump; the meter was corrected between them, so the numbers are of two scales."""
    c, db, aid = place
    sept, octo = made(c, aid, SEPT, "300.00"), made(c, aid, OCT, "300.00")
    mid = sept["snapshot"]["meters"][0]["meter_id"]
    with db.connection() as conn:  # as test_bill_jump_ratio_2800: today a calibration of days that were billed is refused, and older data has it
        conn.execute("""INSERT INTO energy_meter_calibrations(id, meter_id, epoch_id, effective_date, effective_from, factor, created_at)
                        SELECT 'cal', meter_id, id, '2026-09-10', '2026-09-09T21:00:00Z', '1.5', '2026-11-02T00:00:00Z' FROM energy_meter_epochs WHERE meter_id = ?""", (mid,))
    assert told(c, octo)["also"] == []
    d = correct(c, sept)
    assert told(c, d)["also"] == []
    sept = issue(c, d, told(c, d))
    assert told(c, sept)["also"] == told(c, octo)["also"] == []


# ---------------------------------------------------------------- after a turnover, and water

def test_the_customer_who_came_after_has_the_other_part(app):  # noqa: F811
    """The place passed on at midnight, so the two bills are of two accounts of two customers."""
    c, db, settings = app
    feeds(settings, add_meter(db, "main"))
    tariff = tariffs(c)[0]
    old, new = account(c, "leaves", "[main]", tariff), account(c, "enters", "[main]", tariff)
    apart = [made(c, old, SEPT, "300.00"), made(c, new, OCT, "300.00")]
    from smplwise.services import customer_turnover

    record = {"id": uuid.uuid4().hex, "n": 1, "from": "a", "to": "b", "holding": "h", "accounts": [{"m": "energy", "id": old, "new": new, "into": None}]}
    d = off(c, correct(c, apart[0]), None)
    assert told(c, d)["also"] == [], "nothing says that the two accounts are of one place"
    with db.connection() as conn:
        customer_turnover._keep(conn, record)
    [other] = told(c, d)["also"]
    assert (other["bill"]["number"], other["change"]) == (apart[1]["number"], "150.00")
    assert "enters" not in json.dumps(other), "a number and days, and never whose it is"
    issue(c, d, told(c, d))
    d = off(c, correct(c, apart[1]), None)
    assert d["total"] == other["new_total"] and told(c, d)["also"] == []


def test_water(water_app):  # noqa: F811
    """50 L an hour, and 2 m3 more over the midnight between two bills of five days."""
    c, settings = water_app
    ids = water_world(c, settings)
    aid = water_account(c, ids, "flat", {"m": ids["apt"]})["id"]
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = 20 WHERE id = ?", (ids["apt"],))
    first, last, start = (int(local(2026, *at).timestamp()) for at in ((10, 5, 23), (10, 6, 1), (9, 1)))
    for t in range(int(local(2026, 10, 1).timestamp()) + 3600, int(local(2026, 10, 12).timestamp()) + 1, 3600):
        if not first < t < last:
            wm.store_for(settings).apply([st.Sample(ids["apt"], t, 1_000_000 + (t - start) // 3600 * 50_000 + (2_000_000 if t >= last else 0), 20.0)], TZ)

    def ask(method: str, path: str, body: dict | None = None, code: int = 200) -> dict:
        return ok(c.request(method, f"{WAPI}/{path}", json=body), code)

    def change(d: dict, amount: str | None) -> dict:
        t = ask("GET", f"bills/{d['id']}/before-issue")
        [line] = t["readings"] if amount else t["removed"]
        return ask("POST", f"bills/{d['id']}/jumps", {"row_version": d["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": amount, "reason": WHY})

    def seal(d: dict) -> dict:
        t = ask("GET", f"bills/{d['id']}/before-issue")
        return ask("POST", f"bills/{d['id']}/issue", {"row_version": d["row_version"], "client_request_id": uuid.uuid4().hex, "seen": t["revision"], "reason": WHY})

    def new(a: str, b: str) -> dict:
        return ask("POST", f"accounts/{aid}/bills", {"period": {"from": a, "to": b}, "client_request_id": uuid.uuid4().hex}, 201)

    one = seal(change(new("2026-10-01", "2026-10-05"), "2.000"))
    two = seal(new("2026-10-06", "2026-10-10"))
    assert (one["m3"], two["m3"]) == ("6.000", "6.000")
    d = change(ask("POST", f"bills/{one['id']}/correct", {"client_request_id": uuid.uuid4().hex}, 201), None)
    [other] = ask("GET", f"bills/{d['id']}/before-issue")["also"]
    assert (other["bill"]["id"], other["change"], other["total"], other["jumps"][0]["there"]) == (two["id"], "1.000", two["total"], "2.000")
    one = seal(d)
    assert ask("GET", f"bills/{two['id']}")["snapshot_sha256"] == two["snapshot_sha256"]
    assert ask("GET", f"bills/{two['id']}/before-issue")["also"][0]["needs"] == "this"
    d = ask("POST", f"bills/{two['id']}/correct", {"client_request_id": uuid.uuid4().hex}, 201)
    assert (d["m3"], d["total"]) == ("7.000", other["new_total"])
    two = seal(d)
    assert ask("GET", f"bills/{one['id']}/before-issue")["also"] == ask("GET", f"bills/{two['id']}/before-issue")["also"] == []
