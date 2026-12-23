# BILL-PAPER-HOW-TO-PAY-2800 - the printed bill says how to pay, as on the day it was issued (version 2.80)

| | |
|---|---|
| Branch | `pilot/BILL-PAPER-HOW-TO-PAY-2800`, on top of `pilot/PAY-DETAILS-CONFIRM-2800` |
| Decision | the owner, 23.12: printed by default, changeable in the settings; a bill that was issued does not change |
| Database | no migration: one more key in the billing settings (`energy.billing`) and an optional section of a bill's sealed document |
| Data | every name and number in the tests and pictures is invented |

## The rule

* "How to pay" of the billing settings is sealed into an electricity or a water bill when it is issued, and printed right after the sum. From then on
  the bill keeps it: a new account number, or turning the printing off, changes only the bills that are issued later.
* A draft shows what the settings say when it is computed, and is computed again when it is issued.
* The section is left out when nobody wrote anything, when the setting is off, when nothing is to pay, and on a correction of a bill that was already
  paid - it does not ask for the money again, as the residents' page. A bill issued before this version has none, and is drawn to the letter as before.
* The setting is `pay_on_paper` (true), for electricity and water together; `energy.manage` changes it, and the change is in the log.

## The paper

One compact box: where to transfer (payee, bank, branch, account), then the payment site and the telephone, then the free words. An empty field is not
named. Numbers and the address read from left to right, and a detail that does not fit goes to the next line whole; the address is text on every
paper. The usual bill stays on one page.

* The PDF, in both layouts (`bill_pdf_html.py`, and the plain `bill_pdf_engine.py` that stands in for it), electricity and water. The PDF is a Hebrew
  document; what people typed keeps its own direction.
* The electricity bill on the screen (`elec-bill-paper.ts`), the same Hebrew document.
* The water bill on the screen (`screens/water/page-bills.ts`), in the language of the interface.

## The settings screen

Under "How to pay": a switch, "Print it on the bill itself", and one line that says that an issued bill does not change. The preview beside the form
shows the box while it is typed. An installation without a residents' page now has the block too, with words about the printed bill only. The window
that confirms a change of the details says that bills already issued keep what was printed on them.

## Files

Server: `services/how_to_pay.py` (`for_paper`), `services/bill_ledger.py` (`paid_before`), `services/energy_billing.py`, `services/water_billing.py`,
`services/bill_pdf_model.py`, `bill_pdf_html.py`, `bill_pdf_engine.py`, `routers/energy_billing.py`, `wire/energy_billing.py`. Screen:
`electricity/how-to-pay.ts` (`paperPay`), `electricity/elec-bill-paper.ts`, `electricity/elec-settings.ts`, `electricity/pay-change.ts`,
`screens/water/page-bills.ts`, `water/styles.ts`, the words in `i18n/`.

## Tests

On the head of this branch unless another commit is named; the test server unless "PC" is written.

| what | result |
|---|---|
| `test_bill_paper_how_to_pay_2800.py`, `test_bill_pdf.py`, `test_bill_pdf_water_2790.py`, `test_pay_details_confirm_2800.py`, `test_bill_ledger_lifecycle_b.py`, `test_resident_bills_office_2790.py` | 217 passed, none skipped: the main PDF layout ran too |
| pages of the same bill without the section and with it, electricity and water, both PDF layouts | 1 and 1 in all four; with the longest details an electricity bill with twelve past periods takes 2 |
| `bill-paper-how-to-pay-2800.spec.ts` on the code of the branch below (PC) | the 3 tests that were run failed, a fourth was cut by the time limit |
| the electricity tests of the same on three sizes (PC) | 12 passed |
| the water bill in the whole built app, Hebrew and English, three sizes (PC) | 6 passed |
| the water bill on a phone before the rule that keeps a detail whole (PC) | 2 failed of 2: the account number stood in two lines |
| `how-to-pay-2800.spec.ts` on three sizes (PC) | 9 passed |
| `electricity-accounts`, `electricity-bills`, `electricity-tou`, `evidence-tariff-names-en-2440` on desktop and phone, on `0ba185f7d` | 94 passed |
| `layout-electricity.spec.ts`, every screen of the module at ten widths, on `3fae902d0` | 4 passed: 840 checks in each of the four looks, no finding |
| `unit-bill-paper-how-to-pay-2800.spec.ts` (PC); the unit specs of words, dates, polish, the segmented control, the water menu and the page gate | 3 passed; 62 passed |
| types of the whole app and of every test; eslint of the changed files; design ratchet, words, unused exports, lazy tags, wire types, the server's lint | clean |

