# BILL-PDF-ENGLISH-2810 - the file of a bill in English, beside the Hebrew one (version 2.81)

| | |
|---|---|
| Branch | `pilot/BILL-PDF-ENGLISH-2810`, from `pilot/TRAIN-2800` at `36b7b0ebcb` |
| Decision | the owner, 24.12: an English file as a separate addition; the Hebrew file does not change and stays the bill |
| Database | no migration (0272 is not used): the translation is drawn from the sealed bill at every request and is never stored |
| Data | every name and number in the tests and pictures is invented |
| Status | partial: see "Checks" |

## The rule

* The bill is the Hebrew file. The English one is a translation of the same sealed bill: the same amounts, readings, days and notes, left to right.
  Nothing is computed for it.
* Electricity and water, in both layouts (the main one, and the plain one that stands in for it).
* It says what it is, in a box above everything and at the foot of every page. The wording, for the owner:

  > English translation, for convenience only. The bill itself is the Hebrew one, number 2026-12-0001. If the two differ, the Hebrew bill counts.

  (תרגום לאנגלית, לנוחות בלבד. החשבון עצמו הוא החשבון בעברית, מספר 2026-12-0001. אם יש הבדל ביניהם, החשבון בעברית קובע.)

  At the foot: "English translation · Page 1 of 1".
* What a person typed - names, addresses, how to pay, the footer note, the name of a tariff - is printed as it was written, not translated.
* A note of the system is in English. One that was written before notes had an English form, and that the catalogue does not know, stays in Hebrew.

## Where it is taken from (one proposal)

* **In the office**, on the page of an issued bill: a second button, "PDF באנגלית" / "PDF in English", right after "הורדת PDF" / "Download PDF". A draft has no
  second button: it is only looked at. The file is saved as `<number>-en.pdf`.
* **For a resident**: "קובץ החשבון" / "Bill file" gives the file of the language of the page, and a second button beside it gives the other one ("הקובץ באנגלית" /
  "File in Hebrew"). Hebrew and Arabic give the Hebrew file first; English and Russian give the English one first, because that is the language each
  of those pages falls back to when a word is missing.
