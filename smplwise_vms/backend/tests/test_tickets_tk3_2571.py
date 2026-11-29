"""FIX-TK3-2571 - deep review 2.57.1 (third pass) TICKETS findings TK3-01..TK3-04, over the REAL store, the real internal API and the
real public app (docs/review/DEEP-REVIEW-2571-TICKETS.md; the reviewer's confirmation tests, rebuilt as regression tests).

- TK3-01: a vendor COMPANY marked VAT-exempt (its technician's own row untouched): the technician's payment demand is computed with NO VAT
  on the server, exactly as his page and the manager's card show it.
- TK3-02 (owner decision a, one rule): an instalment whose vendor payment demand was marked paid IS paid - not overdue, not listed on the
  payments board, "paid" on the ticket's Costs tab; while that demand is approved and not paid yet it is listed once (under the demands).
- TK3-03: the budget commitment of an award is released instalment by instalment (by the demands that moved into `approved`), never all
  at once at the first instalment, and a manager's "paid" mark on an instalment demand never makes the used amount go down.
- TK3-04: the navigation badge poll of a user without ticket rights is still refused, but writes no `denied` audit row; a person's read
  of the requests list is still audited.
Every name and number here is invented."""
from __future__ import annotations

import datetime as dt
import time

from hygiene import installation_day
from test_tickets_claim_instalments import _approve, _instalment
from test_tickets_claim_prefill import _claim_page, _ordered, hdr
from test_tickets_rfq_instalments import demand
from test_tickets_rfq_terms import s4  # noqa: F401 - the fixture (RFQ managers + the approver kim)
from tickets_s4_world import API, Clock, crid

from smplwise.services.tickets import dashboard_pay, rfq, rfq_terms, store_budgets, store_rfq
from smplwise.services.tickets.timeutil import zone_of

EVER = ("2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z")


# ---------------------------------------------------------------- TK3-01

def test_tk3_01_a_company_marked_vat_exempt_makes_its_technicians_claim_vat_free(s4):
    with s4.db.connection() as conn:  # the directory: the technician works for the company; only the COMPANY is marked exempt
        conn.execute("UPDATE ticket_contacts SET vendor_id = ? WHERE id = ?", (s4.vendor["id"], s4.contact["id"]))
        conn.execute("UPDATE ticket_contacts SET vat_exempt = 1 WHERE id = ?", (s4.vendor["id"],))
        assert conn.execute("SELECT vat_exempt FROM ticket_contacts WHERE id = ?", (s4.contact["id"],)).fetchone()[0] == 0
    t, token = s4.sent(cost_claim="required")
    client, _ = s4.public(Clock(time.time()))
    for st in ("acknowledged", "done"):
        assert client.post("/t/api/status", headers=hdr(token), json={"status": st, "client_request_id": crid()}).status_code == 200
    form = client.get("/t/api/claim", headers=hdr(token)).json()["form"]["vat"]
    assert form["exempt"] is True and form["default"] == "none", form  # what his page shows (it then sends no VAT flag)
    r = client.post("/t/api/claim", headers=hdr(token), json={"lines": [{"kind": "other", "description": "שירות", "amount": "100"}],
                                                              "client_request_id": crid()})
    assert r.status_code == 201, r.text
    with s4.db.connection(mode="read") as conn:
        rev = conn.execute("SELECT r.vat_mode, r.vat_minor, r.subtotal_minor, r.total_minor FROM ticket_cost_revisions r "
                           "JOIN ticket_cost_claims c ON c.id = r.claim_id WHERE c.ticket_id = ?", (t["id"],)).fetchone()
    assert tuple(rev) == ("none", 0, 10000, 10000), tuple(rev)  # 100.00, no VAT - not 118.00
    claim = s4.c.get(f"{API}/tickets/{t['id']}/costs", headers=s4.h("joni")).json()["claims"][0]
    assert claim["vat_exempt"] is True and claim["total_minor"] == 10000


# ---------------------------------------------------------------- TK3-02

def _tz_today(s4):
    with s4.db.connection(mode="read") as conn:
        tz = zone_of(conn)
    now = dt.datetime.now(dt.timezone.utc)
    return now, tz, now.astimezone(tz).date()


def _board_rows(s4, award_id: str) -> list[int]:
    now, tz, today = _tz_today(s4)
    with s4.db.connection(mode="read") as conn:
        return sorted(r["index"] for r in dashboard_pay.instalments(conn, today=today, tz=tz) if r["award_id"] == award_id)


def _claim_rows(s4, tid: str) -> list[tuple]:
    with s4.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute("SELECT instalment_index, status FROM ticket_cost_claims WHERE ticket_id = ? ORDER BY created_at",
                                               (tid,)).fetchall()]


def _mark_paid(s4, tid: str, claim_id: str) -> None:
    c = next(x for x in s4.c.get(f"{API}/tickets/{tid}/costs", headers=s4.h("kim")).json()["claims"] if x["id"] == claim_id)
    r = s4.c.post(f"{API}/tickets/{tid}/costs/{claim_id}/mark-paid", headers=s4.h("kim"),
                  json={"revision": c["revision"], "payment_ref": "העברה 4417", "payment_date": installation_day()})
    assert r.status_code == 200, r.text


