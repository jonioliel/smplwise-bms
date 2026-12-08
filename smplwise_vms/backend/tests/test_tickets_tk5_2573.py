"""FIX-TK5-2573 - deep review 2.57.3 (fifth pass) TICKETS findings TK5-01, TK5-02, TK5-03, TK5-08, TK5-11, over the REAL store, the real
internal API and the real public app (docs/review/DEEP-REVIEW-2573-TICKETS.md; the reviewer's suggested confirmation tests, rebuilt as
regression tests). Owner decisions = the recommendations.

- TK5-01 (money, decision a): a technician whose OWN row says "prices include VAT" keeps it although his company was never touched
  (FIX-TK4-2572 read the company only): 1,000 stays 1,000, never 1,180. The company's choice still reaches its technicians.
- TK5-02 (money control, decision a): an award whose work order went to another vendor (or was cancelled) is no longer payable on the
  payments board, in the request's overdue signal and in the alerts (one rule with the budget); an ordinary approved ticket quote of a
  replaced vendor leaves the budget's committed sum; a replacing vendor's demand never takes the replaced vendor's due day.
- TK5-03 (decision a): a vendor whose personal link was revoked (by hand or by a phone correction) gets a NEW link from a manager
  (audited, a new generation, the invitation again); the reminder counts him "no live link", not "by hand".
- TK5-08: the manager's channel choice for a vendor also holds for the reminder.
- TK5-11: the vendor portal's "has an open invitation" looks past invitations that are not open for him.
- R6MT-01 (review 6, owner decision a): "no longer payable" only when the job really moved to a DIFFERENT vendor (a colleague of the same
  company, or back to the same vendor, keeps the award payable); the release is shown on the schedule (`gone`) and recorded once
  (timeline `award_released`, audit `ticket.rfq.award_released`).
Every name and number here is invented."""
from __future__ import annotations

import datetime as dt
import time
import uuid

import pytest

from test_tickets_claim_instalments import _approve, _instalment
from test_tickets_claim_prefill import _claim_page, _ordered, hdr
from test_tickets_quotes import decide as quote_decide
from test_tickets_quotes import post_quote
from test_tickets_rfq import detail as rfq_detail
from test_tickets_rfq_instalments import _awarded
from test_tickets_rfq_public import pub, sent_rfq, token, vid, view
from test_tickets_rfq_terms import _at
from test_tickets_rfq_terms import s4 as _s4_terms  # noqa: F401 - the fixture (RFQ managers + the approver kim)
from tickets_s4_world import API, Clock, crid

from smplwise.services.tickets import dashboard_pay, portal_more, rfq, rfq_terms, store_budgets, store_rfq
from smplwise.services.tickets.timeutil import zone_of

EVER = ("2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z")


@pytest.fixture()
def s4(_s4_terms):  # noqa: F811 - the imported fixture, wrapped (the payments cache cleared around each test)
    dashboard_pay.CACHE.clear()
    yield _s4_terms
    dashboard_pay.CACHE.clear()


# ---------------------------------------------------------------- TK5-01

def _person_includes_vat(s4) -> None:
    """The directory: the technician works for the company; only HIS OWN row says "prices include VAT" (the company: the column default)."""
    with s4.db.connection() as conn:
        conn.execute("UPDATE ticket_contacts SET vendor_id = ?, vat_default = 'included' WHERE id = ?", (s4.vendor["id"], s4.contact["id"]))
        assert conn.execute("SELECT vat_default FROM ticket_contacts WHERE id = ?", (s4.vendor["id"],)).fetchone()[0] == "excluded"


def test_tk5_01_a_technicians_own_vat_default_holds_under_an_untouched_company_claim(s4):
    _person_includes_vat(s4)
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
    assert tuple(rev) == ("included", 100000), f"1,000.00 stays 1,000.00 (VAT inside), never 1,180.00: {tuple(rev)}"


