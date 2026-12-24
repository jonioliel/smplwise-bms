# PAY-DETAILS-CONFIRM-2800 - a change of where the customers pay is confirmed, old beside new (version 2.80)

| | |
|---|---|
| Branch | `pilot/PAY-DETAILS-CONFIRM-2800`, cut from `pilot/RESIDENT-BILLS-UI-2800` at `0b071dc97` |
| Decision | the owner, 23.12: a window with the old beside the new by default, changeable in the settings |
| Database | no migration: one more key in the billing settings (`energy.billing`) |
| Data | every name and number in the tests and pictures is invented |

## The rule

The bank account (payee, bank, branch, account number), the payment link and the free words of "how to pay" are where customers send money: an
account number can stand in the free words too. A save that changes one of them, the first time and a deletion included, is accepted only with a
confirmation of exactly that change. The server decides, for every client:

1. `PUT /energy/billing-settings` without a confirmation is answered `409 pay_details_need_confirm`. Nothing of the request is saved. `details.changes`
   is a list of `{field, from, to}`, the values as they would be saved, and `details.confirm` is the confirmation of these changes.
2. The same request with `pay_confirmed` = that value is saved. A confirmation of another number, or of the same number after somebody else changed
   the old one, is no confirmation: the answer is a new 409 with what would change now.

The telephone is not part of it: it is saved as before, and logged as before.

A restored backup carries the billing settings with it and has its own confirmation, so it is not asked about again. When it brings other details, or
another answer of the setting below, the log says so in the same rows (`via: restore`), and the system administrators are told by the setting that was
there before the restore. A merge keeps today's details. A detail that is no text in an archive that was changed by hand is read as empty.

## The setting

`pay_confirm` in the billing settings, for electricity and water together:

| value | on the screen | what a change takes |
|---|---|---|
| `ask` (default) | a window to confirm | the confirmation |
| `ask_and_tell` | a window to confirm, and the system administrators are told | the confirmation, and a notice |
| `log` | only the log | nothing; it is logged |

* The setting that was saved before the request decides, whatever the request makes of it. A value nobody here wrote (an archive that was changed by
  hand) is `ask`; an archive from before this version brings `ask`.
* Whoever may manage the billing settings (`energy.manage`) may change it, and nobody else.
* A change of the setting is always its own row in the log (`energy.billing_settings.pay_confirm`, from and to). A change of the details keeps its
  own row (`energy.billing_settings.how_to_pay`): which fields, the end of the account number, the host of the link; of the free words only that they changed.

## The notice

`billing.pay_details_changed` goes to the owner contacts and to every other system administrator, whoever made the change included: who, and which
details, never a number, a link or the free words. It is sent for a change of the details, by a save or by a restored backup, and once when somebody turns the telling off. In the app, by push, e-mail
and the phone app, as every notice the administrators route it in the notification settings, where it is listed only while the setting sends it. A notice
that cannot be sent does not stop the save; the log row says what became of it (`told`).

## The screen

Settings, business details, "How to pay". A save that the server asks about opens a window: every changed detail with its value now and after the
change (the free words with their lines), and where the new details appear and what stays as it was (the words: `BILL-WORDS-CLEAR-2800`). It opens on "cancel", so a key pressed by mistake changes nothing.
Whoever goes back finds what he typed and the words "Nothing on this page was saved. The payment details stay as they were." The setting is three choices under the details.

## Files

Server: `services/how_to_pay.py` (`must_confirm`, `stored`), `services/energy_billing.py`, `routers/energy_billing.py`, `services/energy_notify.py`
(`pay_details_saved`), `services/backup.py` (`_pay_details_restored`), `services/notify_policy*.py`, `sysnote_text.py`, `wire/energy_billing.py`. Screen: `electricity/pay-change.ts`,
`electricity/how-to-pay.ts`, `electricity/elec-settings.ts`, `api/electricity-billing.ts` and its mock, `api/notifications.ts`, the words in `i18n/`.

## Tests

On the head of this branch unless another commit is named; the test server unless "PC" is written.

