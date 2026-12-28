"""BILL-SAME-DAYS-WARN-2800: before a bill is issued, electricity and water, the person is told which other issued bills already charge
the same meter for the same days.

The rule (services/bill_same_days.py): for every meter a bill ADDS (a positive coefficient in its formula) and every day of its period, the
shares of all the issued bills on that meter are summed with this bill's own share. Over one whole meter -> the bills and the days are
listed. A meter divided between customers (30% + 70%) is not listed, nor is a meter a formula subtracts, a void bill, or the bill a
correction replaces.

- `GET .../bills/{id}/before-issue` is what the issue dialog shows; `revision` names that exact list.
- `POST .../bills/{id}/issue` with a list the person has not seen answers 409 `issue_needs_confirmation` with the list; with
  `seen` = its revision the bill is issued, and who and when is kept in the bill's events and in the audit log.
- A meter every formula multiplies (each coefficient above 1) cannot be told apart from a divided one: listed with `multiplied`, and
  silent once the same accounts with the same coefficients were confirmed.
- The automatic generation never decides alone: the bill stays a draft, the draft notice and the draft's row say why.
Fakes only - the worlds of test_energy_billing_api and test_water_billing_s3."""
from __future__ import annotations

import json
import threading

import pytest

from conftest import as_user, bind
from energy_billing_world import utc
from smplwise.db import Database
from smplwise.services import energy_billing as eb
from smplwise.services import notify_policy as pol
from smplwise.services import water_billing as wb
from test_energy_billing_api import API, SEPT, W, add_account, draft, golden_readings, rid, setup_billing, w  # noqa: F401 - `w` is the fixture
from test_water_billing_s3 import API as WAPI
from test_water_billing_s3 import NOW, account, app  # noqa: F401 - `app` is the fixture
from test_water_billing_s3 import setup_billing as water_world

MAIN = "[לוח ראשי]"
LATE = {"from": "2026-09-16", "to": "2026-09-30"}


def _days(w: W, bill: dict, **kw) -> dict:
    r = w.c.get(f"{API}/bills/{bill['id']}/before-issue", **kw)
    assert r.status_code == 200, r.text
    return r.json()


def _issue(w: W, bill: dict, seen: str | None = None, request_id: str | None = None, reason: str | None = None):
    body = {"row_version": bill["row_version"], "client_request_id": request_id or rid()}
    if seen is not None:
        body["seen"] = seen
    if reason is not None:
        body["reason"] = reason
    return w.c.post(f"{API}/bills/{bill['id']}/issue", json=body)


def _draft(w: W, aid: str, period: dict = SEPT) -> dict:
    r = draft(w, aid, period)
    assert r.status_code == 201, r.text
    return r.json()


def _issued(w: W, aid: str, period: dict = SEPT, seen: str | None = None) -> dict:
    r = _issue(w, _draft(w, aid, period), seen)
    assert r.status_code == 200, r.text
    return r.json()


def _two(w: W, first: str, second: str) -> tuple[dict, dict]:
    """Two accounts of two customers on the same meter with the given formulas."""
    golden_readings(w)
    s = setup_billing(w, first, auto_mode="off")
    other = w.c.post(f"{API}/customers", json={"name": "לקוח שני"})
    assert other.status_code == 201, other.text
    return s["account"], add_account(w, other.json()["id"], s["tariff"]["id"], second)


# ---------------------------------------------------------------- the list

def test_a_whole_meter_billed_twice_is_listed_with_the_account_the_number_and_the_days(w):
    a, b = _two(w, MAIN, MAIN)
    first = _issued(w, a["id"], LATE)
    got = _days(w, _draft(w, b["id"]))
    assert got["revision"]
    [item] = got["billed"]
    assert item == {"bill_id": first["id"], "account_id": a["id"], "account_name": "חשבון בדיקה", "customer": first["customer"],
                    "number": first["number"], "meters": [{"id": "m1", "name": "לוח ראשי"}], "from": "2026-09-16", "to": "2026-09-30",
                    "multiplied": False}


