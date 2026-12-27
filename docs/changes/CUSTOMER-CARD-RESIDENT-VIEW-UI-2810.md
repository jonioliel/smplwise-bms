# CUSTOMER-CARD-RESIDENT-VIEW-UI-2810 - the screen of what the residents' app shows a customer's people

## State and next step

| | |
|---|---|
| Branch | `pilot/CUSTOMER-CARD-RESIDENT-VIEW-UI-2810`, on `pilot/CUSTOMER-CARD-ONE-REQUEST-2810`; target version 2.81 |
| Status | built and tested; the design was approved on 2026-12-24, and it boards with `CUSTOMER-RESIDENT-VIEW-2830.md` |
| Server | `docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md`; nothing is worked out in the screen |

## Two steps, two branches

1. `pilot/CUSTOMER-CARD-ONE-REQUEST-2810`: the card reads `GET /customers/{id}/resident-view` once, in place of one request for each contact who
   receives bills. The same rows, words and keys, so it needs no approval of a design.
2. This branch: the line on each person's row, and the panel that it opens.

## What is on the screen

- **The row of a person** says the one thing that decides: how many bills he sees, how many wait for confirmation, that he is not connected yet,
  that he is not marked, that his first day is ahead, or that he left. His name still leads to his own card; the line opens the panel.
- **The panel**: from when he sees bills, every reason that stands in the way with the way to put it right, the bills as his app lists them, and
  his consumption. A new number is confirmed there; the whole card is read again after it, also when the word was refused.
- **Whoever may not see it**: the card is as it was before (403 and 404 are not an error). Another failure says so and can be tried again; the
  card itself never waits for this answer.
- The list of a panel or a card is paged and never scrolls. The list of kinds of consumption follows the look that was set for lists.

## Why two figures of one month may differ

The tile of the card is the quantity of the last issued bill. The chart of the card is the readings of the one meter that is chosen there. The
panel is what the resident's app says: the bill in his name when there is one for the month, else the readings of all the meters of the account,
in his own days. With one meter, bills by calendar month and no correction the three agree.

## Tests

| What | Head | Result |
|---|---|---|
| `customer-resident-view-2810.spec.ts` and `bills-new-number-2800.spec.ts`, three sizes: words, one request, the panel, the keyboard, the names a screen reader hears, 0 and 200 people, long names and amounts, Hebrew and English | `d770c0293` | 93 passed |
| `unit-resident-view-2810.spec.ts`, `unit-bills-new-number-2800.spec.ts` | `d770c0293` | 9 passed |
| Type check of the source and the tests, build | `d770c0293` | passed |
| On `CUSTOMER-CARD-ONE-REQUEST-2810`: `bills-new-number-2800.spec.ts` and six specs of the card that were there before, three sizes | `2ba6dd504` | 228 passed, 63 skipped by the specs themselves |
| The same six specs of the card on this branch | - | NOT_RUN |

In the run before that one of the 93 failed once and has passed since: "the card is whole in every state of the row, in the watch week and after
it, en" of RESIDENT-BILLS-PHONE-OK-2800, on the tablet, on a loaded computer. It measures right after the words change.
A real screen reader and a real phone: NOT_RUN. What a reader is given was checked in the accessibility tree of the browser.
