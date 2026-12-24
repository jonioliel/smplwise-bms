"""BILL-SAME-DAYS-REST-2810: what the review of BILL-SAME-DAYS-WARN-2800 left open, electricity and water.

- A meter with a ratio in the formulas is asked about once also when one of its parts comes out as 1 or less (9.5 and 0.5): the approval is
  remembered, and the automatic generation goes on issuing. A whole meter billed twice is still asked every month.
- An approval counts while its bill is in force. It ends when the bill is cancelled, and goes on when a correction took the bill's place.
- A draft stops saying that it waits for a reading once the meter itself settled that reading.
- Something unexpected in one automatic bill leaves that bill a draft with a reason and a line in the audit log. The others go on."""
from __future__ import annotations

import json
import sqlite3

import pytest

from energy_billing_world import utc
from smplwise.db import Database
from smplwise.errors import ApiError
from smplwise.services import before_issue
from smplwise.services import energy_billing as eb
from smplwise.services import notify_policy as pol
from smplwise.services import water_billing as wb
from test_bill_jump_hold_2800 import WHY, _auto, _bill, _events, _jump, _more, _one
from test_bill_same_days_2800 import MAIN, WAPI, _backdate, _days, _draft, _issue, _issued, _notices, _october, _two, _water_draft, _water_issue
from test_energy_billing_api import API, W, rid, w  # noqa: F401 - `w` is the fixture
from test_water_billing_s3 import NOW, account, app  # noqa: F401 - `app` is the fixture
from test_water_billing_s3 import setup_billing as water_world

T0, HELD_AT = utc(2026, 9, 30, 17), utc(2026, 9, 30, 18)
ASKED = "issue_needs_confirmation"


def _approved(w: W, bill: dict, reason: str | None = None) -> dict:
    """The bill, issued by a person who saw what there was to see. There was something."""
    seen = _days(w, bill)
    assert seen["revision"]
    r = _issue(w, bill, seen["revision"], reason=reason)
    assert r.status_code == 200, r.text
    return r.json()


def _void(w: W, bill: dict) -> None:
    r = w.c.post(f"{API}/bills/{bill['id']}/void", json={"reason": "נשלח בטעות"})
    assert r.status_code == 200, r.text


# ---------------------------------------------------------------- 1. a ratio in the formulas, and a small part

@pytest.mark.parametrize("big,small", [("9.5", "0.5"), ("9", "1")])
def test_a_small_part_of_a_multiplied_meter_is_asked_about_once(w, big, small):
    a, b = _two(w, f"{big} * {MAIN}", f"{small} * {MAIN}")
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    assert [i["multiplied"] for i in _days(w, d)["billed"]] == [True]
    _approved(w, d)
    octo = _october(w)
    _issued(w, b["id"], octo)
    assert _issue(w, _draft(w, a["id"], octo)).status_code == 200


def test_the_automatic_bill_of_a_small_part_is_issued_after_one_approval(w):
    a, b = _two(w, "9.5 * " + MAIN, "0.5 * " + MAIN)
    _issued(w, a["id"])
    assert _auto(w, b["id"]).issued == 0
    held = _bill(w, b["id"])
    assert (held["state"], held["waits_for"]) == ("draft", "billed_days")
    _approved(w, held)
    _issued(w, a["id"], _october(w))
    out = eb.auto_generate(w.db, now=utc(2026, 11, 2, 9))
    assert (out.created, out.issued) == (1, 1)


def test_the_small_parts_alone_are_known_from_the_approval_of_the_whole_meter(w):
    """9.0, 0.7 and 0.4: in October the two small ones are issued first, and together they are above one meter."""
    a, b = _two(w, "9 * " + MAIN, "0.7 * " + MAIN)
    c = _more(w, b, "0.4 * " + MAIN)
    _issued(w, a["id"])
    _approved(w, _draft(w, b["id"]))
    _approved(w, _draft(w, c["id"]))
    octo = _october(w)
    _issued(w, b["id"], octo)
    assert _issue(w, _draft(w, c["id"], octo)).status_code == 200


@pytest.mark.parametrize("cancelled,status", [(False, 200), (True, 409)])
def test_the_small_parts_alone_are_known_also_when_the_big_part_was_approved_last(w, cancelled, status):
    """The approval of the whole meter is then on the bill of the big part, which has no bill yet when the small ones are issued in October."""
    a, b = _two(w, "0.7 * " + MAIN, "0.4 * " + MAIN)
    c = _more(w, b, "9 * " + MAIN)
    _issued(w, a["id"])
    _approved(w, _draft(w, b["id"]))
    whole = _approved(w, _draft(w, c["id"]))
    if cancelled:
        _void(w, whole)
    octo = _october(w)
    _issued(w, a["id"], octo)
    assert _issue(w, _draft(w, b["id"], octo)).status_code == status


