"""FIX-TK4-2572 - deep review 2.57.2 (fourth pass) TICKETS findings TK4-01, TK4-02, TK4-04, TK4-06, TK4-07, over the REAL store, the real
internal API and the real public app (docs/review/DEEP-REVIEW-2572-TICKETS.md; the reviewer's missing cases, rebuilt as regression tests).

- TK4-01 (owner decision a): a vendor COMPANY's "prices include VAT" default reaches its technician whose own row was never touched - his
  RFQ quote form and his payment demand form say `included`, and a submission without the flag is stored with
  the VAT inside (1,000 stays 1,000, never 1,180).
- TK4-02 (owner decision a): an instalment whose vendor demand is APPROVED and not paid is overdue once its day passed (the request's
  signal), "payment due tomorrow" is raised for it, and its single row on the payments board (under the demands) carries its due day and
  `late`.
- TK4-04: the request's schedule says the instalment is `in_payment` / `paid` (`settled`), and so does the ticket's Costs tab.
- TK4-06: an award whose work order went to another vendor (or was cancelled) is no longer committed beside the new vendor's demand.
- TK4-07: moving a draft request to a floor needs the creation checks at that floor.
Every name and number here is invented."""
from __future__ import annotations

import datetime as dt
import time
import uuid

import pytest

from hygiene import installation_day
from test_tickets_claim_instalments import _approve, _instalment
from test_tickets_claim_prefill import _claim_page, _ordered, hdr
from test_tickets_rfq import detail as rfq_detail
from test_tickets_rfq import make as rfq_make
from test_tickets_rfq_instalments import _awarded
from test_tickets_rfq_public import pub, sent_rfq, token, vid, view
from test_tickets_rfq_terms import _day
from test_tickets_rfq_terms import s4 as _s4_terms  # noqa: F401 - the fixture (RFQ managers + the approver kim)
from tickets_s4_world import API, Clock, crid

from smplwise.db import Database
from smplwise.services.notify_visibility import principal_of
from smplwise.services.tickets import dashboard_alerts, dashboard_pay, rfq, rfq_terms, store_budgets, store_rfq
from smplwise.services.tickets.access import Viewer
from smplwise.services.tickets.timeutil import zone_of

EVER = ("2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z")


@pytest.fixture()
def s4(_s4_terms):  # noqa: F811 - the imported fixture, wrapped (the payments cache cleared around each test)
    dashboard_pay.CACHE.clear()
    yield _s4_terms
    dashboard_pay.CACHE.clear()


# ---------------------------------------------------------------- TK4-01

def _company_includes_vat(s4) -> None:
    """The directory: the technician works for the company; only the COMPANY says "prices include VAT" (his own row: the column default)."""
    with s4.db.connection() as conn:
        conn.execute("UPDATE ticket_contacts SET vendor_id = ? WHERE id = ?", (s4.vendor["id"], s4.contact["id"]))
        conn.execute("UPDATE ticket_contacts SET vat_default = 'included' WHERE id = ?", (s4.vendor["id"],))
        assert conn.execute("SELECT vat_default FROM ticket_contacts WHERE id = ?", (s4.contact["id"],)).fetchone()[0] == "excluded"


def test_tk4_01_the_companys_vat_default_reaches_its_technicians_rfq_quote(s4):
    _company_includes_vat(s4)
    d = sent_rfq(s4)
    rv = vid(d, s4.contact["id"])
    tok = token(s4, rv)
    c = pub(s4)
    form = view(c, tok)["form"]["vat"]
    assert form["exempt"] is False and form["default"] == "included", form
    r = c.post("/t/api/rfq/quote", json={"lines": [{"kind": "parts", "description": "התקנה", "quantity": "1", "unit_price": "1000"}], "base_version": None,
                                         "client_request_id": crid()}, headers={"x-ticket-token": tok})
    assert r.status_code == 201, r.text
    with s4.db.connection(mode="read") as conn:
        q = conn.execute("SELECT vat_mode, total_minor FROM ticket_quotes WHERE rfq_vendor_id = ?", (rv,)).fetchone()
    assert tuple(q) == ("included", 100000), tuple(q)  # 1,000.00 with the VAT inside - not 1,180.00


