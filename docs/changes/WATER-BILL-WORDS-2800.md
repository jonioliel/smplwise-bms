# WATER-BILL-WORDS-2800: the page of a water bill says what the bill is now

Row `WATER-BILL-WORDS-2800`, version 2.80. Branch `pilot/WATER-BILL-WORDS-2800`, cut from `pilot/TRAIN-2800` (`38fd56f7c`), where the file of a water bill is.

## The rule

| state | title of the bill on the screen | beside the number |
|---|---|---|
| draft | the title the server wrote; without one, "draft bill" | "draft" |
| issued, sent, paid | the title that was sealed with the bill; without one, "water bill and payment request" | the number alone |
| cancelled | the same | the number and "cancelled" |

* On an English screen the title and the note "not a tax invoice" are in English. A title this version does not know stays as it was sealed.
* The state itself stays in the chip above the bill, as it was. The file of the bill is not touched.

## What was wrong, and what was not

* A draft named the list of drafts instead of its state, a cancelled bill said so only outside the paper, and an English screen had the Hebrew title.
* "Draft bill" on a bill that was issued was seen only on invented data that had no title: the server has sealed one in every bill since the first version
  of water bills. The words for a bill without one no longer say "draft" unless it is one, and the invented data now has what the server sends.
* "The PDF comes later" is gone from the page since `BILL-PAPER-WATER-2800`; nothing was left to correct there. The comment that still said so in
  `services/water_billing.py` was corrected.
* The customer's card and the residents' app get only bills that were issued, sent or paid, and say "to pay", "late" or "paid". They were read and their
  tests were run; nothing was changed in them.

Code: `water/billing-format.ts` (`billHead`), `water/i18n.ts` (`wtSealed`), `screens/water/page-bills.ts`, the English words.

## Tests

State at 24.12.2026 07:25: **partial**. Everything here ran on the PC, on `73345f9e8a`.

| what | result |
|---|---|
| `water-bill-words-2800.spec.ts`, five states, Hebrew and English, three sizes | 6 passed |
| neighbours `water-bill-pdf-2800`, `evidence-wkwater-2331`, three sizes | 39 passed, 3 skipped (one test per size that runs only when asked, `WKW_SIZES=1`) |
| `unit-water-billing.spec.ts` | 7 passed |
| backend `test_customer_parts_2780.py` | 16 passed |
| backend `test_resident_bills_2790.py -k "draft or cancel or water or paper"` | 10 passed |
| the screen spec on the code before the fix (red, and the pictures of "before") | NOT_RUN, in the queue of the PC |
| eslint, words, design ratchet, types of the changed files | NOT_RUN, in the queue of the PC |
| `tsc -p tsconfig.tests.json` of the whole project, the full gate | NOT_RUN |

Pictures, invented data: `docs/design/evidence/WATER-BILL-WORDS-2800/`, `after-*`: issued, draft and cancelled on three sizes, in Hebrew and in English. The pictures of "before" come with the red run.

## Open

* The sentence that explains how an account is calculated (`formula.sentence_he`) is sealed in Hebrew and is shown so on an English screen too.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "WATER-BILL-WORDS-2800", "title": "The page of a water bill says what the bill is now, in both languages", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-PAPER-WATER-2800"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A bill that was issued, sent or paid is never called a draft; a draft and a cancelled bill say so beside the number", "On an English screen the title of the bill and its note are in English"],
 "requirement_ids": ["R-WATER-BILL-WORDS-2800-1"], "test_ids": ["AT-WATER-BILL-WORDS-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/water/billing-format.ts", "frontend/src/screens/water/page-bills.ts", "docs/changes/WATER-BILL-WORDS-2800.md"],
 "evidence": ["docs/design/evidence/WATER-BILL-WORDS-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-WATER-BILL-WORDS-2800-1", "requirement_ids": ["R-WATER-BILL-WORDS-2800-1"], "task_ids": ["WATER-BILL-WORDS-2800"],
 "title": "The page of a water bill in each of its five states, in Hebrew and in English, on three sizes", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the built app is served (SW_BASE_URL)"],
 "procedure": ["npx playwright test tests/water-bill-words-2800.spec.ts --project=desktop --project=tablet --project=mobile", "npx playwright test -c playwright.unit.config.ts tests/unit-water-billing.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": ["docs/design/evidence/WATER-BILL-WORDS-2800/"], "executed_at": null}
```
