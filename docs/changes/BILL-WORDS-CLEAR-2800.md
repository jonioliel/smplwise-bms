# BILL-WORDS-CLEAR-2800 - what is said about the bills is true, and the payment details have one name (version 2.80)

| | |
|---|---|
| Branch | `pilot/BILL-WORDS-CLEAR-2800`, cut from `pilot/TRAIN-2800` at `f311fef912` |
| Decision | the lead, 24.12, after an independent reading of every text that 2.80 adds: nine texts that mislead, and the names of the payment details |
| Database | no migration |
| API | no change: words only. One screen (the confirmation of the payment details) also chooses its sentence by what is really shown |
| Data | every name and number in the tests is invented |

## Nine texts

| # | Where | What was wrong | Now (English) |
|---|---|---|---|
| 1 | the bills of a resident, `resident/bills.ts` `since` | the date was called the day the resident moved in; it can be the day the card was made, or the day after a new number | Bills are shown from {from}. |
| 2 | the same, `until` | the date was called the day the resident moved out; it can be the last day of the mark "receives bills" | Bills are shown from {from} to {to}. |
| 3 | the setting `bills.new_number` | it said the bills open by themselves after a week, which the default never does | Bills from before the number change stay closed to the new number. Choose whether only the management opens them, by confirming, or they also open by themselves after a week |
| 4 | a turnover that a bill or a draft stops (`turnover_hour.py`, `customer_turnover.py`) | the Hebrew sent to the tab of the accounts; the bills and the drafts are on the tab of the bills | no change in English |
| 5 | the confirmation of new payment details | "customers will pay by the new details" is not so for whoever holds a bill that was printed before | The new details appear on bills issued from now on, and in the app on every bill that is not paid yet. A bill that was already issued stays as it was printed, so tell whoever has not paid yet. |
| 6 | the same, after "cancel" | it sounded as if only the payment details were not saved; nothing on the page was | Nothing on this page was saved. The payment details stay as they were. |
| 7 | the same, and the setting beside it | it named a "main administrator"; the notice goes to every system administrator | All system administrators will be notified of the change. |
| 8 | days without a bill, `bill-gaps.ts` | "their bill was cancelled" is also shown when the cancelled bill had only some of these days | The days {from} - {to} have no bill. A bill that covered all or some of them was cancelled. |
| 9 | the bills no resident is shown, `resident-bills-desk.ts` | "giving the meter its unit" is no help when the meter has a unit already, the wrong one | If the meter has no unit, or the wrong one, correct it and the bill opens. |

The conditions of 8 and 9 did not change. The Arabic and the Russian of 1 and 2 changed with the English.

### The confirmation of new payment details

`electricity/pay-change-words.ts` `afterPayChange` says each sentence only when it is so:

* where the new details appear: on the bills to come when the printing is on **after** this save, in the app when residents get their bills there;
* that an issued bill stays as it was printed: when the printing was on **before** this save, as until now;
* who is told: when the saved setting tells.

The sentence about an issued bill does not speak of "the old details": the first time there are none.

## One name for each payment detail

The same six names in the settings, in the window that confirms a change, on the electricity and the water bill (screen and PDF) and on the page of
the resident. The simpler one for a resident was chosen. A bill that was issued before is drawn with the new names too: only the values are sealed.

| | Hebrew | English | Names it replaces |
|---|---|---|---|
| `payee` | למי משלמים | Pay to | שם המוטב, לזכות / Payee, Payable to |
| `account` | חשבון בנק | Bank account | מספר חשבון בנק, חשבון / Bank account number, Account |
| `link` | קישור לתשלום | Payment link | אתר התשלום / Payment site |
| `phone` | טלפון לבירורים | Phone for questions | לבירורים / Questions |

`bill_pdf_html.py` decides by the name which value is read from left to right, so it changed with them. The test reads all three of these values
(branch, account, telephone) on both bills. The notice of a change (`sysnote_text.py`) uses the same names.

## Not in this change

"Bill" and "account" share a word in Hebrew on some screens: a question for the owner, for 2.81.

## Tests

