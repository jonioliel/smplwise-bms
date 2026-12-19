# GATE-EDGE-VISIBILITY-2730 - a request line, counters and a capped failure line for the residents' gate

Branch `pilot/GATE-EDGE-VISIBILITY-2730`, cut from `origin/pilot/GATE-PUBLIC-HARDEN-2730` (`11a40f87a`), which already changed the gate's
files. Row for 2.73. Source: an internal review of the public surface of 2.71 (findings L1 and L2). Backend and health text only: no UI
file, no migration, no device or site contact. `management/*.json` is not edited (the registry lines are in the lead's report).

## State and next step

**State: implemented and pushed; not merged.** See section 4 for what ran and what did not.

Next step: the lead merges the branch into the 2.73 train after `pilot/GATE-PUBLIC-HARDEN-2730` (it sits on that branch). The new spec
file is NOT_RUN on the test server (section 4).

## 1. Root cause

The residents' gate is routed before the tickets edge (`public_app.py`), so it never passed through the edge's request line and counters.

- (L1) No request line, no counters, and the source of the client address was thrown away (`net, _source = classify_client(...)`).
  A trusted proxy that sends no address header makes every client one network, which the tickets edge shows on the health page and the
  gate did not. 4xx and 5xx answers of the gate were counted nowhere.
- (L1) The failure line of a route that raises (`tenants gate route failed`) was written for every request. A path that fails every time
  wrote a warning per request. The tickets edge caps its lines at 60 a minute.
- (L2) A head with too many headers (431) or both framings at once (400) cost the client's network nothing, while the tickets edge counts
  the same cases as failures of the network.

## 2. Change

- `services/tickets/public_log.py`: `LineBudget` (the former private sampler, now with `per_minute` and `sample_every` parameters; the
  defaults are unchanged) and `log_gate_request`: one line, logger `smplwise.tenants.gate`,
  `gate request method=GET route=<template> status=404 ms=3 source=header`. INFO for every 4xx and one in 100 successes, WARNING for a
  5xx, at most `REQUEST_LINES_PER_MINUTE` (60) a minute; the rest is counted in `log_lines_suppressed`. The route is the TEMPLATE of the
  matched rule, `unmatched`, or `(malformed)`; never the path, a query, a header, an address, a link, a code, a cookie or a phone number.
  `source` is a word (`header`, `peer`, `trusted_no_header`, `unknown`), not an address.
- `services/tenants/gate_app.py`
  - `GateFamily.stats`: the tickets edge's `PublicStats`, in memory, one set per family (no table, no new structure): requests, by class,
    429 count over 24 hours, last 5xx, and counters. `__call__` wraps every request: status is read from the response start, the line is
    written in `finally` (a client that went away is 499).
  - The source of the client address is kept: `trusted_no_header` and `unknown` are counted (`client_trusted_no_header`, `client_unknown`),
    as the tickets edge does.
  - 431 and 400 bump `headers_too_large` / `invalid_requests` and count one `static_net` failure for the network (`gate.fail`); the
    answers are the same as before.
  - The failure line of a failing route: at most `FAILURE_LINES_PER_MINUTE` (20) a minute; the lines held back are counted
    (`failure_lines_suppressed`) and the next line written says how many were held back. Still the error type and the place only.
- `services/health_report.py` + `health_report_text.py` (Hebrew and English): the existing line "Shared networks at the residents' gate"
  turns orange, with a count only, when a trusted proxy sent no address header (`no_header`) or when requests failed inside the gate
  (`route_errors`, 5xx). `malformed_heads` is in the check's data only. No banner (owner rule 10.12). The counters run since the listener
  started; the text says so. (Since HEALTH-PUBLIC-LINES-2730 both read the last 24 hours, and `no_header` warns as a share of the
  gate's requests: at least a tenth, and at least five.)

No personal data: the lines and the health detail carry templates, numbers and words only (tested below).

## 3. Open points (built with the recommendation)

1. Should the counters survive a restart? Built: no, in memory (the brief says no new table). Recommendation: keep it so.
2. Should a malformed head be refused with 429 once its network is over the window? Built: no, it keeps its 431/400 (as the tickets edge);
   only the window is spent.
3. The cap values (60 request lines, 20 failure lines a minute) are constants, not settings. Recommendation: constants.

## 4. Tests

File `smplwise_vms/backend/tests/test_gate_edge_visibility_2730.py` (11 tests): the request line (template only, no address, link, phone
or path), the per-minute cap and the suppressed count, sampling of successes, counters by class and the 429 count, the source of the
address, 5xx counted, 431 and 400 counted and spending the network's window (another network untouched), the failure-line cap with the
held-back count and a new minute, the health line for a proxy without the header and for failures inside the gate.

Real results: see section 5.

## 5. Results

All on the PC, through `run_heavy.sh`, with the repository's Python 3.12 venv.

- New spec file alone: **11 passed** (run after the code was written; the red-first order was not kept on a separate run - the tests were
  written before the code, but no run against the unchanged code was made, because the test world needs the whole gate).
- Neighbours in one run (11 files: this spec, `test_gate_public_harden_2730`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`,
  `test_tenants_answers_a_2690`, `test_tickets_public_logs`, `test_tickets_public_app`, `test_tickets_public_server`,
  `test_singletons_registered`, `test_health_report`, `test_health_warn_2620`): everything passed except one test, which this row broke
  on purpose-by-accident and fixed: `test_gate_modules_import_allow_list` (the gate now imports `tickets.public_log`; added as a per-file
  allowance for `gate_app.py`, the mechanism the test provides). The pytest summary line with a total was not printed in the log (quiet
  mode); that one test re-run alone: **1 passed**.
- `ruff`: NOT_RUN (not installed in the venv). Not run: `tsc`, `eslint`, unit and Playwright - no frontend file changed.

NOT_RUN (needs the test server, lead): nothing needs it beyond the push watch (tsc and the mapped backend tests run by themselves); no
Playwright spec is involved. If the lead wants one more confirmation before the full gate:
`pytest tests/test_gate_edge_visibility_2730.py tests/test_tenants_gate_attacks_2690.py tests/test_gate_public_harden_2730.py`.

Migration: none. Registry lines for the lead: `GATE-EDGE-VISIBILITY` status DONE (branch `pilot/GATE-EDGE-VISIBILITY-2730`), test ids
`AT-GATE-EDGE-VISIBILITY-1` -> `smplwise_vms/backend/tests/test_gate_edge_visibility_2730.py`.

