# CUSTOMER-CARD-ONE-REQUEST-2810 - the customer's card asks about the new numbers of all his people at once

## State and next step

| | |
|---|---|
| Branch | `pilot/CUSTOMER-CARD-ONE-REQUEST-2810`, on `pilot/CUSTOMER-CARD-RESIDENT-VIEW-2810` (the server), with `pilot/TRAIN-2800` of 24.12 07:20; target version 2.81 |
| Status | ready for a reviewer. No design is changed, so it needs no approval of one |
| Data | no migration, nothing is written |
| Next | review, then the train of 2.81. The screen of "what the resident sees" is another branch and does not come with it |

## What changed

The card drew the row about a new number (RESIDENT-BILLS-PHONE-OK-2800) once for each contact who receives bills, and each row asked the server by
itself. The card reads `GET /customers/{id}/resident-view` once and hands each row its answer.

| Contacts who receive bills | Requests | Database statements | Time |
|---|---|---|---|
| 1 | 1, then 1 | 62, then 71 | 80 ms, then 56 ms |
| 20 | 20, then 1 | 715, then 79 | 1,238 ms, then 119 ms |
| 200 | 200, then 1 | 7,150, then 169 | 10,866 ms, then 356 ms |

How it was measured is in `CUSTOMER-CARD-RESIDENT-VIEW-2810.md`. The time is of the server, one request after the other.

## What a person sees

The same rows, words, buttons and order. Two things behave differently:

1. When the reading fails, the card says so once, with a button to try again, and not once on each contact's row.
2. After a number was confirmed or the word was withdrawn, also when the word was refused because the card changed in the meantime, the rows of
   all his people are read again, in that one request.

It is asked where a row was asked before, and nowhere else: when somebody of the customer receives bills, and by whoever manages residents, has
their page and keeps bills (`asksNewNumbers`, one condition for the row and for the card). Everybody else asks nothing, as before; 403 and 404 are not
an error. The card is drawn first and does not wait for the answer.

## Where to look

| What | Where |
|---|---|
| When it is asked, and what a failure is | `frontend/src/customer-card/card-page.ts`, `readView` |
| Which rows are drawn | `frontend/src/customer-card/card-view.ts`, `newNumbers` |
| A row that is given its answer asks nothing | `frontend/src/customer-card/new-number.ts`, `value`. On the card of a resident it is not given, and asks as before |
| Whoever may ask | `frontend/src/customer-card/new-number.ts`, `asksNewNumbers`; the server decides again by itself |
| The server | `docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md` |

`GET /customers/{id}/resident-view/{card_id}` (one person's bills as his app lists them) has no caller here; the screen of the next step calls it.

**Whoever merges this branch into `pilot/CUSTOMER-CARD-RESIDENT-VIEW-UI-2810` keeps that branch's own `resident-view.ts` and its own `readView` in
`card-page.ts`.** That screen shows a line on every person, so it asks for everybody who sees the bills (`asksResidentView`), and it uses
`residentViewOne` and `personOf`; here they would be exports that nobody uses. Git takes this branch's version without a conflict.

## The merge with 2.80 and the other rows

`pilot/CUSTOMERS-MERGE-2810` has it over `962b3f9180` with the three other customers' rows. By hand there: `resident_bills.py` (the hours of a turnover go
through `_judged`, `span` and `count`; `bills` takes `now` and then `kinds`), `tenants/new_number.py` (the digits only for whoever sees telephones in the
building), `card-page.ts`, and `customer_resident_view.py` (only whoever reads every bill of the customer: CUSTOMER-ROLE-BUILDING-2810).

## Tests

| What | Head | Result |
|---|---|---|
| `bills-new-number-2800.spec.ts` (one request for all; a refused word reads the card again) and six specs of the card that were there before, three sizes | `2ba6dd504` | 228 passed, 63 skipped by the specs themselves |
| `unit-bills-new-number-2800.spec.ts` | `2ba6dd504` | 4 passed |
| Type check, build, eslint of the changed files | `2ba6dd504` | passed |
| Red first: `bills-new-number-2800.spec.ts`, "does not ask" and "nothing is asked", on the build of `2ba6dd504` | tests of `1e3723a29` | NOT_RUN: in the line of the PC on 24.12 |
| `bills-new-number-2800.spec.ts` and three specs of the card; type check, build, eslint, unused exports, size of the bundle, the lints that read the sources | this head | NOT_RUN: in the line of the PC on 24.12 |
| The server | see `CUSTOMER-CARD-RESIDENT-VIEW-2810.md` | on Linux 1,466 passed, 3 skipped, 1 failed that is of the train of 24.12 07:20 and was put right there |
| The full gate | - | NOT_RUN |

After `2ba6dd504` the card asks less: only where a row could stand.

## Registry lines

`management/tasks.json`:

```json
{"id": "CUSTOMER-CARD-ONE-REQUEST-2810", "title": "The customer's card asks about the new numbers of all his people in one request", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-RESIDENT-VIEW-2810", "RESIDENT-BILLS-PHONE-OK-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["One request for the whole card, whatever the number of its contacts", "The same rows and words as before", "Whoever may not see it has the card as it was"],
 "requirement_ids": ["R-CUSTOMER-CARD-ONE-REQUEST-2810-1"], "test_ids": ["AT-CUSTOMER-CARD-ONE-REQUEST-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/customer-card/resident-view.ts", "docs/changes/CUSTOMER-CARD-ONE-REQUEST-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-CARD-ONE-REQUEST-2810-1", "requirement_ids": ["R-CUSTOMER-CARD-ONE-REQUEST-2810-1"], "task_ids": ["CUSTOMER-CARD-ONE-REQUEST-2810"],
 "title": "The customer's card: one request for the new numbers of all his people, and once more after a word", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test tests/bills-new-number-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
