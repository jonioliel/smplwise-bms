"""RFQ-FIX6-2580 (deep review 2574-R258A) - the backend side of the RFQ server list fixes, over the REAL store (the invented world of
test_tickets_rfq.py; every name and number here is invented):

- R6RA-01: `GET /tickets/rfqs/counts` declares its response model (smplwise/wire/tickets_rfq.py), so the response-model ratchet does not
  go above its baseline (tests/test_wire_ratchet_2480.py is the gate's check); the real answer fits the strict model key for key.
- R6RA-05 (a gap of the row's tests): paging through an effective-state filter with a cursor reaches every matching request."""
from __future__ import annotations

from fastapi.routing import APIRoute

from smplwise.routers import tickets_rfq as router_mod
from smplwise.wire import ExactModel
from smplwise.wire.tickets_rfq import TicketsRfqCounts
from test_tickets_rfq import _at, make, s4, sent_rfq  # noqa: F401 - `s4` is the shared fixture
from tickets_s4_world import API


def _route(path: str) -> APIRoute:
    found = [r for r in router_mod.router.routes if isinstance(r, APIRoute) and r.path == path and "GET" in r.methods]
    assert len(found) == 1, path
    return found[0]


def test_the_counts_route_declares_its_wire_model():
    r = _route("/tickets/rfqs/counts")
    assert r.response_model is TicketsRfqCounts
    assert r.response_model_exclude_unset is True
    assert issubclass(TicketsRfqCounts, ExactModel)


def test_the_real_counts_answer_fits_the_strict_model(s4):  # noqa: F811 - the fixture
    make(s4)
    sent_rfq(s4)
    r = s4.c.get(f"{API}/tickets/rfqs/counts", headers=s4.h("joni"))
    assert r.status_code == 200, r.text
    body = r.json()
    TicketsRfqCounts.model_validate(body, strict=True)
    assert list(body) == ["filters", "tiles", "questions"]
    assert set(body["filters"]) == set(TicketsRfqCounts.model_fields["filters"].annotation.model_fields)
    assert set(body["tiles"]) == set(TicketsRfqCounts.model_fields["tiles"].annotation.model_fields)
    assert all(type(v) is int for v in [*body["filters"].values(), *body["tiles"].values(), body["questions"]])
    assert body["filters"]["all"] == 2 and body["filters"]["draft"] == 1 and body["filters"]["sent"] == 1


def test_paging_an_effective_state_filter_reaches_every_late_request(s4):  # noqa: F811 - the fixture
    late = []
    for _ in range(3):
        d = sent_rfq(s4)
        late.append(d["id"])
    sent_rfq(s4)  # one that is still waiting: never on the due_passed pages
    with s4.db.connection() as conn:
        for rid in late:
            conn.execute("UPDATE ticket_rfqs SET due_at = ? WHERE id = ?", (_at(hours=-1), rid))
    seen: list[str] = []
    cursor = None
    for _ in range(10):
        params = {"state": "due_passed", "limit": 1, **({"cursor": cursor} if cursor else {})}
        r = s4.c.get(f"{API}/tickets/rfqs", params=params, headers=s4.h("joni"))
        assert r.status_code == 200, r.text
        page = r.json()
        assert len(page["items"]) <= 1
        seen += [i["id"] for i in page["items"]]
        cursor = page["next_cursor"]
        if not cursor:
            break
    assert sorted(seen) == sorted(late), "every late request, once, through the cursor"
    assert s4.c.get(f"{API}/tickets/rfqs/counts", headers=s4.h("joni")).json()["filters"]["due_passed"] == 3