@pytest.mark.parametrize("first,second,listed", [
    ("30% * " + MAIN, "70% * " + MAIN, False),         # a divided meter
    (MAIN, MAIN, True),                                 # whole and whole
    ("50% * " + MAIN, "60% * " + MAIN, True),          # together more than one meter
    (MAIN, "10% * " + MAIN, True),
    ("51% * " + MAIN, "51% * " + MAIN, False),         # the rounding of shares (bill_same_days.LIMIT)
    (MAIN, "[מזגן לובי]", False),                       # another meter
    ("[מזגן לובי]", MAIN + " - [מזגן לובי]", False),   # main less sub: the subtracted meter is not billed by it
    (MAIN + " - [מזגן לובי]", "[מזגן לובי]", False),
])
def test_only_shares_over_one_whole_meter_are_listed(w, first, second, listed):
    a, b = _two(w, first, second)
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    got = _days(w, d)
    assert bool(got["billed"]) is listed and (got["revision"] is not None) is listed
    assert _issue(w, d).status_code == (409 if listed else 200)


def test_three_shares_name_every_bill_of_the_days_over_one_meter(w):
    a, b = _two(w, "50% * " + MAIN, "50% * " + MAIN)
    third = add_account(w, a["customer"]["id"], a["tariff"]["id"], "20% * " + MAIN, name="חשבון שלישי")
    _issued(w, a["id"])
    _issued(w, b["id"], LATE)
    got = _days(w, _draft(w, third["id"]))
    assert sorted((i["account_id"], i["from"], i["to"]) for i in got["billed"]) == sorted(
        [(a["id"], "2026-09-16", "2026-09-30"), (b["id"], "2026-09-16", "2026-09-30")])  # until the 15th the shares are 70%


def test_one_shared_day_is_listed_and_neighbouring_periods_are_not(w):
    a, b = _two(w, MAIN, MAIN)
    _issued(w, a["id"])
    [item] = _days(w, _draft(w, b["id"], {"from": "2026-09-30", "to": "2026-10-01"}))["billed"]
    assert (item["from"], item["to"]) == ("2026-09-30", "2026-09-30")
    after = add_account(w, b["customer"]["id"], b["tariff"]["id"], MAIN, name="חשבון שלישי")
    assert _days(w, _draft(w, after["id"], {"from": "2026-10-01", "to": "2026-10-01"}))["billed"] == []


def _hours(w: W, bill: dict, **times: str | None) -> dict:
    """The bill as a turnover with an hour leaves it: `from_time`, `to_time` (local) of a period that begins or ends inside a day."""
    with w.db.connection() as conn:
        snapshot = json.loads(conn.execute("SELECT snapshot_json FROM energy_bills WHERE id = ?", (bill["id"],)).fetchone()[0])
        for key, time in times.items():
            if time:  # of 12 September: summer time, three hours ahead
                snapshot["period"].update({key: time, {"from_time": "start_utc", "to_time": "end_utc"}[key]: f"2026-09-12T{int(time[:2]) - 3:02}:{time[3:]}:00Z"})
        conn.execute("UPDATE energy_bills SET snapshot_json = ? WHERE id = ?", (json.dumps(snapshot), bill["id"]))
    return bill


UNTIL_12, FROM_12 = {"from": "2026-09-01", "to": "2026-09-12"}, {"from": "2026-09-12", "to": "2026-09-16"}


@pytest.mark.parametrize("until,since,shared", [
    ("14:00", "14:00", False),  # the one who left and the one who entered: each has his own hours of the 12th
    ("14:00", "15:00", False),
    ("14:00", "13:00", True),   # one hour is on both
    ("14:00", None, True),      # the second bill has the whole day
    (None, "14:00", True),
])
def test_a_day_that_a_turnover_split_at_an_hour_is_compared_by_its_hours(w, until, since, shared):
    a, b = _two(w, MAIN, MAIN)
    _hours(w, _issued(w, a["id"], UNTIL_12), to_time=until)
    got = _days(w, _hours(w, _draft(w, b["id"], FROM_12), from_time=since))["billed"]
    assert [(i["from"], i["to"]) for i in got] == ([("2026-09-12", "2026-09-12")] if shared else [])