def test_tk5_01_a_technicians_own_vat_default_holds_on_the_rfq_quote(s4):
    _person_includes_vat(s4)
    d = sent_rfq(s4)
    rv = vid(d, s4.contact["id"])
    tok = token(s4, rv)
    c = pub(s4)
    assert view(c, tok)["form"]["vat"]["default"] == "included"
    r = c.post("/t/api/rfq/quote", json={"lines": [{"kind": "parts", "description": "התקנה", "quantity": "1", "unit_price": "1000"}], "base_version": None,
                                         "client_request_id": crid()}, headers={"x-ticket-token": tok})
    assert r.status_code == 201, r.text
    with s4.db.connection(mode="read") as conn:
        q = conn.execute("SELECT vat_mode, total_minor FROM ticket_quotes WHERE rfq_vendor_id = ?", (rv,)).fetchone()
    assert tuple(q) == ("included", 100000), tuple(q)


def test_tk5_01_both_untouched_stays_before_vat(s4):
    """Guard (passes before and after): nothing set anywhere -> "prices before VAT"."""
    with s4.db.connection() as conn:
        conn.execute("UPDATE ticket_contacts SET vendor_id = ? WHERE id = ?", (s4.vendor["id"], s4.contact["id"]))
    t, tok = s4.sent(cost_claim="required")
    client, _ = s4.public(Clock(time.time()))
    for st in ("acknowledged", "done"):
        assert client.post("/t/api/status", headers=hdr(tok), json={"status": st, "client_request_id": crid()}).status_code == 200
    assert client.get("/t/api/claim", headers=hdr(tok)).json()["form"]["vat"]["default"] == "excluded"


# ---------------------------------------------------------------- TK5-02

def _tz(s4):
    with s4.db.connection(mode="read") as conn:
        return zone_of(conn)


def _all_instalments(s4, today: dt.date) -> list[dict]:
    with s4.db.connection(mode="read") as conn:
        return dashboard_pay.instalments(conn, today=today, tz=_tz(s4), until=dt.date.max, in_payment=True)


def _order(s4):
    d, _v1, _tok, _c, a = _awarded(s4)
    o = s4.c.post(f"{API}/tickets/rfqs/{d['id']}/awards/{a['id']}/order", json={"request_key": f"ord-{uuid.uuid4().hex[:16]}"}, headers=s4.h("mona"))
    assert o.status_code == 201, o.text
    return d, a, o.json()["ticket"]["id"]


def _hand_over(s4, tid: str) -> None:
    r = s4.assign_contact(tid, s4.contact["id"], cost_claim="required")  # the manager hands the work order to another vendor
    assert r.status_code == 200, r.text


def test_tk5_02_a_handed_over_order_leaves_the_payments_board_and_the_alerts(s4):
    d, a, tid = _order(s4)
    today = dt.datetime.now(_tz(s4)).date()
    assert any(r["award_id"] == a["id"] for r in _all_instalments(s4, today)), "precondition: the award's dated instalments are listed"
    _hand_over(s4, tid)
    rows = [r for r in _all_instalments(s4, today) if r["award_id"] == a["id"]]
    assert rows == [], f"the replaced vendor's instalments are still listed as owed: {[(r['index'], r['due_date']) for r in rows]}"


def test_tk5_02_a_handed_over_order_raises_no_overdue_signal(s4):
    d, a, tid = _order(s4)
    _hand_over(s4, tid)
    later = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=9)  # both dated instalments (days 6 and 8) passed
    with s4.db.connection() as conn:
        t = store_rfq.terms(conn, a["id"])
        raised = rfq_terms.overdue_sync(conn, rfq.system_row(conn, t["rfq_id"]), t, later)
        key = store_rfq.terms(conn, a["id"])["overdue_key"]
    assert raised is False and key is None, f"the replaced vendor's award turns overdue: raised={raised}, overdue_key={key!r}"


def test_r6mt_01_the_release_is_shown_on_the_schedule_and_recorded_once(s4):
    d, a, tid = _order(s4)
    _hand_over(s4, tid)
    later = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=9)
    with s4.db.connection() as conn:
        for _ in range(2):  # the janitor's ticks: one record only
            t = store_rfq.terms(conn, a["id"])
            rfq_terms.overdue_sync(conn, rfq.system_row(conn, t["rfq_id"]), t, later)
    with s4.db.connection(mode="read") as conn:
        ev = conn.execute("SELECT COUNT(*) FROM ticket_rfq_events WHERE rfq_id = ? AND kind = 'award_released'", (d["id"],)).fetchone()[0]
        au = conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'ticket.rfq.award_released'").fetchone()[0]
    assert (ev, au) == (1, 1), (ev, au)
    terms = next(x for x in rfq_detail(s4, d["id"], "kim")["awards"] if x["id"] == a["id"])["terms"]
    assert terms["gone"] is True