def test_tk3_02_an_instalment_whose_vendor_demand_was_paid_is_paid_everywhere(s4):
    d, a, tok, client, clock, tid = _ordered(s4)
    adv = _claim_page(client, tok)["prefill"]["instalments"][0]
    assert _instalment(client, tok, 0, adv["amount_minor"]).status_code == 201
    assert 0 in _board_rows(s4, a["id"]), "submitted, not approved yet: still an upcoming instalment"
    c = _approve(s4, tid)
    # approved, not paid: listed ONCE - among the approved, unpaid demands - never also as an upcoming instalment
    assert 0 not in _board_rows(s4, a["id"]), "the approved demand of instalment 0 is listed twice on the payments board"
    _mark_paid(s4, tid, c["id"])
    assert _claim_rows(s4, tid) == [(0, "paid")]
    assert 0 not in _board_rows(s4, a["id"]), "a paid instalment is still on the payments board"
    later = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=45)  # every due day has passed
    with s4.db.connection() as conn:
        t = store_rfq.terms(conn, a["id"])
        assert store_rfq.demands_of_quote(conn, a["quote_id"]) == {}, "no manager demand exists: the vendor's demand settled it"
        rfq_terms.overdue_sync(conn, rfq.system_row(conn, t["rfq_id"]), t, later)
        key = store_rfq.terms(conn, a["id"])["overdue_key"]
        rows = rfq_terms.ticket_demands(conn, {"id": tid}, now=later)
    assert "0" not in (key or "").split(","), f"the paid advance is overdue: {key}"
    assert key == "1,2", key  # the other two instalments are really overdue
    adv_row = next(x for x in rows if x["index"] == 0)
    assert adv_row["timing"] == "paid" and adv_row["can_pay"] is False, adv_row


# ---------------------------------------------------------------- TK3-03

def _budget(s4) -> tuple[int, int]:
    with s4.db.connection(mode="read") as conn:
        return (store_budgets.sum_approved(conn, "installation", "*", "ILS", *EVER),
                store_budgets.sum_committed(conn, "installation", "*", "ILS", *EVER))


def test_tk3_03_the_award_commitment_is_released_instalment_by_instalment(s4):
    d, a, tok, client, clock, tid = _ordered(s4)
    total = int(a["total_minor"])
    items = _claim_page(client, tok)["prefill"]["instalments"]
    adv, prog = items[0]["amount_minor"], items[1]["amount_minor"]
    assert a.get("currency", "ILS") == "ILS"
    assert _budget(s4) == (0, total)
    assert _instalment(client, tok, 0, adv).status_code == 201
    c = _approve(s4, tid)
    assert _budget(s4) == (adv, total - adv), "the whole award left the budget with the first instalment"
    _mark_paid(s4, tid, c["id"])
    assert _budget(s4) == (adv, total - adv), "paying an approved demand moves nothing"
    # a manager marks the next instalment paid outside Arx (no vendor demand): the used amount never goes DOWN
    assert demand(s4, d["id"], a["id"], 1, "create").status_code == 200
    assert demand(s4, d["id"], a["id"], 1, "paid").status_code == 200
    approved, committed = _budget(s4)
    assert approved + committed == total, (approved, committed, total)
    assert prog > 0


# ---------------------------------------------------------------- TK3-04

def _denied_view(s4, user: str) -> int:
    with s4.db.connection(mode="read") as conn:
        return conn.execute("SELECT COUNT(*) FROM audit_log WHERE decision = 'denied' AND action = 'tickets.view' AND actor_username = ?",
                            (user,)).fetchone()[0]


def test_tk3_04_the_badge_poll_is_refused_without_an_audit_row_and_a_persons_read_is_audited(s4):
    s4.c.get(f"{API}/me", headers=s4.h("vic"))  # a known user without any ticket right
    before = _denied_view(s4, "vic")
    for _ in range(3):
        r = s4.c.get(f"{API}/tickets/rfqs/questions/summary", headers=s4.h("vic"))
        assert r.status_code == 403 and r.json()["code"] == "forbidden", r.text
        assert r.json()["details"] == {"permission": "tickets.view"}
    assert _denied_view(s4, "vic") == before, "the automatic badge poll wrote denied audit rows"
    assert s4.c.get(f"{API}/tickets/rfqs", headers=s4.h("vic")).status_code == 403
    assert _denied_view(s4, "vic") == before + 1, "a person's read of the list is still audited"


def test_tk3_04_the_readiness_strip_read_is_refused_without_an_audit_row(s4):
    """Same class (lead 29.11): GET /tickets/readiness is read by the handlers page by itself on every opening - refused, not audited."""
    s4.c.get(f"{API}/me", headers=s4.h("vic"))

    def rows() -> int:
        with s4.db.connection(mode="read") as conn:
            return conn.execute("SELECT COUNT(*) FROM audit_log WHERE decision = 'denied' AND actor_username = 'vic' "
                                "AND action IN ('ticket.readiness', 'ticket.contacts')").fetchone()[0]

    before = rows()
    for _ in range(3):
        r = s4.c.get(f"{API}/tickets/readiness", headers=s4.h("vic"))
        assert r.status_code == 403 and r.json()["code"] == "forbidden", r.text
    assert rows() == before, "the page's automatic readiness read wrote denied audit rows"
    assert s4.c.get(f"{API}/tickets/contacts", headers=s4.h("vic")).status_code == 403
    assert rows() == before + 1, "a person's read of the directory is still audited"