@pytest.mark.parametrize("share,listed", [("50%", False), ("60%", True)])
def test_whoever_shares_the_meter_meets_only_one_of_the_two_at_a_time(w, share, listed):
    """Half of the meter was billed to the one who left until 14:00, and half to the one who entered from then on."""
    a, b = _two(w, "50% * " + MAIN, "50% * " + MAIN)
    left = _hours(w, _issued(w, a["id"], UNTIL_12), to_time="14:00")
    entered = _hours(w, _issued(w, b["id"], FROM_12), from_time="14:00")
    third = add_account(w, a["customer"]["id"], a["tariff"]["id"], f"{share} * {MAIN}", name="חשבון שלישי")
    got = _days(w, _draft(w, third["id"], {"from": "2026-09-01", "to": "2026-09-16"}))["billed"]
    each_his_own = [(left["id"], "2026-09-01", "2026-09-12"), (entered["id"], "2026-09-12", "2026-09-16")]
    assert [(i["bill_id"], i["from"], i["to"]) for i in got] == (each_his_own if listed else [])


def test_a_bill_that_cannot_be_issued_is_refused_and_not_asked(w):
    """Its own account billed a part of the days, and another account all of them: only the first is said, because no confirmation helps."""
    a, b = _two(w, MAIN, MAIN)
    long, short = _draft(w, b["id"]), _draft(w, b["id"], {"from": "2026-09-01", "to": "2026-09-05"})
    assert _issue(w, short).status_code == 200
    _issued(w, a["id"], {"from": "2026-09-06", "to": "2026-09-30"})
    assert _days(w, long) == {"billed": [], "readings": [], "small": [], "removed": [], "unbilled_hours": [], "unchecked_until": None, "revision": None, "reason_required": False, "also": [], "pay_missing": False}
    assert _issue(w, long).json()["code"] == "period_overlap"


def test_a_void_bill_a_draft_and_the_replaced_original_are_not_counted(w):
    a, b = _two(w, MAIN, MAIN)
    first = _draft(w, a["id"])
    second = _draft(w, b["id"])
    assert _days(w, second)["billed"] == []  # the other one is a draft
    first = _issue(w, first).json()
    assert len(_days(w, second)["billed"]) == 1
    corr = w.c.post(f"{API}/bills/{first['id']}/correct", json={"client_request_id": rid()})
    assert corr.status_code == 201, corr.text
    assert _days(w, corr.json())["billed"] == []  # a correction replaces its original
    first = w.c.get(f"{API}/bills/{first['id']}").json()
    assert w.c.post(f"{API}/bills/{first['id']}/void", json={"reason": "נשלח בטעות"}).status_code == 200
    assert _days(w, second) == {"billed": [], "readings": [], "small": [], "removed": [], "unbilled_hours": [], "unchecked_until": None, "revision": None, "reason_required": False, "also": [], "pay_missing": True}
    assert _issue(w, second).status_code == 200


# ---------------------------------------------------------------- the issue

