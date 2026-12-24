# WATER-BILL-WORDS-2800: the page of a water bill says what the bill is now

Row `WATER-BILL-WORDS-2800`, version 2.80. Branch `pilot/WATER-BILL-WORDS-2800`, cut from `pilot/TRAIN-2800` (`38fd56f7c`), where the file of a water bill is.

## The rule

| state | title of the bill on the screen | beside the number |
|---|---|---|
| draft | the title the server wrote; without one, "draft bill" | "draft" |
| issued, sent, paid | the title that was sealed with the bill; without one, "water bill and payment request" | the number alone |
| cancelled | the same | the number and "cancelled" |

* On an English screen the title and the note "not a tax invoice" are in English. A title this version does not know stays as it was sealed.
* In the lists of bills a draft is called "draft bill", as on its own page. The last bill of an account that is a draft shows only its state.
* The state itself stays in the chip above the bill, as it was. The file of the bill is not touched.

## What was wrong, and what was not

* A draft named the list of drafts instead of its state, on its own page and in the lists of bills and of accounts (the lists were found by the review of the words), a cancelled bill said so only outside the paper, and an English screen had the Hebrew title.
* "Draft bill" on a bill that was issued was seen only on invented data that had no title: the server has sealed one in every bill since the first version
  of water bills. The words for a bill without one no longer say "draft" unless it is one, and the invented data now has what the server sends.
* "The PDF comes later" is gone from the page since `BILL-PAPER-WATER-2800`; nothing was left to correct there. The comment that still said so in
  `services/water_billing.py` was corrected.
* The customer's card and the residents' app get only bills that were issued, sent or paid, and say "to pay", "late" or "paid". They were read and their
  tests were run; nothing was changed in them.

Code: `water/billing-format.ts` (`billHead`), `water/i18n.ts` (`wtSealed`), `screens/water/page-bills.ts`, `screens/water/page-accounts.ts`, the English words.
The unit test reads the title and the note from `services/water_billing.py`, so another wording there fails a test instead of leaving an English screen in Hebrew.

## Tests

State at 24.12.2026 09:50, on the PC. The code is `23880a8dc2`; the rows marked (1) ran on `73345f9e8a`, before the lists were corrected.

| what | result |
|---|---|
| `water-bill-words-2800.spec.ts`: five states and the lists, Hebrew and English, three sizes | 12 passed |
| `unit-water-billing.spec.ts` | 8 passed |
| types of the changed files and all they import | clean |
| words, design ratchet, unused exports, lazy tags, backend lint | clean |
| neighbours `water-bill-pdf-2800`, `evidence-wkwater-2331`, three sizes (1) | 39 passed, 3 skipped (one test per size that runs only when asked, `WKW_SIZES=1`) |
| backend `test_customer_parts_2780.py` (1) | 16 passed |
| backend `test_resident_bills_2790.py -k "draft or cancel or water or paper"` (1) | 10 passed |
| eslint of the changed files | NOT finished: stopped by its limit of 200 seconds on a loaded PC, no error printed; again in the queue |
| the spec on the code before the fix (red, and the pictures of "before") | NOT_RUN, in the queue of the PC |
| `tsc -p tsconfig.tests.json` of the whole project, the full gate | NOT_RUN |

Pictures, invented data: `docs/design/evidence/WATER-BILL-WORDS-2800/`, `after-*`: issued, draft and cancelled on three sizes, in Hebrew and in English; `after-lists-*`: the bills, and the accounts where their list has the last bill. The pictures of "before" come with the red run.

## Open

* The sentence that explains how an account is calculated (`formula.sentence_he`) is sealed in Hebrew and is shown so on an English screen too.
* On a tablet the list of water accounts is wider than its card: the state, and in English the last bill too, are outside it. It is a matter of the width of
  the list, not of its words.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "WATER-BILL-WORDS-2800", "title": "The page of a water bill says what the bill is now, in both languages", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-PAPER-WATER-2800"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A bill that was issued, sent or paid is never called a draft; a draft and a cancelled bill say so beside the number", "On an English screen the title of the bill and its note are in English"],
 "requirement_ids": ["R-WATER-BILL-WORDS-2800-1"], "test_ids": ["AT-WATER-BILL-WORDS-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/water/billing-format.ts", "frontend/src/screens/water/page-bills.ts", "frontend/src/screens/water/page-accounts.ts", "docs/changes/WATER-BILL-WORDS-2800.md"],
 "evidence": ["docs/design/evidence/WATER-BILL-WORDS-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-WATER-BILL-WORDS-2800-1", "requirement_ids": ["R-WATER-BILL-WORDS-2800-1"], "task_ids": ["WATER-BILL-WORDS-2800"],
 "title": "The page of a water bill in each of its five states and a draft in the lists, in Hebrew and in English, on three sizes", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the built app is served (SW_BASE_URL)"],
 "procedure": ["npx playwright test tests/water-bill-words-2800.spec.ts --project=desktop --project=tablet --project=mobile", "npx playwright test -c playwright.unit.config.ts tests/unit-water-billing.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": ["docs/design/evidence/WATER-BILL-WORDS-2800/"], "executed_at": null}
```