def _still_payable(s4, d, a) -> None:
    today = dt.datetime.now(_tz(s4)).date()
    assert {r["index"] for r in _all_instalments(s4, today) if r["award_id"] == a["id"]} >= {0, 1}, "the owed instalments left the board"
    later = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=9)
    with s4.db.connection() as conn:
        t = store_rfq.terms(conn, a["id"])
        rfq_terms.overdue_sync(conn, rfq.system_row(conn, t["rfq_id"]), t, later)
        assert store_rfq.terms(conn, a["id"])["overdue_key"] == "0,1", "the overdue signal went silent"
        assert conn.execute("SELECT COUNT(*) FROM ticket_rfq_events WHERE kind = 'award_released'").fetchone()[0] == 0
    with s4.db.connection(mode="read") as conn:
        assert store_budgets.sum_committed(conn, "installation", "*", "ILS", *EVER) == int(a["total_minor"])
    terms = next(x for x in rfq_detail(s4, d["id"], "kim")["awards"] if x["id"] == a["id"])["terms"]
    assert not terms.get("gone")


def test_r6mt_01_a_hand_over_to_a_colleague_of_the_same_company_keeps_the_award_payable(s4):
    with s4.db.connection() as conn:  # the second contact is a technician of the awarded company
        conn.execute("UPDATE ticket_contacts SET vendor_id = ? WHERE id = ?", (s4.vendor["id"], s4.contact["id"]))
    d, a, tid = _order(s4)
    _hand_over(s4, tid)
    _still_payable(s4, d, a)


def test_r6mt_01_back_to_the_same_vendor_keeps_the_award_payable(s4):
    d, a, tid = _order(s4)
    _hand_over(s4, tid)  # to another vendor ...
    r = s4.assign_contact(tid, s4.vendor["id"])  # ... and back to the awarded vendor
    assert r.status_code == 200, r.text
    _still_payable(s4, d, a)


def test_tk5_02_a_cancelled_order_leaves_the_payments_board(s4):
    d, a, tid = _order(s4)
    today = dt.datetime.now(_tz(s4)).date()
    with s4.db.connection() as conn:
        conn.execute("UPDATE tickets SET status = 'cancelled' WHERE id = ?", (tid,))
    assert [r for r in _all_instalments(s4, today) if r["award_id"] == a["id"]] == []


def test_tk5_02_the_awarded_vendors_own_order_stays_payable(s4):
    """Guard (passes before and after): nobody replaced him - his instalments stay listed and turn overdue."""
    d, a, tid = _order(s4)
    today = dt.datetime.now(_tz(s4)).date()
    assert {r["index"] for r in _all_instalments(s4, today) if r["award_id"] == a["id"]} >= {0, 1}
    later = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=9)
    with s4.db.connection() as conn:
        t = store_rfq.terms(conn, a["id"])
        rfq_terms.overdue_sync(conn, rfq.system_row(conn, t["rfq_id"]), t, later)
        assert store_rfq.terms(conn, a["id"])["overdue_key"] == "0,1"


def test_tk5_02_a_replaced_vendors_approved_ticket_quote_leaves_the_committed_sum(s4):
    t, tok = s4.sent()
    client, _ = s4.public(Clock(time.time()))
    q = post_quote(client, tok)
    assert q.status_code == 201, q.text
    assert quote_decide(s4, t["id"], q.json()["quote"]["id"], "approve").status_code == 200
    total = int(q.json()["quote"]["total_minor"])
    cur = q.json()["quote"]["currency"]
    with s4.db.connection(mode="read") as conn:
        assert store_budgets.sum_committed(conn, "installation", "*", cur, *EVER) == total
    r = s4.assign_contact(t["id"], s4.vendor["id"])  # the job goes to another vendor
    assert r.status_code == 200, r.text
    with s4.db.connection(mode="read") as conn:
        committed = store_budgets.sum_committed(conn, "installation", "*", cur, *EVER)
    assert committed == 0, f"the replaced vendor's approved quote stays committed: {committed} of {total}"