| what | result |
|---|---|
| `test_pay_details_confirm_2800.py` on the commit of the first tests alone (`e30b30a2e`) | 21 failed: the rule was not there |
| the same with the tests of the free words, of a restored backup and of details that are no text, before their code (`a732d96c8`) | 6 failed, 28 passed |
| the same on this head (PC) | 34 passed |
| the same, `test_bill_ledger_lifecycle_b`, `test_resident_bills_office_2790`, and the three test files of the printed bill, on the branch above (`BILL-PAPER-HOW-TO-PAY-2800`, `aeb43cae1`) | 217 passed |
| backups and restores (the drill, off the machine, customers, bill numbers, settings), `test_notify_core`, `test_energy_integration`, `test_energy_billing_api`, `test_energy_bill_pdf_pipeline`, every `test_i18n_*`, on the same | 300 passed, 1 skipped (it runs only for the image of the add-on) |
| `pay-details-confirm-2800.spec.ts` on the code of `0b071dc97` (PC) | 15 failed of the 15 that were run (5 tests, three sizes) |
| the tests of the free words in it before their code (`a732d96c8`, PC) | 9 failed of 21 (3 tests, three sizes) |
| the same on three sizes (PC) | 21 passed |
| `how-to-pay-2800.spec.ts` on three sizes (PC), on the branch above | 9 passed |
| `unit-pay-details-confirm-2800.spec.ts` (PC), on `04cd5adf0` | 3 passed |
| `layout-electricity.spec.ts`, every screen of the module at ten widths, on `61b26e222` | 4 passed: 840 checks in each of the four looks, no finding |
| types of the whole app and of every test; eslint of the changed files; design ratchet, words, unused exports, lazy tags, wire types, the server's lint, on the branch above | clean |

The layout guard found the three choices 32 px tall on a tablet and a phone; they are now as tall as every key of the module.

Pictures, invented data: `docs/design/evidence/PAY-DETAILS-CONFIRM-2800/` - today beside after on three sizes, English on a dark screen, the longest
details.

## Open

* The telephone is saved without the question.
* The fixed note at the foot of a bill (`business.footer_note`) is free text on the paper too, and is saved without the question.
* Turning `ask_and_tell` off is told once; turning `ask` into `log` is only in the log.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "PAY-DETAILS-CONFIRM-2800", "title": "A change of the bank account, the payment link or the free words of the bills is confirmed, old beside new", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-2790", "RESIDENT-BILLS-UI-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["The server saves a change of the payee, the bank, the branch, the account, the payment link or the free words only with a confirmation of exactly that change, unless the setting says it is only logged", "The setting asks (default), asks and tells the main administrator, or only logs; its own change is always logged, and only whoever manages the billing settings changes it", "The settings screen shows every changed detail old beside new, and a refused question saves nothing", "A restored backup that brings other details is logged, and told by the setting that was there before it"],
 "requirement_ids": ["R-PAY-DETAILS-CONFIRM-2800-1", "R-PAY-DETAILS-CONFIRM-2800-2", "R-PAY-DETAILS-CONFIRM-2800-3"], "test_ids": ["AT-PAY-DETAILS-CONFIRM-2800-1", "AT-PAY-DETAILS-CONFIRM-2800-2"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/how_to_pay.py", "smplwise_vms/backend/smplwise/routers/energy_billing.py", "smplwise_vms/backend/smplwise/services/backup.py", "frontend/src/electricity/pay-change.ts", "frontend/src/electricity/elec-settings.ts", "docs/changes/PAY-DETAILS-CONFIRM-2800.md"],
 "evidence": ["docs/design/evidence/PAY-DETAILS-CONFIRM-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-PAY-DETAILS-CONFIRM-2800-1", "requirement_ids": ["R-PAY-DETAILS-CONFIRM-2800-1", "R-PAY-DETAILS-CONFIRM-2800-2"], "task_ids": ["PAY-DETAILS-CONFIRM-2800"],
 "title": "The server's rule: no save without the confirmation of exactly this change, the three answers of the setting, the log and the notice, and a restored backup", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_pay_details_confirm_2800.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-PAY-DETAILS-CONFIRM-2800-2", "requirement_ids": ["R-PAY-DETAILS-CONFIRM-2800-3"], "task_ids": ["PAY-DETAILS-CONFIRM-2800"],
 "title": "The window on three sizes, in Hebrew and English: old beside new, what a refusal leaves, the longest details, who may change the setting", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the Vite dev server (SW_BASE_URL)"],
 "procedure": ["npx playwright test tests/pay-details-confirm-2800.spec.ts --project=desktop --project=tablet --project=mobile", "npx playwright test -c playwright.unit.config.ts tests/unit-pay-details-confirm-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": ["docs/design/evidence/PAY-DETAILS-CONFIRM-2800/"], "executed_at": null}
```