* At home (the family's bill card) nothing changes: "show the bill" opens the bill itself. The page is small, and whoever needs English has the two
  places above.

## Who may have it

Whoever may have the file of the bill, and nobody else. In the office it is the same route with `lang=en`, so the same permission, the same rule for a
person of the home interface and the same limit of requests. On the residents' gate, which takes no query, it is `/file/en` beside `/file`, by the same
function: the same refusal to the byte, and both files count together in the same limit. The log of the office says `lang: en`.

A translation that fails says nothing about the bill: the bill's own file is not marked as failed, and the page says why and offers to try again.

## Files

Server: `services/bill_pdf_words.py` (new: every text and its English), `bill_pdf_model.py`, `bill_pdf_html.py`, `bill_pdf_engine.py`, `bill_pdf.py`,
`energy_billing_pdf.py`, `energy_formula.py`, `pdf_shaping.py`, `resident_bills.py`, `tenants/gate_bills.py`, `routers/energy_billing.py`,
`routers/water_billing.py`. Screens: `api/bill-pdf.ts` (new), `api/electricity-billing.ts`, `api/water-billing.ts`, `electricity/elec-bill-page.ts`,
`screens/water/page-bills.ts`, `resident/bills.ts`, `resident/bills-logic.ts`, the words in `i18n/`, `water/i18n.ts` and `resident/lang-*.ts`.

## Checks

PC is the development computer; the rest is the test server.

| what | result |
|---|---|
| both layouts of thirteen Hebrew bills, against fingerprints taken from the code of before this row (PC, a script) | the same, all 26 |
| `test_bill_pdf_english_2810.py` | NOT_RUN (waits in line) |
| the real Hebrew files of before and after, by both engines, to the byte | NOT_RUN (waits in line) |
| the existing tests of bills, the gate, words, routes and wire types; ruff | NOT_RUN (waits in line) |
| `bill-pdf-english-2810.spec.ts`, `water-bill-pdf-2800`, `electricity-bills`, `layout-electricity`, three sizes | NOT_RUN (waits in line) |
| the residents' page, four sizes, and its unit tests; every unit test | NOT_RUN (waits in line) |
| types, eslint | NOT_RUN (waits in line) |

## Merging into the 2.81 train

Tried on 24.12 without a branch: `962b3f9180` (2.80.0), then BILL-NOTE-OK-2810, BILL-CORRECTION-PAID-2810 and this row.

| pair | conflicts |
|---|---|
| BILL-NOTE-OK-2810 with 2.80.0, and with each of the other two | none |
| BILL-CORRECTION-PAID-2810 with 2.80.0 | `resident/bills.ts`: the import of `bills-logic`; the names of both sides |
| this row with 2.80.0 | the same import; `services/resident_bills.py` `file_source`: `_for_resident` takes the fourth argument of 2.80.0 (`account_span.of(...)`), and `stored` keeps `and lang == "he"` |
| this row with BILL-CORRECTION-PAID-2810 | two imports; `bill_pdf_model.py` (`_paid_before` stays, `_tou_table` is the one of this row); `bill_pdf_html.py` and `bill_pdf_engine.py`: the lines of the marked bill |

The last one is more than a choice of a side: the lines that BILL-CORRECTION-PAID-2810 writes in Hebrew have to go through `words(lang)` and
`shekel(..., lang)`, and need their English in `bill_pdf_words.py`: "Bill total", "The previous bill was marked as paid:", "No. {}", "Refund due:",
"Balance due:", "No difference". `test_every_text_of_the_layouts_has_an_english_one_with_the_same_places` fails while one of them is missing.

## Release notes

* **עברית:** לחשבון חשמל או מים אפשר להוריד גם קובץ באנגלית, במשרד ובאפליקציית הדיירים. זה תרגום לנוחות: אותם סכומים ואותן קריאות, והחשבון בעברית הוא הקובע.
* **English:** An electricity or water bill can also be downloaded in English, in the office and by residents. It is a translation for convenience: the same amounts and readings, and the Hebrew bill counts.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "BILL-PDF-ENGLISH-2810", "title": "The file of an electricity or a water bill in English, beside the Hebrew one", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-PAPER-WATER-2800", "RESIDENT-BILLS-2790", "BILL-PAPER-HOW-TO-PAY-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["The Hebrew file does not change by a letter, in both layouts", "The English file has the numbers of the same sealed bill, says that it is a translation and that the Hebrew bill counts, and leaves what a person typed as it was written", "Whoever may not have the file of a bill may not have its translation, with the same answer, in the office, at home and on the residents' gate"],
 "requirement_ids": ["R-BILL-PDF-ENGLISH-2810-1", "R-BILL-PDF-ENGLISH-2810-2", "R-BILL-PDF-ENGLISH-2810-3"], "test_ids": ["AT-BILL-PDF-ENGLISH-2810-1", "AT-BILL-PDF-ENGLISH-2810-2"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/bill_pdf_words.py", "smplwise_vms/backend/smplwise/services/tenants/gate_bills.py", "frontend/src/api/bill-pdf.ts", "frontend/src/resident/bills.ts", "docs/changes/BILL-PDF-ENGLISH-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-PDF-ENGLISH-2810-1", "requirement_ids": ["R-BILL-PDF-ENGLISH-2810-1", "R-BILL-PDF-ENGLISH-2810-2", "R-BILL-PDF-ENGLISH-2810-3"], "task_ids": ["BILL-PDF-ENGLISH-2810"],
 "title": "The server: the Hebrew file unchanged, the English one, and who may have it", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "WeasyPrint and poppler installed (without them the tests of the real file are skipped)"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_pdf_english_2810.py smplwise_vms/backend/tests/test_resident_bills_2790.py"],
 "expected": "All tests pass, none skipped", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-BILL-PDF-ENGLISH-2810-2", "requirement_ids": ["R-BILL-PDF-ENGLISH-2810-2", "R-BILL-PDF-ENGLISH-2810-3"], "task_ids": ["BILL-PDF-ENGLISH-2810"],
 "title": "The two buttons in the office and on the residents' page, in both languages and every size", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the Vite dev server (SW_BASE_URL)", "npm run build:resident"],
 "procedure": ["npx playwright test tests/bill-pdf-english-2810.spec.ts --project=desktop --project=tablet --project=mobile", "npx playwright test -c playwright.resident-bills.config.ts", "npx playwright test -c playwright.unit.config.ts tests/unit-resident-bills-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
