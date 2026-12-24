# RESIDENT-BANK-AS-PRINTED-2810 - a resident sees beside a bill the payment details that were printed on it (version 2.81)

| | |
|---|---|
| Branch | `pilot/RESIDENT-BANK-AS-PRINTED-2810`, from `pilot/TRAIN-2800` (`36b7b0ebc`) |
| Decision | the owner, 24.12: what was printed on an issued bill, not what the settings say today |
| Database | no migration: since `BILL-PAPER-HOW-TO-PAY-2800` a bill carries the details in its sealed document (`snapshot.how_to_pay`) |
| Data | every name and number in the tests and pictures is invented |

## The rule

* Beside a bill that is to pay, electricity or water, the residents' app shows how to pay as it was printed on that bill, also after the management
  wrote another bank account, turned the printing off or erased the details. The page and the file of the bill say the same.
* The printed details are taken whole: a field that was empty on the paper stays empty, and is not filled from today's.
* A bill without printed details shows today's, as before: one that was issued before 2.80, while the printing was off, or before anybody wrote how
  to pay. Nothing is guessed for it.
* A correction has the details of the day it was issued. A bill that was paid, and a correction of a paid bill, show none, as before.

## What the office reads

The question before the details are changed, and the line above the form, say it: the new details appear on bills issued from now on, and in the app
also on a bill that is not paid yet and has no printed details; a bill that was already issued keeps showing what was printed on it, in the app too,
so whoever has not paid yet should be told.

## Where it is

`services/how_to_pay.py` (`on_bill`), `services/resident_bills.py` (`detail`); the words in `frontend/src/electricity/pay-change-words.ts` and
`elec-settings.ts`, with their English. The answer of the gate has the same shape as before.

## Tests

State: **partial**, 24.12.2026, on the PC.

| what | result |
|---|---|
| backend `test_resident_bank_as_printed_2810.py`, on `eeda27bf7` | 12 passed |
| unit `unit-pay-words-2800`, `unit-how-to-pay-2800`, `unit-resident-bills-2800`, on `fb803d026` | 50 passed |
| the settings screen, three sizes, on `b22ee78b4` | 21 passed |
| the residents' page, the tests about how to pay, on `fb803d026` | 24 passed; the pictures of today, 8 passed |
| the generated wire types | rewritten by `gen_wire_types.py` (two comments), committed |
| types of the changed files, eslint, words, lazy tags, design ratchet, unused exports, backend lint, on `fb803d026` with the generated files | passed |
| pictures, today and after: the question before a change, the resident's bill | taken and looked at |
| `test_bill_whole_story_2800`, `test_resident_bills_office_2790`, `test_bill_paper_how_to_pay_2800`, the whole types run, the screen specs of the paper | NOT_RUN, they run on the test server after the gate of 2.80 |
| the full gate | NOT_RUN |

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "RESIDENT-BANK-AS-PRINTED-2810", "title": "A resident sees beside a bill the payment details that were printed on it", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-PAPER-HOW-TO-PAY-2800", "RESIDENT-BILLS-UI-2800"], "chapters": [], "screens": [], "owner_role": "backend",
 "requires_hardware": false,
 "acceptance": ["Beside a bill that is to pay the residents' app shows the payment details that were printed on it, also after they were changed", "A bill without printed details shows today's"],
 "requirement_ids": ["R-RESIDENT-BANK-AS-PRINTED-2810-1"], "test_ids": ["AT-RESIDENT-BANK-AS-PRINTED-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/how_to_pay.py", "smplwise_vms/backend/smplwise/services/resident_bills.py", "frontend/src/electricity/pay-change-words.ts", "docs/changes/RESIDENT-BANK-AS-PRINTED-2810.md"],
 "evidence": ["docs/design/evidence/RESIDENT-BANK-AS-PRINTED-2810/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESIDENT-BANK-AS-PRINTED-2810-1", "requirement_ids": ["R-RESIDENT-BANK-AS-PRINTED-2810-1"], "task_ids": ["RESIDENT-BANK-AS-PRINTED-2810"],
 "title": "Two bills around a change of the bank account, electricity and water: each shows its own details; a bill without printed ones shows today's", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest tests/test_resident_bank_as_printed_2810.py", "npx playwright test -c playwright.unit.config.ts tests/unit-pay-words-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