def test_tk4_01_the_companys_vat_default_reaches_its_technicians_claim(s4):
    _company_includes_vat(s4)
    t, tok = s4.sent(cost_claim="required")
    client, _ = s4.public(Clock(time.time()))
    for st in ("acknowledged", "done"):
        assert client.post("/t/api/status", headers=hdr(tok), json={"status": st, "client_request_id": crid()}).status_code == 200
    form = client.get("/t/api/claim", headers=hdr(tok)).json()["form"]["vat"]
    assert form["exempt"] is False and form["default"] == "included", form
    r = client.post("/t/api/claim", headers=hdr(tok), json={"lines": [{"kind": "other", "description": "שירות", "amount": "1000"}],
                                                             "client_request_id": crid()})
    assert r.status_code == 201, r.text
    with s4.db.connection(mode="read") as conn:
        rev = conn.execute("SELECT r.vat_mode, r.total_minor FROM ticket_cost_revisions r JOIN ticket_cost_claims c ON c.id = r.claim_id "
                           "WHERE c.ticket_id = ?", (t["id"],)).fetchone()
    assert tuple(rev) == ("included", 100000), tuple(rev)


def test_tk4_01_a_contact_without_a_company_keeps_its_own_default(s4):
    with s4.db.connection() as conn:
        conn.execute("UPDATE ticket_contacts SET vendor_id = NULL, vat_default = 'included' WHERE id = ?", (s4.contact["id"],))
    t, tok = s4.sent(cost_claim="required")
    client, _ = s4.public(Clock(time.time()))
    for st in ("acknowledged", "done"):
        assert client.post("/t/api/status", headers=hdr(tok), json={"status": st, "client_request_id": crid()}).status_code == 200
    assert client.get("/t/api/claim", headers=hdr(tok)).json()["form"]["vat"]["default"] == "included"


# ---------------------------------------------------------------- TK4-02 / TK4-04

def _tz(s4):
    with s4.db.connection(mode="read") as conn:
        return zone_of(conn)


def _board(s4, now: dt.datetime) -> dict:
    db = Database(s4.w.settings.db_path)
    with db.connection(mode="read") as conn:
        return dashboard_pay.payments(conn, Viewer(conn, principal_of(conn, "dev-kim")), department_id=None, now=now, tz=_tz(s4))


def _approved_advance(s4):
    """The work order of an award with a schedule; the vendor's demand on the advance (instalment 0, due on day 6) APPROVED, not paid."""
    d, a, tok, client, clock, tid = _ordered(s4)
    adv = _claim_page(client, tok)["prefill"]["instalments"][0]
    assert _instalment(client, tok, 0, adv["amount_minor"]).status_code == 201
    c = _approve(s4, tid)
    return d, a, tid, c


def test_tk4_02_an_approved_unpaid_instalment_is_overdue_once_its_day_passed(s4):
    d, a, tid, c = _approved_advance(s4)
    later = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=7)  # the advance's day (6) has passed, the next one (8) not yet
    with s4.db.connection() as conn:
        t = store_rfq.terms(conn, a["id"])
        rfq_terms.overdue_sync(conn, rfq.system_row(conn, t["rfq_id"]), t, later)
        key = store_rfq.terms(conn, a["id"])["overdue_key"]
    assert key == "0", f"approving the demand switched the payment-date control off: overdue_key={key!r}"