def test_issue_stops_once_then_issues_and_keeps_who_and_when(w):
    a, b = _two(w, MAIN, MAIN)
    first = _issued(w, a["id"])
    d = _draft(w, b["id"])
    r = _issue(w, d)
    assert r.status_code == 409 and r.json()["code"] == "issue_needs_confirmation", r.text
    seen = _days(w, d)
    # BILL-NO-PAY-DETAILS-2830: that nobody wrote how to pay is told and not asked about. The refusal does not look for it (false), and the dialog keeps what it was told.
    assert (seen["pay_missing"], r.json()["details"]["pay_missing"]) == (True, False)
    assert {k: r.json()["details"][k] for k in seen if k != "pay_missing"} == {k: v for k, v in seen.items() if k != "pay_missing"}
    assert w.c.get(f"{API}/bills/{d['id']}").json()["state"] == "draft"
    assert _issue(w, d, "another-list").json()["code"] == "issue_needs_confirmation"
    ok = _issue(w, d, seen["revision"])
    assert ok.status_code == 200 and ok.json()["state"] == "issued", ok.text
    ev = w.c.get(f"{API}/bills/{d['id']}/events").json()["items"]
    assert [e["action"] for e in ev] == ["draft", "issue", "issue_confirmed"]
    assert ev[-1]["actor"]["kind"] == "user" and ev[-1]["actor"]["display_name"] and ev[-1]["at"]
    assert ev[-1]["details"]["bills"] == [{"id": first["id"], "number": first["number"]}]
    with w.db.connection(mode="read") as conn:
        rows = conn.execute("SELECT actor_user_id, resource_id, details_json FROM audit_log WHERE action = 'energy.bill.issue_confirmed'").fetchall()
    assert len(rows) == 1 and rows[0]["resource_id"] == d["id"] and rows[0]["actor_user_id"]
    assert "לקוח" not in rows[0]["details_json"]


def test_an_issue_without_shared_days_records_nothing_extra(w):
    a, _b = _two(w, MAIN, MAIN)
    r = _issued(w, a["id"])
    assert [e["action"] for e in w.c.get(f"{API}/bills/{r['id']}/events").json()["items"]] == ["draft", "issue"]


def test_two_people_issuing_together_one_is_issued_and_the_other_is_told(w):
    a, b = _two(w, MAIN, MAIN)
    bills = [_draft(w, a["id"]), _draft(w, b["id"])]
    assert [_days(w, x)["billed"] for x in bills] == [[], []]  # both dialogs opened with nothing to say
    gate, out = threading.Barrier(2), []

    def click(x: dict) -> None:
        gate.wait()
        out.append(_issue(w, x))

    threads = [threading.Thread(target=click, args=(x,)) for x in bills]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(r.status_code for r in out) == [200, 409], [r.text for r in out]
    told = next(r for r in out if r.status_code == 409).json()
    won = next(r for r in out if r.status_code == 200).json()
    assert told["code"] == "issue_needs_confirmation" and [i["bill_id"] for i in told["details"]["billed"]] == [won["id"]]


def test_the_list_needs_the_bills_permission(w):
    a, b = _two(w, MAIN, MAIN)
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    bind(w.c, w.settings, "op", "operator", "installation", "*")
    assert w.c.get(f"{API}/bills/{d['id']}/before-issue", headers=as_user("op")).status_code == 403
    assert w.c.get(f"{API}/bills/no-such-bill/before-issue").status_code == 404


def test_the_refusal_has_an_english_message(w):
    a, b = _two(w, MAIN, MAIN)
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    assert w.c.put("/api/v1/me/prefs", json={"ui.lang": "en"}).status_code == 200
    msg = _issue(w, d).json()["user_message"]
    assert msg and not any("א" <= ch <= "ת" for ch in msg)


# ---------------------------------------------------------------- a meter the formulas multiply

def _october(w: W) -> dict:
    """October ends, with readings: the second month of the same accounts."""
    w.r.read("m1", utc(2026, 10, 31, 22), 2_500_000)
    w.r.read("m1", utc(2026, 11, 1, 22), 2_510_000)
    w.clock.at = utc(2026, 11, 2, 9)
    return {"from": "2026-10-01", "to": "2026-10-31"}


def test_a_multiplied_meter_is_said_so_and_is_silent_after_one_confirmation(w):
    a, b = _two(w, "20 * " + MAIN, "20 * " + MAIN)
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    seen = _days(w, d)
    assert [i["multiplied"] for i in seen["billed"]] == [True]
    assert _issue(w, d, seen["revision"]).status_code == 200
    octo = _october(w)
    _issued(w, b["id"], octo)  # the other order: the same accounts, the same coefficients
    assert _issue(w, _draft(w, a["id"], octo)).status_code == 200


