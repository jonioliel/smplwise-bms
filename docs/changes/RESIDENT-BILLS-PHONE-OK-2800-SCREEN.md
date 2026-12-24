# RESIDENT-BILLS-PHONE-OK-2800, the screen - the bills of the days before a new number, on the two cards (version 2.80)

| | |
|---|---|
| Branch | `pilot/RESIDENT-BILLS-PHONE-OK-UI-2800`, from the server's branch at `2db1da498` with `pilot/RESIDENT-BILLS-UI-2800` (`0b071dc97`) merged into it |
| Contract | `RESIDENT-BILLS-PHONE-OK-2800.md`, `BillsNewNumber`; nothing in it was changed |
| Data | every name and number in the tests and pictures is invented |

## What it shows

One row, the same on the resident's card and on his customer's card (there over his people, with the name of whose number it is):

| state | the row |
|---|---|
| `waiting` | how many bills wait for the word that it is the same resident; under `after_week`, the day on which they open by themselves |
| `withdrawn` | how many are closed: the confirmation was removed, or, when nobody removed it (a restored backup brought the number), until it is confirmed |
| `confirmed` | how many are open, who said it and when |
| `open` | how many opened by themselves, a week after the change |

* The buttons follow `may_confirm` and `may_withdraw` alone. `why_not` is said in words in the row, and there is no button then.
* Nothing is drawn when no number was replaced or no bill is of the days before it, for whoever may not see it (403), and while residents get no
  bills (404). Whoever manages no residents, has not their page or keeps no bills does not ask. A reading that failed says so, with "try again".
* The word is given after a question: which number came instead of which, when and by whom, how many bills it opens and of which days, that the
  card's earlier inquiries open too while the watch week runs, and that it must not be given when the number passed to another person. The question
  opens on "cancel".
* After a write the row shows the answer itself, and the next write carries its revision. After a write that was refused or did not answer the row is
  read again, and what went wrong is said. An answer that was asked before a newer one is not taken.
* When the row answers with another revision than the card's, the card is read again too: both rows of the card say the same.
* In the watch week the resident's card offers the same word in its own row. While the new row is drawn, reads, or could not be read, that row keeps the
  date only: one word on the card, after its question. Who keeps no bills does not ask, and has the word of the week as before.
* Who keeps one kind of bills only has no button, and reads who confirms. About a resident who is not marked as receiving bills the question says that
  nothing is shown to him until he is marked.
* The resident's card is whole in every one of these states, also in the watch week and on a phone: beside the new row a line without a button is lower.

## Files

`frontend/src/customer-card/new-number.ts` (the row), `new-number-words.ts` (what it says), `api/resident-bills.ts` (the three routes),
`tenants/residents-card.ts`, `customer-card/card-view.ts`, `customer-card/unit-strip.ts` (the line of the customer counts the row), the English words. The words of the setting and of the log came with the server.

## Tests

On the head of this branch unless another commit is named; the test server unless "PC" is written.