def test_parts_over_one_meter_without_a_ratio_are_asked_every_month(w):
    a, b = _two(w, "60% * " + MAIN, "60% * " + MAIN)
    _issued(w, a["id"])
    d = _draft(w, b["id"])
    assert [i["multiplied"] for i in _days(w, d)["billed"]] == [False]
    _approved(w, d)
    octo = _october(w)
    _issued(w, a["id"], octo)
    assert _issue(w, _draft(w, b["id"], octo)).json()["code"] == ASKED


def test_a_small_part_of_a_multiplied_water_meter_is_asked_about_once(app):
    c, settings = app
    ids = water_world(c, settings)

    def times(n: str) -> dict:
        return {"op": "*", "args": [{"n": n}, {"m": ids["apt"]}]}

    a, b = account(c, ids, "דירה 12", times("9.5")), account(c, ids, "דירה 14", times("0.5"))
    assert _water_issue(c, _water_draft(c, a["id"])).status_code == 200
    d = _water_draft(c, b["id"])
    seen = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()
    assert [i["multiplied"] for i in seen["billed"]] == [True]
    done = _water_issue(c, d, seen["revision"]).json()
    fix = c.post(f"{WAPI}/bills/{done['id']}/correct", json={"client_request_id": rid()}).json()
    assert _water_issue(c, fix).status_code == 200  # the same accounts and the same parts once more


# ---------------------------------------------------------------- 2. an approval ends with its bill

def _asked_in_october(w: W, a: dict, b: dict) -> bool:
    octo = _october(w)
    _issued(w, a["id"], octo)
    r = _issue(w, _draft(w, b["id"], octo))
    return r.status_code == 409 and r.json()["code"] == ASKED


def test_the_approval_of_a_cancelled_bill_does_not_silence_the_next_one(w):
    a, b = _two(w, "20 * " + MAIN, "20 * " + MAIN)
    _issued(w, a["id"])
    _void(w, _approved(w, _draft(w, b["id"])))
    assert _asked_in_october(w, a, b)


def test_a_correction_in_force_keeps_the_approval_of_the_bill_it_replaced(w):
    a, b = _two(w, "20 * " + MAIN, "20 * " + MAIN)
    _issued(w, a["id"])
    first = _approved(w, _draft(w, b["id"]))
    fix = w.c.post(f"{API}/bills/{first['id']}/correct", json={"client_request_id": rid()}).json()
    fix = _issue(w, fix)
    assert fix.status_code == 200 and w.c.get(f"{API}/bills/{first['id']}").json()["state"] == "void"
    assert not _asked_in_october(w, a, b)


def test_a_correction_that_was_cancelled_too_keeps_nothing(w):
    a, b = _two(w, "20 * " + MAIN, "20 * " + MAIN)
    _issued(w, a["id"])
    first = _approved(w, _draft(w, b["id"]))
    fix = w.c.post(f"{API}/bills/{first['id']}/correct", json={"client_request_id": rid()}).json()
    _void(w, _issue(w, fix).json())
    assert _asked_in_october(w, a, b)


def test_a_low_limit_that_was_approved_on_a_cancelled_bill_is_asked_again(w):
    a = _one(w, _jump(100_000, 0, 600_000))
    _void(w, _approved(w, _draft(w, a["id"]), "המגבלה נמוכה, הצריכה נכונה"))
    assert [r["kind"] for r in _days(w, _draft(w, a["id"]))["readings"]] == ["low_limit"]


# ---------------------------------------------------------------- 3. a reading that was settled

def _held(wh: int | None = 95_000) -> tuple:
    return ("m1", T0, HELD_AT, "held", wh)


def test_a_draft_stops_waiting_once_the_meter_settled_the_reading(w):
    a = _one(w, _held())
    assert _auto(w, a["id"]).issued == 0 and _bill(w, a["id"])["waits_for"] == "meter_reading"
    w.r.odd = []  # the next reading said that it was false
    eb.auto_generate(w.db, now=utc(2026, 10, 2, 10))
    row = _bill(w, a["id"])
    assert (row["state"], row["waits_for"]) == ("draft", None)  # a person still issues it
    said = [e for e in _events(w, row) if e["action"] == "reading_waits"]
    assert [e["details"]["why"] for e in said] == [["meter_reading"], []]
    eb.auto_generate(w.db, now=utc(2026, 10, 2, 11))
    assert len(_events(w, row)) == len(_events(w, _bill(w, a["id"])))
    assert _issue(w, row).status_code == 200