def test_tk4_02_the_board_lists_it_once_with_its_due_day_and_late(s4):
    d, a, tid, c = _approved_advance(s4)
    now = dt.datetime.now(dt.timezone.utc)
    out = _board(s4, now)
    assert all(x["award_id"] != a["id"] or x["index"] != 0 for x in out["upcoming"]["items"] + out["overdue"]["items"]), "listed twice"
    row = next(x for x in out["claims"]["items"] if x["id"] == c["id"])
    assert row["instalment_index"] == 0 and row["due_date"] == _day(6) and row["late"] is False, row
    out = _board(s4, now + dt.timedelta(days=7))
    row = next(x for x in out["claims"]["items"] if x["id"] == c["id"])
    assert row["due_date"] == _day(6) and row["late"] is True and out["claims"]["late"] == 1, row
    assert all(x["award_id"] != a["id"] or x["index"] != 0 for x in out["overdue"]["items"]), "one list: the demand row, not also overdue"


def test_tk4_02_payment_due_tomorrow_is_raised_for_an_approved_unpaid_instalment(s4):
    d, a, tid, c = _approved_advance(s4)
    with Database(s4.w.settings.db_path).connection() as conn:
        from smplwise.services import notify_policy

        notify_policy.ensure_defaults(conn)
        conn.execute("UPDATE notify_policies SET enabled = 1 WHERE source = 'rfq.instalment_due_tomorrow'")
        conn.execute("UPDATE ticket_rfqs SET internal_owner_user_id = 'dev-kim' WHERE id = ?", (d["id"],))
    eve = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=5)  # the advance (day 6) is due tomorrow
    with Database(s4.w.settings.db_path).connection() as conn:
        out = dashboard_alerts.payments_tick(conn, eve)
    assert out["raised"] == 1, out
    with s4.db.connection(mode="read") as conn:
        n = conn.execute("SELECT COUNT(*) FROM notifications WHERE source = 'rfq.instalment_due_tomorrow'").fetchone()[0]
    assert n == 1


def test_tk4_04_the_schedule_and_the_costs_tab_say_in_payment_then_paid(s4):
    d, a, tid, c = _approved_advance(s4)
    terms = next(x for x in rfq_detail(s4, d["id"], "kim")["awards"] if x["id"] == a["id"])["terms"]
    items = {it["index"]: it for it in terms["schedule"]["items"]}
    assert items[0]["settled"] == "in_payment" and items[1]["settled"] is None, items
    rows = {x["index"]: x for x in s4.c.get(f"{API}/tickets/{tid}/costs", headers=s4.h("kim")).json()["instalment_demands"]}
    assert rows[0]["settled"] == "in_payment" and rows[0]["timing"] != "paid", rows[0]
    cur = next(x for x in s4.c.get(f"{API}/tickets/{tid}/costs", headers=s4.h("kim")).json()["claims"] if x["id"] == c["id"])
    r = s4.c.post(f"{API}/tickets/{tid}/costs/{c['id']}/mark-paid", headers=s4.h("kim"),
                  json={"revision": cur["revision"], "payment_ref": "העברה 5120", "payment_date": installation_day()})
    assert r.status_code == 200, r.text
    terms = next(x for x in rfq_detail(s4, d["id"], "kim")["awards"] if x["id"] == a["id"])["terms"]
    assert next(it for it in terms["schedule"]["items"] if it["index"] == 0)["settled"] == "paid"
    with s4.db.connection(mode="read") as conn:
        rows = rfq_terms.ticket_demands(conn, {"id": tid})
    assert next(x for x in rows if x["index"] == 0)["settled"] == "paid"


# ---------------------------------------------------------------- TK4-06

def _budget(s4) -> tuple[int, int]:
    with s4.db.connection(mode="read") as conn:
        return (store_budgets.sum_approved(conn, "installation", "*", "ILS", *EVER),
                store_budgets.sum_committed(conn, "installation", "*", "ILS", *EVER))


def _order(s4):
    d, _v1, _tok, _c, a = _awarded(s4)
    o = s4.c.post(f"{API}/tickets/rfqs/{d['id']}/awards/{a['id']}/order", json={"request_key": f"ord-{uuid.uuid4().hex[:16]}"}, headers=s4.h("mona"))
    assert o.status_code == 201, o.text
    return d, a, o.json()["ticket"]["id"]


