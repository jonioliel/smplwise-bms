# RFQ-SERVER-LIST-2580

Follow-up of TK2-02 (FIX-TICKETS2-2570): the RFQ list screen (`frontend/src/screens/tickets-rfqs.ts`) counted, filtered and searched only
the loaded rows and said so in a note. The server now does all three. Additive API only (ADR-015).

## What changed
- `GET /tickets/rfqs/counts[?department_id=]` (new): `{filters, tiles, questions}` over EVERY request the caller may see - the list's own
  visibility decision (`_decide`), module switch, `tickets.view` refusal and department scope, no paging. `filters` counts the effective
  state (a late `sent` reads `due_passed`), plus `open`, `all`, `waiting` (sent + collecting = the strip's "out" chip).
- `GET /tickets/rfqs`: new `state=waiting`; `sent` / `collecting` / `waiting` / `due_passed` decide on the effective state; `q` also
  matches `#7` and the department name (what the screen's client filter matched before). Paging (cursor, limit) unchanged.
- Screen: strip chips, KPI tiles and the question tile come from `counts`; chip, department and search are sent to the list; a change of
  chip / department / search is a fresh read from page 1. The "of the loaded requests" note (`loadedOnly`, he + en) is removed.
- Mock backend + test harness: `counts`, `waiting`, department-name search.
- `contracts/API_INVENTORY.md`: the new route.

## Tests
Backend `tests/test_tickets_rfq_server_list_2580.py` (counts over all rows vs a 1-row page, visibility / department scope / 403, tiles,
effective-state filters, `#7` / department-name search). Frontend `tests/unit-rfq-server-list-2580.spec.ts` (node: `serverFilter`,
`countRfqs` equals the old client strip, mock server filters, screen wiring) and the updated `unit-tickets-late-answer-2570.spec.ts`.

Results: see the final report. Page-driven specs (layout-tickets-rfq2 / evidence-tickets-rfq2, which use the harness) are NOT_RUN unless
the report says otherwise. Not changed: look, baselines, `www/`, management/.