def test_a_draft_that_a_person_made_stops_waiting_too(w):
    a = _one(w, _held())
    assert _draft(w, a["id"])["waits_for"] == "meter_reading"
    w.r.odd = []
    eb.auto_generate(w.db, now=utc(2026, 10, 2, 10))
    assert _bill(w, a["id"])["waits_for"] is None


def test_a_reading_that_is_still_held_or_turned_out_a_jump_goes_on_waiting(w):
    a = _one(w, _held())
    d = _draft(w, a["id"])
    eb.auto_generate(w.db, now=utc(2026, 10, 2, 10))
    assert _bill(w, a["id"])["waits_for"] == "meter_reading" and len(_events(w, d)) == 2  # nothing new is written while nothing changed
    w.r.odd = [_jump(400_000, 390_000)]
    eb.auto_generate(w.db, now=utc(2026, 10, 2, 11))
    assert _bill(w, a["id"])["waits_for"] == "meter_reading"


def test_a_reading_that_was_deleted_with_the_old_ones_was_not_settled(w):
    a = _one(w, _jump(400_000, 390_000))
    _draft(w, a["id"])
    w.r.odd, w.r.kept = [], {"m1": utc(2026, 9, 24, 9)}
    eb.auto_generate(w.db, now=utc(2026, 12, 20, 9))
    assert [b["waits_for"] for b in w.c.get(f"{API}/bills", params={"account_id": a["id"]}).json()["items"] if b["period"]["from"] == "2026-09-01"] == ["meter_reading"]


def test_a_draft_that_cannot_be_read_again_stops_no_other(w, monkeypatch):
    a = _one(w, _held())
    b = _more(w, a, MAIN)
    first, second = _draft(w, a["id"]), _draft(w, b["id"])
    w.r.odd = []
    read = before_issue.bill_readings.read

    def broken(kind, provider, snapshot, also=None, **more):
        if snapshot["bill"]["id"] == first["id"]:
            raise RuntimeError("the store of the readings")
        return read(kind, provider, snapshot, also, **more)

    monkeypatch.setattr(before_issue.bill_readings, "read", broken)
    eb.auto_generate(w.db, now=utc(2026, 10, 2, 10))
    assert _bill(w, a["id"])["waits_for"] == "meter_reading" and _bill(w, b["id"])["waits_for"] is None
    assert second["waits_for"] == "meter_reading"


# ---------------------------------------------------------------- 4. something unexpected in one bill