def test_tk5_02_the_replacing_vendors_demand_never_takes_the_replaced_vendors_due_day(s4):
    d, a, tok, client, clock, tid = _ordered(s4)  # vendor A did the job's first part
    adv = _claim_page(client, tok)["prefill"]["instalments"][0]
    assert _instalment(client, tok, 0, adv["amount_minor"]).status_code == 201
    c_a = _approve(s4, tid)  # A's advance demand: approved, in payment (due on day 6)
    with s4.db.connection() as conn:  # TK5-04: approved AFTER B's below (the board's old order: approval time, oldest first)
        conn.execute("UPDATE ticket_cost_claims SET approved_at = '2100-01-01T00:00:00Z' WHERE id = ?", (c_a["id"],))
    _hand_over(s4, tid)  # the rest goes to vendor B
    tok_b = s4.token_of(tid)
    client_b, _ = s4.public(Clock(time.time()))
    for st in ("acknowledged", "done"):
        assert client_b.post("/t/api/status", headers=hdr(tok_b), json={"status": st, "client_request_id": crid()}).status_code == 200
    r = client_b.post("/t/api/claim", headers=hdr(tok_b), json={"lines": [{"kind": "other", "description": "השלמת העבודה", "amount": "500"}],
                                                                 "amounts_include_vat": True, "client_request_id": crid()})
    assert r.status_code == 201, r.text
    c_b = _approve(s4, tid)
    from smplwise.db import Database
    from smplwise.services.notify_visibility import principal_of
    from smplwise.services.tickets.access import Viewer

    with Database(s4.w.settings.db_path).connection(mode="read") as conn:
        out = dashboard_pay.payments(conn, Viewer(conn, principal_of(conn, "dev-kim")), department_id=None,
                                     now=dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=7), tz=_tz(s4))
    rows = {x["id"]: x for x in out["claims"]["items"]}
    assert rows[c_a["id"]]["due_date"] is not None and rows[c_a["id"]]["late"] is True, "A's approved advance keeps its day"
    assert rows[c_b["id"]]["due_date"] is None and rows[c_b["id"]]["late"] is False, f"B's demand took A's day: {rows[c_b['id']]}"
    assert out["claims"]["late"] == 1
    assert [x["id"] for x in out["claims"]["items"]][:1] == [c_a["id"]], "TK5-04: the late demand comes first on the board"


# ---------------------------------------------------------------- TK5-03 / TK5-08

def _new_link(s4, rid: str, rv: str, user: str = "mona"):
    return s4.c.post(f"{API}/tickets/rfqs/{rid}/vendors/{rv}/link/new", headers=s4.h(user))


def test_tk5_03_a_vendor_whose_link_died_on_a_phone_correction_gets_a_new_link(s4):
    d = sent_rfq(s4)
    rv = vid(d, s4.vendor["id"])
    old_tok = token(s4, rv)
    r = s4.c.patch(f"{API}/tickets/contacts/{s4.vendor['id']}", json={"phone": "050-000-0098", "revision": s4.contact_rev(s4.vendor["id"])})
    assert r.status_code == 200, r.text  # the directory fixes his number: his RFQ link dies at once
    v = next(x for x in rfq_detail(s4, d["id"])["vendors"] if x["id"] == rv)
    assert v["link"]["state"] == "revoked" and v["link"]["revoked_reason"] == "contact_changed"
    r = s4.c.post(f"{API}/tickets/rfqs/{d['id']}/remind", json={"vendor_ids": [rv]}, headers=s4.h("mona"))
    assert r.status_code == 200, r.text
    assert r.json()["reminded"]["manual"] == 0 and r.json()["reminded"]["no_link"] == 1, r.json()["reminded"]
    assert v["can"]["new_link"] is True
    r = _new_link(s4, d["id"], rv)
    assert r.status_code == 200, r.text
    assert r.json()["new_link"]["generation"] == 2
    v = next(x for x in r.json()["vendors"] if x["id"] == rv)
    assert v["link"]["state"] == "live" and v["can"]["new_link"] is False
    new_tok = token(s4, rv)
    assert new_tok != old_tok
    c = pub(s4)
    assert view(c, new_tok)["rfq"]["title"], "the new link opens his page"
    assert c.get("/t/api/rfq", headers={"x-ticket-token": old_tok}).status_code == 404, "the old link stays dead"
    with s4.db.connection(mode="read") as conn:
        n = conn.execute("SELECT COUNT(*) FROM ticket_outbox WHERE purpose = 'rfq_invite' AND idempotency_key = ?", (f"rfqinv:{rv}:2",)).fetchone()[0]
        audit = conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'ticket.rfq.link_new' AND decision = 'allowed'").fetchone()[0]
        ev = conn.execute("SELECT COUNT(*) FROM ticket_rfq_events WHERE rfq_id = ? AND kind = 'link_new'", (d["id"],)).fetchone()[0]
    assert (n, audit, ev) == (1, 1, 1), (n, audit, ev)
    again = _new_link(s4, d["id"], rv)
    assert again.status_code == 409 and again.json()["code"] == "link_live", again.text