def test_tk4_06_a_work_order_handed_to_another_vendor_releases_the_award(s4):
    d, a, tid = _order(s4)
    total = int(a["total_minor"])
    assert _budget(s4) == (0, total)
    r = s4.assign_contact(tid, s4.contact["id"], cost_claim="required")  # the manager hands the order to another vendor
    assert r.status_code == 200, r.text
    tok = s4.token_of(tid)
    client, _ = s4.public(Clock(time.time()))
    for st in ("acknowledged", "done"):
        assert client.post("/t/api/status", headers=hdr(tok), json={"status": st, "client_request_id": crid()}).status_code == 200
    r = client.post("/t/api/claim", headers=hdr(tok), json={"lines": [{"kind": "other", "description": "השלמת העבודה", "amount": "500"}],
                                                             "amounts_include_vat": True, "client_request_id": crid()})
    assert r.status_code == 201, r.text
    _approve(s4, tid)
    approved, committed = _budget(s4)
    assert approved == 50000, approved
    assert committed == 0, f"the replaced vendor's award stays committed beside the new vendor's demand: {(approved, committed, total)}"


def test_tk4_06_a_cancelled_work_order_releases_the_award(s4):
    d, a, tid = _order(s4)
    total = int(a["total_minor"])
    assert _budget(s4) == (0, total)
    with s4.db.connection() as conn:  # the order's ticket cancelled (the route's own rules are not what is tested here)
        conn.execute("UPDATE tickets SET status = 'cancelled' WHERE id = ?", (tid,))
    assert _budget(s4) == (0, 0)


def test_tk4_06_the_awarded_vendors_own_order_stays_committed(s4):
    d, a, tid = _order(s4)
    total = int(a["total_minor"])
    assert _budget(s4) == (0, total)
    with s4.db.connection() as conn:  # his assignment closed with the ticket: his demands for the work may still come
        conn.execute("UPDATE ticket_assignments SET ended_at = ?, end_reason = 'closed' WHERE ticket_id = ?", (EVER[0], tid))
    assert _budget(s4) == (0, total)


# ---------------------------------------------------------------- TK4-07

def test_tk4_07_moving_a_draft_to_a_floor_needs_the_creation_checks_there(s4):
    floors = s4.w.floors
    s4.w.deny("mona", "tickets_external", "floor", floors["floor3"])  # mona may send outside everywhere but floor 3
    r = s4.c.post(f"{API}/tickets/rfqs", json={"department_id": "dept-maintenance", "title": "צביעת חדר מדרגות", "floor_id": floors["floor3"],
                                               "vendors": [], "client_request_id": crid()}, headers=s4.h("mona"))
    assert r.status_code == 403, "creation at floor 3 is refused (the rule the edit must follow)"
    d = rfq_make(s4, vendors=[s4.vendor["id"]], floor_id=floors["floor2"])
    r = s4.c.patch(f"{API}/tickets/rfqs/{d['id']}", json={"revision": rfq_detail(s4, d["id"])["revision"], "floor_id": floors["floor3"]},
                   headers=s4.h("mona"))
    assert r.status_code == 403 and r.json()["details"]["reason"] == "external_permission_missing", r.text
    with s4.db.connection(mode="read") as conn:
        assert conn.execute("SELECT floor_id FROM ticket_rfqs WHERE id = ?", (d["id"],)).fetchone()[0] == floors["floor2"]
        denied = conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'ticket.rfq.edit' AND decision = 'denied'").fetchone()[0]
    assert denied >= 1, "the refusal is audited"
    r = s4.c.patch(f"{API}/tickets/rfqs/{d['id']}", json={"revision": rfq_detail(s4, d["id"])["revision"], "floor_id": None},
                   headers=s4.h("mona"))
    assert r.status_code == 200, "no floor: as creation, allowed"