The layout guard measures the shared switch by its box, as the other layout guards do; the box around it is 44 px on a tablet and a phone.

Pictures, invented data: `docs/design/evidence/BILL-PAPER-HOW-TO-PAY-2800/` - the bill on the screen today beside after on three sizes, the settings,
the longest details, the water bill today beside after in both languages, and the PDF today, after and with the longest details in both layouts.

## Open

* The PDF and the electricity bill on the screen are Hebrew documents, as before; only the water bill on the screen follows the language of the
  interface. An English PDF would be its own row.
* After a change of the account, a bill that was issued before still carries the old one on paper, while the residents' page shows the details of
  today beside every bill that is not paid.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "BILL-PAPER-HOW-TO-PAY-2800", "title": "The printed electricity and water bill says how to pay, as on the day it was issued", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-UI-2800", "PAY-DETAILS-CONFIRM-2800", "BILL-PAPER-2790"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["How to pay is sealed into a bill when it is issued and printed after the sum; a bill issued before keeps its paper to the letter", "It is not printed when the setting is off, nothing is to pay, or the bill corrects a paid one; the setting prints by default", "The usual bill stays on the same number of pages in both PDF layouts, and the longest details stay inside the sheet"],
 "requirement_ids": ["R-BILL-PAPER-HOW-TO-PAY-2800-1", "R-BILL-PAPER-HOW-TO-PAY-2800-2", "R-BILL-PAPER-HOW-TO-PAY-2800-3"], "test_ids": ["AT-BILL-PAPER-HOW-TO-PAY-2800-1", "AT-BILL-PAPER-HOW-TO-PAY-2800-2"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/how_to_pay.py", "smplwise_vms/backend/smplwise/services/bill_pdf_html.py", "smplwise_vms/backend/smplwise/services/bill_pdf_engine.py", "frontend/src/electricity/elec-bill-paper.ts", "frontend/src/screens/water/page-bills.ts", "docs/changes/BILL-PAPER-HOW-TO-PAY-2800.md"],
 "evidence": ["docs/design/evidence/BILL-PAPER-HOW-TO-PAY-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-PAPER-HOW-TO-PAY-2800-1", "requirement_ids": ["R-BILL-PAPER-HOW-TO-PAY-2800-1", "R-BILL-PAPER-HOW-TO-PAY-2800-2", "R-BILL-PAPER-HOW-TO-PAY-2800-3"], "task_ids": ["BILL-PAPER-HOW-TO-PAY-2800"],
 "title": "The server: what is sealed and what is not, both PDF layouts, electricity and water, the number of pages", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "WeasyPrint installed (without it the tests of the main layout are skipped)"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_paper_how_to_pay_2800.py smplwise_vms/backend/tests/test_bill_pdf_water_2790.py"],
 "expected": "All tests pass, none skipped", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-BILL-PAPER-HOW-TO-PAY-2800-2", "requirement_ids": ["R-BILL-PAPER-HOW-TO-PAY-2800-1", "R-BILL-PAPER-HOW-TO-PAY-2800-3"], "task_ids": ["BILL-PAPER-HOW-TO-PAY-2800"],
 "title": "The bill on the screen and the settings on three sizes; the water bill in Hebrew and English", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the Vite dev server (SW_BASE_URL)"],
 "procedure": ["npx playwright test tests/bill-paper-how-to-pay-2800.spec.ts --project=desktop --project=tablet --project=mobile", "npx playwright test -c playwright.unit.config.ts tests/unit-bill-paper-how-to-pay-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": ["docs/design/evidence/BILL-PAPER-HOW-TO-PAY-2800/"], "executed_at": null}
```