def test_a_changed_multiplier_is_listed_again(w):
    a, b = _two(w, "20 * " + MAIN, "20 * " + MAIN)
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    assert _issue(w, d, _days(w, d)["revision"]).status_code == 200
    octo = _october(w)
    _issued(w, b["id"], octo)
    acc = w.c.get(f"{API}/accounts/{a['id']}").json()
    r = w.c.patch(f"{API}/accounts/{a['id']}", json={"base_revision": acc["revision"], "formula": {"text": "40 * " + MAIN}})
    assert r.status_code == 200, r.text
    assert _issue(w, _draft(w, a["id"], octo)).json()["code"] == "issue_needs_confirmation"


def test_whole_and_whole_is_listed_every_month(w):
    a, b = _two(w, MAIN, MAIN)
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    assert _issue(w, d, _days(w, d)["revision"]).status_code == 200
    octo = _october(w)
    _issued(w, a["id"], octo)
    assert _issue(w, _draft(w, b["id"], octo)).json()["code"] == "issue_needs_confirmation"


# ---------------------------------------------------------------- the automatic generation

def _backdate(conn, table: str, aid: str) -> None:
    conn.execute(f"UPDATE {table} SET created_at = '2026-08-20T00:00:00Z', auto_mode = 'issue' WHERE id = ?", (aid,))


def _notices(db: Database, source: str) -> list[dict]:
    with db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT title, body, params_json FROM notifications WHERE source = ?", (source,)).fetchall()]


def test_an_automatic_bill_on_billed_days_waits_as_a_draft_and_says_why(w):
    a, b = _two(w, MAIN, MAIN)
    first = _issued(w, a["id"])
    with w.db.connection() as conn:
        _backdate(conn, "energy_accounts", b["id"])
    out = eb.auto_generate(w.db, now=utc(2026, 10, 2, 9))
    assert (out.created, out.issued, out.failed) == (1, 0, 0)
    [row] = w.c.get(f"{API}/bills", params={"account_id": b["id"]}).json()["items"]
    assert (row["state"], row["origin"], row["waits_for"]) == ("draft", "auto", "billed_days")
    [n] = _notices(w.db, "energy.bill_draft")
    assert "מחכה לאישור" in n["body"] and "לקוח" not in n["body"] and first["number"] not in n["body"]
    _t, en = pol.render("energy.bill_draft", json.loads(n["params_json"]), "en")
    assert "waiting for approval" in en and not any("א" <= ch <= "ת" for ch in en)
    # why it waits is about bills: who may not see them is not told
    bind(w.c, w.settings, "op", "operator", "installation", "*")
    seen_by_op = w.c.get(f"{API}/accounts/{b['id']}", headers=as_user("op")).json()["last_bill"]
    assert seen_by_op["state"] == "draft" and "total" not in seen_by_op and "waits_for" not in seen_by_op
    # the other bill is cancelled: nothing to wait for any more
    assert w.c.post(f"{API}/bills/{first['id']}/void", json={"reason": "נשלח בטעות"}).status_code == 200
    [row] = w.c.get(f"{API}/bills", params={"account_id": b["id"]}).json()["items"]
    assert row["waits_for"] is None


def test_an_automatic_bill_of_a_divided_meter_is_issued_as_before(w):
    a, b = _two(w, "30% * " + MAIN, "70% * " + MAIN)
    _issued(w, a["id"])
    with w.db.connection() as conn:
        _backdate(conn, "energy_accounts", b["id"])
    out = eb.auto_generate(w.db, now=utc(2026, 10, 2, 9))
    assert (out.created, out.issued) == (1, 1) and _notices(w.db, "energy.bill_draft") == []


def test_the_usual_draft_notice_is_unchanged(w):
    assert pol.render("energy.bill_draft", {"period": "09/2026"})[1] == "טיוטה לתקופה 09/2026 מוכנה לעיון."
    assert pol.render("water.bill_draft", {"period": "09/2026"}, "en")[1] == "The draft for the period 09/2026 is ready for review."


# ---------------------------------------------------------------- water

def _water_draft(c, aid: str) -> dict:
    r = c.post(f"{WAPI}/accounts/{aid}/bills", json={"period": SEPT, "client_request_id": rid()})
    assert r.status_code == 201, r.text
    return r.json()