| what | result |
|---|---|
| `bills-new-number-2800.spec.ts` on the code before the row (`6945d5ace`), desktop and phone | 14 failed; the 4 that passed are those in which nothing is drawn |
| the same in the whole built app, three sizes, before the review (PC) | 27 passed |
| the row before the card stood closer (`618a31f40` and before), tablet and phone (PC) | the card was cut at its foot by up to 33 px; now it is whole in every state, in Hebrew and in English |
| `unit-bills-new-number-2800.spec.ts` on `4134527ca` (PC) | 4 passed |
| the unit specs of the residents' cards, the customer card, the words and the page gate | 89 passed |
| on `6bc885772`, before the review: the screens of the customer card, the customers and the residents (nine specs), desktop and phone, in the built app (PC) | 192 passed, 5 skipped (each is for one size only) |
| after the review, red on `0bb6eee92` (PC): the tests of the watch week, desktop; the words | 5 failed, 1 passed (who keeps no bills); 2 failed, 2 passed |
| after the review, the card in every state (`3990a1182`, PC) | 42 passed, 9 failed: the line of the customer did not count the new row, and an answer from before the card moved was taken |
| the whole spec on `4134527ca`, three sizes, in the built app (PC) | 51 passed |
| the review's own measurements on `4134527ca`, cases 1, 2, 3, 7, 8 and 15 (PC) | the old button is gone in all of them, and both rows of the card say the same |
| on `6bc885772`, before the review: types of the whole app and of every test; eslint of the changed files; design ratchet, words, unused exports, lazy tags, wire types, the server's lint | clean |
| the line of the customer above the card: a shared unit, a taken unit, the card of a person, what the form saves, three sizes, `4134527ca` (PC) | 12 passed |
| `4134527ca` (PC): types of the changed files and of all they import; eslint of the changed files; design ratchet, words, unused exports, lazy tags, the server's lint | clean |
| `4134527ca`: types of the whole project (`tsc -p tsconfig.tests.json`) | NOT_RUN to its end: stopped by its time limit of 7 minutes on a loaded PC, with no error written |

Pictures, invented data: `docs/design/evidence/RESIDENT-BILLS-PHONE-OK-UI-2800/` - both cards today beside after (waiting, confirmed) on three sizes, the
question, who may not give the word, English on a dark screen; and the card in the watch week (`after-week-*`): waiting, one kind of bills, the longest
English, a reading that failed.

## Open

* Two readings of one address at the same moment share one answer (`api/client.ts`, for every screen; not after a write of this screen). When another screen
  wrote in between, the second reader gets the older state. This row asks again when its answer is older than the card; the other screens: 2.81.
* `RESIDENT-BILLS-PHONE-OK-REST-2810`: what the review found that is small - two presses in one moment open two questions; "no connection" stays under a row
  that says "confirmed" after the lost answer was read; the place of the keyboard after "try again"; the word of the week for who keeps no bills, after a
  confirmation was removed, is refused by the server and not hidden.
* When no bill is of the days before the change, nothing is drawn: the office does not learn from this row that a number was replaced (the watch row
  of the card says it for a week).

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "RESIDENT-BILLS-PHONE-OK-UI-2800", "title": "The bills of the days before a new number, on the resident's card and on his customer's card (screen)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-PHONE-OK-2800", "RESIDENT-BILLS-UI-2800"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Both cards say whether the bills of the days before a new number wait, are open or are closed, and who confirmed it", "The word is given and taken back only by the buttons that the server allows, after a question that says what it opens; why there is no button is said in words", "Whoever may not see it, and an installation whose residents get no bills, see the cards as they were"],
 "requirement_ids": ["R-RESIDENT-BILLS-PHONE-OK-UI-2800-1"], "test_ids": ["AT-RESIDENT-BILLS-PHONE-OK-UI-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/customer-card/new-number.ts", "frontend/src/customer-card/new-number-words.ts", "frontend/src/tenants/residents-card.ts", "frontend/src/customer-card/card-view.ts", "docs/changes/RESIDENT-BILLS-PHONE-OK-2800-SCREEN.md"],
 "evidence": ["docs/design/evidence/RESIDENT-BILLS-PHONE-OK-UI-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESIDENT-BILLS-PHONE-OK-UI-2800-1", "requirement_ids": ["R-RESIDENT-BILLS-PHONE-OK-UI-2800-1"], "task_ids": ["RESIDENT-BILLS-PHONE-OK-UI-2800"],
 "title": "The row on both cards on three sizes: every state, the question, taking it back, a refusal, a card that changed, who does not see it, English", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the built app is served (SW_BASE_URL)"],
 "procedure": ["npx playwright test tests/bills-new-number-2800.spec.ts --project=desktop --project=tablet --project=mobile", "npx playwright test -c playwright.unit.config.ts tests/unit-bills-new-number-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": ["docs/design/evidence/RESIDENT-BILLS-PHONE-OK-UI-2800/"], "executed_at": null}
```
