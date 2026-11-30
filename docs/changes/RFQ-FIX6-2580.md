# RFQ-FIX6-2580 - the RFQ server list after the sixth deep review (R6RA-01, 03, 04, 05, 09, 10, 11, 15)

Branch `pilot/RFQ-FIX6-2580`, cut from `origin/pilot/RFQ-SERVER-LIST-2580` (`102f600a2`) with `origin/release/2570-train` (`aaadfbb3d`)
merged in (`c6641811c`; never re-parented). Findings: `docs/review/DEEP-REVIEW-2574-R258A.md` (branch `origin/review/DEEP6-2574-R258A`).
This branch REPLACES `pilot/RFQ-SERVER-LIST-2580` for the 2.58 train (it contains it).

## What changed

| Finding | Fix |
|---|---|
| R6RA-04 (merge with the train) | The conflict with FIX-TK3-2571 is ported, not picked: the screen reads its pages through `PageCount` (`this.pages.refreshPages()` / `settled()` / `more()`), keeps the server counts, and a filter change resets the count to one page (`this.pages.settled(1)`). `unit-tickets-late-answer-2570.spec.ts` pins the train's `readPages(fetchPage, quiet ? this.pages.refreshPages() : 1` and that `pagesLoaded` / the loaded-only note are gone. |
| R6RA-01 (high: ratchet 51 > 50) | `smplwise/wire/tickets_rfq.py`: `TicketsRfqCounts` (`filters`, `tiles`, `questions`; `ExactModel`, every number `int`). `GET /tickets/rfqs/counts` declares `**wire(W.TicketsRfqCounts)`; the family `TicketsRfq` is registered in `scripts/gen_wire_types.py`; `frontend/src/api/generated/wire-tickets-rfq.ts` is generated and `api/tickets-rfq.ts` takes `RfqCounts` from it (the FE2-14 guard sees the family imported). The ratchet baseline is NOT raised. |
| R6RA-03 (search box lost / stale filter) | Once the list was shown, a chip / department / search read no longer swaps the screen to the loading skeleton: the header, chips and search box stay (the box keeps its focus), the list is `aria-busy` (`data-rfq-filtering`). A read that lands after the route moved without a newer read (the first read: `willUpdate` reads again only on a ready screen) is read again for the filter on screen (`filterKey`). |
| R6RA-09 ("more" during a filter change) | While another filter is being read the "load more" button is not shown and `load(true, true)` refuses; a "more" answer whose filter is no longer on screen is dropped. FIX-TK3-2571's pinned `?disabled=${this.moreBusy}` is kept. |
| R6RA-10 (URL values reach the server) | `parseRfqRoute` keeps `dept` only when it matches the server's id pattern (`routers/tickets.py` `ID`) and cuts `q` to 80 (`RFQ_SEARCH_MAX`, also the search box's `maxlength`; the server refuses above 120). A bad link is "all departments" / a shorter search, never a refused read. |
| R6RA-15 (empty department) | "No requests at all" only without a department and a search; a department without requests reads "no match" + "clear filters". |
| R6RA-05 (tests) | The mock list pages like the server (`limit`, default 50, max 200; `cursor` = offset) and searches like it (`RFQ-07` / `rfq7` / `#7` / `7` is the number; title and department name case folded); the page mock passes `limit` / `cursor` (and a `pageSize` option). The "one page holds one row" unit test now walks one-row pages and can fail. New `unit-rfq-list-screen-fix6-2580.spec.ts` (`@unit-page-spec`) drives the real build: the focus while refining an empty search (and no skeleton), a filter change during the first read, "more" during a filter read, an empty department, a bad department in a link. Backend `tests/test_rfq_fix6_2580.py`: the route's model, the real answer against the strict model, paging an effective-state filter (`due_passed`) with `limit=1` through the cursor. |
| R6RA-11 (search semantics) | Documented, not changed (below). |

### Search semantics on the server (R6RA-11, for the owner's notes)