* `frontend/tests/unit-pay-words-2800.spec.ts` (new): the sentences by what is shown, and one name everywhere, in both languages.
* `smplwise_vms/backend/tests/test_bill_words_clear_2800.py` (new): the turnover sends to the tab of the bills, by the name of that tab.
* `test_bill_paper_how_to_pay_2800.py`: the six names on both bills, and the three numbers from left to right.
* Updated with the words: `unit-resident-bills-2800`, `unit-unit-types-2780` (three exceptions are not needed any more), `pay-details-confirm-2800`,
  `bill-paper-how-to-pay-2800`, `bill-gaps-2800`, `test_pay_details_confirm_2800.py`.

What ran, and on which commit: at the end of this file.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "BILL-WORDS-CLEAR-2800", "title": "What is said about the bills is true, and the payment details have one name", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["PAY-DETAILS-CONFIRM-2800", "BILL-PAPER-HOW-TO-PAY-2800", "RESIDENT-BILLS-UI-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["The nine texts of docs/changes/BILL-WORDS-CLEAR-2800.md say what the system does, in Hebrew and English, and on the page of the resident in Arabic and Russian too", "Each payment detail has one name in the settings, in the confirmation, on both bills and on the page of the resident", "The branch, the bank account and the telephone on the PDF are read from left to right"],
 "requirement_ids": ["R-BILL-WORDS-CLEAR-2800-1", "R-BILL-WORDS-CLEAR-2800-2"], "test_ids": ["AT-BILL-WORDS-CLEAR-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/electricity/pay-change-words.ts", "frontend/src/electricity/elec-bill-paper.ts", "frontend/src/resident/bills.ts", "smplwise_vms/backend/smplwise/services/bill_pdf_model.py", "smplwise_vms/backend/smplwise/services/bill_pdf_html.py", "docs/changes/BILL-WORDS-CLEAR-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-WORDS-CLEAR-2800-1", "requirement_ids": ["R-BILL-WORDS-CLEAR-2800-1", "R-BILL-WORDS-CLEAR-2800-2"], "task_ids": ["BILL-WORDS-CLEAR-2800"],
 "title": "The words of the bills: what a change of the payment details does, one name for each detail, the page a turnover sends to, and the numbers on the PDF", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-pay-words-2800.spec.ts tests/unit-resident-bills-2800.spec.ts", "python -m pytest smplwise_vms/backend/tests/test_bill_words_clear_2800.py smplwise_vms/backend/tests/test_bill_paper_how_to_pay_2800.py smplwise_vms/backend/tests/test_pay_details_confirm_2800.py", "npx playwright test tests/pay-details-confirm-2800.spec.ts tests/bill-paper-how-to-pay-2800.spec.ts tests/bill-gaps-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## What ran

On `4686636b6f` (the head of the code), 2026-12-24:

| What | Result |
|---|---|
| Types of the app and of the tests, eslint on the changed files | PASS |
| `build:addon` | PASS |
| The unit specs | PASS, 500 |
| Server: the words, the printed bill, the payment details, the new number, the PDF of electricity and of water | PASS, 195 |
| Server: the turnover files | PASS, 204 |

On `c5e5f4a55d` (one server test and the place of the names on the paper differ from the head): the design and
i18n ratchets, `count_forms_check.mjs`, the wire types, `project_status`, the spec lint and ruff: PASS.

On `bad0dbf0ff` (the tests before the code): four server tests failed as expected. The unit spec failed because the
file it reads was not there yet, so it says nothing about the old words.

Also on `4686636b6f`:

| What | Result |
|---|---|
| `test_count_forms_2660` | PASS |
| Browser, three sizes: `pay-details-confirm-2800`, `bill-paper-how-to-pay-2800`, `how-to-pay-2800` | PASS, 48 |
| Browser: `bill-gaps-2800`, `resident-bills-desk-2800`, `bills-new-number-2800` | PASS, 96 |
| Pixels: `pixel-data-rules-2-2550` | PASS, 12 |
| The residents' page, built, in four languages (`evidence-resident-bills-2800`) | PASS, 52 (4 skipped by the spec itself) |
| The server tests that scan the package, in four parts | parts 1, 3 and 4 PASS. Part 2: one FAILED |

The one failure is `test_wiskey_m12_s3_maintenance.py::test_an_arx_decision_writer_waits_for_natives_commit_fence`: a thread
that was given 3 seconds did not answer in time while the runner was full. This branch does not touch that code. It was
sent to run again alone and had no result yet when this was written, so it stays open here (NOT_RUN again).
