"""Response models of the RFQ manager API (routers/tickets_rfq.py, `/api/v1/tickets/rfqs...`).

RFQ-FIX6-2580 (deep review 2574-R258A, R6RA-01): the router's routes are not modelled yet (the ratchet scripts/wire_ratchet.py counts
them); a NEW route never adds to that count, so `GET /tickets/rfqs/counts` (RFQ-SERVER-LIST-2580) answers through `TicketsRfqCounts`.
Field order is the order services/tickets/rfq.counts builds its dict in. Every number is a plain `int` (strict: never a bool or a float)."""
from __future__ import annotations

from . import ExactModel

# no route of the router is listed: the unmodelled ones are counted by the ratchet, the modelled one answers JSON
NO_JSON: frozenset[str] = frozenset()


class TicketsRfqCountFilters(ExactModel):
    """The state strip, on the EFFECTIVE state (a `sent` / `collecting` request whose deadline passed counts as `due_passed`);
    `waiting` = sent + collecting (the strip's "out, waiting for quotes" chip); `open` = every state but closed / cancelled."""
    open: int
    all: int
    waiting: int
    draft: int
    sent: int
    collecting: int
    due_passed: int
    awarded: int
    ordered: int
    closed: int
    cancelled: int


class TicketsRfqCountTiles(ExactModel):
    """The KPI tiles over the requests that are not closed / cancelled."""
    open: int
    collecting: int
    decide: int
    quotes: int
    no_reply: int


class TicketsRfqCounts(ExactModel):
    """`GET /tickets/rfqs/counts` (services/tickets/rfq.counts): the list screen's numbers over EVERY request the caller may see (the
    list's own visibility rule and department scope, no paging); `questions` = the questions waiting for an answer."""
    filters: TicketsRfqCountFilters
    tiles: TicketsRfqCountTiles
    questions: int