The list's search moved from the client to the server in RFQ-SERVER-LIST-2580. What it matches now:
- the title contains the text: SQLite `LIKE` folds case for ASCII letters only, so a Russian / accented title is case-sensitive (Hebrew and
  Arabic have no case);
- the number: `7`, `07`, `RFQ-07`, `rfq7`, `#7` - and a number query ALSO lists titles that contain those digits;
- the department's name contains the text;
- a partial reference (`rfq-0`) matches nothing (it is not a number and no title contains it).
The demo / test mock follows the same rules (case folded everywhere; it does not reproduce the ASCII-only limit).

Not in this row: R6RA-12 (`contracts/API_INVENTORY.md` was edited by hand in RFQ-SERVER-LIST-2580 - regenerate it at the train merge).

## Tests (runner, slot B; job `~/work/p2580_rfqfix6_job.sh`)

Run on the runner through slot B (29.11, during the 2.57 release gate). "before" = the merge `c6641811c` (no fix) with this row's new
test files; "before (screen)" = the branch head with `tickets-rfqs.ts` + `rfq-model.ts` of `c6641811c`.

| Check | Before | After |
|---|---|---|
| `tests/test_rfq_fix6_2580.py` | ERROR (collection: no `smplwise.wire.tickets_rfq`) | 3 passed (with `test_tickets_rfq_server_list_2580.py`: 8 passed) |
| `tests/test_tickets_rfq.py` | - | 43 passed |
| `scripts/wire_ratchet.py` | UP: `tickets_rfq 50->52` | UP: `tickets_rfq 50->51` - see "Open" below (the +1 is the train's FIX-TK5-2573 route, not this row's) |
| `tests/test_wire_ratchet_2480.py` (+ wire routers b/c/d/e, consumption) | 3 failed, 4 passed | 3 failed (the same ratchet assertions, `tickets_rfq 50->51`), 418 passed |
| `scripts/gen_wire_types.py --check` / regenerate | - | exit 0 / 0 diff lines (the hand-written `wire-tickets-rfq.ts` equals the generator's) |
| `unit-rfq-server-list-2580.spec.ts` | 3 failed (one-row page held 5 rows; "RFQ-07" found nothing; `dept=a b` kept), 4 passed | 7 passed |
| `unit-rfq-list-screen-fix6-2580.spec.ts` (page, desktop) | 4 failed (focus lost - the next key typed nowhere; 4 open rows under the cancelled chip; 2 old rows after "more"; "no requests at all" for an empty department) | 4 passed |
| Node unit specs (server-list, late-answer, fix-fe2 FE2-14, tickets-rfq, rfq-questions, tickets-tk3, sw-segmented, a11y-polished-lint, dialog-toplayer) | - | 94 passed |
| Page specs (desktop): the new one + `layout-tickets-rfq2`, `evidence-tickets-rfq2`, `evidence-audit30c-tickets`, `layout-tickets-rfq-bar`, `layout-tickets-rfq-questions` | - | 34 passed, 10 skipped (desktop-only skips of the specs themselves) |
| `tsc -p tsconfig.json` (app) | - | exit 0 |
| `npm run typecheck` | - (the row's spec had an unused import, TS6133; removed) | exit 0, 0 errors |
| eslint (changed files) / `unused-exports --enforce` / ruff (`smplwise` + the new test) | - | 0 errors / OK / clean |

NOT_RUN: tablet / phone projects of the page specs (behaviour, not looks: no look changed, no pixel baseline touched); the full backend
suite; the lab.

## Open

- The train (`aaadfbb3d`) already has 51 unmodelled `tickets_rfq` routes against the baseline 50: FIX-TK5-2573 added
  `POST /tickets/rfqs/{rfq_id}/vendors/{vendor_id}/link/new` (it answers the whole RFQ detail + `new_link`). So `test_wire_ratchet_2480`
  fails on the train itself, with or without this row. Modelling that answer means modelling the RFQ detail (a row of its own). Options:
  (a, recommended) the lead raises `tickets_rfq` to 51 with `--ratchet --allow-raise` and this reason in the train note; (b) a row that
  models the RFQ detail answer.