def _water_issue(c, b: dict, seen: str | None = None, reason: str | None = None):
    body = {"row_version": b["row_version"], "client_request_id": rid(), **({"seen": seen} if seen else {}), **({"reason": reason} if reason else {})}
    return c.post(f"{WAPI}/bills/{b['id']}/issue", json=body)


def _share(c, percent: str, mid: str) -> dict:
    r = c.post(f"{WAPI}/formula/preset", json={"preset": "share", "meter_ids": [mid], "percent": percent})
    assert r.status_code == 200, r.text
    return r.json()["ast"]


def test_water_lists_stops_and_issues_like_electricity(app):
    c, settings = app
    ids = water_world(c, settings)
    a, b = account(c, ids, "דירה 12", {"m": ids["apt"]}), account(c, ids, "דירה 14", {"m": ids["apt"]})
    first = _water_issue(c, _water_draft(c, a["id"]))
    assert first.status_code == 200, first.text
    d = _water_draft(c, b["id"])
    seen = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()
    [item] = seen["billed"]
    assert (item["account_name"], item["number"], item["from"], item["to"]) == ("דירה 12", first.json()["number"], "2026-09-01", "2026-09-30")
    assert _water_issue(c, d).json()["code"] == "issue_needs_confirmation"
    assert _water_issue(c, d, seen["revision"]).status_code == 200
    assert "issue_confirmed" in [e["action"] for e in c.get(f"{WAPI}/bills/{d['id']}/events").json()["items"]]
    with Database(settings.db_path).connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'infra.water.bill.issue_confirmed'").fetchone()[0] == 1


def test_a_divided_water_meter_is_issued_without_a_question(app):
    c, settings = app
    ids = water_world(c, settings)
    a, b = account(c, ids, "דירה 12", _share(c, "30", ids["apt"])), account(c, ids, "דירה 14", _share(c, "70", ids["apt"]))
    assert _water_issue(c, _water_draft(c, a["id"])).status_code == 200
    d = _water_draft(c, b["id"])
    assert c.get(f"{WAPI}/bills/{d['id']}/before-issue").json() == {"billed": [], "readings": [], "small": [], "removed": [], "unbilled_hours": [], "unchecked_until": None, "revision": None, "reason_required": False, "also": [], "pay_missing": True}
    assert _water_issue(c, d).status_code == 200


def test_an_automatic_water_bill_on_billed_days_waits_and_says_why(app):
    c, settings = app
    ids = water_world(c, settings)
    a, b = account(c, ids, "דירה 12", {"m": ids["apt"]}), account(c, ids, "דירה 14", {"m": ids["apt"]})
    assert _water_issue(c, _water_draft(c, a["id"])).status_code == 200
    db = Database(settings.db_path)
    with db.connection() as conn:
        _backdate(conn, "water_accounts", b["id"])
    out = wb.auto_generate(db, settings, now=NOW)
    assert (out.created, out.issued) == (1, 0)
    [row] = c.get(f"{WAPI}/bills", params={"account_id": b["id"]}).json()["items"]
    assert (row["state"], row["waits_for"]) == ("draft", "billed_days")
    [n] = _notices(db, "water.bill_draft")
    assert "מחכה לאישור" in n["body"]


# ---------------------------------------------------------------- the rule on its own

@pytest.mark.parametrize("snapshot", [{}, {"meters": None}, {"meters": [{"meter_id": "m1", "coefficient": "x"}]}, {"meters": [{"meter_id": "m1", "coefficient": "-1"}]}])
def test_a_document_without_a_share_that_charges_adds_none(snapshot):
    from smplwise.services import bill_same_days as sd

    assert sd.shares(snapshot) == {}


def test_a_document_that_names_no_coefficient_counts_the_meter_once_as_its_paper_does():
    from smplwise.services import bill_same_days as sd

    assert sd.shares({"meters": [{"meter_id": "m1"}]}) == {"m1": ("m1", 1)}