def test_tk5_03_a_link_revoked_by_hand_is_shown_and_can_be_replaced_but_a_live_one_cannot(s4):
    d = sent_rfq(s4)
    rv = vid(d, s4.contact["id"])
    r = _new_link(s4, d["id"], rv)
    assert r.status_code == 409 and r.json()["code"] == "link_live", r.text
    with s4.db.connection(mode="read") as conn:
        assert conn.execute("SELECT generation FROM ticket_rfq_links WHERE rfq_vendor_id = ?", (rv,)).fetchone()[0] == 1, "nothing written"
    assert s4.c.post(f"{API}/tickets/rfqs/{d['id']}/vendors/{rv}/link/revoke", headers=s4.h("mona")).status_code == 200
    v = next(x for x in rfq_detail(s4, d["id"])["vendors"] if x["id"] == rv)
    assert v["link"]["state"] == "revoked" and v["link"]["revoked_reason"] == "manual" and v["can"]["new_link"] is True
    r = _new_link(s4, d["id"], rv)
    assert r.status_code == 200 and r.json()["new_link"]["generation"] == 2, r.text


def test_tk5_08_the_reminder_goes_by_the_managers_channel_choice(s4, monkeypatch):
    d = sent_rfq(s4)
    rv = vid(d, s4.vendor["id"])
    with s4.db.connection() as conn:
        conn.execute("UPDATE ticket_rfq_vendors SET channel_choice = 'email' WHERE id = ?", (rv,))
    seen: list[str] = []
    monkeypatch.setattr(rfq, "_plan", lambda conn, contact: contact.get("preferred_channel") or "whatsapp")
    real = rfq._enqueue

    def spy(conn, **kw):
        if kw["purpose"] == "rfq_reminder":
            seen.append(kw["channel"])
            return None
        return real(conn, **kw)

    monkeypatch.setattr(rfq, "_enqueue", spy)
    monkeypatch.setattr(rfq, "_code_channel", lambda conn, contact, via: via)
    r = s4.c.post(f"{API}/tickets/rfqs/{d['id']}/remind", json={"vendor_ids": [rv]}, headers=s4.h("mona"))
    assert r.status_code == 200, r.text
    assert seen == ["email"], f"the reminder ignored the manager's channel choice: {seen}"


# ---------------------------------------------------------------- TK5-11

def test_tk5_11_the_portal_finds_an_open_invitation_behind_five_that_are_not_open(s4):
    ids = []
    for n in range(6):
        d = sent_rfq(s4, vendors=[{"contact_id": s4.vendor["id"]}], due_at=_at(2 + n))
        ids.append((d["id"], vid(d, s4.vendor["id"])))
    for rid, rv in ids[:5]:  # the five earliest: his links revoked (reached by phone from now on)
        assert s4.c.post(f"{API}/tickets/rfqs/{rid}/vendors/{rv}/link/revoke", headers=s4.h("mona")).status_code == 200
    now = dt.datetime.now(dt.timezone.utc)
    with s4.db.connection(mode="read") as conn:
        found = portal_more._open_invitations(conn, [s4.vendor["id"]], now, limit=5)
    assert [row["id"] for _rec, row, _v in found] == [ids[5][0]], "the sixth, open invitation is not found"