def _failed_rows(db: Database, prefix: str) -> list[dict]:
    with db.connection(mode="read") as conn:
        return [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = ?", (f"{prefix}bill.auto_failed",)).fetchall()]


def _breaks(monkeypatch, where: object, name: str, hit, error: Exception | None = None) -> None:
    """`where.name` raises something nobody expects when `hit(args)`."""
    real = getattr(where, name)

    def broken(*args, **kw):
        if hit(args):
            raise error or RuntimeError("nobody expects this")
        return real(*args, **kw)

    monkeypatch.setattr(where, name, broken)


@pytest.mark.parametrize("where,name", [(before_issue, "look"), (before_issue, "record")])
def test_something_unexpected_leaves_that_bill_a_draft_and_the_others_go_on(w, monkeypatch, where, name):
    """In the check, and at the end of the issue itself, when its number was given already."""
    a = _one(w)
    b, c = _more(w, a, "[מזגן לובי]"), _more(w, a, "[מזגן לובי]")
    second = b["id"]
    _breaks(monkeypatch, where, name, lambda args: _account_of(args) == second)
    out = _auto(w, a["id"], b["id"], c["id"])
    monkeypatch.undo()
    assert out.failed == 0 and out.created == 3
    left = _bill(w, second)
    assert (_bill(w, a["id"])["state"], left["state"], left["number"], left["waits_for"]) == ("issued", "draft", None, "auto_failed")
    assert _failed_rows(w.db, "energy.") == [{"period": {"from": "2026-09-01", "to": "2026-09-30"}, "error": "internal", "bill_id": left["id"]}]
    assert [e["details"]["why"] for e in _events(w, left) if e["action"] == "auto_held"] == [["auto_failed"]]
    [n] = [n for n in _notices(w.db, "energy.bill_draft") if "תקלה" in n["body"]]
    _t, en = pol.render("energy.bill_draft", json.loads(n["params_json"]), "en")
    assert "went wrong" in en and not any("א" <= ch <= "ת" for ch in en)
    with w.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM energy_bill_numbers WHERE bill_id = ?", (left["id"],)).fetchone()[0] == 0
    seen = _days(w, left)
    assert _issue(w, left, seen["revision"], reason=WHY).status_code == 200


def _account_of(args: tuple) -> str | None:
    """The account of the bill in a call of `look` (kind, conn, bill, ...) or `record` (kind, conn, bill id, ...)."""
    kind, conn, bill = args[:3]
    if isinstance(bill, str):
        return conn.execute(f"SELECT account_id FROM {kind.table} WHERE id = ?", (bill,)).fetchone()[0]
    return bill["account_id"]


def test_an_unusual_reading_is_said_before_the_failure(w, monkeypatch):
    """It has to be approved in any case, and a turnover asks whether the last draft waits for one."""
    a = _one(w, _jump(400_000, 390_000))
    _breaks(monkeypatch, before_issue, "look", lambda args: True)
    assert _auto(w, a["id"]).created == 1
    monkeypatch.undo()
    assert _bill(w, a["id"])["waits_for"] == "meter_reading" and len(_failed_rows(w.db, "energy.")) == 1
    w.r.odd = []
    eb.auto_generate(w.db, now=utc(2026, 10, 2, 10))
    assert _bill(w, a["id"])["waits_for"] == "auto_failed"


def test_a_draft_that_cannot_be_stored_is_tried_again_and_the_others_go_on(w, monkeypatch):
    a = _one(w)
    b = _more(w, a, "[מזגן לובי]")
    _breaks(monkeypatch, eb, "insert_draft", lambda args: args[1]["id"] == a["id"])
    with pytest.raises(RuntimeError):  # said at the end of the pass
        _auto(w, a["id"], b["id"])
    monkeypatch.undo()
    assert _bill(w, b["id"])["state"] == "issued"
    assert w.c.get(f"{API}/bills", params={"account_id": a["id"]}).json()["items"] == []
    out = eb.auto_generate(w.db, now=utc(2026, 10, 2, 9))  # the next pass makes it
    assert (out.created, out.issued) == (1, 1) and _bill(w, a["id"])["state"] == "issued"


def test_an_error_of_the_database_in_an_issue_ends_the_pass_and_the_next_one_issues(w, monkeypatch):
    """It says nothing about this bill, so it does not become a draft that a person has to issue."""
    a = _one(w)
    _breaks(monkeypatch, before_issue, "look", lambda args: True, sqlite3.OperationalError("disk I/O error"))
    with pytest.raises(sqlite3.OperationalError):
        _auto(w, a["id"])
    monkeypatch.undo()
    assert w.c.get(f"{API}/bills", params={"account_id": a["id"]}).json()["items"] == [] and _failed_rows(w.db, "energy.") == []
    out = eb.auto_generate(w.db, now=utc(2026, 10, 2, 9))
    assert (out.created, out.issued) == (1, 1) and _bill(w, a["id"])["state"] == "issued"


def test_an_issue_that_is_refused_is_a_draft_as_before(w, monkeypatch):
    a = _one(w)

    def refused(*_a, **_k):
        raise ApiError(409, "number_taken", "מספר החיוב כבר נוצל.")

    monkeypatch.setattr(eb, "seal", refused)
    out = _auto(w, a["id"])
    assert (out.created, out.issued, out.failed) == (1, 0, 0) and _bill(w, a["id"])["waits_for"] is None and _failed_rows(w.db, "energy.") == []


def test_something_unexpected_in_one_water_bill_leaves_it_a_draft(app, monkeypatch):
    c, settings = app
    ids = water_world(c, settings)
    a, b = account(c, ids, "דירה 12", {"m": ids["apt"]}), account(c, ids, "בית", {"m": ids["main"]})
    db = Database(settings.db_path)
    with db.connection() as conn:
        for x in (a, b):
            _backdate(conn, "water_accounts", x["id"])
    _breaks(monkeypatch, before_issue, "look", lambda args: _account_of(args) == a["id"])
    out = wb.auto_generate(db, settings, now=NOW)
    monkeypatch.undo()
    rows = {r["account_id"]: r for r in c.get(f"{WAPI}/bills").json()["items"]}
    assert (rows[a["id"]]["state"], rows[a["id"]]["waits_for"], rows[b["id"]]["state"], out.issued) == ("draft", "auto_failed", "issued", 1)
    assert [r["error"] for r in _failed_rows(db, "infra.water.")] == ["internal"]
    assert any("תקלה" in n["body"] for n in _notices(db, "water.bill_draft"))
