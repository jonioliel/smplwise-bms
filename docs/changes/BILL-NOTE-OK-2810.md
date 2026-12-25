# BILL-NOTE-OK-2810 - the fixed note of the bills is confirmed like the payment details (version 2.81)

| | |
|---|---|
| Branch | `pilot/BILL-NOTE-OK-2810`, cut from `pilot/TRAIN-2800` at `36b7b0ebcb` |
| Decision | the owner, 24.12: a change of the fixed note takes exactly the confirmation that a change of the payment details takes |
| Database | no migration; the number 0270 that was kept for this row is not used |
| Data | every name and number in the tests and pictures is invented |

It closes the open point of PAY-DETAILS-CONFIRM-2800.

## The rule

The fixed note at the foot of a bill (`business.footer_note`) is free text on the paper, so an account number can stand in it. From now on it is one of the
fields of the rule in PAY-DETAILS-CONFIRM-2800, with nothing of its own beside it:

* **The confirmation.** A `PUT /energy/billing-settings` that changes the note is answered `409 pay_details_need_confirm`, with the note old and new in
  `details.changes` (`field: footer_note`), and is saved only with `pay_confirmed` of exactly these changes. The first note and a deletion included. A request
  that changes the note and other details is one question.
* **Without a change of the note** nothing is asked. The settings page sends the note with every save, so the server compares. Other line ends and spaces
  around the note are no change.
* **The setting** `pay_confirm` decides for the note too: ask, ask and tell, or only log.
* **The permission** is the same: whoever manages the billing settings.
* **The log.** The same row (`energy.billing_settings.how_to_pay`) names the field, and never the words of the note.
* **The notice** of `ask_and_tell` says that the fixed note changed, in the language of the reader, without its words.
* **A restored backup** that brings another note is logged and told as one that brings other payment details. A note that is no text, in an archive that was
  changed by hand, is read as empty.

What is not allowed (a colour, a delay, a note of more than 500 characters, an old revision) is refused before anybody is asked.

## The screen

Settings, business details: the same window (`pay-change.ts`). When only the note changes, it asks about the note and says that the change will appear on
bills issued from now on. With payment details in the same save it asks about the payment details and lists the note as one more change. The
words under the setting say that it also applies to the note.

## Files

Server: `services/how_to_pay.py` (`NOTE`, `words`), `services/energy_billing.py`, `services/energy_notify.py`, `sysnote_text.py`, `wire/energy_billing.py`. Screen:
`electricity/pay-change.ts`, `electricity/pay-change-words.ts`, `electricity/elec-settings.ts`, `api/electricity-billing.ts` and its mock, the English words.

`test_energy_bill_pdf_pipeline.py` saves a note to print it, so it now confirms it.

## Tests

"Merged" is the three rows together on 2.80.0 (`647109dc5`), on the test server; PC is the development computer.

| what | result |
|---|---|
| `test_bill_note_ok_2810.py` on the commit of the tests alone (`91e565a887`), PC | red, 11 failed: the note was saved without a question |
| the same on the head, PC | green |
| `bill-note-ok-2810.spec.ts` on the code of before, three sizes, PC | red, 15 failed |
| the same on the head, three sizes, PC | green, 18 passed |
| wire types and the types of the application, PC | clean |
| merged at `4cf45e6ff`: the tests of the three rows (server 133, screens 60), ruff, types, eslint | green, none skipped |
| merged at `4cf45e6ff`: every test of bills, payment details, formulas and the tenants' gate; words, routes, inventory, wire types, audit and backup | green, one skipped (it asks for the image of the add-on) |
| merged at `6184e63e1`: types, eslint, every unit test, the neighbouring screens, the residents' page | types and eslint clean; units 7667 passed, 36 skipped, 1 failed (the count of Hebrew that is kept on purpose; its new limit is in `469927cbe` of BILL-CORRECTION-PAID-2810, where that file is green, PC); screens 148 passed, 8 skipped; residents 62 passed, 10 skipped |

## Open

* The telephone is still saved without the question, as before.
* The name and the address of the business are free text on the paper too, and are saved without the question.

## Registry rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "BILL-NOTE-OK-2810", "title": "A change of the fixed note of the bills is confirmed like a change of the payment details", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["PAY-DETAILS-CONFIRM-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["The server saves a change of the fixed note only with a confirmation of exactly that change, unless the setting says it is only logged", "A save that does not change the note asks nothing", "The log and the notice name the note and never its words, for a restored backup too", "The same window shows the note old beside new, in Hebrew and English, in three sizes"],
 "requirement_ids": ["R-BILL-NOTE-OK-2810-1", "R-BILL-NOTE-OK-2810-2"], "test_ids": ["AT-BILL-NOTE-OK-2810-1", "AT-BILL-NOTE-OK-2810-2"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/how_to_pay.py", "smplwise_vms/backend/smplwise/services/energy_billing.py", "frontend/src/electricity/pay-change.ts", "docs/changes/BILL-NOTE-OK-2810.md"],
 "evidence": ["docs/changes/BILL-NOTE-OK-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-NOTE-OK-2810-1", "requirement_ids": ["R-BILL-NOTE-OK-2810-1"], "task_ids": ["BILL-NOTE-OK-2810"],
 "title": "The server's rule for the fixed note: the confirmation, no question without a change, the setting, the log, the notice and a restored backup", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_note_ok_2810.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-BILL-NOTE-OK-2810-2", "requirement_ids": ["R-BILL-NOTE-OK-2810-2"], "task_ids": ["BILL-NOTE-OK-2810"],
 "title": "The window for the fixed note on three sizes, in Hebrew and English", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the Vite dev server (SW_BASE_URL)"],
 "procedure": ["cd frontend && npx playwright test tests/bill-note-ok-2810.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
